import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {database,asUser,ids,assignAccess} from "./ecosystem-db.mjs";
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from "./ecosystem-gateway.mjs";
import {createTsLoader} from "./load-typescript.mjs";

const migration=new URL('../supabase/migrations/202612170001_user_module_access.sql',import.meta.url);
const command=(db,actor,action,data)=>asUser(db,actor,async tx=>(await tx.query("select micro_admin_command($1,$2) value",[action,JSON.stringify(data)])).rows[0].value);

test("migración individual conserva accesos previos suspendidos, prototipos globales y aplicaciones",async()=>{
 const db=await database("202612160004");try{
  const org=await command(db,ids.root,"organization.create",{name:"Histórico sintético"});
  await command(db,ids.root,"membership.set",{organization_id:org.id,workspace_id:org.workspace_id,email:"professional@example.invalid",role:"professional"});
  const contract=await command(db,ids.root,"contract.create",{organization_id:org.id,kind:"trial",modules:["microtalento"]});
  await command(db,ids.root,"contract.update",{id:contract.id,status:"suspended"});
  await db.query("insert into reclutadores(id,nombre,email) values($1,'QA','professional@example.invalid')",[ids.professional]);
  const b=(await db.query("insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas) values($1,$2,$3,'QA','custom','[]')returning id",[ids.professional,org.id,org.workspace_id])).rows[0];
  await db.query("insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,estado,respuestas,resultados,pdf_path)values('QA-HISTORY',$1,$2,$3,$4,'completado','{\"pt01\":3}','{\"total\":1}','evaluaciones-pdf/ficticio.pdf')",[b.id,ids.professional,org.id,org.workspace_id]);
  const before=(await db.query("select * from sesiones_evaluacion")).rows;
  const load=createTsLoader(),definition=await load('lib/laboratory-server.ts').labSource('personalidad_trabajo');
  const legacy=(await asUser(db,ids.root,tx=>tx.query("select micro_lab_save(null,0,$1,'Copia histórica sintética','personalidad_trabajo') value",[JSON.stringify(definition)]))).rows[0].value;
  const prototypeBefore=(await db.query('select * from micro_lab_prototypes where id=$1',[legacy.id])).rows[0];
  await db.exec(await readFile(migration,'utf8'));
  assert.deepEqual((await db.query("select * from sesiones_evaluacion")).rows,before);
  const prototypeAfter=(await db.query('select * from micro_lab_prototypes where id=$1',[legacy.id])).rows[0];assert.equal(prototypeAfter.workspace_id,null);delete prototypeAfter.workspace_id;assert.deepEqual(prototypeAfter,prototypeBefore);
  assert.deepEqual((await db.query("select modules,tools from micro_user_access where user_id=$1",[ids.professional])).rows[0],{modules:["microtalento"],tools:[]});
  await command(db,ids.root,"contract.update",{id:contract.id,status:"active"});
  assert.equal((await asUser(db,ids.professional,tx=>tx.query("select micro_can_workspace($1,'microtalento') allowed",[org.workspace_id]))).rows[0].allowed,true);
  assert.equal((await asUser(db,ids.professional,tx=>tx.query("select micro_can_tool($1,'microtalento','laboratory') allowed",[org.workspace_id]))).rows[0].allowed,false);
  assert.equal((await asUser(db,ids.root,tx=>tx.query("select micro_is_root() allowed"))).rows[0].allowed,true);
 }finally{await db.close();}
});

