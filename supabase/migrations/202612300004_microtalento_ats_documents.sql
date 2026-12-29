begin;
create function public.micro_ats_document_register(p_client uuid,p_application uuid,p_vacancy uuid,p_name text,p_path text,p_mime text,p_size integer)returns uuid language plpgsql security definer set search_path=''as $$declare result uuid;begin
 if not public.micro_ats_can(p_client,'documents')then raise exception 'Documentos no autorizados'using errcode='42501';end if;
 if p_path !~ ('^microtalento-ats/'||p_client::text||'/[a-f0-9-]{36}$')or p_mime not in('application/pdf','image/png','image/jpeg')or p_size not between 1 and 3000000 then raise exception 'Archivo no autorizado';end if;
 insert into public.micro_ats_documents(client_id,application_id,vacancy_id,name,path,mime,size,created_by)values(p_client,p_application,p_vacancy,p_name,p_path,p_mime,p_size,auth.uid())returning id into result;
 insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(p_client,result,'document.registered',auth.uid(),jsonb_build_object('mime',p_mime,'bytes',p_size));return result;
end $$;
create function public.micro_ats_document_share(p_document uuid,p_shared boolean)returns void language plpgsql security definer set search_path=''as $$declare c uuid;begin select client_id into c from public.micro_ats_documents where id=p_document;if c is null or not public.micro_ats_can(c,'manage')then raise exception 'Entrega no autorizada'using errcode='42501';end if;update public.micro_ats_documents set shared_with_client=p_shared where id=p_document;insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(c,p_document,'document.sharing',auth.uid(),jsonb_build_object('shared',p_shared));end $$;
revoke all on function public.micro_ats_document_register(uuid,uuid,uuid,text,text,text,integer),public.micro_ats_document_share(uuid,boolean)from public,anon,authenticated;
grant execute on function public.micro_ats_document_register(uuid,uuid,uuid,text,text,text,integer),public.micro_ats_document_share(uuid,boolean)to authenticated;
create policy ats_no_direct_storage on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'microtalento-ats')with check(bucket_id<>'microtalento-ats');
notify pgrst,'reload schema';
commit;
