-- Trabajadores y valores de mano de obra asociados a cada trabajo.
create table if not exists public.job_labor (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  worker_name text not null check (char_length(worker_name) between 2 and 160),
  work_description text,
  agreed_amount_cents bigint not null check (agreed_amount_cents>0),
  agreed_on date not null,
  status text not null default 'pending' check (status in ('pending','paid')),
  paid_on date,
  payment_method text check (payment_method in ('cash','transfer','deposit','check','other')),
  expense_id uuid unique references public.expense_transactions(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status='pending' and paid_on is null and payment_method is null and expense_id is null)
      or (status='paid' and paid_on is not null and payment_method is not null and expense_id is not null))
);

create index if not exists job_labor_job_status_idx on public.job_labor(job_id,status,agreed_on);
alter table public.job_labor enable row level security;

create policy job_labor_read on public.job_labor
  for select to authenticated using (public.is_active_user());
create policy job_labor_admin on public.job_labor
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create trigger job_labor_updated before update on public.job_labor
  for each row execute function public.set_updated_at();
create trigger job_labor_audit after insert or update or delete on public.job_labor
  for each row execute function public.write_audit_log();

create or replace function public.add_job_labor(
  p_job_id uuid,p_worker_name text,p_work_description text,p_amount_cents bigint,
  p_agreed_on date,p_paid boolean,p_paid_on date,p_payment_method text
) returns uuid language plpgsql security definer set search_path=public as $$
declare
  new_labor_id uuid;
  new_expense_id uuid;
  labor_category_id uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if coalesce(char_length(trim(p_worker_name)),0) not between 2 and 160
     or p_amount_cents<=0 or p_agreed_on is null
     or (p_paid and (p_paid_on is null or p_payment_method not in ('cash','transfer','deposit','check','other'))) then
    raise exception 'invalid labor';
  end if;
  if not exists(select 1 from public.jobs where id=p_job_id and archived_at is null) then
    raise exception 'job unavailable';
  end if;

  insert into public.job_labor(job_id,worker_name,work_description,agreed_amount_cents,agreed_on,created_by)
  values(p_job_id,trim(p_worker_name),nullif(trim(p_work_description),''),p_amount_cents,p_agreed_on,auth.uid())
  returning id into new_labor_id;

  if p_paid then
    select id into labor_category_id from public.expense_categories where name='Mano de obra' limit 1;
    if labor_category_id is null then raise exception 'labor category unavailable'; end if;
    insert into public.expense_transactions(
      job_id,category_id,transaction_date,description,amount_cents,payment_method,
      spent_by,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at
    ) values (
      p_job_id,labor_category_id,p_paid_on,
      'Pago a '||trim(p_worker_name)||coalesce(' - '||nullif(trim(p_work_description),''),''),
      p_amount_cents,p_payment_method,auth.uid(),auth.uid(),'confirmed','manual',
      'job-labor:'||new_labor_id,auth.uid(),now()
    ) returning id into new_expense_id;
    update public.job_labor set status='paid',paid_on=p_paid_on,payment_method=p_payment_method,expense_id=new_expense_id where id=new_labor_id;
  end if;
  return new_labor_id;
end $$;

create or replace function public.pay_job_labor(
  p_job_id uuid,p_labor_id uuid,p_paid_on date,p_payment_method text
) returns uuid language plpgsql security definer set search_path=public as $$
declare
  labor_row public.job_labor%rowtype;
  labor_category_id uuid;
  new_expense_id uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if p_paid_on is null or p_payment_method not in ('cash','transfer','deposit','check','other') then raise exception 'invalid payment'; end if;
  select * into labor_row from public.job_labor where id=p_labor_id and job_id=p_job_id for update;
  if labor_row.id is null or labor_row.status<>'pending' then raise exception 'labor unavailable'; end if;
  select id into labor_category_id from public.expense_categories where name='Mano de obra' limit 1;
  if labor_category_id is null then raise exception 'labor category unavailable'; end if;
  insert into public.expense_transactions(
    job_id,category_id,transaction_date,description,amount_cents,payment_method,
    spent_by,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at
  ) values (
    p_job_id,labor_category_id,p_paid_on,
    'Pago a '||labor_row.worker_name||coalesce(' - '||labor_row.work_description,''),
    labor_row.agreed_amount_cents,p_payment_method,auth.uid(),auth.uid(),'confirmed','manual',
    'job-labor:'||labor_row.id,auth.uid(),now()
  ) returning id into new_expense_id;
  update public.job_labor set status='paid',paid_on=p_paid_on,payment_method=p_payment_method,expense_id=new_expense_id where id=p_labor_id;
  return new_expense_id;
end $$;

create or replace function public.delete_pending_job_labor(p_job_id uuid,p_labor_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare deleted_id uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  delete from public.job_labor where id=p_labor_id and job_id=p_job_id and status='pending' returning id into deleted_id;
  if deleted_id is null then raise exception 'pending labor unavailable'; end if;
end $$;

revoke all on function public.add_job_labor(uuid,text,text,bigint,date,boolean,date,text) from public;
grant execute on function public.add_job_labor(uuid,text,text,bigint,date,boolean,date,text) to authenticated;
revoke all on function public.pay_job_labor(uuid,uuid,date,text) from public;
grant execute on function public.pay_job_labor(uuid,uuid,date,text) to authenticated;
revoke all on function public.delete_pending_job_labor(uuid,uuid) from public;
grant execute on function public.delete_pending_job_labor(uuid,uuid) to authenticated;
notify pgrst, 'reload schema';
