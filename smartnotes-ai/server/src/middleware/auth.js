import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { supabaseAdmin, usingSupabase, findLocalUserByEmail } from '../services/storage.js';

let sharedUserPromise;

async function getSharedWorkspaceUser() {
  if (!usingSupabase) {
    const user = await findLocalUserByEmail('mahasiswa@smartnotes.ai');
    if (!user) throw new Error('Akun ruang bersama lokal tidak ditemukan.');
    const { password_hash, ...safeUser } = user;
    return safeUser;
  }

  if (!sharedUserPromise) {
    sharedUserPromise = (async () => {
      const email = process.env.SHARED_WORKSPACE_EMAIL || 'shared-workspace@smartnotes.ai';
      const { data: listed, error: listError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listError) throw listError;
      let user = listed.users.find((item) => item.email?.toLowerCase() === email.toLowerCase());

      if (!user) {
        const password = `Shared-${config.jwtSecret}-Workspace-2026!`.slice(0, 72);
        const { data, error } = await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: 'Pengguna SmartNotes' },
        });
        if (error) throw error;
        user = data.user;
      }

      const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
        id: user.id,
        email: user.email || email,
        full_name: 'Pengguna SmartNotes',
        university: '',
        major: '',
      }, { onConflict: 'id' });
      if (profileError) throw profileError;

      return {
        id: user.id,
        email: 'Ruang bersama',
        full_name: 'Pengguna SmartNotes',
      };
    })().catch((error) => {
      sharedUserPromise = null;
      throw error;
    });
  }

  return sharedUserPromise;
}

export async function requireAuth(req, res, next) {
  try {
    req.user = await getSharedWorkspaceUser();
    return next();
  } catch (err) {
    console.error('[public-workspace]', err);
    return res.status(503).json({
      error: 'Ruang bersama belum siap. Pastikan Supabase dan SUPABASE_SERVICE_ROLE_KEY sudah dikonfigurasi.',
    });
  }
}

export function signLocalToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, { expiresIn: '7d' });
}
