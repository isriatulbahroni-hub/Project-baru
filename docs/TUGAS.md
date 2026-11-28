# Pembagian Tugas 8 Claude: Kampung Master

Arah produk: aplikasi pengelola kos yang super lengkap dan profesional. **Tidak ada game, XP, level, badge, atau Dunia 3D.**

Cara pakai: tempel **Aturan Umum** ke setiap Claude, lalu tempel blok tugas Claude tersebut.

Urutan merge: Claude 1 PR 1, lalu PR 2. Claude 2 sampai 7 jalan paralel. Claude 8 merapikan kode terakhir.

Marketplace dan booking publik ditunda sampai keuangan, kontrak, dan pembayaran stabil.

---

## Aturan Umum (untuk semua Claude)

```
Repo: https://github.com/isriatulbahroni-hub/Project-baru (Kampung Master, aplikasi pengelola kos).
Stack: React + Vite + TypeScript, Supabase (proyek "kampung-master", ref bzawwvwrpkswcmgoivii), Vercel. UI bahasa Indonesia, mobile-first.
Arah produk: aplikasi kos super lengkap dan profesional. TIDAK ada game, XP, level, badge, atau Dunia 3D.

Sebelum mulai: baca docs/ARCHITECTURE.md, docs/TUGAS.md, dan git log main (kepemilikan folder di ARCHITECTURE.md sedang diperbarui Claude 1).

Aturan:
1. Satu branch per tugas: claude-N/nama-tugas. Commit kecil (feat(...)/fix(...)). PR ke main. Deskripsi PR: apa yang jadi, apa yang belum, cara menjalankan. lint + build harus hijau.
2. Hanya ubah folder milikmu. Butuh perubahan di folder lain: tulis di PR atau minta pemiliknya.
3. Migrasi: hanya TAMBAH file baru YYYYMMDDHHmmss_deskripsi.sql, jangan ubah migrasi lama. Semua tabel baru: id uuid, kampung_id, created_at, RLS aktif, nominal rupiah bilangan bulat.
4. Sebelum menerapkan migrasi ke Supabase, cek list_migrations agar tidak bentrok. Uji (termasuk uji RLS dengan peran berbeda), tulis hasil uji di PR. Jangan jalankan seed.
5. Hak akses lewat fungsi public.punya_akses(p_kampung uuid, p_peran text[] default null) buatan Claude 1. Sebelum merge, pakai is_kampung_owner lalu ganti.
6. Tabel penting (tagihan, pembayaran, harga, kontrak, deposit) wajib dipasangi audit lewat public.pasang_audit(tabel) buatan Claude 1.
7. Jangan commit secret/.env. Kunci rahasia hanya di Edge Function / supabase secrets. Jangan console.log data penghuni.
8. Pakai formatRupiah/formatTanggal dari src/lib/format.ts, pesanError dari src/lib/errors.ts. Tampilkan error ramah, selalu cek { error }.
9. Perubahan package.json: hanya tambah dependensi yang kamu perlu, PR kecil, rebase sebelum merge.
```

---

## Claude 1: Fondasi dan keamanan (merge pertama)

