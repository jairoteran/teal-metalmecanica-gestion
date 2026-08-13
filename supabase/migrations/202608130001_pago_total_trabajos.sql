-- Permite registrar un trabajo pagado completamente desde el inicio.
alter table public.jobs
  drop constraint if exists jobs_advance_percent_check;

alter table public.jobs
  add constraint jobs_advance_percent_check
  check (advance_percent between 10 and 100);

create or replace function public.create_job_with_advance(
  p_code text, p_client_id uuid, p_name text, p_description text,
  p_agreed_cents bigint, p_budget_cents bigint, p_advance_percent smallint,
  p_advance_date date, p_delivery_date date, p_payment_method text
) returns uuid language plpgsql security definer set search_path=public as $$
declare
  new_job_id uuid;
  first_payment_cents bigint;
  payment_description text;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if p_agreed_cents <= 0
     or p_advance_percent not between 10 and 100
     or p_delivery_date < p_advance_date then
    raise exception 'invalid job payment plan';
  end if;
  if p_payment_method not in ('cash','transfer','deposit','check','other') then
    raise exception 'invalid payment method';
  end if;

  first_payment_cents := round(p_agreed_cents * p_advance_percent / 100.0);
  payment_description := case
    when p_advance_percent = 100 then 'Pago total'
    else 'Anticipo ' || p_advance_percent || '%'
  end;

  insert into public.jobs(
    code,client_id,name,description,status,agreed_value_cents,
    internal_budget_cents,advance_percent,start_date,
    estimated_delivery_date,created_by,updated_by
  ) values (
    p_code,p_client_id,p_name,nullif(p_description,''),'in_progress',
    p_agreed_cents,p_budget_cents,p_advance_percent,p_advance_date,
    p_delivery_date,auth.uid(),auth.uid()
  ) returning id into new_job_id;

  insert into public.income_transactions(
    job_id,transaction_date,amount_cents,income_type,payment_method,
    description,registered_by,status,origin,idempotency_key,
    confirmed_by,confirmed_at
  ) values (
    new_job_id,p_advance_date,first_payment_cents,
    case when p_advance_percent = 100 then 'final_payment' else 'advance' end,
    p_payment_method,payment_description,auth.uid(),'confirmed','manual',
    'job-advance:' || new_job_id,auth.uid(),now()
  );

  return new_job_id;
end $$;

revoke all on function public.create_job_with_advance(
  text,uuid,text,text,bigint,bigint,smallint,date,date,text
) from public;
grant execute on function public.create_job_with_advance(
  text,uuid,text,text,bigint,bigint,smallint,date,date,text
) to authenticated;

notify pgrst, 'reload schema';
