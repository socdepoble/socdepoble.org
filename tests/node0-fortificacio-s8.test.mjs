import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(process.env.SDP_S8_ROOT || path.dirname(fileURLToPath(new URL('../package.json', import.meta.url))));
const load = rel => import(pathToFileURL(path.join(root, rel)));
const optional = async rel => fs.existsSync(path.join(root, rel)) ? load(rel) : null;
const utf8 = await optional('src/utils/nomFitxerUtf8.js');
const runtime = await optional('tooling/hooks/node-runtime.mjs');
const atomic = await load('tooling/wiki/escriptura-atomica.mjs');
const kses = await load('tooling/gates/kses-review.mjs');
const ota = await load('scripts/botigues/ota-publica.mjs');
const native = await load('tooling/ota/native-zip-profile.mjs');
const sentinella = await load('tooling/gates/tractor-sentinella-blindatge.mjs');
const tmp = t => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 's8-proof-'))); t.after(() => fs.rmSync(dir,{recursive:true,force:true})); return dir; };
for (const [label, value, valid] of [
  ['ASCII255','a'.repeat(255),true],['ASCII256','a'.repeat(256),false],
  ['valencia254','à'.repeat(127),true],['valencia256','à'.repeat(128),false],
  ['puntvolat255','l·l'.repeat(63)+'abc',true],['puntvolat256','l·l'.repeat(64),false],
  ['emoji252','😀'.repeat(63),true],['emoji256','😀'.repeat(64),false],
  ['lone-surrogate','a\ud800',false],['slash','a/b',false],['empty','',false],
]) test(`UTF8 ${label}`, () => { assert.ok(utf8,'UTF8 helper absent'); assert.equal(utf8.nomFitxerUtf8Valid(value), valid); });
test('CAS protegeix cada segment multibyte abans de tocar disc',async()=>{
  const {validatePath}=await load('tooling/gates/kit-carril.mjs');
  assert.doesNotThrow(()=>validatePath('wiki/'+'à'.repeat(127)));
  assert.throws(()=>validatePath('wiki/'+'à'.repeat(128)));
});
test('Wiki refusa un component de 256B abans de lstat o crear pares',async t=>{
  const dir=tmp(t);const {checkDraftDestinations}=await load('tooling/documental/draft-write.mjs');
  assert.throws(()=>checkDraftDestinations(dir,path.join(dir,'à'.repeat(128),'document.md')),/Destí documental/);
  assert.deepEqual(fs.readdirSync(dir),[]);
});
/* Gauntlet v1.2.30 S8-NOM-FITXER-DOCUMENT · El nom original no viatja a la pujada del Xat (ruta = id de la reserva, cos en
   cru): un PDF real amb nom de més de 255 B passa per preparaDocument i validaAdjuntXat. El límit queda a la Wiki i al CAS. */
