import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listMaterials,
  listNotes,
  listMindMaps,
  listEnrichments,
  listHistory,
  deleteHistoryItem,
  usingSupabase,
} from '../services/storage.js';
import { getActiveAIInfo } from '../config.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', async (req, res) => {
  try {
    const [materials, notes, mindMaps, enrichments, history] = await Promise.all([
      listMaterials(req.user.id),
      listNotes(req.user.id),
      listMindMaps(req.user.id),
      listEnrichments(req.user.id),
      listHistory(req.user.id, 8),
    ]);

    return res.json({
      stats: {
        totalMaterials: materials.length,
        totalNotes: notes.length,
        totalMindMaps: mindMaps.length,
        totalEnrichments: enrichments.length,
        totalSlides: materials.reduce((sum, m) => sum + (m.slide_count || 0), 0),
      },
      recentMaterials: materials.slice(0, 5).map((m) => ({
        id: m.id,
        title: m.title,
        file_name: m.file_name,
        file_size: m.file_size,
        slide_count: m.slide_count,
        status: m.status,
        created_at: m.created_at,
      })),
      recentNotes: notes.slice(0, 5).map((n) => ({
        id: n.id,
        material_id: n.material_id,
        title: n.title,
        style: n.style,
        word_count: n.word_count,
        is_simulated: n.is_simulated,
        updated_at: n.updated_at,
      })),
      recentMindMaps: mindMaps.slice(0, 4).map((mm) => ({
        id: mm.id,
        material_id: mm.material_id,
        title: mm.title,
        source_mode: mm.source_mode,
        updated_at: mm.updated_at,
      })),
      recentHistory: history,
      system: {
        ai: getActiveAIInfo(),
        storage: usingSupabase ? 'supabase' : 'local',
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/history', async (req, res) => {
  try {
    const history = await listHistory(req.user.id, 100);
    return res.json({ history });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/history/:id', async (req, res) => {
  try {
    await deleteHistoryItem(req.user.id, req.params.id);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
