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

export function generateDemoNotes(material, style = 'structured') {
  const slides = material.slides || [];
  const mainTitle = material.title || slides[0]?.title || 'Materi Kuliah';
  const sourceSlides = slides.map((s) => s.slideNumber);
  const allFormulas = deduplicate(slides.flatMap((s) => s.formulas || []));
  const allMetrics = deduplicate(slides.flatMap((s) => s.metrics || []));

  const lines = [];
  const sections = [];

  if (style === 'quick') {
    lines.push(`# Ringkasan Cepat: ${mainTitle}`);
    lines.push('');
    lines.push(`> **Catatan Mode Simulasi (Demo):** Hasil ini disusun secara otomatis dari struktur ${slides.length} slide yang diunggah. Aktifkan API Key LLM di konfigurasi server untuk sintesis AI penuh.`);
    lines.push('');
    lines.push('## Inti Materi');

    for (const s of slides) {
      const points = deduplicate(
        (s.bullets?.length ? s.bullets.map((b) => b.text) : s.bodyText || [])
      ).slice(0, 3);
      if (points.length === 0) {
        lines.push(`- **${s.title}** *(Slide ${s.slideNumber})*`);
      } else {
        lines.push(`- **${s.title}** *(Slide ${s.slideNumber})*: ${points.join(' · ')}`);
      }
      sections.push({
        heading: s.title,
        slideNumbers: [s.slideNumber],
        summary: points.join('; '),
      });
    }

    if (allFormulas.length > 0 || allMetrics.length > 0) {
      lines.push('');
      lines.push('## Data & Rumus Penting');
      for (const f of allFormulas) lines.push(`- Rumus: \`${f}\``);
      if (allMetrics.length > 0) lines.push(`- Angka/Metrik kunci: ${allMetrics.join(', ')}`);
    }

    lines.push('');
    lines.push('## Poin Hafalan Cepat');
    const takeaways = slides.slice(0, 5).map((s) => `Pahami hubungan konsep pada **${s.title}** (Slide ${s.slideNumber}).`);
    for (const t of takeaways) lines.push(`- ${t}`);
  } else if (style === 'detailed') {
    lines.push(`# Catatan Mendalam: ${mainTitle}`);
    lines.push('');
    lines.push(`> **Mode Simulasi (Demo):** Disusun langsung dari isi ${slides.length} slide asli dengan pengorganisasian hierarkis dan penanda nomor slide. Tidak ada fakta eksternal yang dikarang.`);
    lines.push('');
    lines.push('## 1. Gambaran Umum & Alur Pembelajaran');
    lines.push(
      `Presentasi ini mencakup **${slides.length} slide** dengan topik utama **${mainTitle}**. Pembahasan disusun berurutan mulai dari ` +
      slides.slice(0, 4).map((s) => `*${s.title}* (Slide ${s.slideNumber})`).join(' → ') +
      (slides.length > 4 ? ` hingga *${slides[slides.length - 1].title}* (Slide ${slides.length}).` : '.')
    );
    lines.push('');

    slides.forEach((s, idx) => {
      lines.push(`## ${idx + 2}. ${s.title} *(Slide ${s.slideNumber})*`);
      const points = deduplicate(s.bodyText || []);
      const terms = extractKeyTerms(s);

      if (points.length > 0) {
        lines.push('### Uraian Konsep');
        points.forEach((p, pIdx) => {
          const level = s.bullets?.[pIdx]?.level || 0;
          const indent = '  '.repeat(Math.min(level, 2));
          lines.push(`${indent}- ${p}`);
        });
        lines.push('');
      } else {
        lines.push('*Slide ini berfokus pada judul/visual tanpa paragraf panjang. Periksa gambar atau catatan dosen pada slide asli.*');
        lines.push('');
      }

      if (terms.length > 0) {
        lines.push('### Istilah Kunci yang Muncul');
        lines.push(`Istilah yang perlu dipahami lebih lanjut pada bagian ini: ${terms.map((t) => `\`${t}\``).join(', ')}.`);
        lines.push('');
      }

      if (s.formulas?.length > 0) {
        lines.push('### Rumus / Persamaan');
        s.formulas.forEach((f) => lines.push(`- \`${f}\``));
        lines.push('');
      }

      if (s.tables?.length > 0) {
        lines.push('### Tabel Data dari Slide');
        s.tables.forEach((tbl) => {
          lines.push(formatTableMarkdown(tbl));
          lines.push('');
        });
      }

      if (s.speakerNotes) {
        lines.push('### Catatan Presenter');
        lines.push(`> ${s.speakerNotes}`);
        lines.push('');
      }

      if (s.images?.length > 0) {
        lines.push(`*Visual terdeteksi (${s.images.length} gambar/diagram):* ${s.images.map((im) => im.altText).join('; ')}.`);
        lines.push('');
      }

      if (idx > 0) {
        lines.push(`**Keterkaitan Antartopik:** Materi pada slide ini melanjutkan pembahasan **${slides[idx - 1].title}** (Slide ${slides[idx - 1].slideNumber})${idx + 1 < slides.length ? ` dan menjadi landasan menuju **${slides[idx + 1].title}** (Slide ${slides[idx + 1].slideNumber}).` : '.'}`);
        lines.push('');
      }

      sections.push({
        heading: s.title,
        slideNumbers: [s.slideNumber],
        summary: points.slice(0, 2).join(' '),
      });
    });

    lines.push(`## ${slides.length + 2}. Ringkasan Hubungan & Checklist Penguasaan`);
    if (allFormulas.length > 0) {
      lines.push(`- **Rumus yang harus dikuasai:** ${allFormulas.map((f) => `\`${f}\``).join(', ')}`);
    }
    if (allMetrics.length > 0) {
      lines.push(`- **Angka & metrik penting:** ${allMetrics.join(', ')}`);
    }
    lines.push('- Pastikan Anda dapat menjelaskan kembali setiap judul bagian di atas dengan kalimat sendiri.');
    lines.push('- Gunakan tab **Material Enrichment** untuk meninjau konsep yang belum dijelaskan rinci di dalam slide.');
  } else {
    // structured (default)
    lines.push(`# Catatan Terstruktur: ${mainTitle}`);
    lines.push('');
    lines.push(`> **Mode Simulasi (Demo):** Catatan disusun otomatis dari ${slides.length} slide yang diunggah. Tambahkan API Key AI di `.concat('`.env`', ' untuk analisis bahasa alami tingkat lanjut.'));
    lines.push('');
    lines.push('## Tujuan & Peta Materi');
    lines.push(`Materi **${mainTitle}** terdiri atas ${slides.length} slide yang mencakup pokok bahasan berikut:`);
    slides.forEach((s) => {
      lines.push(`- **Slide ${s.slideNumber}:** ${s.title}`);
    });
    lines.push('');

    slides.forEach((s, idx) => {
      lines.push(`## ${idx + 1}. ${s.title}`);
      lines.push(`*Sumber: Slide ${s.slideNumber}*`);
      lines.push('');

      const points = deduplicate(s.bodyText || []);
      if (points.length > 0) {
        points.forEach((p, pIdx) => {
          const level = s.bullets?.[pIdx]?.level || 0;
          const indent = '  '.repeat(Math.min(level, 2));
          lines.push(`${indent}- ${p}`);
        });
      } else {
        lines.push('- *(Topik pengantar / visual; tinjau diagram atau tambahkan penjelasan pada Material Enrichment.)*');
      }

      if (s.formulas?.length > 0) {
        lines.push('');
        lines.push('**Rumus Penting:**');
        s.formulas.forEach((f) => lines.push(`- \`${f}\``));
      }

      if (s.tables?.length > 0) {
        lines.push('');
        lines.push('**Tabel Ringkas:**');
        s.tables.forEach((tbl) => {
          lines.push(formatTableMarkdown(tbl));
          lines.push('');
        });
      }

      if (s.speakerNotes) {
        lines.push('');
        lines.push(`> **Catatan Dosen:** ${s.speakerNotes}`);
      }

      lines.push('');
      sections.push({
        heading: s.title,
        slideNumbers: [s.slideNumber],
        summary: points.slice(0, 2).join('; '),
      });
    });

    lines.push('## Kesimpulan');
    lines.push(
      `Secara keseluruhan, presentasi **${mainTitle}** menyajikan alur pemahaman dari **${slides[0]?.title || 'pengantar'}** ` +
      `sampai **${slides[slides.length - 1]?.title || 'penutup'}**.`
    );
    if (allFormulas.length > 0) {
      lines.push(`Perhatikan khusus rumus yang muncul: ${allFormulas.map((f) => `\`${f}\``).join(', ')}.`);
    }
    if (allMetrics.length > 0) {
      lines.push(`Angka penting yang tercatat pada slide: ${allMetrics.join(', ')}.`);
    }
  }

  const content_markdown = lines.join('\n');
  return {
    title: `${style === 'quick' ? 'Quick Notes' : style === 'detailed' ? 'Detailed Notes' : 'Structured Notes'} – ${mainTitle}`,
    style,
    content_markdown,
    sections,
    source_slides: sourceSlides,
    word_count: countWords(content_markdown),
    is_simulated: true,
    ai_provider: 'demo',
    ai_model: 'smartnotes-heuristic-v1',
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
  const mainTopic = material.title || slides[0]?.title || 'Topik Utama';

  const rootId = 'root';
  const branchNodes = [];

  slides.forEach((slide, idx) => {
    const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    const branchId = `branch-${slide.slideNumber}`;
    const children = [];

    const bullets = deduplicate(slide.bodyText || []).slice(0, 4);
    bullets.forEach((text, bIdx) => {
      const subId = `sub-${slide.slideNumber}-${bIdx + 1}`;
      const shortLabel = text.length > 56 ? `${text.slice(0, 53)}...` : text;
      children.push({
        id: subId,
        label: shortLabel,
        description: text,
        kind: 'concept',
        slideNumber: slide.slideNumber,
        source: 'original',
        children: [],
      });
    });

    (slide.formulas || []).slice(0, 2).forEach((f, fIdx) => {
      children.push({
        id: `formula-${slide.slideNumber}-${fIdx + 1}`,
        label: `Rumus: ${f}`,
        description: `Rumus tercatat pada Slide ${slide.slideNumber}: ${f}`,
        kind: 'formula',
        slideNumber: slide.slideNumber,
        source: 'original',
        children: [],
      });
    });

    if (sourceMode === 'complete') {
      const slideEnrichments = enrichmentItems.filter(
        (e) => e.slideNumber === slide.slideNumber && !e.removed
      );
      slideEnrichments.slice(0, 2).forEach((enr, eIdx) => {
        children.push({
          id: `enr-${slide.slideNumber}-${eIdx + 1}`,
          label: `+ ${enr.type}`,
          description: enr.enrichmentContent,
          kind: 'enrichment',
          slideNumber: slide.slideNumber,
          source: 'enrichment',
          children: [],
        });
      });
    }

    branchNodes.push({
      id: branchId,
      label: slide.title,
      description: `Slide ${slide.slideNumber} — ${slide.wordCount || 0} kata`,
      kind: 'branch',
      slideNumber: slide.slideNumber,
      source: 'original',
      color,
      collapsed: false,
      children,
    });
  });

  const treeData = {
    id: rootId,
    label: mainTopic,
    description: `${slides.length} slide • Mode: ${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'}`,
    kind: 'root',
    source: 'original',
    children: branchNodes,
  };

  return {
    title: `Mind Map (${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'}) – ${mainTopic}`,
    source_mode: sourceMode,
    tree_data: treeData,
    is_simulated: true,
    ai_provider: 'demo',
    ai_model: 'smartnotes-heuristic-v1',
  };
}
