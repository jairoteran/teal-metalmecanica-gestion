-- Crea los trabajadores junto con el trabajo preparado por IA.
create or replace function public.create_organized_job(
  p_code text,p_client_id uuid,p_name text,p_description text,p_location text,
  p_agreed_cents bigint,p_budget_cents bigint,p_advance_percent smallint,
  p_delivery_date date,p_payments jsonb,p_extras jsonb,p_workers jsonb,p_registered_on date
) returns uuid language plpgsql security definer set search_path=public as $$
declare
  new_job_id uuid;
  worker jsonb;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if jsonb_typeof(p_workers)<>'array' or jsonb_array_length(p_workers)>50 then raise exception 'invalid workers'; end if;

  new_job_id:=public.create_organized_job(
    p_code,p_client_id,p_name,p_description,p_location,p_agreed_cents,p_budget_cents,
    p_advance_percent,p_delivery_date,p_payments,p_extras,p_registered_on
  );

  for worker in select value from jsonb_array_elements(p_workers)
  loop
    perform public.add_job_labor(
      new_job_id,
      worker->>'workerName',
      coalesce(worker->>'description',''),
      (worker->>'amountCents')::bigint,
      (worker->>'agreedOn')::date,
      coalesce((worker->>'paid')::boolean,false),
      nullif(worker->>'paidOn','')::date,
      nullif(worker->>'paymentMethod','')
    );
  end loop;
  return new_job_id;
end $$;

revoke all on function public.create_organized_job(text,uuid,text,text,text,bigint,bigint,smallint,date,jsonb,jsonb,jsonb,date) from public;
grant execute on function public.create_organized_job(text,uuid,text,text,text,bigint,bigint,smallint,date,jsonb,jsonb,jsonb,date) to authenticated;
notify pgrst, 'reload schema';
