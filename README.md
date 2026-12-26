# CODGuard — Agentic COD Risk Investigation & Dispatch Control Desk (MVP)

CODGuard adalah middleware **Agentic AI** berbasis Next.js 15 + PostgreSQL + Prisma + Vercel AI SDK (Gemini 2.5 Flash) untuk membantu seller D2C COD di Indonesia menyaring pesanan fiktif (RTO) secara transparan sebelum resi dicetak, dengan kendali penuh di **Gerbang Persetujuan Manusia (HITL)**.

## Fitur MVP yang Dibangun
- **Integrasi Webhook HMAC-SHA256** (`POST /api/webhooks/orders`) + tombol simulasi cepat 3 skenario di Dashboard (`SAFE`, `MEDIUM_RESCUE`, `HIGH_FRAUD`).
- **Arsitektur Hybrid Neuro-Symbolic**:
  - 5 Autonomous AI Tools (`get_buyer_history`, `validate_address_geo`, `compute_risk_score`, `send_verification_chat`, `finalize_recommendation`) dengan streaming **SSE** (`POST /api/orders/[id]/investigate`).
  - Mesin Penilaian Risiko 4 Sinyal Deterministik (`src/lib/risk/riskScoringEngine.ts`) bebas halusinasi angka (0–100).
  - Fallback otomatis deterministik apabila `GOOGLE_GENERATIVE_AI_API_KEY`, Nominatim, Biteship, atau Midtrans belum diisi/timeout.
- **Gerbang HITL Terkunci Arsitektural** (`POST /api/orders/[id]/decision`):
  - 3 Gated Action Tools (`executeDispatchWaybill`, `executePrepaidRescue`, `executeRejectOrder`) secara fisik tidak didaftarkan ke objek `tools` Gemini.
  - Dilengkapi **Atomic DB Lock** & **Idempotency Key Guard** (menolak double-submit dengan HTTP `409`).
- **6 Layar Operasional**:
  1. `/` — Pintu Masuk Demo 1-Klik + Perbandingan Order Aman vs Order Fiktif.
  2. `/dashboard` — 4 Kartu KPI, Filter Antrean Risiko, dan Simulasi Webhook SSE.
  3. `/orders/[id]` — Meja Investigasi 3 Kolom (Detail Order, Riwayat HP, Peta Mini Leaflet, Live Agent Execution Trace + JSON Akordeon, Panel HITL).
  4. Slide-Over **Drawer Simulator HP Pembeli** (balasan cepat + input bebas → analisis niat pembeli & hitung ulang skor otomatis).
  5. `/shipments` & Modal **Pratinjau Label Resi PDF A6** (`pdf-lib`) + tombol **Simulasikan Bayar QRIS**.
  6. `/settings` — Pengaturan ambang skor chat, batas COD pembeli baru, diskon rescue QRIS, daftar Zona Merah, dan kredensial Webhook.

## Cara Menjalankan Aplikasi di Lokal

### 1. Salin Environment Variables
```powershell
Copy-Item .env.example .env
```

### 2. Jalankan PostgreSQL (Pilih Salah Satu)
- **Opsi A — Docker Lokal (Tercepat):**
  ```powershell
  docker compose up -d
  ```
  *(Kredensial default pada `.env.example` sudah cocok langsung dengan `docker-compose.yml`)*

- **Opsi B — Supabase PostgreSQL:**
  Ubah `DATABASE_URL` pada file `.env` menggunakan connection string PostgreSQL dari dashboard Supabase Anda.

*(Opsional)* Isi `GOOGLE_GENERATIVE_AI_API_KEY` di `.env` jika ingin menjalankan Gemini 2.5 Flash secara live. Jika dibiarkan kosong, sistem tetap berjalan penuh menggunakan mode fallback deterministik.

### 3. Install Dependency, Sinkronkan Database & Seed 30 Order Sintetis
```powershell
npm install
npm run db:setup
```
Perintah `npm run db:setup` akan menjalankan:
1. `prisma generate`
2. `prisma db push` (membuat 5 tabel relasional utama + tabel `agent_settings`)
3. `tsx prisma/seed.ts` (mengisi 25 profil pembeli fiktif + 30 pesanan sintetis mencakup 12 Order Aman, 8 Order Abu-abu/QRIS, dan 10 Order Fiktif)

### 4. Jalankan Server Development
```powershell
npm run dev
```
Buka browser di **http://localhost:3000** lalu klik **Masuk Demo Seller (1-Klik)**.

## Menjalankan Pengujian Otomatis
```powershell
npm test
npm run typecheck
npm run build
```
