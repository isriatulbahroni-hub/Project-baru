-- Memindahkan semua RLS lama (is_kampung_owner) ke private.punya_akses dan menggabungkan policy
-- permissive ganda (pengelola + penghuni) menjadi satu policy per aksi per tabel.
--
-- Pemetaan aksi:
--   baca            pemilik, pengelola, staf, auditor   (SELECT data operasional)
--   operasional     pemilik, pengelola, staf            (tulis data operasional)
--   baca_keuangan   pemilik, pengelola, auditor         (SELECT data keuangan)
--   keuangan        pemilik, pengelola                  (tulis data keuangan)
--   anggota         semua peran di kampung_members      (termasuk teknisi)
--
-- is_kampung_owner TIDAK dihapus di sini: migrasi di main yang belum diterapkan (inventaris, tiket
-- perawatan, meter) masih memakainya. Hapus setelah migrasi itu dipindahkan.

-- 1) Tambah aksi 'anggota'.
create or replace function private.punya_akses(p_kampung uuid, p_aksi text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.kampung_members m
    where m.kampung_id = p_kampung
      and m.profile_id = (select auth.uid())
      and case p_aksi
            when 'anggota'       then true
            when 'tim'           then m.peran = 'pemilik'
            when 'audit'         then m.peran in ('pemilik', 'auditor')
            when 'keuangan'      then m.peran in ('pemilik', 'pengelola')
            when 'baca_keuangan' then m.peran in ('pemilik', 'pengelola', 'auditor')
            when 'operasional'   then m.peran in ('pemilik', 'pengelola', 'staf')
            when 'baca'          then m.peran in ('pemilik', 'pengelola', 'staf', 'auditor')
            else false
          end
  );
$$;

-- 2) Tabel standar: semua policy lama dibuang, diganti satu policy per aksi.
--    ops: i = insert, u = update, d = delete. penghuni = syarat tambahan untuk SELECT penghuni.
do $$
declare
  s record;
  pol record;
  kond text;
  w text;
begin
  for s in
    select * from (values
      ('announcements',      'baca',          'operasional', 'iud', $e$kampung_id in (select public.my_tenant_kampung_ids())$e$),
      ('deposit_deductions', 'baca',          'operasional', 'iud', $e$deposit_id in (select d.id from public.deposits d where d.tenant_id in (select public.my_tenant_ids()))$e$),
      ('deposits',           'baca',          'operasional', 'iud', $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('expense_payments',   'baca_keuangan', 'keuangan',    'iud', null),
      ('expenses',           'baca_keuangan', 'keuangan',    'iud', null),
      ('gateway_events',     'baca_keuangan', null,          '',    null),
      ('gateway_transactions','baca_keuangan', null,         '',    $e$invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))$e$),
      ('invoice_items',      'baca',          'operasional', 'iud', $e$invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))$e$),
      ('invoices',           'baca',          'operasional', 'iud', $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('jadwal_pembersihan', 'baca',          'operasional', 'iud', null),
      ('kwitansi',           'baca',          null,          '',    $e$invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))$e$),
      ('lease_charges',      'baca',          'operasional', 'iud', null),
      ('lease_extensions',   'baca',          'operasional', 'i',   $e$lease_id in (select l.id from public.leases l where l.tenant_id in (select public.my_tenant_ids()))$e$),
      ('lease_room_moves',   'baca',          'operasional', 'i',   $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('leases',             'baca',          'operasional', 'iud', $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('other_income',       'baca_keuangan', 'keuangan',    'iud', null),
      ('payment_info',       'baca',          'keuangan',    'iud', $e$kampung_id in (select public.my_tenant_kampung_ids())$e$),
      ('payments',           'baca',          'operasional', 'iud', $e$invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))$e$),
      ('refunds',            'baca_keuangan', 'keuangan',    'iud', $e$invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))$e$),
      ('reminder_logs',      'baca',          'operasional', 'iud', null),
      ('reminder_settings',  'baca',          'operasional', 'iud', null),
      ('room_harga_log',     'baca',          null,          '',    null),
      ('room_harga_periode', 'baca',          'keuangan',    'iud', $e$room_id in (select public.my_room_ids())$e$),
      ('room_inspections',   'baca',          'operasional', 'iud', $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('room_status_history','baca',          null,          '',    null),
      ('rooms',              'baca',          'operasional', 'iud', $e$id in (select public.my_room_ids())$e$),
      ('tenant_details',     'baca',          'operasional', 'iud', $e$tenant_id in (select public.my_tenant_ids())$e$),
      ('tenant_documents',   'baca',          'operasional', 'iud', null),
      ('tenant_notes',       'baca',          'operasional', 'i',   null),
      ('tenants',            'baca',          'operasional', 'iud', $e$profile_id = (select auth.uid())$e$),
      ('vendors',            'baca_keuangan', 'keuangan',    'iud', null)
    ) as v(tabel, baca, tulis, ops, penghuni)
  loop
    for pol in select policyname from pg_policies where schemaname = 'public' and tablename = s.tabel loop
      execute format('drop policy %I on public.%I', pol.policyname, s.tabel);
    end loop;

    kond := format('private.punya_akses(kampung_id, %L)', s.baca);
    if s.penghuni is not null then
      kond := kond || ' or (' || s.penghuni || ')';
    end if;
    execute format('create policy %I on public.%I for select to authenticated using (%s)', s.tabel || '_select', s.tabel, kond);

    if s.tulis is not null then
      w := format('private.punya_akses(kampung_id, %L)', s.tulis);
      if s.ops like '%i%' then
        execute format('create policy %I on public.%I for insert to authenticated with check (%s)', s.tabel || '_insert', s.tabel, w);
      end if;
      if s.ops like '%u%' then
        execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', s.tabel || '_update', s.tabel, w, w);
      end if;
      if s.ops like '%d%' then
        execute format('create policy %I on public.%I for delete to authenticated using (%s)', s.tabel || '_delete', s.tabel, w);
      end if;
    end if;
  end loop;
