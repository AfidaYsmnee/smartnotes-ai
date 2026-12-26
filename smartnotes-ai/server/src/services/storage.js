import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { createClient } from '@supabase/supabase-js';
import { config, DATA_DIR, UPLOADS_DIR, isSupabaseConfigured } from '../config.js';

const STORE_FILE = path.join(DATA_DIR, 'store.json');

export const supabaseAdmin = isSupabaseConfigured()
  ? createClient(
      config.supabaseUrl,
      config.supabaseServiceRoleKey || config.supabaseAnonKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )
  : null;

export const usingSupabase = Boolean(supabaseAdmin && config.supabaseServiceRoleKey);

// Vercel serverless instances have ephemeral/read-only application filesystems.
// Require Supabase persistence in production instead of silently storing accounts locally.
if (!usingSupabase && process.env.VERCEL) {
  throw new Error('Supabase must be configured on Vercel: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
}
if (!usingSupabase) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const EMPTY_STORE = {
  users: [],
  materials: [],
  notes: [],
  enrichments: [],
  mind_maps: [],
  study_history: [],
};

function readStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      const initial = seedDemoAccount(structuredClone(EMPTY_STORE));
      writeStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY_STORE,
      ...parsed,
    };
  } catch (err) {
    console.error('[storage] Failed to read store.json, recreating:', err.message);
    const initial = seedDemoAccount(structuredClone(EMPTY_STORE));
    writeStore(initial);
    return initial;
  }
}

function writeStore(data) {
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function seedDemoAccount(store) {
  const demoEmail = 'mahasiswa@smartnotes.ai';
  if (!store.users.some((u) => u.email === demoEmail)) {
    const hash = bcrypt.hashSync('demo1234', 10);
    store.users.push({
      id: '00000000-0000-4000-8000-000000000001',
      email: demoEmail,
      password_hash: hash,
      full_name: 'Raka Pratama',
      university: 'Institut Teknologi Nusantara',
      major: 'Teknik Informatika',
      preferred_note_style: 'structured',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }
  return store;
}

// Ensure store exists on boot
if (!usingSupabase) {
  readStore();
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

// ---------------- USERS / AUTH ----------------

export async function findLocalUserByEmail(email) {
  const store = readStore();
  return store.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase()) || null;
}

export async function getUserProfile(userId) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) return null;
    return data;
  }
  const store = readStore();
  return sanitizeUser(store.users.find((u) => u.id === userId) || null);
}

export async function createLocalUser({ email, password, full_name, university = '', major = '' }) {
  const store = readStore();
  const normalized = String(email).trim().toLowerCase();
  if (store.users.some((u) => u.email === normalized)) {
    const err = new Error('Email sudah terdaftar. Silakan masuk.');
    err.status = 409;
    throw err;
  }
  const now = new Date().toISOString();
  const user = {
    id: uuidv4(),
    email: normalized,
    password_hash: await bcrypt.hash(password, 10),
    full_name: String(full_name || 'Mahasiswa').trim(),
    university: String(university || '').trim(),
    major: String(major || '').trim(),
    preferred_note_style: 'structured',
    created_at: now,
    updated_at: now,
  };
  store.users.push(user);
  writeStore(store);
  return sanitizeUser(user);
}

export async function updateUserProfile(userId, updates) {
  const allowed = ['full_name', 'university', 'major', 'preferred_note_style'];
  const clean = {};
  for (const key of allowed) {
    if (updates[key] !== undefined) clean[key] = updates[key];
  }
  clean.updated_at = new Date().toISOString();

  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(clean)
      .eq('id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  store.users[idx] = { ...store.users[idx], ...clean };
  writeStore(store);
  return sanitizeUser(store.users[idx]);
}

// ---------------- MATERIALS ----------------

export async function listMaterials(userId) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('materials')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }
  const store = readStore();
  return store.materials
    .filter((m) => m.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function getMaterialById(userId, id) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('materials')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    if (error) return null;
    return data;
  }
  const store = readStore();
  return store.materials.find((m) => m.id === id && m.user_id === userId) || null;
}

