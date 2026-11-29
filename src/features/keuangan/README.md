# keuangan (Claude 4)

Keuangan pemilik kos: rincian tagihan, pengeluaran, hutang vendor, laba rugi, arus kas, buku kas, ekspor CSV.

## Isi
- `hitung.ts` — hitungan murni tanpa impor (rincian, meter, prorata, jatuh tempo 28/29/30/31, status, kredit, laba rugi, arus kas, buku kas, CSV). Diuji di `tests/keuangan/` (`npm test`).
- `api.ts` — akses Supabase (vendors, expenses, expense_payments, other_income, refunds, v_pengeluaran). Nota disimpan di bucket privat `bukti-bayar` jalur `{kampung}/pengeluaran/`.
- `KeuanganPanel` — dipasang sebagai tab **Keuangan** di `TagihanPage` (khusus pemilik).

## Database (supabase/migrations)
- `20261130090000_rincian_tagihan.sql`: `invoice_items`, `lease_charges`, `generate_tagihan_bulanan` berbasis rincian, pengaman status lunas.
- `20261130090100_pengeluaran_kas.sql`: `vendors`, `expenses`, `expense_payments`, `other_income`, `refunds`, view `v_pengeluaran` dan `v_tagihan_keuangan` (kolom `refund`, `kredit`).

## Aturan hitung
- Nominal rupiah bulat; pembulatan `Math.round` hanya saat ada pecahan (prorata, pemakaian desimal x tarif).
- Status tagihan hanya dari total `payments`; `invoices.status = 'lunas'` ditolak database bila pembayaran belum cukup.
- Refund hanya sebesar kelebihan bayar (atau seluruh pembayaran bila tagihan dibatalkan).
- Laba rugi: pendapatan berbasis kas (pembayaran + pemasukan lain - refund), beban berdasarkan tanggal nota. Arus kas: hutang vendor baru keluar saat dibayar.

## Belum / menunggu
- Integrasi `meter_readings` (Claude 6): antarmuka `hitungBiayaMeter` sudah siap; item dibuat dengan `sumber_ref` = id pembacaan.
- `punya_akses` dan `pasang_audit` (Claude 1): RLS sementara `is_kampung_owner`; audit dipasang otomatis oleh blok `do $$` di migrasi bila fungsinya sudah ada.
- Ekspor PDF dan Excel (CSV sudah ada), UI rincian per tagihan, form refund dan pemasukan lain (fungsi API sudah ada).
