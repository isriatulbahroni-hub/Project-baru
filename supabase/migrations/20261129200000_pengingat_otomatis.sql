-- Pengingat tagihan otomatis (push dan email, gratis).
--  - push_subscriptions : perangkat penghuni yang mengaktifkan notifikasi push
--  - daftar_push()      : mendaftarkan perangkat (menimpa bila perangkat berganti akun)
--  - reminder_settings  : pengaturan per kos, default MATI sampai pemilik mengaktifkan
-- Pengiriman dilakukan Edge Function `kirim-pengingat` (service role) dan dicatat di reminder_logs
-- dengan kanal 'push' atau 'email'.

-- ---------------------------------------------------------------- push_subscriptions
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh_key  text not null,
  auth_key    text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);

create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_self on public.push_subscriptions for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create function public.daftar_push(
  p_endpoint   text,
  p_p256dh_key text,
  p_auth_key   text,
  p_user_agent text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Harus login untuk mengaktifkan notifikasi.';
  end if;

  insert into public.push_subscriptions (profile_id, endpoint, p256dh_key, auth_key, user_agent)
  values ((select auth.uid()), p_endpoint, p_p256dh_key, p_auth_key, p_user_agent)
  on conflict (endpoint) do update
    set profile_id = excluded.profile_id,
        p256dh_key = excluded.p256dh_key,
        auth_key   = excluded.auth_key,
        user_agent = excluded.user_agent;
end;
$$;

revoke all on function public.daftar_push(text, text, text, text) from public, anon;
grant execute on function public.daftar_push(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------- reminder_settings
-- hari_offset: selisih hari antara HARI INI dan jatuh tempo.
--   -3 = 3 hari sebelum jatuh tempo, 0 = hari jatuh tempo, 3 = 3 hari setelah jatuh tempo.
create table public.reminder_settings (
  kampung_id   uuid primary key references public.kampung (id) on delete cascade,
  aktif        boolean not null default false,
  hari_offset  integer[] not null default '{-3,0,3}',
  kirim_push   boolean not null default true,
  kirim_email  boolean not null default false,
  updated_at   timestamptz not null default now(),
  check (cardinality(hari_offset) between 1 and 7)
);

alter table public.reminder_settings enable row level security;

create policy reminder_settings_owner on public.reminder_settings for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
