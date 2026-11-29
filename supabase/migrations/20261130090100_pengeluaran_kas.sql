-- Claude 4 (keuangan): vendor, pengeluaran (+ hutang vendor), pemasukan lain, pengembalian uang (refund).
-- Nominal rupiah bilangan bulat (bigint). RLS: is_kampung_owner (TODO ganti punya_akses setelah Claude 1 merge).

-- ------------------------------------------------------------------ vendors
create table public.vendors (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  nama       text not null,
  no_hp      text,
  catatan    text,
  created_at timestamptz not null default now(),
  unique (id, kampung_id)
);
create index vendors_kampung_idx on public.vendors (kampung_id);

-- ----------------------------------------------------------------- expenses
create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  vendor_id   uuid,
  kategori    text not null check (kategori in
                ('listrik','air','internet','kebersihan','perawatan','gaji','pajak','perlengkapan','lainnya')),
  tanggal     date not null,
  jumlah      bigint not null check (jumlah > 0),
  keterangan  text,
  bukti_url   text,                -- path di bucket privat bukti-bayar (nota)
  jatuh_tempo date,                -- diisi untuk hutang vendor
  dibatalkan  boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (id, kampung_id),
  foreign key (vendor_id, kampung_id) references public.vendors (id, kampung_id) on delete set null (vendor_id)
);
create index expenses_kampung_tanggal_idx on public.expenses (kampung_id, tanggal desc);
create index expenses_vendor_idx on public.expenses (vendor_id) where vendor_id is not null;

-- Pembayaran pengeluaran. Pengeluaran tunai langsung = satu baris di sini; hutang = belum ada / baru sebagian.
create table public.expense_payments (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  expense_id uuid not null,
  jumlah     bigint not null check (jumlah > 0),
  tanggal    date not null,
  metode     public.metode_bayar not null default 'tunai',
  catatan    text,
  created_at timestamptz not null default now(),
  foreign key (expense_id, kampung_id) references public.expenses (id, kampung_id) on delete cascade
);
create index expense_payments_expense_idx on public.expense_payments (expense_id);
create index expense_payments_kampung_tanggal_idx on public.expense_payments (kampung_id, tanggal desc);

-- Pembayaran tidak boleh melebihi nilai pengeluaran.
create function public.jaga_bayar_pengeluaran()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nilai bigint;
  v_bayar bigint;
begin
  select jumlah into v_nilai from public.expenses where id = new.expense_id;
  select coalesce(sum(jumlah), 0) into v_bayar from public.expense_payments
    where expense_id = new.expense_id and id is distinct from new.id;
  if v_bayar + new.jumlah > v_nilai then
    raise exception 'Pembayaran melebihi nilai pengeluaran.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.jaga_bayar_pengeluaran() from public, anon, authenticated;
create trigger expense_payments_jaga before insert or update on public.expense_payments
  for each row execute function public.jaga_bayar_pengeluaran();

create view public.v_pengeluaran with (security_invoker = true) as
select e.*,
       coalesce(p.dibayar, 0)                         as dibayar,
       greatest(e.jumlah - coalesce(p.dibayar, 0), 0) as sisa_hutang,
       (not e.dibatalkan and e.jatuh_tempo is not null
          and coalesce(p.dibayar, 0) < e.jumlah
          and e.jatuh_tempo < (now() at time zone 'Asia/Jakarta')::date) as telat
from public.expenses e
left join lateral (select sum(jumlah)::bigint as dibayar
                   from public.expense_payments where expense_id = e.id) p on true;

-- -------------------------------------------------------------- other_income
create table public.other_income (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  kategori   text not null check (kategori in ('deposit_hangus','denda','laundry','parkir','lainnya')),
  tanggal    date not null,
  jumlah     bigint not null check (jumlah > 0),
  keterangan text,
  metode     public.metode_bayar not null default 'tunai',
  created_at timestamptz not null default now()
);
create index other_income_kampung_tanggal_idx on public.other_income (kampung_id, tanggal desc);

-- ------------------------------------------------------------------ refunds
-- Pengembalian uang ke penghuni. Hanya boleh sebesar kelebihan bayar (kredit) tagihan,
-- atau seluruh pembayaran bila tagihan dibatalkan. Status tagihan tetap ditentukan oleh payments.
create table public.refunds (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  invoice_id uuid not null,
  jumlah     bigint not null check (jumlah > 0),
  tanggal    date not null,
  metode     public.metode_bayar not null default 'transfer',
  alasan     text,
  created_at timestamptz not null default now(),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade
);
create index refunds_invoice_idx on public.refunds (invoice_id);
create index refunds_kampung_tanggal_idx on public.refunds (kampung_id, tanggal desc);

create function public.jaga_refund()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jumlah bigint;
  v_status public.status_tagihan;
  v_bayar  bigint;
  v_refund bigint;
  v_batas  bigint;
begin
  select jumlah, status into v_jumlah, v_status from public.invoices where id = new.invoice_id;
  select coalesce(sum(jumlah), 0) into v_bayar from public.payments where invoice_id = new.invoice_id;
  select coalesce(sum(jumlah), 0) into v_refund from public.refunds
    where invoice_id = new.invoice_id and id is distinct from new.id;
  v_batas := case when v_status = 'dibatalkan' then v_bayar else greatest(v_bayar - v_jumlah, 0) end;
  if v_refund + new.jumlah > v_batas then
    raise exception 'Pengembalian melebihi kelebihan bayar tagihan.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.jaga_refund() from public, anon, authenticated;
create trigger refunds_jaga before insert or update on public.refunds
  for each row execute function public.jaga_refund();

-- Tagihan dengan kredit/refund (view baru; v_tagihan milik skema dasar tidak diubah).
create view public.v_tagihan_keuangan with (security_invoker = true) as
select t.*,
       coalesce(r.refund, 0) as refund,
       greatest(t.dibayar - coalesce(r.refund, 0) - t.jumlah, 0) as kredit
from public.v_tagihan t
left join lateral (select sum(jumlah)::bigint as refund
                   from public.refunds where invoice_id = t.id) r on true;

-- ---------------------------------------------------------------------- RLS
alter table public.vendors          enable row level security;
alter table public.expenses         enable row level security;
alter table public.expense_payments enable row level security;
alter table public.other_income     enable row level security;
alter table public.refunds          enable row level security;

create policy vendors_owner on public.vendors for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy expenses_owner on public.expenses for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy expense_payments_owner on public.expense_payments for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy other_income_owner on public.other_income for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy refunds_owner on public.refunds for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy refunds_penghuni_select on public.refunds for select to authenticated
  using (invoice_id in (select i.id from public.invoices i
                        where i.tenant_id in (select public.my_tenant_ids())));

-- ---------------------------------------------------------------- audit
do $$
declare t text;
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    foreach t in array array['expenses','expense_payments','other_income','refunds'] loop
      perform public.pasang_audit(t);
    end loop;
  else
    raise notice 'public.pasang_audit belum ada: audit pengeluaran/refund belum dipasang.';
  end if;
end
$$;
