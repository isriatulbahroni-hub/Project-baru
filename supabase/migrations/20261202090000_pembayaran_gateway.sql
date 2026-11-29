-- Pembayaran online (payment gateway Midtrans): transaksi, log webhook, kwitansi digital.
-- Prinsip: LUNAS hanya ditentukan server. Alurnya: webhook gateway (tanda tangan diverifikasi + status
-- dicek ulang ke API gateway) -> catat_pembayaran_gateway() -> baris di payments -> trigger
-- sinkron_status_tagihan menghitung status tagihan. Penghuni tidak punya hak tulis ke tabel mana pun di sini.
-- Konvensi: id uuid, kampung_id, created_at, RLS aktif, nominal rupiah bigint (bilangan bulat).
-- Hak akses sementara memakai is_kampung_owner; ganti ke punya_akses() setelah PR claude-1/peran-audit digabung.

-- ---------------------------------------------------------------- gateway_transactions
create table public.gateway_transactions (
  id                uuid primary key default gen_random_uuid(),
  kampung_id        uuid not null references public.kampung (id) on delete cascade,
  invoice_id        uuid not null,
  provider          text not null default 'midtrans',
  mode              text not null check (mode in ('sandbox', 'production')),
  order_id          text not null unique,
  kanal             text not null check (kanal in ('qris', 'virtual_account')),
  bank              text check (bank in ('bca', 'bni', 'bri', 'permata', 'cimb')),
  jumlah            bigint not null check (jumlah > 0),
  status            text not null default 'menunggu'
                    check (status in ('menunggu', 'berhasil', 'gagal', 'kedaluwarsa', 'dibatalkan')),
  gateway_trx_id    text,
  kode_bayar        text,
  url_qr            text,
  kedaluwarsa_pada  timestamptz,
  diselesaikan_pada timestamptz,
  hasil             text check (hasil in ('dicatat', 'kelebihan_bayar', 'tagihan_tidak_aktif', 'jumlah_tidak_cocok')),
  payment_id        uuid unique references public.payments (id) on delete set null,
  dibuat_oleh       uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (kanal <> 'virtual_account' or bank is not null),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade
);

create index gateway_tx_kampung_waktu_idx on public.gateway_transactions (kampung_id, created_at desc);
create index gateway_tx_invoice_idx       on public.gateway_transactions (invoice_id);
create index gateway_tx_menunggu_idx      on public.gateway_transactions (kampung_id, kedaluwarsa_pada) where status = 'menunggu';

create function public.gateway_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger gateway_tx_updated_at
  before update on public.gateway_transactions
  for each row execute function public.gateway_set_updated_at();

alter table public.gateway_transactions enable row level security;

create policy gateway_tx_owner_select on public.gateway_transactions for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy gateway_tx_penghuni_select on public.gateway_transactions for select to authenticated
  using (invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids())));

-- Tidak ada kebijakan tulis: hanya service_role (Edge Function) yang menulis.
revoke all on table public.gateway_transactions from anon, authenticated;
grant select on table public.gateway_transactions to authenticated;

-- ---------------------------------------------------------------- gateway_events (log webhook)
-- Hanya kolom yang perlu untuk audit; TIDAK menyimpan data penghuni. Panggilan ganda dari gateway
-- (retry) menaikkan jumlah_diterima pada baris yang sama.
create table public.gateway_events (
  id                 uuid primary key default gen_random_uuid(),
  kampung_id         uuid references public.kampung (id) on delete cascade, -- null: order tidak dikenal / tanda tangan salah
  provider           text not null default 'midtrans',
  order_id           text,
  event_key          text not null unique,
  status_gateway     text,
  status_code        text,
  payment_type       text,
  gross_amount       text,
  tanda_tangan_valid boolean not null,
  hasil              text,
  jumlah_diterima    integer not null default 1,
  created_at         timestamptz not null default now(),
  terakhir_diterima  timestamptz not null default now()
);

create index gateway_events_kampung_idx on public.gateway_events (kampung_id, created_at desc) where kampung_id is not null;

alter table public.gateway_events enable row level security;
create policy gateway_events_owner_select on public.gateway_events for select to authenticated
  using (kampung_id is not null and public.is_kampung_owner(kampung_id));
revoke all on table public.gateway_events from anon, authenticated;
grant select on table public.gateway_events to authenticated;

