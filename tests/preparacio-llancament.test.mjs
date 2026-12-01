import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { comprovaCopiaNativa, comprovaPreparacioLlancament, comprovaRecursosEmpaquetats, instantaniaArbre } from '../scripts/botigues/preparacio-llancament.mjs';
const sha = value => createHash('sha256').update(value).digest('hex');
const now = Date.parse('2026-11-30T22:00:00.000Z');
function fixture(t, plataforma = 'android') {
  const base = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'idea474-botigues-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const arrel = path.join(base, 'repo'), builds = path.join(base, 'builds');
  fs.mkdirSync(builds);
  const native = plataforma === 'ios' ? 'ios/App/App/public' : 'android/app/src/main/assets/public';
  function write(rel, data) { const dest = path.join(arrel, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, data); }
  for (const dir of ['dist-natiu', native]) { write(dir + '/index.html', '<script src="assets/main.js"></script>'); write(dir + '/assets/main.js', 'exact javascript'); write(dir + '/segell.json', '{"commit":"fixture"}'); }
  write(native + '/capacitor.js', 'generated bridge');
  const assoc = { esquema: 'sdp.associacio-apps.v1', android: { package_name: 'org.socdepoble.app', sha256_cert_fingerprints: [Array(32).fill('AB').join(':')] }, ios: { bundle_id: 'org.socdepoble.app', team_ids: ['ABCD123456'] } };
  write('scripts/botigues/associacio-apps.json', JSON.stringify(assoc));
  const ctx = { arrel, carpetaBuilds: builds, plataforma, versio: '1.2.29', build: '32', canal: 'produccio', sha256: 'a'.repeat(64), commit: 'b'.repeat(40), now };
  const proof = kind => ({ schema: 'sdp.botigues.fum.v1', kind, platform: plataforma, channel: ctx.canal, version: ctx.versio, build: ctx.build,
    artifact_sha256: ctx.sha256, received: true, sounded: true, foreground: true, background: true, physical_device: true, operator: 'test fixture', tested_at: new Date(now - 1000).toISOString(),
    report_path: `${kind}.txt`, report_sha256: sha('synthetic test report'), provider: kind === 'web' ? 'webpush' : plataforma === 'ios' ? 'apns' : 'fcm', apns_environment: 'production', vapid_configured: true });
  for (const kind of ['native', 'web']) fs.writeFileSync(path.join(builds, kind + '.txt'), 'synthetic test report');
  const receipt = { schema: 'sdp.botigues.preparacio.v1', profile: 'idea474-build32', platform: plataforma, channel: ctx.canal, version: ctx.versio, build: ctx.build, commit: ctx.commit, artifact_sha256: ctx.sha256,
    web_tree_sha256: instantaniaArbre(path.join(arrel, 'dist-natiu')).sha256, native_tree_sha256: instantaniaArbre(path.join(arrel, native)).sha256, push_sql_reviewed: true,
    links: { verified_on_device: true, association_sha256: sha(fs.readFileSync(path.join(arrel, 'scripts/botigues/associacio-apps.json'))) }, push: { native: proof('native'), web: proof('web') } };
  const save = () => fs.writeFileSync(path.join(builds, `preparacio-${plataforma}-${ctx.versio}-${ctx.build}.json`), JSON.stringify(receipt));
  save();
  return { ctx, receipt, save, write, arrel, builds, native, assoc };
}
for (const platform of ['android', 'ios']) test(`rebut ${platform} vàlid només acredita declaració local`, t => {
  const f = fixture(t, platform), r = comprovaPreparacioLlancament(f.ctx);
  assert.equal(r.ok, true); assert.equal(r.required, true); assert.equal(r.trust, 'local_operator_attestation');
});
test('un altre release conserva paritat i no hereta la preparació estricta build32', t => {
  const f = fixture(t); f.ctx.versio = '1.2.28'; f.ctx.build = '31'; fs.rmSync(f.builds, {recursive:true});
  const r = comprovaPreparacioLlancament(f.ctx);
  assert.equal(r.ok,true); assert.equal(r.required,true); assert.equal(r.readiness_required,false);
  f.write(f.native+'/assets/main.js','stale'); assert.equal(comprovaPreparacioLlancament(f.ctx).ok,false);
});
test('cap rebut: tancada sense dades privades', t => {
  const f = fixture(t); fs.rmSync(path.join(f.builds, 'preparacio-android-1.2.29-32.json'));
  assert.deepEqual(comprovaPreparacioLlancament(f.ctx), { required: true, readiness_required: true, ok: false, trust: 'local_operator_attestation', error: 'IDEA474_receipt_json' });
});
for (const field of ['commit', 'artifact_sha256', 'web_tree_sha256', 'native_tree_sha256', 'version', 'build', 'platform', 'channel', 'profile']) test(`rebut d'un altre ${field} rebutjat`, t => {
  const f = fixture(t); f.receipt[field] = 'wrong'; f.save(); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('index+segell idèntics no amaguen asset natiu vell', t => {
  const f = fixture(t); f.write(f.native + '/assets/main.js', 'stale javascript');
  assert.throws(() => comprovaCopiaNativa(f.arrel, 'android'), /native_copy/);
  assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('asset afegit a la còpia també invalida el rebut', t => {
  const f = fixture(t); f.write(f.native + '/extra.js', 'extra'); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('fitxer del fum alterat o absent rebutjat', t => {
  const f = fixture(t); fs.writeFileSync(path.join(f.builds, 'native.txt'), 'altered'); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
for (const key of ['received', 'sounded', 'foreground', 'background', 'physical_device', 'vapid_configured']) test(`no substituïx evidència ${key} per configuració`, t => {
  const f = fixture(t); f.receipt.push.web[key] = false; f.save(); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
for (const time of [now + 1, now - 8 * 86400000]) test(`fum futur/caducat ${time} rebutjat`, t => {
  const f = fixture(t); f.receipt.push.native.tested_at = new Date(time).toISOString(); f.save(); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('camí de fum fora del dipòsit rebutjat', t => {
  const f = fixture(t); f.receipt.push.native.report_path = '../private.txt'; f.save(); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('symlink al report o arbre rebutjat', t => {
  const f = fixture(t); fs.unlinkSync(path.join(f.builds, 'native.txt')); fs.symlinkSync('web.txt', path.join(f.builds, 'native.txt'));
  assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
  f.write('other.js', 'bad'); fs.symlinkSync(path.join(f.arrel, 'other.js'), path.join(f.arrel, 'dist-natiu/assets/alias.js'));
  assert.throws(() => instantaniaArbre(path.join(f.arrel, 'dist-natiu')), /symlink/);
});
test('app-links buits del release no passen', t => {
  const f = fixture(t); f.assoc.android.sha256_cert_fingerprints = []; f.write('scripts/botigues/associacio-apps.json', JSON.stringify(f.assoc));
  assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('APNs sandbox no acredita Archive de distribució', t => {
  const f = fixture(t, 'ios'); f.receipt.push.native.apns_environment = 'sandbox'; f.save(); assert.equal(comprovaPreparacioLlancament(f.ctx).ok, false);
});
test('recursos de l’IPA contrastats i asset vell rebutjat', t => {
  const f = fixture(t, 'ios'), app = path.join(f.builds, 'final.app');
  fs.mkdirSync(app); fs.cpSync(path.join(f.arrel, f.native), path.join(app, 'public'), { recursive: true });
  assert.equal(comprovaRecursosEmpaquetats(f.arrel, 'ios', app), true);
  fs.writeFileSync(path.join(app, 'public/assets/main.js'), 'stale'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'ios', app), /packed_asset/);
});
test('AAB real: recursos bons, obsolets i membre duplicat contrastats sense extraure', t => {
  const f = fixture(t), aab = path.join(f.builds, 'synthetic.aab');
  const buildZip = mode => execFileSync('python3', ['-c', `import zipfile,pathlib,sys\nr=pathlib.Path(sys.argv[1]);z=zipfile.ZipFile(sys.argv[2],'w')\nfor p in sorted(r.rglob('*'),reverse=True):\n if p.is_file() and not (sys.argv[3]=='absent' and p.name=='capacitor.js'): z.writestr('base/assets/public/'+p.relative_to(r).as_posix(), b'stale' if (sys.argv[3]=='stale' and p.name=='main.js') or (sys.argv[3]=='bridge' and p.name=='capacitor.js') else p.read_bytes())\nif sys.argv[3]=='extra':z.writestr('base/assets/public/cordova.js',b'unexpected bridge')\nif sys.argv[3]=='duplicate':z.writestr('base/assets/public/index.html',b'duplicate')\nz.close()`, path.join(f.arrel, f.native), aab, mode], { stdio: 'ignore' });
  buildZip('good'); assert.equal(comprovaRecursosEmpaquetats(f.arrel, 'android', aab), true);
  buildZip('bridge'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'android', aab), /packed_asset/);
  buildZip('absent'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'android', aab), /packed_asset/);
  buildZip('extra'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'android', aab), /packed_extra/);
  buildZip('stale'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'android', aab), /packed_asset/);
  buildZip('duplicate'); assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'android', aab), /packed_extra/);
});

for (const mode of ['divergent', 'absent', 'extra']) test(`IPA bridge generat ${mode} rebutjat contra còpia nativa`, t => {
  const f = fixture(t, 'ios'), app = path.join(f.builds, 'final.app');
  fs.mkdirSync(app); fs.cpSync(path.join(f.arrel, f.native), path.join(app, 'public'), { recursive: true });
  assert.equal(comprovaRecursosEmpaquetats(f.arrel, 'ios', app), true);
  if (mode === 'divergent') fs.writeFileSync(path.join(app, 'public/capacitor.js'), 'obsolete generated bridge');
  if (mode === 'absent') fs.unlinkSync(path.join(app, 'public/capacitor.js'));
  if (mode === 'extra') fs.writeFileSync(path.join(app, 'public/cordova.js'), 'unapproved generated bridge');
  assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'ios', app), /packed_asset/);
});

test('la còpia nativa no pot canviar després del rebut fixat', t => {
  const f = fixture(t, 'ios'), app = path.join(f.builds, 'final.app');
  fs.mkdirSync(app); fs.cpSync(path.join(f.arrel, f.native), path.join(app, 'public'), { recursive: true });
  const expectedNativeSha = f.receipt.native_tree_sha256;
  f.write(f.native + '/capacitor.js', 'changed after receipt');
  fs.writeFileSync(path.join(app, 'public/capacitor.js'), 'changed after receipt');
  assert.throws(() => comprovaRecursosEmpaquetats(f.arrel, 'ios', app, { expectedNativeSha }), /native_changed/);
});

for (const [platform, channel] of [['android','intern'],['android','alpha'],['ios','intern']]) {
  test(`${platform}/${channel}: sense fum/links passa paritat exacta, però falla còpia obsoleta`, t => {
    const f=fixture(t,platform); f.ctx.canal=channel;
    fs.rmSync(f.builds,{recursive:true}); fs.rmSync(path.join(f.arrel,'scripts/botigues/associacio-apps.json'));
    const r=comprovaPreparacioLlancament(f.ctx);
    assert.equal(r.ok,true); assert.equal(r.required,true); assert.equal(r.readiness_required,false);
    assert.equal(r.trust,'local_tree_comparison'); assert.match(r.native_tree_sha256,/^[a-f0-9]{64}$/);
    f.write(f.native+'/assets/main.js','stale');
    const bad=comprovaPreparacioLlancament(f.ctx);assert.equal(bad.ok,false);assert.equal(bad.error,'IDEA474_native_copy');
  });
  test(`${platform}/${channel}: paquet/bridge obsolet continua rebutjat amb pin de paritat`, t => {
    const f=fixture(t,platform);f.ctx.canal=channel;
    const r=comprovaPreparacioLlancament(f.ctx);assert.equal(r.ok,true);
    if(platform==='ios') {
      const app=path.join(f.builds,'final.app');fs.mkdirSync(app);fs.cpSync(path.join(f.arrel,f.native),path.join(app,'public'),{recursive:true});
      fs.writeFileSync(path.join(app,'public/capacitor.js'),'stale');
      assert.throws(()=>comprovaRecursosEmpaquetats(f.arrel,platform,app,{expectedNativeSha:r.native_tree_sha256}),/packed_asset/);
    } else {
      f.write(f.native+'/capacitor.js','changed after parity');
      assert.throws(()=>comprovaRecursosEmpaquetats(f.arrel,platform,'unused.aab',{expectedNativeSha:r.native_tree_sha256}),/native_changed/);
    }
  });
}
test('canal desconegut i alpha iOS no poden desactivar política',t=>{
 const f=fixture(t);f.ctx.canal='production';assert.equal(comprovaPreparacioLlancament(f.ctx).error,'IDEA474_context');
 const g=fixture(t,'ios');g.ctx.canal='alpha';assert.equal(comprovaPreparacioLlancament(g.ctx).error,'IDEA474_context');
});

function build33(t,platform='android',version='1.2.30'){
 const f=fixture(t,platform);
 fs.rmSync(path.join(f.builds,'preparacio-'+platform+'-1.2.29-32.json'));
 f.ctx.build='33';f.ctx.versio=version;f.receipt.build='33';f.receipt.version=version;f.receipt.profile='idea474-build33';
 for(const kind of ['native','web']){f.receipt.push[kind].build='33';f.receipt.push[kind].version=version;}
 f.save();return f;
}
for(const platform of ['android','ios'])for(const version of ['1.2.29','1.2.30'])test(`build33 ${platform}/${version} necessita preparació real lligada a la versió`,t=>{
 const f=build33(t,platform,version),r=comprovaPreparacioLlancament(f.ctx);
 assert.equal(r.ok,true);assert.equal(r.readiness_required,true);
 fs.rmSync(path.join(f.builds,`preparacio-${platform}-${version}-33.json`));
 assert.equal(comprovaPreparacioLlancament(f.ctx).error,'IDEA474_receipt_json');
});
test('la build33 no reutilitza perfil ni fum de build32',t=>{
 const f=build33(t);f.receipt.profile='idea474-build32';f.save();assert.equal(comprovaPreparacioLlancament(f.ctx).error,'IDEA474_receipt_binding');
 f.receipt.profile='idea474-build33';f.receipt.push.native.build='32';f.save();assert.equal(comprovaPreparacioLlancament(f.ctx).error,'IDEA474_smoke_fields');
});
for(const [platform,channel] of [['android','intern'],['android','alpha'],['ios','intern']])test(`build33 ${platform}/${channel} només exigix paritat`,t=>{
 const f=build33(t,platform);f.ctx.canal=channel;fs.rmSync(f.builds,{recursive:true});
 const r=comprovaPreparacioLlancament(f.ctx);assert.equal(r.ok,true);assert.equal(r.readiness_required,false);
 f.write(f.native+'/capacitor.js','changed');
 assert.throws(()=>comprovaRecursosEmpaquetats(f.arrel,platform,'unused',{expectedNativeSha:r.native_tree_sha256}),/native_changed/);
});
for(const [version,build] of [['not-version','33'],['1.2.30','033'],['1.2.30','0'],['1.2.30','-1']])test(`context de release ambigu ${version}/${build} refusat`,t=>{
 const f=fixture(t);f.ctx.versio=version;f.ctx.build=build;assert.equal(comprovaPreparacioLlancament(f.ctx).error,'IDEA474_context');
});
