import { Sparkles, CheckCircle2, Clock, AlertCircle, Layers } from 'lucide-react';

export function SimulationBadge({ isSimulated, compact = false }) {
  if (!isSimulated) return null;
  return (
    <span
      title="API LLM belum dikonfigurasi; hasil dihasilkan dari struktur slide asli menggunakan mode demo."
      className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 text-amber-800 font-medium ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Sparkles className="w-3 h-3 text-amber-600" />
      Mode Simulasi (Demo)
    </span>
  );
}

export function MaterialStatusBadge({ status }) {
  if (status === 'ready') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" />
        Siap Dipelajari
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
        <AlertCircle className="w-3 h-3" />
        Gagal
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
      <Clock className="w-3 h-3 animate-spin" />
      Diproses
    </span>
  );
}

export function NoteStyleBadge({ style }) {
  const styles = {
    quick: { label: 'Quick Notes', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    structured: { label: 'Structured Notes', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
    detailed: { label: 'Detailed Notes', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  };
  const cfg = styles[style] || styles.structured;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}`}>
      <Layers className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

export function ProcessingOverlay({ message = 'AI sedang menganalisis slide presentasi...', subtext = 'Mohon tunggu sebentar' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center bg-white rounded-2xl border border-surface-border">
      <div className="relative w-12 h-12 mb-4">
        <div className="absolute inset-0 rounded-full border-2 border-violet-100" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-brand-violet animate-spin" />
        <Sparkles className="w-5 h-5 text-brand-violet absolute inset-0 m-auto" />
      </div>
      <p className="font-semibold text-slate-900">{message}</p>
      <p className="text-sm text-slate-500 mt-1">{subtext}</p>
    </div>
  );
}
