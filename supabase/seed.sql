-- Seed dev: 1 kos contoh (6 kamar, 4 penghuni, tagihan lunas/sebagian/telat).
-- Dijalankan otomatis oleh `supabase db reset`. HANYA untuk lokal/dev.
-- Akun dummy: pemilik@kampungmaster.test dan budi@kampungmaster.test, kata sandi: password123

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
   'authenticated', 'authenticated', 'pemilik@kampungmaster.test',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"nama_lengkap":"Bu Sari Wulandari","peran":"pemilik"}',
   now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222',
   'authenticated', 'authenticated', 'budi@kampungmaster.test',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"nama_lengkap":"Budi Santoso","peran":"penghuni"}',
   now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- profil dibuat trigger handle_new_user; lengkapi no. HP
update public.profiles set no_hp = '081234567890' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set no_hp = '081298765432', peran = 'penghuni' where id = '22222222-2222-2222-2222-222222222222';

insert into public.kampung (id, owner_id, nama, type, alamat, kota) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Kos Melati Indah', 'kos', 'Jl. Kaliurang Km 5 No. 12', 'Sleman');

update public.profiles set kampung_id = 'aaaaaaaa-0000-0000-0000-000000000001'
where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

insert into public.rooms (id, kampung_id, kode, lantai, harga_bulanan, status, fasilitas) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'A1', 1, 1200000, 'terisi',    'Kasur, lemari, kamar mandi dalam'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'A2', 1, 1200000, 'terisi',    'Kasur, lemari, kamar mandi dalam'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'A3', 1, 1000000, 'terisi',    'Kasur, lemari'),
  ('bbbbbbbb-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'B1', 2, 1500000, 'terisi',    'AC, kasur, lemari, kamar mandi dalam'),
  ('bbbbbbbb-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'B2', 2, 1500000, 'kosong',    'AC, kasur, lemari, kamar mandi dalam'),
  ('bbbbbbbb-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', 'B3', 2, 1000000, 'perawatan', 'Kasur, lemari');

insert into public.tenants (id, kampung_id, profile_id, room_id, nama, no_hp, status) values
  ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001', 'Budi Santoso', '081298765432', 'aktif'),
  ('cccccccc-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'bbbbbbbb-0000-0000-0000-000000000002', 'Citra Lestari', '081311112222', 'aktif'),
  ('cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'bbbbbbbb-0000-0000-0000-000000000003', 'Dewi Anggraini', '081322223333', 'aktif'),
  ('cccccccc-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'bbbbbbbb-0000-0000-0000-000000000004', 'Agus Prasetyo', '081333334444', 'aktif');

insert into public.leases (id, kampung_id, tenant_id, room_id, tanggal_mulai, harga_bulanan, deposit, status) values
  ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', (date_trunc('month', current_date) - interval '8 months')::date, 1200000, 1200000, 'aktif'),
  ('dddddddd-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', (date_trunc('month', current_date) - interval '5 months')::date, 1200000, 1200000, 'aktif'),
  ('dddddddd-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000003', (date_trunc('month', current_date) - interval '3 months')::date, 1000000, 1000000, 'aktif'),
  ('dddddddd-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000004', (date_trunc('month', current_date) - interval '2 months')::date, 1500000, 1500000, 'aktif');

-- Tagihan bulan lalu dan bulan ini (jatuh tempo tanggal 5). Status awal semua
-- 'belum_bayar'; trigger pembayaran yang mengubahnya menjadi sebagian/lunas.
insert into public.invoices (id, kampung_id, lease_id, tenant_id, periode, jumlah, jatuh_tempo)
select ('eeeeeeee-0000-0000-0000-0000000000' || lpad((row_number() over (order by m.bulan, l.id))::text, 2, '0'))::uuid,
       l.kampung_id, l.id, l.tenant_id, m.bulan, l.harga_bulanan, (m.bulan + 4)
from public.leases l
cross join (values
  ((date_trunc('month', current_date) - interval '1 month')::date),
  (date_trunc('month', current_date)::date)
) as m(bulan)
where l.kampung_id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Pembayaran:
--  bulan lalu : Budi, Citra, Agus lunas; Dewi TIDAK bayar (telat)
--  bulan ini  : Budi lunas; Citra bayar sebagian (setengah); Dewi & Agus belum bayar
insert into public.payments (kampung_id, invoice_id, jumlah, metode, dibayar_pada, catatan)
select i.kampung_id, i.id,
       case when i.tenant_id = 'cccccccc-0000-0000-0000-000000000002'
                 and i.periode = date_trunc('month', current_date)::date
            then i.jumlah / 2 else i.jumlah end,
       'transfer', (i.periode + 2)::timestamptz, 'Seed'
from public.invoices i
where i.kampung_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  and (
    (i.periode < date_trunc('month', current_date)::date
       and i.tenant_id <> 'cccccccc-0000-0000-0000-000000000003')
    or (i.periode = date_trunc('month', current_date)::date
       and i.tenant_id in ('cccccccc-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000002'))
  );

insert into public.maintenance_requests (kampung_id, tenant_id, room_id, judul, deskripsi, prioritas, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'Keran kamar mandi bocor', 'Keran wastafel menetes terus sejak kemarin.', 'sedang', 'baru'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000004', 'AC kurang dingin', 'Perlu dicek freon.', 'rendah', 'diproses');

insert into public.announcements (kampung_id, author_id, judul, isi) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Air mati Sabtu pagi', 'Akan ada pembersihan tandon air Sabtu pukul 08.00-11.00. Mohon tampung air secukupnya.');

insert into public.xp_events (kampung_id, profile_id, sumber, poin, keterangan) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'bayar_tepat_waktu', 50, 'Bayar kos sebelum jatuh tempo'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'lapor_perawatan', 10, 'Melaporkan keran bocor');
