// Capturas de la interfaz real, con PostgreSQL/Auth/Storage de QA locales y datos ficticios.
// Requiere una compilación Next con las variables ficticias indicadas en la documentación.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from '../tests/ecosystem-gateway.mjs';
import {asUser,ids,assignAccess} from '../tests/ecosystem-db.mjs';
import {createTsLoader} from '../tests/load-typescript.mjs';
const load=createTsLoader(),{talentCatalogPresentation:catalog}=load('lib/talent-catalog.ts');
const {currentBatteryTestCatalog:tests}=load('lib/psychometric-battery-public.ts');
const capture=process.argv.includes('--capture'),out=process.env.E2E_OUTPUT??'/private/tmp/microtalento-catalog-qa',app='http://127.0.0.1:4892';
await mkdir(out,{recursive:true});
const gateway=await evaluationGateway(4881,app),logs=[],report={syntheticOnly:true,captures:[],profiles:[]};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','4892'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY},stdio:['ignore','pipe','pipe']});
server.stdout.on('data',v=>logs.push(v.toString()));server.stderr.on('data',v=>logs.push(v.toString()));
let browser,debug;
try{
 const command=async(action,data)=>(await asUser(gateway.db,ids.root,tx=>tx.query('select micro_admin_command($1,$2) value',[action,JSON.stringify(data)]))).rows[0].value;
 const org=await command('organization.create',{name:'Institución ficticia QA'});
 await command('membership.set',{organization_id:org.id,workspace_id:org.workspace_id,email:'professional@example.invalid',role:'professional'});
 await command('contract.create',{organization_id:org.id,kind:'trial',modules:['microtalento']});await assignAccess(gateway.db,org.workspace_id,ids.professional);
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(app+'/ingresar')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const {chromium,webkit}=await import(process.env.E2E_PLAYWRIGHT_MODULE);
 const session=await gateway.session(ids.professional);
 const recruiter=async(body)=>{const r=await fetch(app+'/api/evaluaciones/recruiter',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${session.access_token}`,'x-microhub-workspace':org.workspace_id},body:JSON.stringify(body)});assert.equal(r.status,200,await r.clone().text());return r.json();};
 if(capture){
  browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  for(const entry of catalog){
   const {battery}=await recruiter({action:'create-battery',name:'Demostración local del catálogo',classification:'custom',totalMinutes:30,tests:[{testId:entry.id,order:1,timeLimitSeconds:1800}]});
   const created=await recruiter({action:'create-session',batteryId:battery.id});
   const context=await browser.newContext({viewport:{width:900,height:1000},reducedMotion:'reduce'}),page=await context.newPage();debug=page;
   await page.goto(app+created.sharePath);await page.getByText(/Acceso privado verificado/).waitFor();
   await page.getByLabel('Nombre',{exact:true}).fill('Participante ficticio');await page.getByLabel('Edad',{exact:true}).fill('30');await page.getByLabel('Empresa a la que aplicas').fill('Institución ficticia');await page.getByRole('button',{name:/Comenzar evaluación/}).click();
   const question=page.locator('.super-battery-dimension article').first();await question.waitFor();await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.locator('.super-battery-dimension article').count(),tests.find(t=>t.id===entry.id).itemIds.length);
   assert.equal(await question.locator('input:checked').count(),0);
   const crop=await question.evaluate(article=>{
    const area=article.getBoundingClientRect(),heading=article.querySelector('h5'),range=document.createRange();range.selectNodeContents(heading);
    const prompt=range.getBoundingClientRect(),options=article.querySelector('[role="radiogroup"]').getBoundingClientRect();
    const left=Math.max(0,Math.floor(Math.min(prompt.left,options.left)-area.left)),top=Math.max(0,Math.floor(prompt.top-area.top));
    return {left,top,width:Math.min(Math.floor(area.width)-left,Math.ceil(Math.max(prompt.right,options.right)-area.left)-left),height:Math.min(Math.floor(area.height)-top,Math.ceil(options.bottom-area.top)-top)};
   });
   const png=await question.screenshot({type:'png'}),path='public'+entry.image;await mkdir('public/images/microtalento/catalogo',{recursive:true});
   // Solo conversión y encuadre uniforme; no se dibujan ni sustituyen elementos de la interfaz.
   const framed=await sharp(png).extract(crop).extend({top:16,bottom:16,left:16,right:16,background:'#101114'}).toBuffer();
   await sharp(framed).resize(1100,500,{fit:'contain',background:'#101114'}).webp({quality:86}).toFile(path);
   const bytes=await readFile(path);report.captures.push({id:entry.id,image:entry.image,width:1100,height:500,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),selector:'.super-battery-dimension article:first-of-type',crop:'Solo enunciado y opciones, con márgenes simétricos',source:'Interfaz real del candidato · sesión sintética local',unselected:true});
   console.log('CAPTURA '+entry.id+' '+bytes.length+' bytes');await context.close();
  }
  const rows=(await gateway.db.query('select respuestas from sesiones_evaluacion')).rows;assert.equal(rows.length,8);assert.ok(rows.every(r=>!Object.keys(r.respuestas??{}).length));
  await writeFile('public/images/microtalento/catalogo/capturas.json',JSON.stringify({generatedAt:new Date().toISOString(),method:'Playwright: recorte de una pregunta renderizada, sin respuestas; WebP con encuadre uniforme.',captures:report.captures},null,2)+'\n');
  await browser.close();browser=null;
 }else{
  for(const [name,engine,path] of [['Chrome',chromium,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],['WebKit',webkit,process.env.E2E_WEBKIT]]){
   browser=await engine.launch({headless:true,executablePath:path});const errors=[],requests=[];
   const context=await browser.newContext({viewport:{width:1720,height:1100},reducedMotion:'reduce'});await context.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key:`microrealidades:microhub:auth:${gateway.origin}`,session});
   const page=await context.newPage();debug=page;page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')requests.push(r.url());});
   await page.goto(app+'/microtalento');const cards=page.locator('[data-test-id]');await cards.first().waitFor();assert.equal(await cards.count(),8);
   const before=(await gateway.db.query('select count(*)::int n from sesiones_evaluacion')).rows[0].n;
   for(const entry of catalog){
    const card=page.locator(`[data-test-id="${entry.id}"]`);assert.equal(await card.getByRole('heading').innerText(),entry.name);assert.ok((await card.innerText()).includes(entry.description));assert.ok((await card.innerText()).includes(tests.find(t=>t.id===entry.id).itemIds.length+' reactivos'));
    const image=card.locator('img');await image.scrollIntoViewIfNeeded();await image.evaluate(image=>image.decode());assert.equal(await image.getAttribute('loading'),'lazy');assert.ok(await image.evaluate(i=>i.naturalWidth===1100&&i.naturalHeight===500));
    const open=card.getByRole('button',{name:`Vista previa de ${entry.name}`,exact:true});const posts=requests.length;await open.click();const modal=page.getByRole('dialog',{name:entry.name,exact:true});await modal.waitFor();await modal.locator('img').evaluate(i=>i.decode());assert.equal(await modal.locator('input').count(),0);assert.equal(await modal.getByRole('heading').innerText(),entry.name);
    await page.keyboard.press('Tab');assert.ok(await modal.getByRole('button',{name:'Cerrar vista previa',exact:true}).evaluate(b=>document.activeElement===b));await page.keyboard.press('Escape');await modal.waitFor({state:'detached'});assert.ok(await open.evaluate(b=>document.activeElement===b));assert.equal(requests.length,posts,'La vista previa no envía datos');
   }
   for(const [width,columns] of [[1720,3],[900,2],[390,1],[320,1]]){
    await page.setViewportSize({width,height:1000});await cards.first().scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} ${width}px`);
    assert.equal(await cards.first().evaluate(c=>getComputedStyle(c.parentElement).gridTemplateColumns.split(' ').length),columns);
    await page.screenshot({path:`${out}/${name}-catalogo-${width}.png`});
    await cards.first().getByRole('button',{name:/Vista previa/}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`${out}/${name}-modal-${width}.png`});await page.getByRole('button',{name:'Cerrar vista previa',exact:true}).click();
   }
   await page.setViewportSize({width:1720,height:1100});await page.locator('#talent-catalog-title').locator('..').screenshot({path:`${out}/${name}-catalogo-completo.png`});
   assert.equal((await gateway.db.query('select count(*)::int n from sesiones_evaluacion')).rows[0].n,before);
   await page.setViewportSize({width:1440,height:1000});await page.getByLabel('Preset auditable').selectOption('custom-position-v2');
   for(const entry of catalog)await page.getByRole('checkbox',{name:`Incluir ${entry.name} en la batería`,exact:true}).check();
   await page.getByLabel('Nombre',{exact:true}).fill('Ocho pruebas · QA '+name);await page.getByRole('button',{name:/Crear batería/}).click();await page.getByText('Batería creada.',{exact:true}).waitFor();
   const saved=(await gateway.db.query('select pruebas from baterias where nombre=$1',['Ocho pruebas · QA '+name])).rows[0];assert.deepEqual(saved.pruebas.map(p=>p.prueba_id),catalog.map(e=>e.id));
   assert.equal((await gateway.db.query('select count(*)::int n from sesiones_evaluacion')).rows[0].n,before);assert.deepEqual(errors,[]);
   report.profiles.push({name,cards:8,previews:8,widths:[1720,900,390,320],keyboardFocusRestored:true,previewWrites:0,batteryCreated:true,errors});console.log(name+' OK tarjetas, imágenes, ocho modales, teclado, responsive y batería');await context.close();await browser.close();browser=null;
  }
 }
}catch(e){report.failure=e.message;if(debug)await debug.screenshot({path:out+'/failure.png',fullPage:true,timeout:5000}).catch(()=>{});throw e;}
finally{if(browser)await browser.close();server.kill('SIGTERM');await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));await gateway.close();await writeFile(out+'/'+(capture?'capture-report':'report')+'.json',JSON.stringify(report,null,2));await writeFile(out+'/next.log',logs.join(''));}
