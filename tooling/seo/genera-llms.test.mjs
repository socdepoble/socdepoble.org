/* P0-CONSOLIDACIO-3-CATEDRES (Emowe/Tellado) · llms.txt i /md/<slug>.md ixen
   de publication-policy.mjs i de res més. Arrel de prova en mkdtemp: un sol
   document públic entre un privat, un arxivat, un de l'escriptori, una
   petorreta i un enllaç simbòlic al privat. Cap xarxa. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { projectaLlms, diferenciesLlms, escriuLlms, CAP_LLMS } from './genera-llms.mjs';
import { buildSlugIndex } from '../wiki/core/build_slug_index.mjs';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'genera-llms.mjs');

function creaArrel(t, extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-llms-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const fitxers = {
    '_wiki_de_poble/02_saber/public.md': '---\ntype: document\nstatus: canonic\nvisibility: public\ntitle: Document Obert\ndescription: Descripció oberta del document.\nauthorId: autor-secret-77\nnoteUuid: nota-secreta-88\n---\n# Cos obert\n\nCamí local /Users/javi/x i res més.\n',
    '_wiki_de_poble/02_saber/privat.md': '---\ntype: document\nstatus: canonic\nvisibility: private\ntitle: Document Privat Amagat\ndescription: No ha d’eixir.\n---\nCos privat.\n',
    '_wiki_de_poble/03_actuar/arxivat.md': '---\ntype: document\nstatus: arxivat\ntitle: Document Arxivat Vell\ndescription: Arxivat.\n---\nCos arxivat.\n',
    '_wiki_de_poble/04_escriptori/esborrany.md': '---\ntype: document\nstatus: canonic\ntitle: Esborrany De Escriptori\ndescription: Escriptori.\n---\nCos de l’escriptori.\n',
    '_wiki_de_poble/02_saber/petorreta_x.md': '---\ntype: document\nstatus: canonic\ntitle: Petorreta Interna\ndescription: Petorreta.\n---\nCos de petorreta.\n',
    ...extra,
  };
  for (const [rel, text] of Object.entries(fitxers)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  fs.mkdirSync(path.join(root, '_wiki_de_poble/01_ser'), { recursive: true });
  fs.symlinkSync(path.join(root, '_wiki_de_poble/02_saber/privat.md'), path.join(root, '_wiki_de_poble/01_ser/enllac.md'));
  fs.mkdirSync(path.join(root, 'public'));
  return root;
}

const cli = (root, mode) => spawnSync(process.execPath, [CLI, '--root', root, mode], { encoding: 'utf8' });

test('(a) un sol document públic, amb el mateix slug que slugIndex.json', async (t) => {
  const root = creaArrel(t);
  const { fitxers } = projectaLlms({ root });
  assert.deepEqual([...fitxers.keys()], ['document-obert']);
  const index = await buildSlugIndex(root);
  assert.deepEqual(index.docs.map((d) => d.slug), ['document-obert']);
});

test('(b) llms.txt porta la capçalera curada i un sol enllaç /md/, cap del privat, l’arxivat, l’escriptori, la petorreta ni l’enllaç', (t) => {
  const root = creaArrel(t);
  const { llms } = projectaLlms({ root });
  assert.ok(llms.startsWith(`${CAP_LLMS.join('\n')}\n`));
  const enllacos = [...llms.matchAll(/\]\((https:\/\/socdepoble\.org\/md\/[^)]+)\)/g)].map((m) => m[1]);
  assert.deepEqual(enllacos, ['https://socdepoble.org/md/document-obert.md']);
  assert.match(llms, /- \[Document Obert\]\(https:\/\/socdepoble\.org\/md\/document-obert\.md\): Descripció oberta del document\.\n$/);
  for (const amagat of ['Privat Amagat', 'document-privat', 'Arxivat Vell', 'document-arxivat', 'Esborrany De Escriptori', 'Petorreta Interna', 'petorreta', 'enllac']) {
    assert.equal(llms.includes(amagat), false, amagat);
  }
});

test('(c) el .md emmascara els camins locals i no copia cap altra clau del frontmatter', (t) => {
  const root = creaArrel(t);
  const text = projectaLlms({ root }).fitxers.get('document-obert');
  assert.match(text, /^# Document Obert\n\n> Descripció oberta del document\.\n/);
  assert.match(text, /https:\/\/socdepoble\.org\/wikidepoble\?item=public\n/);
  assert.match(text, /Camí local ~\/x i res més\./);
  for (const fuga of ['/Users/javi', 'authorId', 'autor-secret-77', 'noteUuid', 'nota-secreta-88', 'visibility']) assert.equal(text.includes(fuga), false, fuga);
});

test('(d) --escriu i --comprova: 0 amb la projecció; 1 si llms.txt s’edita a mà o sobra un .md; --escriu esborra el sobrer', (t) => {
  const root = creaArrel(t);
  assert.equal(cli(root, '--comprova').status, 1, 'sense escriure encara, el disc no és la projecció');
  assert.equal(cli(root, '--escriu').status, 0);
  assert.deepEqual(fs.readdirSync(path.join(root, 'public/md')), ['document-obert.md', 'skills']);
  assert.equal(cli(root, '--comprova').status, 0);
  assert.deepEqual(diferenciesLlms(root), []);

  fs.appendFileSync(path.join(root, 'public/llms.txt'), '- [A mà](https://socdepoble.org/mur): línia afegida a mà\n');
  const roig = cli(root, '--comprova');
  assert.equal(roig.status, 1);
  assert.match(roig.stderr, /public\/llms\.txt no és la projecció/);

  assert.equal(cli(root, '--escriu').status, 0);
  fs.writeFileSync(path.join(root, 'public/md/document-privat-amagat.md'), 'Cos privat.\n');
  assert.equal(cli(root, '--comprova').status, 1);
  assert.equal(cli(root, '--escriu').status, 0);
  assert.deepEqual(fs.readdirSync(path.join(root, 'public/md')), ['document-obert.md', 'skills']);
  assert.equal(cli(root, '--comprova').status, 0);
});

test('un slug que no és un nom de fitxer segur, o un slug duplicat, atura la projecció abans d’escriure', (t) => {
  const fora = creaArrel(t, { '_wiki_de_poble/02_saber/fora.md': '---\ntype: document\nstatus: canonic\nslug: ../../fora\n---\nCos.\n' });
  assert.throws(() => projectaLlms({ root: fora }), /Slug no publicable/);
  assert.equal(cli(fora, '--escriu').status, 1);
  assert.equal(fs.existsSync(path.join(fora, 'public/llms.txt')), false);
  const doble = creaArrel(t, { '_wiki_de_poble/03_actuar/doble.md': '---\ntype: document\nstatus: canonic\ntitle: Document Obert\n---\nCos.\n' });
  assert.throws(() => projectaLlms({ root: doble }), /Slug duplicat/);
});

test('public/md no pot ser un enllaç simbòlic: --escriu no hi seguix', (t) => {
  const root = creaArrel(t);
  const fora = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-llms-fora-'));
  t.after(() => fs.rmSync(fora, { recursive: true, force: true }));
  fs.symlinkSync(fora, path.join(root, 'public/md'));
  assert.throws(() => escriuLlms(root), /carpeta real/);
  assert.deepEqual(fs.readdirSync(fora), []);
});

test('un .DS_Store del Finder a public/md no fa roja la comprovació: els noms amb punt inicial els governa .gitignore', (t) => {
  const root = creaArrel(t);
  assert.equal(cli(root, '--escriu').status, 0);
  fs.writeFileSync(path.join(root, 'public/md/.DS_Store'), 'Finder');
  assert.deepEqual(diferenciesLlms(root), []);
  assert.equal(cli(root, '--comprova').status, 0);
});

test('public/md queda fora del corpus de la Porta Frontmatter: és projecció, no document d’autor', () => {
  const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const abast = JSON.parse(fs.readFileSync(path.join(ARREL, 'tooling/wiki/frontmatter-abast.json'), 'utf8'));
  assert.ok(abast.exclou.includes('public/md'), 'frontmatter-abast.json exclou public/md');
  const r = spawnSync(process.execPath, [path.join(ARREL, 'tooling/wiki/tractor-frontmatter.mjs'), '--json'], { cwd: ARREL, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const informe = JSON.parse(r.stdout);
  const text = JSON.stringify(informe);
  assert.equal(text.includes('public/md/'), false, 'cap troballa ni document de public/md al tractor');
});

// IDEA-384 · La còpia completa comparteix les fronteres de publicació del prerender.
import {projectaLlmsFull,escriuLlmsFull} from './genera-llms-full.mjs';
const POLICY_ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
function preparaFull(t) {
  const root=creaArrel(t,{
    '_wiki_de_poble/02_saber/draft.md':'---\nvisibility: public\nstatus: esborrany\n---\n# Draft\n\nDRAFT_NO_INDEXABLE',
    '.agents/skills/public-skill/SKILL.md':'---\nvisibility: public\ndescription: Skill pública\n---\n# Saber públic\n\nFINAL_SKILL_PUBLICA',
    '.agents/skills/channel-only/SKILL.md':'---\nvisibility: public\ndescription: Canal propi\n---\n# Canal públic\n\nFINAL_SKILL_CANAL_PROPI',
    '.agents/skills/draft-skill/SKILL.md':'---\nvisibility: public\nstatus: esborrany\n---\n# Draft skill\n\nDRAFT_SKILL_NO_INDEXABLE',
    '.agents/skills/private-skill/SKILL.md':'---\nvisibility: private\n---\n# SKILL_PRIVADA_NO_EXPORTAR',
  });
  const put=(rel,value)=>{const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);};
  put('package.json','{"type":"module"}');
  put('src/sections/text/pageContent.js',`export const PAGE_COPY=${JSON.stringify({projecte:{title:'Projecte públic',lead:'Entradeta de projecte',html:'<h2>Cos del projecte</h2><p>FINAL_PROJECTE_COMPLET</p><script>NO_EXECUTAR</script>'},wikidepoble:{title:'Wiki pública',lead:'Documentació oberta',html:'<p>Presentació completa de la Wiki.</p>'}})};`);
  put('src/config/systemPages.js',`export const SYSTEM_PAGES=[{key:'projecte',href:'/projecte'},{key:'wikidepoble',href:'/wikidepoble'}];`);
  put('src/data/wikiManifest.js',`export const wikiManifest=${JSON.stringify({items:['public','privat','draft','esborrany','public-skill_SKILL','private-skill_SKILL'].map(id=>({id,title:id,attributes:{description:`Descripció ${id}`},content:`# ${id}`}))})};`);
  put('public/assets/system/ui/og-socdepoble-1200x630.png',Buffer.from('imatge: només metadades, cap validació binària en esta projecció'));
  fs.mkdirSync(path.join(root,'dist'));
  return {root,put};
}

test('IDEA-384: llms-full complet, determinista, indexat i sense secrets privats/esborranys/lot veïnal',async t=>{
  const {root}=preparaFull(t);
  const publicSnapshot=[{sectionId:'mur',id:'editorial-public',visibility:'public',status:'published',title:'Publicació remota',description:'ENTRADETA_AUTORITZADA',image:null,imageAlt:'',body:'COS_DESCONEGUT_NO_EXPORTAR',payload:{secret:'SECRET_EXTRA_NO_EXPORTAR'}},
    {sectionId:'mur',id:'veinal-noindex',visibility:'public',status:'published',title:'VEINAL_NO_INDEXABLE',description:'COS_VEINAL_NO_INDEXABLE',image:null,imageAlt:'',origen:'veinal'}];
  const options={root,policyRoot:POLICY_ROOT,publicSnapshot};
  const a=await projectaLlmsFull(options),b=await projectaLlmsFull(options);
  assert.equal(a.text,b.text);assert.deepEqual(a.evidence,b.evidence);
  for(const allowed of ['## Índex','URL: https://socdepoble.org/projecte','FINAL_PROJECTE_COMPLET','Cos obert','FINAL_SKILL_PUBLICA','FINAL_SKILL_CANAL_PROPI','https://socdepoble.org/md/skills/channel-only.md','ENTRADETA_AUTORITZADA'])assert.ok(a.text.includes(allowed),allowed);
  for(const denied of ['DRAFT_NO_INDEXABLE','DRAFT_SKILL_NO_INDEXABLE','Cos privat','Cos arxivat','Cos de l’escriptori','SKILL_PRIVADA_NO_EXPORTAR','VEINAL_NO_INDEXABLE','COS_VEINAL_NO_INDEXABLE','COS_DESCONEGUT_NO_EXPORTAR','SECRET_EXTRA_NO_EXPORTAR','autor-secret-77','nota-secreta-88','NO_EXECUTAR','/Users/javi/'])assert.equal(a.text.includes(denied),false,denied);
  escriuLlmsFull(root,a,{dist:true});
  assert.equal(fs.readFileSync(path.join(root,'public/llms-full.txt'),'utf8'),a.text);
  assert.equal(fs.readFileSync(path.join(root,'dist/llms-full.txt'),'utf8'),a.text);
});

test('IDEA-384: eixides confinades; symlink a llms-full bloqueja abans de tocar public o dist',async t=>{
  const {root}=preparaFull(t);const a=await projectaLlmsFull({root,policyRoot:POLICY_ROOT});
  fs.writeFileSync(path.join(root,'public/llms-full.txt'),'PREIMATGE_PUBLICA');
  fs.writeFileSync(path.join(root,'privat.txt'),'NO_TOCAR');
  fs.symlinkSync(path.join(root,'privat.txt'),path.join(root,'dist/llms-full.txt'));
  assert.throws(()=>escriuLlmsFull(root,a,{dist:true}),/no regular/);
  assert.equal(fs.readFileSync(path.join(root,'public/llms-full.txt'),'utf8'),'PREIMATGE_PUBLICA');
  assert.equal(fs.readFileSync(path.join(root,'privat.txt'),'utf8'),'NO_TOCAR');
});

test('IDEA-384: MIME explícit i recursos de domini fora del paquet WordPress',async()=>{
  const config=JSON.parse(fs.readFileSync(path.join(POLICY_ROOT,'firebase.json'),'utf8'));
  const rules=config.hosting.headers.filter(rule=>rule.source==='/llms-full.txt');
  assert.equal(rules.length,1);assert.ok(rules[0].headers.some(h=>h.key==='Content-Type'&&h.value==='text/plain; charset=utf-8'));
  const {PROPIS_DEL_LLOC}=await import('../../vite.standalone.config.js');
  for(const file of ['llms-full.txt','ssr-body.css'])assert.ok(PROPIS_DEL_LLOC.arrel.includes(file),file);
  const index=fs.readFileSync(path.join(POLICY_ROOT,'index.html'),'utf8');assert.match(index,/<link rel="stylesheet" href="\/ssr-body.css"/);
  const css=fs.readFileSync(path.join(POLICY_ROOT,'public/ssr-body.css'),'utf8');
  assert.match(css,/overflow-y:\s*auto/);assert.equal((css.match(/\{/g)||[]).length,2);
  for(const selector of css.matchAll(/([^{}]+)\{/g))assert.match(selector[1],/\[data-sdp-ssr-body\]/);
});

test('IDEA-384: una credencial sintètica en l’id/canònica no ix a l’índex ni al separador',async t=>{
  const {root}=preparaFull(t);
  for(const id of [['sb','secret','ABCDEFGHIJKLMNOPQRSTUVWXYZ123456'].join('_'),['sb','secret','ABCDEFGHIJKLMNOPQRSTUVWXYZ123456'].join('%5f')]) {
    await assert.rejects(projectaLlmsFull({root,policyRoot:POLICY_ROOT,publicSnapshot:[{sectionId:'mur',id,visibility:'public',status:'published',title:'Títol net',description:'Entradeta neta',image:null,imageAlt:''}]}),/secret/);
    assert.equal(fs.existsSync(path.join(root,'public/llms-full.txt')),false);
  }
});

test('IDEA-384: noms de skill/canòniques i títols codificats passen la porta comuna de secrets',async t=>{
  for(const [name,title] of [['sk-abcdefghijklmnopqrstuv','Skill pública'],['titol-codificat','&#x73;b_secret_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456']]) {
    const {root,put}=preparaFull(t);
    put(`.agents/skills/${name}/SKILL.md`,`---\nvisibility: public\ntitle: "${title}"\ndescription: Text net\n---\n# Cos públic\n\nCap dada privada.`);
    await assert.rejects(projectaLlmsFull({root,policyRoot:POLICY_ROOT}),/secret/);
    assert.equal(fs.existsSync(path.join(root,'public/llms-full.txt')),false);
  }
});
