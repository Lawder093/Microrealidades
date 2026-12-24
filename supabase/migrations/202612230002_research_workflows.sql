-- Escrituras transaccionales y lecturas acotadas del laboratorio. No toca aplicaciones de Talento.
begin;
create function public.micro_research_digest(p_value jsonb) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to(p_value::text,'UTF8')),'hex');
$$;
create function public.micro_research_redact(p_value jsonb) returns jsonb language sql immutable set search_path='' as $$
 select (p_value-'scoring'-'interpretations'-'interpretationApproval')||jsonb_build_object('items',coalesce((select jsonb_agg(i-'correct'-'scores'-'reverse'-'weight'-'scoring') from jsonb_array_elements(p_value->'items')i),'[]'));
$$;
create function public.micro_research_command(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor text:=public.micro_research_access_role(); i public.micro_research_instruments; b public.micro_research_bank_items; c public.micro_research_campaigns;
 v public.micro_research_versions; invitation public.micro_research_review_invitations; nid uuid; n integer; x jsonb; result jsonb; target uuid; decision text; consent_parent public.micro_research_consent_versions;
begin
 if actor is null and not(p_action='review.accept' and public.micro_research_enabled() and public.micro_identity_active()) then raise exception 'Laboratorio no autorizado' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>2000000 then raise exception 'Solicitud inválida'; end if;
 if p_action='access.grant' then
  if actor<>'root' then raise exception 'Solo superadministración autoriza colaboradores' using errcode='42501'; end if;
  target:=(p_data->>'userId')::uuid;
  if p_data->>'role' not in ('investigator','reviewer') or not exists(select 1 from auth.users where id=target and email_confirmed_at is not null) then raise exception 'Cuenta o rol no disponible'; end if;
  insert into public.micro_research_access(user_id,role,active,granted_by)values(target,p_data->>'role',(p_data->>'active')::boolean,auth.uid()) on conflict(user_id)do update set role=excluded.role,active=excluded.active,granted_by=excluded.granted_by;
  result:=jsonb_build_object('ok',true);
 elsif p_action='collaborator.set' then
  target:=(p_data->>'userId')::uuid;
  if not public.micro_research_can((p_data->>'instrumentId')::uuid,true)or not exists(select 1 from public.micro_research_access a where a.user_id=target and a.active and a.role='investigator')then raise exception 'Asigna previamente el permiso general de investigador y verifica el instrumento' using errcode='42501';end if;
  insert into public.micro_research_collaborators(instrument_id,user_id,role,active)values((p_data->>'instrumentId')::uuid,target,'investigator',(p_data->>'active')::boolean)on conflict(instrument_id,user_id)do update set role='investigator',active=excluded.active;
  result:=jsonb_build_object('ok',true);
 elsif p_action='instrument.create' then
  if actor not in ('root','investigator') then raise exception 'Permiso de construcción requerido' using errcode='42501'; end if;
  insert into public.micro_research_instruments(title,owner_id,draft)values(p_data->'definition'->>'name',auth.uid(),p_data->'definition')returning id into nid;
  result:=jsonb_build_object('id',nid,'lockVersion',1);
 elsif p_action in ('instrument.save','instrument.freeze','instrument.stage','instrument.publish') then
  select * into i from public.micro_research_instruments where id=(p_data->>'id')::uuid and public.micro_research_can(id,true) for update;
  if not found then raise exception 'Instrumento no autorizado' using errcode='42501'; end if;
  if (p_data->>'expected')::integer is distinct from i.lock_version then raise exception 'Otra revisión fue guardada primero. Recarga.' using errcode='40001'; end if;
  if p_action='instrument.save' then
   update public.micro_research_instruments set draft=p_data->'definition',title=p_data->'definition'->>'name',lock_version=lock_version+1,updated_at=now()where id=i.id;
  elsif p_action='instrument.freeze' then
   if length(btrim(p_data->>'reason'))not between 10 and 3000 then raise exception 'Documenta el motivo de versión'; end if;
   select coalesce(max(version),0)+1 into n from public.micro_research_versions where instrument_id=i.id;
   insert into public.micro_research_versions(instrument_id,version,definition,definition_hash,reason,created_by)values(i.id,n,i.draft,public.micro_research_digest(i.draft),p_data->>'reason',auth.uid())returning id into nid;
   for x in select value from jsonb_array_elements(i.draft->'items')loop
    if x ? 'imageId' and not exists(select 1 from public.micro_research_media m where m.id=(x->>'imageId')::uuid and (actor='root' or m.owner_id=auth.uid() or exists(select 1 from public.micro_research_item_versions iv join public.micro_research_bank_items bi on bi.id=iv.item_id where bi.shared and bi.state='pilot_approved' and iv.definition->>'imageId'=x->>'imageId')))then raise exception 'Imagen no autorizada' using errcode='42501';end if;
    if x ? 'bankVersionId' and not exists(select 1 from public.micro_research_item_versions iv join public.micro_research_bank_items bi on bi.id=iv.item_id where iv.id=(x->>'bankVersionId')::uuid and (bi.owner_id=auth.uid() or actor='root' or (bi.shared and bi.state='pilot_approved'))) then raise exception 'Reactivo de banco no autorizado' using errcode='42501'; end if;
    insert into public.micro_research_version_items(version_id,item_key,bank_version_id)values(nid,x->>'id',(x->>'bankVersionId')::uuid);
   end loop;
   update public.micro_research_instruments set lock_version=lock_version+1,updated_at=now()where id=i.id;
  elsif p_action='instrument.stage' then
   if p_data->>'stage'='published' then raise exception 'Usa la publicación controlada'; end if;
   if length(btrim(p_data->>'reason'))<10 then raise exception 'Documenta la decisión metodológica'; end if;
   update public.micro_research_instruments set stage=p_data->>'stage',lock_version=lock_version+1,updated_at=now()where id=i.id;
   insert into public.micro_research_evidence(instrument_id,stage,kind,title,body,created_by)values(i.id,p_data->>'stage','change','Cambio de etapa',p_data->>'reason',auth.uid());
  else
   if actor<>'root' or length(btrim(p_data->>'reason'))<40 then raise exception 'La publicación requiere revisión expresa de superadministración' using errcode='42501'; end if;
   select * into v from public.micro_research_versions where id=(p_data->>'versionId')::uuid and instrument_id=i.id;
   if not found or length(v.definition->>'limitations')<30 or length(v.definition->>'theory')<30 or jsonb_array_length(v.definition->'references')<1 then raise exception 'Documenta fundamentos, límites y referencias antes de publicar'; end if;
   update public.micro_research_instruments set stage='published',public_slug=coalesce(public_slug,'instrumento-'||replace(i.id::text,'-','')),
    public_summary=jsonb_build_object('name',v.definition->>'name','description',v.definition->>'description','authors',v.definition->>'authors','area',v.definition->>'area','objective',v.definition->>'objective','population',v.definition->>'population','limitations',v.definition->>'limitations','references',v.definition->'references','version',v.version,'versionId',v.id,'experimental',true),lock_version=lock_version+1,updated_at=now()where id=i.id;
   insert into public.micro_research_evidence(instrument_id,version_id,stage,kind,title,body,created_by)values(i.id,v.id,'published','method','Revisión para publicación controlada',p_data->>'reason',auth.uid());
  end if;
  result:=jsonb_build_object('id',i.id,'versionId',nid,'version',n,'lockVersion',i.lock_version+1);
 elsif p_action='bank.save' then
  if actor not in ('root','investigator') then raise exception 'Banco no autorizado' using errcode='42501'; end if;
  if length(btrim(p_data->>'reason'))<5 then raise exception 'Documenta la modificación'; end if;
  if p_data->>'id' is null then
   insert into public.micro_research_bank_items(owner_id,title,state,shared,current_version)values(auth.uid(),left(p_data->'definition'->>'prompt',300),p_data->'definition'->>'state',coalesce((p_data->>'shared')::boolean,false),1)returning * into b;n:=1;
  else
   select * into b from public.micro_research_bank_items where id=(p_data->>'id')::uuid and (owner_id=auth.uid() or actor='root')for update;
   if not found then raise exception 'Reactivo no autorizado' using errcode='42501'; end if;
   if (p_data->>'expected')::integer is distinct from b.current_version then raise exception 'El reactivo tiene una revisión nueva' using errcode='40001'; end if;
   n:=b.current_version+1;
   update public.micro_research_bank_items set title=left(p_data->'definition'->>'prompt',300),state=p_data->'definition'->>'state',shared=coalesce((p_data->>'shared')::boolean,false),current_version=n where id=b.id;
  end if;
  insert into public.micro_research_item_versions(item_id,version,definition,reason,created_by)values(b.id,n,p_data->'definition',p_data->>'reason',auth.uid())returning id into nid;
  result:=jsonb_build_object('id',b.id,'version',n,'versionId',nid);
 elsif p_action='consent.create' then
  if actor not in ('root','investigator') then raise exception 'Consentimiento no autorizado' using errcode='42501'; end if;
  if p_data->>'previousId'is not null then
   select * into consent_parent from public.micro_research_consent_versions where id=(p_data->>'previousId')::uuid and(created_by=auth.uid()or actor='root')for update;
   if not found then raise exception 'Consentimiento anterior no autorizado' using errcode='42501';end if;
   select coalesce(max(version),0)+1 into n from public.micro_research_consent_versions where document_id=consent_parent.document_id;
  else n:=1;end if;
  insert into public.micro_research_consent_versions(document_id,parent_id,version,created_by,definition,definition_hash)values(coalesce(consent_parent.document_id,gen_random_uuid()),consent_parent.id,n,auth.uid(),p_data->'definition',public.micro_research_digest(p_data->'definition'))returning id into nid;result:=jsonb_build_object('id',nid,'version',n);
 elsif p_action='campaign.create' then
  if actor not in ('root','investigator') then raise exception 'Campaña no autorizada' using errcode='42501'; end if;
  x:=p_data->'configuration';
  if jsonb_array_length(x->'versionIds')not between 1 and 8 or (not (x->>'synthetic')::boolean and not(select allow_real_data from public.micro_research_settings where id)) then raise exception 'Solo se permiten campañas sintéticas hasta la autorización institucional'; end if;
  if not exists(select 1 from public.micro_research_consent_versions where id=(x->>'consentVersionId')::uuid and (created_by=auth.uid()or actor='root'))then raise exception 'Consentimiento no autorizado' using errcode='42501'; end if;
  if exists(select 1 from jsonb_array_elements_text(x->'versionIds')j where not exists(select 1 from public.micro_research_versions allowed_version where allowed_version.id=j::uuid and public.micro_research_can(allowed_version.instrument_id,true)))then raise exception 'Versión no autorizada' using errcode='42501'; end if;
  if (select count(distinct instrument_id) from public.micro_research_versions where id in(select value::uuid from jsonb_array_elements_text(x->'versionIds')))<>jsonb_array_length(x->'versionIds')then raise exception 'Selecciona una versión por instrumento, sin repetir'; end if;
  insert into public.micro_research_campaigns(id,access_hash,created_by,name,slug,synthetic,configuration,consent_version_id,opens_at,closes_at)values(coalesce((p_data->>'id')::uuid,gen_random_uuid()),p_data->>'accessHash',auth.uid(),x->>'name','pilotaje-'||replace(gen_random_uuid()::text,'-',''),(x->>'synthetic')::boolean,x,(x->>'consentVersionId')::uuid,(x->>'opensAt')::timestamptz,(x->>'closesAt')::timestamptz)returning id into nid;
  insert into public.micro_research_campaign_versions(campaign_id,version_id,position)select nid,value::uuid,ordinality from jsonb_array_elements_text(x->'versionIds')with ordinality;
  result:=jsonb_build_object('id',nid);
 elsif p_action in ('campaign.state','invitation.create','invitation.revoke','publication.link') then
  select * into c from public.micro_research_campaigns where id=(p_data->>'campaignId')::uuid and public.micro_research_campaign_can(id)for update;
  if not found then raise exception 'Campaña no autorizada' using errcode='42501'; end if;
  if p_action='campaign.state' then
   decision:=p_data->>'state';if decision not in ('active','paused','closed','archived')then raise exception 'Estado de campaña inválido'; end if;
   if decision='active' and (c.closes_at<=now() or (not c.synthetic and not(select allow_real_data from public.micro_research_settings where id)))then raise exception 'Campaña fuera de vigencia o pendiente de autorización'; end if;
   update public.micro_research_campaigns set status=decision,lock_version=lock_version+1 where id=c.id;
  elsif p_action='invitation.create' then
   insert into public.micro_research_invitations(id,campaign_id,token_hash,label,created_by)values((p_data->>'invitationId')::uuid,c.id,p_data->>'tokenHash',coalesce(p_data->>'label',''),auth.uid())returning id into nid;
  elsif p_action='invitation.revoke' then
   update public.micro_research_invitations set revoked_at=now()where id=(p_data->>'invitationId')::uuid and campaign_id=c.id and claimed_at is null and revoked_at is null;
   if not found then raise exception 'Una invitación utilizada no se reasigna ni se recicla'; end if;
  else
   if not public.micro_has_editorial('publish') then raise exception 'Se requiere autorización editorial para vincular una publicación' using errcode='42501'; end if;
   if not exists(select 1 from public.blog_posts where id=(p_data->>'postId')::uuid and is_published and not is_archived and published_at<=now())then raise exception 'Selecciona una publicación pública revisada'; end if;
   if c.configuration->>'modality'<>'open' then raise exception 'La divulgación pública solo admite campañas abiertas'; end if;
   insert into public.micro_research_publications(post_id,campaign_id,created_by)values((p_data->>'postId')::uuid,c.id,auth.uid())on conflict do nothing;
  end if;
  result:=jsonb_build_object('ok',true,'id',nid);
 elsif p_action in ('evidence.add','review.invite') then
  select * into i from public.micro_research_instruments where id=(p_data->>'instrumentId')::uuid and public.micro_research_can(id,true);
  if not found then raise exception 'Instrumento no autorizado' using errcode='42501'; end if;
  if p_data->>'versionId' is not null and not exists(select 1 from public.micro_research_versions where id=(p_data->>'versionId')::uuid and instrument_id=i.id)then raise exception 'Versión ajena al instrumento'; end if;
  if p_action='evidence.add' then
   insert into public.micro_research_evidence(instrument_id,version_id,stage,kind,title,body,reference,created_by)values(i.id,(p_data->>'versionId')::uuid,i.stage,p_data->>'kind',p_data->>'title',p_data->>'body',coalesce(p_data->>'reference',''),auth.uid())returning id into nid;
  else
   if not exists(select 1 from auth.users where id=(p_data->>'userId')::uuid and email_confirmed_at is not null)then raise exception 'El especialista necesita un Micro ID confirmado'; end if;
   insert into public.micro_research_review_invitations(version_id,user_id,token_hash,expires_at,created_by)values((p_data->>'versionId')::uuid,(p_data->>'userId')::uuid,p_data->>'tokenHash',now()+interval '7 days',auth.uid())returning id into nid;
  end if;
  result:=jsonb_build_object('id',nid);
 elsif p_action='review.accept' then
  select * into invitation from public.micro_research_review_invitations where token_hash=p_data->>'tokenHash' and user_id=auth.uid() and accepted_at is null and expires_at>now()for update;
  if not found then raise exception 'Invitación de revisión no disponible para esta cuenta' using errcode='42501'; end if;
  insert into public.micro_research_access(user_id,role,granted_by)values(auth.uid(),'reviewer',invitation.created_by)on conflict(user_id)do nothing;
  select * into v from public.micro_research_versions where id=invitation.version_id;
  insert into public.micro_research_collaborators(instrument_id,user_id,role)values(v.instrument_id,auth.uid(),'reviewer')on conflict(instrument_id,user_id)do update set active=true;
  update public.micro_research_review_invitations set accepted_at=now()where id=invitation.id;result:=jsonb_build_object('id',v.instrument_id,'versionId',v.id);
 elsif p_action='review.save' then
  select * into v from public.micro_research_versions where id=(p_data->>'versionId')::uuid and public.micro_research_version_can(id)for update;
  if not found then raise exception 'Revisión no autorizada' using errcode='42501'; end if;
  select coalesce(max(revision),0)+1 into n from public.micro_research_reviews where version_id=v.id and reviewer_id=auth.uid();
  insert into public.micro_research_reviews(version_id,reviewer_id,revision,status,comments,ratings,notes)values(v.id,auth.uid(),n,case when(p_data->>'final')::boolean is false then'draft'else'submitted'end,coalesce(p_data->'comments','{}'),p_data->'ratings',coalesce(p_data->>'notes',''))returning id into nid;result:=jsonb_build_object('id',nid,'revision',n);
 elsif p_action='exclusion.save' then
  if not exists(select 1 from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where s.id=(p_data->>'sessionId')::uuid and public.micro_research_campaign_can(r.campaign_id))then raise exception 'Protocolo no autorizado' using errcode='42501'; end if;
  insert into public.micro_research_exclusions(session_id,excluded,reason,decided_by)values((p_data->>'sessionId')::uuid,(p_data->>'excluded')::boolean,p_data->>'reason',auth.uid())returning id into nid;result:=jsonb_build_object('id',nid);
 elsif p_action='privacy.resolve' then
  if actor<>'root' or length(btrim(p_data->>'resolution'))<30 then raise exception 'Documenta la revisión de privacidad como superadministración' using errcode='42501'; end if;
  update public.micro_research_privacy_requests set status='reviewed',resolution=p_data->>'resolution',resolved_by=auth.uid(),resolved_at=now()where id=(p_data->>'id')::uuid;result:=jsonb_build_object('ok',true);
 else raise exception 'Operación de investigación desconocida'; end if;
 perform public.micro_audit('research.'||p_action,null,coalesce(result->>'id',p_data->>'id',p_data->>'campaignId'),jsonb_build_object('version',result->'version','state',p_data->>'state'));
 return result;
end $$;

create function public.micro_research_snapshot(p_instrument uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor text:=public.micro_research_access_role(); result jsonb;
begin
 if actor is null then raise exception 'Laboratorio no autorizado' using errcode='42501'; end if;
 if p_instrument is not null and not public.micro_research_can(p_instrument,false)then raise exception 'Instrumento no autorizado' using errcode='42501'; end if;
 select jsonb_build_object('role',actor,'userId',auth.uid(),'syntheticOnly',not(select allow_real_data from public.micro_research_settings where id),
 'instruments',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'stage',i.stage,'area',i.draft->>'area','updatedAt',i.updated_at,'canWrite',public.micro_research_can(i.id,true),'publicSlug',i.public_slug))from public.micro_research_instruments i where public.micro_research_can(i.id,false)),'[]'),
 'instrument',(select jsonb_build_object('id',i.id,'title',i.title,'stage',i.stage,'lockVersion',i.lock_version,'canWrite',public.micro_research_can(i.id,true),'draft',case when public.micro_research_can(i.id,true)then i.draft else public.micro_research_redact(coalesce((select rv.definition from public.micro_research_versions rv where rv.instrument_id=i.id and public.micro_research_version_can(rv.id)order by rv.version desc limit 1),'{}'))end)from public.micro_research_instruments i where i.id=p_instrument),
 'versions',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'instrumentId',v.instrument_id,'version',v.version,'hash',v.definition_hash,'reason',v.reason,'createdAt',v.created_at,'definition',case when public.micro_research_can(v.instrument_id,true)then v.definition else public.micro_research_redact(v.definition)end)order by v.version desc)from public.micro_research_versions v where v.instrument_id=p_instrument and public.micro_research_version_can(v.id)),'[]'),
 'bank',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'state',b.state,'shared',b.shared,'ownerId',b.owner_id,'version',b.current_version,'versionId',iv.id,'definition',iv.definition))from public.micro_research_bank_items b join public.micro_research_item_versions iv on iv.item_id=b.id and iv.version=b.current_version where actor in ('root','investigator')and(actor='root'or b.owner_id=auth.uid()or(b.shared and b.state='pilot_approved'))),'[]'),
 'collaborators',coalesce((select jsonb_agg(jsonb_build_object('userId',c.user_id,'role',c.role,'active',c.active))from public.micro_research_collaborators c where c.instrument_id=p_instrument and public.micro_research_can(c.instrument_id,true)),'[]'),
 'versionCatalog',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'instrumentId',v.instrument_id,'name',i.title,'version',v.version,'items',jsonb_array_length(v.definition->'items'),'estimatedMinutes',v.definition->'estimatedMinutes'))from public.micro_research_versions v join public.micro_research_instruments i on i.id=v.instrument_id where public.micro_research_can(i.id,true)),'[]'),
 'consents',coalesce((select jsonb_agg(to_jsonb(c))from public.micro_research_consent_versions c where actor='root'or c.created_by=auth.uid()),'[]'),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc)from public.micro_research_campaigns c where public.micro_research_campaign_can(c.id)),'[]'),
 'invitations',coalesce((select jsonb_agg(to_jsonb(i)-'token_hash'order by i.created_at desc)from public.micro_research_invitations i where public.micro_research_campaign_can(i.campaign_id)),'[]'),
 'evidence',coalesce((select jsonb_agg(to_jsonb(e)order by e.created_at desc)from public.micro_research_evidence e where e.instrument_id=p_instrument and(e.version_id is null or public.micro_research_version_can(e.version_id))),'[]'),
 'reviews',coalesce((select jsonb_agg(to_jsonb(r)order by r.created_at desc)from public.micro_research_reviews r join public.micro_research_versions v on v.id=r.version_id where v.instrument_id=p_instrument and(public.micro_research_can(v.instrument_id,true)or r.reviewer_id=auth.uid())),'[]'),
 'analyses',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'versionId',a.version_id,'campaignId',a.campaign_id,'method',a.method,'sourceHash',a.source_hash,'createdAt',a.created_at))from public.micro_research_analyses a join public.micro_research_versions v on v.id=a.version_id where v.instrument_id=p_instrument and public.micro_research_campaign_can(a.campaign_id)),'[]'),
 'privacyRequests',case when actor='root'then coalesce((select jsonb_agg(to_jsonb(p))from public.micro_research_privacy_requests p),'[]')else'[]'::jsonb end,
 'accounts',case when actor='root'then coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,'name',p.display_name,'researchRole',a.role,'active',a.active))from auth.users u join public.micro_profiles p on p.user_id=u.id left join public.micro_research_access a on a.user_id=u.id where u.email_confirmed_at is not null),'[]')else'[]'::jsonb end,
 'publications',case when public.micro_has_editorial('publish')then coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'slug',b.slug))from public.blog_posts b where b.is_published and not b.is_archived and b.published_at<=now()),'[]')else'[]'::jsonb end)into result;
 return result;
end $$;

revoke all on function public.micro_research_digest(jsonb),public.micro_research_redact(jsonb),public.micro_research_command(text,jsonb),public.micro_research_snapshot(uuid) from public,anon;
grant execute on function public.micro_research_command(text,jsonb),public.micro_research_snapshot(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
