begin;
create function public.micro_ats_assessment_index(p_workspace uuid,p_client uuid default null,p_vacancy uuid default null)returns jsonb language plpgsql security definer set search_path=''as $$declare result jsonb;begin
 if not public.micro_identity_active()or not public.micro_can_workspace(p_workspace,'microtalento')then raise exception 'Resultados no autorizados'using errcode='42501';end if;
 with permitted as(select a.id,s.estado,s.finalizado_en,s.pdf_path,s.resultados from public.micro_ats_applications a left join public.sesiones_evaluacion s on s.id=a.session_id where a.workspace_id=p_workspace and public.micro_ats_can(a.client_id,'results')and(p_client is null or a.client_id=p_client)and(p_vacancy is null or a.vacancy_id=p_vacancy))
 select jsonb_build_object('items',coalesce((select jsonb_object_agg(x.id,jsonb_build_object('status',x.estado,'completedAt',x.finalizado_en,'reportAvailable',x.estado='completado'and x.resultados is not null,'summary',case when x.estado='completado'then x.resultados->'globalScore'else null end))from(select *from permitted limit 500)x),'{}'),
 'metrics',jsonb_build_object('evaluationsPending',count(*)filter(where estado='creado'),'evaluationsStarted',count(*)filter(where estado='en_progreso'),'evaluationsCompleted',count(*)filter(where estado='completado'),'withoutAssessment',count(*)filter(where estado is null)))into result from permitted;
 return result;
end $$;
revoke all on function public.micro_ats_assessment_index(uuid,uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_assessment_index(uuid,uuid,uuid)to authenticated;
create function public.micro_ats_limited_records(p_workspace uuid)returns jsonb language sql stable security definer set search_path=''as $$
 select coalesce(jsonb_agg(to_jsonb(r)),'[]')from public.micro_ats_records r join public.micro_ats_clients c on c.id=r.client_id where c.workspace_id=p_workspace and public.micro_can_workspace(p_workspace,'microtalento')and((r.kind='presentation'and r.shared_with_client and public.micro_ats_can(c.id,'shared'))or(r.kind='activity'and r.data->>'assignee'=auth.uid()::text and public.micro_ats_can(c.id,'tasks')));
$$;
create function public.micro_ats_task_progress(p_record uuid,p_expected integer,p_status text,p_evidence text)returns void language plpgsql security definer set search_path=''as $$declare r public.micro_ats_records;begin
 select *into r from public.micro_ats_records where id=p_record for update;
 if r.id is null or r.kind<>'activity'or r.data->>'assignee'<>auth.uid()::text or not public.micro_ats_can(r.client_id,'tasks')then raise exception 'Tarea no asignada'using errcode='42501';end if;
 if p_status not in('Pendiente','En curso','Bloqueada','En revisión','Completada')or length(p_evidence)>6000 then raise exception 'Estado o evidencia inválidos';end if;
 if r.revision<>p_expected then raise exception 'Otra revisión se guardó primero'using errcode='40001';end if;
 update public.micro_ats_records set data=data||jsonb_build_object('status',p_status,'evidence',p_evidence),revision=revision+1,updated_at=now()where id=r.id;
 insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(r.client_id,r.id,'task.progress',auth.uid(),jsonb_build_object('status',p_status));
end $$;
create function public.micro_ats_document_scope(p_document uuid,p_workspace uuid)returns boolean language sql stable security definer set search_path=''as $$select public.micro_identity_active()and public.micro_can_workspace(p_workspace,'microtalento')and exists(select 1 from public.micro_ats_documents d join public.micro_ats_clients c on c.id=d.client_id where d.id=p_document and c.workspace_id=p_workspace and(public.micro_ats_can(c.id,'documents')or(d.shared_with_client and public.micro_ats_can(c.id,'shared'))));$$;
revoke all on function public.micro_ats_limited_records(uuid),public.micro_ats_task_progress(uuid,integer,text,text),public.micro_ats_document_scope(uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_limited_records(uuid),public.micro_ats_task_progress(uuid,integer,text,text),public.micro_ats_document_scope(uuid,uuid)to authenticated;

create function public.micro_ats_capabilities(p_workspace uuid,p_client uuid default null)returns jsonb language sql stable security definer set search_path=''as $$
 select jsonb_build_object('create_client',public.micro_ats_workspace_can(p_workspace,'create_client'),'templates',public.micro_ats_workspace_can(p_workspace,'templates'),
 'crm',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'crm')else public.micro_ats_can(p_client,'crm')end,
 'profiles',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'profiles')else public.micro_ats_can(p_client,'profiles')end,
 'people',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'people')else public.micro_ats_can(p_client,'people')end,
 'records',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'records')else public.micro_ats_can(p_client,'records')end,
 'results',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'results')else public.micro_ats_can(p_client,'results')end,
 'hire',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'hire')else public.micro_ats_can(p_client,'hire')end,
 'documents',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'documents')else public.micro_ats_can(p_client,'documents')end,
 'commercial',case when p_client is null then public.micro_ats_workspace_can(p_workspace,'commercial')else public.micro_ats_can(p_client,'commercial')end,
 'tasks',public.micro_ats_workspace_can(p_workspace,'tasks'),'shared',public.micro_ats_workspace_can(p_workspace,'shared'),'manage',public.micro_ats_workspace_can(p_workspace,'manage'));
$$;
revoke all on function public.micro_ats_capabilities(uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_capabilities(uuid,uuid)to authenticated;

create function public.micro_ats_document_list(p_workspace uuid,p_application uuid default null)returns jsonb language sql stable security definer set search_path=''as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'client_id',d.client_id,'application_id',d.application_id,'name',d.name,'mime',d.mime,'size',d.size,'shared_with_client',d.shared_with_client,'created_at',d.created_at)),'[]')from public.micro_ats_documents d join public.micro_ats_clients c on c.id=d.client_id where c.workspace_id=p_workspace and(p_application is null or d.application_id=p_application)and public.micro_can_workspace(p_workspace,'microtalento')and(public.micro_ats_can(c.id,'documents')or(d.shared_with_client and public.micro_ats_can(c.id,'shared')));
$$;
revoke all on function public.micro_ats_document_list(uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_document_list(uuid,uuid)to authenticated;
notify pgrst,'reload schema';
commit;
