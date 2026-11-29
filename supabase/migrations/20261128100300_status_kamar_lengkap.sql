alter type public.status_kamar add value if not exists 'dipesan';
alter type public.status_kamar add value if not exists 'menunggu_checkin';
alter type public.status_kamar add value if not exists 'checkout_terjadwal';
alter type public.status_kamar add value if not exists 'dibersihkan';
alter type public.status_kamar add value if not exists 'perbaikan';
alter type public.status_kamar add value if not exists 'renovasi';
alter type public.status_kamar add value if not exists 'ditutup';
alter type public.status_kamar add value if not exists 'inspeksi';