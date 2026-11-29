-- Claude 6 (perawatan-aset): tiket otomatis dari jadwal preventif + bucket Storage privat 'perawatan'.
-- Path berkas: <kampung_id>/tiket/<tiket_id>/<berkas>, <kampung_id>/meter/<kamar_id>/<berkas>,
--              <kampung_id>/inventaris/<barang_id>/<berkas>. Folder pertama = kampung_id.

-- ------------------------------------------------ tiket dari jadwal preventif
-- Membuat tiket (status 'dijadwalkan') untuk semua jadwal aktif yang jatuh tempo dalam p_dalam_hari ke depan,
-- lalu memajukan tanggal 'berikutnya'. Tidak berjalan otomatis: dipanggil pemilik dari aplikasi.
-- SECURITY INVOKER: RLS tetap berlaku (hanya pemilik yang lolos).
create function public.buat_tiket_dari_jadwal(p_kampung uuid, p_dalam_hari integer default 0)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  s       record;
  v_hari  date := (now() at time zone 'Asia/Jakarta')::date;
  v_n     integer := 0;
  v_loncat integer;
begin
  if not public.is_kampung_owner(p_kampung) then
    raise exception 'Hanya pemilik yang dapat membuat tiket dari jadwal.' using errcode = '42501';
  end if;
  if p_dalam_hari < 0 or p_dalam_hari > 60 then
    raise exception 'Rentang hari tidak valid.' using errcode = 'check_violation';
  end if;

  for s in
    select * from public.maintenance_schedules
    where kampung_id = p_kampung and aktif and berikutnya <= v_hari + p_dalam_hari
    order by berikutnya
    for update
  loop
    insert into public.maintenance_tickets
      (kampung_id, sumber, schedule_id, room_id, kategori, judul, deskripsi, urgensi, status,
       teknisi_id, vendor_id, estimasi_biaya, jadwal_mulai)
    values
      (s.kampung_id, 'preventif', s.id, s.room_id, s.kategori, s.judul, s.catatan, 'rendah', 'dijadwalkan',
       s.teknisi_id, s.vendor_id, s.estimasi_biaya,
       (s.berikutnya::timestamp + interval '9 hours') at time zone 'Asia/Jakarta');

    -- maju ke tanggal pertama setelah hari ini (mengejar jadwal yang tertinggal tanpa membuat tiket berlipat)
    v_loncat := greatest(1, floor((v_hari - s.berikutnya)::numeric / s.interval_hari)::integer + 1);
    update public.maintenance_schedules
    set berikutnya = s.berikutnya + s.interval_hari * v_loncat,
        terakhir_tiket = v_hari
    where id = s.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.buat_tiket_dari_jadwal(uuid, integer) from public, anon;
grant execute on function public.buat_tiket_dari_jadwal(uuid, integer) to authenticated;

-- ----------------------------------------------------------- Storage privat
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'perawatan', 'perawatan', false, 52428800,
  array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do nothing;

create function public.pemilik_berkas_perawatan(p_nama text)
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
  return public.is_kampung_owner(v_kampung::uuid);
end;
$$;

-- Pemilik: semua berkas kampungnya. Teknisi/penghuni: hanya berkas tiket miliknya.
create function public.boleh_berkas_perawatan(p_nama text)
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
  if public.is_kampung_owner(v_kampung::uuid) then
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

revoke all on function public.pemilik_berkas_perawatan(text), public.boleh_berkas_perawatan(text) from public, anon;
grant execute on function public.pemilik_berkas_perawatan(text), public.boleh_berkas_perawatan(text) to authenticated;

create policy perawatan_berkas_select on storage.objects for select to authenticated
  using (bucket_id = 'perawatan' and public.boleh_berkas_perawatan(name));
create policy perawatan_berkas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'perawatan' and public.boleh_berkas_perawatan(name));
create policy perawatan_berkas_pemilik_ubah on storage.objects for update to authenticated
  using (bucket_id = 'perawatan' and public.pemilik_berkas_perawatan(name))
  with check (bucket_id = 'perawatan' and public.pemilik_berkas_perawatan(name));
create policy perawatan_berkas_pemilik_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'perawatan' and public.pemilik_berkas_perawatan(name));
