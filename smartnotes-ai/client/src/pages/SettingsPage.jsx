import { useState } from 'react';
import { Save, Sparkles, Database, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';

export default function SettingsPage() {
  const { user, systemInfo, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [major, setMajor] = useState(user?.major || '');
  const [preferredStyle, setPreferredStyle] = useState(user?.preferred_note_style || 'structured');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        full_name: fullName,
        university,
        major,
        preferred_note_style: preferredStyle,
      });
      refreshProfile(res.user);
      toast.success('Pengaturan profil disimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isLiveAI = systemInfo?.ai?.mode === 'live';

  return (
    <div className="max-w-3xl space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Kelola profil belajar dan tinjau status integrasi AI serta penyimpanan data.</p>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-surface-border shadow-soft p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900">Profil Mahasiswa</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Universitas</label>
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="Contoh: Universitas Indonesia"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Program Studi</label>
            <input
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="Contoh: Teknik Informatika"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Gaya Smart Notes Default</label>
          <select
            value={preferredStyle}
            onChange={(e) => setPreferredStyle(e.target.value)}
            className="w-full sm:w-72 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white"
          >
            <option value="quick">Quick Notes</option>
            <option value="structured">Structured Notes</option>
            <option value="detailed">Detailed Notes</option>
          </select>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      {/* System Integrations */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5">
          <div className="flex items-center gap-2.5 mb-2">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isLiveAI ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">AI Engine</h3>
              <p className="text-xs text-slate-500">{isLiveAI ? `Aktif (${systemInfo.ai.provider})` : 'Mode Simulasi (Demo)'}</p>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2">
            {isLiveAI
              ? `Menggunakan model ${systemInfo.ai.model} dari server backend. API key tersimpan aman di environment variables.`
              : 'Tambahkan OPENAI_API_KEY atau GEMINI_API_KEY pada file server/.env lalu ubah AI_PROVIDER ke openai/gemini untuk mengaktifkan pemrosesan AI penuh.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Database & Storage</h3>
              <p className="text-xs text-slate-500">
                {systemInfo?.storage === 'supabase' ? 'Supabase PostgreSQL' : 'Local Persistent Store'}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2">
            {systemInfo?.storage === 'supabase'
              ? 'Data tersimpan di Supabase PostgreSQL dengan Row Level Security (RLS) per pengguna.'
              : 'Menggunakan penyimpanan JSON lokal persisten di server/data/store.json. Isi variabel SUPABASE_* di server/.env untuk beralih ke Supabase.'}
          </p>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-100 flex items-start gap-3 text-xs text-violet-950">
        <ShieldCheck className="w-5 h-5 text-brand-violet shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Seluruh API key hanya dibaca di backend (`server/.env`) dan tidak pernah dikirim ke browser. Setiap endpoint memvalidasi kepemilikan data berdasarkan pengguna yang login.
        </p>
      </div>
    </div>
  );
}
