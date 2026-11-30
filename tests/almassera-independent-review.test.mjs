import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, sha256, codePaths } from '../tooling/wiki/almassera-llibre-mestre.mjs';
const code=Buffer.from('export const enabled = true;\n');
const stdout='ℹ tests 1\nℹ pass 1\nℹ fail 0';
const rule=()=>({id:'one-scope',scope:'production',markers:['P0-1'],resolved:true,version:'1.2.28',finding:'Només P0-1 acreditat',action:'Tancar P0-1',probes:[{file:'src/a.js',needle:'enabled = true',sha256:sha256(code)}],testReceipt:{command:'node --test one.test.mjs',exitCode:0,stdout,stdoutSha256:sha256(stdout),inputs:[{file:'src/a.js',sha256:sha256(code)}]}});
test('independent: no es drena un bloc amb un segon deute desconegut encara que diga FET',()=>{
 const text='| P0-1 P1-2 | [FET] | src/a.js |\n',r=rule();r.blockSha256s=[sha256(text)];
 const result=analyze(text,{reader:()=>code,evidence:{schema:'sdp.almassera-evidence.v1',rules:[r]},drainage:true});
 assert.equal(result.debts[0].status,'PARCIAL_ABAST_RESOLT_RESTA_DESCONEGUT');
 assert.equal(result.drainage.candidates.length,0);
});
test('independent: una referència lateral no substituïx el títol i estat primaris d’una altra IDEA',()=>{
 const text='### IDEA-2 · Expansió futura ActivityPub\nPENDENT\n\n- **IDEA-1 · Correcció xat (vegeu IDEA-2)**\n';
 const i=analyze(text).ideas.find(x=>x.id==='IDEA-2');
 assert.equal(i.definition.line,1);assert.equal(i.phase,'FASE_2_FUTUR');assert.equal(i.pending,true);
});
test('independent: definició conjunta explícita de dues IDEAs es conserva',()=>{
 const result=analyze('### IDEA-1 i IDEA-2 · Correcció conjunta del xat\nPENDENT\n');
 assert.deepEqual(result.ideas.map(x=>x.definition.line),[1,1]);
});
test('independent: un ID dins d’un comentari HTML inline no es torna una idea operativa',()=>{
 const result=analyze('Text visible <!-- IDEA-9 [DEUTE] P0-9 -->\n');
 assert.equal(result.ideas.length,0);assert.equal(result.debts.filter(d=>d.prioritizable).length,0);
});
test('independent: les rutes JSX i JSON no es mutilen al prefix JS',()=>{
 assert.deepEqual(codePaths('src/a.jsx src/a.json src/a.js src/a.mjs public/data/herbari.json'),['public/data/herbari.json','src/a.js','src/a.json','src/a.jsx','src/a.mjs']);
});
