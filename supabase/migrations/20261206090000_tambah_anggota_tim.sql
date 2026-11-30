-- Menambah anggota tim lewat email. Pencarian email ke auth.users perlu hak lebih tinggi, jadi
-- ditaruh di schema private (tidak terekspos lewat /rest/v1/rpc). Fungsi yang dipanggil aplikasi
-- adalah SECURITY INVOKER: penyisipan ke kampung_members tetap lewat RLS (hanya pemilik).

create or replace function private.cari_profil_by_email(p_kampung uuid, p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.punya_akses(p_kampung, 'tim') then
    raise exception 'Hanya pemilik yang boleh menambah anggota tim';
  end if;

  return (
    select u.id
    from auth.users u
    where lower(u.email) = lower(btrim(p_email))
    limit 1
  );
end;
$$;

revoke execute on function private.cari_profil_by_email(uuid, text) from public, anon;
grant execute on function private.cari_profil_by_email(uuid, text) to authenticated;

create or replace function public.tambah_anggota_tim(p_kampung uuid, p_email text, p_peran text)
returns public.kampung_members
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profil uuid;
  v_baris  public.kampung_members;
begin
  if p_peran not in ('pengelola', 'staf', 'teknisi', 'auditor') then
    raise exception 'Peran tidak valid';
  end if;

  v_profil := private.cari_profil_by_email(p_kampung, p_email);
  if v_profil is null then
    raise exception 'Belum ada akun dengan email itu. Minta orangnya mendaftar dulu.';
  end if;

  insert into public.kampung_members (kampung_id, profile_id, peran, dibuat_oleh)
  values (p_kampung, v_profil, p_peran, (select auth.uid()))
  returning * into v_baris;

  return v_baris;
end;
$$;

revoke execute on function public.tambah_anggota_tim(uuid, text, text) from public, anon;
grant execute on function public.tambah_anggota_tim(uuid, text, text) to authenticated;
