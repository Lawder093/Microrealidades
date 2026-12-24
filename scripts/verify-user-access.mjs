// QA aislado: no utiliza usuarios ni datos de Supabase de producción.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from '../tests/ecosystem-gateway.mjs';
import {asUser,ids,assignAccess} from '../tests/ecosystem-db.mjs';
const out=process.env.E2E_OUTPUT??'/private/tmp/microhub-user-access-ui',app='http://127.0.0.1:4892';
await mkdir(out,{recursive:true});
const gateway=await evaluationGateway(4881,app),logs=[],report={syntheticOnly:true,profiles:[]};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','4892'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY},stdio:['ignore','pipe','pipe']});
server.stdout.on('data',x=>logs.push(x.toString()));server.stderr.on('data',x=>logs.push(x.toString()));
let browser,debug;
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(app+'/ingresar')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const cmd=async(action,data)=>(await asUser(gateway.db,ids.root,tx=>tx.query('select micro_admin_command($1,$2) value',[action,JSON.stringify(data)]))).rows[0].value;
 const a=await cmd('organization.create',{name:'QA Institución A'}),b=await cmd('organization.create',{name:'QA Institución B'});
 await cmd('module.save',{id:'swap',name:'SWAP',description:'Módulo ficticio habilitado solo para QA',status:'active'});
 for(const org of [a,b]){
  await cmd('membership.set',{organization_id:org.id,workspace_id:org.workspace_id,email:'professional@example.invalid',role:'professional'});
  await cmd('membership.set',{organization_id:org.id,workspace_id:org.workspace_id,email:'other@example.invalid',role:'professional'});
  await cmd('contract.create',{organization_id:org.id,kind:'trial',modules:['microtalento','swap']});
 }
 const {chromium,webkit}=await import(process.env.E2E_PLAYWRIGHT_MODULE);
 for(const [name,engine,path] of [['Chrome',chromium,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],['WebKit',webkit,process.env.E2E_WEBKIT]]){
  await assignAccess(gateway.db,a.workspace_id,ids.professional,['microtalento']);await assignAccess(gateway.db,b.workspace_id,ids.professional,[]);
  await assignAccess(gateway.db,a.workspace_id,ids.other,[]);await assignAccess(gateway.db,b.workspace_id,ids.other,[]);
  browser=await engine.launch({headless:true,executablePath:path});const errors=[],checks=[];
  const check=s=>{checks.push(s);console.log(name+' OK '+s);};
  const open=async(user)=>{const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),session=await gateway.session(user);await context.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key:`microrealidades:microhub:auth:${gateway.origin}`,session});const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));return {context,page};};
  const {context:emptyContext,page:empty}=await open(ids.other);debug=empty;
  await empty.goto(app+'/microhub');await empty.getByText(/Todavía no dispones de accesos habilitados/).waitFor();assert.equal(await empty.locator('.hub-card').count(),0);
  assert.equal(await empty.getByRole('navigation',{name:'Navegación principal',exact:true}).getByRole('link',{name:'Microtalento',exact:true}).count(),0);
  await empty.goto(app+'/microtalento?seccion=laboratorio');await empty.getByText(/Todavía no dispones de accesos habilitados/).waitFor();assert.equal(await empty.getByRole('tab').count(),0);
  await empty.screenshot({path:`${out}/${name}-sin-accesos.png`});check('sin asignaciones: sin tarjetas, menús ni accesos secundarios');
  const {context:professionalContext,page:professional}=await open(ids.professional);debug=professional;
  await professional.goto(app+'/microhub');await professional.locator('a.hub-card').waitFor();assert.equal(await professional.locator('.hub-card').count(),1);assert.match(await professional.locator('.hub-card').innerText(),/Microtalento/);assert.equal(await professional.getByText('SWAP',{exact:true}).count(),0);
  await professional.goto(app+'/microtalento');await professional.getByRole('heading',{name:/Configurar una batería/}).waitFor();assert.equal(await professional.getByRole('tab',{name:/Laboratorio/}).count(),0);assert.equal(await professional.getByRole('button',{name:'Laboratorio',exact:true}).count(),0);
  await professional.goto(app+'/microtalento?seccion=laboratorio');await professional.getByRole('heading',{name:'Acceso restringido.',exact:true}).waitFor();assert.equal(await professional.locator('#laboratory-title').count(),0);check('solo Microtalento: operación disponible y Laboratorio oculto/bloqueado por URL');
  const {context:rootContext,page:root}=await open(ids.root);debug=root;
  await root.goto(app+'/microhub/admin');await root.getByRole('button',{name:'Usuarios',exact:true}).click();
  const form=root.locator('section.root-blog-form').filter({has:root.getByLabel('Espacio para asignar accesos',{exact:true})});
  await form.getByLabel('Espacio para asignar accesos',{exact:true}).selectOption(a.workspace_id);await form.getByLabel('Usuario para asignar accesos',{exact:true}).selectOption(ids.professional);
  const save=async()=>{const response=root.waitForResponse(r=>r.url().endsWith('/api/ecosystem/admin')&&r.request().method()==='POST');await form.getByRole('button',{name:'Guardar accesos',exact:true}).click();assert.equal((await response).status(),200);await form.getByRole('button',{name:'Guardar accesos',exact:true}).waitFor();};
  await form.getByRole('checkbox',{name:'Microtalento',exact:true}).uncheck();await form.getByRole('checkbox',{name:'Laboratorio de Microtalento',exact:true}).check();await save();
  for(const width of [320,390,1440]){await root.setViewportSize({width,height:1000});assert.equal(await root.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`MicroAdmin ${width}px`);}
  await form.screenshot({path:`${out}/${name}-asignacion-admin.png`});check('MicroAdmin asigna Laboratorio de manera independiente, sin desbordar 320/390/1440px');
  debug=professional;await professional.reload();await professional.getByRole('heading',{name:/Revisar, probar y/}).waitFor();
  assert.equal(await professional.getByRole('button',{name:'Preparar batería',exact:true}).count(),0);assert.equal(await professional.getByRole('button',{name:'Resultados y PDF',exact:true}).count(),0);assert.equal(await professional.getByRole('tab',{name:/Fiabilidad/}).count(),0);
  await professional.getByLabel('Crear prototipo desde un instrumento').selectOption('personalidad_trabajo');await professional.getByRole('button',{name:'Guardar copia de trabajo',exact:true}).click();await professional.getByText('Revisión 1 · Guardado',{exact:true}).waitFor();
  for(const width of [320,390,768]){await professional.setViewportSize({width,height:900});assert.equal(await professional.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Laboratorio ${width}px`);await professional.locator('#laboratory-title').scrollIntoViewIfNeeded();await professional.screenshot({path:`${out}/${name}-laboratorio-${width}.png`});}
  check('Laboratorio delegado funciona sin exponer las evaluaciones ni Fiabilidad, en 320/390/768px');
  await professional.getByLabel('Institución y espacio de trabajo').selectOption(b.workspace_id);await professional.getByText(/Todavía no dispones de accesos habilitados/).waitFor();assert.equal(await professional.locator('#laboratory-title').count(),0);check('cambiar de institución elimina los controles y datos del ámbito anterior');
  debug=root;await form.getByLabel('Espacio para asignar accesos',{exact:true}).selectOption(b.workspace_id);await form.getByLabel('Usuario para asignar accesos',{exact:true}).selectOption(ids.professional);await form.getByRole('checkbox',{name:'Laboratorio de Microtalento',exact:true}).check();await save();
  debug=professional;await professional.reload();await professional.getByRole('heading',{name:/Revisar, probar y/}).waitFor();assert.equal(await professional.getByLabel('Prototipos guardados').locator('option').count(),1);check('otro espacio autorizado tiene su propia biblioteca vacía');
  debug=root;await form.getByRole('checkbox',{name:'Laboratorio de Microtalento',exact:true}).uncheck();await save();debug=professional;await professional.reload();await professional.getByText(/Todavía no dispones de accesos habilitados/).waitFor();assert.equal(await professional.locator('#laboratory-title').count(),0);check('retirar la asignación oculta la herramienta con una sesión existente');
  debug=root;await root.goto(app+'/microtalento?seccion=fiabilidad');await root.getByRole('heading',{name:/Fiabilidad y/}).waitFor();assert.equal(await root.getByRole('tab',{name:/Administración/}).count(),1);check('superadministración conserva Administración y Fiabilidad');
  assert.deepEqual(errors,[]);report.profiles.push({name,checks,errors});await emptyContext.close();await professionalContext.close();await rootContext.close();await browser.close();browser=null;
 }
}catch(e){report.failure=e.message;if(debug)await debug.screenshot({path:out+'/failure.png',fullPage:true,timeout:5000}).catch(()=>{});throw e;}
finally{if(browser)await Promise.race([browser.close(),new Promise(r=>setTimeout(r,10000))]);server.kill('SIGTERM');await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));await gateway.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2));await writeFile(out+'/next.log',logs.join(''));}