test('pujada xat no refusa un document vàlid pel nom original multibyte >255B, que no viatja',async()=>{
  const {validaAdjuntXat}=await load('src/data/xatMultimedia.js');
  const {preparaDocument}=await load('src/sections/xat/adjuntLocal.js');
  for(const nom of ['Αίτηση'.repeat(22)+'.pdf','à'.repeat(128)+'.pdf']){
   assert.equal(utf8.nomFitxerUtf8Valid(nom),false,nom);
   const preparat=await preparaDocument(new File(['%PDF-1.7\n%fixture\n'],nom,{type:'application/pdf'}));
   assert.equal(preparat.fitxer.name,nom);
   assert.doesNotThrow(()=>validaAdjuntXat({fitxer:preparat.fitxer,tipus:'document'}),nom);
  }
  // El refús de format continua per al que sí que compta: el tipus dels bytes.
  assert.throws(()=>validaAdjuntXat({fitxer:new File(['x'],'a.pdf',{type:'text/html'}),tipus:'document'}),e=>e.code==='format');
});
test('OTA conserva perfil ASCII <=255B sense ampliar la gramàtica signada',()=>{
  assert.equal(native.safePath('assets/'+'a'.repeat(255)),'assets/'+'a'.repeat(255));
  assert.throws(()=>native.safePath('assets/'+'a'.repeat(256)),/path/);
  assert.throws(()=>native.safePath('assets/cançó.jpg'),/path/);
});
test('atomic exigix >90% exacte i conserva IDEA/línies',()=>{
  assert.throws(()=>atomic.comprovaAntiTruncament('a'.repeat(100),'a'.repeat(90)),/truncament/);
  assert.doesNotThrow(()=>atomic.comprovaAntiTruncament('a'.repeat(100),'a'.repeat(91)));
  assert.throws(()=>atomic.comprovaAntiTruncament('à'.repeat(100),'à'.repeat(90)),/truncament/);
});
test('unknown artefacte al lot falla tancat, inclosos symlink/directori',t=>{
 const dir=tmp(t);fs.writeFileSync(path.join(dir,'bundle.zip'),'fixture');
 assert.equal(ota.lotExistent(dir),dir);
 for(const name of ['private.key','unrecognized.bin']){fs.writeFileSync(path.join(dir,name),'fixture');assert.throws(()=>ota.lotExistent(dir),/unrecognized/);fs.unlinkSync(path.join(dir,name));}
 fs.mkdirSync(path.join(dir,'unexpected'));assert.throws(()=>ota.lotExistent(dir),/unrecognized/);fs.rmdirSync(path.join(dir,'unexpected'));
 fs.symlinkSync(path.join(dir,'bundle.zip'),path.join(dir,'manifest.p256.json'));assert.throws(()=>ota.lotExistent(dir),/unrecognized/);fs.unlinkSync(path.join(dir,'manifest.p256.json'));
 fs.writeFileSync(path.join(dir,'rebut-verifica-20261201T214000Z.json'),'{}');assert.equal(ota.lotExistent(dir),dir);
});
test('pin local runtime refusa deriva de versió, camí i bytes; és compartit per git common dir',async t=>{
 assert.ok(runtime,'Node runtime guard absent');
 const dir=tmp(t);assert.equal(spawnSync('git',['init','--quiet'],{cwd:dir}).status,0);
 assert.throws(()=>runtime.comprovaRuntimeNode(dir),/NODE_RUNTIME_DRIFT/);
 /* Gauntlet v1.2.30 S8-HOOK-01 · Amb un Node diferent de .node-version (la CI declarada usa 22.20.0), la prova eixia amb
    return i comptava com a verd sense provar el pin, l'ordre del hook ni «comprova». Ara la guarda s'executa en una còpia
    byte a byte amb .node-version propi: la deriva de versió i el camí d'èxit es proven amb qualsevol Node. */
 const copia=tmp(t),guardaCopia=path.join(copia,'tooling/hooks/node-runtime.mjs');
 fs.mkdirSync(path.dirname(guardaCopia),{recursive:true});fs.copyFileSync(path.join(root,'tooling/hooks/node-runtime.mjs'),guardaCopia);
 const versio=v=>fs.writeFileSync(path.join(copia,'.node-version'),v+'\n');
 const guarda=await import(pathToFileURL(guardaCopia));
 versio('0.0.1');assert.throws(()=>guarda.fixaRuntimeNode(dir),/NODE_RUNTIME_DRIFT/);assert.equal(fs.existsSync(path.join(dir,'.git/sdp-node-hook-runtime.json')),false);
 versio(process.versions.node);
 const observed=guarda.fixaRuntimeNode(dir);const pin=JSON.parse(fs.readFileSync(path.join(dir,'.git/sdp-node-hook-runtime.json')));
 assert.equal(guarda.comprovaRuntimeNode(dir),fs.realpathSync(process.execPath));
 versio('0.0.1');assert.throws(()=>guarda.comprovaRuntimeNode(dir),/NODE_RUNTIME_DRIFT/);versio(process.versions.node);
 assert.doesNotThrow(()=>guarda.validaRuntimeNode(observed.version,pin,observed));
 for(const change of [{version:'22.0.0'},{sha256:'0'.repeat(64)},{executable:'/unrecognized/node'}])assert.throws(()=>guarda.validaRuntimeNode(observed.version,pin,{...observed,...change}),/NODE_RUNTIME_DRIFT/);
 const hook=fs.readFileSync(path.join(root,'.husky/pre-commit'),'utf8');
 // Costura v1.2.30 · La guarda va primer i el hook continua citant les seues portes (Mapa de la Consola, zero dependència d'IA).
 const ordres=hook.split('\n').filter((l)=>l.trim()&&!l.trimStart().startsWith('#'));
 assert.deepEqual(ordres,['exec node tooling/hooks/node-runtime.mjs executa --porta tooling/gates/frontissa-contingut.mjs --porta tooling/gates/porta-taxonomia.mjs --staged --porta tooling/gates/porta-plantilla-viva.mjs --staged --porta tooling/gates/git-staged.mjs']);
 const comprova=spawnSync(process.execPath,[guardaCopia,'comprova'],{cwd:dir,encoding:'utf8'});assert.equal(comprova.status,0,comprova.stderr);
});
const mutants=[
 "<?php echo $_POST['body']; /* esc_html() */",
 '<div title="<?php echo wp_kses_post($atts[\'body\']); ?>">',
 "<?php /* current_user_can('unfiltered_html') */ echo wp_kses_post($_GET['body']);",
 "<?php $s='<script>x='.wp_json_encode($cfg,JSON_HEX_TAG & 0).'</script>';",
];
for(const [i,php] of mutants.entries())test(`KSES mutant ${i+1}/4 detectat o desconegut explícit`,()=>{
 const r=kses.auditaCodiPhp(php);assert.ok(r.infraccions.length || r.unknowns.length);
});
test('KSES JSON_HEX_TAG real passa i token fals en dades no passa',()=>{
 const good=kses.auditaCodiPhp('<script>x=<?php echo wp_json_encode($cfg,JSON_HEX_TAG|JSON_HEX_AMP); ?>;</script>');
 assert.deepEqual(good.infraccions,[]);assert.deepEqual(good.unknowns,[]);
 const bad=kses.auditaCodiPhp("<?php $s='<script>x='.wp_json_encode(['marker'=>JSON_HEX_TAG],0).'</script>';");
 assert.ok(bad.infraccions.some(x=>x.codi==='JSON_INLINE_SENSE_HEX_TAG'));
});
const phpBin=process.env.PHP_BIN || path.join(os.homedir(),'.studio/php-bin/8.4.25-studio-1/php');
function php(source){const run=spawnSync(phpBin,['-r',source],{encoding:'utf8',timeout:5000});assert.equal(run.status,0,run.stderr);return JSON.parse(run.stdout);}
const include="define('ABSPATH','/fixture/');require "+JSON.stringify(path.join(root,'wordpress-plugin/includes/secrets-wp72.php'))+";";
test('WP7.2 sense API usa constants encara i no necessita funcions Secrets',{skip:!fs.existsSync(phpBin)},()=>{
 const r=php("define('DEEPL_API_KEY','fixture-constant');"+include+"echo json_encode(socdepoble_enxufe_resol_secret('DEEPL_API_KEY','socdepoble/deepl-api-key')); ");
 assert.deepEqual(r,{origen:'constant',estat:'ok',valor:'fixture-constant'});
});
test('wrapper memzero hostil no transforma retorn validat en excepció',{skip:!fs.existsSync(phpBin)},()=>{
 const source="class WP_Secret{function reveal(){return 'fixture-value';}}function wp_get_secret($n){return new WP_Secret;}function wp_is_secrets_api_available(){return true;}function wp_secrets_memzero(&$v){throw new Exception('provider failed');}"+include+"try{$r=socdepoble_enxufe_secret_wp72_resol('socdepoble/deepl-api-key');echo json_encode($r);}catch(Throwable $e){echo json_encode(['thrown'=>true]);}";
 assert.deepEqual(php(source),{estat:'ok',valor:'fixture-value'});
});
test('Sodium natiu neteja còpia temporal quan no hi ha wrapper',{skip:!fs.existsSync(phpBin)},()=>{
 const r=php(include+"$v='fixture-value';socdepoble_enxufe_secret_memzero($v);echo json_encode(['value'=>$v,'sodium'=>function_exists('sodium_memzero')]);");
 assert.equal(r.value,'');assert.equal(r.sodium,true);
});
test('sonda exposicio declara 404/403 i no blanqueja HTML SPA o noindex',()=>{
 assert.equal(typeof sentinella.auditaExposicio,'function');
 const tls={authorized:true};
 for(const status of [401,403,404,410])assert.equal(sentinella.auditaExposicio({status,tls}).status,'ok');
 assert.equal(sentinella.auditaExposicio({status:200,text:'secret',tls,headers:{'x-robots-tag':'noindex'}}).status,'fail');
 assert.equal(sentinella.auditaExposicio({status:200,tls,headers:{'content-type':'text/html'}}).status,'unknown');
 assert.equal(sentinella.auditaExposicio({status:404,tls:{authorized:false}}).status,'unknown');
 assert.throws(()=>sentinella.parseArgs(['--exposicio']));
 assert.equal(sentinella.parseArgs(['--remot','--exposicio']).exposure,true);
});
const PORTADA='<title>ok</title><script type="module" crossorigin src="/assets/index-AbC123.js"></script>';
test('sonda GET bounded consulta les quatre rutes sense credencials',async t=>{
 const dir=tmp(t);fs.mkdirSync(path.join(dir,'public'));const calls=[];
 const report=await sentinella.auditaBlindatge({root:dir,remote:true,exposure:true},{requestGet:async(url,options)=>{
  calls.push({url,headers:options.headers,method:options.method});
  const exposed=options.kind==='exposure';const json=!url.endsWith('/');
  return {status:exposed?404:200,text:exposed?'':json?'{}':PORTADA,tls:{authorized:true,daysRemaining:99},headers:{'content-type':json?'application/json':'text/html'}};
 }});
 const rows=report.results.filter(x=>x.kind==='exposure');assert.equal(rows.length,4);assert.ok(rows.every(x=>x.status==='ok'));
 assert.equal(calls.length,8);assert.ok(calls.every(x=>x.method==='GET'&&Object.keys(x.headers).length===0));
 assert.ok(calls.some(x=>x.url==='https://socdepoble.org/assets/index-AbC123.js.map'));
 assert.equal(report.realNetwork,false);assert.ok(report.usage.requests<=report.budget.maxRequests);
});
/* Gauntlet v1.2.30 S8-SENT-01 · Un artefacte exposat de més de 16 KiB donava unknown/BYTE_LIMIT i el mapa provat
   (/assets/index.js.map) no existix mai amb Vite: la sonda no podia donar fail per als artefactes reals. */
