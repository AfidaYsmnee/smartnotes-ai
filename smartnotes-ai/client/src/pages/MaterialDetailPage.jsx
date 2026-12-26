import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Sparkles,
  Network,
  Layers,
  Trash2,
  AlertTriangle,
  Image as ImageIcon,
  Table as TableIcon,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatFileSize } from '../lib/exportUtils';
import SmartNotesPanel from '../components/SmartNotesPanel';
import EnrichmentPanel from '../components/EnrichmentPanel';
import MindMapCanvas from '../components/MindMapCanvas';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

export default function MaterialDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [material, setMaterial] = useState(null);
  const [notes, setNotes] = useState([]);
  const [enrichment, setEnrichment] = useState(null);
  const [mindMaps, setMindMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const activeTab = searchParams.get('tab') || 'notes';
  const setTab = (tab) => setSearchParams({ tab });

  const load = useCallback(() => {
    setLoading(true);
    api
      .materialDetail(id)
      .then((res) => {
        setMaterial(res.material);
        setNotes(res.notes || []);
        setEnrichment(res.enrichment || null);
        setMindMaps(res.mindMaps || []);
      })
      .catch((err) => {
        toast.error(err.message);
        navigate('/materials');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    try {
      await api.deleteMaterial(material.id);
      toast.success('Materi berhasil dihapus.');
      navigate('/materials');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-sm text-slate-500">Memuat ruang belajar...</div>;
  }
  if (!material) return null;

  const isPdf = material.file_type === 'pdf';

  const tabs = [
    { id: 'notes', label: 'Smart Notes', icon: FileText, count: notes.length },
    { id: 'enrichment', label: 'Material Enrichment', icon: Sparkles, count: (enrichment?.items || []).filter((i) => !i.removed).length },
    { id: 'mindmap', label: 'Learning Mind Map', icon: Network, count: mindMaps.length },
    { id: 'slides', label: isPdf ? 'Halaman Asli' : 'Slide Asli', icon: Layers, count: material.slide_count },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            to="/materials"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke My Materials
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight truncate">
            {material.title}
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
            <span>{material.file_name}</span>
            <span>•</span>
            <span>{material.slide_count} {isPdf ? 'halaman' : 'slide'}</span>
            <span>•</span>
            <span>{formatFileSize(material.file_size)}</span>
            <span>•</span>
            <span>Diunggah {formatDate(material.created_at)}</span>
          </p>
        </div>

        <button
          onClick={() => setDeleteOpen(true)}
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 text-xs font-semibold transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Hapus Materi
        </button>
      </div>

      {/* Warnings (e.g., legacy .ppt) */}
      {material.warnings?.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="space-y-1">
            {material.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-surface-border">
        {tabs.map(({ id: tabId, label, icon: Icon, count }) => {
          const active = activeTab === tabId;
          return (
            <button
              key={tabId}
              onClick={() => setTab(tabId)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold border-b-2 transition ${
                active
                  ? 'border-brand-violet text-brand-violet bg-violet-50/40'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  active ? 'bg-violet-100 text-brand-violet' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      {activeTab === 'notes' && (
        <SmartNotesPanel
          material={material}
          notes={notes}
          initialNoteId={searchParams.get('noteId')}
          onNotesChanged={setNotes}
        />
      )}

      {activeTab === 'enrichment' && (
        <EnrichmentPanel
          material={material}
          enrichment={enrichment}
          onEnrichmentChanged={setEnrichment}
          onNoteUpdated={(updatedNote) => {
            setNotes((prev) => {
              const exists = prev.some((n) => n.id === updatedNote.id);
              return exists ? prev.map((n) => (n.id === updatedNote.id ? updatedNote : n)) : [updatedNote, ...prev];
            });
          }}
        />
      )}

      {activeTab === 'mindmap' && (
        <MindMapCanvas
          material={material}
          mindMaps={mindMaps}
          initialMapId={searchParams.get('mapId')}
          onMindMapsChanged={setMindMaps}
        />
      )}

      {activeTab === 'slides' && (
        <div className="space-y-4">
          {(material.slides || []).map((slide) => (
            <div
              key={slide.slideNumber}
              className="bg-white rounded-2xl border border-surface-border shadow-soft p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg bg-violet-50 text-brand-violet font-mono text-xs font-bold">
                    {isPdf ? 'Halaman' : 'Slide'} {slide.slideNumber}
                  </span>
                  <h3 className="font-bold text-slate-900">{slide.title}</h3>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span>{slide.wordCount || 0} kata</span>
                  {slide.tables?.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                      <TableIcon className="w-3 h-3" /> {slide.tables.length} tabel
                    </span>
                  )}
                  {slide.images?.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                      <ImageIcon className="w-3 h-3" /> {slide.images.length} gambar
                    </span>
                  )}
                </div>
              </div>

              {slide.bodyText?.length > 0 ? (
                <ul className="mt-3.5 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {slide.bodyText.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs italic text-slate-400">Tidak ada teks paragraf tambahan pada slide ini.</p>
              )}

              {slide.tables?.map((tbl, tIdx) => (
                <div key={tIdx} className="mt-4 overflow-x-auto border border-surface-border rounded-xl">
                  <table className="w-full text-xs">
                    <tbody>
                      {tbl.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={rIdx === 0 ? 'bg-slate-50 font-semibold text-slate-900' : 'border-t border-slate-100 text-slate-700'}
                        >
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3.5 py-2">
                              {cell || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

              {slide.formulas?.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {slide.formulas.map((f, idx) => (
                    <code key={idx} className="text-xs font-mono bg-violet-50 text-brand-violet px-2.5 py-1 rounded-lg border border-violet-100">
                      {f}
                    </code>
                  ))}
                </div>
              )}

              {slide.speakerNotes && (
                <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600">
                  <strong className="text-slate-800">Catatan Presenter:</strong> {slide.speakerNotes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Materi?"
        description={`File "${material.file_name}" beserta seluruh catatan, analisis pengayaan, dan mind map akan dihapus permanen.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
