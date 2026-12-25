import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Upload,
  FolderOpen,
  FileText,
  Network,
  Trash2,
  ExternalLink,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatFileSize } from '../lib/exportUtils';
import { MaterialStatusBadge } from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

export default function MaterialsPage({ openUpload }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();

  const load = useCallback(() => {
    setLoading(true);
    api
      .materials()
      .then((res) => setMaterials(res.materials || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteMaterial(deleteTarget.id);
      toast.success(`Materi "${deleteTarget.title}" berhasil dihapus.`);
      setMaterials((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickNote = async (material) => {
    setBusyId(`note-${material.id}`);
    try {
      const res = await api.generateNote({ materialId: material.id, style: 'structured' });
      toast.success('Catatan terstruktur berhasil dibuat.');
      navigate(`/materials/${material.id}?tab=notes&noteId=${res.note.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickMindMap = async (material) => {
    setBusyId(`mm-${material.id}`);
    try {
      const res = await api.generateMindMap({ materialId: material.id, sourceMode: 'original' });
      toast.success('Mind map berhasil dibuat.');
      navigate(`/materials/${material.id}?tab=mindmap&mapId=${res.mindMap.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleLoadSample = async () => {
    setBusyId('sample');
    try {
      const res = await api.loadSampleMaterial();
      toast.success('Contoh PPTX berhasil dimuat.');
      navigate(`/materials/${res.material.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = materials.filter(
    (m) =>
      m.title.toLowerCase().includes(query.toLowerCase()) ||
      m.file_name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950">My Materials</h1>
          <p className="text-sm text-slate-500 mt-0.5">Kelola seluruh file presentasi PowerPoint yang telah diunggah.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleLoadSample}
            disabled={busyId === 'sample'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium transition"
          >
            <Sparkles className="w-4 h-4 text-brand-violet" />
            Muat Contoh
          </button>
          <button
            onClick={openUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold shadow-sm transition"
          >
            <Upload className="w-4 h-4" />
            Upload Baru
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama materi atau file..."
          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-white border border-surface-border focus:outline-none focus:ring-2 focus:ring-brand-violet/20 focus:border-brand-violet"
        />
      </div>

      <div className="bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat materi...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              {materials.length === 0 ? 'Belum ada materi presentasi' : 'Tidak ada materi yang cocok'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Upload file PPT atau PPTX untuk mulai membuat catatan dan mind map.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-surface-border text-left text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3.5">Materi & File</th>
                  <th className="px-4 py-3.5">Tanggal Upload</th>
                  <th className="px-4 py-3.5">Slide</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Hasil AI</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-4 min-w-[230px]">
                      <Link to={`/materials/${m.id}`} className="font-semibold text-slate-900 hover:text-brand-violet transition">
                        {m.title}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
                        {m.file_name} • {formatFileSize(m.file_size)}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600 whitespace-nowrap">{formatDate(m.created_at)}</td>
                    <td className="px-4 py-4 text-xs font-medium text-slate-700 whitespace-nowrap">{m.slide_count} slide</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <MaterialStatusBadge status={m.status} />
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1" title="Catatan">
                          <FileText className="w-3.5 h-3.5 text-brand-violet" />
                          {m.note_count}
                        </span>
                        <span className="inline-flex items-center gap-1" title="Mind Maps">
                          <Network className="w-3.5 h-3.5 text-brand-blue" />
                          {m.mind_map_count}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/materials/${m.id}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-brand-violet hover:bg-violet-50 transition"
                          title="Buka materi"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleQuickNote(m)}
                          disabled={busyId === `note-${m.id}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-brand-violet hover:bg-violet-50 transition disabled:opacity-50"
                          title="Buat ulang Smart Notes"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleQuickMindMap(m)}
                          disabled={busyId === `mm-${m.id}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-brand-blue hover:bg-blue-50 transition disabled:opacity-50"
                          title="Buat Mind Map"
                        >
                          <Network className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(m)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                          title="Hapus materi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Materi?"
        description={`File "${deleteTarget?.file_name}" beserta seluruh Smart Notes, Material Enrichment, dan Mind Map yang terkait akan dihapus secara permanen.`}
        confirmText="Ya, Hapus"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
