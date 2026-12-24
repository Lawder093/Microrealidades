begin;
create unique index research_analysis_source on public.micro_research_analyses(campaign_id,version_id,method,source_hash);
create function public.micro_research_review_context(p_version uuid)returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.micro_research_versions;
begin
 select * into v from public.micro_research_versions where id=p_version and public.micro_research_version_can(id);
 if not found then raise exception 'Versión de revisión no autorizada' using errcode='42501';end if;
 return jsonb_build_object('versions',jsonb_build_array(jsonb_build_object('id',v.id,'definition',public.micro_research_redact(v.definition))));
end $$;
create function public.micro_research_export_audit(p_campaign uuid,p_version uuid,p_format text,p_rows integer,p_authorization text default null)returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_research_campaign_can(p_campaign)or not exists(select 1 from public.micro_research_campaign_versions where campaign_id=p_campaign and version_id=p_version)then raise exception 'Exportación no autorizada' using errcode='42501';end if;
 if p_rows not between 0 and 2001 or p_format not in ('raw','recoded','json','dictionary','report','versions','qualitative-reviewed','analysis-computed')then raise exception 'Formato no autorizado';end if;
 perform public.micro_audit('research.export',null,p_campaign::text,jsonb_build_object('versionId',p_version,'format',p_format,'rows',p_rows,'authorizationReference',case when p_format='qualitative-reviewed'then left(p_authorization,1000)else null end));
end $$;
-- Un análisis histórico con protocolos posteriormente retirados requiere revisión.
-- Se conserva el snapshot, pero no se sigue ofreciendo su contenido como un análisis vigente.
create function public.micro_research_analysis_current(p_id uuid)returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.micro_research_analyses a where a.id=p_id and public.micro_research_campaign_can(a.campaign_id)and not exists(
 select 1 from jsonb_array_elements_text(coalesce(a.result->'sessionIds','[]'))j join public.micro_research_sessions s on s.id=j::uuid where s.status='withdrawn'));
$$;
drop policy research_analysis_scope on public.micro_research_analyses;
create policy research_analysis_scope on public.micro_research_analyses for select to authenticated using(public.micro_research_analysis_current(id));
revoke all on function public.micro_research_review_context(uuid),public.micro_research_export_audit(uuid,uuid,text,integer,text),public.micro_research_analysis_current(uuid)from public,anon;
grant execute on function public.micro_research_review_context(uuid),public.micro_research_export_audit(uuid,uuid,text,integer,text),public.micro_research_analysis_current(uuid)to authenticated;
create function public.micro_research_bank_usage(p_item uuid)returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.micro_research_access_role()not in ('root','investigator')or not exists(select 1 from public.micro_research_bank_items b where b.id=p_item and(b.owner_id=auth.uid()or public.micro_is_root()or(b.shared and b.state='pilot_approved')))then raise exception 'Banco no autorizado' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(g))from(select iv.version bank_version,vi.version_id,r.campaign_id,count(*)filter(where s.status='completed')completed,count(*)filter(where s.status='started')started
 from public.micro_research_item_versions iv join public.micro_research_version_items vi on vi.bank_version_id=iv.id join public.micro_research_sessions s on s.version_id=vi.version_id join public.micro_research_runs r on r.id=s.run_id
 where iv.item_id=p_item and public.micro_research_campaign_can(r.campaign_id)group by iv.version,vi.version_id,r.campaign_id)g),'[]');
end $$;
drop policy research_media_scope on public.micro_research_media;
create policy research_media_scope on public.micro_research_media for select to authenticated using(public.micro_research_access_role()in('root','investigator')and(owner_id=auth.uid()or public.micro_is_root()or exists(
 select 1 from public.micro_research_item_versions iv join public.micro_research_bank_items b on b.id=iv.item_id where b.shared and b.state='pilot_approved'and iv.definition->>'imageId'=micro_research_media.id::text)));
revoke all on function public.micro_research_bank_usage(uuid)from public,anon;
grant execute on function public.micro_research_bank_usage(uuid)to authenticated;
notify pgrst,'reload schema';
commit;
