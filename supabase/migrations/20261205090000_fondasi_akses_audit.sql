-- Fondasi hak akses (kampung_members + punya_akses) dan log audit (audit_logs + pasang_audit).
--
-- Peran per kampung: pemilik, pengelola, staf, teknisi, auditor. Penghuni TIDAK masuk kampung_members;
-- penghuni tetap dikenali lewat tenants.profile_id.
--
-- Aksi yang dikenali private.punya_akses(kampung_id, aksi):
--   tim            pemilik
--   audit          pemilik, auditor
--   keuangan       pemilik, pengelola                    (tulis: pengeluaran, refund, pemasukan lain)
--   baca_keuangan  pemilik, pengelola, auditor
--   operasional    pemilik, pengelola, staf              (tulis: penghuni, kamar, tagihan, pembayaran)
--   baca           pemilik, pengelola, staf, auditor
-- Teknisi sengaja tidak masuk aksi mana pun di sini; aksesnya hanya ke tiket miliknya (migrasi tiket).
--
-- Fungsi pembantu RLS ditaruh di schema private (tidak terekspos lewat /rest/v1/rpc), sehingga tidak
-- memunculkan temuan advisor 0029. Lokasi: private.punya_akses.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------------------------
-- kampung_members
-- ---------------------------------------------------------------------------------------------
create table public.kampung_members (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  peran       text not null check (peran in ('pemilik', 'pengelola', 'staf', 'teknisi', 'auditor')),
  dibuat_oleh uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (kampung_id, profile_id)
);

-- FK kampung_id sudah tertutup indeks unik (kampung_id, profile_id) yang berawalan kampung_id.
create index kampung_members_profile_idx on public.kampung_members (profile_id);
create index kampung_members_dibuat_oleh_idx on public.kampung_members (dibuat_oleh);

alter table public.kampung_members enable row level security;
revoke all on public.kampung_members from anon;

-- Pemilik yang sudah ada.
insert into public.kampung_members (kampung_id, profile_id, peran)
select k.id, k.owner_id, 'pemilik'
from public.kampung k
on conflict (kampung_id, profile_id) do nothing;

-- ---------------------------------------------------------------------------------------------
-- punya_akses
-- ---------------------------------------------------------------------------------------------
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

revoke execute on function private.punya_akses(uuid, text) from public, anon;
grant execute on function private.punya_akses(uuid, text) to authenticated;

-- Untuk UI (pengalih mode, menu per peran). SECURITY INVOKER: hanya membaca baris milik sendiri
-- lewat RLS, jadi aman dipanggil aplikasi dan tidak memunculkan advisor 0029.
create or replace function public.peran_saya(p_kampung uuid)
returns text
language sql
stable
security invoker
set search_path = public
as $$
  select m.peran
  from public.kampung_members m
  where m.kampung_id = p_kampung
    and m.profile_id = (select auth.uid());
$$;

revoke execute on function public.peran_saya(uuid) from public, anon;
grant execute on function public.peran_saya(uuid) to authenticated;

-- Policy kampung_members: satu policy per aksi.
create policy kampung_members_select on public.kampung_members
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.punya_akses(kampung_id, 'tim'));

create policy kampung_members_insert on public.kampung_members
  for insert to authenticated
  with check (private.punya_akses(kampung_id, 'tim'));

create policy kampung_members_update on public.kampung_members
  for update to authenticated
  using (private.punya_akses(kampung_id, 'tim'))
  with check (private.punya_akses(kampung_id, 'tim'));

create policy kampung_members_delete on public.kampung_members
  for delete to authenticated
  using (private.punya_akses(kampung_id, 'tim'));

