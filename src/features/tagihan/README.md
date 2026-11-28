# Fitur Tagihan dan Pembayaran (Claude 4)

Pintu masuk publik: `index.ts` (`TagihanPage`, `hitungLaporan`, interface `PaymentGateway`).

| Berkas | Isi |
|---|---|
| `TagihanPage.tsx` | Halaman: tab Daftar / Laporan (Laporan hanya untuk pemilik) |
| `DaftarTagihan.tsx` | Filter semua/belum/telat/lunas, periode, tombol buat tagihan bulan ini |
| `FormPembayaran.tsx` | Lembar catat pembayaran manual + riwayat + lihat bukti |
| `PanelLaporan.tsx`, `laporan.ts` | Laporan bulanan (`hitungLaporan` fungsi murni) |
| `api.ts` | Semua panggilan Supabase |
| `payment-gateway.ts`, `gateway-registry.ts` | Interface gateway; belum ada implementasi |
| `sql/` | Usulan migrasi untuk Claude 2 (bukan migrasi aktif) |

## Aturan hitung
- **Telat**: status `belum_bayar`/`sebagian` dan `jatuh_tempo` < hari ini (WIB), dari view `v_tagihan`.
- **Disiplin bayar**: tagihan periode itu yang lunas pada/sebelum jatuh tempo, dibagi tagihan yang sudah lunas atau sudah telat. Yang belum jatuh tempo dan belum lunas belum dinilai.
- **Tunggakan**: total sisa semua tagihan telat per hari ini, plus rincian untuk periode yang dipilih.
- Status tagihan berubah otomatis lewat trigger `payments_sinkron_status`.
