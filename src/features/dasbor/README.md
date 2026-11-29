# Fitur Dasbor Pengelola

Pintu masuk publik: `index.ts` (`Dasbor`, `persen`, `prediksiBulanDepan`, `IZIN_PERAN`).
Dasbor tampil di Beranda hanya untuk pengelola. Untuk penghuni, komponen tidak menampilkan apa pun.

| Berkas | Isi |
|---|---|
| `Dasbor.tsx` | Kartu ringkasan, grafik pemasukan, perbaikan, aktivitas |
| `PerluPerhatian.tsx` | Blok "Hari ini perlu perhatian": tiap baris punya tombol tindakan |
| `TindakanCepat.tsx` | Catat pembayaran, tambah penghuni, buat pengumuman, ingatkan via WA |
| `PemilihProperti.tsx` | Satu kos atau gabungan (sementara; ganti dengan komponen Claude 2) |
| `api.ts` | `ambilProperti` dan `ambilRingkasan` (memanggil RPC `ringkasan_dasbor`) |
| `akses.ts` | Peran dan izin: `pengelola` penuh, `staf` tanpa angka keuangan, `auditor` tanpa tombol tindakan |
| `hitung.ts` | Fungsi murni: persen, format singkat, prediksi bulan depan |

Semua angka dihitung di server oleh `public.ringkasan_dasbor(p_kampung_ids uuid[])`
(`supabase/migrations/20261129150000_ringkasan_dasbor.sql`): SECURITY INVOKER, jadi RLS tetap berlaku
dan tanpa service role. Pemanggil yang bukan pengelola mendapat `null`.

## Aturan hitung
- **Okupansi**: terisi (termasuk checkout terjadwal) dibagi (terisi + kosong + dipesan). Kamar perawatan/renovasi tidak dihitung.
- **Diterima bulan ini**: jumlah `dibayar` tagihan periode bulan berjalan (WIB); **belum diterima** = ditagih dikurangi diterima.
- **Tunggakan**: jumlah `sisa` semua tagihan `telat = true`, sama dengan fitur tagihan.
- **Kontrak segera habis**: kontrak aktif berakhir dalam 30 hari; chip hitungan 7/14/30 hari.
- **Kamar kosong lama**: kamar berstatus kosong sejak kontrak terakhirnya berakhir (atau sejak dibuat) minimal 30 hari.
- **Prediksi bulan depan**: rata-rata bergerak dari maksimal 3 bulan LENGKAP terakhir (bulan berjalan tidak dipakai, bulan kosong sebelum pembayaran pertama dibuang). Kurang dari 2 bulan data: tidak ada prediksi. Hanya perkiraan.
- **Laba bersih** dan **tiket terlambat**: `null` (kartu menampilkan "belum tersedia") sampai datanya ada dari Claude 4 dan Claude 6.

## Menunggu fitur lain
- `punya_akses` / `pasang_audit` (Claude 1): `akses.ts` sudah memanggil `punya_akses` bila fungsinya ada; SQL masih memakai `is_kampung_owner`, jadi staf/auditor baru bisa melihat data setelah SQL diganti.
