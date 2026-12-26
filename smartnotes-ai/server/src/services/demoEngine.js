/**
 * Smart Heuristic Demo Engine
 * Used ONLY when no live LLM API key is configured.
 * Generates structured outputs strictly grounded in the actual extracted slides
 * and ALWAYS marks outputs with is_simulated = true.
 */

import { v4 as uuidv4 } from 'uuid';

const BRANCH_COLORS = [
  { bg: '#F5F3FF', border: '#7C3AED', text: '#5B21B6', accent: '#7C3AED' }, // Violet
  { bg: '#EFF6FF', border: '#2563EB', text: '#1E40AF', accent: '#2563EB' }, // Blue
  { bg: '#ECFDF5', border: '#059669', text: '#065F46', accent: '#059669' }, // Emerald
  { bg: '#FFF7ED', border: '#EA580C', text: '#9A3412', accent: '#EA580C' }, // Orange
  { bg: '#FDF2F8', border: '#DB2777', text: '#9D174D', accent: '#DB2777' }, // Pink
  { bg: '#F0F9FF', border: '#0284C7', text: '#075985', accent: '#0284C7' }, // Sky
];

function deduplicate(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = String(item || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    if (!key || key.length < 3 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractKeyTerms(slide) {
  const combined = `${slide.title} ${(slide.bodyText || []).join(' ')}`;
  const terms = new Set();

  // Detect capitalized phrases or quoted / colon-prefixed terms
  const colonMatches = combined.match(/([A-Za-z][A-Za-z0-9\s\-/]{2,32})\s*:/g) || [];
  for (const m of colonMatches) {
    const term = m.replace(/:$/, '').trim();
    if (term.split(/\s+/).length <= 4 && !/^(slide|catatan|contoh|tujuan|note|agenda|kesimpulan|ringkasan)$/i.test(term)) {
      terms.add(term);
    }
  }

  // Detect acronyms (e.g., CNN, SQL, CPU, API, KPI, SDLC)
  const acronymMatches = combined.match(/\b[A-Z]{2,6}\b/g) || [];
  for (const a of acronymMatches) {
    if (!['DARI', 'YANG', 'PADA', 'ATAU', 'DAN', 'PPT', 'PDF'].includes(a)) {
      terms.add(a);
    }
  }

  return Array.from(terms).slice(0, 6);
}

function formatTableMarkdown(table) {
  if (!table || table.length === 0) return '';
  const maxCols = Math.max(...table.map((r) => r.length));
  const padded = table.map((r) => [...r, ...Array(maxCols - r.length).fill('')]);
  const header = `| ${padded[0].map((c) => c || '—').join(' | ')} |`;
  const sep = `| ${padded[0].map(() => '---').join(' | ')} |`;
  const rows = padded.slice(1).map((r) => `| ${r.map((c) => c || '—').join(' | ')} |`);
  return [header, sep, ...rows].join('\n');
}

function countWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}


const THEME_STOPWORDS = new Set('yang dan atau dari pada dalam untuk dengan adalah merupakan sebagai oleh ke di ini itu secara dapat akan juga lebih serta antara terhadap the and for with from into this that are was were slide halaman materi konsep utama'.split(' '));
function themeTokens(value) {
  return (String(value || '').toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').match(/[a-z0-9]{3,}/g) || []).filter((w) => !THEME_STOPWORDS.has(w) && !/^\\d+$/.test(w));
}
function slideTextItems(slide) {
  return deduplicate([...(slide.bodyText || []), ...(slide.bullets || []).map((b) => typeof b === 'string' ? b : b.text), slide.speakerNotes].filter(Boolean));
}
function groupSlidesByTheme(slides, maxGroups = 7) {
  const groups = [];
  for (const slide of slides) {
    const tokens = new Set([...themeTokens(slide.title), ...themeTokens(slideTextItems(slide).join(' ').slice(0, 1800)), ...extractKeyTerms(slide).flatMap(themeTokens)]);
    let best = null, bestScore = 0;
    for (const group of groups) {
      const shared = [...tokens].filter((token) => group.tokens.has(token)).length;
      const score = shared / Math.max(1, Math.min(tokens.size, group.tokens.size));
      if (score > bestScore) { best = group; bestScore = score; }
    }
    if (best && bestScore >= 0.16) { best.slides.push(slide); tokens.forEach((t) => best.tokens.add(t)); }
    else groups.push({ slides: [slide], tokens, title: slide.title || 'Pokok Bahasan' });
  }
  while (groups.length > maxGroups) {
    groups.sort((a, b) => a.slides.length - b.slides.length);
    const smallest = groups.shift();
    let target = groups[0], bestScore = -1;
    for (const group of groups) {
      const shared = [...smallest.tokens].filter((t) => group.tokens.has(t)).length;
      const score = shared / Math.max(1, Math.min(smallest.tokens.size, group.tokens.size));
      if (score > bestScore) { target = group; bestScore = score; }
    }
    target.slides.push(...smallest.slides);
    smallest.tokens.forEach((t) => target.tokens.add(t));
  }
  return groups;
}
function buildThemeParagraph(group, detailed = false) {
  const items = deduplicate(group.slides.flatMap(slideTextItems).map((v) => String(v).replace(/\\s+/g, ' ').trim())).filter(Boolean);
  const chosen = detailed ? items : items.slice(0, 5);
  return chosen.length ? chosen.map((v) => /[.!?]$/.test(v) ? v : v + '.').join(' ') : `Bagian ini memperkenalkan ${group.title}, tetapi teks penjelasannya belum terbaca dari file.`;
}
function shortConceptLabel(value, max = 38) {
  const s = String(value || '').replace(/\\s+/g, ' ').replace(/^[-•*\\s]+/, '').trim().replace(/[.!?]+$/, '');
  return s.length > max ? s.slice(0, max - 1).trim() + '…' : s;
}


export function generateDemoNotes(material, style = 'structured') {
  const slides = material.slides || [];
  const title = material.title || slides[0]?.title || 'Materi Kuliah';
  const groups = groupSlidesByTheme(slides, style === 'quick' ? 5 : 7);
  const formulas = deduplicate(slides.flatMap((s) => s.formulas || []));
  const metrics = deduplicate(slides.flatMap((s) => s.metrics || []));
  const lines = [];
  const sections = [];
  const label = style === 'quick' ? 'Ringkasan Inti' : style === 'detailed' ? 'Catatan Mendalam' : 'Catatan Terstruktur';
  lines.push(`# ${label}: ${title}`, '', '> **Mode Simulasi (Demo):** Catatan disusun otomatis dari teks file. Belum menggunakan sintesis LLM atau penelusuran sumber eksternal.', '');

  if (style === 'quick') {
    lines.push('## Gambaran Umum');
    lines.push(groups.length ? `Materi ini membahas ${groups.map((g) => g.title.toLowerCase()).join(', ')} sebagai bagian yang saling melengkapi untuk memahami ${title}.` : `Materi ini berfokus pada ${title}.`, '');
  } else if (style === 'detailed') {
    lines.push('## Ikhtisar Materi');
    lines.push(`Isi dari ${slides.length} slide digabungkan berdasarkan tema agar uraian lebih runtut dan tidak mengikuti urutan slide satu per satu.`, '');
  } else {
    lines.push('## Pokok Bahasan');
    lines.push(`Materi ${title} dikelompokkan ke dalam tema-tema berikut. Setiap bagian menjelaskan inti konsep menggunakan paragraf.`, '');
  }

  groups.forEach((group, index) => {
    lines.push(`## ${style === 'quick' ? '' : (index + 1) + '. '}${group.title}`);
    lines.push(buildThemeParagraph(group, style !== 'quick'), '');
    const groupFormulas = deduplicate(group.slides.flatMap((s) => s.formulas || []));
    const tables = group.slides.flatMap((s) => s.tables || []);
    if (style === 'detailed' && (groupFormulas.length || tables.length)) {
      lines.push('### Rumus dan Data Pendukung');
      groupFormulas.forEach((f) => lines.push(`- \`${f}\``));
      tables.forEach((table) => lines.push(formatTableMarkdown(table)));
      lines.push('');
    }
    sections.push({ heading: group.title, slideNumbers: group.slides.map((s) => s.slideNumber) });
  });

  if (style === 'quick') {
    if (formulas.length || metrics.length) {
      lines.push('## Rumus dan Data Kunci');
      formulas.forEach((f) => lines.push(`- \`${f}\``));
      if (metrics.length) lines.push(`Angka atau metrik penting: ${metrics.join(', ')}.`);
      lines.push('');
    }
    lines.push('## Inti yang Perlu Diingat');
    lines.push('Pahami hubungan antarkonsep, alasan konsep digunakan, dan penerapannya; jangan hanya menghafal istilah.');
  } else if (style === 'detailed') {
    lines.push('## Pengayaan untuk Pendalaman');
    lines.push('Mode demo tidak mengambil referensi dari internet dan tidak menambahkan fakta eksternal yang belum diverifikasi. Untuk pendalaman, cari definisi formal, mekanisme kerja, kelebihan dan keterbatasan, serta contoh penerapan setiap tema melalui buku ajar atau artikel ilmiah tepercaya.');
    if (formulas.length) {
      lines.push('', '## Daftar Rumus Penting');
      formulas.forEach((f) => lines.push(`- \`${f}\``));
    }
    if (metrics.length) lines.push('', '## Angka dan Metrik Penting', metrics.join('; '));
  } else {
    lines.push('## Kesimpulan');
    lines.push(`Tema-tema dalam materi ${title} saling berkaitan. Fokuskan pemahaman pada definisi, hubungan antarkonsep, proses, dan penerapannya.`);
    if (formulas.length) lines.push(`Rumus penting: ${formulas.map((f) => `\`${f}\``).join(', ')}.`);
    if (metrics.length) lines.push(`Data dan metrik penting: ${metrics.join(', ')}.`);
  }

  const content_markdown = lines.join('\\n');
  return {
    title: `${style === 'quick' ? 'Quick Notes' : style === 'detailed' ? 'Detailed Notes' : 'Structured Notes'} – ${title}`,
    style, content_markdown, sections, source_slides: slides.map((s) => s.slideNumber),
    word_count: countWords(content_markdown), is_simulated: true,
    ai_provider: 'demo', ai_model: 'smartnotes-heuristic-v2',
  };
}
export function generateDemoEnrichment(material) {
  const slides = material.slides || [];
  const mainTopic = material.title || slides[0]?.title || 'Materi Kuliah';
  const items = [];
  const gapsDetected = [];
  const subtopics = [];

  for (const s of slides) {
    subtopics.push({ slideNumber: s.slideNumber, title: s.title });
    const bullets = s.bullets || [];
    const wordCount = s.wordCount || 0;
    const hasFormulas = (s.formulas || []).length > 0;
    const hasImages = (s.images || []).length > 0;
    const hasExample = /contoh|misal|studi kasus|kasus|aplikasi|penerapan/i.test(s.rawText || '');
    const keyTerms = extractKeyTerms(s);

    // 1. Sparse slide explanation
    if (wordCount < 35 && s.slideNumber > 1) {
      gapsDetected.push(`Slide ${s.slideNumber} ("${s.title}") hanya berisi ${wordCount} kata sehingga konsep berpotensi kurang lengkap.`);
      items.push({
        id: uuidv4(),
        slideNumber: s.slideNumber,
        slideTitle: s.title,
        type: 'Penjelasan Konsep',
        originalMaterial: s.bodyText?.join(' ') || s.title,
        enrichmentContent: `[Mode Simulasi] Slide "${s.title}" cenderung sangat ringkas. Untuk memahami topik ini secara menyeluruh, uraikan: (1) definisi inti dari "${s.title}", (2) mengapa topik ini penting dalam konteks "${mainTopic}", dan (3) bagaimana mekanisme kerjanya berinteraksi dengan konsep pada slide sebelumnya.`,
        reason: `Penjelasan asli terlalu singkat (${wordCount} kata) untuk belajar mandiri.`,
        references: [
          {
            title: `Cari literatur akademik dengan kata kunci: "${s.title}" "${mainTopic}"`,
            author: 'Rekomendasi pencarian mandiri (Google Scholar / jurnal kampus)',
            year: '',
            url: '',
            note: 'Mode demo tidak membuat kutipan atau DOI palsu.',
          },
        ],
        addedToNotes: false,
        removed: false,
      });
    }

    // 2. Formula explanation gap
    if (hasFormulas) {
      gapsDetected.push(`Slide ${s.slideNumber} mencantumkan rumus (${s.formulas[0]}) yang membutuhkan penjelasan variabel dan contoh perhitungan.`);
      items.push({
        id: uuidv4(),
        slideNumber: s.slideNumber,
        slideTitle: s.title,
        type: 'Penjelasan Rumus',
        originalMaterial: s.formulas.join(' ; '),
        enrichmentContent: `[Mode Simulasi] Pastikan setiap simbol pada rumus "${s.formulas[0]}" dijelaskan beserta satuannya, asumsi berlakunya rumus, dan satu contoh substitusi angka sederhana agar lebih mudah diterapkan saat ujian.`,
        reason: 'Rumus muncul pada slide tanpa panduan langkah perhitungan yang eksplisit.',
        references: [],
        addedToNotes: false,
        removed: false,
      });
    }

    // 3. Key terms mentioned without formal definition
    if (keyTerms.length > 0 && wordCount >= 18) {
      const targetTerm = keyTerms[0];
      gapsDetected.push(`Istilah "${targetTerm}" disebutkan pada Slide ${s.slideNumber} dan layak dilengkapi definisi serta perbandingan.`);
      items.push({
        id: uuidv4(),
        slideNumber: s.slideNumber,
        slideTitle: s.title,
        type: 'Definisi',
        originalMaterial: s.bodyText?.find((b) => b.includes(targetTerm)) || s.title,
        enrichmentContent: `[Mode Simulasi] Istilah "${targetTerm}" terdeteksi pada pembahasan "${s.title}". Lengkapi catatan Anda dengan: definisi baku "${targetTerm}", fungsi utamanya, serta perbedaannya dengan istilah serupa yang muncul di "${mainTopic}".`,
        reason: `Istilah akademik/teknis "${targetTerm}" muncul pada slide tetapi berpotensi belum didefinisikan secara utuh.`,
        references: [],
        addedToNotes: false,
        removed: false,
      });
    }

    // 4. Missing practical example / case study
    if (!hasExample && bullets.length >= 2 && items.length < 10) {
      gapsDetected.push(`Slide ${s.slideNumber} ("${s.title}") belum memuat contoh kasus atau penerapan praktis.`);
      items.push({
        id: uuidv4(),
        slideNumber: s.slideNumber,
        slideTitle: s.title,
        type: 'Contoh Kasus',
        originalMaterial: bullets.slice(0, 3).map((b) => b.text).join(' • '),
        enrichmentContent: `[Mode Simulasi] Tambahkan satu studi kasus nyata atau skenario sehari-hari yang menggambarkan penerapan "${s.title}" (misalnya pada industri, penelitian, atau proyek mahasiswa) untuk memperkuat retensi memori.`,
        reason: 'Slide memuat beberapa poin teori tetapi belum menyertakan contoh penerapan konkret.',
        references: [],
        addedToNotes: false,
        removed: false,
      });
    }

    // 5. Diagram / image without OCR description
    if (hasImages && s.images.some((im) => !im.ocrText)) {
      gapsDetected.push(`Slide ${s.slideNumber} memuat ${s.images.length} gambar/diagram yang mungkin menyimpan informasi visual tambahan.`);
      items.push({
        id: uuidv4(),
        slideNumber: s.slideNumber,
        slideTitle: s.title,
        type: 'Penerapan Praktis',
        originalMaterial: `Visual pada Slide ${s.slideNumber}: ${s.images.map((im) => im.altText).join(', ')}`,
        enrichmentContent: `[Mode Simulasi] Slide ini mengandung elemen visual/diagram. Aktifkan Vision AI (OPENAI_API_KEY atau GEMINI_API_KEY dengan VISION_ENABLED=true) agar sistem dapat membaca label diagram secara otomatis, atau tambahkan ringkasan alur gambar di sini.`,
        reason: 'Informasi di dalam gambar/diagram tidak selalu tertulis pada teks slide.',
        references: [],
        addedToNotes: false,
        removed: false,
      });
    }
  }

  // Ensure at least one enrichment item for comparison/theory
  if (items.length === 0 && slides.length > 0) {
    items.push({
      id: uuidv4(),
      slideNumber: slides[0].slideNumber,
      slideTitle: slides[0].title,
      type: 'Teori Pendukung',
      originalMaterial: slides[0].bodyText?.join(' ') || slides[0].title,
      enrichmentContent: `[Mode Simulasi] Materi "${mainTopic}" sudah cukup deskriptif. Untuk pendalaman lebih jauh, buat tabel perbandingan antarkonsep utama dan hubungkan teori ini dengan studi kasus terkini.`,
      reason: 'Saran penguatan pemahaman tingkat lanjut.',
      references: [],
      addedToNotes: false,
      removed: false,
    });
  }

  const completenessScore = Math.max(
    42,
    Math.min(92, Math.round(62 + (slides.reduce((a, s) => a + Math.min(s.wordCount, 80), 0) / Math.max(1, slides.length)) * 0.35 - Math.min(gapsDetected.length * 2.5, 22)))
  );

  return {
    evaluation: {
      mainTopic,
      subtopics,
      completenessScore,
      summary: `[Mode Simulasi] Analisis struktural terhadap ${slides.length} slide menemukan ${gapsDetected.length} area yang dapat diperkaya dengan definisi, penjelasan rumus, atau contoh penerapan. Hubungkan LLM API key untuk penjelasan akademik penuh.`,
      gapsDetected: gapsDetected.slice(0, 8),
      recommendations: [
        'Lengkapi slide yang memiliki teks singkat dengan definisi inti.',
        'Tambahkan contoh kasus nyata untuk setiap konsep teoritis.',
        'Jelaskan arti setiap variabel jika slide memuat rumus.',
        'Hubungkan konsep antarslide menggunakan Learning Mind Map.',
      ],
    },
    items: items.slice(0, 12),
    is_simulated: true,
    ai_provider: 'demo',
    ai_model: 'smartnotes-heuristic-v1',
  };
}


export function generateDemoMindMap(material, enrichmentItems = [], sourceMode = 'original') {
  const slides = material.slides || [];
  const title = material.title || slides[0]?.title || 'Topik Utama';
  const groups = groupSlidesByTheme(slides, 5);
  const children = groups.map((group, index) => {
    const concepts = deduplicate(group.slides.flatMap(slideTextItems)).slice(0, 3).map((value, childIndex) => ({
      id: `theme-${index + 1}-concept-${childIndex + 1}`,
      label: shortConceptLabel(value),
      description: value,
      kind: 'concept',
      source: 'original',
      children: [],
    }));
    const formula = deduplicate(group.slides.flatMap((s) => s.formulas || []))[0];
    if (formula && concepts.length < 4) concepts.push({
      id: `theme-${index + 1}-formula`,
      label: shortConceptLabel('Rumus ' + formula),
      description: formula,
      kind: 'formula',
      source: 'original',
      children: [],
    });
    if (sourceMode === 'complete' && concepts.length < 4) {
      const enrichment = enrichmentItems.find((item) => !item.removed && group.slides.some((s) => s.slideNumber === item.slideNumber));
      if (enrichment) concepts.push({
        id: `theme-${index + 1}-enrichment`,
        label: shortConceptLabel(enrichment.type || 'Pengayaan'),
        description: enrichment.enrichmentContent,
        kind: 'enrichment',
        source: 'enrichment',
        children: [],
      });
    }
    return {
      id: `theme-${index + 1}`,
      label: shortConceptLabel(group.slides[0]?.title || 'Tema Utama'),
      description: `Kelompok konsep dari ${group.slides.length} bagian materi.`,
      kind: 'branch', source: 'original',
      color: BRANCH_COLORS[index % BRANCH_COLORS.length],
      collapsed: false, children: concepts,
    };
  });
  return {
    title: `Mind Map (${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'}) – ${title}`,
    source_mode: sourceMode,
    tree_data: {
      id: 'root', label: title,
      description: 'Peta konsep ringkas berdasarkan tema utama materi.',
      kind: 'root', source: 'original', children,
    },
    is_simulated: true, ai_provider: 'demo', ai_model: 'smartnotes-heuristic-v2',
  };
}
