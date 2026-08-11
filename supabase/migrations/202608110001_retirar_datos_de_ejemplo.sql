-- Retira los datos ficticios del antiguo modo DEMO.
-- Es seguro ejecutar este bloque mas de una vez y no usa tablas temporales.
do $$
declare
  demo_client_ids uuid[];
  demo_job_ids uuid[];
  demo_income_ids uuid[];
  demo_expense_ids uuid[];
  demo_entity_ids text[];
begin
  select coalesce(array_agg(id), array[]::uuid[])
  into demo_client_ids
  from public.clients
  where id = any(array[
    '10000001-0000-4000-8000-000000000000'::uuid,
    '10000002-0000-4000-8000-000000000000'::uuid,
    '10000003-0000-4000-8000-000000000000'::uuid
  ])
  or name ilike '%(DEMO)%';

  select coalesce(array_agg(id), array[]::uuid[])
  into demo_job_ids
  from public.jobs
  where id = any(array[
    '00000001-0000-4000-8000-000000000000'::uuid,
    '00000002-0000-4000-8000-000000000000'::uuid,
    '00000003-0000-4000-8000-000000000000'::uuid,
    '00000004-0000-4000-8000-000000000000'::uuid
  ])
  or client_id = any(demo_client_ids)
  or code like 'DEMO-%'
  or name ilike '%(DEMO)%';

  select coalesce(array_agg(id), array[]::uuid[])
  into demo_income_ids
  from public.income_transactions
  where id = any(array[
    '30000001-0000-4000-8000-000000000000'::uuid,
    '30000002-0000-4000-8000-000000000000'::uuid
  ])
  or job_id = any(demo_job_ids);

  select coalesce(array_agg(id), array[]::uuid[])
  into demo_expense_ids
  from public.expense_transactions
  where id = any(array[
    '40000001-0000-4000-8000-000000000000'::uuid,
    '40000002-0000-4000-8000-000000000000'::uuid,
    '40000003-0000-4000-8000-000000000000'::uuid
  ])
  or job_id = any(demo_job_ids);

  -- Conserva todos los ids antes de borrar para retirar tambien su auditoria.
  select coalesce(array_agg(entity_id), array[]::text[])
  into demo_entity_ids
  from (
    select unnest(demo_client_ids)::text as entity_id
    union
    select unnest(demo_job_ids)::text
    union
    select unnest(demo_income_ids)::text
    union
    select unnest(demo_expense_ids)::text
    union
    select id::text from public.attachments
    where id = '90000001-0000-4000-8000-000000000000'::uuid
       or job_id = any(demo_job_ids)
       or income_id = any(demo_income_ids)
       or expense_id = any(demo_expense_ids)
    union
    select id::text from public.quotes
    where id = '70000001-0000-4000-8000-000000000000'::uuid
       or job_id = any(demo_job_ids)
       or client_id = any(demo_client_ids)
    union
    select item.id::text
    from public.quote_items item
    join public.quotes quote on quote.id = item.quote_id
    where quote.id = '70000001-0000-4000-8000-000000000000'::uuid
       or quote.job_id = any(demo_job_ids)
       or quote.client_id = any(demo_client_ids)
    union
    select id::text from public.payable_accounts
    where id = '72000001-0000-4000-8000-000000000000'::uuid
       or job_id = any(demo_job_ids)
    union
    select id::text from public.receivable_schedules
    where id = '73000001-0000-4000-8000-000000000000'::uuid
       or job_id = any(demo_job_ids)
    union
    select id::text from public.job_budget_items
    where id = any(array[
      '20000001-0000-4000-8000-000000000000'::uuid,
      '20000002-0000-4000-8000-000000000000'::uuid
    ])
    or job_id = any(demo_job_ids)
  ) as entities;

  -- Los comprobantes deben salir antes que los movimientos que referencian.
  delete from public.attachments
  where id = '90000001-0000-4000-8000-000000000000'::uuid
     or job_id = any(demo_job_ids)
     or income_id = any(demo_income_ids)
     or expense_id = any(demo_expense_ids);

  delete from public.quote_items
  where quote_id in (
    select id from public.quotes
    where id = '70000001-0000-4000-8000-000000000000'::uuid
       or job_id = any(demo_job_ids)
       or client_id = any(demo_client_ids)
  );

  delete from public.quotes
  where id = '70000001-0000-4000-8000-000000000000'::uuid
     or job_id = any(demo_job_ids)
     or client_id = any(demo_client_ids);

  delete from public.payable_accounts
  where id = '72000001-0000-4000-8000-000000000000'::uuid
     or job_id = any(demo_job_ids);

  delete from public.receivable_schedules
  where id = '73000001-0000-4000-8000-000000000000'::uuid
     or job_id = any(demo_job_ids);

  delete from public.job_budget_items
  where id = any(array[
    '20000001-0000-4000-8000-000000000000'::uuid,
    '20000002-0000-4000-8000-000000000000'::uuid
  ])
  or job_id = any(demo_job_ids);

  -- Compatibilidad con instalaciones que aun conservan las tablas de voz.
  if to_regclass('public.pending_movements') is not null then
    execute 'delete from public.pending_movements where job_id = any($1)'
    using demo_job_ids;
  end if;
  if to_regclass('public.voice_registrations') is not null then
    execute 'delete from public.voice_registrations where selected_job_id = any($1)'
    using demo_job_ids;
  end if;

  -- Los movimientos confirmados son inmutables para la aplicacion. Esta
  -- limpieza administrativa desactiva la proteccion dentro del mismo bloque.
  execute 'alter table public.income_transactions disable trigger protect_income';
  execute 'alter table public.expense_transactions disable trigger protect_expense';

  delete from public.income_transactions
  where id = any(demo_income_ids);

  delete from public.expense_transactions
  where id = any(demo_expense_ids);

  execute 'alter table public.income_transactions enable trigger protect_income';
  execute 'alter table public.expense_transactions enable trigger protect_expense';

  delete from public.jobs
  where id = any(demo_job_ids);

  delete from public.clients
  where id = any(demo_client_ids);

  delete from public.audit_logs
  where entity_id = any(demo_entity_ids);

  -- La cuenta publica del antiguo entorno de demostracion no conserva acceso.
  update public.profiles as profile
  set full_name = 'Cuenta de demostracion desactivada',
      role = 'operator',
      active = false
  from auth.users as account
  where profile.id = account.id
    and account.email = 'admin.demo@tallerclaro.local';
end
$$;
