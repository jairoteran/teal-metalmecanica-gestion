-- Permite ordenar manualmente los anticipos y gastos dentro de cada trabajo.
alter table public.income_transactions
  add column if not exists display_order bigint not null
  default floor(extract(epoch from clock_timestamp())*1000)::bigint;
alter table public.expense_transactions
  add column if not exists display_order bigint not null
  default floor(extract(epoch from clock_timestamp())*1000)::bigint;

create index if not exists income_transactions_job_display_idx
  on public.income_transactions(job_id,display_order desc,created_at desc);
create index if not exists expense_transactions_job_display_idx
  on public.expense_transactions(job_id,display_order desc,created_at desc);

create or replace function public.reorder_job_movements(p_job_id uuid,p_movements jsonb)
returns void language plpgsql security definer set search_path=public as $$
declare
  item jsonb;
  item_id uuid;
  item_type text;
  item_index integer:=0;
  total integer;
  base_order bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if not public.is_admin() then raise exception 'admin required'; end if;
  if jsonb_typeof(p_movements)<>'array' then raise exception 'invalid movement order'; end if;
  total:=jsonb_array_length(p_movements);
  if total>300 then raise exception 'too many movements'; end if;

  for item in select value from jsonb_array_elements(p_movements)
  loop
    item_id:=(item->>'id')::uuid;
    item_type:=item->>'type';
    if item_type='income' then
      update public.income_transactions
      set display_order=base_order+total-item_index
      where id=item_id and job_id=p_job_id;
    elsif item_type='expense' then
      update public.expense_transactions
      set display_order=base_order+total-item_index
      where id=item_id and job_id=p_job_id;
    else
      raise exception 'invalid movement type';
    end if;
    if not found then raise exception 'movement unavailable'; end if;
    item_index:=item_index+1;
  end loop;
end $$;

revoke all on function public.reorder_job_movements(uuid,jsonb) from public;
grant execute on function public.reorder_job_movements(uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
