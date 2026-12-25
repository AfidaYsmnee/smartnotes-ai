import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const JSZip = require('../server/node_modules/jszip');

const samplesDir = path.resolve(__dirname, '../samples');
fs.mkdirSync(samplesDir, { recursive: true });

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SLIDES = [
  {
    title: 'Pengantar Machine Learning & Evaluasi Model',
    bullets: [
      'Mata Kuliah: Kecerdasan Buatan & Sains Data (Semester 5)',
      'Tujuan: Memahami paradigma pembelajaran mesin, alur data, dan metrik evaluasi',
      'Referensi kuliah: Slide 1–7',
    ],
    notes: 'Buka kelas dengan contoh rekomendasi film dan deteksi spam email di kehidupan sehari-hari.',
  },
  {
    title: 'Tiga Paradigma Utama Machine Learning',
    bullets: [
      'Supervised Learning: Model belajar dari data berlabel (contoh: klasifikasi dan regresi)',
      'Unsupervised Learning: Menemukan pola tersembunyi tanpa label (contoh: clustering K-Means)',
      'Reinforcement Learning: Agen belajar melalui reward dan penalti dari lingkungan',
    ],
    notes: 'Tekankan perbedaan keberadaan label target pada dataset training.',
  },
  {
    title: 'Alur Pengembangan Model (ML Pipeline)',
    bullets: [
      'Data Collection & Cleaning: Mengatasi missing values dan outlier',
      'Feature Engineering: Normalisasi, encoding kategorikal, dan pemilihan fitur',
      'Train-Validation-Test Split: Proporsi umum 70% training, 15% validasi, 15% testing',
      'Model Training, Hyperparameter Tuning, dan Deployment',
    ],
    notes: 'Ingatkan bahaya data leakage jika normalisasi dilakukan sebelum pembagian data.',
  },
  {
    title: 'Overfitting vs Underfitting',
    bullets: [
      'Underfitting (High Bias): Model terlalu sederhana, akurasi rendah di data latih dan uji',
      'Overfitting (High Variance): Model menghafal data latih, performa jatuh di data baru',
      'Mitigasi: Cross-Validation, Regularisasi (L1/L2), Dropout, dan menambah data',
    ],
    table: [
      ['Kondisi', 'Error Latih', 'Error Uji', 'Solusi Utama'],
      ['Underfitting', 'Tinggi', 'Tinggi', 'Tambah fitur / kompleksitas'],
      ['Good Fit', 'Rendah', 'Rendah', 'Pertahankan & pantau'],
      ['Overfitting', 'Sangat Rendah', 'Tinggi', 'Regularisasi & cross-validation'],
    ],
    notes: 'Tampilkan kurva bias-variance tradeoff di papan tulis.',
  },
  {
    title: 'Metrik Evaluasi Klasifikasi',
    bullets: [
      'Accuracy = (TP + TN) / (TP + TN + FP + FN)',
      'Precision = TP / (TP + FP)',
      'Recall = TP / (TP + FN)',
      'F1-Score = 2 * (Precision * Recall) / (Precision + Recall)',
      'KPI target sistem deteksi penipuan: Recall >= 92%',
    ],
    notes: 'Jelaskan mengapa accuracy menyesatkan pada dataset imbalanced (misalnya 99% kelas negatif).',
  },
  {
    title: 'Regresi & Gradient Descent',
    bullets: [
      'Regresi Linear: y = wx + b',
      'Loss MSE = (1 / n) * sum((y_i - y_hat_i)^2)',
      'Gradient Descent memperbarui bobot secara iteratif mengikuti gradien negatif',
    ],
    notes: 'Slide ini sengaja ringkas untuk menunjukkan manfaat fitur Material Enrichment.',
  },
  {
    title: 'Etika AI & Kesimpulan',
    bullets: [
      'Hindari bias algoritmik dengan mengaudit representasi dataset',
      'Transparansi dan Explainable AI penting untuk sektor kesehatan dan keuangan',
      'Kesimpulan: Kualitas data dan metrik evaluasi yang tepat lebih menentukan daripada sekadar kompleksitas model',
    ],
    notes: 'Tutup dengan sesi tanya jawab mengenai proyek akhir semester.',
  },
];

function buildSlideXml(slide, idx) {
  let yOffset = 1850000;
  const bulletXml = slide.bullets
    .map(
      (b) => `
      <a:p>
        <a:pPr lvl="0"><a:buChar char="•"/></a:pPr>
        <a:r><a:rPr lang="id-ID" sz="1800"/><a:t>${xmlEscape(b)}</a:t></a:r>
      </a:p>`
    )
    .join('');

  let tableXml = '';
  if (slide.table) {
    yOffset = 4000000;
    const rowsXml = slide.table
      .map(
        (row) => `<a:tr h="420000">${row
          .map(
            (cell) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="id-ID" sz="1300"/><a:t>${xmlEscape(cell)}</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>`
          )
          .join('')}</a:tr>`
      )
      .join('');
    tableXml = `
    <p:graphicFrame>
      <p:nvGraphicFramePr>
        <p:cNvPr id="5" name="Table ${idx + 1}"/>
        <p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>
        <p:nvPr/>
      </p:nvGraphicFramePr>
      <p:xfrm><a:off x="685800" y="${yOffset}"/><a:ext cx="10800000" cy="1800000"/></p:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
          <a:tbl>
            <a:tblPr firstRow="1" bandRow="1"/>
            <a:tblGrid>${slide.table[0].map(() => '<a:gridCol w="2700000"/>').join('')}</a:tblGrid>
            ${rowsXml}
          </a:tbl>
        </a:graphicData>
      </a:graphic>
    </p:graphicFrame>`;
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Title 1"/>
          <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
          <p:nvPr><p:ph type="title"/></p:nvPr>
        </p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="457200"/><a:ext cx="10800000" cy="1050000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="id-ID" sz="3000" b="1"/><a:t>${xmlEscape(slide.title)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="3" name="Content Placeholder 2"/>
          <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
          <p:nvPr><p:ph idx="1"/></p:nvPr>
        </p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1650000"/><a:ext cx="10800000" cy="3600000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          ${bulletXml}
        </p:txBody>
      </p:sp>
      ${tableXml}
    </p:spTree>
  </p:cSld>
</p:sld>`;
}

function buildNotesXml(notesText) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
         xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
         xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Notes Placeholder"/>
          <p:cNvSpPr/>
          <p:nvPr><p:ph type="body" idx="1"/></p:nvPr>
        </p:nvSpPr>
        <p:spPr/>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="id-ID"/><a:t>${xmlEscape(notesText)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`;
}

async function main() {
  const zip = new JSZip();

  const slideOverrides = SLIDES.map(
    (_, i) =>
      `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>` +
      `<Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
  ).join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  const sldIds = SLIDES.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('');
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
</p:presentation>`
  );

  const presRels = SLIDES.map(
    (_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
  ).join('');
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels}</Relationships>`
  );

  SLIDES.forEach((slide, i) => {
    const num = i + 1;
    zip.file(`ppt/slides/slide${num}.xml`, buildSlideXml(slide, i));
    zip.file(
      `ppt/slides/_rels/slide${num}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${num}.xml"/>
</Relationships>`
    );
    zip.file(`ppt/notesSlides/notesSlide${num}.xml`, buildNotesXml(slide.notes || ''));
  });

  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  const outPath = path.join(samplesDir, 'Pengantar_Machine_Learning.pptx');
  fs.writeFileSync(outPath, buffer);
  console.log(`✅ Generated sample PPTX: ${outPath} (${buffer.length} bytes, ${SLIDES.length} slides)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
