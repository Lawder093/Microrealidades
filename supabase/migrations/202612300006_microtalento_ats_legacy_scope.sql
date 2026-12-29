-- Ámbito ATS y bloqueo del acceso alternativo para roles expresamente limitados.
-- Los profesionales anteriores sin un rol limitado conservan su acceso histórico.
begin;
create function public.micro_ats_legacy_workspace_allowed(p_workspace uuid)returns boolean language sql stable security definer set search_path=''as $$
 select public.micro_can_workspace(p_workspace,'microtalento')and(public.micro_is_root()or not exists(select 1 from public.micro_ats_workspace_roles r where r.workspace_id=p_workspace and r.user_id=auth.uid()and r.role in('intern','client','commercial'))or exists(select 1 from public.micro_ats_workspace_roles r where r.workspace_id=p_workspace and r.user_id=auth.uid()and r.active and r.role in('administrator','recruiter','evaluator','supervisor')));
$$;
revoke all on function public.micro_ats_legacy_workspace_allowed(uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_legacy_workspace_allowed(uuid)to authenticated;
create policy ats_legacy_role_batteries on public.baterias as restrictive for all to authenticated using(public.micro_ats_legacy_workspace_allowed(workspace_id))with check(public.micro_ats_legacy_workspace_allowed(workspace_id));
create policy ats_legacy_role_sessions on public.sesiones_evaluacion as restrictive for all to authenticated using(public.micro_ats_legacy_workspace_allowed(workspace_id))with check(public.micro_ats_legacy_workspace_allowed(workspace_id));
create function public.micro_ats_legacy_session_allowed(p_session uuid)returns boolean language sql stable security definer set search_path=''as $$
 select not exists(select 1 from public.micro_ats_applications where session_id=p_session)or exists(select 1 from public.micro_ats_applications a where a.session_id=p_session and public.micro_ats_can(a.client_id,'results'));
$$;
create function public.micro_ats_legacy_battery_allowed(p_battery uuid)returns boolean language sql stable security definer set search_path=''as $$
 with linked as(select v.client_id from public.micro_ats_vacancies v where v.battery_id=p_battery union select a.client_id from public.micro_ats_applications a join public.sesiones_evaluacion s on s.id=a.session_id where s.bateria_id=p_battery)
 select not exists(select 1 from linked)or exists(select 1 from linked where public.micro_ats_can(client_id,'profiles')or public.micro_ats_can(client_id,'results'));
$$;
create function public.micro_ats_legacy_pdf_allowed(p_name text)returns boolean language sql stable security definer set search_path=''as $$
 select not exists(select 1 from public.sesiones_evaluacion s where s.pdf_path='evaluaciones-pdf/'||p_name)or exists(select 1 from public.sesiones_evaluacion s where s.pdf_path='evaluaciones-pdf/'||p_name and public.micro_ats_legacy_workspace_allowed(s.workspace_id)and(not exists(select 1 from public.micro_ats_applications a where a.session_id=s.id)or exists(select 1 from public.micro_ats_applications a where a.session_id=s.id and public.micro_ats_can(a.client_id,'results'))));
$$;
revoke all on function public.micro_ats_legacy_session_allowed(uuid),public.micro_ats_legacy_battery_allowed(uuid),public.micro_ats_legacy_pdf_allowed(text)from public,anon,authenticated;
grant execute on function public.micro_ats_legacy_session_allowed(uuid),public.micro_ats_legacy_battery_allowed(uuid),public.micro_ats_legacy_pdf_allowed(text)to authenticated;
create policy ats_session_scope on public.sesiones_evaluacion as restrictive for select to authenticated using(public.micro_ats_legacy_session_allowed(id));
create policy ats_battery_scope on public.baterias as restrictive for select to authenticated using(public.micro_ats_legacy_battery_allowed(id));
create policy ats_pdf_scope on storage.objects as restrictive for select to authenticated using(bucket_id<>'evaluaciones-pdf'or public.micro_ats_legacy_pdf_allowed(name));
-- Las funciones históricas SECURITY DEFINER de edición de contacto/retiro
-- también conservan claims de Micro ID. El trigger impide eludir el ámbito.
create function public.micro_ats_legacy_write_guard()returns trigger language plpgsql security definer set search_path=''as $$declare session uuid;begin
 if tg_table_name='sesiones_evaluacion'then session:=old.id;else session:=new.session_id;end if;
 if auth.uid()is not null and(not public.micro_ats_legacy_session_allowed(session)or not public.micro_ats_legacy_workspace_allowed((select workspace_id from public.sesiones_evaluacion where id=session)))then raise exception 'Postulación fuera de tus permisos de agencia'using errcode='42501';end if;
 if tg_table_name='sesiones_evaluacion'then
 if auth.uid()is not null and new.estado='bloqueado'and old.estado='creado'and exists(select 1 from public.micro_ats_applications where session_id=session)then raise exception 'Esta liga ya pertenece a una postulación; gestiona el proceso desde la agencia'using errcode='42501';end if;end if;
 return new;
end $$;
revoke all on function public.micro_ats_legacy_write_guard()from public,anon,authenticated;
create trigger ats_legacy_session_write before update on public.sesiones_evaluacion for each row execute function public.micro_ats_legacy_write_guard();
create trigger ats_legacy_contact_write before insert or update on public.micro_talent_contacts for each row execute function public.micro_ats_legacy_write_guard();
create or replace function public.micro_next_evaluation_code(p_workspace uuid)returns text language plpgsql security definer set search_path=''as $$declare code_number bigint;begin
 if not public.micro_ats_legacy_workspace_allowed(p_workspace)then raise exception 'Herramienta de evaluaciones no habilitada para tu rol'using errcode='42501';end if;
 code_number:=nextval('public.micro_evaluation_code_sequence');return 'IB-'||case when code_number<10000 then lpad(code_number::text,4,'0')else code_number::text end;
end $$;
revoke all on function public.micro_next_evaluation_code(uuid)from public,anon;
grant execute on function public.micro_next_evaluation_code(uuid)to authenticated;
notify pgrst,'reload schema';
commit;