```
Branch: claude-1/hapus-game-dunia, lalu claude-1/peran-audit, lalu claude-1/tim-beranda-peran.
Milik: src/app, src/lib (kecuali types), src/features/auth, src/features/tim (baru), config root, CI, docs, serta migrasi inti peran dan audit.

PR 1 (kecil, merge paling dulu): hapus src/features/dunia dan src/features/game, rute /dunia dan /game, dependensi three/@react-three/fiber/@react-three/drei, kos/Lencana.tsx, bagian portal yang memakai XP/karakter/level, dan item menu "Game". Cari semua referensi (grep xp, level, badge, dunia). Untuk database: buat migrasi baru yang membuang tabel xp_events beserta indeks uniknya dan memperbarui semua fungsi/RPC yang menulis XP (misalnya setujui_bukti) lewat create or replace tanpa mengubah perilaku lainnya. Untuk PR ini kamu boleh menyentuh folder lain, hanya untuk membuang referensi game/dunia. Pastikan build hijau.

PR 2: tabel kampung_members (kampung_id, profile_id, peran: pemilik|admin|pengelola|staf|teknisi|auditor, aktif). Fungsi public.punya_akses(p_kampung uuid, p_peran text[] default null). Pindahkan RLS tabel lama ke fungsi ini; pemilik tetap berhak penuh, penghuni tetap hanya data miliknya, auditor hanya baca. Tabel audit_logs (siapa, kapan, tabel, aksi, data sebelum/sesudah) hanya bisa ditulis trigger server, tidak bisa diubah/dihapus pengguna biasa. Fungsi public.pasang_audit(tabel regclass). Pasang audit ke tabel lama: rooms (harga), leases, invoices, payments, tenants.
Audit ulang seluruh RLS dan fungsi security definer di migrasi lama (termasuk payment_proofs dan policy Storage), tulis temuannya di docs/AUDIT-KEAMANAN.md.

PR 3: halaman Tim & Hak Akses (undang anggota, ubah peran, nonaktifkan) dan Log Audit (filter tabel/tanggal/pelaku). Menu bawah: Beranda, Kos, Keuangan, Notifikasi, Lainnya; "Lainnya" memuat modul lain. Menu dan tombol menyesuaikan peran. Perbarui tabel kepemilikan di docs/ARCHITECTURE.md untuk 8 Claude sesuai pembagian ini.

Beranda mengikuti peran:
- pemilik/admin/pengelola/staf -> Dasbor, teknisi -> daftar tiket miliknya, auditor -> Dasbor mode baca, penghuni -> Portal.
- Satu akun bisa punya dua peran (misalnya pemilik kos yang juga menyewa di kos lain): sediakan pengalih mode "Pengelola / Penghuni" yang tersimpan.
- Menu bawah dan rute dibatasi sesuai peran; halaman pengelola tidak boleh bisa dibuka lewat URL oleh penghuni (guard di rute, RLS tetap pertahanan utama).
- Pasang menu bawah penghuni sesuai spek dari Claude 8.
```

---

## Claude 2: Properti dan kamar

```
Branch: claude-2/properti-kamar.
Milik: src/features/properti (baru), dan di src/features/kos hanya BuatKos, DaftarKamar, DenahKamar, DetailKamar, FormKamar, KosPage.

Tugas:
- Multi-properti: komponen PemilihKampung (ganti kos/cabang aktif, tersimpan), ekspor lewat index.ts agar Claude 1 memasangnya di layout. Pemilik 1 kos tidak boleh merasa ribet (pemilih tersembunyi bila hanya 1).
- Status kamar lengkap: tersedia, terisi, dipesan, menunggu check-in, checkout terjadwal, dibersihkan, perbaikan, renovasi, ditutup, inspeksi. Aturan transisi di server.
- Data kamar: jenis, luas, kapasitas, fasilitas, harga normal, harga promo, harga per periode, deposit, catatan. Foto kamar di Supabase Storage (kompres di peramban, batas ukuran, hanya gambar).
- Riwayat kamar (penghuni, kontrak, pembayaran, perbaikan) sebagai tab di DetailKamar. Harga sewa diaudit.
- Denah interaktif per lantai/blok; tekan kamar membuka detail. Jadwal pembersihan kamar.
Mobile-first, nyaman dipakai satu tangan.
```

---

## Claude 3: Penghuni dan kontrak

```
Branch: claude-3/penghuni-kontrak.
Milik: di src/features/kos hanya DaftarPenghuni, DetailPenghuni, FormPenghuni, FormCheckIn, FormCheckOut, FormKontrak, BidangKontrak; folder baru src/features/kontrak.

Tugas:
- Profil penghuni lengkap: identitas, kontak darurat, foto, status verifikasi, catatan pengelola, riwayat kamar/kontrak/tunggakan/laporan kerusakan. Dokumen identitas di Storage privat (hanya pemilik/pengelola, akses bertanda tangan).
- Check-in/out digital dengan checklist kondisi kamar dan foto sebelum/sesudah.
- Tabel deposits (diterima, potongan beralasan, dikembalikan) dan hitung deposit kembali saat check-out; persetujuan tercatat dan diaudit.
- Perpanjang kontrak dengan persetujuan, pindah kamar tanpa kehilangan riwayat, kontrak habis dalam 30/14/7 hari tersedia sebagai data untuk dasbor.
- Dokumen kontrak sewa PDF dari templat yang bisa diatur pemilik.
Tanpa "rating kedisiplinan" yang menghakimi penghuni.
```

