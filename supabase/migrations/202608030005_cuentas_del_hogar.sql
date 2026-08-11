-- Cuentas del hogar separadas completamente de los trabajos de TEAL.
create table if not exists public.household_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('income','expense')),
  category text not null check (char_length(category) between 2 and 80),
  description text not null check (char_length(description) between 2 and 300),
  amount_cents bigint not null check (amount_cents > 0),
  transaction_date date not null,
  payment_method text not null check (payment_method in ('cash','transfer','deposit','card','other')),
  registered_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_transactions_date_idx
  on public.household_transactions(transaction_date desc,created_at desc);

alter table public.household_transactions enable row level security;

create policy household_read on public.household_transactions
  for select to authenticated using (public.is_active_user());
create policy household_insert on public.household_transactions
  for insert to authenticated with check (registered_by=auth.uid() and public.is_active_user());
create policy household_admin_update on public.household_transactions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy household_admin_delete on public.household_transactions
  for delete to authenticated using (public.is_admin());

create trigger household_transactions_updated before update on public.household_transactions
  for each row execute function public.set_updated_at();
create trigger household_transactions_audit after insert or update or delete on public.household_transactions
  for each row execute function public.write_audit_log();
