# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**qbit-adp-laundry** — Dashboard admin (ADP) berbasis Next.js 16 (App Router, React 19) untuk sistem POS laundry Qyubit. Konsumsi **qbit-laundry-api** (Express backend) lewat Next.js rewrites proxy, plus koneksi MQTT langsung dari browser untuk live status mesin IoT. Dev port `4000`.

State: Redux Toolkit + `redux-persist` (auth, localStorage). Form: Formik + Yup. Styling: Tailwind (fork template TailAdmin). Export: xlsx + file-saver. Peta: Mapbox/Maplibre (outlet). Grafik: ApexCharts.

Komunikasi dengan user biasanya **Bahasa Indonesia** — komentar kode dan pesan error campuran ID/EN.

## Commands

```bash
npm install
npm run dev     # next dev -p 4000
npm run build    # next build
npm start        # next start -p 4000 (perlu build dulu)
npm run lint     # next lint
```

Docker: beberapa compose file per environment (`docker-compose.yaml`, `docker-compose-alpha.yaml`, `-aqs.yaml`, `-beta.yaml`, `-bossq.yaml`). `.env` wajib diisi dari `.env.example`, penting: `NEXT_PUBLIC_API_DOMAIN` (base URL backend), `NEXT_PUBLIC_MQTT_BROKER_URL`, `NAMESPACE`, `ADP_PORT`.

Tidak ada test runner terpasang.

## Architecture

### Routing — Next.js App Router

`src/app/<fitur>/page.tsx` 1:1 memetakan ke modul backend (`order`, `machine`, `product`, `outlet`, `customer`, `voucher`, `incident`, `iron`, `terms-and-conditions`, `purchase-request`, `payment-method`, `employee`, `release-versions`, `report`, `empty-wash`, `stock-adjustment`, `log-machine`, `group-by-cv`, `audit`, `nota`, plus `v2/product` dan `report/omzet-*` untuk endpoint v2). Semua halaman adalah client component (`"use client"`).

`src/app/api-include/machine/route.ts` — satu-satunya **Next.js API route** (server-side) di proyek ini: proxy GET ke device Tasmota (`http://{ip}/cm?cmnd=...`) langsung dari server Next.js, dipakai saat pairing mesin baru.

### Integrasi ke backend — proxy via `next.config.mjs` rewrites

Frontend **tidak pernah fetch langsung ke domain backend**; semua request pakai path relatif `/api/...`, `/file/...`, `/download/...`, yang di-rewrite Next.js ke `${NEXT_PUBLIC_API_DOMAIN}/...` (lihat `next.config.mjs`). Path `/api/...` di sini harus match persis `@Controller`/`@Get`/`@Post` di backend `qbit-laundry-api` (prefix global `/api` juga di-mount di sana) — kalau menambah panggilan API baru, cek dulu controller & path-nya ada di backend.

### Dua HTTP client paralel (tidak disatukan — pahami beda sebelum pakai)

- **`src/libs/reqApi.ts`** — class statis berbasis `fetch`: `GET/POST/PUT/DELETE` + varian `*WithToken` (header `Authorization: Bearer <token>`, token diambil manual dari Redux saat pemanggilan) + `PostFormDataWithToken` (pakai `XMLHttpRequest`, support progress callback untuk upload gambar produk).
- **`src/libs/FetchData.ts`** — fungsi standalone `GET`/`GetWithToken`/`PostWithToken`, butuh `router: AppRouterInstance` dari `useRouter()`. Beda penting: **toast error otomatis** (500 → toast error, 401 → toast + `router.push("/auth/signin")`, 403 → toast forbidden, 404/400 → toast dari `err`).
- Keduanya expect response shape sama: `iResponse<T> = {statusCode, total, msg, data, err}` — `err` bisa `string` atau `string[]` (422 validasi per-field dari `class-validator` backend; dipecah dengan `i.split(" ")[0]` untuk `formik.setFieldError`).
- Saat menambah halaman baru, **cek pola yang sudah dipakai halaman sejenis** di folder yang sama sebelum memilih client; jangan campur keduanya dalam satu file tanpa alasan.

### Auth & role

- Login: `POST /api/auth/login` (lihat `src/app/auth/signin/page.tsx`). Token + data user disimpan di Redux (`src/stores/authReducer.ts`, slice `auth`) via `redux-persist` (localStorage, key `root`, whitelist `["auth"]`).
- `ERoles` enum (`authReducer.ts`) **duplikat manual** dari backend `src/middlewares/auth.middleware.ts` di `qbit-laundry-api` — kalau backend menambah/mengubah role, file ini harus disinkronkan manual, tidak ada shared package.
- `AuthProvider` (`src/contexts/authProvider.tsx`) redirect ke `/auth/signin` kalau tidak ada `access_token`, kecuali path publik (`/auth`, `/nota`, `/receipt`).
- Role `employee` ditolak login di FE (hardcoded check saat `onSubmit` login); role `technician` diarahkan ke `/machine` setelah login, role lain ke `/`.
- Setiap request `*WithToken` kirim `Authorization: Bearer`; backend `AuthMiddleware` verify JWT dengan `SIGNATURE` yang sama — **tidak ada logic decode/verify token di FE sendiri**, hanya simpan & kirim.

### Realtime: MQTT langsung dari browser + Socket.IO