end
$$;

-- 3) Tabel dengan aturan khusus.

-- kampung. SELECT tetap menyertakan owner_id agar INSERT ... RETURNING bekerja sebelum trigger
-- kampung_tambah_pemilik menambahkan baris kampung_members.
drop policy if exists kampung_select on public.kampung;
drop policy if exists kampung_update on public.kampung;
drop policy if exists kampung_delete on public.kampung;

create policy kampung_select on public.kampung for select to authenticated
  using (
    owner_id = (select auth.uid())
    or private.punya_akses(id, 'anggota')
    or id in (select public.my_tenant_kampung_ids())
  );

create policy kampung_update on public.kampung for update to authenticated
  using (private.punya_akses(id, 'tim'))
  with check (private.punya_akses(id, 'tim'));

create policy kampung_delete on public.kampung for delete to authenticated
  using (private.punya_akses(id, 'tim'));

-- profiles (kebijakan insert tidak berubah).
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_update on public.profiles;

create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or id in (
      select t.profile_id from public.tenants t
      where t.profile_id is not null and private.punya_akses(t.kampung_id, 'baca')
    )
    or id in (
      select m.profile_id from public.kampung_members m
      where private.punya_akses(m.kampung_id, 'tim')
    )
  );

create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (
      kampung_id is null
      or private.punya_akses(kampung_id, 'anggota')
      or kampung_id in (select public.my_tenant_kampung_ids())
    )
  );

-- maintenance_requests: penghuni boleh membuat dan mengubah laporan berstatus 'baru'.
do $$
declare pol record;
begin
  for pol in select policyname from pg_policies where schemaname = 'public' and tablename = 'maintenance_requests' loop
    execute format('drop policy %I on public.maintenance_requests', pol.policyname);
  end loop;
end
$$;

create policy maintenance_requests_select on public.maintenance_requests for select to authenticated
  using (
    private.punya_akses(kampung_id, 'baca')
    or tenant_id in (select public.my_tenant_ids())
  );

create policy maintenance_requests_insert on public.maintenance_requests for insert to authenticated
  with check (
    private.punya_akses(kampung_id, 'operasional')
    or (tenant_id in (select public.my_tenant_ids()) and status = 'baru'::public.status_perawatan)
  );

create policy maintenance_requests_update on public.maintenance_requests for update to authenticated
  using (
    private.punya_akses(kampung_id, 'operasional')
    or (tenant_id in (select public.my_tenant_ids()) and status = 'baru'::public.status_perawatan)
  )
  with check (
    private.punya_akses(kampung_id, 'operasional')
    or (tenant_id in (select public.my_tenant_ids()) and status = 'baru'::public.status_perawatan)
  );

create policy maintenance_requests_delete on public.maintenance_requests for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

-- payment_proofs: penghuni mengunggah bukti transfer miliknya dan menghapus selama 'menunggu'.
do $$
declare pol record;
begin
  for pol in select policyname from pg_policies where schemaname = 'public' and tablename = 'payment_proofs' loop
    execute format('drop policy %I on public.payment_proofs', pol.policyname);
  end loop;
end
$$;

create policy payment_proofs_select on public.payment_proofs for select to authenticated
  using (
    private.punya_akses(kampung_id, 'baca')
    or tenant_id in (select public.my_tenant_ids())
  );

create policy payment_proofs_insert on public.payment_proofs for insert to authenticated
  with check (
    private.punya_akses(kampung_id, 'operasional')
    or (
      tenant_id in (select public.my_tenant_ids())
      and kampung_id in (select public.my_tenant_kampung_ids())
      and status = 'menunggu'::public.status_bukti
      and payment_id is null
      and diputuskan_oleh is null
      and file_path is not null
      and file_path like (kampung_id::text || '/' || invoice_id::text || '/%')
      and exists (
        select 1 from public.invoices i
        where i.id = payment_proofs.invoice_id
          and i.tenant_id = payment_proofs.tenant_id
          and i.status = any (array['belum_bayar', 'sebagian']::public.status_tagihan[])
      )
    )
  );

