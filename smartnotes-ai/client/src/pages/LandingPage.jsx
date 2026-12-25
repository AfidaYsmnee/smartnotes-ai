import { Link } from 'react-router-dom';
import {
  Brain,
  FileText,
  Sparkles,
  Network,
  ArrowRight,
  Upload,
  CheckCircle2,
  BookOpen,
  Download,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-violet to-brand-blue flex items-center justify-center text-white">
              <Brain className="w-4.5 h-4.5" />
            </div>
            <span className="font-display font-bold text-base tracking-tight text-slate-900">
              SmartNotes <span className="text-brand-violet">AI</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition">Fitur Utama</a>
            <a href="#workflow" className="hover:text-slate-900 transition">Alur Kerja</a>
            <a href="#enrichment-preview" className="hover:text-slate-900 transition">Material Enrichment</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold transition"
              >
                Buka Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition"
                >
                  Masuk
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold transition"
                >
                  Start Learning
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50/70 via-white to-white">
        <div className="max-w-6xl mx-auto px-5 pt-20 pb-20 lg:pt-28 lg:pb-24">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-950 leading-[1.12]">
              Study Smarter, Not Harder.
            </h1>
            <p className="mt-5 text-lg sm:text-xl text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Turn your presentations into clear notes, complete learning materials, and interactive mind maps with AI.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                to={user ? '/dashboard' : '/auth'}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold shadow-sm transition"
              >
                Start Learning
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#features"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-sm font-semibold transition"
              >
                Explore Features
              </a>
            </div>
          </div>

          {/* Product Preview Card */}
          <div className="mt-16 max-w-5xl mx-auto rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              </div>
              <div className="text-xs font-medium text-slate-500 truncate px-2">
                Pengantar_Machine_Learning.pptx — 7 Slide Diekstrak
              </div>
              <div className="text-[11px] font-semibold text-brand-violet">SmartNotes AI</div>
            </div>

            <div className="grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {/* Left: Original Slides */}
              <div className="md:col-span-4 p-5 bg-slate-50/40">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Slide Asli (Terlacak)
                </div>
                <div className="space-y-2.5">
                  {[
                    { n: 2, t: 'Tiga Paradigma ML', s: 'Supervised, Unsupervised, RL' },
                    { n: 4, t: 'Overfitting vs Underfitting', s: 'Bias-Variance & Tabel Error' },
                    { n: 5, t: 'Metrik Evaluasi', s: 'Accuracy, Precision, Recall, F1' },
                  ].map((sl, i) => (
                    <div
                      key={sl.n}
                      className={`p-3 rounded-xl border text-left transition ${
                        i === 1
                          ? 'bg-white border-violet-200 shadow-soft'
                          : 'bg-white/70 border-slate-200/80'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-brand-violet">Slide {sl.n}</div>
                      <div className="text-xs font-semibold text-slate-900 mt-0.5">{sl.t}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{sl.s}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Middle: Structured Notes + Enrichment */}
              <div className="md:col-span-5 p-5">
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2 py-0.5 rounded-md bg-violet-50 text-brand-violet text-[11px] font-semibold">
                    Structured Notes
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-brand-blue text-[11px] font-semibold">
                    + AI Enrichment
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">Overfitting vs Underfitting</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  <strong>Original Material (Slide 4):</strong> Overfitting terjadi saat error latih sangat rendah namun error uji tinggi. Solusi: regularisasi & cross-validation.
                </p>
                <div className="mt-3 p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-blue-900 leading-relaxed">
                  <span className="font-semibold text-blue-800">AI Enrichment — Contoh Kasus:</span>{' '}
                  Analogi menghafal soal latihan tanpa memahami konsep dasar sehingga kesulitan saat menghadapi soal ujian baru.
                </div>
              </div>

              {/* Right: Mini Mind Map preview */}
              <div className="md:col-span-3 p-5 flex flex-col justify-center bg-slate-50/30">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3 text-center">
                  Mind Map Visual
                </div>
                <div className="flex flex-col items-center gap-2.5">
                  <div className="px-3.5 py-2 rounded-xl bg-violet-700 text-white text-xs font-semibold text-center shadow-sm">
                    Machine Learning
                  </div>
                  <div className="w-px h-3 bg-slate-300" />
                  <div className="grid grid-cols-1 gap-2 w-full">
                    <div className="px-2.5 py-1.5 rounded-lg bg-violet-50 border border-violet-200 text-violet-900 text-[11px] font-medium text-center">
                      Paradigma Belajar
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-medium text-center">
                      Bias-Variance
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-medium text-center">
                      Metrik Evaluasi
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Core Features */}
      <section id="features" className="py-20 bg-surface-bg border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950">
              Tiga Hasil Belajar Utama dari Setiap Presentasi
            </h2>
            <p className="mt-3 text-slate-600">
              Dirancang khusus untuk mahasiswa yang ingin memahami materi dosen secara cepat, mendalam, dan terstruktur.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-3 gap-6">
            {[
              {
                icon: FileText,
                color: 'bg-violet-50 text-brand-violet',
                title: 'Smart Notes',
                desc: 'Ubah slide menjadi Quick Notes, Structured Notes, atau Detailed Notes. Seluruh istilah, rumus, angka, dan tabel tetap terjaga dengan penanda nomor slide.',
                points: ['3 pilihan gaya catatan', 'Edit & regenerate kapan saja', 'Ekspor PDF & DOCX rapi'],
              },
              {
                icon: Sparkles,
                color: 'bg-blue-50 text-brand-blue',
                title: 'Material Enrichment',
                desc: 'AI mengevaluasi celah penjelasan pada slide lalu melengkapinya dengan definisi, teori pendukung, penjelasan rumus, dan contoh kasus secara terpisah.',
                points: ['Pemisahan Original vs AI', 'Pilih materi yang masuk catatan', 'Tanpa referensi/DOI palsu'],
              },
              {
                icon: Network,
                color: 'bg-indigo-50 text-indigo-700',
                title: 'Learning Mind Map',
                desc: 'Visualisasi peta konsep interaktif dengan warna per cabang. Mendukung expand/collapse, edit/tambah node, zoom, fullscreen, dan ekspor PNG/PDF.',
                points: ['Dari Original PPT atau Complete Notes', 'Drag, edit, tambah & hapus node', 'Ekspor PNG & PDF siap cetak'],
              },
            ].map(({ icon: Icon, color, title, desc, points }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-surface-border p-6 shadow-soft hover:shadow-card transition"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
                <ul className="mt-4 space-y-2">
                  {points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="py-20 bg-white border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-5">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950">
              Alur Belajar yang Sederhana
            </h2>
            <p className="mt-3 text-slate-600">
              Dari file PowerPoint dosen sampai catatan lengkap dan mind map interaktif dalam hitungan detik.
            </p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { step: '01', icon: Upload, title: 'Upload PPT/PPTX', desc: 'Seret file presentasi. Judul, bullet, tabel, dan catatan dosen diekstrak berurutan.' },
              { step: '02', icon: BookOpen, title: 'Analisis Struktur', desc: 'Sistem memetakan topik utama, subtopik, rumus, dan slide yang penjelasannya masih singkat.' },
              { step: '03', icon: Sparkles, title: 'Pilih Output AI', desc: 'Buat Quick/Structured/Detailed Notes, Material Enrichment, atau Mind Map sesuai kebutuhan.' },
              { step: '04', icon: Download, title: 'Edit & Ekspor', desc: 'Simpan ke dashboard, perbarui sesuka hati, lalu ekspor ke PDF, DOCX, atau PNG.' },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="p-5 rounded-2xl border border-slate-200/80 bg-surface-bg/50">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-brand-violet">{step}</span>
                  <Icon className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Enrichment Callout */}
      <section id="enrichment-preview" className="py-20 bg-surface-bg border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-5 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950">
              Jujur, Terlacak, dan Tidak Mencampur Sumber.
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              SmartNotes AI selalu memisahkan materi asli yang berasal langsung dari slide dosen dengan tambahan penjelasan dari AI. Setiap poin menyimpan nomor slide sehingga mudah diverifikasi sebelum ujian.
            </p>
            <div className="mt-6 flex items-center gap-2 text-sm font-medium text-slate-700">
              <ShieldCheck className="w-5 h-5 text-brand-violet" />
              Data setiap mahasiswa terisolasi dan aman.
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide">
                ORIGINAL MATERIAL
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-900">Slide 6 — Loss MSE</p>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed font-mono bg-slate-50 p-2.5 rounded-lg">
                MSE = (1/n) * sum((y_i - y_hat_i)^2)
              </p>
              <p className="mt-2 text-xs text-slate-500">Diekstrak langsung dari file PPTX asli tanpa perubahan makna.</p>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 shadow-soft">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold tracking-wide">
                AI ENRICHMENT
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-900">Penjelasan Rumus</p>
              <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                <strong>y_i</strong> adalah nilai aktual, <strong>y_hat_i</strong> prediksi model. Kuadrat selisih membuat error besar dihukum lebih berat.
              </p>
              <p className="mt-2 text-xs text-blue-700 font-medium">Dapat diedit atau dipilih masuk ke catatan.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 bg-white border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Brain className="w-4 h-4 text-brand-violet" />
            SmartNotes AI
          </div>
          <p>Intelligent Study Assistant — Ubah presentasi menjadi pemahaman yang utuh.</p>
        </div>
      </footer>
    </div>
  );
}
