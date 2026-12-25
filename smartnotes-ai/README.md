# SmartNotes AI — Intelligent Study Assistant

Platform pembelajaran berbasis web yang mengolah file PowerPoint (`.pptx` / `.ppt`) menjadi **Smart Notes**, **Material Enrichment**, dan **Learning Mind Map** interaktif.

---

## Fitur Utama

1. **PowerPoint Upload & Parser**
   - Drag & drop / browse `.pptx` & `.ppt` dengan validasi format, batas ukuran (default 25 MB), dan upload progress bar.
   - Mengekstrak **judul slide, teks & bullet hierarkis, tabel, rumus/metrik penting, catatan presenter, urutan slide**, serta metadata gambar/diagram untuk integrasi Vision AI.
   - Dilengkapi file contoh siap pakai: `samples/Pengantar_Machine_Learning.pptx` (7 slide).

2. **Smart Notes**
   - Tiga pilihan gaya catatan: **Quick Notes**, **Structured Notes**, dan **Detailed Notes**.
   - Mempertahankan nomor slide referensi `(Slide X)`, rumus, tabel, dan angka penting.
   - Mendukung **Edit**, **Regenerate**, **Copy**, **Save**, **Export PDF**, dan **Export DOCX**.

3. **Material Enrichment**
   - Evaluasi kelengkapan materi (skor %, celah penjelasan, rekomendasi).
   - Memisahkan secara tegas **`ORIGINAL MATERIAL`** (dari slide asli) dan **`AI ENRICHMENT`** (tambahan penjelasan AI).
   - Tidak membuat DOI atau referensi palsu.
   - Mendukung **Add to Notes**, **Edit Enrichment**, **Regenerate**, **Remove**, dan **Export PDF/DOCX**.

4. **Learning Mind Map (React Flow)**
   - Dua mode pembuatan: **Mind Map from Original PPT** & **Mind Map from Complete Notes**.
   - Interaktif penuh: drag & pan canvas, zoom in/out, minimap, expand/collapse cabang, edit label/catatan, tambah node, hapus node, fullscreen, **Export PNG**, dan **Export PDF**.

5. **Dashboard, My Materials, Study History & Settings**
   - Autentikasi pengguna dengan isolasi data per akun.
   - Mode demo otomatis dengan label jelas **`Mode Simulasi (Demo)`** ketika API key LLM belum diisi.

---

## Struktur Proyek

```
smartnotes-ai/
├── client/                  # React + Vite + Tailwind CSS + Lucide + React Flow
├── server/                  # Node.js + Express.js + PPTX Parser + AI Service + Export
├── supabase/
│   └── schema.sql           # Skema PostgreSQL Supabase lengkap + RLS + Storage bucket
├── samples/
│   └── Pengantar_Machine_Learning.pptx
├── scripts/
│   ├── dev.mjs              # Jalankan backend & frontend sekaligus
│   ├── generate-sample-pptx.mjs
│   └── test-e2e.mjs         # Automated end-to-end test suite
└── package.json
```

---

## Instalasi & Menjalankan Aplikasi

### 1. Prasyarat
- **Node.js** >= 18 (disarankan Node 20/22)
- **npm** >= 9

### 2. Install Dependencies
```bash
cd smartnotes-ai
npm run install:all
```

### 3. Konfigurasi Environment Variables

Salin template environment variables:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Isi `server/.env` sesuai kebutuhan:

| Variabel | Keterangan | Default |
|---|---|---|
| `PORT` | Port server backend Express | `3001` |
| `JWT_SECRET` | Secret key untuk token sesi lokal | ganti di produksi |
| `MAX_FILE_SIZE_MB` | Batas ukuran file upload PPT/PPTX | `25` |
| `AI_PROVIDER` | `demo`, `gemini`, `openai`, atau `openai-compatible` | `demo` |
| `GEMINI_API_KEY` | API key Google Gemini | kosong |
| `GEMINI_MODEL` | Model Gemini | `gemini-2.0-flash` |
| `OPENAI_API_KEY` | API key OpenAI / provider kompatibel | kosong |
| `OPENAI_BASE_URL` | Endpoint OpenAI-compatible | `https://api.openai.com/v1` |
| `AI_MODEL` | Model OpenAI | `gpt-4o-mini` |
| `SUPABASE_URL` | URL proyek Supabase (opsional) | kosong |
| `SUPABASE_ANON_KEY` | Anon key Supabase (opsional) | kosong |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key Supabase (opsional) | kosong |

> **Catatan Mode Demo:** Jika `AI_PROVIDER=demo` atau API key belum diisi, aplikasi tetap berjalan penuh dengan menganalisis **isi slide asli yang diunggah** dan menampilkan badge **`Mode Simulasi (Demo)`**.

> **Catatan Database:** Jika `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` kosong, backend otomatis memakai penyimpanan persisten lokal di `server/data/store.json` (lengkap dengan akun demo siap pakai).

### 4. Konfigurasi Supabase (Opsional untuk Produksi)
1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
3. Masukkan `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` ke `server/.env`.
4. Masukkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` ke `client/.env`.

### 5. Jalankan Mode Development
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001/api/health`

**Akun Demo (Mode Lokal):**
- Email: `mahasiswa@smartnotes.ai`
- Password: `demo1234`
(Atau klik tombol **Masuk dengan Akun Demo** pada halaman login.)

### 6. Build Produksi
```bash
npm run build
npm start
```
Backend Express otomatis melayani hasil build frontend di `client/dist`.

---

## Pengujian End-to-End

Jalankan server backend terlebih dahulu (`npm run dev:server`), lalu jalankan:
```bash
npm run test:e2e
```
Pengujian mencakup:
- Health check & status AI/storage
- Autentikasi & isolasi data antar pengguna
- Upload & ekstraksi file `.pptx` asli (7 slide, tabel, rumus, speaker notes)
- Pembuatan Smart Notes (`quick`, `structured`), edit & simpan
- Ekspor **DOCX** dan **PDF** (validasi binary signature)
- Pembuatan Material Enrichment & penambahan ke catatan dengan penanda `[AI ENRICHMENT]`
- Pembuatan Mind Map (`original` & `complete`)
- Statistik Dashboard & penghapusan berjenjang (cascading delete)

---

## Catatan Mengenai Format `.ppt` Lama dan OCR Gambar
- File **`.pptx`** diparsing secara penuh (slide, bullet, tabel, speaker notes, rumus, metadata gambar).
- File **`.ppt` biner lama (OLE2)** menggunakan ekstraksi teks heuristik dengan peringatan agar dikonversi ke `.pptx` untuk akurasi maksimal.
- Metadata gambar/diagram per slide diekstrak otomatis; untuk pembacaan teks di dalam diagram (OCR/Vision), atur API key AI dan `VISION_ENABLED=true`.
