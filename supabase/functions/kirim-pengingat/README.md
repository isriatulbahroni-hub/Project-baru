# Edge Function `kirim-pengingat`

Mengirim pengingat tagihan **otomatis** (push dan email, gratis) setiap pagi.

Untuk tiap kos yang mengaktifkan "Pengingat otomatis" (halaman Notifikasi, tab Pengingat), fungsi mencari tagihan
belum lunas yang jatuh tempo pada hari-hari yang dipilih pemilik (mis. 3 hari sebelum, hari H, 3 hari sesudah),
lalu mengirim ke penghuni yang punya akun. Tiap pengiriman dicatat di `reminder_logs` (kanal `push` / `email`)
dan tidak diulang pada hari yang sama.

## Pasang (sekali)

1. **Migrasi**: jalankan `supabase/migrations/20261129200000_pengingat_otomatis.sql` (dan `20261129100000_info_pembayaran.sql` bila belum).
2. **Kunci VAPID** (untuk push): `npx web-push generate-vapid-keys`. Hasilnya dua kunci: publik dan privat.
3. **Vercel**: isi environment variable `VITE_VAPID_PUBLIC_KEY` dengan kunci *publik*, lalu redeploy.
4. **Secret Supabase** (Edge Functions, Secrets, atau `supabase secrets set ...`):
   - `CRON_SECRET`: kata sandi acak panjang (dipakai penjadwal untuk memanggil fungsi)
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`: pasangan kunci tadi
   - `VAPID_SUBJECT`: `mailto:emailmu@contoh.com`
   - Opsional email: `RESEND_API_KEY`, `EMAIL_DARI` (mis. `Kos Melati <pengingat@domainmu.com>`; domain harus diverifikasi di Resend). Tanpa dua secret ini, email dilewati.
5. **Deploy fungsi**: `supabase functions deploy kirim-pengingat --no-verify-jwt`
   (atau lewat dashboard: Edge Functions, Deploy a new function, tempel isi `index.ts`, matikan Verify JWT).
6. **Jadwal**: edit lalu jalankan `supabase/jadwal_pengingat.sql` di SQL Editor (jam 08.00 WIB).

## Uji tanpa mengirim

```
curl -X POST "https://PROJECT_REF.supabase.co/functions/v1/kirim-pengingat?uji=1" -H "x-cron-secret: CRON_SECRET_KAMU"
```

Jawaban berisi jumlah kos, tagihan yang cocok, dan jumlah push/email yang *akan* dikirim.

## Catatan
- Penghuni hanya menerima push bila sudah menekan "Aktifkan notifikasi" di Beranda pada HP-nya. Di iPhone, aplikasi harus dipasang ke Layar Utama dulu (iOS 16.4 ke atas).
- Email dikirim ke alamat akun login penghuni.
- Batas: 1000 tagihan cocok per kos per hari.
- WhatsApp otomatis (Cloud API) belum ada; antarmuka kanal pengirim sudah disiapkan di `src/features/notifikasi/tipe.ts`.
