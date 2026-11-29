create table public.pengumuman_dibaca (
  id              uuid primary key default gen_random_uuid(),
  kampung_id      uuid not null references public.kampung (id) on delete cascade,
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (announcement_id, profile_id)
);

create index pengumuman_dibaca_profil_idx on public.pengumuman_dibaca (profile_id, kampung_id);

alter table public.pengumuman_dibaca enable row level security;

create policy pengumuman_dibaca_owner_select on public.pengumuman_dibaca for select to authenticated
  using (public.is_kampung_owner(kampung_id));

create policy pengumuman_dibaca_self_select on public.pengumuman_dibaca for select to authenticated
  using (profile_id = (select auth.uid()));

create policy pengumuman_dibaca_self_insert on public.pengumuman_dibaca for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and kampung_id in (select public.my_tenant_kampung_ids())
    and exists (
      select 1 from public.announcements a
      where a.id = pengumuman_dibaca.announcement_id
        and a.kampung_id = pengumuman_dibaca.kampung_id
    )
  );

create function public.ringkasan_portal()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_hari_ini  date := (now() at time zone 'Asia/Jakarta')::date;
  v_tenant    public.tenants%rowtype;
  v_kamar     public.rooms%rowtype;
  v_kontrak   public.leases%rowtype;
  v_nama_kos  text;
  v_kontak_wa text;
  v_total_sisa bigint := 0;
  v_jml_belum  integer := 0;
  v_berikutnya jsonb;
  v_riwayat    jsonb;
  v_kwitansi   jsonb;
  v_bukti_menunggu integer := 0;
  v_bukti_ditolak  jsonb;
  v_pengumuman jsonb;
  v_belum_dibaca integer := 0;
  v_perbaikan  jsonb;
  v_perbaikan_aktif integer := 0;
