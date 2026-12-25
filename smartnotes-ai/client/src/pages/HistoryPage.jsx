import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Upload, FileText, Sparkles, Network, Trash2, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/exportUtils';
import { useToast } from '../components/Toast';

const ICON_MAP = {
  upload: { icon: Upload, cls: 'bg-emerald-50 text-emerald-700' },
  note_generated: { icon: FileText, cls: 'bg-violet-50 text-brand-violet' },
  note_regenerated: { icon: FileText, cls: 'bg-violet-50 text-brand-violet' },
  enrichment_generated: { icon: Sparkles, cls: 'bg-blue-50 text-brand-blue' },
  mindmap_generated: { icon: Network, cls: 'bg-indigo-50 text-indigo-700' },
  delete: { icon: Trash2, cls: 'bg-red-50 text-red-600' },
};

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api
      .history()
      .then((res) => setHistory(res.history || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleRemove = async (id) => {
    try {
      await api.deleteHistory(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950">Study History</h1>
        <p className="text-sm text-slate-500 mt-0.5">Rekam jejak unggahan presentasi, pembuatan catatan, pengayaan, dan mind map.</p>
      </div>

      <div className="bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat riwayat...</div>
        ) : history.length === 0 ? (
          <div className="p-12 text-center">
            <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-900">Belum ada riwayat belajar</p>
            <p className="text-xs text-slate-500 mt-1">Setiap aktivitas Anda akan tercatat otomatis di sini.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((h) => {
              const cfg = ICON_MAP[h.action_type] || { icon: Clock, cls: 'bg-slate-100 text-slate-600' };
              const Icon = cfg.icon;
              return (
                <div key={h.id} className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/60 transition">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cfg.cls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {h.material_id ? (
                          <Link to={`/materials/${h.material_id}`} className="hover:text-brand-violet">
                            {h.title}
                          </Link>
                        ) : (
                          h.title
                        )}
                      </p>
                      {h.description && <p className="text-xs text-slate-600 mt-0.5">{h.description}</p>}
                      <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(h.created_at)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemove(h.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                    title="Hapus dari riwayat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
