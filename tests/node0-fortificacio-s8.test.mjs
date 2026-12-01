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
test('pujada xat refusa nom multibyte >255B abans de publicar',async()=>{
  const {validaAdjuntXat}=await load('src/data/xatMultimedia.js');
  const fitxer=new Blob(['safe'],{type:'image/jpeg'});Object.defineProperty(fitxer,'name',{value:'à'.repeat(128)+'.jpg'});
  assert.throws(()=>validaAdjuntXat({fitxer,tipus:'imatge'}),e=>e.code==='format');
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
test('pin local runtime refusa deriva de versió, camí i bytes; és compartit per git common dir',t=>{
 assert.ok(runtime,'Node runtime guard absent');
 const dir=tmp(t);assert.equal(spawnSync('git',['init','--quiet'],{cwd:dir}).status,0);
 assert.throws(()=>runtime.comprovaRuntimeNode(dir),/NODE_RUNTIME_DRIFT/);
 if (process.versions.node !== fs.readFileSync(path.join(root,'.node-version'),'utf8').trim()) { assert.throws(()=>runtime.fixaRuntimeNode(dir),/NODE_RUNTIME_DRIFT/); return; }
 const observed=runtime.fixaRuntimeNode(dir);const pin=JSON.parse(fs.readFileSync(path.join(dir,'.git/sdp-node-hook-runtime.json')));
 assert.equal(runtime.comprovaRuntimeNode(dir),fs.realpathSync(process.execPath));
 assert.doesNotThrow(()=>runtime.validaRuntimeNode(observed.version,pin,observed));
 for(const change of [{version:'22.0.0'},{sha256:'0'.repeat(64)},{executable:'/unrecognized/node'}])assert.throws(()=>runtime.validaRuntimeNode(observed.version,pin,{...observed,...change}),/NODE_RUNTIME_DRIFT/);
 const hook=fs.readFileSync(path.join(root,'.husky/pre-commit'),'utf8');
 // Costura v1.2.30 · La guarda va primer i el hook continua citant les seues portes (Mapa de la Consola, zero dependència d'IA).
 const ordres=hook.split('\n').filter((l)=>l.trim()&&!l.trimStart().startsWith('#'));
 assert.equal(ordres[0],'node tooling/hooks/node-runtime.mjs comprova || exit 1');
 assert.deepEqual(ordres.slice(1),['node tooling/gates/frontissa-contingut.mjs || exit 1','node tooling/gates/porta-taxonomia.mjs --staged || exit 1','node tooling/gates/porta-plantilla-viva.mjs --staged || exit 1','exec node tooling/gates/git-staged.mjs']);
 const comprova=spawnSync(process.execPath,[path.join(root,'tooling/hooks/node-runtime.mjs'),'comprova'],{cwd:dir,encoding:'utf8'});assert.equal(comprova.status,0,comprova.stderr);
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
test('sonda GET bounded consulta les quatre rutes sense credencials',async t=>{
 const dir=tmp(t);fs.mkdirSync(path.join(dir,'public'));const calls=[];
 const report=await sentinella.auditaBlindatge({root:dir,remote:true,exposure:true},{requestGet:async(url,options)=>{
  calls.push({url,headers:options.headers,method:options.method});
  const exposed=options.kind==='exposure';const json=!url.endsWith('/');
  return {status:exposed?404:200,text:exposed?'':json?'{}':'<title>ok</title>',tls:{authorized:true,daysRemaining:99},headers:{'content-type':json?'application/json':'text/html'}};
 }});
 const rows=report.results.filter(x=>x.kind==='exposure');assert.equal(rows.length,4);assert.ok(rows.every(x=>x.status==='ok'));
 assert.equal(calls.length,8);assert.ok(calls.every(x=>x.method==='GET'&&Object.keys(x.headers).length===0));
 assert.equal(report.realNetwork,false);assert.ok(report.usage.requests<=report.budget.maxRequests);
});
