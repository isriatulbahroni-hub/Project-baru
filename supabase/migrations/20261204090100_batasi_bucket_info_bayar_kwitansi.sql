-- Bucket info-bayar (gambar QRIS) dan kwitansi (berkas kwitansi) sudah privat, tetapi belum punya
-- batas ukuran dan jenis berkas. Idempoten: hanya memperbarui baris bucket yang ada.

update storage.buckets
set file_size_limit = 2097152,  -- 2 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'info-bayar';

update storage.buckets
set file_size_limit = 5242880,  -- 5 MB
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
where id = 'kwitansi';
