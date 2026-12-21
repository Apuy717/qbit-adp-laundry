# Log Aktivitas — qbit-adp-laundry

Catatan apa aja yang dikerjain di repo ini (**terbaru di atas**).

Format entri: lihat `log/_TEMPLATE.md`. WAJIB nambah entri tiap selesai kerjaan (scan, perubahan halaman/komponen/libs, fix bug, review, commit, keputusan penting).

---

## 2026-12-21 — Setup CLAUDE.md & log/

- Branch: `test` (cek `git branch` saat kerja — banyak branch paralel) · Trigger: user minta `CLAUDE.md` dibuat untuk `qbit-adp-laundry`, mengacu format referensi `autowash-api`, termasuk cross-check integrasi ke backend `qbit-laundry-api`.
- Dikerjakan: scan struktur repo (App Router, dua HTTP client `reqApi.ts`/`FetchData.ts`, auth Redux+redux-persist, MQTT langsung dari browser, proxy rewrites ke backend, proxy Tasmota di `api-include/machine`), cross-check endpoint FE vs controller backend, lalu tulis `CLAUDE.md` berisi: mekanisme proxy rewrites, perbedaan dua HTTP client, auth/role (termasuk duplikasi `ERoles`), realtime MQTT+Socket.IO, risiko kredensial MQTT hardcoded di client bundle, serta konvensi git.
- Halaman/route terdampak: tidak ada (dokumentasi saja).
- Endpoint backend terkait: tidak ada perubahan, hanya didokumentasikan.
- File tersentuh: `CLAUDE.md` (baru), `log/LOG.md` (baru), `log/_TEMPLATE.md` (baru).
- Verifikasi: tidak ada (dokumen, read-only scan).
- Commit: **belum commit**.
- Catatan/risiko: tidak ada test runner terpasang — perubahan kode butuh verifikasi manual (`npm run dev` + cek browser) sampai ada test suite.

---

## Masih Terbuka

- [ ] Belum ada test suite — tambahkan minimal smoke test untuk halaman kritikal (login, order, machine) kalau mulai sering ada regresi.
- [ ] `ERoles` enum terduplikasi di `src/stores/authReducer.ts` (ADP) dan backend `src/middlewares/auth.middleware.ts` — pertimbangkan sumber kebenaran tunggal.
- [ ] Kredensial MQTT broker (`admin`/`@Quantum2022`) hardcoded di `src/contexts/MqttContext.tsx` (client-side, ter-bundle ke browser) — pertimbangkan pindah ke mekanisme token/credential yang tidak exposed ke publik.
- [ ] Dua HTTP client (`reqApi.ts` vs `FetchData.ts`) belum disatukan — pertimbangkan migrasi bertahap ke satu client dengan error-handling konsisten.
