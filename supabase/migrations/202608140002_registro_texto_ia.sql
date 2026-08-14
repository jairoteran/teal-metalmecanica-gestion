-- Registra en una sola transacción los pagos y extras confirmados desde el texto ordenado por IA.
create or replace function public.register_organized_job_story(
  p_job_id uuid,p_payments jsonb,p_extras jsonb,p_registered_on date
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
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
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if jsonb_typeof(p_payments)<>'array' or jsonb_typeof(p_extras)<>'array' then
    raise exception 'invalid organized data';
  end if;
  perform 1 from public.jobs where id=p_job_id and archived_at is null for update;
  if not found then raise exception 'job unavailable'; end if;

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
      p_job_id,item_date,item_amount,'installment',item_method,item_description,
      auth.uid(),'confirmed','manual','organized:'||batch_id||':payment:'||payment_count,auth.uid(),now()
    );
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
    values(p_job_id,item_description,item_amount,item_date,auth.uid());
    extra_count:=extra_count+1;
  end loop;

  if first_payment_date is not null then
    update public.jobs
    set start_date=coalesce(start_date,first_payment_date),
        status=case when status in ('quote','pending_approval','approved') then 'in_progress' else status end,
        updated_by=auth.uid()
    where id=p_job_id;
  end if;

  perform public.sync_job_receivable(p_job_id,p_registered_on);
  return jsonb_build_object('payments',payment_count,'extras',extra_count);
end $$;

revoke all on function public.register_organized_job_story(uuid,jsonb,jsonb,date) from public;
grant execute on function public.register_organized_job_story(uuid,jsonb,jsonb,date) to authenticated;
notify pgrst, 'reload schema';
