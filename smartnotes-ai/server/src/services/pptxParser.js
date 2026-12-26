import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import pdfParse from 'pdf-parse';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  isArray: (tagName) =>
    ['sp', 'p', 'r', 'tr', 'tc', 'sldId', 'Relationship', 'pic', 'graphicFrame'].includes(tagName),
});

function toArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function cleanText(str) {
  return String(str || '')
    .replace(/\u000b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractParagraphText(pNode) {
  if (!pNode) return '';
  const parts = [];
  for (const r of toArray(pNode.r)) {
    if (r?.t !== undefined && r?.t !== null) {
      parts.push(typeof r.t === 'object' ? (r.t['#text'] ?? '') : String(r.t));
    }
  }
  // Check math/field elements
  for (const fld of toArray(pNode.fld)) {
    if (fld?.t !== undefined) {
      parts.push(typeof fld.t === 'object' ? (fld.t['#text'] ?? '') : String(fld.t));
    }
  }
  if (pNode.t !== undefined && !parts.length) {
    parts.push(typeof pNode.t === 'object' ? (pNode.t['#text'] ?? '') : String(pNode.t));
  }
  return cleanText(parts.join(''));
}

function getParagraphLevel(pNode) {
  const lvl = pNode?.pPr?.['@_lvl'];
  if (lvl !== undefined) {
    const parsed = parseInt(lvl, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function isBulletParagraph(pNode) {
  if (!pNode?.pPr) return false;
  if (pNode.pPr.buNone !== undefined) return false;
  return Boolean(
    pNode.pPr.buChar ||
    pNode.pPr.buAutoNum ||
    pNode.pPr.buClr ||
    pNode.pPr['@_lvl'] !== undefined
  );
}

function extractTable(tblNode) {
  const rows = [];
  for (const tr of toArray(tblNode?.tr)) {
    const cells = [];
    for (const tc of toArray(tr?.tc)) {
      const txBody = tc?.txBody;
      const cellLines = [];
      for (const p of toArray(txBody?.p)) {
        const txt = extractParagraphText(p);
        if (txt) cellLines.push(txt);
      }
      cells.push(cellLines.join(' '));
    }
    if (cells.some((c) => c.trim().length > 0)) {
      rows.push(cells);
    }
  }
  return rows;
}

function detectFormulasAndMetrics(text) {
  const formulas = [];
  const metrics = [];

  // Match simple equation lines like E = mc^2, F = m * a, Σx / n, etc.
  const eqRegex = /(?:[A-Za-zΣΔλμσπθ][A-Za-z0-9_()^*/\s+\-]{0,20}\s*=\s*[^.;,\n]{2,45})/g;
  const eqMatches = text.match(eqRegex) || [];
  for (const m of eqMatches) {
    const cleaned = cleanText(m);
    if (cleaned.length >= 5 && cleaned.length <= 65 && !formulas.includes(cleaned)) {
      formulas.push(cleaned);
    }
  }

  // Match percentages, quantities, years
  const metricRegex = /\b\d+(?:[.,]\d+)?\s?(?:%|Hz|kHz|MHz|GHz|ms|s|kg|g|m|km|GB|MB|TB|W|V|A|J|K|°C|Rp|USD|\$)\b/g;
  const metMatches = text.match(metricRegex) || [];
  for (const m of metMatches) {
    if (!metrics.includes(m)) metrics.push(m);
  }

  return { formulas: formulas.slice(0, 8), metrics: metrics.slice(0, 10) };
}

function resolveZipPath(baseDir, target) {
  if (!target) return '';
  const cleaned = target.replace(/^\/+/, '');
  if (target.startsWith('/')) return cleaned;
  const parts = (baseDir ? `${baseDir}/${cleaned}` : cleaned).split('/');
  const resolved = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  return resolved.join('/');
}

/**
 * Parse a .pptx buffer into structured slides preserving exact slide numbers,
 * titles, body paragraphs, bullet points, tables, speaker notes, and image metadata.
 */
export async function parsePresentationBuffer(buffer, fileName = 'presentation.pptx') {
  const lower = fileName.toLowerCase();

  // Check if file is actually a ZIP archive (all valid .pptx files start with PK\x03\x04)
  const isZip = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;

  if (!isZip) {
    if (lower.endsWith('.ppt')) {
      return parseLegacyPptFallback(buffer, fileName);
    }
    throw new Error('Format file tidak valid. Pastikan file merupakan presentasi PPTX atau PPT yang tidak rusak.');
  }

  const zip = await JSZip.loadAsync(buffer);
  const presXmlFile = zip.file('ppt/presentation.xml');
  if (!presXmlFile) {
    throw new Error('Struktur PPTX tidak lengkap: ppt/presentation.xml tidak ditemukan.');
  }

  const presXml = xmlParser.parse(await presXmlFile.async('string'));
  const relsFile = zip.file('ppt/_rels/presentation.xml.rels');
  const relsMap = {};
  if (relsFile) {
    const relsXml = xmlParser.parse(await relsFile.async('string'));
    for (const rel of toArray(relsXml?.Relationships?.Relationship)) {
      if (rel?.['@_Id'] && rel?.['@_Target']) {
        relsMap[rel['@_Id']] = resolveZipPath('ppt', rel['@_Target']);
      }
    }
  }

  // Determine exact slide order from sldIdLst
  const slideEntries = [];
  const sldIds = toArray(presXml?.presentation?.sldIdLst?.sldId);
  for (const sld of sldIds) {
    const rId = sld?.['@_r:id'] || sld?.['@_id'];
    const targetPath = relsMap[rId] || Object.values(relsMap).find((t) => t && sld?.['@_r:id'] === t);
    if (targetPath && zip.file(targetPath)) {
      slideEntries.push(targetPath);
    }
  }

  // Fallback if sldIdLst order wasn't matched cleanly
  if (slideEntries.length === 0) {
    const found = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        return na - nb;
      });
    slideEntries.push(...found);
  }

  if (slideEntries.length === 0) {
    throw new Error('Tidak ditemukan slide di dalam file PPTX ini.');
  }

  const slides = [];
  let totalImages = 0;

  for (let i = 0; i < slideEntries.length; i++) {
    const slidePath = slideEntries[i];
    const slideNumber = i + 1;
    const rawXml = await zip.file(slidePath).async('string');
    const slideXml = xmlParser.parse(rawXml);

    const spTree = slideXml?.sld?.cSld?.spTree || {};

    let title = '';
    const bullets = [];
    const bodyText = [];
    const tables = [];
    const images = [];

    // Slide relationships (for speaker notes & embedded images)
    const slideBaseName = slidePath.split('/').pop();
    const slideRelsPath = `ppt/slides/_rels/${slideBaseName}.rels`;
    const slideRels = {};
    let notesPath = null;
    if (zip.file(slideRelsPath)) {
      const sRelsXml = xmlParser.parse(await zip.file(slideRelsPath).async('string'));
      for (const rel of toArray(sRelsXml?.Relationships?.Relationship)) {
        const id = rel?.['@_Id'];
        const type = String(rel?.['@_Type'] || '');
        const target = resolveZipPath('ppt/slides', rel?.['@_Target']);
        if (id && target) slideRels[id] = { type, target };
        if (type.includes('notesSlide') && target && zip.file(target)) {
          notesPath = target;
        }
      }
    }

    // Parse shapes (sp)
    for (const sp of toArray(spTree.sp)) {
      const nvPr = sp?.nvSpPr?.nvPr;
      const phType = nvPr?.ph?.['@_type'] || '';
      const shapeName = String(sp?.nvSpPr?.cNvPr?.['@_name'] || '').toLowerCase();
      const txBody = sp?.txBody;
      if (!txBody) continue;

      const paragraphs = toArray(txBody.p);
      const isTitleShape =
        phType === 'title' ||
        phType === 'ctrTitle' ||
        shapeName.includes('title');

      if (isTitleShape && !title) {
        const titleParts = paragraphs.map(extractParagraphText).filter(Boolean);
        if (titleParts.length > 0) {
          title = titleParts.join(' ');
          continue;
        }
      }

      for (const p of paragraphs) {
        const txt = extractParagraphText(p);
        if (!txt) continue;
        // Skip lone slide numbers
        if (/^\d{1,3}$/.test(txt)) continue;

        const level = getParagraphLevel(p);
        if (isBulletParagraph(p) || paragraphs.length > 1) {
          bullets.push({ text: txt, level });
        }
        bodyText.push(txt);
      }
    }

    // Parse tables inside graphicFrame
    for (const gf of toArray(spTree.graphicFrame)) {
      const tbl = gf?.graphic?.graphicData?.tbl;
      if (tbl) {
        const rows = extractTable(tbl);
        if (rows.length > 0) tables.push(rows);
      }
    }

    // Parse picture metadata (for OCR / Vision AI hooks)
    for (const pic of toArray(spTree.pic)) {
      const cNvPr = pic?.nvPicPr?.cNvPr || {};
      const altText = cleanText(cNvPr['@_descr'] || cNvPr['@_title'] || cNvPr['@_name'] || '');
      const rId = pic?.blipFill?.blip?.['@_r:embed'] || pic?.blipFill?.blip?.['@_embed'];
      const relInfo = rId ? slideRels[rId] : null;
      const mediaPath = relInfo?.target || '';
      const mediaFile = mediaPath ? zip.file(mediaPath) : null;
      const mimeType = mediaPath.endsWith('.png')
        ? 'image/png'
        : mediaPath.endsWith('.jpg') || mediaPath.endsWith('.jpeg')
        ? 'image/jpeg'
        : mediaPath.endsWith('.webp')
        ? 'image/webp'
        : 'image/unknown';

      let sizeBytes = 0;
      if (mediaFile) {
        const u8 = await mediaFile.async('uint8array');
        sizeBytes = u8.byteLength;
      }

      images.push({
        altText: altText || 'Gambar / diagram pada slide',
        mediaPath,
        mimeType,
        sizeBytes,
        ocrText: '',
      });
    }
    totalImages += images.length;

    // Extract speaker notes
    let speakerNotes = '';
    if (notesPath) {
      try {
        const notesXml = xmlParser.parse(await zip.file(notesPath).async('string'));
        const noteSp = toArray(notesXml?.notes?.cSld?.spTree?.sp);
        const noteLines = [];
        for (const sp of noteSp) {
          const phType = sp?.nvSpPr?.nvPr?.ph?.['@_type'] || '';
          if (phType === 'sldNum') continue;
          for (const p of toArray(sp?.txBody?.p)) {
            const t = extractParagraphText(p);
            if (t && !/^\d{1,3}$/.test(t)) noteLines.push(t);
          }
        }
        speakerNotes = noteLines.join(' ');
      } catch {
        // Speaker notes are optional
      }
    }

    // Fallback title from first short body text
    if (!title && bodyText.length > 0) {
      title = bodyText[0].slice(0, 90);
      if (bullets.length > 0 && bullets[0].text === bodyText[0]) {
        bullets.shift();
      }
      bodyText.shift();
    }

    if (!title) title = `Slide ${slideNumber}`;

    const fullText = [
      title,
      ...bodyText,
      ...tables.flatMap((t) => t.map((r) => r.join(' | '))),
      speakerNotes,
    ]
      .filter(Boolean)
      .join('\n');

    const { formulas, metrics } = detectFormulasAndMetrics(fullText);

    slides.push({
      slideNumber,
      title,
      bodyText,
      bullets,
      tables,
      images,
      speakerNotes,
      formulas,
      metrics,
      wordCount: cleanText(fullText).split(/\s+/).filter(Boolean).length,
      rawText: fullText,
    });
  }

  return {
    slideCount: slides.length,
    slides,
    hasImages: totalImages > 0,
    imageCount: totalImages,
    format: 'pptx',
    warnings: [],
    structureSummary: buildStructureSummary(slides),
  };
}


/**
 * Extract text from a text-based PDF and map each page to the same
 * content structure used for PowerPoint slides.
 * Scanned/image-only PDFs need OCR and are reported clearly.
 */
export async function parsePdfBuffer(buffer, fileName = 'document.pdf') {
  const parsedPdf = await pdfParse(buffer, {
    pagerender: async (page) => {
      const content = await page.getTextContent();
      let lastY = null;
      return content.items
        .map((item) => {
          const y = item.transform?.[5];
          const lineBreak = lastY !== null && y !== lastY ? '\n' : '';
          lastY = y;
          return lineBreak + (item.str || '');
        })
        .join(' ')
        .trim();
    },
  });

  const pageTexts = String(parsedPdf.text || '')
    .split(/\n{2,}/)
    .map((page) => page.trim())
    .filter(Boolean);

  if (!pageTexts.length || !pageTexts.some((page) => /[\p{L}\p{N}]{2}/u.test(page))) {
    throw new Error('PDF tidak memiliki teks yang dapat diekstrak. Jika PDF berupa hasil scan/foto, diperlukan OCR sebelum diunggah.');
  }

  const pages = pageTexts.map((pageText, index) => {
    const lines = pageText
      .split(/\r?\n/)
      .map((line) => cleanText(line))
      .filter(Boolean);
    const title = (lines.shift() || ('Halaman ' + (index + 1))).slice(0, 120);
    const bodyText = lines;
    const fullText = [title, ...bodyText].join('\n');
    const { formulas, metrics } = detectFormulasAndMetrics(fullText);
    return {
      slideNumber: index + 1,
      title,
      bodyText,
      bullets: bodyText.map((text) => ({ text, level: 0 })),
      tables: [],
      images: [],
      speakerNotes: '',
      formulas,
      metrics,
      wordCount: cleanText(fullText).split(/\s+/).filter(Boolean).length,
      rawText: fullText,
    };
  });

  return {
    slideCount: pages.length,
    slides: pages,
    hasImages: false,
    imageCount: 0,
    format: 'pdf',
    warnings: ['PDF diekstrak berdasarkan teks yang tersedia. Tabel kompleks dan gambar mungkin tidak terbaca; PDF hasil scan memerlukan OCR.'],
    structureSummary: buildStructureSummary(pages),
  };
}

/**
 * Best-effort fallback for legacy binary .ppt (OLE2) files when LibreOffice is not installed.
 * Clearly marks warnings so users know conversion to .pptx gives higher fidelity.
 */
function parseLegacyPptFallback(buffer, fileName) {
  const utf16 = buffer.toString('utf16le');
  const ascii = buffer.toString('latin1');
  const candidates = new Set();

  const extractRuns = (src) => {
    const regex = /[A-Za-z0-9À-ÿ][A-Za-z0-9À-ÿ ,.:;()\-+/%=&'"?!]{8,140}/g;
    const matches = src.match(regex) || [];
    for (const m of matches) {
      const cleaned = cleanText(m);
      if (
        cleaned.length >= 10 &&
        !/^(Microsoft|PowerPoint|Root Entry|Pictures|SummaryInformation|DocumentSummary)/i.test(cleaned) &&
        /[a-zA-Z]{3,}/.test(cleaned)
      ) {
        candidates.add(cleaned);
      }
    }
  };

  extractRuns(utf16);
  extractRuns(ascii);

  const lines = Array.from(candidates).slice(0, 120);
  const chunkSize = 8;
  const slides = [];
  for (let i = 0; i < Math.max(1, lines.length); i += chunkSize) {
    const slice = lines.slice(i, i + chunkSize);
    if (slice.length === 0) break;
    slides.push({
      slideNumber: slides.length + 1,
      title: slice[0].slice(0, 80),
      bodyText: slice.slice(1),
      bullets: slice.slice(1).map((t) => ({ text: t, level: 0 })),
      tables: [],
      images: [],
      speakerNotes: '',
      formulas: detectFormulasAndMetrics(slice.join(' ')).formulas,
      metrics: detectFormulasAndMetrics(slice.join(' ')).metrics,
      wordCount: slice.join(' ').split(/\s+/).filter(Boolean).length,
      rawText: slice.join('\n'),
    });
  }

  return {
    slideCount: slides.length,
    slides,
    hasImages: false,
    imageCount: 0,
    format: 'ppt-legacy',
    warnings: [
      `File ${fileName} menggunakan format biner .ppt lama. Teks diekstrak secara heuristik; untuk akurasi slide, tabel, dan diagram terbaik, disarankan mengonversi ke .pptx.`,
    ],
    structureSummary: buildStructureSummary(slides),
  };
}

export function buildStructureSummary(slides) {
  const topics = slides
    .map((s) => ({ slideNumber: s.slideNumber, title: s.title, wordCount: s.wordCount }))
    .filter((t) => t.title && t.title.length > 2);

  const totalWords = slides.reduce((acc, s) => acc + (s.wordCount || 0), 0);
  const totalBullets = slides.reduce((acc, s) => acc + (s.bullets?.length || 0), 0);
  const totalTables = slides.reduce((acc, s) => acc + (s.tables?.length || 0), 0);
  const totalFormulas = slides.reduce((acc, s) => acc + (s.formulas?.length || 0), 0);

  return {
    mainTopic: slides[0]?.title || 'Materi Presentasi',
    slideCount: slides.length,
    totalWords,
    totalBullets,
    totalTables,
    totalFormulas,
    topics,
  };
}
