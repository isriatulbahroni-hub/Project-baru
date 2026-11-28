-- RLS ketat.
-- Pemilik: hanya kampung miliknya (kampung.owner_id = auth.uid()).
-- Penghuni: hanya data miliknya (tenants.profile_id = auth.uid()).

-- ---- fungsi bantu (security definer agar tidak rekursif lewat RLS)
create function public.is_kampung_owner(p_kampung uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.kampung k
    where k.id = p_kampung and k.owner_id = (select auth.uid())
  );
$$;

create function public.my_tenant_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select t.id from public.tenants t
  where t.profile_id = (select auth.uid());
$$;

create function public.my_tenant_kampung_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select t.kampung_id from public.tenants t
  where t.profile_id = (select auth.uid()) and t.status = 'aktif';
$$;

create function public.my_room_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select t.room_id from public.tenants t
  where t.profile_id = (select auth.uid()) and t.room_id is not null;
$$;

revoke all on function public.is_kampung_owner(uuid), public.my_tenant_ids(),
  public.my_tenant_kampung_ids(), public.my_room_ids() from public, anon;
grant execute on function public.is_kampung_owner(uuid), public.my_tenant_ids(),
  public.my_tenant_kampung_ids(), public.my_room_ids() to authenticated;

-- ---- aktifkan RLS
alter table public.profiles             enable row level security;
alter table public.kampung              enable row level security;
alter table public.rooms                enable row level security;
alter table public.tenants              enable row level security;
alter table public.leases               enable row level security;
alter table public.invoices             enable row level security;
alter table public.payments             enable row level security;
alter table public.maintenance_requests enable row level security;
alter table public.announcements        enable row level security;
alter table public.xp_events            enable row level security;

-- ---- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or id in (select t.profile_id from public.tenants t
              where t.profile_id is not null and public.is_kampung_owner(t.kampung_id))
  );
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (kampung_id is null
         or public.is_kampung_owner(kampung_id)
         or kampung_id in (select public.my_tenant_kampung_ids()))
  );

-- ---- kampung
create policy kampung_select on public.kampung for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select public.my_tenant_kampung_ids()));
create policy kampung_insert on public.kampung for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy kampung_update on public.kampung for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy kampung_delete on public.kampung for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---- rooms
create policy rooms_owner on public.rooms for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy rooms_penghuni_select on public.rooms for select to authenticated
  using (id in (select public.my_room_ids()));

-- ---- tenants
create policy tenants_owner on public.tenants for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy tenants_penghuni_select on public.tenants for select to authenticated
  using (profile_id = (select auth.uid()));

-- ---- leases
create policy leases_owner on public.leases for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy leases_penghuni_select on public.leases for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

-- ---- invoices
create policy invoices_owner on public.invoices for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy invoices_penghuni_select on public.invoices for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

-- ---- payments (dicatat pemilik; penghuni hanya membaca miliknya)
create policy payments_owner on public.payments for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy payments_penghuni_select on public.payments for select to authenticated
  using (invoice_id in (select i.id from public.invoices i
                        where i.tenant_id in (select public.my_tenant_ids())));

-- ---- maintenance_requests
create policy maintenance_owner on public.maintenance_requests for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy maintenance_penghuni_select on public.maintenance_requests for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));
create policy maintenance_penghuni_insert on public.maintenance_requests for insert to authenticated
  with check (tenant_id in (select public.my_tenant_ids()) and status = 'baru');
create policy maintenance_penghuni_update on public.maintenance_requests for update to authenticated
  using (tenant_id in (select public.my_tenant_ids()) and status = 'baru')
  with check (tenant_id in (select public.my_tenant_ids()) and status = 'baru');

-- ---- announcements (penghuni aktif membaca pengumuman kampungnya)
create policy announcements_owner on public.announcements for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy announcements_penghuni_select on public.announcements for select to authenticated
  using (kampung_id in (select public.my_tenant_kampung_ids()));

-- ---- xp_events (hanya pemilik / server yang menulis; pengguna membaca miliknya)
create policy xp_owner on public.xp_events for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy xp_self_select on public.xp_events for select to authenticated
  using (profile_id = (select auth.uid()));
