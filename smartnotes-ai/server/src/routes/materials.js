import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config, SERVER_ROOT } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import {
  listMaterials,
  getMaterialById,
  createMaterial,
  deleteMaterial,
  listNotes,
  listEnrichments,
  listMindMaps,
  saveUploadedFile,
  addHistory,
} from '../services/storage.js';
import { parsePresentationBuffer, parsePdfBuffer } from '../services/pptxParser.js';

const router = Router();
router.use(requireAuth);

const ALLOWED_EXTS = ['.pptx', '.ppt', '.pdf'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSizeBytes },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      return cb(new Error('Format yang diperbolehkan: PowerPoint (.pptx, .ppt) atau PDF (.pdf).'));
    }
    cb(null, true);
  },
});

router.get('/', async (req, res) => {
  try {
    const [materials, notes, mindMaps] = await Promise.all([
      listMaterials(req.user.id),
      listNotes(req.user.id),
      listMindMaps(req.user.id),
    ]);

    const enriched = materials.map((m) => {
      const mNotes = notes.filter((n) => n.material_id === m.id);
      const mMaps = mindMaps.filter((mm) => mm.material_id === m.id);
      return {
        id: m.id,
        title: m.title,
        file_name: m.file_name,
        file_size: m.file_size,
        file_type: m.file_type,
        slide_count: m.slide_count,
        status: m.status,
        error_message: m.error_message,
        has_images: m.has_images,
        image_count: m.image_count,
        structure_summary: m.structure_summary,
        warnings: m.warnings || [],
        note_count: mNotes.length,
        mind_map_count: mMaps.length,
        notes_preview: mNotes.slice(0, 3).map((n) => ({ id: n.id, style: n.style, title: n.title })),
        created_at: m.created_at,
        updated_at: m.updated_at,
      };
    });

    return res.json({ materials: enriched });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal memuat daftar materi.' });
  }
});

router.post('/upload', (req, res) => {
  upload.single('file')(req, res, async (multerErr) => {
    if (multerErr) {
      if (multerErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `Ukuran file melebihi batas maksimal ${Math.round(config.maxFileSizeBytes / (1024 * 1024))} MB.`,
        });
      }
      return res.status(400).json({ error: multerErr.message || 'Upload gagal.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Tidak ada file yang dipilih.' });
    }

    try {
      const originalName = req.file.originalname;
      const ext = path.extname(originalName).toLowerCase();
      const baseTitle = path.basename(originalName, ext).replace(/[_-]+/g, ' ').trim() || 'Presentasi Tanpa Judul';
      const title = (req.body?.title || '').trim() || baseTitle;

      // Extract text and structure from the uploaded learning material.
      const parsed = ext === '.pdf'
        ? await parsePdfBuffer(req.file.buffer, originalName)
        : await parsePresentationBuffer(req.file.buffer, originalName);

      // Save raw file
      const storagePath = await saveUploadedFile(req.user.id, originalName, req.file.buffer);

      const material = await createMaterial({
        user_id: req.user.id,
        title: parsed.structureSummary?.mainTopic && !req.body?.title ? title : title,
        file_name: originalName,
        file_size: req.file.size,
        file_type: ext.replace('.', ''),
        storage_path: storagePath,
        slide_count: parsed.slideCount,
        status: 'ready',
        error_message: null,
        slides: parsed.slides,
        structure_summary: parsed.structureSummary,
        has_images: parsed.hasImages,
        image_count: parsed.imageCount,
        warnings: parsed.warnings || [],
      });

      await addHistory(req.user.id, {
        material_id: material.id,
        action_type: 'upload',
        title: `Mengunggah "${originalName}"`,
        description: `${parsed.slideCount} slide berhasil diekstrak (${parsed.structureSummary.totalWords} kata).`,
        metadata: { slideCount: parsed.slideCount, fileSize: req.file.size },
      });

      return res.status(201).json({ material });
    } catch (err) {
      console.error('[materials/upload]', err);
      return res.status(422).json({
        error: err.message || 'Gagal mengekstrak isi file.',
      });
    }
  });
});

// Load built-in real sample PPTX so new users can test the full pipeline in one click
router.post('/load-sample', async (req, res) => {
  try {
    const samplePath = path.resolve(SERVER_ROOT, '../samples/Pengantar_Machine_Learning.pptx');
    if (!fs.existsSync(samplePath)) {
      return res.status(404).json({ error: 'File sampel PPTX tidak ditemukan di server.' });
    }
    const buffer = fs.readFileSync(samplePath);
    const fileName = 'Pengantar_Machine_Learning.pptx';
    const parsed = await parsePresentationBuffer(buffer, fileName);
    const storagePath = await saveUploadedFile(req.user.id, fileName, buffer);

    const material = await createMaterial({
      user_id: req.user.id,
      title: 'Pengantar Machine Learning & Evaluasi Model',
      file_name: fileName,
      file_size: buffer.length,
      file_type: 'pptx',
      storage_path: storagePath,
      slide_count: parsed.slideCount,
      status: 'ready',
      error_message: null,
      slides: parsed.slides,
      structure_summary: parsed.structureSummary,
      has_images: parsed.hasImages,
      image_count: parsed.imageCount,
      warnings: parsed.warnings || [],
    });

    await addHistory(req.user.id, {
      material_id: material.id,
      action_type: 'upload',
      title: `Memuat materi contoh "${fileName}"`,
      description: `${parsed.slideCount} slide contoh siap digunakan untuk mencoba Smart Notes, Enrichment, dan Mind Map.`,
      metadata: { isSample: true, slideCount: parsed.slideCount },
    });

    return res.status(201).json({ material });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal memuat materi contoh.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const material = await getMaterialById(req.user.id, req.params.id);
    if (!material) {
      return res.status(404).json({ error: 'Materi tidak ditemukan.' });
    }
    const [notes, enrichments, mindMaps] = await Promise.all([
      listNotes(req.user.id, material.id),
      listEnrichments(req.user.id, material.id),
      listMindMaps(req.user.id, material.id),
    ]);
    return res.json({
      material,
      notes,
      enrichment: enrichments[0] || null,
      mindMaps,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const material = await getMaterialById(req.user.id, req.params.id);
    if (!material) {
      return res.status(404).json({ error: 'Materi tidak ditemukan.' });
    }
    await deleteMaterial(req.user.id, req.params.id);
    await addHistory(req.user.id, {
      material_id: null,
      action_type: 'delete',
      title: `Menghapus materi "${material.title}"`,
      description: `File ${material.file_name} beserta catatan dan mind map terkait telah dihapus.`,
    });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal menghapus materi.' });
  }
});

export default router;
