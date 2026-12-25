import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getMaterialById,
  listEnrichments,
  getEnrichmentById,
  createEnrichment,
  updateEnrichment,
  listNotes,
  createNote,
  updateNote,
  addHistory,
} from '../services/storage.js';
import { generateMaterialEnrichment } from '../services/aiService.js';
import { generateEnrichmentDocxBuffer, generateNotesPdfBuffer } from '../services/exportService.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const materialId = req.query.materialId || null;
    const enrichments = await listEnrichments(req.user.id, materialId);
    return res.json({ enrichments, latest: enrichments[0] || null });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/generate', async (req, res) => {
  try {
    const { materialId } = req.body || {};
    const material = await getMaterialById(req.user.id, materialId);
    if (!material) return res.status(404).json({ error: 'Materi tidak ditemukan.' });

    const generated = await generateMaterialEnrichment(material);
    const existing = await listEnrichments(req.user.id, material.id);

    let enrichment;
    if (existing.length > 0) {
      enrichment = await updateEnrichment(req.user.id, existing[0].id, generated);
    } else {
      enrichment = await createEnrichment({
        user_id: req.user.id,
        material_id: material.id,
        ...generated,
      });
    }

    await addHistory(req.user.id, {
      material_id: material.id,
      action_type: 'enrichment_generated',
      title: `Analisis Material Enrichment "${material.title}"`,
      description: `Skor kelengkapan: ${enrichment.evaluation?.completenessScore ?? 0}% • ${enrichment.items?.length ?? 0} rekomendasi pengayaan.`,
      metadata: { enrichmentId: enrichment.id, isSimulated: enrichment.is_simulated },
    });

    return res.status(201).json({ enrichment });
  } catch (err) {
    console.error('[enrichments/generate]', err);
    return res.status(500).json({ error: err.message || 'Gagal menganalisis materi.' });
  }
});

// Edit or remove a specific enrichment item
router.put('/:id/items/:itemId', async (req, res) => {
  try {
    const enrichment = await getEnrichmentById(req.user.id, req.params.id);
    if (!enrichment) return res.status(404).json({ error: 'Data pengayaan tidak ditemukan.' });

    const items = (enrichment.items || []).map((it) => {
      if (it.id !== req.params.itemId) return it;
      return {
        ...it,
        ...(req.body.enrichmentContent !== undefined ? { enrichmentContent: String(req.body.enrichmentContent) } : {}),
        ...(req.body.type !== undefined ? { type: String(req.body.type) } : {}),
        ...(req.body.removed !== undefined ? { removed: Boolean(req.body.removed) } : {}),
        ...(req.body.addedToNotes !== undefined ? { addedToNotes: Boolean(req.body.addedToNotes) } : {}),
      };
    });

    const updated = await updateEnrichment(req.user.id, enrichment.id, { items });
    return res.json({ enrichment: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Add selected enrichment item into a Smart Note (creates a structured note if none exists)
router.post('/:id/items/:itemId/add-to-notes', async (req, res) => {
  try {
    const enrichment = await getEnrichmentById(req.user.id, req.params.id);
    if (!enrichment) return res.status(404).json({ error: 'Data pengayaan tidak ditemukan.' });

    const item = (enrichment.items || []).find((it) => it.id === req.params.itemId);
    if (!item) return res.status(404).json({ error: 'Item pengayaan tidak ditemukan.' });

    const material = await getMaterialById(req.user.id, enrichment.material_id);
    const { noteId } = req.body || {};

    let notes = await listNotes(req.user.id, enrichment.material_id);
    let targetNote = noteId ? notes.find((n) => n.id === noteId) : notes[0];

    const addition = [
      '',
      '---',
      '',
      `### [AI ENRICHMENT • ${item.type}] ${item.slideTitle} *(Slide ${item.slideNumber})*`,
      '',
      `> **Original Material:** ${item.originalMaterial || '—'}`,
      '',
      item.enrichmentContent,
      ...(item.references?.length
        ? ['', '**Referensi:**', ...item.references.map((r) => `- ${r.title}${r.author ? ` — ${r.author}` : ''}${r.url ? ` (${r.url})` : ''}`)]
        : []),
    ].join('\n');

    if (!targetNote) {
      targetNote = await createNote({
        user_id: req.user.id,
        material_id: enrichment.material_id,
        title: `Catatan + Pengayaan – ${material?.title || 'Materi'}`,
        style: 'structured',
        content_markdown: `# ${material?.title || 'Catatan Belajar'}\n${addition}`,
        sections: [{ heading: item.slideTitle, slideNumbers: [item.slideNumber] }],
        source_slides: [item.slideNumber],
        is_simulated: enrichment.is_simulated,
        ai_provider: enrichment.ai_provider,
        ai_model: enrichment.ai_model,
        word_count: addition.trim().split(/\s+/).filter(Boolean).length,
      });
    } else {
      const nextContent = `${targetNote.content_markdown}\n${addition}`;
      targetNote = await updateNote(req.user.id, targetNote.id, {
        content_markdown: nextContent,
        word_count: nextContent.trim().split(/\s+/).filter(Boolean).length,
      });
    }

    const updatedItems = enrichment.items.map((it) =>
      it.id === item.id ? { ...it, addedToNotes: true } : it
    );
    const updatedEnrichment = await updateEnrichment(req.user.id, enrichment.id, { items: updatedItems });

    return res.json({ enrichment: updatedEnrichment, note: targetNote });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/export/:format', async (req, res) => {
  try {
    const enrichment = await getEnrichmentById(req.user.id, req.params.id);
    if (!enrichment) return res.status(404).json({ error: 'Data pengayaan tidak ditemukan.' });
    const material = await getMaterialById(req.user.id, enrichment.material_id);
    const title = material?.title || enrichment.evaluation?.mainTopic || 'Materi';
    const format = req.params.format.toLowerCase();
    const safeName = `Enrichment_${title}`.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60);

    if (format === 'docx') {
      const buffer = await generateEnrichmentDocxBuffer({
        title,
        evaluation: enrichment.evaluation,
        items: enrichment.items,
        isSimulated: enrichment.is_simulated,
      });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.docx"`);
      return res.send(buffer);
    }

    if (format === 'pdf') {
      const md = [
        `## Skor Kelengkapan Materi Asli: ${enrichment.evaluation?.completenessScore ?? 0}%`,
        enrichment.evaluation?.summary || '',
        '',
        ...(enrichment.items || [])
          .filter((i) => !i.removed)
          .flatMap((i, idx) => [
            `### ${idx + 1}. Slide ${i.slideNumber}: ${i.slideTitle} [${i.type}]`,
            `**ORIGINAL MATERIAL:** ${i.originalMaterial || '—'}`,
            `> **AI ENRICHMENT:** ${i.enrichmentContent || '—'}`,
            '',
          ]),
      ].join('\n');
      const buffer = await generateNotesPdfBuffer({
        title: `Material Enrichment – ${title}`,
        contentMarkdown: md,
        isSimulated: enrichment.is_simulated,
        subtitle: 'Pemisahan jelas antara Original Material (PPT) dan AI Enrichment',
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
      return res.send(buffer);
    }

    return res.status(400).json({ error: 'Format harus docx atau pdf.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
