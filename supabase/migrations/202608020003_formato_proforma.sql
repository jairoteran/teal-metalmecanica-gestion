-- Ajusta la proforma al formato comercial de TEAL y permite clientes escritos al momento.
alter table public.quotes add column if not exists client_name text;
update public.quotes q set client_name=c.name from public.clients c where q.client_id=c.id and q.client_name is null;
update public.quotes set client_name='Cliente' where client_name is null;
alter table public.quotes alter column client_name set not null;
alter table public.quotes alter column client_id drop not null;
alter table public.quotes drop column if exists valid_until;
alter table public.quotes add column if not exists company_name text not null default 'TE&AL METALMECANICA';
alter table public.quotes add column if not exists qualification text not null default 'CALIFICACIÓN ARTESANAL';
alter table public.quotes add column if not exists company_address text not null default 'AMBATO, PARROQUIA CUNCHIBAMBA';
alter table public.quotes add column if not exists materials text not null default '';
alter table public.quotes add column if not exists payment_terms text not null default '50% AL CONFIRMAR EL TRABAJO
50% CONTRAENTREGA';
alter table public.quotes add column if not exists closing_text text not null default 'ATENTAMENTE,';
alter table public.quotes add column if not exists signer_name text not null default 'TEC. JAIRO TERAN';
alter table public.quotes add column if not exists tax_percent numeric(5,2) not null default 0 check (tax_percent between 0 and 100);
notify pgrst, 'reload schema';
