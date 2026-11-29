-- Ringkasan dasbor pengelola, dihitung di server (Claude 7).
-- Menggantikan penarikan data per 1000 baris dari klien.
--
-- SECURITY INVOKER: RLS tabel tetap berlaku bagi pemanggil; tanpa service role.
-- Hanya kampung yang boleh dikelola pemanggil yang dihitung (id lain diabaikan diam-diam).
-- Hanya memakai tabel inti (rooms, tenants, leases, invoices/v_tagihan, payments,
-- maintenance_requests, payment_proofs) supaya aman di database baru.
--
-- TODO setelah public.punya_akses (Claude 1) merge: ganti is_kampung_owner(k.id)
--   dengan punya_akses(k.id, array['pengelola','staf','auditor']).
-- Kolom yang belum ada datanya dikembalikan null: laba_bersih (Claude 4), tiket_terlambat (Claude 6).

create or replace function public.ringkasan_dasbor(p_kampung_ids uuid[])
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_ids   uuid[];
  v_hari  date := (now() at time zone 'Asia/Jakarta')::date;
  v_bulan date := date_trunc('month', now() at time zone 'Asia/Jakarta')::date;
  v_hasil jsonb;
begin
  select coalesce(array_agg(x.id), '{}')
    into v_ids
    from (
      select k.id
        from public.kampung k
       where k.id = any (coalesce(p_kampung_ids, '{}'))
         and public.is_kampung_owner(k.id)
       order by k.created_at
       limit 50
    ) x;

  if cardinality(v_ids) = 0 then
    return null;
  end if;

  select jsonb_build_object(
    'kampung_ids', to_jsonb(v_ids),
    'hari_ini', v_hari,
    'bulan', to_char(v_bulan, 'YYYY-MM'),

    -- Kamar. dihuni = terisi + checkout_terjadwal; dapat_dihuni = dihuni + kosong + dipesan/menunggu_checkin.
    'kamar', (
      select jsonb_build_object(
        'total', count(*),
        'terisi', count(*) filter (where r.status::text in ('terisi', 'checkout_terjadwal')),
        'kosong', count(*) filter (where r.status::text = 'kosong'),
        'dipesan', count(*) filter (where r.status::text in ('dipesan', 'menunggu_checkin')),
        'tidak_tersedia', count(*) filter (where r.status::text not in
          ('terisi', 'checkout_terjadwal', 'kosong', 'dipesan', 'menunggu_checkin'))
      )
      from public.rooms r
      where r.kampung_id = any (v_ids)
    ),

    'penghuni_aktif', (
      select count(*) from public.tenants t
       where t.kampung_id = any (v_ids) and t.status::text = 'aktif'
    ),

    -- Tagihan bulan berjalan (periode = tanggal 1 bulan ini), di luar yang dibatalkan.
    'ditagih_bulan_ini', (
      select coalesce(sum(v.jumlah), 0)::bigint from public.v_tagihan v
       where v.kampung_id = any (v_ids) and v.periode = v_bulan and v.status::text <> 'dibatalkan'
    ),
    'diterima_bulan_ini', (
      select coalesce(sum(v.dibayar), 0)::bigint from public.v_tagihan v
       where v.kampung_id = any (v_ids) and v.periode = v_bulan and v.status::text <> 'dibatalkan'
    ),

    -- Tunggakan = sisa semua tagihan telat (sama dengan fitur tagihan).
    'tunggakan_total', (
      select coalesce(sum(v.sisa), 0)::bigint from public.v_tagihan v
       where v.kampung_id = any (v_ids) and v.telat
    ),
    'jumlah_telat', (
      select count(*) from public.v_tagihan v where v.kampung_id = any (v_ids) and v.telat
    ),
    'telat', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.hari_telat desc, q.id), '[]'::jsonb)
      from (
        select v.id, v.kampung_id, v.tenant_id, t.nama as nama_penghuni, t.no_hp, ro.kode as kode_kamar,
               to_char(v.periode, 'YYYY-MM') as periode, v.sisa, v.jatuh_tempo,
               greatest(0, v_hari - v.jatuh_tempo) as hari_telat
          from public.v_tagihan v
          left join public.tenants t on t.id = v.tenant_id
          left join public.rooms ro on ro.id = t.room_id
         where v.kampung_id = any (v_ids) and v.telat
         order by v.jatuh_tempo, v.id
         limit 5
      ) q
    ),

    -- Kontrak aktif yang berakhir dalam 30 hari; hitungan per ambang 7/14/30 hari.
    'kontrak', (
      select jsonb_build_object(
        'h7',  count(*) filter (where l.tanggal_selesai <= v_hari + 7),
        'h14', count(*) filter (where l.tanggal_selesai <= v_hari + 14),
        'h30', count(*),
        'daftar', coalesce((
          select jsonb_agg(to_jsonb(q) order by q.tanggal_selesai, q.id)
          from (
            select l2.id, l2.kampung_id, t.nama as nama_penghuni, ro.kode as kode_kamar, l2.tanggal_selesai,
                   (l2.tanggal_selesai - v_hari) as sisa_hari
              from public.leases l2
              left join public.tenants t on t.id = l2.tenant_id
              left join public.rooms ro on ro.id = l2.room_id
             where l2.kampung_id = any (v_ids) and l2.status::text = 'aktif'
               and l2.tanggal_selesai between v_hari and v_hari + 30
             order by l2.tanggal_selesai, l2.id
             limit 5
          ) q
        ), '[]'::jsonb)
      )
      from public.leases l
      where l.kampung_id = any (v_ids) and l.status::text = 'aktif'
        and l.tanggal_selesai between v_hari and v_hari + 30
    ),

    'perbaikan_terbuka', (
      select count(*) from public.maintenance_requests m
       where m.kampung_id = any (v_ids) and m.status::text in ('baru', 'diproses')
    ),
    'perbaikan', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.urut desc, q.created_at desc), '[]'::jsonb)
      from (
        select m.id, m.kampung_id, m.judul, ro.kode as kode_kamar, m.prioritas, m.status, m.created_at,
               case m.prioritas::text when 'tinggi' then 3 when 'sedang' then 2 else 1 end as urut
          from public.maintenance_requests m
          left join public.rooms ro on ro.id = m.room_id
         where m.kampung_id = any (v_ids) and m.status::text in ('baru', 'diproses')
         order by case m.prioritas::text when 'tinggi' then 3 when 'sedang' then 2 else 1 end desc, m.created_at desc
         limit 3
      ) q
    ),

    -- Kamar kosong lama: kosong sejak kontrak terakhirnya berakhir (atau sejak kamar dibuat), >= 30 hari.
    'kamar_kosong_lama', (
      select jsonb_build_object(
        'jumlah', count(*),
        'daftar', coalesce(jsonb_agg(to_jsonb(q) order by q.hari_kosong desc, q.id) filter (where q.nomor <= 5), '[]'::jsonb)
      )
      from (
        select x.id, x.kampung_id, x.kode, x.hari_kosong,
               row_number() over (order by x.hari_kosong desc, x.id) as nomor
          from (
            select r.id, r.kampung_id, r.kode,
                   (v_hari - coalesce(
                      (select max(l.tanggal_selesai) from public.leases l
                        where l.room_id = r.id and l.status::text <> 'dibatalkan' and l.tanggal_selesai <= v_hari),
                      (r.created_at at time zone 'Asia/Jakarta')::date)) as hari_kosong
              from public.rooms r
             where r.kampung_id = any (v_ids) and r.status::text = 'kosong'
          ) x
         where x.hari_kosong >= 30
      ) q
    ),

    -- Bukti transfer menunggu persetujuan pengelola.
    'bukti_menunggu', (
      select jsonb_build_object(
        'jumlah', count(*),
        'daftar', coalesce(jsonb_agg(to_jsonb(q) order by q.created_at, q.id) filter (where q.nomor <= 5), '[]'::jsonb)
      )
      from (
        select b.id, b.kampung_id, t.nama as nama_penghuni, b.jumlah_klaim, b.created_at,
               row_number() over (order by b.created_at, b.id) as nomor
          from public.payment_proofs b
          left join public.tenants t on t.id = b.tenant_id
         where b.kampung_id = any (v_ids) and b.status::text = 'menunggu'
      ) q
    ),

    -- Pemasukan 6 bulan terakhir (payments.jumlah per bulan WIB), termasuk bulan berjalan.
    'tren', (
      select jsonb_agg(jsonb_build_object('bulan', to_char(m.bulan, 'YYYY-MM'), 'jumlah', coalesce(s.jumlah, 0)) order by m.bulan)
      from generate_series(v_bulan - interval '5 months', v_bulan, interval '1 month') as m(bulan)
      left join (
        select date_trunc('month', p.dibayar_pada at time zone 'Asia/Jakarta')::date as bulan, sum(p.jumlah)::bigint as jumlah
          from public.payments p
         where p.kampung_id = any (v_ids)
           and p.dibayar_pada >= ((v_bulan - interval '5 months')::timestamp at time zone 'Asia/Jakarta')
         group by 1
      ) s on s.bulan = m.bulan::date
    ),

    -- Aktivitas terbaru gabungan: pembayaran, laporan perbaikan, bukti transfer.
    'aktivitas', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.waktu desc), '[]'::jsonb)
      from (
        select * from (
          select 'pembayaran'::text as jenis, p.kampung_id, p.dibayar_pada as waktu,
                 p.jumlah::bigint as nominal, t.nama as nama, null::text as judul
            from public.payments p
            left join public.invoices i on i.id = p.invoice_id
            left join public.tenants t on t.id = i.tenant_id
           where p.kampung_id = any (v_ids)
          union all
          select 'perbaikan', m.kampung_id, m.created_at, null, t.nama, m.judul
            from public.maintenance_requests m
            left join public.tenants t on t.id = m.tenant_id
           where m.kampung_id = any (v_ids)
          union all
          select 'bukti', b.kampung_id, b.created_at, b.jumlah_klaim::bigint, t.nama, null
            from public.payment_proofs b
            left join public.tenants t on t.id = b.tenant_id
           where b.kampung_id = any (v_ids)
        ) u
        order by u.waktu desc
        limit 8
      ) q
    ),

    'laba_bersih', null,
    'tiket_terlambat', null
  ) into v_hasil;

  return v_hasil;
end;
$$;

revoke all on function public.ringkasan_dasbor(uuid[]) from public, anon;
grant execute on function public.ringkasan_dasbor(uuid[]) to authenticated;
