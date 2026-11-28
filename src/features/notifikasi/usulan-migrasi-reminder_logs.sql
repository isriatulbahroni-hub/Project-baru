-- USULAN untuk Claude 2 (pemilik supabase/). Salin ke supabase/migrations/ dengan nama
-- berstempel waktu, mis. 20261129000000_reminder_logs.sql, lalu perbarui src/lib/types.ts.
-- Fitur Pengingat sudah siap memakai tabel ini; tanpanya riwayat disimpan lokal di perangkat.

create table public.reminder_logs (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  tenant_id   uuid not null,
  invoice_id  uuid,
  kanal       text not null default 'wa_me',   -- 'wa_me' sekarang; 'wa_api' nanti
  pesan       text not null,
  dikirim_oleh uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (tenant_id, kampung_id)  references public.tenants (id, kampung_id)  on delete cascade,
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete set null (invoice_id)
);

create index reminder_logs_kampung_waktu_idx on public.reminder_logs (kampung_id, created_at desc);
create index reminder_logs_tenant_idx on public.reminder_logs (tenant_id, created_at desc);

alter table public.reminder_logs enable row level security;

-- Hanya pemilik kampung yang membaca dan menulis riwayat pengingat.
create policy reminder_logs_owner on public.reminder_logs for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
