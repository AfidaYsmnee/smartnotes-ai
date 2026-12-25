import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const SERVER_ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const UPLOADS_DIR = path.join(SERVER_ROOT, 'uploads');

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'smartnotes-ai-dev-secret-change-in-production-2026',
  maxFileSizeBytes: (parseInt(process.env.MAX_FILE_SIZE_MB || '25', 10) || 25) * 1024 * 1024,

  // AI configuration
  aiProvider: (process.env.AI_PROVIDER || 'demo').toLowerCase(),
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  visionEnabled: String(process.env.VISION_ENABLED || 'false').toLowerCase() === 'true',

  // Supabase configuration
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET || 'presentations',
};

export function getActiveAIInfo() {
  const provider = config.aiProvider;
  if (provider === 'gemini' && config.geminiApiKey) {
    return { mode: 'live', provider: 'gemini', model: config.geminiModel, vision: config.visionEnabled };
  }
  if ((provider === 'openai' || provider === 'openai-compatible') && config.openaiApiKey) {
    return { mode: 'live', provider, model: config.aiModel, vision: config.visionEnabled };
  }
  if (provider === 'auto') {
    if (config.geminiApiKey) {
      return { mode: 'live', provider: 'gemini', model: config.geminiModel, vision: config.visionEnabled };
    }
    if (config.openaiApiKey) {
      return { mode: 'live', provider: 'openai', model: config.aiModel, vision: config.visionEnabled };
    }
  }
  return { mode: 'demo', provider: 'demo', model: 'smartnotes-heuristic-v1', vision: false };
}

export function isSupabaseConfigured() {
  return Boolean(config.supabaseUrl && (config.supabaseServiceRoleKey || config.supabaseAnonKey));
}
