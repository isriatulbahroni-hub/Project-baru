# Fitur Dasbor Pemilik

Pintu masuk publik: `index.ts` (`Dasbor`, fungsi murni `persen`, `ringkasKamar`, `susunTren`).

Dasbor tampil di Beranda hanya untuk pemilik kos. Untuk penghuni, komponen tidak menampilkan apa pun.

| Berkas | Isi |
|---|---|
| `Dasbor.tsx` | Tampilan: kartu ringkasan, grafik pemasukan 6 bulan, daftar perlu perhatian |
| `api.ts` | Semua panggilan Supabase (satu fungsi `ambilDasbor`) |
| `hitung.ts` | Fungsi murni: okupansi, tren pemasukan, format nominal singkat |
| `tanggal.ts` | Helper tanggal WIB |
| `hooks.ts`, `useMuatData.ts` | Hook pemuat data |

## Aturan hitung
- **Okupansi**: kamar terisi dibagi (terisi + kosong). Kamar perawatan tidak dihitung.
- **Terkumpul bulan ini**: jumlah `dibayar` dari tagihan periode bulan berjalan (WIB).
- **Tunggakan**: jumlah `sisa` semua tagihan dengan `telat = true`, sama dengan laporan di fitur tagihan.
- **Pemasukan per bulan**: jumlah `payments.jumlah` per bulan WIB berdasarkan `dibayar_pada`.
- **Kontrak segera berakhir**: kontrak aktif yang `tanggal_selesai`-nya dalam 30 hari ke depan.
- Permintaan dipaginasi per 1000 baris supaya angka tidak terpotong batas PostgREST.
