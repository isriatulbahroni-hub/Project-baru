do $$
declare
  v_def  text := pg_get_functiondef('public.siapkan_tiket()'::regprocedure);
  v_baru text;
begin
  v_baru := replace(
    v_def,
    'new.request_id := null;',
    'new.request_id := (select r.id from public.maintenance_requests r where r.id = new.request_id and r.tenant_id = new.tenant_id);'
  );
  if v_baru = v_def then
    raise exception 'Pola new.request_id := null tidak ditemukan di siapkan_tiket';
  end if;
  execute v_baru;
end
$$;

create or replace function private.laporan_jadi_tiket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.maintenance_tickets
    (kampung_id, request_id, sumber, tenant_id, room_id, kategori, judul, deskripsi, urgensi, status, created_at)
  values
    (new.kampung_id, new.id, 'penghuni', new.tenant_id, new.room_id, 'lainnya',
     coalesce(nullif(left(trim(new.judul), 120), ''), 'Laporan kerusakan'),
     left(new.deskripsi, 2000),
     case new.prioritas::text when 'tinggi' then 'tinggi' when 'rendah' then 'rendah' else 'sedang' end,
     'dilaporkan', new.created_at);
  return null;
end;
$$;
revoke execute on function private.laporan_jadi_tiket() from public, anon, authenticated;

drop trigger if exists maintenance_requests_jadi_tiket on public.maintenance_requests;
create trigger maintenance_requests_jadi_tiket
  after insert on public.maintenance_requests
  for each row execute function private.laporan_jadi_tiket();

insert into public.maintenance_tickets
  (kampung_id, request_id, sumber, tenant_id, room_id, kategori, judul, deskripsi, urgensi, status, selesai_pada, created_at)
select r.kampung_id, r.id, 'penghuni', r.tenant_id, r.room_id, 'lainnya',
       coalesce(nullif(left(trim(r.judul), 120), ''), 'Laporan kerusakan'),
       left(r.deskripsi, 2000),
       case r.prioritas::text when 'tinggi' then 'tinggi' when 'rendah' then 'rendah' else 'sedang' end,
       case r.status::text when 'diproses' then 'dikerjakan' when 'selesai' then 'selesai' when 'ditolak' then 'ditolak' else 'dilaporkan' end,
       case when r.status::text = 'selesai' then coalesce(r.selesai_pada, r.created_at) end,
       r.created_at
from public.maintenance_requests r
where not exists (select 1 from public.maintenance_tickets t where t.request_id = r.id)
order by r.created_at;