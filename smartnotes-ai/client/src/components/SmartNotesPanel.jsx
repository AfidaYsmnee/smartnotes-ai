import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Sparkles,
  Copy,
  Check,
  Pencil,
  Save,
  RotateCcw,
  Download,
  Trash2,
  Eye,
  FileDown,
} from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../lib/api';
import { NoteStyleBadge, SimulationBadge, ProcessingOverlay } from './StatusBadge';
import ConfirmModal from './ConfirmModal';
import { useToast } from './Toast';

const NOTE_STYLES = [
  {
    id: 'quick',
    title: 'Quick Notes',
    desc: 'Sangat ringkas, inti materi & poin penting untuk review cepat.',
  },
  {
    id: 'structured',
    title: 'Structured Notes',
    desc: 'Sistematis dengan subjudul, definisi, contoh, dan kesimpulan.',
  },
  {
    id: 'detailed',
    title: 'Detailed Notes',
    desc: 'Mendalam dengan keterkaitan antartopik, rumus, dan tabel.',
  },
];

export default function SmartNotesPanel({ material, notes, initialNoteId, onNotesChanged }) {
  const [selectedStyle, setSelectedStyle] = useState('structured');
  const [activeNoteId, setActiveNoteId] = useState(initialNoteId || notes[0]?.id || null);
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (initialNoteId && notes.some((n) => n.id === initialNoteId)) {
      setActiveNoteId(initialNoteId);
    } else if (!notes.some((n) => n.id === activeNoteId)) {
      setActiveNoteId(notes[0]?.id || null);
    }
  }, [notes, initialNoteId, activeNoteId]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  useEffect(() => {
    if (activeNote) {
      setDraftTitle(activeNote.title);
      setDraftContent(activeNote.content_markdown);
      setEditing(false);
    }
  }, [activeNoteId, activeNote?.id]);

  const handleGenerate = async (style = selectedStyle) => {
    setGenerating(true);
    try {
      const res = await api.generateNote({ materialId: material.id, style });
      const next = [res.note, ...notes];
      onNotesChanged(next);
      setActiveNoteId(res.note.id);
      toast.success(`${style === 'quick' ? 'Quick' : style === 'detailed' ? 'Detailed' : 'Structured'} Notes berhasil dibuat!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!activeNote) return;
    setGenerating(true);
    try {
      const res = await api.regenerateNote(activeNote.id, activeNote.style);
      const next = notes.map((n) => (n.id === activeNote.id ? res.note : n));
      onNotesChanged(next);
      setDraftTitle(res.note.title);
      setDraftContent(res.note.content_markdown);
      toast.success('Catatan berhasil dibuat ulang.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!activeNote) return;
    setSaving(true);
    try {
      const res = await api.updateNote(activeNote.id, {
        title: draftTitle,
        content_markdown: draftContent,
      });
      onNotesChanged(notes.map((n) => (n.id === activeNote.id ? res.note : n)));
      setEditing(false);
      toast.success('Perubahan catatan disimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!activeNote) return;
    await navigator.clipboard.writeText(editing ? draftContent : activeNote.content_markdown);
    setCopied(true);
    toast.success('Catatan disalin ke clipboard.');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExport = async (format) => {
    if (!activeNote) return;
    try {
      await downloadAuthenticatedFile(
        `/notes/${activeNote.id}/export/${format}`,
        `${activeNote.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${format}`
      );
      toast.success(`Catatan diekspor sebagai ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!activeNote) return;
    try {
      await api.deleteNote(activeNote.id);
      const next = notes.filter((n) => n.id !== activeNote.id);
      onNotesChanged(next);
      setActiveNoteId(next[0]?.id || null);
      setDeleteOpen(false);
      toast.success('Catatan dihapus.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Style Selector + Generate Bar */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid sm:grid-cols-3 gap-2.5 flex-1">
            {NOTE_STYLES.map((st) => {
              const active = selectedStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStyle(st.id)}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    active
                      ? 'bg-violet-50/70 border-brand-violet ring-1 ring-brand-violet/20'
                      : 'bg-surface-bg/60 border-surface-border hover:border-slate-300'
                  }`}
                >
                  <div className={`text-xs font-bold ${active ? 'text-brand-violet' : 'text-slate-900'}`}>
                    {st.title}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">{st.desc}</p>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => handleGenerate(selectedStyle)}
            disabled={generating}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Memproses...' : 'Generate Smart Notes'}
          </button>
        </div>
      </div>

      {generating && (
        <ProcessingOverlay
          message="Menyusun Smart Notes dari seluruh slide..."
          subtext={`Menggunakan gaya ${selectedStyle.toUpperCase()} dengan tetap menjaga rumus, data, dan nomor slide.`}
        />
      )}

      {!generating && notes.length === 0 && (
        <div className="bg-white rounded-2xl border border-surface-border p-12 text-center">
          <Sparkles className="w-10 h-10 text-violet-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">Belum ada Smart Notes untuk materi ini</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Pilih gaya catatan di atas (Quick, Structured, atau Detailed), lalu klik <strong>Generate Smart Notes</strong>.
          </p>
        </div>
      )}

      {!generating && notes.length > 0 && activeNote && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Saved Notes List */}
          <div className="lg:col-span-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-1 mb-2">
              Versi Tersimpan ({notes.length})
            </div>
            {notes.map((n) => {
              const selected = n.id === activeNote.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setActiveNoteId(n.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    selected
                      ? 'bg-white border-brand-violet shadow-soft'
                      : 'bg-white/70 border-surface-border hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <NoteStyleBadge style={n.style} />
                  </div>
                  <p className="text-xs font-semibold text-slate-900 mt-2 line-clamp-2">{n.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1">{n.word_count} kata</p>
                </button>
              );
            })}
          </div>

          {/* Note Viewer / Editor */}
          <div className="lg:col-span-9 bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
            {/* Toolbar */}
            <div className="px-5 py-3.5 border-b border-surface-border bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <NoteStyleBadge style={activeNote.style} />
                <SimulationBadge isSimulated={activeNote.is_simulated} compact />
                <span className="text-xs text-slate-500">{activeNote.word_count} kata</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {editing ? (
                  <>
                    <button
                      onClick={() => {
                        setEditing(false);
                        setDraftTitle(activeNote.title);
                        setDraftContent(activeNote.content_markdown);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Batal
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-violet text-white text-xs font-semibold hover:bg-violet-800 disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? 'Menyimpan...' : 'Save'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={handleRegenerate}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Regenerate
                    </button>
                  </>
                )}
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Disalin' : 'Copy'}
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  onClick={() => handleExport('docx')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-violet-200 bg-violet-50 text-xs font-semibold text-brand-violet hover:bg-violet-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  DOCX
                </button>
                <button
                  onClick={() => setDeleteOpen(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  title="Hapus catatan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 sm:p-8">
              {editing ? (
                <div className="space-y-4">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20 focus:border-brand-violet"
                  />
                  <textarea
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    rows={18}
                    className="w-full px-4 py-3 text-sm font-mono leading-relaxed rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20 focus:border-brand-violet resize-y"
                  />
                </div>
              ) : (
                <article className="smart-prose max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeNote.content_markdown}</ReactMarkdown>
                </article>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Catatan?"
        description={`Catatan "${activeNote?.title}" akan dihapus secara permanen.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