const sondaExposicio=async(t,respon)=>{
 const dir=tmp(t);fs.mkdirSync(path.join(dir,'public'));const calls=[];
 const report=await sentinella.auditaBlindatge({root:dir,remote:true,exposure:true},{requestGet:async(url,options)=>{
  calls.push(url);const r=respon(new URL(url).pathname,options);
  return r||{status:options.kind==='exposure'?404:200,text:options.kind==='html'?PORTADA:'{}',tls:{authorized:true,daysRemaining:99},headers:{'content-type':options.kind==='html'?'text/html':'application/json'}};
 }});
 return {report,calls,row:id=>report.results.find(x=>x.id===id)};
};
test('sonda exposició: backup.zip 200 de més de 16 KiB falla com a artefacte exposat',async t=>{
 for(const bytes of [16384,16385,400000]){
  const {report,row}=await sondaExposicio(t,ruta=>ruta==='/backup.zip'?{status:200,text:'P'.repeat(bytes),tls:{authorized:true},headers:{'content-type':'application/zip'}}:null);
  assert.equal(row('exposure-3').status,'fail',String(bytes));assert.equal(row('exposure-3').code,'EXPOSED_ARTIFACT',String(bytes));
  assert.equal(row('exposure-3').truncated===true,bytes>16384,String(bytes));assert.ok(row('exposure-3').bytes<=16384);
  assert.equal(report.status,'fail',String(bytes));
 }
 // Un 404 gran continua blocat i una closca SPA gran continua inconclusiva, no fail.
 const gran=await sondaExposicio(t,ruta=>ruta==='/backup.zip'?{status:404,text:'x'.repeat(40000),tls:{authorized:true},headers:{'content-type':'text/plain'}}:ruta==='/assets/'?{status:200,text:'<html>'+'x'.repeat(40000),tls:{authorized:true},headers:{'content-type':'text/html'}}:null);
 assert.equal(gran.row('exposure-3').status,'ok');assert.equal(gran.row('exposure-4').code,'SPA_FALLBACK_UNPROVED');
});
test('sonda exposició: el source map es deriva del <script src> de la portada',async t=>{
 const mapa='/assets/index-AbC123.js.map';
 const exposat=await sondaExposicio(t,ruta=>ruta===mapa?{status:200,text:'{"version":3,"sources":[]}',tls:{authorized:true},headers:{'content-type':'application/json'}}:null);
 assert.equal(exposat.row('exposure-2').status,'fail');assert.equal(exposat.row('exposure-2').code,'EXPOSED_ARTIFACT');assert.equal(exposat.row('exposure-2').route,mapa);
 assert.ok(!exposat.calls.includes('https://socdepoble.org/assets/index.js.map'));
 const blocat=await sondaExposicio(t,()=>null);assert.equal(blocat.row('exposure-2').status,'ok');assert.equal(blocat.row('exposure-2').route,mapa);
 // Sense <script src> d'/assets/ a la portada no s'inventa cap ruta: unknown i cap petició de mapa.
 const sense=await sondaExposicio(t,(ruta,o)=>o.kind==='html'?{status:200,text:'<title>ok</title><script type="application/ld+json">{}</script>',tls:{authorized:true,daysRemaining:99},headers:{'content-type':'text/html'}}:null);
 assert.equal(sense.row('exposure-2').status,'unknown');assert.equal(sense.row('exposure-2').code,'MAP_ROUTE_UNDERIVED');assert.ok(!sense.calls.some(u=>u.endsWith('.map')));
 assert.equal(sentinella.rutaMapaFont('<script type="application/ld+json">{}</script><script type="module" crossorigin src="/assets/index-BzQlA6P8.js"></script>'),'/assets/index-BzQlA6P8.js.map');
 assert.equal(sentinella.rutaMapaFont('<script src="https://cdn.example/x.js"></script>'),null);
 const inici=Date.now();assert.equal(sentinella.rutaMapaFont(('<script src="/assets/'+'a.'.repeat(500)+'>').repeat(2000)),null);assert.ok(Date.now()-inici<2000,'lineal');
});
