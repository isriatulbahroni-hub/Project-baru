-- Perbaikan keamanan & performa.
-- CATATAN: migrasi ini SUDAH diterapkan langsung ke database kampung-master (tercatat di
-- supabase_migrations dengan nama perbaikan_keamanan_performa). File ini hanya mencatatnya di repo
-- supaya riwayat migrasi lengkap; seluruh isinya idempoten sehingga aman dijalankan ulang.

-- 1) Fungsi trigger tidak perlu bisa dipanggil siapa pun lewat /rest/v1/rpc.
revoke execute on function public.harga_periode_audit() from public, anon, authenticated;
revoke execute on function public.rooms_catat_perubahan() from public, anon, authenticated;

-- 2) Indeks unik (id, kampung_id) yang tidak dipakai lagi.
drop index if exists public.leases_id_kampung_uq, public.rooms_id_kampung_uq, public.tenants_id_kampung_uq;

-- 3) Indeks penutup untuk setiap foreign key di schema public yang belum punya indeks
--    (kolom FK di posisi awal indeks). Nama indeks: left(conname, 58) || '_idx'.
do $$
declare
  r record;
  kolom text;
begin
  for r in
    select c.conname, c.conrelid, c.conkey
    from pg_constraint c
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and not exists (
        select 1
        from pg_index i
        where i.indrelid = c.conrelid
          and i.indisvalid
          and i.indpred is null
          and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey
      )
  loop
    select string_agg(quote_ident(a.attname), ', ' order by k.ord)
      into kolom
    from unnest(r.conkey) with ordinality as k(attnum, ord)
    join pg_attribute a on a.attrelid = r.conrelid and a.attnum = k.attnum;

    execute format(
      'create index if not exists %I on %s (%s)',
      left(r.conname, 58) || '_idx', r.conrelid::regclass, kolom
    );
  end loop;
end
$$;
