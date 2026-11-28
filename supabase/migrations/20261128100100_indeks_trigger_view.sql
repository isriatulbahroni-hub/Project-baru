-- Indeks, sinkronisasi status tagihan, dan view tagihan.

-- ---- indeks FK / RLS
create index kampung_owner_id_idx          on public.kampung (owner_id);
create index profiles_kampung_id_idx       on public.profiles (kampung_id);
create index rooms_kampung_status_idx      on public.rooms (kampung_id, status);
create index tenants_profile_id_idx        on public.tenants (profile_id) where profile_id is not null;
create index leases_tenant_id_idx          on public.leases (tenant_id);
create index leases_kampung_id_idx         on public.leases (kampung_id);
create index payments_invoice_id_idx       on public.payments (invoice_id);
create index payments_kampung_waktu_idx    on public.payments (kampung_id, dibayar_pada desc);
create index maintenance_kampung_status_idx on public.maintenance_requests (kampung_id, status);
create index maintenance_tenant_id_idx     on public.maintenance_requests (tenant_id);
create index announcements_kampung_waktu_idx on public.announcements (kampung_id, created_at desc);
create index xp_events_profile_waktu_idx   on public.xp_events (profile_id, created_at desc);
create index xp_events_kampung_id_idx      on public.xp_events (kampung_id);

-- ---- penghuni per kamar
create index tenants_kamar_idx on public.tenants (kampung_id, room_id) where room_id is not null;
create index tenants_aktif_per_kamar_idx on public.tenants (room_id) where status = 'aktif' and room_id is not null;
create index leases_kamar_status_idx on public.leases (room_id, status);

-- ---- tagihan jatuh tempo (hanya yang belum lunas, supaya indeks kecil)
create index invoices_jatuh_tempo_idx
  on public.invoices (kampung_id, jatuh_tempo)
  where status in ('belum_bayar', 'sebagian');
create index invoices_tenant_periode_idx on public.invoices (tenant_id, periode desc);

-- ---- status tagihan mengikuti total pembayaran
create function public.sinkron_status_tagihan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_total   bigint;
begin
  select coalesce(sum(jumlah), 0) into v_total
  from public.payments where invoice_id = v_invoice;

  update public.invoices i
  set status = case
        when v_total >= i.jumlah and i.jumlah > 0 then 'lunas'::public.status_tagihan
        when v_total > 0 then 'sebagian'::public.status_tagihan
        else 'belum_bayar'::public.status_tagihan end
  where i.id = v_invoice and i.status <> 'dibatalkan';

  return null;
end;
$$;

create trigger payments_sinkron_status
  after insert or update or delete on public.payments
  for each row execute function public.sinkron_status_tagihan();

-- ---- view tagihan: sisa & status telat dihitung saat dibaca (tidak perlu cron)
create view public.v_tagihan
with (security_invoker = true) as
select
  i.*,
  coalesce(p.dibayar, 0)                           as dibayar,
  greatest(i.jumlah - coalesce(p.dibayar, 0), 0)   as sisa,
  (i.status in ('belum_bayar', 'sebagian')
     and i.jatuh_tempo < (now() at time zone 'Asia/Jakarta')::date) as telat
from public.invoices i
left join lateral (
  select sum(jumlah)::bigint as dibayar
  from public.payments where invoice_id = i.id
) p on true;
