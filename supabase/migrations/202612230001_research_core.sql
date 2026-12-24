-- Infraestructura aditiva. No modifica tablas de Talento, Auth, licencias ni Publicaciones.
begin;
create table public.micro_research_settings (
 id boolean primary key default true check(id),enabled boolean not null default false,
 allow_real_data boolean not null default false,updated_at timestamptz not null default now()
);
insert into public.micro_research_settings(id) values(true);
create table public.micro_research_access (
 user_id uuid primary key references auth.users(id),role text not null check(role in ('investigator','reviewer')),
 active boolean not null default true,granted_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create table public.micro_research_instruments (
 id uuid primary key default gen_random_uuid(),title text not null check(length(title) between 3 and 200),
 owner_id uuid not null references auth.users(id),stage text not null default 'theory' check(stage in ('theory','construct','operationalization','dimensions','items','expert_review','pilot','analysis','modification','reapplication','evidence','adequacy','published','retired')),
 draft jsonb not null check(jsonb_typeof(draft)='object' and octet_length(draft::text)<=1500000),lock_version integer not null default 1 check(lock_version>0),
 public_slug text unique check(public_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),public_summary jsonb,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.micro_research_collaborators (
 instrument_id uuid not null references public.micro_research_instruments(id),user_id uuid not null references auth.users(id),
 role text not null check(role in ('investigator','reviewer')),active boolean not null default true,
 primary key(instrument_id,user_id)
);
create table public.micro_research_versions (
 id uuid primary key default gen_random_uuid(),instrument_id uuid not null references public.micro_research_instruments(id),version integer not null check(version>0),
 definition jsonb not null check(jsonb_typeof(definition)='object' and jsonb_typeof(definition->'items')='array' and jsonb_array_length(definition->'items') between 1 and 150 and octet_length(definition::text)<=1500000),
 definition_hash text not null check(definition_hash ~ '^[a-f0-9]{64}$'),reason text not null check(length(btrim(reason)) between 10 and 3000),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),unique(instrument_id,version)
);
create table public.micro_research_bank_items (
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),title text not null check(length(title) between 1 and 300),
 state text not null check(state in ('draft','review','pilot_approved','needs_changes','retired')),shared boolean not null default false,
 current_version integer not null check(current_version>0),created_at timestamptz not null default now()
);
create table public.micro_research_item_versions (
 id uuid primary key default gen_random_uuid(),item_id uuid not null references public.micro_research_bank_items(id),version integer not null,
 definition jsonb not null check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=50000),
 reason text not null check(length(btrim(reason)) between 5 and 3000),created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),unique(item_id,version)
);
create table public.micro_research_version_items (
 version_id uuid not null references public.micro_research_versions(id),item_key text not null,bank_version_id uuid references public.micro_research_item_versions(id),primary key(version_id,item_key)
);
create table public.micro_research_consent_versions (
 id uuid primary key default gen_random_uuid(),document_id uuid not null default gen_random_uuid(),parent_id uuid references public.micro_research_consent_versions(id),created_by uuid not null references auth.users(id),version integer not null default 1,
 definition jsonb not null check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=100000),definition_hash text not null check(definition_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),unique(document_id,version)
);
create table public.micro_research_campaigns (
 id uuid primary key default gen_random_uuid(),created_by uuid not null references auth.users(id),name text not null check(length(name) between 3 and 200),
 slug text not null unique check(length(slug) between 6 and 160 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 access_hash text check(access_hash ~ '^[a-f0-9]{64}$'),status text not null default 'draft' check(status in ('draft','active','paused','closed','archived')),synthetic boolean not null default true,
 configuration jsonb not null check(jsonb_typeof(configuration)='object' and octet_length(configuration::text)<=150000),
 consent_version_id uuid not null references public.micro_research_consent_versions(id),opens_at timestamptz not null,closes_at timestamptz not null check(closes_at>opens_at),
 created_at timestamptz not null default now(),lock_version integer not null default 1
);
create table public.micro_research_campaign_versions (
 campaign_id uuid not null references public.micro_research_campaigns(id),version_id uuid not null references public.micro_research_versions(id),position integer not null check(position between 1 and 8),
 primary key(campaign_id,version_id),unique(campaign_id,position)
);
create table public.micro_research_invitations (
 id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.micro_research_campaigns(id),token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 label text not null check(length(label)<=160),created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),claimed_at timestamptz,revoked_at timestamptz
);
create table public.micro_research_participants (
 id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.micro_research_campaigns(id),
 recovery_hash text not null unique check(recovery_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default now(),unique(id,campaign_id)
);
create table public.micro_research_runs (
 id uuid primary key default gen_random_uuid(),participant_id uuid not null,campaign_id uuid not null references public.micro_research_campaigns(id),
 invitation_id uuid unique references public.micro_research_invitations(id),state text not null default 'active' check(state in ('active','completed','abandoned','withdrawn')),
 demographics jsonb not null default '{}' check(jsonb_typeof(demographics)='object' and octet_length(demographics::text)<10000),
 started_at timestamptz not null default now(),finished_at timestamptz,unique(participant_id,campaign_id),
 foreign key(participant_id,campaign_id) references public.micro_research_participants(id,campaign_id)
);
create table public.micro_research_consents (
 id uuid primary key default gen_random_uuid(),participant_id uuid not null references public.micro_research_participants(id),
 consent_version_id uuid not null references public.micro_research_consent_versions(id),adult_confirmed boolean not null check(adult_confirmed),
 scope text not null check(scope='research_primary'),accepted_at timestamptz not null default now(),unique(participant_id,consent_version_id)
);
create table public.micro_research_sessions (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references public.micro_research_runs(id),version_id uuid not null references public.micro_research_versions(id),
 status text not null default 'created' check(status in ('created','started','completed','abandoned','withdrawn')),
 layout jsonb not null check(jsonb_typeof(layout)='object'),revision integer not null default 0,started_at timestamptz,completed_at timestamptz,
 unique(run_id,version_id)
);
create table public.micro_research_responses (
 session_id uuid not null references public.micro_research_sessions(id),item_key text not null,value jsonb not null,
 updated_at timestamptz not null default now(),primary key(session_id,item_key),check(octet_length(value::text)<=40000)
);
create table public.micro_research_scores (
 session_id uuid primary key references public.micro_research_sessions(id),algorithm text not null,source_hash text not null check(source_hash ~ '^[a-f0-9]{64}$'),
 results jsonb not null check(jsonb_typeof(results)='object' and octet_length(results::text)<=500000),calculated_at timestamptz not null default now()
);
create table public.micro_research_analyses (
 id uuid primary key default gen_random_uuid(),version_id uuid not null,campaign_id uuid not null,
 foreign key(campaign_id,version_id) references public.micro_research_campaign_versions(campaign_id,version_id),
 created_by uuid not null references auth.users(id),method text not null,source_hash text not null,
 result jsonb not null check(jsonb_typeof(result)='object' and octet_length(result::text)<=4000000),created_at timestamptz not null default now()
);
create table public.micro_research_exclusions (
 id uuid primary key default gen_random_uuid(),session_id uuid not null references public.micro_research_sessions(id),
 excluded boolean not null,reason text not null check(length(btrim(reason)) between 10 and 3000),decided_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create table public.micro_research_evidence (
 id uuid primary key default gen_random_uuid(),instrument_id uuid not null references public.micro_research_instruments(id),version_id uuid references public.micro_research_versions(id),
 stage text not null,kind text not null check(kind in ('theory','method','expert','pilot','validity','limitation','change','ethics')),
 title text not null check(length(title) between 3 and 250),body text not null check(length(body) between 10 and 20000),reference text not null default '',
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create table public.micro_research_reviews (
 id uuid primary key default gen_random_uuid(),version_id uuid not null references public.micro_research_versions(id),reviewer_id uuid not null references auth.users(id),revision integer not null,
 status text not null default 'submitted'check(status in('draft','submitted')),comments jsonb not null default '{}' check(jsonb_typeof(comments)='object'and octet_length(comments::text)<=500000),ratings jsonb not null check(jsonb_typeof(ratings)='object' and octet_length(ratings::text)<=300000),notes text not null check(length(notes)<=15000),
 created_at timestamptz not null default now(),unique(version_id,reviewer_id,revision)
);
create table public.micro_research_review_invitations (
 id uuid primary key default gen_random_uuid(),version_id uuid not null references public.micro_research_versions(id),user_id uuid not null references auth.users(id),
 token_hash text not null unique,expires_at timestamptz not null,accepted_at timestamptz,created_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create table public.micro_research_publications (
 post_id uuid not null references public.blog_posts(id),campaign_id uuid not null references public.micro_research_campaigns(id),created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),primary key(post_id,campaign_id)
);
create table public.micro_research_privacy_requests (
 id uuid primary key default gen_random_uuid(),run_id uuid not null unique references public.micro_research_runs(id),requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','reviewed')),resolution text,resolved_by uuid references auth.users(id),resolved_at timestamptz
);
create table public.micro_research_openings (
 campaign_id uuid not null references public.micro_research_campaigns(id),opening_hash text not null,opened_at timestamptz not null default now(),primary key(campaign_id,opening_hash)
);
create table public.micro_research_rate_buckets (
 key_hash text not null,window_start timestamptz not null,hits integer not null check(hits>0),primary key(key_hash,window_start)
);
create table public.micro_research_media (
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),path text not null unique,mime text not null check(mime in ('image/png','image/jpeg','image/webp')),
 bytes integer not null check(bytes between 1 and 5000000),created_at timestamptz not null default now()
);
create index on public.micro_research_instruments(owner_id,updated_at desc);
create index on public.micro_research_versions(instrument_id,version desc);
create index on public.micro_research_collaborators(user_id) where active;
create index on public.micro_research_campaign_versions(version_id,campaign_id);
create index on public.micro_research_campaigns(created_by,status,created_at);
create index on public.micro_research_runs(campaign_id,state,started_at);
create index on public.micro_research_sessions(version_id,status,completed_at);
create index on public.micro_research_sessions(run_id,status);
create index on public.micro_research_analyses(campaign_id,version_id,created_at desc);
create index on public.micro_research_exclusions(session_id,created_at desc,id desc);
create index on public.micro_research_reviews(version_id,reviewer_id,revision desc);
create index on public.micro_research_rate_buckets(window_start);

create function public.micro_research_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from public.micro_research_settings where id),false);
$$;
create function public.micro_research_access_role() returns text language sql stable security definer set search_path='' as $$
 select case when not public.micro_research_enabled() or not public.micro_identity_active() then null
 when public.micro_is_root() then 'root' else (select role from public.micro_research_access where user_id=auth.uid() and active) end;