begin
  if v_uid is null then
    return null;
  end if;

  select t.* into v_tenant
  from public.tenants t
  where t.profile_id = v_uid and t.status = 'aktif'
  order by t.created_at desc
  limit 1;
  if not found then
    return null;
  end if;

  if v_tenant.room_id is not null then
    select r.* into v_kamar from public.rooms r where r.id = v_tenant.room_id;
  end if;

  select l.* into v_kontrak
  from public.leases l
  where l.tenant_id = v_tenant.id and l.status = 'aktif'
  order by l.tanggal_mulai desc
  limit 1;

  select k.nama into v_nama_kos from public.kampung k where k.id = v_tenant.kampung_id;
  select pi.kontak_wa into v_kontak_wa from public.payment_info pi where pi.kampung_id = v_tenant.kampung_id;

  select coalesce(sum(vt.sisa), 0)::bigint, count(*)::integer
    into v_total_sisa, v_jml_belum
  from public.v_tagihan vt
  where vt.tenant_id = v_tenant.id and vt.status in ('belum_bayar', 'sebagian');

  select jsonb_build_object(
    'id', vt.id, 'periode', vt.periode, 'jumlah', vt.jumlah, 'dibayar', vt.dibayar,
    'sisa', vt.sisa, 'jatuh_tempo', vt.jatuh_tempo, 'status', vt.status, 'telat', vt.telat,
    'hari_ke_jatuh_tempo', (vt.jatuh_tempo - v_hari_ini)
  ) into v_berikutnya
  from public.v_tagihan vt
  where vt.tenant_id = v_tenant.id and vt.status in ('belum_bayar', 'sebagian')
  order by vt.jatuh_tempo asc
  limit 1;

  select coalesce(jsonb_agg(x.j order by x.jt desc), '[]'::jsonb) into v_riwayat
  from (
    select vt.jatuh_tempo as jt, jsonb_build_object(
      'id', vt.id, 'periode', vt.periode, 'jumlah', vt.jumlah, 'dibayar', vt.dibayar,
      'sisa', vt.sisa, 'jatuh_tempo', vt.jatuh_tempo, 'status', vt.status, 'telat', vt.telat,
      'hari_ke_jatuh_tempo', (vt.jatuh_tempo - v_hari_ini)
    ) as j
    from public.v_tagihan vt
    where vt.tenant_id = v_tenant.id and vt.status <> 'dibatalkan'
    order by vt.jatuh_tempo desc
    limit 3
  ) x;

  select coalesce(jsonb_agg(x.j order by x.waktu desc), '[]'::jsonb) into v_kwitansi
  from (
    select p.dibayar_pada as waktu, jsonb_build_object(
      'id', p.id, 'invoice_id', p.invoice_id, 'periode', i.periode, 'jumlah', p.jumlah,
      'metode', p.metode, 'dibayar_pada', p.dibayar_pada
    ) as j
    from public.payments p
    join public.invoices i on i.id = p.invoice_id
    where i.tenant_id = v_tenant.id
    order by p.dibayar_pada desc
    limit 3
  ) x;

  select count(*)::integer into v_bukti_menunggu
  from public.payment_proofs b
  where b.tenant_id = v_tenant.id and b.status = 'menunggu';

  select jsonb_build_object(
    'invoice_id', b.invoice_id, 'periode', i.periode, 'alasan', b.alasan_tolak,
    'ditolak_pada', b.diputuskan_pada
  ) into v_bukti_ditolak
  from public.payment_proofs b
  join public.invoices i on i.id = b.invoice_id
  where b.tenant_id = v_tenant.id and b.status = 'ditolak'
    and i.status in ('belum_bayar', 'sebagian')
    and not exists (
      select 1 from public.payment_proofs b2
      where b2.invoice_id = b.invoice_id and b2.status in ('menunggu', 'disetujui')
        and b2.created_at > b.created_at
    )
  order by b.created_at desc
  limit 1;

  select count(*)::integer into v_belum_dibaca
  from public.announcements a
  where a.kampung_id = v_tenant.kampung_id
    and a.created_at > now() - interval '90 days'
    and not exists (
      select 1 from public.pengumuman_dibaca d
      where d.announcement_id = a.id and d.profile_id = v_uid
    );

  select coalesce(jsonb_agg(x.j order by x.waktu desc), '[]'::jsonb) into v_pengumuman
  from (
    select a.created_at as waktu, jsonb_build_object(
      'id', a.id, 'judul', a.judul, 'isi', a.isi, 'dibuat', a.created_at,
      'dibaca', exists (
        select 1 from public.pengumuman_dibaca d
        where d.announcement_id = a.id and d.profile_id = v_uid
      )
    ) as j
    from public.announcements a
    where a.kampung_id = v_tenant.kampung_id
    order by a.created_at desc
    limit 3
  ) x;

  select count(*)::integer into v_perbaikan_aktif
  from public.maintenance_requests m
  where m.tenant_id = v_tenant.id and m.status in ('baru', 'diproses');

  select coalesce(jsonb_agg(x.j order by x.waktu desc), '[]'::jsonb) into v_perbaikan
  from (
    select m.created_at as waktu, jsonb_build_object(
      'id', m.id, 'judul', m.judul, 'status', m.status, 'dibuat', m.created_at
    ) as j
    from public.maintenance_requests m
    where m.tenant_id = v_tenant.id
    order by m.created_at desc
    limit 3
  ) x;

  return jsonb_build_object(
    'penghuni', jsonb_build_object(
      'id', v_tenant.id, 'nama', v_tenant.nama, 'kampung_id', v_tenant.kampung_id
    ),
    'nama_kos', coalesce(v_nama_kos, 'Kos'),
    'kamar', case when v_kamar.id is null then null else jsonb_build_object(
      'kode', v_kamar.kode, 'harga_bulanan', v_kamar.harga_bulanan
    ) end,
    'kontrak', case when v_kontrak.id is null then null else jsonb_build_object(
      'id', v_kontrak.id,
      'tanggal_mulai', v_kontrak.tanggal_mulai,
      'tanggal_selesai', v_kontrak.tanggal_selesai,
      'harga_bulanan', v_kontrak.harga_bulanan,
      'sisa_hari', case when v_kontrak.tanggal_selesai is null then null
                        else (v_kontrak.tanggal_selesai - v_hari_ini) end
    ) end,
    'tagihan', jsonb_build_object(
      'total_sisa', v_total_sisa,
      'jumlah_belum_lunas', v_jml_belum,
      'berikutnya', v_berikutnya,
      'riwayat', v_riwayat
    ),
    'kwitansi', v_kwitansi,
    'bukti', jsonb_build_object('menunggu', v_bukti_menunggu, 'ditolak_terbaru', v_bukti_ditolak),
    'pengumuman', jsonb_build_object('belum_dibaca', v_belum_dibaca, 'terbaru', v_pengumuman),
    'perbaikan', jsonb_build_object('aktif', v_perbaikan_aktif, 'terbaru', v_perbaikan),
    'kontak_wa', v_kontak_wa,
    'pemakaian', null
  );
end;
$$;

revoke all on function public.ringkasan_portal() from public, anon;
grant execute on function public.ringkasan_portal() to authenticated;