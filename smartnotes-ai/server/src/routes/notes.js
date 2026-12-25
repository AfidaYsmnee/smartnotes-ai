import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  getMaterialById,
  addHistory,
} from '../services/storage.js';
import { generateSmartNotes } from '../services/aiService.js';
import { generateNotesDocxBuffer, generateNotesPdfBuffer } from '../services/exportService.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const materialId = req.query.materialId || null;
    const notes = await listNotes(req.user.id, materialId);
    return res.json({ notes });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const note = await getNoteById(req.user.id, req.params.id);
    if (!note) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    return res.json({ note });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/generate', async (req, res) => {
  try {
    const { materialId, style = 'structured' } = req.body || {};
    if (!['quick', 'structured', 'detailed'].includes(style)) {
      return res.status(400).json({ error: 'Gaya catatan tidak valid (pilih quick, structured, atau detailed).' });
    }
    const material = await getMaterialById(req.user.id, materialId);
    if (!material) {
      return res.status(404).json({ error: 'Materi tidak ditemukan.' });
    }

    const generated = await generateSmartNotes(material, style);
    const note = await createNote({
      user_id: req.user.id,
      material_id: material.id,
      ...generated,
    });

    await addHistory(req.user.id, {
      material_id: material.id,
      action_type: 'note_generated',
      title: `Membuat ${style === 'quick' ? 'Quick' : style === 'detailed' ? 'Detailed' : 'Structured'} Notes`,
      description: `Untuk materi "${material.title}" (${note.word_count} kata${note.is_simulated ? ' • Mode Simulasi' : ''}).`,
      metadata: { noteId: note.id, style, isSimulated: note.is_simulated },
    });

    return res.status(201).json({ note });
  } catch (err) {
    console.error('[notes/generate]', err);
    return res.status(500).json({ error: err.message || 'Gagal menghasilkan catatan.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { title, content_markdown } = req.body || {};
    const existing = await getNoteById(req.user.id, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });

    const nextContent = content_markdown !== undefined ? String(content_markdown) : existing.content_markdown;
    const updated = await updateNote(req.user.id, req.params.id, {
      title: title !== undefined ? String(title).trim() || existing.title : existing.title,
      content_markdown: nextContent,
      word_count: nextContent.trim().split(/\s+/).filter(Boolean).length,
    });

    return res.json({ note: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/append', async (req, res) => {
  try {
    const { heading, content, slideNumber, tag = 'AI ENRICHMENT' } = req.body || {};
    const existing = await getNoteById(req.user.id, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });

    const block = `\n\n---\n\n### [${tag}] ${heading || 'Materi Tambahan'}${slideNumber ? ` *(Slide ${slideNumber})*` : ''}\n\n${content || ''}\n`;
    const nextContent = `${existing.content_markdown}${block}`;
    const updated = await updateNote(req.user.id, req.params.id, {
      content_markdown: nextContent,
      word_count: nextContent.trim().split(/\s+/).filter(Boolean).length,
    });
    return res.json({ note: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/regenerate', async (req, res) => {
  try {
    const existing = await getNoteById(req.user.id, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    const material = await getMaterialById(req.user.id, existing.material_id);
    if (!material) return res.status(404).json({ error: 'Materi sumber tidak ditemukan.' });

    const nextStyle = req.body?.style || existing.style;
    const generated = await generateSmartNotes(material, nextStyle);
    const updated = await updateNote(req.user.id, req.params.id, generated);

    await addHistory(req.user.id, {
      material_id: material.id,
      action_type: 'note_regenerated',
      title: `Membuat ulang catatan "${updated.title}"`,
      description: `Gaya: ${nextStyle} (${updated.word_count} kata).`,
    });

    return res.json({ note: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const ok = await deleteNote(req.user.id, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/export/:format', async (req, res) => {
  try {
    const note = await getNoteById(req.user.id, req.params.id);
    if (!note) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    const format = req.params.format.toLowerCase();
    const safeName = note.title.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60);

    if (format === 'docx') {
      const buffer = await generateNotesDocxBuffer({
        title: note.title,
        contentMarkdown: note.content_markdown,
        isSimulated: note.is_simulated,
        subtitle: `Gaya: ${note.style.toUpperCase()} • ${note.word_count} kata • SmartNotes AI`,
      });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.docx"`);
      return res.send(buffer);
    }

    if (format === 'pdf') {
      const buffer = await generateNotesPdfBuffer({
        title: note.title,
        contentMarkdown: note.content_markdown,
        isSimulated: note.is_simulated,
        subtitle: `Gaya: ${note.style.toUpperCase()} • ${note.word_count} kata • SmartNotes AI`,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
      return res.send(buffer);
    }

    return res.status(400).json({ error: 'Format ekspor tidak didukung. Gunakan pdf atau docx.' });
  } catch (err) {
    console.error('[notes/export]', err);
    return res.status(500).json({ error: err.message || 'Gagal mengekspor catatan.' });
  }
});

export default router;