create policy payment_proofs_update on public.payment_proofs for update to authenticated
  using (private.punya_akses(kampung_id, 'operasional'))
  with check (private.punya_akses(kampung_id, 'operasional'));

create policy payment_proofs_delete on public.payment_proofs for delete to authenticated
  using (
    private.punya_akses(kampung_id, 'operasional')
    or (tenant_id in (select public.my_tenant_ids()) and status = 'menunggu'::public.status_bukti)
  );

-- pengumuman_dibaca: penghuni mencatat pengumuman yang sudah dibacanya.
do $$
declare pol record;
begin
  for pol in select policyname from pg_policies where schemaname = 'public' and tablename = 'pengumuman_dibaca' loop
    execute format('drop policy %I on public.pengumuman_dibaca', pol.policyname);
  end loop;
end
$$;

create policy pengumuman_dibaca_select on public.pengumuman_dibaca for select to authenticated
  using (
    private.punya_akses(kampung_id, 'baca')
    or profile_id = (select auth.uid())
  );

create policy pengumuman_dibaca_insert on public.pengumuman_dibaca for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and kampung_id in (select public.my_tenant_kampung_ids())
    and exists (
      select 1 from public.announcements a
      where a.id = pengumuman_dibaca.announcement_id and a.kampung_id = pengumuman_dibaca.kampung_id
    )
  );

-- 4) Policy Storage: struktur lama dipertahankan, hanya pengecekan pemilik diganti punya_akses.
alter policy bukti_bayar_pemilik on storage.objects
  using (bucket_id = 'bukti-bayar' and private.punya_akses(((storage.foldername(name))[1])::uuid, 'operasional'))
  with check (bucket_id = 'bukti-bayar' and private.punya_akses(((storage.foldername(name))[1])::uuid, 'operasional'));

alter policy foto_kamar_owner_select on storage.objects
  using (bucket_id = 'foto-kamar' and private.punya_akses(public.foto_kamar_bagian(name, 1), 'baca'));
alter policy foto_kamar_owner_insert on storage.objects
  with check (bucket_id = 'foto-kamar' and private.punya_akses(public.foto_kamar_bagian(name, 1), 'operasional'));
alter policy foto_kamar_owner_update on storage.objects
  using (bucket_id = 'foto-kamar' and private.punya_akses(public.foto_kamar_bagian(name, 1), 'operasional'))
  with check (bucket_id = 'foto-kamar' and private.punya_akses(public.foto_kamar_bagian(name, 1), 'operasional'));
alter policy foto_kamar_owner_delete on storage.objects
  using (bucket_id = 'foto-kamar' and private.punya_akses(public.foto_kamar_bagian(name, 1), 'operasional'));

alter policy info_bayar_pemilik on storage.objects
  using (bucket_id = 'info-bayar' and private.punya_akses(((storage.foldername(name))[1])::uuid, 'keuangan'))
  with check (bucket_id = 'info-bayar' and private.punya_akses(((storage.foldername(name))[1])::uuid, 'keuangan'));

alter policy kontrak_foto_pengelola on storage.objects
  using (bucket_id = 'foto-penghuni' and private.punya_akses(public.uuid_aman((storage.foldername(name))[1]), 'operasional'))
  with check (bucket_id = 'foto-penghuni' and private.punya_akses(public.uuid_aman((storage.foldername(name))[1]), 'operasional'));

alter policy kontrak_identitas_pengelola on storage.objects
  using (bucket_id = 'dokumen-identitas' and private.punya_akses(public.uuid_aman((storage.foldername(name))[1]), 'operasional'))
  with check (bucket_id = 'dokumen-identitas' and private.punya_akses(public.uuid_aman((storage.foldername(name))[1]), 'operasional'));

alter policy kwitansi_pemilik_baca on storage.objects
  using (bucket_id = 'kwitansi' and private.punya_akses(((storage.foldername(name))[1])::uuid, 'baca'));

-- 5) Fungsi SECURITY INVOKER yang memanggil is_kampung_owner ditulis ulang apa adanya,
--    hanya pengecekannya diganti.
do $$
declare
  r record;
  aksi text;
  d text;
begin
  for r in
    select p.oid, p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('ringkasan_dasbor', 'setujui_bukti', 'tolak_bukti', 'tandai_file_bukti_dihapus')
  loop
    aksi := case r.proname when 'ringkasan_dasbor' then 'baca' else 'operasional' end;
    d := regexp_replace(
      pg_get_functiondef(r.oid),
      'public\.is_kampung_owner\(([a-z_.]+)\)',
      'private.punya_akses(\1, ''' || aksi || ''')',
      'g'
    );
    execute d;
  end loop;
end
$$;
