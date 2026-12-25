import { useState } from 'react';
import {
  Sparkles,
  RotateCcw,
  Plus,
  Check,
  Pencil,
  Trash2,
  Download,
  FileDown,
  Save,
  BookOpen,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../lib/api';
import { SimulationBadge, ProcessingOverlay } from './StatusBadge';
import { useToast } from './Toast';

export default function EnrichmentPanel({ material, enrichment, onEnrichmentChanged, onNoteUpdated }) {
  const [generating, setGenerating] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [busyItemId, setBusyItemId] = useState(null);
  const toast = useToast();

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.generateEnrichment(material.id);
      onEnrichmentChanged(res.enrichment);
      toast.success('Evaluasi & Material Enrichment selesai!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleAddToNotes = async (item) => {
    setBusyItemId(item.id);
    try {
      const res = await api.addEnrichmentToNotes(enrichment.id, item.id);
      onEnrichmentChanged(res.enrichment);
      if (res.note) onNoteUpdated?.(res.note);
      toast.success(`"${item.type} (Slide ${item.slideNumber})" ditambahkan ke Smart Notes.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveEdit = async (itemId) => {
    setBusyItemId(itemId);
    try {
      const res = await api.updateEnrichmentItem(enrichment.id, itemId, {
        enrichmentContent: draftText,
      });
      onEnrichmentChanged(res.enrichment);
      setEditingItemId(null);
      toast.success('Materi pengayaan diperbarui.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemoveItem = async (itemId) => {
    setBusyItemId(itemId);
    try {
      const res = await api.updateEnrichmentItem(enrichment.id, itemId, { removed: true });
      onEnrichmentChanged(res.enrichment);
      toast.info('Item pengayaan dihapus dari daftar aktif.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleExport = async (format) => {
    if (!enrichment) return;
    try {
      await downloadAuthenticatedFile(
        `/enrichments/${enrichment.id}/export/${format}`,
        `Enrichment_${material.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${format}`
      );
      toast.success(`Material Enrichment diekspor ke ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const activeItems = (enrichment?.items || []).filter((i) => !i.removed);
  const evalData = enrichment?.evaluation;

  return (
    <div className="space-y-6">
      {/* Header Control Card */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Evaluasi Kelengkapan & Material Enrichment</h2>
            {enrichment && <SimulationBadge isSimulated={enrichment.is_simulated} compact />}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            AI memeriksa konsep yang kurang rinci dan menyajikan tambahan materi terpisah dari slide asli.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {enrichment && (
            <>
              <button
                onClick={() => handleExport('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </button>
              <button
                onClick={() => handleExport('docx')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-200 bg-violet-50 text-brand-violet text-xs font-semibold hover:bg-violet-100 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export DOCX
              </button>
            </>
          )}
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            {enrichment ? <RotateCcw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Menganalisis...' : enrichment ? 'Regenerate' : 'Analisis & Perkaya Materi'}
          </button>
        </div>
      </div>

      {generating && (
        <ProcessingOverlay
          message="Mengevaluasi kelengkapan setiap slide..."
          subtext="Mengidentifikasi topik, celah penjelasan, istilah akademik, rumus, dan contoh kasus yang dibutuhkan."
        />
      )}

      {!generating && !enrichment && (
        <div className="bg-white rounded-2xl border border-surface-border p-12 text-center">
          <BookOpen className="w-10 h-10 text-blue-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">Belum ada analisis Material Enrichment</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Klik <strong>Analisis & Perkaya Materi</strong> untuk melihat skor kelengkapan presentasi dan rekomendasi penjelasan tambahan.
          </p>
        </div>
      )}

      {!generating && enrichment && evalData && (
        <>
          {/* Completeness Score Summary */}
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-surface-border p-5 shadow-soft flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Skor Kelengkapan Materi Asli
                </p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold text-brand-violet">
                    {evalData.completenessScore ?? 0}%
                  </span>
                  <span className="text-xs text-slate-500">berdasarkan {material.slide_count} slide</span>
                </div>
                <div className="mt-3 w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brand-violet to-brand-blue rounded-full transition-all"
                    style={{ width: `${evalData.completenessScore ?? 0}%` }}
                  />
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-600 leading-relaxed">{evalData.summary}</p>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-surface-border p-5 shadow-soft">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                Area yang Teridentifikasi Membutuhkan Pengayaan ({evalData.gapsDetected?.length || 0})
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-700">
                {(evalData.gapsDetected || []).map((g, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-md bg-amber-50 text-amber-700 font-semibold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Separated Original Material vs AI Enrichment Cards */}
          <div className="space-y-4">
            {activeItems.map((item) => {
              const isEditing = editingItemId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden"
                >
                  {/* Item Header */}
                  <div className="px-5 py-3.5 bg-slate-50/70 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-800 text-[11px] font-bold">
                        Slide {item.slideNumber}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{item.slideTitle}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-violet-50 text-brand-violet border border-violet-200 text-[11px] font-semibold">
                        {item.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleAddToNotes(item)}
                        disabled={busyItemId === item.id || item.addedToNotes}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          item.addedToNotes
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-brand-violet hover:bg-violet-800 text-white'
                        }`}
                      >
                        {item.addedToNotes ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        {item.addedToNotes ? 'Masuk Catatan' : 'Add to Notes'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingItemId(item.id);
                          setDraftText(item.enrichmentContent);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
                        title="Edit Enrichment"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={busyItemId === item.id}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Two Clearly Separated Columns */}
                  <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-surface-border">
                    {/* ORIGINAL MATERIAL */}
                    <div className="p-5">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide mb-2.5">
                        ORIGINAL MATERIAL
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {item.originalMaterial || '— (Tidak ada teks panjang pada slide ini)'}
                      </p>
                      {item.reason && (
                        <p className="mt-3 text-[11px] text-slate-500 italic">
                          Evaluasi: {item.reason}
                        </p>
                      )}
                    </div>

                    {/* AI ENRICHMENT */}
                    <div className="p-5 bg-blue-50/40">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-bold tracking-wide mb-2.5">
                        <Sparkles className="w-3 h-3" />
                        AI ENRICHMENT
                      </div>

                      {isEditing ? (
                        <div className="space-y-2.5">
                          <textarea
                            rows={5}
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="w-full p-3 text-sm rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setEditingItemId(null)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg"
                            >
                              Batal
                            </button>
                            <button
                              onClick={() => handleSaveEdit(item.id)}
                              disabled={busyItemId === item.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-brand-blue rounded-lg"
                            >
                              <Save className="w-3 h-3" />
                              Simpan
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                          {item.enrichmentContent}
                        </p>
                      )}

                      {item.references?.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-blue-200/60">
                          <p className="text-[11px] font-semibold text-blue-900 mb-1.5">Referensi / Panduan Sumber:</p>
                          <ul className="space-y-1">
                            {item.references.map((ref, rIdx) => (
                              <li key={rIdx} className="text-[11px] text-slate-700 leading-snug">
                                <span className="font-medium">{ref.title}</span>
                                {ref.author ? ` — ${ref.author}` : ''}
                                {ref.year ? ` (${ref.year})` : ''}
                                {ref.url && (
                                  <a
                                    href={ref.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-0.5 ml-1.5 text-brand-blue hover:underline"
                                  >
                                    Tautan <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                                {ref.note && <span className="block text-slate-500 italic">{ref.note}</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
