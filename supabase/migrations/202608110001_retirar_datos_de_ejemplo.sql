-- Retira los datos ficticios del antiguo modo DEMO.
-- Es seguro ejecutar esta migracion mas de una vez.
begin;

create temporary table _demo_clients (
  id uuid primary key
) on commit drop;

insert into _demo_clients (id)
select id
from public.clients
where id in (
  '10000001-0000-4000-8000-000000000000',
  '10000002-0000-4000-8000-000000000000',
  '10000003-0000-4000-8000-000000000000'
)
or name ilike '%(DEMO)%';

create temporary table _demo_jobs (
  id uuid primary key
) on commit drop;

insert into _demo_jobs (id)
select id
from public.jobs
where id in (
  '00000001-0000-4000-8000-000000000000',
  '00000002-0000-4000-8000-000000000000',
  '00000003-0000-4000-8000-000000000000',
  '00000004-0000-4000-8000-000000000000'
)
or client_id in (select id from _demo_clients)
or code like 'DEMO-%'
or name ilike '%(DEMO)%';

create temporary table _demo_incomes (
  id uuid primary key
) on commit drop;

insert into _demo_incomes (id)
select id
from public.income_transactions
where id in (
  '30000001-0000-4000-8000-000000000000',
  '30000002-0000-4000-8000-000000000000'
)
or job_id in (select id from _demo_jobs);

create temporary table _demo_expenses (
  id uuid primary key
) on commit drop;

insert into _demo_expenses (id)
select id
from public.expense_transactions
where id in (
  '40000001-0000-4000-8000-000000000000',
  '40000002-0000-4000-8000-000000000000',
  '40000003-0000-4000-8000-000000000000'
)
or job_id in (select id from _demo_jobs);

-- Conserva los ids para retirar tambien sus registros de auditoria.
create temporary table _demo_entity_ids (
  entity_id text primary key
) on commit drop;

insert into _demo_entity_ids (entity_id)
select id::text from _demo_clients
union
select id::text from _demo_jobs
union
select id::text from _demo_incomes
union
select id::text from _demo_expenses
union
select id::text from public.attachments
where id = '90000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
   or income_id in (select id from _demo_incomes)
   or expense_id in (select id from _demo_expenses)
union
select id::text from public.quotes
where id = '70000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
   or client_id in (select id from _demo_clients)
union
select item.id::text
from public.quote_items item
join public.quotes quote on quote.id = item.quote_id
where quote.id = '70000001-0000-4000-8000-000000000000'
   or quote.job_id in (select id from _demo_jobs)
   or quote.client_id in (select id from _demo_clients)
union
select id::text from public.payable_accounts
where id = '72000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
union
select id::text from public.receivable_schedules
where id = '73000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
union
select id::text from public.job_budget_items
where id in (
  '20000001-0000-4000-8000-000000000000',
  '20000002-0000-4000-8000-000000000000'
)
or job_id in (select id from _demo_jobs)
on conflict do nothing;

-- Un comprobante puede apuntar directamente al trabajo, ingreso o gasto.
-- Por eso deben eliminarse todos antes de borrar los movimientos.
delete from public.attachments
where id = '90000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
   or income_id in (select id from _demo_incomes)
   or expense_id in (select id from _demo_expenses);

delete from public.quote_items
where quote_id in (
  select id
  from public.quotes
  where id = '70000001-0000-4000-8000-000000000000'
     or job_id in (select id from _demo_jobs)
     or client_id in (select id from _demo_clients)
);

delete from public.quotes
where id = '70000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs)
   or client_id in (select id from _demo_clients);

delete from public.payable_accounts
where id = '72000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs);

delete from public.receivable_schedules
where id = '73000001-0000-4000-8000-000000000000'
   or job_id in (select id from _demo_jobs);

delete from public.job_budget_items
where id in (
  '20000001-0000-4000-8000-000000000000',
  '20000002-0000-4000-8000-000000000000'
)
or job_id in (select id from _demo_jobs);

-- Compatibilidad con instalaciones que aun conservan las tablas antiguas de voz.
do $$
begin
  if to_regclass('public.pending_movements') is not null then
    execute 'delete from public.pending_movements where job_id in (select id from _demo_jobs)';
  end if;
  if to_regclass('public.voice_registrations') is not null then
    execute 'delete from public.voice_registrations where selected_job_id in (select id from _demo_jobs)';
  end if;
end $$;

-- Los movimientos confirmados son inmutables para la aplicacion. La limpieza
-- administrativa desactiva su proteccion solo dentro de esta transaccion.
alter table public.income_transactions disable trigger protect_income;
alter table public.expense_transactions disable trigger protect_expense;

delete from public.income_transactions
where id in (select id from _demo_incomes);

delete from public.expense_transactions
where id in (select id from _demo_expenses);

alter table public.income_transactions enable trigger protect_income;
alter table public.expense_transactions enable trigger protect_expense;

delete from public.jobs
where id in (select id from _demo_jobs);

delete from public.clients
where id in (select id from _demo_clients);

delete from public.audit_logs
where entity_id in (select entity_id from _demo_entity_ids);

-- La cuenta publica del antiguo entorno de demostracion no debe conservar acceso.
update public.profiles as profile
set full_name = 'Cuenta de demostracion desactivada',
    role = 'operator',
    active = false
from auth.users as account
where profile.id = account.id
  and account.email = 'admin.demo@tallerclaro.local';

commit;
