# Template entri log

Copy blok di bawah ke **paling atas** daftar entri di `log/LOG.md` (di bawah baris `---` pertama).
Satu entri = satu prompt yang **menghasilkan perubahan file** (kode/config). Prompt trivial tanpa perubahan file (tanya jawab, diskusi, scan read-only) tidak wajib dicatat. Hemat kata, padat fakta: file + baris, halaman/route, endpoint backend terkait, commit, hasil verifikasi.

```markdown
## YYYY-MM-DD — <judul singkat kerjaan>

- Branch: `<branch>` · Trigger: <permintaan user singkat>
- Dikerjakan: <apa yang berubah / ditemukan>
- Halaman/route terdampak: `src/app/xxx/page.tsx` (baru/diubah/dihapus)
- Endpoint backend terkait: `METHOD /api/...` (kalau ada perubahan kontrak, cek backend `qbit-laundry-api`)
- File tersentuh: `src/app/xxx/page.tsx:12-40`, `src/libs/xxx.ts`
- Verifikasi: <`npm run build` / `npm run dev` + cek manual di browser / `npm run lint`>
- Commit: `<hash>` atau **belum commit**
- Catatan/risiko: <hal yang bisa gigit nanti; kosongkan kalau nggak ada>
```

Kalau ada keputusan atau perubahan kontrak (response shape, auth, role, endpoint baru yang butuh dukungan backend) yang belum kelar, tambahkan juga ke bagian **Masih Terbuka** di bawah `LOG.md` sebagai checklist, dan centang kalau sudah beres.
