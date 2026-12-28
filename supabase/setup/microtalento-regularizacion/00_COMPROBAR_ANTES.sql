-- SOLO LECTURA. Contadores operativos; no exponen identidades o respuestas.
-- No prueban presencia continua ni sustituyen revisar tráfico y acordar una ventana.
select now() as checked_at,
 (select count(*) from public.micro_sessions where revoked_at is null and last_seen_at>now()-interval '30 minutes') as identities_seen_30m,
 (select max(last_seen_at) from public.micro_sessions where revoked_at is null) as last_identity_seen,
 (select count(*) from public.micro_candidate_drafts where updated_at>now()-interval '30 minutes') as draft_writes_30m,
 (select max(updated_at) from public.micro_candidate_drafts) as last_draft_write,
 (select count(*) from public.sesiones_evaluacion where estado='en_progreso' and iniciado_en>now()-interval '3 hours') as recently_started_unfinished,
 (select count(*) from public.sesiones_evaluacion where finalizado_en>now()-interval '30 minutes') as completed_30m,
 (select max(finalizado_en) from public.sesiones_evaluacion) as last_completion,
 (select count(*) from public.eventos_seguridad where created_at>now()-interval '30 minutes') as candidate_events_30m;

select
 (select count(*) from public.sesiones_evaluacion) as applications,
 (select count(*) from public.baterias) as batteries,
 to_regclass('public.micro_user_access') is not null as individual_access_installed,
 to_regprocedure('public.micro_can_tool(uuid,text,text)') is not null as tool_permissions_installed,
 (select not public from storage.buckets where id='evaluaciones-pdf') as pdf_bucket_private;

select n.nspname as schema,c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in ('baterias','sesiones_evaluacion','micro_candidate_drafts','micro_talent_contacts','micro_talent_contact_revisions','micro_talent_delegations','micro_user_access'))
 or (n.nspname='storage' and c.relname='objects');
