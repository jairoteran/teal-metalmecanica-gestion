-- Flujo de trabajos basado en anticipo, entrega y saldo pendiente.
alter table public.jobs
  add column if not exists advance_percent smallint not null default 50
  check (advance_percent between 10 and 90);

create or replace function public.create_job_with_advance(
  p_code text, p_client_id uuid, p_name text, p_description text,
  p_agreed_cents bigint, p_budget_cents bigint, p_advance_percent smallint,
  p_advance_date date, p_delivery_date date, p_payment_method text
) returns uuid language plpgsql security definer set search_path=public as $$
declare new_job_id uuid; advance_cents bigint;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if p_agreed_cents<=0 or p_advance_percent not between 10 and 90 or p_delivery_date<p_advance_date then raise exception 'invalid job payment plan'; end if;
  if p_payment_method not in ('cash','transfer','deposit','check','other') then raise exception 'invalid payment method'; end if;
  advance_cents:=round(p_agreed_cents*p_advance_percent/100.0);
  insert into public.jobs(code,client_id,name,description,status,agreed_value_cents,internal_budget_cents,advance_percent,start_date,estimated_delivery_date,created_by,updated_by)
  values(p_code,p_client_id,p_name,nullif(p_description,''),'in_progress',p_agreed_cents,p_budget_cents,p_advance_percent,p_advance_date,p_delivery_date,auth.uid(),auth.uid()) returning id into new_job_id;
  insert into public.income_transactions(job_id,transaction_date,amount_cents,income_type,payment_method,description,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at)
  values(new_job_id,p_advance_date,advance_cents,'advance',p_payment_method,'Anticipo '||p_advance_percent||'%',auth.uid(),'confirmed','manual','job-advance:'||new_job_id,auth.uid(),now());
  return new_job_id;
end $$;

create or replace function public.complete_job_and_create_receivable(p_job_id uuid,p_completion_date date)
returns jsonb language plpgsql security definer set search_path=public as $$
declare agreed bigint; received bigint; remaining bigint; job_code text; existing_account uuid; new_account uuid;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  select agreed_value_cents,code into agreed,job_code from public.jobs where id=p_job_id and archived_at is null for update;
  if agreed is null then raise exception 'job unavailable'; end if;
  select coalesce(sum(amount_cents),0) into received from public.income_transactions where job_id=p_job_id and status='confirmed';
  remaining:=greatest(agreed-received,0);
  update public.jobs set status='finished',completed_at=(p_completion_date::timestamp at time zone 'America/Guayaquil'),updated_by=auth.uid() where id=p_job_id;
  if remaining>0 then
    select id into existing_account from public.receivable_schedules where job_id=p_job_id and status not in ('paid','cancelled') and reference='SALDO-'||job_code limit 1;
    if existing_account is null then
      insert into public.receivable_schedules(job_id,description,reference,issue_date,due_date,amount_cents,created_by,updated_by)
      values(p_job_id,'Saldo pendiente al entregar el trabajo','SALDO-'||job_code,p_completion_date,p_completion_date,remaining,auth.uid(),auth.uid()) returning id into new_account;
    else new_account:=existing_account;
    end if;
  end if;
  return jsonb_build_object('remainingCents',remaining,'receivableId',new_account);
end $$;

revoke all on function public.create_job_with_advance(text,uuid,text,text,bigint,bigint,smallint,date,date,text) from public;
grant execute on function public.create_job_with_advance(text,uuid,text,text,bigint,bigint,smallint,date,date,text) to authenticated;
revoke all on function public.complete_job_and_create_receivable(uuid,date) from public;
grant execute on function public.complete_job_and_create_receivable(uuid,date) to authenticated;
notify pgrst, 'reload schema';
