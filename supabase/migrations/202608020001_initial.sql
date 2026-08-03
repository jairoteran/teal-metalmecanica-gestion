-- TEAL Metalmecanica: esquema inicial. Todos los importes se almacenan como centavos (bigint).
create extension if not exists pgcrypto;

create type public.app_role as enum ('admin','operator');
create type public.job_status as enum ('quote','pending_approval','approved','in_progress','paused','finished','delivered','cancelled');
create type public.transaction_status as enum ('pending','confirmed','voided');
create type public.transaction_origin as enum ('manual','voice','reversal');
create type public.voice_status as enum ('uploaded','transcribing','interpreting','needs_clarification','ready','confirmed','rejected','failed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  role public.app_role not null default 'operator', phone text, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.clients (
  id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 2 and 160),
  identification text, phone text not null, email text, address text, notes text, archived_at timestamptz,
  created_by uuid references public.profiles(id), updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.jobs (
  id uuid primary key default gen_random_uuid(), code text not null unique, client_id uuid not null references public.clients(id),
  name text not null check (char_length(name) between 2 and 160), description text, location text,
  start_date date, estimated_delivery_date date, completed_at timestamptz, status public.job_status not null default 'quote',
  agreed_value_cents bigint not null default 0 check (agreed_value_cents >= 0), internal_budget_cents bigint check (internal_budget_cents >= 0),
  responsible_id uuid references public.profiles(id), notes text, archived_at timestamptz,
  created_by uuid references public.profiles(id), updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(), name text not null unique, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(), name text not null, identification text, phone text, email text,
  archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.job_budget_items (
  id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id) on delete cascade,
  category_id uuid references public.expense_categories(id), description text not null, quantity numeric(14,3) not null check (quantity > 0),
  unit text not null, unit_price_cents bigint not null check (unit_price_cents >= 0),
  created_by uuid references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.income_transactions (
  id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id), transaction_date date not null,
  amount_cents bigint not null check (amount_cents > 0), income_type text not null check (income_type in ('advance','installment','final_payment','additional','refund_received','other','reversal')),
  payment_method text not null check (payment_method in ('cash','transfer','deposit','check','other')), reference text, description text not null,
  status public.transaction_status not null default 'pending', origin public.transaction_origin not null default 'manual',
  idempotency_key text not null unique, reverses_id uuid references public.income_transactions(id), voided_at timestamptz, void_reason text,
  registered_by uuid not null references public.profiles(id), confirmed_by uuid references public.profiles(id), confirmed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((status='confirmed') = (confirmed_at is not null) or status='voided')
);
create table public.expense_transactions (
  id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id), category_id uuid not null references public.expense_categories(id),
  supplier_id uuid references public.suppliers(id), transaction_date date not null, description text not null,
  quantity numeric(14,3) check (quantity > 0), unit text, amount_cents bigint not null check (amount_cents > 0),
  payment_method text not null check (payment_method in ('cash','transfer','deposit','check','other')),
  spent_by uuid references public.profiles(id), registered_by uuid not null references public.profiles(id),
  status public.transaction_status not null default 'pending', origin public.transaction_origin not null default 'manual',
  idempotency_key text not null unique, reverses_id uuid references public.expense_transactions(id), voided_at timestamptz, void_reason text,
  confirmed_by uuid references public.profiles(id), confirmed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((status='confirmed') = (confirmed_at is not null) or status='voided')
);
create table public.voice_registrations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id), selected_job_id uuid references public.jobs(id),
  status public.voice_status not null default 'uploaded', audio_path text, audio_mime_type text, audio_size_bytes integer check (audio_size_bytes between 1 and 26214400),
  provider_request_id text, error_code text, keep_audio boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.voice_interpretations (
  id uuid primary key default gen_random_uuid(), registration_id uuid not null references public.voice_registrations(id) on delete cascade,
  transcript text not null, raw_interpretation jsonb not null, confidence numeric(4,3), requires_clarification boolean not null,
  clarification_questions jsonb not null default '[]', created_at timestamptz not null default now()
);
create table public.pending_movements (
  id uuid primary key default gen_random_uuid(), interpretation_id uuid not null references public.voice_interpretations(id) on delete cascade,
  job_id uuid references public.jobs(id), movement_type text not null check (movement_type in ('income','expense')),
  category_id uuid references public.expense_categories(id), description text not null, amount_cents bigint check (amount_cents > 0),
  quantity numeric(14,3), unit text, payment_method text, transaction_date date, confidence numeric(4,3),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')), created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.attachments (
  id uuid primary key default gen_random_uuid(), bucket text not null default 'private-documents', storage_path text not null unique,
  file_name text not null, mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 10485760), job_id uuid references public.jobs(id),
  income_id uuid references public.income_transactions(id), expense_id uuid references public.expense_transactions(id),
  uploaded_by uuid not null references public.profiles(id), created_at timestamptz not null default now(),
  check (num_nonnulls(job_id,income_id,expense_id) >= 1)
);
create table public.audit_logs (
  id bigint generated always as identity primary key, actor_id uuid references public.profiles(id), action text not null,
  entity_type text not null, entity_id text not null, old_values jsonb, new_values jsonb, origin public.transaction_origin not null default 'manual',
  request_id uuid, created_at timestamptz not null default now()
);
create table public.app_settings (
  key text primary key, value jsonb not null, sensitive boolean not null default false,
  updated_by uuid references public.profiles(id), updated_at timestamptz not null default now()
);