-- ---------------------------------------------------------------- kwitansi
create table public.kwitansi (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  invoice_id   uuid not null,
  nomor        text not null,
  jumlah_total bigint not null check (jumlah_total >= 0),
  file_path    text not null,
  created_at   timestamptz not null default now(),
  unique (invoice_id),
  unique (kampung_id, nomor),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade
);

alter table public.kwitansi enable row level security;
create policy kwitansi_owner_select on public.kwitansi for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy kwitansi_penghuni_select on public.kwitansi for select to authenticated
  using (invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids())));
revoke all on table public.kwitansi from anon, authenticated;
grant select on table public.kwitansi to authenticated;

-- Bucket privat. Path: <kampung_id>/<invoice_id>.pdf. Hanya service_role yang menulis.
insert into storage.buckets (id, name, public)
values ('kwitansi', 'kwitansi', false)
on conflict (id) do nothing;

create policy kwitansi_pemilik_baca on storage.objects for select to authenticated
  using (
    bucket_id = 'kwitansi'
    and public.is_kampung_owner(((storage.foldername(name))[1])::uuid)
  );
create policy kwitansi_penghuni_baca on storage.objects for select to authenticated
  using (
    bucket_id = 'kwitansi'
    and exists (
      select 1 from public.kwitansi k
      where k.file_path = name
        and k.invoice_id in (select i.id from public.invoices i where i.tenant_id in (select public.my_tenant_ids()))
    )
  );