-- Kampung baru otomatis punya pemilik (menggantikan pengecekan owner_id di RLS lama).
create or replace function private.kampung_tambah_pemilik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.kampung_members (kampung_id, profile_id, peran)
  values (new.id, new.owner_id, 'pemilik')
  on conflict (kampung_id, profile_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.kampung_tambah_pemilik() from public, anon, authenticated;

create trigger kampung_tambah_pemilik
  after insert on public.kampung
  for each row execute function private.kampung_tambah_pemilik();

-- Kampung tidak boleh kehilangan pemilik terakhir; baris anggota tidak boleh dipindah kampung/profil.
create or replace function private.jaga_pemilik_terakhir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and (new.kampung_id <> old.kampung_id or new.profile_id <> old.profile_id) then
    raise exception 'Kampung dan profil anggota tidak boleh diubah; hapus lalu tambahkan ulang';
  end if;

  if old.peran = 'pemilik' and (tg_op = 'DELETE' or new.peran <> 'pemilik') then
    -- Saat kampung ikut dihapus (cascade), pemeriksaan dilewati.
    if exists (select 1 from public.kampung k where k.id = old.kampung_id)
       and not exists (
         select 1 from public.kampung_members m
         where m.kampung_id = old.kampung_id and m.peran = 'pemilik' and m.id <> old.id
       ) then
      raise exception 'Kampung harus punya minimal satu pemilik';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke execute on function private.jaga_pemilik_terakhir() from public, anon, authenticated;

create trigger kampung_members_jaga_pemilik
  before update or delete on public.kampung_members
  for each row execute function private.jaga_pemilik_terakhir();

-- ---------------------------------------------------------------------------------------------
-- audit_logs
-- ---------------------------------------------------------------------------------------------
-- Tanpa FK: log harus tetap ada walau baris sumber atau kampungnya dihapus.
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  kampung_id  uuid not null,
  tabel       text not null,
  aksi        text not null check (aksi in ('INSERT', 'UPDATE', 'DELETE')),
  baris_id    text,
  data_lama   jsonb,
  data_baru   jsonb,
  diubah_oleh uuid,
  waktu       timestamptz not null default now()
);

create index audit_logs_kampung_waktu_idx on public.audit_logs (kampung_id, waktu desc);

alter table public.audit_logs enable row level security;

-- Hanya baca. Tidak ada policy tulis, dan hak tulis dicabut sebagai lapis kedua.
revoke all on public.audit_logs from anon;
revoke insert, update, delete, truncate on public.audit_logs from authenticated;

create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (private.punya_akses(kampung_id, 'audit'));

-- Pada UPDATE hanya kolom yang berubah yang dicatat. NIK disamarkan.
create or replace function private.catat_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lama   jsonb;
  v_baru   jsonb;
  v_ref    jsonb;
  v_kampung uuid;
begin
  if tg_op = 'INSERT' then
    v_baru := to_jsonb(new);
    v_ref := v_baru;
  elsif tg_op = 'DELETE' then
    v_lama := to_jsonb(old);
    v_ref := v_lama;
  else
    v_ref := to_jsonb(new);
    select jsonb_object_agg(n.key, n.value), jsonb_object_agg(n.key, o.value)
      into v_baru, v_lama
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o on o.key = n.key
    where n.value is distinct from o.value
      and n.key <> 'updated_at';

    if v_baru is null then
      return null;
    end if;
  end if;

  v_kampung := (v_ref ->> 'kampung_id')::uuid;
  if v_kampung is null then
    return null;
  end if;

  if v_baru ? 'nik' then v_baru := jsonb_set(v_baru, '{nik}', '"[disamarkan]"'); end if;
  if v_lama ? 'nik' then v_lama := jsonb_set(v_lama, '{nik}', '"[disamarkan]"'); end if;

  insert into public.audit_logs (kampung_id, tabel, aksi, baris_id, data_lama, data_baru, diubah_oleh)
  values (v_kampung, tg_table_name, tg_op, coalesce(v_ref ->> 'id', v_ref ->> 'tenant_id'),
          v_lama, v_baru, (select auth.uid()));

  return null;
end;
$$;

revoke execute on function private.catat_audit() from public, anon, authenticated;

-- Memasang trigger audit ke satu tabel. Idempoten. Hanya untuk migrasi (tidak bisa dipanggil lewat API).
create or replace function public.pasang_audit(p_tabel regclass)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_nama text;
begin
  select 'audit_' || c.relname into v_nama from pg_class c where c.oid = p_tabel;
  execute format('drop trigger if exists %I on %s', v_nama, p_tabel);
  execute format(
    'create trigger %I after insert or update or delete on %s for each row execute function private.catat_audit()',
    v_nama, p_tabel
  );
end;
$$;

revoke execute on function public.pasang_audit(regclass) from public, anon, authenticated;

select public.pasang_audit('public.rooms');
select public.pasang_audit('public.leases');
select public.pasang_audit('public.invoices');
select public.pasang_audit('public.payments');
select public.pasang_audit('public.tenants');
select public.pasang_audit('public.deposits');
select public.pasang_audit('public.lease_extensions');
select public.pasang_audit('public.lease_room_moves');
select public.pasang_audit('public.tenant_details');
select public.pasang_audit('public.expenses');
select public.pasang_audit('public.refunds');