create index jobs_client_idx on public.jobs(client_id); create index jobs_status_idx on public.jobs(status) where archived_at is null;
create index incomes_job_date_idx on public.income_transactions(job_id,transaction_date desc); create index expenses_job_date_idx on public.expense_transactions(job_id,transaction_date desc);
create index expenses_category_idx on public.expense_transactions(category_id); create index pending_owner_idx on public.pending_movements(created_by,status);
create index audit_entity_idx on public.audit_logs(entity_type,entity_id,created_at desc); create index attachments_job_idx on public.attachments(job_id);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and active);
$$;
create or replace function public.is_active_user() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and active);
$$;
revoke all on function public.is_admin() from public; grant execute on function public.is_admin() to authenticated;
revoke all on function public.is_active_user() from public; grant execute on function public.is_active_user() to authenticated;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create or replace function public.write_audit_log() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,old_values,new_values,origin)
  values(auth.uid(),lower(tg_op),tg_table_name,
  coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id',to_jsonb(new)->>'key',to_jsonb(old)->>'key'),
  case when tg_op='INSERT' then null else to_jsonb(old) end,case when tg_op='DELETE' then null else to_jsonb(new) end,
  case when coalesce(to_jsonb(new)->>'origin',to_jsonb(old)->>'origin')='voice' then 'voice'::public.transaction_origin else 'manual'::public.transaction_origin end);
  return coalesce(new,old);
end $$;

do $$ declare t text; begin foreach t in array array['profiles','clients','jobs','suppliers','job_budget_items','income_transactions','expense_transactions','voice_registrations','pending_movements'] loop execute format('create trigger %I_updated before update on public.%I for each row execute function public.set_updated_at()',t,t); end loop; end $$;
do $$ declare t text; begin foreach t in array array['clients','jobs','job_budget_items','income_transactions','expense_transactions','attachments','profiles','app_settings'] loop execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit_log()',t,t); end loop; end $$;

-- Las transacciones confirmadas son inmutables salvo anulación controlada por administrador.
create or replace function public.protect_confirmed_transaction() returns trigger language plpgsql as $$
begin
  if tg_op='DELETE' and old.status='confirmed' then raise exception 'confirmed transactions cannot be deleted'; end if;
  if tg_op='UPDATE' and old.status='confirmed' and not (public.is_admin() and new.status='voided' and new.void_reason is not null) then raise exception 'confirmed transactions are immutable'; end if;
  return coalesce(new,old);
end $$;
create trigger protect_income before update or delete on public.income_transactions for each row execute function public.protect_confirmed_transaction();
create trigger protect_expense before update or delete on public.expense_transactions for each row execute function public.protect_confirmed_transaction();

alter table public.profiles enable row level security; alter table public.clients enable row level security; alter table public.jobs enable row level security;
alter table public.expense_categories enable row level security; alter table public.suppliers enable row level security; alter table public.job_budget_items enable row level security;
alter table public.income_transactions enable row level security; alter table public.expense_transactions enable row level security; alter table public.attachments enable row level security;
alter table public.voice_registrations enable row level security; alter table public.voice_interpretations enable row level security; alter table public.pending_movements enable row level security;
alter table public.audit_logs enable row level security; alter table public.app_settings enable row level security;

