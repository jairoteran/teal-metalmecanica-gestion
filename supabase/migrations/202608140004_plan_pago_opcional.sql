-- Un trabajo creado con IA puede tener varios abonos sin un porcentaje de anticipo acordado.
alter table public.jobs alter column advance_percent drop default;
alter table public.jobs alter column advance_percent drop not null;

-- Corrige trabajos creados con IA que recibieron varios pagos y heredaron el 50% anterior.
update public.jobs j
set advance_percent=null
where j.advance_percent=50
  and j.id in (
    select t.job_id
    from public.income_transactions t
    where t.idempotency_key like 'organized:%'
    group by t.job_id
    having count(*)>1
  );

create or replace function public.create_organized_job(
  p_code text,p_client_id uuid,p_name text,p_description text,p_location text,
  p_agreed_cents bigint,p_budget_cents bigint,p_advance_percent smallint,
  p_delivery_date date,p_payments jsonb,p_extras jsonb,p_registered_on date
) returns uuid language plpgsql security definer set search_path=public as $$
declare
  new_job_id uuid;
  payment jsonb;
  extra jsonb;
  batch_id uuid:=gen_random_uuid();
  payment_count integer:=0;
  extra_count integer:=0;
  first_payment_date date;
  item_date date;
  item_amount bigint;
  item_method text;
  item_description text;
  payments_total bigint:=0;
  extras_total bigint:=0;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if coalesce(char_length(trim(p_name)),0) not between 2 and 160
     or p_agreed_cents<=0
     or (p_advance_percent is not null and p_advance_percent not between 10 and 100)
     or jsonb_typeof(p_payments)<>'array' or jsonb_typeof(p_extras)<>'array'
     or jsonb_array_length(p_payments)>20 or jsonb_array_length(p_extras)>20 then
    raise exception 'invalid organized job';
  end if;
  if not exists(select 1 from public.clients where id=p_client_id and archived_at is null) then
    raise exception 'client unavailable';
  end if;

  insert into public.jobs(
    code,client_id,name,description,location,status,agreed_value_cents,
    internal_budget_cents,advance_percent,estimated_delivery_date,created_by,updated_by
  ) values (
    p_code,p_client_id,trim(p_name),nullif(trim(p_description),''),nullif(trim(p_location),''),
    'approved',p_agreed_cents,p_budget_cents,p_advance_percent,p_delivery_date,auth.uid(),auth.uid()
  ) returning id into new_job_id;

  for payment in select value from jsonb_array_elements(p_payments)
  loop
    item_amount:=(payment->>'amountCents')::bigint;
    item_date:=(payment->>'date')::date;
    item_method:=payment->>'paymentMethod';
    item_description:=trim(payment->>'description');
    if item_amount<=0 or item_method not in ('cash','transfer','deposit','check','other')
       or coalesce(char_length(item_description),0) not between 2 and 300 then
      raise exception 'invalid payment';
    end if;
    insert into public.income_transactions(
      job_id,transaction_date,amount_cents,income_type,payment_method,description,
      registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at
    ) values (
      new_job_id,item_date,item_amount,'installment',item_method,item_description,
      auth.uid(),'confirmed','manual','organized:'||batch_id||':payment:'||payment_count,auth.uid(),now()
    );
    payments_total:=payments_total+item_amount;
    first_payment_date:=least(coalesce(first_payment_date,item_date),item_date);
    payment_count:=payment_count+1;
  end loop;

  for extra in select value from jsonb_array_elements(p_extras)
  loop
    item_amount:=(extra->>'amountCents')::bigint;
    item_date:=(extra->>'date')::date;
    item_description:=trim(extra->>'description');
    if item_amount<=0 or coalesce(char_length(item_description),0) not between 2 and 300 then
      raise exception 'invalid extra work';
    end if;
    insert into public.job_extras(job_id,description,amount_cents,extra_date,created_by)
    values(new_job_id,item_description,item_amount,item_date,auth.uid());
    extras_total:=extras_total+item_amount;
    extra_count:=extra_count+1;
  end loop;

  if payments_total>p_agreed_cents+extras_total then raise exception 'payments exceed job total'; end if;
  if first_payment_date is not null then
    update public.jobs set start_date=first_payment_date,status='in_progress' where id=new_job_id;
  end if;
  return new_job_id;
end $$;

revoke all on function public.create_organized_job(text,uuid,text,text,text,bigint,bigint,smallint,date,jsonb,jsonb,date) from public;
grant execute on function public.create_organized_job(text,uuid,text,text,text,bigint,bigint,smallint,date,jsonb,jsonb,date) to authenticated;
notify pgrst, 'reload schema';
