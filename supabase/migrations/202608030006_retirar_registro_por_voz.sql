-- Retira el módulo de voz sin borrar los movimientos financieros confirmados.
update public.income_transactions set origin = 'manual' where origin = 'voice';
update public.expense_transactions set origin = 'manual' where origin = 'voice';
update public.audit_logs set origin = 'manual' where origin = 'voice';

drop function if exists public.confirm_voice_movements(jsonb, text);
drop table if exists public.pending_movements cascade;
drop table if exists public.voice_interpretations cascade;
drop table if exists public.voice_registrations cascade;
drop type if exists public.voice_status;

delete from public.app_settings where key = 'voice';
