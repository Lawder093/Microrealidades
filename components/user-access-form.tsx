"use client";
import { useState } from "react";

export type UserAssignments = {
  assignments: Array<{workspace_id:string;user_id:string;modules:string[];tools:string[]}>;
  workspace_memberships: Array<{workspace_id:string;user_id:string}>;
  assignable_modules: Array<{workspace_id:string;module_id:string}>;
};
type Props = {
  snapshot: UserAssignments & {
    is_root:boolean;
    workspaces:Array<{id:string;organization_id:string;name:string}>;
    organizations:Array<{id:string;name:string}>;
    users:Array<{user_id:string;display_name:string;email:string;is_active:boolean}>;
    memberships:Array<{organization_id:string;user_id:string;role:string;is_active:boolean}>;
    modules:Array<{id:string;name:string;status:string}>;
  };
  command:(action:string,data:Record<string,unknown>)=>Promise<void>;
};

export function UserAccessForm({snapshot,command}:Props) {
  const [selectedWorkspace,setWorkspace]=useState(""),[selectedUser,setUser]=useState("");
  const [pending,setPending]=useState(false),[error,setError]=useState("");
  const workspace=snapshot.workspaces.find(w=>w.id===selectedWorkspace)??snapshot.workspaces[0];
  const users=snapshot.users.filter(user=>user.is_active&&snapshot.memberships.some(m=>m.user_id===user.user_id&&m.organization_id===workspace?.organization_id&&m.is_active&&(m.role==="institution_admin"||snapshot.workspace_memberships.some(w=>w.workspace_id===workspace?.id&&w.user_id===user.user_id))));
  const user=users.find(u=>u.user_id===selectedUser)??users[0];
  const current=snapshot.assignments.find(a=>a.workspace_id===workspace?.id&&a.user_id===user?.user_id);
  return <section className="ecosystem-admin-form root-blog-form">
    <h2>Asignar módulos y herramientas por usuario</h2>
    <p>La membresía y el paquete vigente se conservan. Selecciona aquí los accesos de esta persona; dejar todo sin seleccionar retira sus herramientas.{snapshot.is_root&&" Laboratorio puede asignarse por separado de las evaluaciones."}</p>
    <label>Espacio para asignar accesos<select aria-label="Espacio para asignar accesos" value={workspace?.id??""} onChange={e=>{setWorkspace(e.target.value);setUser("");setError("");}}>{snapshot.workspaces.map(w=><option key={w.id} value={w.id}>{snapshot.organizations.find(o=>o.id===w.organization_id)?.name} · {w.name}</option>)}</select></label>
    <label>Usuario para asignar accesos<select aria-label="Usuario para asignar accesos" value={user?.user_id??""} onChange={e=>{setUser(e.target.value);setError("");}}>{users.map(u=><option key={u.user_id} value={u.user_id}>{u.display_name||u.email} · {u.email}</option>)}</select></label>
    {!user||!workspace?<p>Asigna primero una membresía activa a un usuario en este espacio.</p>:<form key={`${workspace.id}:${user.user_id}:${JSON.stringify(current)}`} onSubmit={async e=>{
      e.preventDefault();const form=new FormData(e.currentTarget);setPending(true);setError("");
      try{await command("access.assign",{workspace_id:workspace.id,user_id:user.user_id,modules:form.getAll("modules"),tools:snapshot.is_root?form.getAll("tools"):current?.tools??[]});}
      catch(e){setError(e instanceof Error?e.message:"No se pudieron guardar los accesos.");}finally{setPending(false);}
    }}><fieldset disabled={pending} className="ecosystem-module-options root-field-wide"><legend>Accesos asignados</legend>
      {snapshot.modules.filter(m=>snapshot.is_root||snapshot.assignable_modules.some(a=>a.workspace_id===workspace.id&&a.module_id===m.id)).map(m=><label key={m.id}><input type="checkbox" name="modules" value={m.id} defaultChecked={current?.modules.includes(m.id)??false}/>{m.name}{m.status!=="active"?" · No operativo todavía":""}</label>)}
      {snapshot.is_root&&<label><input type="checkbox" name="tools" value="microtalento.laboratory" defaultChecked={current?.tools.includes("microtalento.laboratory")??false}/>Laboratorio de Microtalento</label>}
      <button className="publication-primary-action" type="submit">{pending?"Guardando accesos…":"Guardar accesos"}</button>
    </fieldset></form>}
    {error&&<p role="alert" className="super-battery-error">{error}</p>}
  </section>;
}
