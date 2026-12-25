import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  findLocalUserByEmail,
  createLocalUser,
  updateUserProfile,
  usingSupabase,
  supabaseAdmin,
  getUserProfile,
} from '../services/storage.js';
import { requireAuth, signLocalToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, full_name, university, major } = req.body || {};
    if (!email || !password || String(password).length < 6) {
      return res.status(400).json({ error: 'Email dan kata sandi (minimal 6 karakter) wajib diisi.' });
    }

    if (usingSupabase) {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: String(email).trim().toLowerCase(),
        password,
        email_confirm: true,
        user_metadata: { full_name: full_name || 'Mahasiswa' },
      });
      if (error) return res.status(400).json({ error: error.message });
      await supabaseAdmin.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email,
        full_name: full_name || 'Mahasiswa',
        university: university || '',
        major: major || '',
      });
      return res.status(201).json({
        message: 'Akun berhasil dibuat. Silakan masuk.',
        user: { id: data.user.id, email: data.user.email, full_name: full_name || 'Mahasiswa' },
      });
    }

    const user = await createLocalUser({ email, password, full_name, university, major });
    const token = signLocalToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Gagal mendaftar.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }

    if (usingSupabase) {
      const { data, error } = await supabaseAdmin.auth.signInWithPassword({
        email: String(email).trim().toLowerCase(),
        password,
      });
      if (error || !data?.session) {
        return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      }
      const profile = await getUserProfile(data.user.id);
      return res.json({
        token: data.session.access_token,
        user: profile || {
          id: data.user.id,
          email: data.user.email,
          full_name: data.user.user_metadata?.full_name || 'Mahasiswa',
        },
      });
    }

    const user = await findLocalUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }
    const { password_hash, ...safe } = user;
    const token = signLocalToken(user);
    return res.json({ token, user: safe });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal masuk.' });
  }
});

router.post('/demo-login', async (req, res) => {
  try {
    if (usingSupabase) {
      return res.status(400).json({
        error: 'Mode Supabase aktif. Silakan masuk atau daftar menggunakan akun Anda.',
      });
    }
    const user = await findLocalUserByEmail('mahasiswa@smartnotes.ai');
    if (!user) {
      return res.status(404).json({ error: 'Akun demo belum tersedia.' });
    }
    const { password_hash, ...safe } = user;
    const token = signLocalToken(user);
    return res.json({ token, user: safe, isDemoAccount: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user, authMode: usingSupabase ? 'supabase' : 'local' });
});

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const updated = await updateUserProfile(req.user.id, req.body || {});
    return res.json({ user: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal memperbarui profil.' });
  }
});

export default router;