export async function createMaterial(record) {
  const now = new Date().toISOString();
  const item = {
    id: record.id || uuidv4(),
    ...record,
    created_at: now,
    updated_at: now,
  };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('materials')
      .insert(item)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  store.materials.push(item);
  writeStore(store);
  return item;
}

export async function updateMaterial(userId, id, patch) {
  const updates = { ...patch, updated_at: new Date().toISOString() };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('materials')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  const idx = store.materials.findIndex((m) => m.id === id && m.user_id === userId);
  if (idx === -1) return null;
  store.materials[idx] = { ...store.materials[idx], ...updates };
  writeStore(store);
  return store.materials[idx];
}

export async function deleteMaterial(userId, id) {
  if (usingSupabase) {
    const existing = await getMaterialById(userId, id);
    if (!existing) return false;
    if (existing.storage_path) {
      await supabaseAdmin.storage.from(config.supabaseBucket).remove([existing.storage_path]).catch(() => {});
    }
    const { error } = await supabaseAdmin
      .from('materials')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
    return true;
  }
  const store = readStore();
  const existing = store.materials.find((m) => m.id === id && m.user_id === userId);
  if (!existing) return false;
  if (existing.storage_path) {
    const abs = path.join(UPLOADS_DIR, path.basename(existing.storage_path));
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
  store.materials = store.materials.filter((m) => !(m.id === id && m.user_id === userId));
  store.notes = store.notes.filter((n) => !(n.material_id === id && n.user_id === userId));
  store.enrichments = store.enrichments.filter((e) => !(e.material_id === id && e.user_id === userId));
  store.mind_maps = store.mind_maps.filter((mm) => !(mm.material_id === id && mm.user_id === userId));
  writeStore(store);
  return true;
}

// ---------------- NOTES ----------------

export async function listNotes(userId, materialId = null) {
  if (usingSupabase) {
    let query = supabaseAdmin
      .from('notes')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (materialId) query = query.eq('material_id', materialId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
  const store = readStore();
  return store.notes
    .filter((n) => n.user_id === userId && (!materialId || n.material_id === materialId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
}

export async function getNoteById(userId, id) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('notes')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    if (error) return null;
    return data;
  }
  const store = readStore();
  return store.notes.find((n) => n.id === id && n.user_id === userId) || null;
}

export async function createNote(record) {
  const now = new Date().toISOString();
  const item = { id: uuidv4(), ...record, created_at: now, updated_at: now };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin.from('notes').insert(item).select().single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  store.notes.push(item);
  writeStore(store);
  return item;
}

export async function updateNote(userId, id, patch) {
  const updates = { ...patch, updated_at: new Date().toISOString() };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('notes')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  const idx = store.notes.findIndex((n) => n.id === id && n.user_id === userId);
  if (idx === -1) return null;
  store.notes[idx] = { ...store.notes[idx], ...updates };
  writeStore(store);
  return store.notes[idx];
}

export async function deleteNote(userId, id) {
  if (usingSupabase) {
    const { error } = await supabaseAdmin.from('notes').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return true;
  }
  const store = readStore();
  const before = store.notes.length;
  store.notes = store.notes.filter((n) => !(n.id === id && n.user_id === userId));
  writeStore(store);
  return store.notes.length < before;
}

// ---------------- ENRICHMENTS ----------------

export async function listEnrichments(userId, materialId = null) {
  if (usingSupabase) {
    let query = supabaseAdmin
      .from('enrichments')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (materialId) query = query.eq('material_id', materialId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
  const store = readStore();
  return store.enrichments
    .filter((e) => e.user_id === userId && (!materialId || e.material_id === materialId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
}

export async function getEnrichmentById(userId, id) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('enrichments')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    if (error) return null;
    return data;
  }
  const store = readStore();
  return store.enrichments.find((e) => e.id === id && e.user_id === userId) || null;
}

export async function createEnrichment(record) {
  const now = new Date().toISOString();
  const item = { id: uuidv4(), ...record, created_at: now, updated_at: now };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin.from('enrichments').insert(item).select().single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  store.enrichments.push(item);
  writeStore(store);
  return item;
}

export async function updateEnrichment(userId, id, patch) {
  const updates = { ...patch, updated_at: new Date().toISOString() };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('enrichments')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  const idx = store.enrichments.findIndex((e) => e.id === id && e.user_id === userId);
  if (idx === -1) return null;
  store.enrichments[idx] = { ...store.enrichments[idx], ...updates };
  writeStore(store);
  return store.enrichments[idx];
}

// ---------------- MIND MAPS ----------------

export async function listMindMaps(userId, materialId = null) {
  if (usingSupabase) {
    let query = supabaseAdmin
      .from('mind_maps')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (materialId) query = query.eq('material_id', materialId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
  const store = readStore();
  return store.mind_maps
    .filter((mm) => mm.user_id === userId && (!materialId || mm.material_id === materialId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
}

export async function getMindMapById(userId, id) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('mind_maps')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    if (error) return null;
    return data;
  }
  const store = readStore();
  return store.mind_maps.find((mm) => mm.id === id && mm.user_id === userId) || null;
}

export async function createMindMap(record) {
  const now = new Date().toISOString();
  const item = { id: uuidv4(), ...record, created_at: now, updated_at: now };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin.from('mind_maps').insert(item).select().single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  store.mind_maps.push(item);
  writeStore(store);
  return item;
}

export async function updateMindMap(userId, id, patch) {
  const updates = { ...patch, updated_at: new Date().toISOString() };
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('mind_maps')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const store = readStore();
  const idx = store.mind_maps.findIndex((mm) => mm.id === id && mm.user_id === userId);
  if (idx === -1) return null;
  store.mind_maps[idx] = { ...store.mind_maps[idx], ...updates };
  writeStore(store);
  return store.mind_maps[idx];
}

export async function deleteMindMap(userId, id) {
  if (usingSupabase) {
    const { error } = await supabaseAdmin.from('mind_maps').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return true;
  }
  const store = readStore();
  const before = store.mind_maps.length;
  store.mind_maps = store.mind_maps.filter((mm) => !(mm.id === id && mm.user_id === userId));
  writeStore(store);
  return store.mind_maps.length < before;
}

// ---------------- STUDY HISTORY ----------------

export async function addHistory(userId, { material_id = null, action_type, title, description = '', metadata = {} }) {
  const item = {
    id: uuidv4(),
    user_id: userId,
    material_id,
    action_type,
    title,
    description,
    metadata,
    created_at: new Date().toISOString(),
  };
  if (usingSupabase) {
    const { error } = await supabaseAdmin.from('study_history').insert(item);
    if (error) console.error('[history] Supabase insert error:', error.message);
    return item;
  }
  const store = readStore();
  store.study_history.unshift(item);
  store.study_history = store.study_history.slice(0, 300);
  writeStore(store);
  return item;
}

export async function listHistory(userId, limit = 50) {
  if (usingSupabase) {
    const { data, error } = await supabaseAdmin
      .from('study_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }
  const store = readStore();
  return store.study_history
    .filter((h) => h.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit);
}

export async function deleteHistoryItem(userId, id) {
  if (usingSupabase) {
    const { error } = await supabaseAdmin
      .from('study_history')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
    return true;
  }
  const store = readStore();
  store.study_history = store.study_history.filter((h) => !(h.id === id && h.user_id === userId));
  writeStore(store);
  return true;
}

// ---------------- FILE STORAGE ----------------

export async function saveUploadedFile(userId, filename, buffer) {
  const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  if (usingSupabase) {
    const storagePath = `${userId}/${safeName}`;
    const { error } = await supabaseAdmin.storage
      .from(config.supabaseBucket)
      .upload(storagePath, buffer, {
        contentType: filename.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : filename.toLowerCase().endsWith('.pptx')
          ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          : 'application/vnd.ms-powerpoint',
        upsert: false,
      });
    if (error) throw error;
    return storagePath;
  }
  const localPath = path.join(UPLOADS_DIR, safeName);
  fs.writeFileSync(localPath, buffer);
  return safeName;
}
