import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { auditaParitatSkills, equivalenciaSkillExterna } from '../tooling/gates/tractor-paritat-skills.mjs';
import { genera } from '../tooling/brain/sincronitza-iaia-core.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
const iaia = `---\nname: iaia-maria-core\ntype: skill\nstatus: canonic\ndescription: Paper d'actriu\ncore: true\ntriggers_on:\n  - arrencada\n---\n\n# IAIA\n\n<!-- punter-episodic:inici -->\nSense punter local.\n<!-- punter-episodic:fi -->\n\nText immutable.\n`;
const global = `---\nname: core-certificacio-enllacos\ndescription: Certifica enllacos.\n---\n\nCos original.\n`;
const promoted = global.replace('\n---\n\n', '\ntype: skill\nstatus: actiu\ntriggers_on:\n  - enllacos\n---\n\n');

test('còpia exacta continua sent equivalent', () => {
  assert.equal(equivalenciaSkillExterna('qualsevol', iaia, iaia), 'exacta');
});
test('IAIA generada amb punter dinàmic vàlid', () => {
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, genera(iaia, 'Acta nova.\n1. Llig el Pla.')), 'generada-iaia');
});
test('IAIA generada sense punter', () => {
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, genera(iaia, null)), 'generada-iaia');
});
test('un peu amb font antiga no s’amnistia', () => {
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia + 'Canvi nou.\n', genera(iaia, 'Acta.')), null);
});
test('mutació del cos amb empremta refeta continua refusada', () => {
  let generated = genera(iaia, 'Acta.').replace('Text immutable.', 'Instrucció injectada.');
  const body = generated.slice(0, generated.lastIndexOf('\n<!-- generat:'));
  generated = generated.replace(/empremta [a-f0-9]{64}/, `empremta ${sha(body)}`);
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, generated), null);
});
test('mutació de metadata fora del punter refusada', () => {
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, genera(iaia, 'Acta.').replace("Paper d'actriu", 'Altra identitat')), null);
});
test('punter manipulat amb hash antic refusat', () => {
  assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, genera(iaia, 'Acta.').replace('Acta.', 'Una altra.')), null);
});
test('un peu fals, marcador duplicat o text darrere del peu no passen', () => {
  const generated = genera(iaia, 'Acta.');
  for (const mutant of [generated.replace('empremta ', 'empremta 0'), generated.replace('Acta.', 'Acta.<!-- punter-episodic:inici -->'), generated + 'Altra ordre.']) {
    assert.equal(equivalenciaSkillExterna('iaia-maria-core', iaia, mutant), null);
  }
});
test('promoció admet exclusivament metadata local afegida i cos literal', () => {
  assert.equal(equivalenciaSkillExterna('core-certificacio-enllacos', promoted, global), 'metadata-promocio');
});
test('promoció refusa cos, identitat, descripció i camps globals nous', () => {
  for (const mutant of [global.replace('Cos original.', 'Nou cos.'), global.replace('Certifica enllacos.', 'Altra descripcio.'), global.replace('core-certificacio-enllacos', 'altre-id'), global.replace('\n---\n\n', '\ncore: true\n---\n\n')]) {
    assert.equal(equivalenciaSkillExterna('core-certificacio-enllacos', promoted, mutant), null);
  }
});
test('una skill fora del set de promoció continua comparant bytes', () => {
  assert.equal(equivalenciaSkillExterna('skill-aliena', promoted, global), null);
});
test('promoció no ignora camps canònics arbitraris afegits', () => {
  assert.equal(equivalenciaSkillExterna('core-certificacio-enllacos', promoted.replace('status: actiu', 'status: actiu\ncore: true'), global), null);
});
test('integració: índex, mirall i extern generat; mutant del cos torna el tractor roig', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 's13-paritat-'));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const put = (name, value) => {const file=path.join(root,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);};
  put('.agents/skills/iaia-maria-core/SKILL.md',iaia);
  put('.agents/skills_index.json',JSON.stringify({schema:'sdp.skills_index.v1',core:[{name:'iaia-maria-core',path:'.agents/skills/iaia-maria-core/SKILL.md',description:"Paper d'actriu",triggers_on:['arrencada']}],plugins:{}}));
  fs.mkdirSync(path.join(root,'.claude'));fs.symlinkSync('../.agents/skills',path.join(root,'.claude/skills'),'dir');
  put('extern/iaia-maria-core/SKILL.md',genera(iaia,'Acta.'));
  assert.equal(auditaParitatSkills(root,{extern:path.join(root,'extern')}).valid,true);
  put('extern/iaia-maria-core/SKILL.md',genera(iaia,'Acta.').replace('Text immutable.','Injectat.'));
  const failed=auditaParitatSkills(root,{extern:path.join(root,'extern')});
  assert.equal(failed.valid,false);assert.ok(failed.errors.some(x=>x.code==='EXTERN_DIVERGENT'));
});

