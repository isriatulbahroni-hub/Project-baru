# Fitur Info Pembayaran Manual

Pintu masuk publik: `index.ts` (`CaraBayar` untuk penghuni, `FormInfoBayar` untuk pemilik).

Pembayaran di aplikasi ini manual: **tunai**, **transfer bank**, dan **QRIS** (gambar QRIS statis milik pemilik).
Pemilik mencatat pembayaran yang diterima di halaman Tagihan; fitur ini menyimpan dan menampilkan *ke mana* penghuni membayar.

| Berkas | Isi |
|---|---|
| `FormInfoBayar.tsx` | Editor pemilik: bank, nomor rekening, atas nama, gambar QRIS, nomor WhatsApp konfirmasi, catatan |
| `CaraBayar.tsx` | Tampilan penghuni: tunai, rekening (dengan tombol salin), QRIS, tombol kirim bukti via WhatsApp |
| `api.ts` | Panggilan Supabase (tabel `payment_info`, bucket `info-bayar`) |

## Migrasi (wajib dijalankan)
`supabase/migrations/20261129100000_info_pembayaran.sql` membuat tabel `payment_info`, RLS, dan bucket privat `info-bayar`.
Tanpa migrasi ini, penghuni tidak melihat apa pun di bagian Cara bayar, dan pemilik melihat pesan error di editor.

## Hak akses
- Pemilik: baca/tulis info dan berkas QRIS kosnya sendiri.
- Penghuni aktif: hanya membaca info dan gambar QRIS kos tempat ia tinggal.
- Gambar QRIS dibuka lewat signed URL (1 jam), bucket tidak publik.

## Catatan
- Format gambar QRIS: JPG, PNG, WebP (maks. 5 MB).
- Pembayaran otomatis lewat payment gateway belum ada; lihat `src/features/tagihan/payment-gateway.ts` untuk antarmukanya.