- `src/contexts/MqttContext.tsx` (`"use client"`) — connect langsung dari browser ke `NEXT_PUBLIC_MQTT_BROKER_URL` (broker VerneMQ yang sama dipakai backend), subscribe `tele/+/LWT` dan `stat/+/POWER` untuk live status online/power mesin. **Bukan** lewat backend — klien MQTT independen ke broker yang sama dengan `qbit-laundry-api`.
  - ⚠️ Kredensial broker (`username: "admin"`, `password: "@Quantum2022"`) **hardcode di source, ter-bundle ke client-side JS** (exposed ke browser). Kalau mengubah kredensial broker, update di sini (dan cross-check dengan `api-include/machine/route.ts` yang pakai password sama untuk proxy Tasmota).
- `src/app/machine/page.tsx` juga connect `socket.io-client` ke `NEXT_PUBLIC_API_DOMAIN` (backend Socket.IO) untuk `ping`/presence — jalur terpisah dari MQTT, bukan untuk command device.
- Dua jalur kontrol mesin: (1) command normal turn-on/off lewat backend `/api/machine/...` → backend publish MQTT ke device; (2) pairing mesin baru lewat `api-include/machine/route.ts` → langsung HTTP ke Tasmota device. Jangan campur keduanya untuk operasi yang sama — bisa membuat state DB (log machine) tidak sinkron dengan state device riil.

### File download/upload

- Download xlsx: request `/api/.../download` → backend generate file → FE lanjut `GET /download/:file` (lewat rewrite) → backend auto-delete file setelah serve.
- Upload gambar (produk, dll): `reqApi.PostFormDataWithToken` (XHR + progress bar) → backend `multer` → CDN DigitalOcean Spaces.

### Komponen & struktur UI

- `src/components/` — library komponen reusable (Tables, Inputs, Modals, Charts/ApexCharts, Sidebar, Header, FormElements, Outlets-specific seperti `SearchDropdownOutlet`/`ModalOutlet`). Cek dulu komponen yang sudah ada sebelum bikin baru (pola form/table/modal sudah cukup mapan).
- `src/contexts/selectOutletContex.tsx` — context besar (`FilterPageProvider`) untuk filter/scope outlet aktif di hampir semua halaman (area, CV/grouping, tab aktif) — banyak halaman bergantung pada context ini untuk query data per-outlet.
- `src/contexts/merchantDataContext.tsx` (`ReportOutletLayout`) — context khusus halaman report.

## Conventions & gotchas

- Semua `page.tsx` adalah client component — tidak ada server component data-fetching (`fetch` di server), semua request terjadi di browser via `reqApi`/`FetchData`.
- `tsconfig.json`: `strict: true`, target `ES2017`, path alias `@/*` → `src/*`.
- `ERoles` enum terduplikasi (lihat Auth & role di atas) — **jaga sinkron** dengan backend.
- `.env` beda-beda per environment (`.env.alpha`, `.env.beta`, `.env.aqs`, `.env.bossq`) — semua gitignored, dipakai via masing-masing `docker-compose-*.yaml`.
- `NEXT_PUBLIC_*` env ter-bundle ke client — **jangan** taruh secret asli di sana (lihat catatan risiko kredensial MQTT di atas, sudah terlanjur begitu — hindari menambah pola serupa untuk secret baru).
- `.next/`, `node_modules`, `*.tsbuildinfo` di-gitignore.
- Git: banyak branch kerja (`chore/`, `fix/`, `feat/`) terkait pagination machine-log dan batch order. Branch `test` terpisah dari `master` (staging). Remote `git@github.com:Apuy717/qbit-adp-laundry.git`. Cek branch aktif (`git branch`) sebelum mulai kerja.

## Log aktivitas (`log/`) — wajib untuk tiap perubahan kode

**Aturan**: setiap prompt yang **menghasilkan perubahan kode/implementasi** (file dibuat/diubah/dihapus — termasuk config, script, bukan cuma `src/`) **WAJIB** ditutup dengan satu entri baru di `log/LOG.md` sebelum respons ke user dianggap selesai.

**Pengecualian (boleh skip log)**: prompt trivial yang **tidak mengubah file apa pun** — tanya jawab, diskusi, klarifikasi, penjelasan konsep, scan/analisis read-only murni. Begitu prompt menghasilkan file yang berubah (sekecil apa pun), wajib dicatat — tidak ada pengecualian "perubahan kecil".

- `log/LOG.md` — entri **terbaru di atas**, satu entri per prompt yang menghasilkan perubahan (bukan per hari; jangan digabung kalau beda prompt dan beda topik).
- Format entri: `log/_TEMPLATE.md`. Isi minimal: apa yang diminta, apa yang dikerjakan, file+baris yang berubah, halaman/route yang terdampak, endpoint backend yang dipanggil (kalau relevan), verifikasi yang dijalankan, commit, risiko.
- Hal yang belum kelar masuk checklist **Masih Terbuka** di bawah `LOG.md`; centang kalau sudah beres.
- Entri untuk prompt lanjutan yang masih mengubah file dalam rangkaian kerjaan yang sama boleh **update entri terakhir** alih-alih bikin baru (hindari duplikat); topik/kerjaan baru = entri baru.
- `log/` di-track git — ikut di-commit & push.

### Git & commit

- Jangan `git add`/`commit`/`push` kecuali user bilang eksplisit "commit"/"push".
- Perubahan yang menyentuh kontrak dengan backend (shape request/response, field baru) wajib dicatat di log beserta endpoint backend terkait, dan dicek apakah backend `qbit-laundry-api` sudah mendukungnya.
