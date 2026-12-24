import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {createTsLoader} from './load-typescript.mjs';
const load=createTsLoader(),{talentCatalogPresentation:catalog}=load('lib/talent-catalog.ts');
const {currentBatteryTestCatalog:tests,batteryTestCatalog}=load('lib/psychometric-battery-public.ts');

test('el catálogo de presentación corresponde a los ocho instrumentos actuales, conserva los históricos y usa sus conteos reales',()=>{
 assert.equal(catalog.length,8);assert.equal(new Set(catalog.map(c=>c.id)).size,8);
 assert.deepEqual(new Set(catalog.map(c=>c.id)),new Set(tests.map(t=>t.id)));
 assert.deepEqual(catalog.map(c=>tests.find(t=>t.id===c.id).itemIds.length),[24,30,30,30,30,30,30,30]);
 for(const entry of catalog){assert.ok(entry.description.startsWith('Explora '));assert.doesNotMatch(entry.name,/\bv[12]\b/i);}
 for(const id of ['etica_profesionalismo','habilidades_conocimientos','relacion_terapeutica','conocimientos_autismo','liderazgo_coordinacion_v1'])assert.ok(batteryTestCatalog.some(t=>t.id==='clinical-'+id));
 assert.notEqual(catalog[0].name,tests.find(t=>t.id===catalog[0].id).name,'La presentación no sustituye el nombre usado en la aplicación');
});

test('cada tarjeta tiene su captura real WebP, íntegra y con proporción uniforme',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../public/images/microtalento/catalogo/capturas.json',import.meta.url),'utf8'));
 assert.equal(manifest.captures.length,8);assert.equal(new Set(catalog.map(c=>c.image)).size,8);
 for(const entry of catalog){
  const image=await readFile(new URL('../public'+entry.image,import.meta.url)),meta=await sharp(image).metadata();
  const recorded=manifest.captures.find(c=>c.id===entry.id);
  assert.equal(recorded.image,entry.image);assert.equal(recorded.unselected,true);assert.equal(recorded.sha256,createHash('sha256').update(image).digest('hex'));
  assert.equal(meta.format,'webp');assert.equal(meta.width,1100);assert.equal(meta.height,500);assert.ok(image.length<100000);
 }
});