-- ---------------------------------------------------------------- fungsi inti webhook (hanya service_role)
-- Idempotent: baris transaksi dikunci (for update), jadi callback ganda/paralel diproses berurutan dan
-- yang kedua melihat diselesaikan_pada terisi lalu keluar tanpa mencatat apa pun. payment_id unik sebagai
-- pagar kedua. Status tagihan TIDAK diubah di sini: trigger payments_sinkron_status yang menghitungnya.
create function public.catat_pembayaran_gateway(
  p_order_id       text,
  p_status         text,
  p_gateway_trx_id text,
  p_jumlah_dibayar bigint,
  p_waktu          timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t          public.gateway_transactions%rowtype;
  v_inv      public.invoices%rowtype;
  v_sisa     bigint;
  v_bayar    uuid;
  v_hasil    text;
  v_lunas    boolean;
begin
  if p_status not in ('menunggu', 'berhasil', 'gagal', 'kedaluwarsa', 'dibatalkan') then
    raise exception 'Status tidak dikenal.';
  end if;

  select * into t from public.gateway_transactions where order_id = p_order_id for update;
  if not found then
    return jsonb_build_object('hasil', 'tidak_dikenal');
  end if;

  if t.diselesaikan_pada is not null then
    return jsonb_build_object('hasil', 'duplikat', 'invoice_id', t.invoice_id, 'kampung_id', t.kampung_id, 'lunas', false);
  end if;

  if p_status <> 'berhasil' then
    if t.status = 'menunggu' and p_status <> 'menunggu' then
      update public.gateway_transactions
         set status = p_status, gateway_trx_id = coalesce(p_gateway_trx_id, gateway_trx_id)
       where id = t.id;
    end if;
    return jsonb_build_object('hasil', 'status_diperbarui', 'status', p_status,
                              'invoice_id', t.invoice_id, 'kampung_id', t.kampung_id, 'lunas', false);
  end if;

  -- Dana masuk. Kunci tagihan agar dua transaksi untuk tagihan yang sama tidak saling melewati sisa.
  select * into v_inv from public.invoices where id = t.invoice_id for update;

  if p_jumlah_dibayar is distinct from t.jumlah then
    v_hasil := 'jumlah_tidak_cocok';
  elsif v_inv.status = 'dibatalkan' then
    v_hasil := 'tagihan_tidak_aktif';
  else
    select greatest(v_inv.jumlah - coalesce(sum(p.jumlah), 0), 0) into v_sisa
      from public.payments p where p.invoice_id = t.invoice_id;
    if v_sisa < t.jumlah then
      v_hasil := 'kelebihan_bayar';
    else
      insert into public.payments (kampung_id, invoice_id, jumlah, metode, dibayar_pada, catatan)
      values (
        t.kampung_id, t.invoice_id, t.jumlah,
        case t.kanal when 'qris' then 'qris'::public.metode_bayar else 'transfer'::public.metode_bayar end,
        least(coalesce(p_waktu, now()), now()),
        left('Pembayaran online Midtrans ' || t.order_id
             || case when t.mode = 'sandbox' then ' [UJI SANDBOX]' else '' end, 200)
      )
      returning id into v_bayar;
      v_hasil := 'dicatat';
    end if;
  end if;

  update public.gateway_transactions
     set status = 'berhasil',
         gateway_trx_id = coalesce(p_gateway_trx_id, gateway_trx_id),
         diselesaikan_pada = now(),
         hasil = v_hasil,
         payment_id = v_bayar
   where id = t.id;

  select (i.status = 'lunas') into v_lunas from public.invoices i where i.id = t.invoice_id;

  return jsonb_build_object('hasil', v_hasil, 'invoice_id', t.invoice_id, 'kampung_id', t.kampung_id,
                            'lunas', coalesce(v_lunas, false), 'sandbox', t.mode = 'sandbox');
end;
$$;

create function public.catat_event_gateway(
  p_kampung        uuid,
  p_order_id       text,
  p_event_key      text,
  p_status_gateway text,
  p_status_code    text,
  p_payment_type   text,
  p_gross_amount   text,
  p_valid          boolean,
  p_hasil          text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.gateway_events
    (kampung_id, order_id, event_key, status_gateway, status_code, payment_type, gross_amount, tanda_tangan_valid, hasil)
  values
    (p_kampung, left(p_order_id, 80), left(p_event_key, 200), left(p_status_gateway, 40), left(p_status_code, 10),
     left(p_payment_type, 40), left(p_gross_amount, 30), p_valid, left(p_hasil, 40))
  on conflict (event_key) do update
    set jumlah_diterima = public.gateway_events.jumlah_diterima + 1,
        terakhir_diterima = now(),
        hasil = excluded.hasil;
$$;

revoke all on function public.catat_pembayaran_gateway(text, text, text, bigint, timestamptz) from public, anon, authenticated;
revoke all on function public.catat_event_gateway(uuid, text, text, text, text, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.catat_pembayaran_gateway(text, text, text, bigint, timestamptz) to service_role;
grant execute on function public.catat_event_gateway(uuid, text, text, text, text, text, text, boolean, text) to service_role;

-- ---------------------------------------------------------------- rekonsiliasi
-- Transaksi gateway vs pembayaran tercatat. security_invoker: RLS pemanggil berlaku.
create view public.v_rekonsiliasi_gateway
with (security_invoker = true) as
select
  x.*,
  (x.status_rekon in ('berhasil_tanpa_pembayaran', 'jumlah_beda', 'pembayaran_tanpa_dana', 'perlu_cek_status')) as bermasalah
from (
  select
    g.id, g.kampung_id, g.invoice_id, g.order_id, g.mode, g.kanal, g.bank, g.jumlah, g.status, g.hasil,
    g.payment_id, p.jumlah as jumlah_pembayaran, g.created_at, g.kedaluwarsa_pada, g.diselesaikan_pada,
    tn.nama as nama_penghuni, inv.periode,
    case
      when g.status = 'berhasil' and g.payment_id is null then 'berhasil_tanpa_pembayaran'
      when g.status = 'berhasil' and p.jumlah is distinct from g.jumlah then 'jumlah_beda'
      when g.status <> 'berhasil' and g.payment_id is not null then 'pembayaran_tanpa_dana'
      when g.status = 'menunggu' and g.kedaluwarsa_pada < now() then 'perlu_cek_status'
      when g.status = 'berhasil' then 'cocok'
      when g.status = 'menunggu' then 'menunggu'
      else 'tidak_dibayar'
    end as status_rekon
  from public.gateway_transactions g
  left join public.payments p on p.id = g.payment_id
  left join public.invoices inv on inv.id = g.invoice_id
  left join public.tenants tn on tn.id = inv.tenant_id
) x;

-- ---------------------------------------------------------------- audit (Claude 1)
-- pasang_audit dibuat Claude 1 (PR claude-1/peran-audit). Bila sudah ada saat migrasi ini jalan, pasang sekarang;
-- bila belum, jalankan manual setelah PR itu digabung:
--   select public.pasang_audit('gateway_transactions'); select public.pasang_audit('kwitansi');
do $$
begin
  if to_regproc('public.pasang_audit') is not null then
    execute format('select public.pasang_audit(%L)', 'gateway_transactions');
    execute format('select public.pasang_audit(%L)', 'kwitansi');
  end if;
end;
$$;