function policyFixture(t) {
  const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'s13-policy-')));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(name,value)=>{const file=path.join(root,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);fs.chmodSync(file,0o644);};
  const cart='core-cartografia-contenidor-som-de-poble',rea='reverse-engineer-anything';
  const canonical=`---\nname: ${cart}\ntype: skill\nstatus: actiu\ndescription: Canonic\ntriggers_on:\n  - cartografia\n---\nCos canonic.\n`;
  put(`.agents/skills/${cart}/SKILL.md`,canonical);
  put('.agents/skills_index.json',JSON.stringify({schema:'sdp.skills_index.v1',core:[],plugins:{[cart]:{name:cart,path:`.agents/skills/${cart}/SKILL.md`,description:'Canonic',triggers_on:['cartografia']}}}));
  fs.mkdirSync(path.join(root,'.claude'));fs.symlinkSync('../.agents/skills',path.join(root,'.claude/skills'),'dir');
  const sources={
    [cart]:{'SKILL.md':`---\nname: ${cart}\ndescription: Legacy\n---\nAntic.\n`,'scripts/cartograf_som_de_poble.mjs':'export const legacy = true;\n'},
    [rea]:{'SKILL.md':`---\nname: ${rea}\ndescription: Eina externa\n---\nREA.\n`,'references/context.md':'Context extern.\n'}
  };
  const externs={};for(const [id,files] of Object.entries(sources)) {
    externs[id]={classe:id===cart?'retirada-pendent':'plataforma',reason:'Contracte acotat aprovat',files:{}};
    if(id===cart)externs[id].canonical_sha256=sha(canonical);
    for(const [name,text] of Object.entries(files)){put(`extern/${id}/${name}`,text);externs[id].files[name]={sha256:sha(text),mode:0o644};}
  }
  const policy={schema:'sdp.skills-external-policy.v1',arbitration:'MarIA fixture',externs};
  put('.agents/skills_external_policy.json',JSON.stringify(policy));
  return {root,put,cart,rea,canonical,sources,policy,audit:()=>auditaParitatSkills(root,{extern:path.join(root,'extern')})};
}
test('política explícita classifica plataforma i retirada pendent sense certificar release',t=>{
  const f=policyFixture(t),report=f.audit();assert.equal(report.valid,true);assert.equal(report.externsClassificats.length,2);assert.match(report.limits[0],/No certifica paritat global total ni release/);
});
test('cartografia legacy SKILL o script amb hash desconegut són refusats',t=>{
  const f=policyFixture(t);for(const [name,text] of Object.entries(f.sources[f.cart])){f.put(`extern/${f.cart}/${name}`,text+'Mutacio');const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_DIVERGENT'&&e.file===f.cart));f.put(`extern/${f.cart}/${name}`,text);}
});
test('REA SKILL o referència canviada conserva EXTERN_DIVERGENT',t=>{
  const f=policyFixture(t);for(const [name,text] of Object.entries(f.sources[f.rea])){f.put(`extern/${f.rea}/${name}`,text+'Mutacio');const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_DIVERGENT'&&e.file===f.rea));f.put(`extern/${f.rea}/${name}`,text);}
});
test('fitxer addicional, directori buit desconegut i fitxer absent no passen',t=>{
  const f=policyFixture(t);f.put(`extern/${f.cart}/extra.md`,'Extra');assert.equal(f.audit().valid,false);fs.unlinkSync(path.join(f.root,`extern/${f.cart}/extra.md`));
  const dir=path.join(f.root,`extern/${f.cart}/buit`);fs.mkdirSync(dir);assert.equal(f.audit().valid,false);fs.rmdirSync(dir);
  fs.unlinkSync(path.join(f.root,`extern/${f.cart}/scripts/cartograf_som_de_poble.mjs`));assert.equal(f.audit().valid,false);
});
test('symlink i mode extern desconegut són refusats',t=>{
  const f=policyFixture(t),file=path.join(f.root,`extern/${f.rea}/references/context.md`);fs.chmodSync(file,0o600);assert.equal(f.audit().valid,false);fs.chmodSync(file,0o644);
  fs.unlinkSync(file);fs.symlinkSync('../SKILL.md',file);assert.equal(f.audit().valid,false);
});
test('successor canònic de cartografia divergent no s’amnistia',t=>{
  const f=policyFixture(t);f.put(`.agents/skills/${f.cart}/SKILL.md`,f.canonical+'Canvi.\n');const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_DIVERGENT'&&/successor/.test(e.message)));
});
test('una altra skill externa resta pendent de promoció',t=>{
  const f=policyFixture(t);f.put('extern/core-desconeguda/SKILL.md','---\nname: core-desconeguda\ndescription: Nova\n---\nCos.\n');const r=f.audit();assert.equal(r.valid,false);assert.deepEqual(r.pendentsPromocio,['core-desconeguda']);
});
test('política no admet IDs ni classes noves ni pins incomplets',t=>{
  const f=policyFixture(t);const original=JSON.stringify(f.policy);
  for(const mutate of [p=>{p.externs['core-desconeguda']=p.externs[f.rea];},p=>{p.externs[f.rea].classe='ignora';},p=>{delete p.externs[f.rea].files['SKILL.md'];}]){const policy=JSON.parse(original);mutate(policy);f.put('.agents/skills_external_policy.json',JSON.stringify(policy));assert.equal(f.audit().valid,false);}
});

// T22: origen global anterior pinat; no equivalència arbitrària ni paritat global total.
const ids=['core-certificacio-enllacos','core-coherencia-editorial-viva','core-craft-anything-pedra-seca','core-instint-colaboratiu-jarvis','core-placa-assaig','core-preparacio-reunio-node0','core-proactivitat-olivera','core-versions-i-notes-llancament'];
function fixture(t,id=ids[3]) {
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'s13-origen-proposal-')));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const put=(rel,value)=>{const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);fs.chmodSync(file,0o644);};
 const canonical=`---\nname: ${id}\ntype: skill\nstatus: actiu\ndescription: Canonic adaptat\ntriggers_on:\n  - prova concreta\ncontracte.llig:\n  - AGENTS.md\ncontracte.escriu:\n  - src\n---\nCos canònic adaptat.\n`;
 const global=`---\nname: ${id}\ndescription: Origen anterior\n---\nCos original anterior.\n`;
 const files={'SKILL.md':global,...(id===ids[3]?{'scripts/jarvis-fluidesa.mjs':'export const origen = true;\n'}:{})};
 put(`.agents/skills/${id}/SKILL.md`,canonical);
 put('.agents/skills_index.json',JSON.stringify({schema:'sdp.skills_index.v1',core:[],plugins:{[id]:{name:id,path:`.agents/skills/${id}/SKILL.md`,description:'Canonic adaptat',triggers_on:['prova concreta']}}}));
 fs.mkdirSync(path.join(root,'.claude'));fs.symlinkSync('../.agents/skills',path.join(root,'.claude/skills'),'dir');
 const item={classe:'origen-promocionat',reason:'Proposta explícita acotada',canonical_sha256:sha(canonical),files:{}};
 for(const [name,value] of Object.entries(files)){put(`extern/${id}/${name}`,value);item.files[name]={sha256:sha(value),mode:0o644};}
 if (id===ids[3]) put(`.agents/skills/${id}/scripts/jarvis-fluidesa.mjs`,files['scripts/jarvis-fluidesa.mjs']);
 const policy={schema:'sdp.skills-external-policy.v1',arbitration:'Arbitratge de prova únicament',externs:{[id]:item}};
 const save=()=>put('.agents/skills_external_policy.json',JSON.stringify(policy));save();
 return {id,root,put,canonical,global,policy,save,files,audit:()=>auditaParitatSkills(root,{extern:path.join(root,'extern')})};
}
function divergent(f){const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_DIVERGENT'&&e.file===f.id));}
test('origen-promocionat admet sols els huit IDs explícits i exposa sincronització pendent',t=>{
 for(const id of ids){const f=fixture(t,id),r=f.audit();assert.equal(r.valid,true);assert.equal(r.externsClassificats[0].classe,'origen-promocionat');assert.match(r.externsClassificats[0].estat,/pendent sincronització global/);assert.match(r.limits[0],/No certifica paritat global total ni release/);}
});
test('canvi canònic sense repinar torna EXTERN_DIVERGENT',t=>{const f=fixture(t);f.put(`.agents/skills/${f.id}/SKILL.md`,f.canonical+'Canvi.\n');divergent(f);});
test('canvi global SKILL sense repinar torna EXTERN_DIVERGENT',t=>{const f=fixture(t);f.put(`extern/${f.id}/SKILL.md`,f.global+'Canvi.\n');divergent(f);});
test('canvi global del suport Jarvis sense repinar torna EXTERN_DIVERGENT',t=>{const f=fixture(t);f.put(`extern/${f.id}/scripts/jarvis-fluidesa.mjs`,'export const origen = false;\n');divergent(f);});
test('canvi de mode del suport global Jarvis torna EXTERN_DIVERGENT',t=>{const f=fixture(t);fs.chmodSync(path.join(f.root,`extern/${f.id}/scripts/jarvis-fluidesa.mjs`),0o600);divergent(f);});
test('suport Jarvis absent no passa',t=>{const f=fixture(t);fs.unlinkSync(path.join(f.root,`extern/${f.id}/scripts/jarvis-fluidesa.mjs`));divergent(f);});
test('suport Jarvis symlink no passa',t=>{const f=fixture(t),p=path.join(f.root,`extern/${f.id}/scripts/jarvis-fluidesa.mjs`);fs.unlinkSync(p);fs.symlinkSync('../SKILL.md',p);divergent(f);});
test('suport addicional no pinat no passa',t=>{const f=fixture(t);f.put(`extern/${f.id}/scripts/extra.mjs`,'export const extra=true;\n');divergent(f);});
test('arbre global promogut absent no passa',t=>{const f=fixture(t);fs.rmSync(path.join(f.root,'extern',f.id),{recursive:true,force:true});divergent(f);});
test('classe origen-promocionat no està oberta al prefix core-*',t=>{const f=fixture(t),id='core-desconeguda';f.policy.externs[id]=f.policy.externs[f.id];f.save();const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_INVALID'));});
test('pin canònic absent continua refusat',t=>{const f=fixture(t);delete f.policy.externs[f.id].canonical_sha256;f.save();const r=f.audit();assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='EXTERN_INVALID'));});
test('una divergència coneguda sense política explícita continua roja',t=>{const f=fixture(t);f.policy.externs={};f.save();divergent(f);});

test('canvi del suport LOCAL Jarvis continua refusat dins de la política',t=>{const f=fixture(t);f.put(`.agents/skills/${f.id}/scripts/jarvis-fluidesa.mjs`,'export const origen = false;\n');divergent(f);});
