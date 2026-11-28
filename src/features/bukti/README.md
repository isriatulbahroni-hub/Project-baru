# Fitur bukti transfer

Penghuni mengirim foto bukti transfer, pemilik menyetujui atau menolak, lalu **file gambar otomatis dihapus**
dari Storage supaya tidak memenuhi kuota.

## Alur
1. Penghuni (Beranda): pilih foto, opsional isi nominal, kirim. Gambar dikecilkan di peramban (maks 1280 px, JPEG 70%,
   biasanya 150 sampai 400 KB) lalu diunggah ke `bukti-bayar/<kampung_id>/<invoice_id>/<uuid>.jpg`.
   Baris dicatat di `payment_proofs` berstatus `menunggu`. Maksimal 3 bukti menunggu per tagihan.
2. Pemilik (halaman Tagihan, tab Daftar): kartu "Bukti transfer masuk" menampilkan gambar lewat signed URL 5 menit.
   - **Setujui**: RPC `setujui_bukti` mencatat pembayaran (status tagihan ikut berubah lewat trigger),
     lalu aplikasi menghapus file lewat Storage API dan memanggil `tandai_file_bukti_dihapus`.
   - **Tolak**: RPC `tolak_bukti` (dengan alasan), file juga dihapus. Penghuni bisa mengirim ulang.
3. **Self-healing**: bila penghapusan file gagal (koneksi putus), `file_path` tetap terisi dan `bersihkanFileBukti`
   mengulanginya setiap pemilik membuka halaman Tagihan.

## Catatan teknis
- Penghapusan file harus lewat Storage API. Supabase memblokir `DELETE` langsung pada `storage.objects`.
- Bukti yang menunggu lebih dari beberapa minggu tidak dihapus otomatis. Pemilik tinggal menolaknya.
- Foto bukti yang dicatat langsung oleh pemilik di form pembayaran (kolom `payments.bukti_url`) tidak ikut dihapus otomatis.
- Skema: `supabase/migrations/20261129210000_bukti_transfer_hapus_otomatis.sql`.