create policy profiles_self_read on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin());
create policy profiles_admin_write on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_clients on public.clients for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy users_clients_read on public.clients for select to authenticated using (public.is_active_user());
create policy admin_jobs on public.jobs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy users_active_jobs_read on public.jobs for select to authenticated using (public.is_active_user() and archived_at is null and status in ('approved','in_progress','paused'));
create policy categories_read on public.expense_categories for select to authenticated using (public.is_active_user());
create policy categories_admin on public.expense_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy suppliers_admin on public.suppliers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy budget_read on public.job_budget_items for select to authenticated using (public.is_active_user());
create policy budget_admin on public.job_budget_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy income_read on public.income_transactions for select to authenticated using (public.is_active_user());
create policy income_admin on public.income_transactions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy income_operator_insert on public.income_transactions for insert to authenticated with check (registered_by=auth.uid() and status='pending');
create policy expense_read on public.expense_transactions for select to authenticated using (public.is_active_user());
create policy expense_admin on public.expense_transactions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy expense_operator_insert on public.expense_transactions for insert to authenticated with check (registered_by=auth.uid() and status='pending');
create policy own_voice on public.voice_registrations for all to authenticated using (user_id=auth.uid() or public.is_admin()) with check (user_id=auth.uid() or public.is_admin());
create policy own_interpretations on public.voice_interpretations for all to authenticated using (exists(select 1 from public.voice_registrations v where v.id=registration_id and (v.user_id=auth.uid() or public.is_admin()))) with check (exists(select 1 from public.voice_registrations v where v.id=registration_id and (v.user_id=auth.uid() or public.is_admin())));
create policy own_pending on public.pending_movements for all to authenticated using (created_by=auth.uid() or public.is_admin()) with check (created_by=auth.uid() or public.is_admin());
create policy attachment_read on public.attachments for select to authenticated using (public.is_active_user());
create policy attachment_insert on public.attachments for insert to authenticated with check (uploaded_by=auth.uid());
create policy attachment_admin on public.attachments for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin());
create policy settings_admin on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Bucket privado: solo usuarios autenticados; la app emite URLs firmadas breves.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('private-documents','private-documents',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
create policy private_docs_read on storage.objects for select to authenticated using (bucket_id='private-documents' and public.is_active_user());
create policy private_docs_insert on storage.objects for insert to authenticated with check (bucket_id='private-documents' and owner_id=auth.uid()::text);
create policy private_docs_owner_update on storage.objects for update to authenticated using (bucket_id='private-documents' and (owner_id=auth.uid()::text or public.is_admin()));
create policy private_docs_admin_delete on storage.objects for delete to authenticated using (bucket_id='private-documents' and public.is_admin());

-- Confirmación atómica e idempotente; el modelo nunca invoca esta función.
create or replace function public.confirm_voice_movements(p_interpretation jsonb,p_idempotency_key text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare item jsonb; idx integer:=0; created_ids jsonb:='[]'::jsonb; new_id uuid; category_uuid uuid; job_uuid uuid;
begin
  if not public.is_active_user() then raise exception 'unauthorized'; end if;
  if p_interpretation->>'selectedJobId' is null then raise exception 'job required'; end if;
  job_uuid=(p_interpretation->>'selectedJobId')::uuid;
  for item in select * from jsonb_array_elements(p_interpretation->'movements') loop
    if coalesce((item->>'amountCents')::bigint,0)<=0 then raise exception 'invalid amount'; end if;
    if item->>'type'='expense' then
      select id into category_uuid from public.expense_categories where lower(name)=lower(item->>'category') and active limit 1;
      if category_uuid is null then raise exception 'category required'; end if;
      insert into public.expense_transactions(job_id,category_id,transaction_date,description,amount_cents,payment_method,spent_by,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at)
      values(job_uuid,category_uuid,coalesce((item->>'transactionDate')::date,current_date),item->>'description',(item->>'amountCents')::bigint,coalesce(item->>'paymentMethod','other'),auth.uid(),auth.uid(),'confirmed','voice',p_idempotency_key||':'||idx,auth.uid(),now()) returning id into new_id;
    else
      insert into public.income_transactions(job_id,transaction_date,amount_cents,income_type,payment_method,description,registered_by,status,origin,idempotency_key,confirmed_by,confirmed_at)
      values(job_uuid,coalesce((item->>'transactionDate')::date,current_date),(item->>'amountCents')::bigint,'other',coalesce(item->>'paymentMethod','other'),item->>'description',auth.uid(),'confirmed','voice',p_idempotency_key||':'||idx,auth.uid(),now()) returning id into new_id;
    end if;
    created_ids=created_ids||to_jsonb(new_id); idx=idx+1;
  end loop;
  return jsonb_build_object('ids',created_ids,'count',idx);
end $$;
revoke all on function public.confirm_voice_movements(jsonb,text) from public;
grant execute on function public.confirm_voice_movements(jsonb,text) to authenticated;

insert into public.expense_categories(name) values ('Materiales'),('Mano de obra'),('Transporte'),('Herramientas'),('Alimentación'),('Servicios'),('Alquiler'),('Subcontratación'),('Devolución'),('Otros') on conflict(name) do nothing;
insert into public.app_settings(key,value) values ('locale','{"currency":"USD","timezone":"America/Guayaquil","language":"es-EC"}'),('voice','{"keepAudio":false,"maxSeconds":45}') on conflict(key) do nothing;
