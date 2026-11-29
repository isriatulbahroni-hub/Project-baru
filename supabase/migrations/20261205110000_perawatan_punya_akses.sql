create or replace function public.peran_tiket(p_ticket uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when private.punya_akses(t.kampung_id, 'operasional') then 'pemilik'
    when t.teknisi_id in (select public.my_technician_ids()) then 'teknisi'
    when t.tenant_id in (select public.my_tenant_ids()) then 'penghuni'
  end
  from public.maintenance_tickets t where t.id = p_ticket;
$$;

do $$
declare
  r record;
  v_def text;
  v_baru text;
begin
  for r in
    select * from (values
      ('public.siapkan_tiket()'::regprocedure,             'not public.is_kampung_owner(new.kampung_id)', 'not private.punya_akses(new.kampung_id, ''operasional'')'),
      ('public.jaga_ubah_tiket()'::regprocedure,           'public.is_kampung_owner(old.kampung_id)',     'private.punya_akses(old.kampung_id, ''operasional'')'),
      ('public.tautkan_teknisi(uuid,text)'::regprocedure,  'not public.is_kampung_owner(v_kampung)',      'not private.punya_akses(v_kampung, ''operasional'')'),
      ('public.buat_tiket_dari_jadwal(uuid,integer)'::regprocedure, 'not public.is_kampung_owner(p_kampung)', 'not private.punya_akses(p_kampung, ''operasional'')')
    ) as x(fn, lama, baru)
  loop
    v_def := pg_get_functiondef(r.fn);
    v_baru := replace(v_def, r.lama, r.baru);
    if v_baru = v_def then
      raise exception 'Pola % tidak ditemukan di %', r.lama, r.fn;
    end if;
    execute v_baru;
  end loop;
end
$$;

create or replace function public.boleh_berkas_perawatan(p_nama text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uuid   constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_kampung text := split_part(p_nama, '/', 1);
  v_modul   text := split_part(p_nama, '/', 2);
  v_id      text := split_part(p_nama, '/', 3);
begin
  if v_kampung !~ v_uuid then
    return false;
  end if;
  if private.punya_akses(v_kampung::uuid, 'baca') then
    return true;
  end if;
  if v_modul = 'tiket' and v_id ~ v_uuid then
    return coalesce(public.peran_tiket(v_id::uuid) in ('teknisi', 'penghuni'), false)
       and exists (select 1 from public.maintenance_tickets t
                   where t.id = v_id::uuid and t.kampung_id = v_kampung::uuid);
  end if;
  return false;
end;
$$;

create or replace function private.boleh_tulis_berkas_perawatan(p_nama text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uuid   constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_kampung text := split_part(p_nama, '/', 1);
  v_modul   text := split_part(p_nama, '/', 2);
  v_id      text := split_part(p_nama, '/', 3);
begin
  if v_kampung !~ v_uuid then
    return false;
  end if;
  if private.punya_akses(v_kampung::uuid, 'operasional') then
    return true;
  end if;
  if v_modul = 'tiket' and v_id ~ v_uuid then
    return coalesce(public.peran_tiket(v_id::uuid) in ('teknisi', 'penghuni'), false)
       and exists (select 1 from public.maintenance_tickets t
                   where t.id = v_id::uuid and t.kampung_id = v_kampung::uuid);
  end if;
  return false;
end;
$$;
revoke execute on function private.boleh_tulis_berkas_perawatan(text) from public, anon;
grant execute on function private.boleh_tulis_berkas_perawatan(text) to authenticated;

create or replace function public.pemilik_berkas_perawatan(p_nama text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_kampung text := split_part(p_nama, '/', 1);
begin
  if v_kampung !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return private.punya_akses(v_kampung::uuid, 'operasional');
end;
$$;

drop policy if exists perawatan_berkas_insert on storage.objects;
create policy perawatan_berkas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'perawatan' and private.boleh_tulis_berkas_perawatan(name));

drop policy if exists inventory_items_owner on public.inventory_items;
create policy inventory_items_select on public.inventory_items for select to authenticated
  using (private.punya_akses(kampung_id, 'baca'));
create policy inventory_items_insert on public.inventory_items for insert to authenticated
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy inventory_items_update on public.inventory_items for update to authenticated
  using (private.punya_akses(kampung_id, 'operasional'))
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy inventory_items_delete on public.inventory_items for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

drop policy if exists inventory_events_select on public.inventory_events;
drop policy if exists inventory_events_insert on public.inventory_events;
create policy inventory_events_select on public.inventory_events for select to authenticated
  using (private.punya_akses(kampung_id, 'baca'));
create policy inventory_events_insert on public.inventory_events for insert to authenticated
  with check (private.punya_akses(kampung_id, 'operasional') and jenis in ('perbaikan','catatan'));

drop policy if exists technicians_owner on public.technicians;
drop policy if exists technicians_self_select on public.technicians;
create policy technicians_select on public.technicians for select to authenticated
  using (private.punya_akses(kampung_id, 'baca') or profile_id = (select auth.uid()));
create policy technicians_insert on public.technicians for insert to authenticated
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy technicians_update on public.technicians for update to authenticated
  using (private.punya_akses(kampung_id, 'operasional'))
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy technicians_delete on public.technicians for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

drop policy if exists maintenance_schedules_owner on public.maintenance_schedules;
create policy maintenance_schedules_select on public.maintenance_schedules for select to authenticated
  using (private.punya_akses(kampung_id, 'baca'));
create policy maintenance_schedules_insert on public.maintenance_schedules for insert to authenticated
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy maintenance_schedules_update on public.maintenance_schedules for update to authenticated
  using (private.punya_akses(kampung_id, 'operasional'))
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy maintenance_schedules_delete on public.maintenance_schedules for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

drop policy if exists tickets_owner on public.maintenance_tickets;
drop policy if exists tickets_teknisi_select on public.maintenance_tickets;
drop policy if exists tickets_teknisi_update on public.maintenance_tickets;
drop policy if exists tickets_penghuni_select on public.maintenance_tickets;
drop policy if exists tickets_penghuni_insert on public.maintenance_tickets;
create policy tickets_select on public.maintenance_tickets for select to authenticated
  using (
    private.punya_akses(kampung_id, 'baca')
    or teknisi_id in (select public.my_technician_ids())
    or tenant_id in (select public.my_tenant_ids())
  );
create policy tickets_insert on public.maintenance_tickets for insert to authenticated
  with check (
    private.punya_akses(kampung_id, 'operasional')
    or (
      tenant_id in (select public.my_tenant_ids())
      and kampung_id in (select public.my_tenant_kampung_ids())
      and (room_id is null or room_id in (select public.my_room_ids()))
    )
  );
create policy tickets_update on public.maintenance_tickets for update to authenticated
  using (
    private.punya_akses(kampung_id, 'operasional')
    or teknisi_id in (select public.my_technician_ids())
  )
  with check (
    private.punya_akses(kampung_id, 'operasional')
    or teknisi_id in (select public.my_technician_ids())
  );
create policy tickets_delete on public.maintenance_tickets for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

drop policy if exists ticket_media_select on public.maintenance_ticket_media;
drop policy if exists ticket_media_insert on public.maintenance_ticket_media;
drop policy if exists ticket_media_delete_owner on public.maintenance_ticket_media;
create policy ticket_media_select on public.maintenance_ticket_media for select to authenticated
  using (private.punya_akses(kampung_id, 'baca') or public.peran_tiket(ticket_id) is not null);
create policy ticket_media_insert on public.maintenance_ticket_media for insert to authenticated
  with check (
    case public.peran_tiket(ticket_id)
      when 'pemilik'  then true
      when 'teknisi'  then jenis in ('foto','video','bukti_selesai')
      when 'penghuni' then jenis in ('foto','video')
      else false
    end
  );
create policy ticket_media_delete on public.maintenance_ticket_media for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

drop policy if exists ticket_events_select on public.maintenance_ticket_events;
create policy ticket_events_select on public.maintenance_ticket_events for select to authenticated
  using (private.punya_akses(kampung_id, 'baca') or public.peran_tiket(ticket_id) is not null);

drop policy if exists meter_tariffs_owner on public.meter_tariffs;
drop policy if exists meter_tariffs_penghuni_select on public.meter_tariffs;
create policy meter_tariffs_select on public.meter_tariffs for select to authenticated
  using (private.punya_akses(kampung_id, 'baca') or kampung_id in (select public.my_tenant_kampung_ids()));
create policy meter_tariffs_insert on public.meter_tariffs for insert to authenticated
  with check (private.punya_akses(kampung_id, 'keuangan'));
create policy meter_tariffs_update on public.meter_tariffs for update to authenticated
  using (private.punya_akses(kampung_id, 'keuangan'))
  with check (private.punya_akses(kampung_id, 'keuangan'));
create policy meter_tariffs_delete on public.meter_tariffs for delete to authenticated
  using (private.punya_akses(kampung_id, 'keuangan'));

drop policy if exists meter_readings_owner on public.meter_readings;
drop policy if exists meter_readings_penghuni_select on public.meter_readings;
create policy meter_readings_select on public.meter_readings for select to authenticated
  using (private.punya_akses(kampung_id, 'baca') or room_id in (select public.my_room_ids()));
create policy meter_readings_insert on public.meter_readings for insert to authenticated
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy meter_readings_update on public.meter_readings for update to authenticated
  using (private.punya_akses(kampung_id, 'operasional'))
  with check (private.punya_akses(kampung_id, 'operasional'));
create policy meter_readings_delete on public.meter_readings for delete to authenticated
  using (private.punya_akses(kampung_id, 'operasional'));

select public.pasang_audit('public.maintenance_tickets');
select public.pasang_audit('public.inventory_items');
select public.pasang_audit('public.meter_tariffs');
select public.pasang_audit('public.meter_readings');