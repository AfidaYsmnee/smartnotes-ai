import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Search, Download, FileDown, Sparkles, ArrowRight } from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../lib/api';
import { formatDate } from '../lib/exportUtils';
import { NoteStyleBadge, SimulationBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export default function SmartNotesPage() {
  const [notes, setNotes] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [filterStyle, setFilterStyle] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [newStyle, setNewStyle] = useState('structured');
  const [generating, setGenerating] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    Promise.all([api.notes(), api.materials()])
      .then(([nRes, mRes]) => {
        setNotes(nRes.notes || []);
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
      const res = await api.generateNote({ materialId: selectedMaterialId, style: newStyle });
      toast.success('Smart Notes berhasil dibuat.');
      navigate(`/materials/${selectedMaterialId}?tab=notes&noteId=${res.note.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const filtered = notes.filter((n) => {
    const matchStyle = filterStyle === 'all' || n.style === filterStyle;
    const matchQ = n.title.toLowerCase().includes(query.toLowerCase());
    return matchStyle && matchQ;
  });

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950">Smart Notes</h1>
        <p className="text-sm text-slate-500 mt-0.5">Kumpulan seluruh catatan pembelajaran yang dihasilkan dari slide presentasi Anda.</p>
      </div>

      {/* Quick Generator */}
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
              value={newStyle}
              onChange={(e) => setNewStyle(e.target.value)}
              className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white"
            >
              <option value="quick">Quick Notes (Sangat Ringkas)</option>
              <option value="structured">Structured Notes (Sistematis)</option>
              <option value="detailed">Detailed Notes (Mendalam)</option>
            </select>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Memproses...' : 'Buat Catatan Baru'}
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul catatan..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-white border border-surface-border focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'quick', label: 'Quick' },
            { id: 'structured', label: 'Structured' },
            { id: 'detailed', label: 'Detailed' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilterStyle(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                filterStyle === f.id
                  ? 'bg-brand-violet text-white'
                  : 'bg-white border border-surface-border text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Memuat catatan...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-12 text-center">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">Belum ada catatan</p>
          <p className="text-xs text-slate-500 mt-1">Pilih materi di atas atau unggah file PPT/PPTX terlebih dahulu.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl border border-surface-border p-5 shadow-soft hover:shadow-card transition flex flex-col"
            >
              <div className="flex items-center justify-between gap-2">
                <NoteStyleBadge style={n.style} />
                <SimulationBadge isSimulated={n.is_simulated} compact />
              </div>

              <h3 className="mt-3 font-semibold text-slate-900 line-clamp-2">{n.title}</h3>
              <p className="mt-1.5 text-xs text-slate-500 line-clamp-3 flex-1">
                {n.content_markdown.replace(/[#>*_`]/g, '').slice(0, 150)}...
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  {n.word_count} kata • {formatDate(n.updated_at)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => downloadAuthenticatedFile(`/notes/${n.id}/export/pdf`, `${n.title}.pdf`)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-brand-blue"
                    title="Export PDF"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => downloadAuthenticatedFile(`/notes/${n.id}/export/docx`, `${n.title}.docx`)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-violet-50 hover:text-brand-violet"
                    title="Export DOCX"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to={`/materials/${n.material_id}?tab=notes&noteId=${n.id}`}
                    className="p-1.5 rounded-lg text-brand-violet hover:bg-violet-50"
                    title="Buka & edit"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
