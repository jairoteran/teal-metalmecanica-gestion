-- Trabajos adicionales solicitados por el cliente después del acuerdo inicial.
create table if not exists public.job_extras (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  description text not null check (char_length(description) between 2 and 300),
  amount_cents bigint not null check (amount_cents > 0),
  extra_date date not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_extras_job_date_idx
  on public.job_extras(job_id,extra_date,created_at);

alter table public.job_extras enable row level security;

create policy job_extras_read on public.job_extras
  for select to authenticated using (public.is_active_user());
create policy job_extras_admin on public.job_extras
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create trigger job_extras_updated before update on public.job_extras
  for each row execute function public.set_updated_at();
create trigger job_extras_audit after insert or update or delete on public.job_extras
  for each row execute function public.write_audit_log();

-- Mantiene sincronizado el saldo automático cuando el trabajo ya fue terminado.
create or replace function public.sync_job_receivable(p_job_id uuid,p_date date)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  base_price bigint;
  total_price bigint;
  received bigint;
  remaining bigint;
  job_code text;
  job_status public.job_status;
  existing_account uuid;
  existing_paid bigint;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;

  select agreed_value_cents,code,status
  into base_price,job_code,job_status
  from public.jobs
  where id=p_job_id and archived_at is null
  for update;

  if base_price is null then raise exception 'job unavailable'; end if;

  select base_price + coalesce(sum(amount_cents),0)
  into total_price
  from public.job_extras
  where job_id=p_job_id;

  select coalesce(sum(amount_cents),0) into received
  from public.income_transactions
  where job_id=p_job_id and status='confirmed';

  remaining:=greatest(total_price-received,0);

  select id,paid_cents into existing_account,existing_paid
  from public.receivable_schedules
  where job_id=p_job_id
    and status not in ('paid','cancelled')
    and reference='SALDO-'||job_code
  limit 1 for update;

  if job_status in ('finished','delivered') then
    if remaining>0 and existing_account is null then
      insert into public.receivable_schedules(
        job_id,description,reference,issue_date,due_date,amount_cents,
        created_by,updated_by
      ) values (
        p_job_id,'Saldo pendiente del trabajo','SALDO-'||job_code,
        p_date,p_date,remaining,auth.uid(),auth.uid()
      ) returning id into existing_account;
    elsif remaining>0 then
      update public.receivable_schedules
      set amount_cents=coalesce(existing_paid,0)+remaining,
          description='Saldo pendiente del trabajo',
          updated_by=auth.uid()
      where id=existing_account;
    elsif existing_account is not null then
      update public.receivable_schedules
      set status='cancelled',updated_by=auth.uid()
      where id=existing_account;
    end if;
  end if;

  return jsonb_build_object(
    'totalPriceCents',total_price,
    'receivedCents',received,
    'remainingCents',remaining,
    'receivableId',existing_account
  );
end $$;

create or replace function public.complete_job_and_create_receivable(
  p_job_id uuid,p_completion_date date
) returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if not exists(
    select 1 from public.jobs where id=p_job_id and archived_at is null
  ) then raise exception 'job unavailable'; end if;

  update public.jobs
  set status='finished',
      completed_at=(p_completion_date::timestamp at time zone 'America/Guayaquil'),
      updated_by=auth.uid()
  where id=p_job_id;

  return public.sync_job_receivable(p_job_id,p_completion_date);
end $$;

create or replace function public.add_job_extra(
  p_job_id uuid,p_description text,p_amount_cents bigint,p_extra_date date
) returns uuid language plpgsql security definer set search_path=public as $$
declare new_extra_id uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if coalesce(char_length(trim(p_description)),0) not between 2 and 300
     or p_amount_cents<=0 then raise exception 'invalid extra work'; end if;

  insert into public.job_extras(
    job_id,description,amount_cents,extra_date,created_by
  ) values (
    p_job_id,trim(p_description),p_amount_cents,p_extra_date,auth.uid()
  ) returning id into new_extra_id;

  perform public.sync_job_receivable(p_job_id,p_extra_date);
  return new_extra_id;
end $$;

create or replace function public.delete_job_extra(
  p_job_id uuid,p_extra_id uuid,p_change_date date
) returns void language plpgsql security definer set search_path=public as $$
declare deleted_id uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;

  delete from public.job_extras
  where id=p_extra_id and job_id=p_job_id
  returning id into deleted_id;

  if deleted_id is null then raise exception 'extra work unavailable'; end if;
  perform public.sync_job_receivable(p_job_id,p_change_date);
end $$;

revoke all on function public.sync_job_receivable(uuid,date) from public;
grant execute on function public.sync_job_receivable(uuid,date) to authenticated;
revoke all on function public.add_job_extra(uuid,text,bigint,date) from public;
grant execute on function public.add_job_extra(uuid,text,bigint,date) to authenticated;
revoke all on function public.delete_job_extra(uuid,uuid,date) from public;
grant execute on function public.delete_job_extra(uuid,uuid,date) to authenticated;
revoke all on function public.complete_job_and_create_receivable(uuid,date) from public;
grant execute on function public.complete_job_and_create_receivable(uuid,date) to authenticated;

notify pgrst, 'reload schema';
