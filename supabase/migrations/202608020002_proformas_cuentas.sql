-- Proformas, cuentas por pagar y calendario de cobros de TEAL Metalmecánica.
create type public.quote_status as enum ('draft','sent','approved','rejected','expired');
create type public.account_status as enum ('pending','partial','paid','cancelled');

create table public.quotes (
  id uuid primary key default gen_random_uuid(), quote_number text not null unique,
  client_id uuid not null references public.clients(id), job_id uuid references public.jobs(id),
  title text not null check (char_length(title) between 2 and 180), issue_date date not null,
  valid_until date not null check (valid_until >= issue_date), status public.quote_status not null default 'draft',
  notes text, terms text, subtotal_cents bigint not null check (subtotal_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0), total_cents bigint not null check (total_cents >= 0),
  created_by uuid not null references public.profiles(id), updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.quote_items (
  id uuid primary key default gen_random_uuid(), quote_id uuid not null references public.quotes(id) on delete cascade,
  position smallint not null check (position > 0), description text not null check (char_length(description) between 2 and 300),
  quantity numeric(14,3) not null check (quantity > 0), unit text not null,
  unit_price_cents bigint not null check (unit_price_cents >= 0), total_cents bigint not null check (total_cents >= 0),
  created_at timestamptz not null default now(), unique(quote_id,position)
);
create table public.payable_accounts (
  id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id),
  supplier_id uuid references public.suppliers(id), supplier_name text not null,
  description text not null, reference text, issue_date date not null, due_date date not null check (due_date >= issue_date),
  amount_cents bigint not null check (amount_cents > 0), paid_cents bigint not null default 0 check (paid_cents between 0 and amount_cents),
  status public.account_status not null default 'pending', created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.receivable_schedules (
  id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id),
  description text not null, reference text, issue_date date not null, due_date date not null check (due_date >= issue_date),
  amount_cents bigint not null check (amount_cents > 0), paid_cents bigint not null default 0 check (paid_cents between 0 and amount_cents),
  status public.account_status not null default 'pending', created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create index quotes_client_date_idx on public.quotes(client_id,issue_date desc);
create index quote_items_quote_idx on public.quote_items(quote_id,position);
create index payable_due_idx on public.payable_accounts(status,due_date);
create index receivable_due_idx on public.receivable_schedules(status,due_date);
create trigger quotes_updated before update on public.quotes for each row execute function public.set_updated_at();
create trigger payable_accounts_updated before update on public.payable_accounts for each row execute function public.set_updated_at();
create trigger receivable_schedules_updated before update on public.receivable_schedules for each row execute function public.set_updated_at();
create trigger quotes_audit after insert or update or delete on public.quotes for each row execute function public.write_audit_log();
create trigger quote_items_audit after insert or update or delete on public.quote_items for each row execute function public.write_audit_log();
create trigger payable_accounts_audit after insert or update or delete on public.payable_accounts for each row execute function public.write_audit_log();
create trigger receivable_schedules_audit after insert or update or delete on public.receivable_schedules for each row execute function public.write_audit_log();

alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.payable_accounts enable row level security;
alter table public.receivable_schedules enable row level security;
create policy quotes_read on public.quotes for select to authenticated using (public.is_active_user());
create policy quotes_admin on public.quotes for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy quote_items_read on public.quote_items for select to authenticated using (public.is_active_user());
create policy quote_items_admin on public.quote_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy payables_read on public.payable_accounts for select to authenticated using (public.is_active_user());
create policy payables_admin on public.payable_accounts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy receivables_read on public.receivable_schedules for select to authenticated using (public.is_active_user());
create policy receivables_admin on public.receivable_schedules for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.settle_business_account(p_kind text,p_account_id uuid,p_date date,p_payment_method text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare remaining bigint; account_job uuid; account_description text; account_reference text; category_uuid uuid; movement_uuid uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if p_kind not in ('payable','receivable') or p_payment_method not in ('cash','transfer','deposit','check','other') then raise exception 'invalid settlement'; end if;
  if p_kind='payable' then
    select job_id,description,reference,amount_cents-paid_cents into account_job,account_description,account_reference,remaining from public.payable_accounts where id=p_account_id and status not in ('paid','cancelled') for update;
    if remaining is null or remaining<=0 then raise exception 'account unavailable'; end if;
    select id into category_uuid from public.expense_categories where name='Otros' limit 1;
    insert into public.expense_transactions(job_id,category_id,transaction_date,description,amount_cents,payment_method,spent_by,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at)
    values(account_job,category_uuid,p_date,account_description||coalesce(' · '||account_reference,''),remaining,p_payment_method,auth.uid(),auth.uid(),'confirmed','manual','settle:payable:'||p_account_id,auth.uid(),now()) returning id into movement_uuid;
    update public.payable_accounts set paid_cents=amount_cents,status='paid',updated_by=auth.uid() where id=p_account_id;
  else
    select job_id,description,reference,amount_cents-paid_cents into account_job,account_description,account_reference,remaining from public.receivable_schedules where id=p_account_id and status not in ('paid','cancelled') for update;
    if remaining is null or remaining<=0 then raise exception 'account unavailable'; end if;
    insert into public.income_transactions(job_id,transaction_date,amount_cents,income_type,payment_method,reference,description,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at)
    values(account_job,p_date,remaining,'installment',p_payment_method,account_reference,account_description,auth.uid(),'confirmed','manual','settle:receivable:'||p_account_id,auth.uid(),now()) returning id into movement_uuid;
    update public.receivable_schedules set paid_cents=amount_cents,status='paid',updated_by=auth.uid() where id=p_account_id;
  end if;
  return jsonb_build_object('movementId',movement_uuid,'amountCents',remaining);
end $$;
revoke all on function public.settle_business_account(text,uuid,date,text) from public;
grant execute on function public.settle_business_account(text,uuid,date,text) to authenticated;
