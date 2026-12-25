import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Upload,
  FileText,
  FolderOpen,
  Network,
  Layers,
  ArrowRight,
  Sparkles,
  Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatFileSize } from '../lib/exportUtils';
import { MaterialStatusBadge, NoteStyleBadge, SimulationBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export default function DashboardPage({ openUpload }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingSample, setLoadingSample] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    api
      .dashboard()
      .then(setData)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      const res = await api.loadSampleMaterial();
      toast.success(`Contoh "${res.material.file_name}" dimuat (${res.material.slide_count} slide).`);
      navigate(`/materials/${res.material.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingSample(false);
    }
  };

  const stats = data?.stats || { totalMaterials: 0, totalNotes: 0, totalMindMaps: 0, totalSlides: 0 };

  return (
    <div className="space-y-7 animate-fade-up">
      {/* Welcome Banner */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            Selamat datang, {user?.full_name?.split(' ')[0] || 'Mahasiswa'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-xl">
            Unggah presentasi kuliah Anda untuk menghasilkan Smart Notes, evaluasi Material Enrichment, dan Mind Map interaktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {stats.totalMaterials === 0 && (
            <button
              onClick={handleLoadSample}
              disabled={loadingSample}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-brand-violet border border-violet-200 text-sm font-semibold transition"
            >
              <Sparkles className="w-4 h-4" />
              {loadingSample ? 'Memuat...' : 'Coba Sampel PPTX'}
            </button>
          )}
          <button
            onClick={openUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold shadow-sm transition"
          >
            <Upload className="w-4 h-4" />
            Upload Presentation
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Presentasi Diunggah', value: stats.totalMaterials, icon: FolderOpen, cls: 'bg-violet-50 text-brand-violet' },
          { label: 'Catatan Dihasilkan', value: stats.totalNotes, icon: FileText, cls: 'bg-blue-50 text-brand-blue' },
          { label: 'Mind Map Dibuat', value: stats.totalMindMaps, icon: Network, cls: 'bg-indigo-50 text-indigo-700' },
          { label: 'Total Slide Diproses', value: stats.totalSlides, icon: Layers, cls: 'bg-emerald-50 text-emerald-700' },
        ].map(({ label, value, icon: Icon, cls }) => (
          <div key={label} className="bg-white rounded-2xl border border-surface-border p-5 shadow-soft">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${cls}`}>
              <Icon className="w-4.5 h-4.5" />
            </div>
            <p className="mt-4 font-display text-2xl font-bold text-slate-950">
              {loading ? '—' : value}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Main Content Split */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent Materials */}
        <section className="lg:col-span-2 bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Materi Terbaru</h2>
            <Link to="/materials" className="text-xs font-semibold text-brand-violet hover:underline inline-flex items-center gap-1">
              Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {!loading && (!data?.recentMaterials || data.recentMaterials.length === 0) ? (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <FolderOpen className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">Belum ada presentasi diunggah</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Mulai dengan mengunggah file .PPTX dosen atau coba sampel presentasi Machine Learning.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  onClick={openUpload}
                  className="px-4 py-2 rounded-xl bg-brand-violet text-white text-xs font-semibold hover:bg-violet-800 transition"
                >
                  Upload PPT/PPTX
                </button>
                <button
                  onClick={handleLoadSample}
                  disabled={loadingSample}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Muat Contoh
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(data?.recentMaterials || []).map((m) => (
                <Link
                  key={m.id}
                  to={`/materials/${m.id}`}
                  className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{m.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {m.file_name} • {m.slide_count} slide • {formatFileSize(m.file_size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline text-xs text-slate-400">{formatDate(m.created_at)}</span>
                    <MaterialStatusBadge status={m.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Quick Mind Map Access */}
        <section className="space-y-6">
          <div className="bg-gradient-to-br from-brand-violet to-brand-blue rounded-2xl p-6 text-white shadow-card">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center mb-4">
              <Network className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg">Akses Cepat Mind Map</h2>
            <p className="text-xs text-violet-100 mt-1.5 leading-relaxed">
              Visualisasikan hubungan antarkonsep dari slide asli atau gabungan catatan + pengayaan AI secara interaktif.
            </p>
            <Link
              to="/mindmaps"
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-brand-violet text-xs font-semibold hover:bg-violet-50 transition"
            >
              Buat Mind Map
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
            <div className="px-5 py-3.5 border-b border-surface-border flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Aktivitas Terkini</h3>
              <Link to="/history" className="text-xs font-medium text-brand-violet hover:underline">
                Riwayat
              </Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {(data?.recentHistory || []).length === 0 ? (
                <p className="p-5 text-xs text-slate-500 text-center">Belum ada aktivitas belajar.</p>
              ) : (
                data.recentHistory.map((h) => (
                  <div key={h.id} className="px-5 py-3">
                    <p className="text-xs font-semibold text-slate-800">{h.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(h.created_at)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Notes */}
      <section className="bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Catatan Terbaru (Smart Notes)</h2>
          <Link to="/notes" className="text-xs font-semibold text-brand-violet hover:underline inline-flex items-center gap-1">
            Buka Semua <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {(data?.recentNotes || []).length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada catatan yang dibuat. Buka salah satu materi lalu klik <strong>Generate Smart Notes</strong>.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {data.recentNotes.map((n) => (
              <Link
                key={n.id}
                to={`/materials/${n.material_id}?tab=notes&noteId=${n.id}`}
                className="group p-4 rounded-xl border border-surface-border hover:border-violet-200 hover:bg-violet-50/25 transition"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <NoteStyleBadge style={n.style} />
                  <SimulationBadge isSimulated={n.is_simulated} compact />
                </div>
                <p className="text-sm font-semibold text-slate-900 line-clamp-2 group-hover:text-brand-violet transition">
                  {n.title}
                </p>
                <p className="text-[11px] text-slate-500 mt-2">
                  {n.word_count} kata • Diperbarui {formatDate(n.updated_at)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
