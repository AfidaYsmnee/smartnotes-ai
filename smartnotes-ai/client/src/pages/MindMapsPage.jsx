import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Network, Sparkles, ArrowRight, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/exportUtils';
import { SimulationBadge } from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

export default function MindMapsPage() {
  const [mindMaps, setMindMaps] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [sourceMode, setSourceMode] = useState('original');
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    Promise.all([api.mindMaps(), api.materials()])
      .then(([mmRes, mRes]) => {
        setMindMaps(mmRes.mindMaps || []);
        setMaterials(mRes.materials || []);
        if (mRes.materials?.[0]) setSelectedMaterialId(mRes.materials[0].id);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleGenerate = async () => {
    if (!selectedMaterialId) return;
    setGenerating(true);
    try {
      const res = await api.generateMindMap({ materialId: selectedMaterialId, sourceMode });
      toast.success('Mind map berhasil dibuat!');
      navigate(`/materials/${selectedMaterialId}?tab=mindmap&mapId=${res.mindMap.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteMindMap(deleteTarget.id);
      setMindMaps((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success('Mind map dihapus.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950">Mind Maps</h1>
        <p className="text-sm text-slate-500 mt-0.5">Peta konsep visual interaktif dari materi presentasi dan catatan lengkap.</p>
      </div>

      {materials.length > 0 && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex-1 grid sm:grid-cols-2 gap-3">
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.slide_count} slide)
                </option>
              ))}
            </select>
            <select
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value)}
              className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white"
            >
              <option value="original">Mind Map from Original PPT</option>
              <option value="complete">Mind Map from Complete Notes (+ Enrichment)</option>
            </select>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Menyusun...' : 'Buat Mind Map'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Memuat mind maps...</div>
      ) : mindMaps.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-12 text-center">
          <Network className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">Belum ada mind map dibuat</p>
          <p className="text-xs text-slate-500 mt-1">Pilih materi di atas untuk membuat peta konsep visual pertama Anda.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {mindMaps.map((mm) => (
            <div
              key={mm.id}
              className="bg-white rounded-2xl border border-surface-border p-5 shadow-soft hover:shadow-card transition flex flex-col"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    mm.source_mode === 'complete'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-violet-50 text-brand-violet border-violet-200'
                  }`}
                >
                  {mm.source_mode === 'complete' ? 'Complete Notes' : 'Original PPT'}
                </span>
                <SimulationBadge isSimulated={mm.is_simulated} compact />
              </div>

              <h3 className="mt-3 font-semibold text-slate-900 line-clamp-2 flex-1">{mm.title}</h3>
              <p className="text-[11px] text-slate-400 mt-2">
                {mm.tree_data?.children?.length || 0} cabang utama • {formatDate(mm.updated_at)}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => setDeleteTarget(mm)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  title="Hapus"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <Link
                  to={`/materials/${mm.material_id}?tab=mindmap&mapId=${mm.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-violet hover:underline"
                >
                  Buka Canvas <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Mind Map?"
        description={`Mind map "${deleteTarget?.title}" akan dihapus secara permanen.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