---

## Claude 4: Keuangan

```
Branch: claude-4/keuangan.
Milik: src/features/keuangan (baru), dan di src/features/tagihan: DaftarTagihan, TagihanPage, TagihanPenghuni, PanelLaporan, laporan.ts, status.ts, types.ts, api.ts. (FormPembayaran, payment-gateway, gateway-registry milik Claude 5.)

Tugas:
- Rincian tagihan (invoice_items): sewa, listrik, air, Wi-Fi, parkir, laundry, biaya tambahan. Generate tagihan bulanan memakai rincian ini.
- Tagihan listrik/air dari pembacaan meter: Claude 6 membuat tabel meter_readings; integrasikan setelah Claude 6 merge, sebelumnya siapkan antarmukanya.
- Pengeluaran (expenses) dengan kategori, vendor, bukti nota, hutang vendor, pemasukan lain.
- Buku kas, laporan laba rugi, arus kas, laporan bulanan/tahunan per properti dan gabungan. Ekspor PDF, Excel, CSV.
- Pembayaran parsial, lebih bayar (kredit), pengembalian uang. Semua perubahan tagihan/pembayaran diaudit; status lunas hanya dari pembayaran tercatat/terverifikasi.
Uji hitungan dengan data nyata dan kasus tepi (pembulatan, bulan 28/30/31 hari).
```

---

## Claude 5: Pembayaran

```
Branch: claude-5/pembayaran.
Milik: src/features/bukti, src/features/infobayar, di tagihan hanya FormPembayaran.tsx, payment-gateway.ts, gateway-registry.ts; supabase/functions/pembayaran-* (baru).

Tugas:
- Integrasi payment gateway Indonesia (Midtrans atau Xendit; pilih satu, tulis alasannya di PR): buat transaksi dari tagihan lewat Edge Function, QRIS dan virtual account.
- Webhook dengan verifikasi tanda tangan, idempotent (callback ganda tidak mencatat dua kali), mencatat payments dan mengubah status tagihan di server. Kunci hanya di supabase secrets; sediakan mode sandbox.
- Rekonsiliasi: halaman daftar transaksi gateway vs pembayaran tercatat, tandai yang tidak cocok.
- Kwitansi digital PDF otomatis setelah lunas, bisa dibagikan.
- Pertahankan alur bukti transfer manual yang sudah ada (setujui/tolak), uji ulang setelah Claude 1 menghapus XP dari RPC-nya.
Lunas tidak pernah ditentukan dari screenshot penghuni.
```

---

## Claude 6: Perawatan dan aset

```
Branch: claude-6/perawatan-aset.
Milik: src/features/perawatan, src/features/inventaris, src/features/meter (semua baru).

Tugas:
- Tiket perawatan dari laporan penghuni: nomor tiket, kamar, foto/video, kategori, urgensi, PIC, vendor, estimasi dan biaya aktual, jadwal, bukti selesai, status (dilaporkan > disetujui > dijadwalkan > dikerjakan > menunggu material > selesai > diverifikasi). SLA per urgensi dan penanda tiket terlambat.
- Daftar teknisi dan vendor; teknisi hanya melihat tiket miliknya (RLS peran teknisi).
- Analisis kerusakan berulang dan biaya perawatan per kamar. Jadwal pemeliharaan preventif.
- Inventaris per kamar/properti (kondisi, tanggal beli, riwayat).
- Meter listrik dan air: tabel meter_readings, input cepat per kamar dengan foto meter, grafik konsumsi, hitung pemakaian dan biaya per tarif. Beri tahu Claude 4 skema tabelnya di deskripsi PR.
Setelah merge, minta Claude 7 menghapus PerbaikanTab dari notifikasi.
```

---

## Claude 7: Dasbor pemilik, notifikasi, analitik

