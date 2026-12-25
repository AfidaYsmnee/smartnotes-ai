import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { supabaseAdmin, usingSupabase, getUserProfile } from '../services/storage.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    }

    if (usingSupabase) {
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !data?.user) {
        return res.status(401).json({ error: 'Sesi Supabase tidak valid atau telah berakhir.' });
      }
      req.user = {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Mahasiswa',
      };
      return next();
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    const profile = await getUserProfile(decoded.sub);
    if (!profile) {
      return res.status(401).json({ error: 'Akun pengguna tidak ditemukan.' });
    }
    req.user = profile;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token tidak valid atau telah kedaluwarsa.' });
  }
}

export function signLocalToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}