test("asignación individual: contexto, API y RLS aplican el mismo alcance",async t=>{
 const gateway=await evaluationGateway(0);Object.assign(process.env,{SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY});
 const load=createTsLoader(),lab=load('app/api/admin/laboratorio/route.ts'),access=load('app/api/ecosystem/access/route.ts'),context=load('app/api/ecosystem/route.ts'),admin=load('app/api/ecosystem/admin/route.ts'),recruiter=load('app/api/evaluaciones/recruiter/route.ts');
 const tokens={};for(const [key,id] of Object.entries(ids))tokens[key]=(await gateway.session(id)).access_token;
 const cmd=(action,data,actor=ids.root)=>command(gateway.db,actor,action,data);
 const req=(path,token=tokens.professional,workspace,body)=>new Request('http://qa.invalid'+path,{method:body?'POST':'GET',headers:{authorization:`Bearer ${token}`,'content-type':'application/json',...(workspace?{'x-microhub-workspace':workspace}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const org=await cmd('organization.create',{name:'QA A'}),orgB=await cmd('organization.create',{name:'QA B'});
 for(const o of [org,orgB]){
  for(const email of ['professional@example.invalid','other@example.invalid'])await cmd('membership.set',{organization_id:o.id,workspace_id:o.workspace_id,email,role:'professional'});
  await cmd('contract.create',{organization_id:o.id,kind:'trial',modules:['microtalento']});
 }
 await cmd('membership.set',{organization_id:org.id,email:'registered@example.invalid',role:'institution_admin'});
 const set=(user,modules=[],tools=[],w=org.workspace_id)=>assignAccess(gateway.db,w,user,modules,tools);
 const ctx=async(token=tokens.professional)=>(await (await context.GET(req('/api/ecosystem',token))).json());
 const getLab=(path='',workspace=org.workspace_id,token=tokens.professional)=>lab.GET(req('/api/admin/laboratorio'+path,token,workspace));
 const postLab=(body,workspace=org.workspace_id,token=tokens.professional)=>lab.POST(req('/api/admin/laboratorio',token,workspace,body));
 let prototypeA,prototypeB,resourceA;
 try{
  await t.test('membresía y paquete sin asignación no habilitan módulos ni el catálogo',async()=>{
   const data=await ctx();assert.deepEqual(data.modules,[]);assert.deepEqual(data.access,[]);assert.deepEqual(data.tool_access,[]);
   assert.deepEqual((await asUser(gateway.db,ids.professional,tx=>tx.query('select id from micro_modules'))).rows,[]);
   assert.equal((await recruiter.GET(req('/api/evaluaciones/recruiter',tokens.professional,org.workspace_id))).status,403);
   assert.equal((await getLab('?source=personalidad_trabajo')).status,403);
   assert.equal((await access.GET(req('/api/ecosystem/access?module=microtalento',tokens.professional,org.workspace_id))).status,403);
  });
  await t.test('solo el módulo asignado aparece; Laboratorio no se hereda del paquete',async()=>{
   await set(ids.professional,['microtalento']);const data=await ctx();assert.deepEqual(data.modules.map(m=>m.id),['microtalento']);assert.equal(data.access.length,1);assert.deepEqual(data.tool_access,[]);
   assert.equal((await recruiter.GET(req('/api/evaluaciones/recruiter',tokens.professional,org.workspace_id))).status,200);
   assert.equal((await getLab()).status,403);
   assert.equal((await getLab('?source=etica_profesionalismo_v2')).status,403);
  });
  await t.test('Laboratorio se asigna sin conceder evaluaciones, resultados ni MicroAdmin',async()=>{
   await set(ids.professional,[],['microtalento.laboratory']);const data=await ctx();assert.deepEqual(data.access,[]);assert.equal(data.tool_access.length,1);assert.equal(data.modules[0].id,'microtalento');
   assert.equal((await recruiter.GET(req('/api/evaluaciones/recruiter',tokens.professional,org.workspace_id))).status,403);
   assert.equal((await admin.GET(req('/api/ecosystem/admin'))).status,403);
   assert.equal((await getLab('?source=personalidad_trabajo')).status,200);
   const created=await postLab({action:'create',sourceId:'personalidad_trabajo'});assert.equal(created.status,201,await created.clone().text());prototypeA=(await created.json()).id;
   assert.equal((await gateway.db.query('select workspace_id from micro_lab_prototypes where id=$1',[prototypeA])).rows[0].workspace_id,org.workspace_id);
   const templates=(await (await getLab('?resources=1')).json()).templates;
   const r=await postLab({action:'resource-save',id:null,expectedRevision:0,definition:templates.profile[0],reason:'Perfil sintético del espacio A'});assert.equal(r.status,200,await r.clone().text());resourceA=(await r.json()).id;
   assert.equal((await postLab({action:'simulate',id:prototypeA,revision:1})).status,200);
  });
  await t.test('la misma persona en dos instituciones no mezcla prototipos, muestras ni recursos',async()=>{
   await set(ids.professional,[],['microtalento.laboratory'],orgB.workspace_id);
   const created=await postLab({action:'create',sourceId:'personalidad_trabajo'},orgB.workspace_id);assert.equal(created.status,201,await created.clone().text());prototypeB=(await created.json()).id;
   assert.equal((await getLab(`?prototype=${prototypeA}`,orgB.workspace_id)).status,404);
   assert.equal((await getLab(`?resource=${resourceA}`,orgB.workspace_id)).status,404);
   assert.deepEqual((await (await getLab('',orgB.workspace_id)).json()).prototypes.map(p=>p.id),[prototypeB]);
   assert.equal((await lab.GET(req('/api/admin/laboratorio',tokens.professional))).status,403,'dos espacios requieren selección explícita');
   const direct=await fetch(gateway.origin+'/rest/v1/micro_lab_prototypes?select=id',{headers:{authorization:`Bearer ${tokens.professional}`}});assert.deepEqual(await direct.json(),[],'PostgREST sin ámbito no expone datos');
   const scoped=await fetch(gateway.origin+'/rest/v1/micro_lab_prototypes?select=id',{headers:{authorization:`Bearer ${tokens.professional}`,'x-microhub-workspace':org.workspace_id}});assert.deepEqual((await scoped.json()).map(p=>p.id),[prototypeA]);
   await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query('select micro_lab_archive($1,1,true)',[prototypeA]),undefined,{'x-microhub-workspace':orgB.workspace_id}));
   await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query('select micro_lab_resource_archive($1,1,true)',[resourceA]),undefined,{'x-microhub-workspace':orgB.workspace_id}));
   assert.equal((await postLab({action:'archive',id:prototypeA,expectedRevision:1,archived:true},orgB.workspace_id)).status,404);
  });
  await t.test('superadministración conserva el archivo global y no obtiene contenido clínico por el nuevo permiso',async()=>{
   const global=await postLab({action:'create',sourceId:'personalidad_trabajo'},undefined,tokens.root);assert.equal(global.status,201);const globalId=(await global.json()).id;
   assert.equal((await getLab(`?prototype=${globalId}`)).status,404);
   const all=await (await getLab('',undefined,tokens.root)).json();assert.ok(all.prototypes.some(p=>p.id===globalId)&&all.prototypes.some(p=>p.id===prototypeA));
   assert.equal((await asUser(gateway.db,ids.root,tx=>tx.query("select micro_can_workspace($1,'microtalento') allowed",[org.workspace_id]))).rows[0].allowed,false);
  });
  await t.test('administradores institucionales no se asignan permisos ni conceden Laboratorio o acceso a otra institución',async()=>{
   await assert.rejects(asUser(gateway.db,ids.registered,tx=>tx.query('select micro_access_set($1,$2,$3,$4)',[org.workspace_id,ids.registered,['microtalento'],[]])));
   await assert.rejects(asUser(gateway.db,ids.registered,tx=>tx.query('select micro_access_set($1,$2,$3,$4)',[org.workspace_id,ids.other,[],['microtalento.laboratory']])));
   await assert.rejects(asUser(gateway.db,ids.registered,tx=>tx.query('select micro_access_set($1,$2,$3,$4)',[orgB.workspace_id,ids.other,['microtalento'],[]])));
   const response=await admin.POST(req('/api/ecosystem/admin',tokens.registered,undefined,{action:'access.assign',data:{workspace_id:org.workspace_id,user_id:ids.other,modules:['microtalento'],tools:[]}}));assert.equal(response.status,200,await response.clone().text());
   assert.equal((await admin.POST(req('/api/ecosystem/admin',tokens.professional,undefined,{action:'access.assign',data:{workspace_id:org.workspace_id,user_id:ids.professional,modules:['microtalento'],tools:[]}}))).status,403);
   await assert.rejects(asUser(gateway.db,ids.registered,tx=>tx.query('select micro_access_set($1,$2,$3,$4)',[org.workspace_id,ids.other,['swap'],[]])));
   assert.equal((await admin.POST(req('/api/ecosystem/admin',tokens.root,undefined,{action:'access.assign',data:{workspace_id:org.workspace_id,user_id:ids.other,modules:['microtalento'],tools:[],superadmin:true}}))).status,400);
   await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query('update micro_user_access set modules=$1',['{microtalento}'])));
   await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query('delete from micro_user_access')));
  });
  await t.test('revocar una herramienta bloquea API, RPC y tablas aunque el JWT siga abierto',async()=>{
   await set(ids.professional,[],[]);assert.equal((await getLab()).status,403);
   assert.equal((await access.GET(req('/api/ecosystem/access?module=microtalento&tool=laboratory',tokens.professional,org.workspace_id))).status,403);
   const direct=await asUser(gateway.db,ids.professional,tx=>tx.query('select * from micro_lab_samples'),undefined,{'x-microhub-workspace':org.workspace_id});assert.deepEqual(direct.rows,[]);
   await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query('select micro_lab_sample_index($1,1)',[prototypeA]),undefined,{'x-microhub-workspace':org.workspace_id}));
   assert.equal((await getLab('',orgB.workspace_id)).status,200,'la otra institución conserva su propia asignación');
   await set(ids.professional,[],[],orgB.workspace_id);assert.deepEqual((await ctx()).modules,[]);
  });
 }finally{await gateway.close();}
});

test('visibilidad selecciona solo módulos y herramientas del espacio actual',()=>{
 const {canEnterModule,canUseModule,visibleModules}=createTsLoader()('lib/module-access.ts');
 const data={permissions:{superadmin:false},modules:[{id:'microtalento',status:'active'},{id:'swap',status:'active'},{id:'psychometrics',status:'coming_soon'}],access:[{module_id:'swap',workspace_id:'A',allowed:true}],tool_access:[{module_id:'microtalento',workspace_id:'B',tool_id:'laboratory',allowed:true}]};
 assert.deepEqual(visibleModules(data,'A').map(m=>m.id),['swap']);assert.deepEqual(visibleModules(data,'B').map(m=>m.id),['microtalento']);
 assert.equal(canUseModule(data,'B','microtalento'),false);assert.equal(canEnterModule(data,'B','microtalento'),true);assert.deepEqual(visibleModules(data,'C'),[]);
});