```
Branch: claude-7/dasbor-notifikasi.
Milik: src/features/dasbor, src/features/notifikasi, supabase/functions/kirim-pengingat, src/features/analitik (baru).

Tahap 1:
- Dasbor pemilik/pengelola: ganti penarikan data per 1000 baris dari klien dengan fungsi SQL ringkasan_dasbor(p_kampung_ids uuid[]) yang menghitung di server. Pakai security invoker agar RLS tetap berlaku, tanpa service role.
- Pemilih properti (komponen dari Claude 2): satu kos atau gabungan.
- Blok "Hari ini perlu perhatian": tunggakan, kontrak habis 30/14/7 hari, tiket terlambat (data dari Claude 6), kamar kosong lama, bukti transfer menunggu persetujuan. Tiap baris punya tombol tindakan langsung ke halaman terkait.
- Kartu: okupansi, diterima vs belum diterima, tunggakan, laba bersih (data dari Claude 4), prediksi bulan depan (rata-rata bergerak, jelaskan cara hitungnya).
- Tindakan cepat: catat pembayaran, tambah penghuni, buat pengumuman, ingatkan via WA.
- Isi menyesuaikan peran lewat punya_akses: pengelola penuh tanpa pengaturan tim, staf hanya operasional, auditor hanya baca tanpa tombol tindakan.
- Dasbor hanya untuk peran pengelola; jangan menampilkan apa pun untuk penghuni.
- Pusat notifikasi: preferensi kanal (dalam aplikasi, push, WA lewat wa.me), jam tenang, jenis notifikasi per peran. Pertahankan pengingat otomatis yang sudah ada.
- Analitik: tren pendapatan, okupansi, tunggakan per bulan/tahun; prediksi sederhana yang transparan (rata-rata bergerak, bukan klaim palsu).

Tahap 2 (setelah Claude 1, 4, 5 merge): Kampung AI, asisten tanya-jawab untuk pemilik lewat Edge Function yang memanggil Claude API. Kunci API hanya di secrets, AI hanya membaca data yang boleh dilihat pemanggil (pakai JWT pengguna, bukan service role), tindakan yang mengubah data wajib konfirmasi.
```

---

## Claude 8: Dasbor penyewa (portal) dan mutu

```
Branch: claude-8/portal-mutu, lalu claude-8/rapikan-kode.
Milik: src/features/portal; boleh menambah vitest, skrip test, dan langkah test di CI (koordinasi kecil dengan Claude 1).

Tugas:
- Dasbor penyewa (Beranda penghuni), mobile-first:
  - Kartu "Tagihan saya": total harus dibayar, jatuh tempo terdekat, tombol Bayar (QRIS/VA dari Claude 5, tunggu merge; sebelumnya tampilkan cara bayar manual dan kirim bukti), status bukti yang menunggu/ditolak.
  - Kamar saya: kode kamar, harga, sisa hari kontrak, tombol ajukan perpanjangan (dari Claude 3).
  - Lapor kerusakan langsung di Beranda dengan foto, dan status tiket (dari Claude 6).
  - Pengumuman belum dibaca (tandai terbaca), kwitansi, pemakaian listrik/air bulan ini, tombol hubungi pengelola via WA, riwayat pembayaran, profil.
  - Satu fungsi SQL ringkasan_portal() security invoker untuk mengurangi jumlah panggilan.
  - Tulis spek menu bawah penghuni (Beranda, Tagihan, Lapor, Info, Akun) di deskripsi PR agar Claude 1 memasangnya.
  - Tanpa XP, level, atau elemen game.
- Tes otomatis (vitest) untuk logika murni: format, hitungan tagihan, status, tanggal. Tambahkan ke CI.
- Aksesibilitas dan performa (ukuran bundle, lazy load rute, state loading/kosong/error yang konsisten, PWA/offline dasar).
- Setelah Claude 2 sampai 7 merge: rapikan kode ganda (tanggal.ts di tagihan/dasbor, useMuatData, useKampung) ke src/lib dengan PR kecil per helper, tanpa mengubah perilaku, build dan tes hijau. Koordinasi dengan Claude 1 karena src/lib miliknya.
```
