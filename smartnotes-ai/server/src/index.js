import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config, getActiveAIInfo, SERVER_ROOT } from './config.js';
import { usingSupabase } from './services/storage.js';
import authRoutes from './routes/auth.js';
import materialsRoutes from './routes/materials.js';
import notesRoutes from './routes/notes.js';
import enrichmentsRoutes from './routes/enrichments.js';
import mindmapsRoutes from './routes/mindmaps.js';
import dashboardRoutes from './routes/dashboard.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Health & public system status
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    name: 'SmartNotes AI API',
    ai: getActiveAIInfo(),
    storage: usingSupabase ? 'supabase' : 'local',
    maxFileSizeMb: Math.round(config.maxFileSizeBytes / (1024 * 1024)),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/materials', materialsRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/enrichments', enrichmentsRoutes);
app.use('/api/mindmaps', mindmapsRoutes);
app.use('/api', dashboardRoutes);

// Serve built frontend in production if present
const clientDist = path.resolve(SERVER_ROOT, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Terjadi kesalahan pada server.',
  });
});

// Vercel Services imports the Express app as a serverless entrypoint.
// Keep the listener only for local development and traditional Node hosting.
if (!process.env.VERCEL) {
  app.listen(config.port, '0.0.0.0', () => {
    const ai = getActiveAIInfo();
    console.log(`\n🚀 SmartNotes AI Server running on http://localhost:${config.port}`);
    console.log(`   AI Mode      : ${ai.mode.toUpperCase()} (${ai.provider} / ${ai.model})`);
    console.log(`   Storage Mode : ${usingSupabase ? 'SUPABASE' : 'LOCAL PERSISTENT STORE (server/data/store.json)'}`);
    console.log(`   Demo Login   : mahasiswa@smartnotes.ai / demo1234\n`);
  });
}

export default app;
