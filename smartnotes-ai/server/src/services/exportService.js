import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ShadingType,
} from 'docx';
import PDFDocument from 'pdfkit';

function stripMarkdownInline(text) {
  return String(text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1 ($2)');
}

function parseInlineRuns(text, baseOptions = {}) {
  const runs = [];
  const regex = /(\*\*.*?\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push(new TextRun({ text: text.slice(lastIndex, match.index), ...baseOptions }));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      runs.push(new TextRun({ text: token.slice(2, -2), bold: true, ...baseOptions }));
    } else if (token.startsWith('*') && token.endsWith('*')) {
      runs.push(new TextRun({ text: token.slice(1, -1), italics: true, ...baseOptions }));
    } else if (token.startsWith('`') && token.endsWith('`')) {
      runs.push(
        new TextRun({
          text: token.slice(1, -1),
          font: 'Courier New',
          color: '5B21B6',
          ...baseOptions,
        })
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    runs.push(new TextRun({ text: text.slice(lastIndex), ...baseOptions }));
  }
  return runs.length ? runs : [new TextRun({ text: '', ...baseOptions })];
}

export async function generateNotesDocxBuffer({ title, contentMarkdown, isSimulated = false, subtitle = '' }) {
  const children = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: subtitle || 'Dihasilkan oleh SmartNotes AI',
          color: '64748B',
          size: 20,
        }),
      ],
      spacing: { after: isSimulated ? 120 : 240 },
    }),
  ];

  if (isSimulated) {
    children.push(
      new Paragraph({
        shading: { type: ShadingType.CLEAR, fill: 'FEF3C7' },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: 'D97706' } },
        spacing: { after: 240, before: 60 },
        indent: { left: 160, right: 160 },
        children: [
          new TextRun({
            text: 'Catatan Mode Simulasi (Demo): ',
            bold: true,
            color: '92400E',
            size: 20,
          }),
          new TextRun({
            text: 'Dokumen ini dihasilkan oleh mesin demo berbasis struktur slide asli karena API AI belum dikonfigurasi.',
            color: '92400E',
            size: 20,
          }),
        ],
      })
    );
  }

  const lines = String(contentMarkdown || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      children.push(new Paragraph({ spacing: { after: 80 } }));
      continue;
    }

    if (line.startsWith('### ')) {
      children.push(
        new Paragraph({
          text: stripMarkdownInline(line.slice(4)),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
        })
      );
    } else if (line.startsWith('## ')) {
      children.push(
        new Paragraph({
          text: stripMarkdownInline(line.slice(3)),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 100 },
        })
      );
    } else if (line.startsWith('# ')) {
      children.push(
        new Paragraph({
          text: stripMarkdownInline(line.slice(2)),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (line.startsWith('> ')) {
      children.push(
        new Paragraph({
          shading: { type: ShadingType.CLEAR, fill: 'F5F3FF' },
          border: { left: { style: BorderStyle.SINGLE, size: 12, color: '7C3AED' } },
          indent: { left: 200, right: 160 },
          spacing: { before: 80, after: 100 },
          children: parseInlineRuns(line.slice(2), { color: '374151', size: 21 }),
        })
      );
    } else if (/^\s*[-*]\s+/.test(rawLine)) {
      const indentSpaces = rawLine.match(/^(\s*)/)?.[1]?.length || 0;
      const level = Math.min(2, Math.floor(indentSpaces / 2));
      const text = rawLine.replace(/^\s*[-*]\s+/, '');
      children.push(
        new Paragraph({
          bullet: { level },
          spacing: { after: 60 },
          children: parseInlineRuns(text, { size: 22 }),
        })
      );
    } else if (line.startsWith('|')) {
      if (/^\|[\s\-|]+\|$/.test(line.trim())) continue;
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [new TextRun({ text: line.replace(/\|/g, '  •  ').trim(), font: 'Courier New', size: 19 })],
        })
      );
    } else {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          alignment: AlignmentType.LEFT,
          children: parseInlineRuns(line, { size: 22 }),
        })
      );
    }
  }

  const doc = new Document({
    creator: 'SmartNotes AI',
    title,
    description: 'Catatan pembelajaran dari SmartNotes AI',
    sections: [
      {
        properties: { page: { margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 } } },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export async function generateEnrichmentDocxBuffer({ title, evaluation, items, isSimulated = false }) {
  const md = [
    `# Material Enrichment: ${title}`,
    '',
    `## Ringkasan Evaluasi Kelengkapan`,
    `Skor Kelengkapan Materi Asli: **${evaluation?.completenessScore ?? 0}%**`,
    '',
    evaluation?.summary || '',
    '',
    ...(evaluation?.gapsDetected?.length
      ? ['### Bagian yang Membutuhkan Penguatan', ...evaluation.gapsDetected.map((g) => `- ${g}`), '']
      : []),
    '## Rincian Materi (Terpisah: Original vs AI Enrichment)',
    '',
  ];

  (items || [])
    .filter((it) => !it.removed)
    .forEach((it, idx) => {
      md.push(`### ${idx + 1}. Slide ${it.slideNumber}: ${it.slideTitle} [${it.type}]`);
      md.push(`**ORIGINAL MATERIAL:** ${it.originalMaterial || '—'}`);
      md.push('');
      md.push(`> **AI ENRICHMENT (${it.type}):** ${it.enrichmentContent || '—'}`);
      if (it.reason) md.push(`*Alasan:* ${it.reason}`);
      if (it.references?.length) {
        md.push('**Referensi:**');
        it.references.forEach((r) => {
          md.push(`- ${r.title}${r.author ? ` — ${r.author}` : ''}${r.year ? ` (${r.year})` : ''}${r.url ? ` ${r.url}` : ''}`);
        });
      }
      md.push('');
    });

  return generateNotesDocxBuffer({
    title: `Material Enrichment – ${title}`,
    contentMarkdown: md.join('\n'),
    isSimulated,
    subtitle: 'Perbandingan Original Material (PPT) dan AI Enrichment',
  });
}

export function generateNotesPdfBuffer({ title, contentMarkdown, isSimulated = false, subtitle = '' }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 52, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header accent bar
    doc.rect(0, 0, doc.page.width, 8).fill('#6D28D9');
    doc.moveDown(0.6);

    doc.fontSize(20).fillColor('#111827').font('Helvetica-Bold').text(title);
    doc.moveDown(0.25);
    doc.fontSize(10).fillColor('#64748B').font('Helvetica').text(subtitle || 'SmartNotes AI – Intelligent Study Assistant');
    doc.moveDown(0.6);

    if (isSimulated) {
      doc
        .fontSize(9)
        .fillColor('#92400E')
        .font('Helvetica-Bold')
        .text('MODE SIMULASI (DEMO): Dihasilkan dari struktur slide asli karena API AI belum dikonfigurasi.');
      doc.moveDown(0.6);
    }

    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(52, doc.y).lineTo(doc.page.width - 52, doc.y).stroke();
    doc.moveDown(0.8);

    const lines = String(contentMarkdown || '').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim()) {
        doc.moveDown(0.35);
        continue;
      }

      if (doc.y > doc.page.height - 72) {
        doc.addPage();
      }

      if (line.startsWith('# ')) {
        doc.moveDown(0.4);
        doc.fontSize(15).fillColor('#1E1B4B').font('Helvetica-Bold').text(stripMarkdownInline(line.slice(2)));
        doc.moveDown(0.25);
      } else if (line.startsWith('## ')) {
        doc.moveDown(0.35);
        doc.fontSize(12.5).fillColor('#4C1D95').font('Helvetica-Bold').text(stripMarkdownInline(line.slice(3)));
        doc.moveDown(0.18);
      } else if (line.startsWith('### ')) {
        doc.moveDown(0.2);
        doc.fontSize(11).fillColor('#1D4ED8').font('Helvetica-Bold').text(stripMarkdownInline(line.slice(4)));
        doc.moveDown(0.1);
      } else if (line.startsWith('> ')) {
        doc.fontSize(9.5).fillColor('#475569').font('Helvetica-Oblique').text(stripMarkdownInline(line.slice(2)), {
          indent: 14,
        });
        doc.moveDown(0.15);
      } else if (/^\s*[-*]\s+/.test(rawLine)) {
        const text = stripMarkdownInline(rawLine.replace(/^\s*[-*]\s+/, ''));
        doc.fontSize(10).fillColor('#1F2937').font('Helvetica').text(`•  ${text}`, { indent: 12 });
      } else if (line.startsWith('|')) {
        if (/^\|[\s\-|]+\|$/.test(line.trim())) continue;
        doc.fontSize(8.5).fillColor('#334155').font('Courier').text(line);
      } else {
        doc.fontSize(10).fillColor('#1F2937').font('Helvetica').text(stripMarkdownInline(line));
      }
    }

    doc.end();
  });
}
