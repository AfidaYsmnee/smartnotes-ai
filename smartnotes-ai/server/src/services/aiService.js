import { v4 as uuidv4 } from 'uuid';
import { config, getActiveAIInfo } from '../config.js';
import {
  generateDemoNotes,
  generateDemoEnrichment,
  generateDemoMindMap,
} from './demoEngine.js';

const MAX_CHARS_PER_CHUNK = 9000;

function slidesToContextText(slides) {
  return slides
    .map((s) => {
      const lines = [`[Slide ${s.slideNumber}] ${s.title}`];
      if (s.bodyText?.length) {
        lines.push(...s.bodyText.map((b) => `- ${b}`));
      }
      if (s.tables?.length) {
        s.tables.forEach((t, idx) => {
          lines.push(`Tabel ${idx + 1}:`);
          t.forEach((r) => lines.push(`  | ${r.join(' | ')} |`));
        });
      }
      if (s.formulas?.length) {
        lines.push(`Rumus: ${s.formulas.join('; ')}`);
      }
      if (s.speakerNotes) {
        lines.push(`Catatan presenter: ${s.speakerNotes}`);
      }
      if (s.images?.length) {
        lines.push(
          `Gambar/diagram: ${s.images.map((im) => im.ocrText || im.altText).join('; ')}`
        );
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

function chunkSlides(slides, maxChars = MAX_CHARS_PER_CHUNK) {
  const chunks = [];
  let current = [];
  let currentLen = 0;

  for (const s of slides) {
    const text = slidesToContextText([s]);
    if (current.length > 0 && currentLen + text.length > maxChars) {
      chunks.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(s);
    currentLen += text.length;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

async function callLLM({ systemPrompt, userPrompt, jsonMode = false }) {
  const ai = getActiveAIInfo();
  if (ai.mode !== 'live') {
    throw new Error('NO_LIVE_AI_KEY');
  }

  if (ai.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ai.model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${txt.slice(0, 200)}`);
    }
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  }

  // OpenAI / OpenAI-compatible
  const res = await fetch(`${config.openaiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: ai.model,
      temperature: 0.3,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`LLM API error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function safeParseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return JSON.parse(fenced[1]);
    const braceStart = text.indexOf('{');
    const braceEnd = text.lastIndexOf('}');
    if (braceStart !== -1 && braceEnd > braceStart) {
      return JSON.parse(text.slice(braceStart, braceEnd + 1));
    }
    throw new Error('Failed to parse JSON response from AI.');
  }
}

export async function generateSmartNotes(material, style = 'structured') {
  const ai = getActiveAIInfo();
  if (ai.mode !== 'live') {
    return generateDemoNotes(material, style);
  }

  const styleInstructions = {
    quick:
      'Buat QUICK NOTES: sangat ringkas, poin-poin inti saja, maksimal 3-5 poin per bagian, mudah dibaca cepat menjelang ujian.',
    structured:
      'Buat STRUCTURED NOTES: sistematis dengan judul, subjudul, penjelasan konsep, definisi istilah akademik, contoh dari slide, tabel/rumus jika ada, dan kesimpulan.',
    detailed:
      'Buat DETAILED NOTES: mendalam, jelaskan setiap konsep dengan jelas, tunjukkan hubungan antartopik, pertahankan seluruh rumus/angka/tabel, dan berikan contoh penerapan yang sesuai konteks slide.',
  };

  const systemPrompt =
    'Anda adalah asisten belajar akademik berbahasa Indonesia bernama SmartNotes AI. ' +
    'Aturan wajib: (1) Gunakan isi PPT sebagai sumber utama. ' +
    '(2) Jangan mengarang fakta di luar materi. ' +
    '(3) Cantumkan referensi nomor slide seperti (Slide 2) pada setiap bagian. ' +
    '(4) Jangan hanya menyalin mentah; susun ulang dengan bahasa Indonesia yang jernih, hindari pengulangan, jelaskan istilah akademik yang ada. ' +
    '(5) Pertahankan semua rumus, angka, tabel, dan data penting. ' +
    'Gunakan format Markdown yang bersih.';

  try {
    const slides = material.slides || [];
    const chunks = chunkSlides(slides);
    let finalMarkdown = '';

    if (chunks.length === 1) {
      const prompt = `${styleInstructions[style] || styleInstructions.structured}\n\nJudul Materi: ${material.title}\n\nIsi Slide:\n${slidesToContextText(chunks[0])}`;
      finalMarkdown = await callLLM({ systemPrompt, userPrompt: prompt });
    } else {
      // Chunked processing to preserve context across very long decks
      const partials = [];
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const partPrompt = `Bagian ${i + 1} dari ${chunks.length} (Slide ${c[0].slideNumber}–${c[c.length - 1].slideNumber}).\n${styleInstructions[style] || styleInstructions.structured}\nRingkas dan olah bagian ini sambil mempertahankan seluruh rumus, data, dan nomor slide.\n\n${slidesToContextText(c)}`;
        partials.push(await callLLM({ systemPrompt, userPrompt: partPrompt }));
      }
      const mergePrompt = `Gabungkan bagian-bagian catatan berikut menjadi satu dokumen ${style.toUpperCase()} NOTES yang koheren untuk "${material.title}". Hilangkan pengulangan namun pertahankan seluruh konsep, rumus, angka, dan penanda nomor slide (Slide X).\n\n${partials.join('\n\n---\n\n')}`;
      finalMarkdown = await callLLM({ systemPrompt, userPrompt: mergePrompt });
    }

    const wordCount = finalMarkdown.trim().split(/\s+/).filter(Boolean).length;
    return {
      title: `${style === 'quick' ? 'Quick Notes' : style === 'detailed' ? 'Detailed Notes' : 'Structured Notes'} – ${material.title}`,
      style,
      content_markdown: finalMarkdown,
      sections: slides.map((s) => ({ heading: s.title, slideNumbers: [s.slideNumber] })),
      source_slides: slides.map((s) => s.slideNumber),
      word_count: wordCount,
      is_simulated: false,
      ai_provider: ai.provider,
      ai_model: ai.model,
    };
  } catch (err) {
    console.warn('[aiService] Falling back to demo notes:', err.message);
    const fallback = generateDemoNotes(material, style);
    fallback.fallback_reason = err.message;
    return fallback;
  }
}

export async function generateMaterialEnrichment(material) {
  const ai = getActiveAIInfo();
  if (ai.mode !== 'live') {
    return generateDemoEnrichment(material);
  }

  const systemPrompt =
    'Anda adalah evaluator kurikulum akademik berbahasa Indonesia. ' +
    'Tugas Anda mengevaluasi kelengkapan presentasi dosen dan menghasilkan materi pengayaan yang jelas dipisahkan antara ORIGINAL MATERIAL dan AI ENRICHMENT. ' +
    'DILARANG membuat DOI, tahun, penulis, atau tautan referensi palsu. Jika tidak yakin URL/DOI pasti, kosongkan field references. ' +
    'Kembalikan JSON valid dengan skema: ' +
    '{"evaluation":{"mainTopic":"string","completenessScore":number,"summary":"string","gapsDetected":["string"],"recommendations":["string"],"subtopics":[{"slideNumber":number,"title":"string"}]},"items":[{"slideNumber":number,"slideTitle":"string","type":"Penjelasan Konsep|Teori Pendukung|Definisi|Contoh Kasus|Penerapan Praktis|Perbandingan Konsep|Penjelasan Rumus","originalMaterial":"string","enrichmentContent":"string","reason":"string","references":[{"title":"string","author":"string","year":"string","url":"string"}]}]}';

  const userPrompt = `Evaluasi kelengkapan materi "${material.title}" (${material.slide_count} slide) berikut dan hasilkan maksimal 10 item pengayaan yang paling berdampak bagi pemahaman mahasiswa:\n\n${slidesToContextText((material.slides || []).slice(0, 30))}`;

  try {
    const raw = await callLLM({ systemPrompt, userPrompt, jsonMode: true });
    const parsed = safeParseJson(raw);
    const items = (parsed.items || []).map((item) => ({
      id: uuidv4(),
      slideNumber: Number(item.slideNumber) || 1,
      slideTitle: item.slideTitle || `Slide ${item.slideNumber || 1}`,
      type: item.type || 'Penjelasan Konsep',
      originalMaterial: item.originalMaterial || '',
      enrichmentContent: item.enrichmentContent || '',
      reason: item.reason || '',
      references: Array.isArray(item.references) ? item.references : [],
      addedToNotes: false,
      removed: false,
    }));

    return {
      evaluation: {
        mainTopic: parsed.evaluation?.mainTopic || material.title,
        completenessScore: Math.min(100, Math.max(0, Number(parsed.evaluation?.completenessScore) || 70)),
        summary: parsed.evaluation?.summary || '',
        gapsDetected: Array.isArray(parsed.evaluation?.gapsDetected) ? parsed.evaluation.gapsDetected : [],
        recommendations: Array.isArray(parsed.evaluation?.recommendations) ? parsed.evaluation.recommendations : [],
        subtopics: Array.isArray(parsed.evaluation?.subtopics) ? parsed.evaluation.subtopics : [],
      },
      items,
      is_simulated: false,
      ai_provider: ai.provider,
      ai_model: ai.model,
    };
  } catch (err) {
    console.warn('[aiService] Falling back to demo enrichment:', err.message);
    const fallback = generateDemoEnrichment(material);
    fallback.fallback_reason = err.message;
    return fallback;
  }
}

const BRANCH_COLORS = [
  { bg: '#F5F3FF', border: '#7C3AED', text: '#5B21B6', accent: '#7C3AED' },
  { bg: '#EFF6FF', border: '#2563EB', text: '#1E40AF', accent: '#2563EB' },
  { bg: '#ECFDF5', border: '#059669', text: '#065F46', accent: '#059669' },
  { bg: '#FFF7ED', border: '#EA580C', text: '#9A3412', accent: '#EA580C' },
  { bg: '#FDF2F8', border: '#DB2777', text: '#9D174D', accent: '#DB2777' },
  { bg: '#F0F9FF', border: '#0284C7', text: '#075985', accent: '#0284C7' },
];

export async function generateMindMap(material, enrichmentItems = [], sourceMode = 'original') {
  const ai = getActiveAIInfo();
  if (ai.mode !== 'live') {
    return generateDemoMindMap(material, enrichmentItems, sourceMode);
  }

  const enrText =
    sourceMode === 'complete' && enrichmentItems.length > 0
      ? `\n\nMateri Pengayaan Terpilih (tandai node dengan source="enrichment"):\n${enrichmentItems
          .filter((e) => !e.removed)
          .map((e) => `- [Slide ${e.slideNumber}] ${e.type}: ${e.enrichmentContent}`)
          .join('\n')}`
      : '';

  const systemPrompt =
    'Anda adalah perancang peta konsep pembelajaran (Mind Map). Kembalikan JSON valid dengan struktur pohon:\n' +
    '{"label":"Topik Utama","description":"ringkasan singkat","children":[{"label":"Cabang Utama","description":"penjelasan","slideNumber":1,"source":"original","children":[{"label":"Subtopik/Detail","description":"definisi/rumus/contoh","kind":"concept|formula|example|enrichment","slideNumber":1,"source":"original|enrichment"}]}]}\n' +
    'Buat 4-8 cabang utama yang rapi, mudah dibaca (label maksimal 6-8 kata), dan tidak mengarang fakta.';

  const userPrompt = `Buat mind map dalam mode "${sourceMode === 'complete' ? 'Complete Notes (PPT + Pengayaan)' : 'Original PPT'}" untuk materi "${material.title}":\n\n${slidesToContextText((material.slides || []).slice(0, 25))}${enrText}`;

  try {
    const raw = await callLLM({ systemPrompt, userPrompt, jsonMode: true });
    const parsed = safeParseJson(raw);

    const hydrateNode = (node, depth = 0, branchIdx = 0) => {
      const id = depth === 0 ? 'root' : `n-${uuidv4().slice(0, 8)}`;
      const color = depth === 1 ? BRANCH_COLORS[branchIdx % BRANCH_COLORS.length] : undefined;
      return {
        id,
        label: String(node.label || 'Konsep').slice(0, 80),
        description: String(node.description || ''),
        kind: depth === 0 ? 'root' : depth === 1 ? 'branch' : node.kind || 'concept',
        slideNumber: node.slideNumber ? Number(node.slideNumber) : undefined,
        source: node.source === 'enrichment' ? 'enrichment' : 'original',
        ...(color ? { color } : {}),
        collapsed: false,
        children: Array.isArray(node.children)
          ? node.children.map((ch, idx) => hydrateNode(ch, depth + 1, depth === 0 ? idx : branchIdx))
          : [],
      };
    };

    const treeData = hydrateNode(parsed, 0, 0);
    return {
      title: `Mind Map (${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'}) – ${material.title}`,
      source_mode: sourceMode,
      tree_data: treeData,
      is_simulated: false,
      ai_provider: ai.provider,
      ai_model: ai.model,
    };
  } catch (err) {
    console.warn('[aiService] Falling back to demo mind map:', err.message);
    const fallback = generateDemoMindMap(material, enrichmentItems, sourceMode);
    fallback.fallback_reason = err.message;
    return fallback;
  }
}