$$;
create function public.micro_research_can(p_instrument uuid,p_write boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select public.micro_research_access_role() is not null and (public.micro_is_root() or exists(
 select 1 from public.micro_research_instruments i where i.id=p_instrument and ((i.owner_id=auth.uid() and public.micro_research_access_role()='investigator') or exists(
 select 1 from public.micro_research_collaborators c where c.instrument_id=i.id and c.user_id=auth.uid() and c.active and (not p_write or(c.role='investigator'and public.micro_research_access_role()='investigator'))))));
$$;
create function public.micro_research_version_can(p_version uuid)returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.micro_research_versions v where v.id=p_version and public.micro_research_can(v.instrument_id,false)and(public.micro_research_can(v.instrument_id,true)or exists(select 1 from public.micro_research_review_invitations ri where ri.version_id=v.id and ri.user_id=auth.uid()and ri.accepted_at is not null)));
$$;
create function public.micro_research_campaign_can(p_campaign uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.micro_research_access_role() is not null and (public.micro_is_root() or (public.micro_research_access_role()='investigator' and exists(
 select 1 from public.micro_research_campaigns c where c.id=p_campaign and c.created_by=auth.uid()) and not exists(
 select 1 from public.micro_research_campaign_versions cv join public.micro_research_versions v on v.id=cv.version_id where cv.campaign_id=p_campaign and not public.micro_research_can(v.instrument_id,true))));
$$;
create function public.micro_research_immutable() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'Los registros científicos sellados no se sobrescriben ni se eliminan'; end $$;
create function public.micro_research_response_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.micro_research_sessions;
begin
 select * into s from public.micro_research_sessions where id=coalesce(new.session_id,old.session_id) for update;
 if s.status in ('completed','withdrawn') then raise exception 'La aplicación está cerrada'; end if;
 if tg_op<>'DELETE' and not exists(select 1 from public.micro_research_version_items where version_id=s.version_id and item_key=new.item_key) then raise exception 'Reactivo ajeno a la versión'; end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
create trigger research_response_guard before insert or update or delete on public.micro_research_responses for each row execute function public.micro_research_response_guard();

-- Ninguna tabla nueva se crea con acceso abierto. Las escrituras pasan por funciones autorizadas.
do $$ declare t text; begin
 foreach t in array array['settings','access','instruments','collaborators','versions','bank_items','item_versions','version_items','consent_versions','campaigns','campaign_versions','invitations','participants','runs','consents','sessions','responses','scores','analyses','exclusions','evidence','reviews','review_invitations','publications','privacy_requests','openings','rate_buckets','media'] loop
 execute format('alter table public.micro_research_%I enable row level security',t);
 execute format('revoke all on public.micro_research_%I from public,anon,authenticated',t);
 execute format('grant all on public.micro_research_%I to service_role',t);
 if t not in ('participants','rate_buckets') then execute format('grant select on public.micro_research_%I to authenticated',t); end if;
 end loop;
 foreach t in array array['versions','item_versions','version_items','consent_versions','consents','scores','analyses','exclusions','evidence','reviews','openings'] loop
 execute format('create trigger research_immutable before update or delete on public.micro_research_%I for each row execute function public.micro_research_immutable()',t);
 end loop;
end $$;
create policy research_settings_root on public.micro_research_settings for select to authenticated using(public.micro_is_root());
create policy research_access_self on public.micro_research_access for select to authenticated using(public.micro_identity_active() and (user_id=auth.uid() or public.micro_is_root()));
create policy research_instruments_scope on public.micro_research_instruments for select to authenticated using(public.micro_research_can(id,true));
create policy research_collaborators_scope on public.micro_research_collaborators for select to authenticated using(public.micro_research_can(instrument_id,true));
create policy research_versions_keys on public.micro_research_versions for select to authenticated using(public.micro_research_can(instrument_id,true));
create policy research_bank_scope on public.micro_research_bank_items for select to authenticated using(public.micro_research_access_role() in ('root','investigator') and (public.micro_is_root() or owner_id=auth.uid() or (shared and state='pilot_approved')));
create policy research_item_versions_scope on public.micro_research_item_versions for select to authenticated using(exists(select 1 from public.micro_research_bank_items b where b.id=item_id));
create policy research_version_items_scope on public.micro_research_version_items for select to authenticated using(exists(select 1 from public.micro_research_versions v where v.id=version_id));
create policy research_consent_scope on public.micro_research_consent_versions for select to authenticated using(public.micro_research_access_role() in ('root','investigator') and (public.micro_is_root() or created_by=auth.uid()));
create policy research_campaign_scope on public.micro_research_campaigns for select to authenticated using(public.micro_research_campaign_can(id));
create policy research_campaign_versions_scope on public.micro_research_campaign_versions for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_invitation_scope on public.micro_research_invitations for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_runs_scope on public.micro_research_runs for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_sessions_scope on public.micro_research_sessions for select to authenticated using(exists(select 1 from public.micro_research_runs r where r.id=run_id and public.micro_research_campaign_can(r.campaign_id)));
create policy research_responses_scope on public.micro_research_responses for select to authenticated using(exists(select 1 from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where s.id=session_id and public.micro_research_campaign_can(r.campaign_id)));
create policy research_scores_scope on public.micro_research_scores for select to authenticated using(exists(select 1 from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where s.id=session_id and public.micro_research_campaign_can(r.campaign_id)));
create policy research_consents_scope on public.micro_research_consents for select to authenticated using(exists(select 1 from public.micro_research_runs r where r.participant_id=micro_research_consents.participant_id and public.micro_research_campaign_can(r.campaign_id)));
create policy research_analysis_scope on public.micro_research_analyses for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_exclusions_scope on public.micro_research_exclusions for select to authenticated using(exists(select 1 from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where s.id=session_id and public.micro_research_campaign_can(r.campaign_id)));
create policy research_evidence_scope on public.micro_research_evidence for select to authenticated using(public.micro_research_can(instrument_id,false));
create policy research_reviews_scope on public.micro_research_reviews for select to authenticated using(exists(select 1 from public.micro_research_versions v where v.id=version_id and (public.micro_research_can(v.instrument_id,true) or (reviewer_id=auth.uid() and public.micro_research_can(v.instrument_id,false)))));
create policy research_review_invites_scope on public.micro_research_review_invitations for select to authenticated using(public.micro_research_access_role() is not null and (user_id=auth.uid() or exists(select 1 from public.micro_research_versions v where v.id=version_id and public.micro_research_can(v.instrument_id,true))));
create policy research_publication_scope on public.micro_research_publications for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_privacy_root on public.micro_research_privacy_requests for select to authenticated using(public.micro_is_root());
create policy research_openings_scope on public.micro_research_openings for select to authenticated using(public.micro_research_campaign_can(campaign_id));
create policy research_media_scope on public.micro_research_media for select to authenticated using(public.micro_research_access_role() in ('root','investigator') and (owner_id=auth.uid() or public.micro_is_root()));
revoke all on function public.micro_research_enabled(),public.micro_research_access_role(),public.micro_research_can(uuid,boolean),public.micro_research_campaign_can(uuid),public.micro_research_version_can(uuid),public.micro_research_immutable(),public.micro_research_response_guard() from public,anon;
grant execute on function public.micro_research_enabled(),public.micro_research_access_role(),public.micro_research_can(uuid,boolean),public.micro_research_campaign_can(uuid),public.micro_research_version_can(uuid) to authenticated,service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('microrealidades-research','microrealidades-research',false,5000000,array['image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
create policy research_media_storage_guard on storage.objects as restrictive for all to authenticated using(bucket_id<>'microrealidades-research') with check(bucket_id<>'microrealidades-research');
create policy research_media_storage_anon_guard on storage.objects as restrictive for all to anon using(bucket_id<>'microrealidades-research') with check(bucket_id<>'microrealidades-research');
notify pgrst,'reload schema';
commit;
