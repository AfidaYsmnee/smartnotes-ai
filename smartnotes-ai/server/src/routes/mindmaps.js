import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listMindMaps,
  getMindMapById,
  createMindMap,
  updateMindMap,
  deleteMindMap,
  getMaterialById,
  listEnrichments,
  addHistory,
} from '../services/storage.js';
import { generateMindMap } from '../services/aiService.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const materialId = req.query.materialId || null;
    const mindMaps = await listMindMaps(req.user.id, materialId);
    return res.json({ mindMaps });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const mindMap = await getMindMapById(req.user.id, req.params.id);
    if (!mindMap) return res.status(404).json({ error: 'Mind map tidak ditemukan.' });
    return res.json({ mindMap });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/generate', async (req, res) => {
  try {
    const { materialId, sourceMode = 'original' } = req.body || {};
    if (!['original', 'complete'].includes(sourceMode)) {
      return res.status(400).json({ error: 'sourceMode harus original atau complete.' });
    }
    const material = await getMaterialById(req.user.id, materialId);
    if (!material) return res.status(404).json({ error: 'Materi tidak ditemukan.' });

    let enrichmentItems = [];
    if (sourceMode === 'complete') {
      const enrichments = await listEnrichments(req.user.id, material.id);
      const allItems = enrichments[0]?.items || [];
      const selected = allItems.filter((i) => !i.removed && i.addedToNotes);
      enrichmentItems = selected.length > 0 ? selected : allItems.filter((i) => !i.removed);
    }

    const generated = await generateMindMap(material, enrichmentItems, sourceMode);
    const mindMap = await createMindMap({
      user_id: req.user.id,
      material_id: material.id,
      nodes: [],
      edges: [],
      ...generated,
    });

    await addHistory(req.user.id, {
      material_id: material.id,
      action_type: 'mindmap_generated',
      title: `Membuat Learning Mind Map (${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'})`,
      description: `Untuk materi "${material.title}".`,
      metadata: { mindMapId: mindMap.id, sourceMode, isSimulated: mindMap.is_simulated },
    });

    return res.status(201).json({ mindMap });
  } catch (err) {
    console.error('[mindmaps/generate]', err);
    return res.status(500).json({ error: err.message || 'Gagal menghasilkan mind map.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const existing = await getMindMapById(req.user.id, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Mind map tidak ditemukan.' });

    const updated = await updateMindMap(req.user.id, req.params.id, {
      ...(req.body.title !== undefined ? { title: String(req.body.title).trim() || existing.title } : {}),
      ...(req.body.tree_data !== undefined ? { tree_data: req.body.tree_data } : {}),
      ...(req.body.nodes !== undefined ? { nodes: req.body.nodes } : {}),
      ...(req.body.edges !== undefined ? { edges: req.body.edges } : {}),
    });

    return res.json({ mindMap: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const ok = await deleteMindMap(req.user.id, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Mind map tidak ditemukan.' });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
