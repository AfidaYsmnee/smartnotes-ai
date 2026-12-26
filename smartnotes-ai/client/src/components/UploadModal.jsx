import { useState, useRef } from 'react';
import { UploadCloud, FileText, X, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { uploadWithProgress, api } from '../lib/api';
import { formatFileSize } from '../lib/exportUtils';

const MAX_MB = 25;

export default function UploadModal({ open, onClose, onUploaded }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('idle'); // idle | uploading | parsing | done
  const [resultMaterial, setResultMaterial] = useState(null);
  const inputRef = useRef(null);

  if (!open) return null;

  const resetAndClose = () => {
    setFile(null);
    setTitle('');
    setError('');
    setUploading(false);
    setProgress(0);
    setStage('idle');
    setResultMaterial(null);
    onClose?.();
  };

  const validateAndSetFile = (selected) => {
    setError('');
    if (!selected) return;
    const name = selected.name.toLowerCase();
    if (!name.endsWith('.pptx') && !name.endsWith('.ppt') && !name.endsWith('.pdf')) {
      setError('Format tidak didukung. Pilih file .PPTX, .PPT, atau .PDF.');
      return;
    }
    if (selected.size > MAX_MB * 1024 * 1024) {
      setError(`Ukuran file terlalu besar. Maksimal ${MAX_MB} MB.`);
      return;
    }
    setFile(selected);
    const cleanedTitle = selected.name.replace(/\.(pptx|ppt|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();
    if (!title) setTitle(cleanedTitle);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    validateAndSetFile(dropped);
  };

  const handleUpload = async () => {
    if (!file) return;
    setError('');
    setUploading(true);
    setStage('uploading');
    setProgress(0);
    try {
      const res = await uploadWithProgress(file, title, (pct) => {
        setProgress(pct);
        if (pct >= 100) setStage('parsing');
      });
      setStage('done');
      setResultMaterial(res.material);
      setTimeout(() => {
        onUploaded?.(res.material);
        resetAndClose();
      }, 650);
    } catch (err) {
      setError(err.message || 'Gagal mengunggah dan membaca file.');
      setStage('idle');
      setUploading(false);
    }
  };

  const handleLoadSample = async () => {
    setError('');
    setUploading(true);
    setStage('parsing');
    setProgress(100);
    try {
      const res = await api.loadSampleMaterial();
      setStage('done');
      setResultMaterial(res.material);
      setTimeout(() => {
        onUploaded?.(res.material);
        resetAndClose();
      }, 500);
    } catch (err) {
      setError(err.message || 'Gagal memuat file contoh.');
      setStage('idle');
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl border border-surface-border shadow-elevated max-w-lg w-full overflow-hidden animate-fade-up">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upload Presentasi</h2>
            <p className="text-xs text-slate-500 mt-0.5">Mendukung PowerPoint (.pptx, .ppt) dan PDF (.pdf) hingga {MAX_MB} MB</p>
          </div>
          <button
            onClick={resetAndClose}
            disabled={uploading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Dropzone */}
          {!file ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition ${
                dragActive
                  ? 'border-brand-violet bg-violet-50/60'
                  : 'border-slate-200 hover:border-brand-violet/60 hover:bg-slate-50/70'
              }`}
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-violet-50 text-brand-violet flex items-center justify-center mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Seret & jatuhkan file PPT/PPTX/PDF di sini
              </p>
              <p className="text-xs text-slate-500 mt-1">
                atau <span className="text-brand-violet font-medium underline underline-offset-2">pilih dari komputer</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-3">PDF teks dan PowerPoint didukung. PDF hasil scan/foto memerlukan OCR.</p>
              <input
                ref={inputRef}
                type="file"
                accept=".pptx,.ppt,.pdf"
                className="hidden"
                onChange={(e) => validateAndSetFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="border border-surface-border rounded-2xl p-4 bg-surface-bg/70">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatFileSize(file.size)}
                    {resultMaterial ? ` • ${resultMaterial.slide_count} halaman/slide terdeteksi` : ' • Siap diekstrak'}
                  </p>
                </div>
                {!uploading && (
                  <button
                    onClick={() => {
                      setFile(null);
                      setError('');
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                    title="Hapus file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {uploading && (
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-600">
                      {stage === 'uploading' && 'Mengunggah file...'}
                      {stage === 'parsing' && 'Mengekstrak judul, bullet, tabel & urutan slide...'}
                      {stage === 'done' && 'Berhasil diproses!'}
                    </span>
                    <span className="text-brand-violet">{stage === 'done' ? '100%' : `${progress}%`}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-brand-violet to-brand-blue transition-all duration-300"
                      style={{ width: `${stage === 'done' ? 100 : progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Optional Title */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Judul Materi (opsional)
            </label>
            <input
              type="text"
              value={title}
              disabled={uploading}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Algoritma & Struktur Data – Pertemuan 4"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-violet/20 focus:border-brand-violet transition"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {stage === 'done' && resultMaterial && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Berhasil mengekstrak <strong>{resultMaterial.slide_count} halaman/slide</strong>! Mengalihkan ke ruang belajar...
              </span>
            </div>
          )}

          {/* Sample deck quick try */}
          {!file && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-violet-50/70 border border-violet-100">
              <div className="text-xs text-slate-700">
                <p className="font-semibold text-violet-900">Belum siap file PPTX?</p>
                <p className="text-slate-600 mt-0.5">Coba contoh 7 slide Machine Learning.</p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={handleLoadSample}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-violet-200 text-xs font-semibold text-brand-violet hover:bg-violet-50 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Gunakan Contoh
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-surface-border flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={uploading}
            onClick={resetAndClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!file || uploading}
            onClick={handleUpload}
            className="px-5 py-2 text-sm font-semibold text-white bg-brand-violet hover:bg-violet-800 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? 'Memproses...' : 'Upload & Ekstrak'}
          </button>
        </div>
      </div>
    </div>
  );
}
