import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, sha256 } from '../tooling/wiki/almassera-llibre-mestre.mjs';
import { CANDIDATE, PRODUCTION, selectUnknownPhase1, certifySelection, validateTestReceipt } from '../tooling/wiki/almassera-certifica.mjs';
const make=(text,count=1)=>({book:Buffer.from(text),selection:selectUnknownPhase1(analyze(text),Buffer.from(text),{count})});
const row=(id=1,title='Correcció del router',details='Comportament local pendent.')=>`### IDEA-${id} · Correcció tècnica\n| P0-${id} / IDEA-${id} | ${title} | [PENDENT] | ${details} | src/a.js |\n`;
const code=Buffer.from('export const value = 1;\n');
const testCode=Buffer.from('test("behavior", () => assert.equal(value,1));\n');
const logs={stdout:Buffer.from('✔ behavior (1ms)\nℹ tests 1\nℹ pass 1\nℹ fail 0\n'),stderr:Buffer.from('')};
const readers={artifact:file=>{if(!Object.hasOwn(logs,file))throw new Error('absent');return logs[file];},source:(_base,file)=>file==='src/a.js'?code:file==='tests/a.test.mjs'?testCode:null};
const receipt=(id='r',base=CANDIDATE)=>({id,kind:'NODE',role:'REGRESSION',base,command:['node','--test','tests/a.test.mjs'],cwd:'/immutable',exitCode:0,stats:{executed:1,passed:1,failed:0,skipped:0},stdout:{path:'stdout',sha256:sha256(logs.stdout)},stderr:{path:'stderr',sha256:sha256(logs.stderr)},sourcePins:[{file:'src/a.js',sha256:sha256(code)},{file:'tests/a.test.mjs',sha256:sha256(testCode)}],scope:'Behavior tested',limit:'Fixture only'});
const claim=(entry,testRef='r')=>{const keys=[...new Set([entry.key,...entry.resolvedRequirements.map(r=>r.key)])].sort();return {key:entry.key,rank:entry.rank,scopeKeys:keys,candidateStatus:'RESOLT_COMPLET_CANDIDAT',fullRequirementCovered:true,clauses:keys.map((scopeKey,i)=>({id:`c${i}`,scopeKey,requirement:'Exact behavior',status:'PASS',proof:'BEHAVIORAL_TEST',testRefs:[testRef],testCases:['behavior'],limit:''})),testRefs:[testRef],residual:[],action:'Proposta no destructiva',production:{base:PRODUCTION,status:'NO_ACREDITADA',testRefs:[],limit:'Not executed in production base'}};};
const bundle=(selection,assessment,receipts=[receipt()],actor='N1')=>({schema:'sdp.n1-assessments.v1',actor,selectionSha256:selection.selectionSha256,sourceSha256:selection.source.sha256,candidateBase:CANDIDATE,testReceipts:receipts.map(r=>({...r,coveredScopeKeys:r.coveredScopeKeys??assessment.scopeKeys})),assessments:[assessment]});
const certify=(f,assessment=claim(f.selection.selected[0]),receipts=[receipt()],options={})=>certifySelection(f.selection,f.book,[bundle(f.selection,assessment,receipts)],{...readers,...options});

test('selecció determinista:80ocurrències amb traça i40/40 sense consultar resultats',()=>{
 const text=Array.from({length:84},(_,i)=>row(i+1)).join('');const a=make(text,80);const b=make(text,80);
 assert.deepEqual(a.selection,b.selection);assert.equal(a.selection.selected.length,80);assert.equal(a.selection.selected.filter(e=>e.owner==='N1').length,40);
 assert.equal(new Set(a.selection.selected.map(e=>e.key)).size,80);
});
test('font o bloc alterats fallen abans de seleccionar',()=>{
 const text=row();const study=analyze(text);assert.throws(()=>selectUnknownPhase1(study,Buffer.from(text+'x'),{count:1}));
 study.debts.find(d=>d.prioritizable).trace.sha256='0'.repeat(64);assert.throws(()=>selectUnknownPhase1(study,Buffer.from(text),{count:1}));
});
test('headings, cròniques i fasesmixtes no entren com a80deutes',()=>{
 const text=row(1)+'### IDEA-390 · Correcció reservada\n| P0-2 / IDEA-1 / IDEA-390 | Correcció | [PENDENT] | text | src/a.js |\nP0-3 IDEA-1 crònica\n';
 const result=make(text).selection;assert.equal(result.eligibleCount,1);assert.ok(result.excluded.some(e=>e.reason==='MIXED_OR_NON_PHASE1'));
});
test('P-ID reutilitzat conserva ocurrències i no hereta una IDEA distinta',()=>{
 const text=row(1)+row(2).replace('P0-2','P0-1');const result=make(text,2).selection;
 assert.notEqual(result.selected[0].key,result.selected[1].key);assert.notDeepEqual(result.selected[0].ideaRelations,result.selected[1].ideaRelations);
});
test('P1-71detallada amb IDEA al títol no es confon amb matriu ni historialhook',()=>{
 const text='### IDEA-55 · Correcció multimèdia\n| P1-71 | Transformació Multimèdia (IDEA-55) | [PENDENT] | Relleu del hook de portes. | src/view.jsx |\n';
 const entry=make(text).selection.selected[0];assert.equal(entry.entryKind,'DETAILED_REQUIREMENT_ROW');assert.equal(entry.domain,'ALTRES');assert.equal(entry.title,'Transformació Multimèdia (IDEA-55)');
});
test('la matriu Lxxx es resol pel mateixIDEA+P-ID i conserva bloc complet',()=>{
 const text=row(1)+'| Q1 | P0-1 / IDEA-1 | L999999 | Correcció del router | [PENDENT] |\n';
 const result=make(text,2).selection;const matrix=result.selected.find(e=>e.entryKind==='MATRIX_WITH_RESOLVED_FULL_SCOPE');
 assert.ok(matrix);assert.equal(matrix.resolvedRequirements[0].trace.line,2);assert.ok(matrix.resolvedRequirements[0].requirement.includes('Comportament local pendent'));
});
test('matriu sense definició detallada no acredita abast abreujat',()=>{
 const text=row(1)+'| Q1 | P0-9 / IDEA-1 | L12 | Correcció | [PENDENT] |\n';const result=make(text).selection;
 assert.equal(result.eligibleCount,1);assert.ok(result.excluded.some(e=>e.reason==='MATRIX_FULL_DEFINITION_NOT_RESOLVED'));
});
test('resolució completa candidata exigix comportament, totsels scopes i capresidu',()=>{
 const f=make(row());const result=certify(f);assert.equal(result.valid,true);assert.equal(result.assessments[0].candidate.effective,'RESOLT_COMPLET_CANDIDAT');
 assert.equal(result.drainage.production.ranges.length,0);assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,1);
});
test('font present o revisió estàtica no són prova funcional',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);c.clauses[0].proof='SOURCE_REVIEW';const result=certify(f,c);
 assert.equal(result.assessments[0].candidate.complete,false);assert.equal(result.valid,false);assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,0);
});
test('un membre no verificat o residu manté el bloc sense drenatge',()=>{
 for(const type of ['clause','residual']){const f=make(row());const c=claim(f.selection.selected[0]);if(type==='clause')c.clauses.push({...c.clauses[0],id:'unverified',status:'UNVERIFIED',proof:'EXTERNAL_REQUIRED'});else c.residual=['remote'];const result=certify(f,c);assert.equal(result.assessments[0].candidate.complete,false);assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,0);}
});
test('certificar una còpia matriu exigix també la definició completa, no sols títol',()=>{
 const f=make(row(1)+'| Q1 | P0-1 / IDEA-1 | L12 | Correcció del router | [PENDENT] |\n',2);const matrix=f.selection.selected.find(e=>e.entryKind==='MATRIX_WITH_RESOLVED_FULL_SCOPE');
 const c=claim(matrix);c.scopeKeys=[matrix.key];c.clauses=c.clauses.filter(x=>x.scopeKey===matrix.key);
 const b=bundle(f.selection,c,[receipt()],matrix.owner);const result=certifySelection(f.selection,f.book,[b],{...readers,requireAll:false});
 assert.equal(result.assessments.find(a=>a.key===matrix.key).candidate.complete,false);
});
test('candidat no es converteix en producció encara que el rebut siga verd',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);c.production={...c,status:'RESOLT_COMPLET_PRODUCCIO',candidateStatus:undefined};const result=certify(f,c);
 assert.equal(result.assessments[0].production.complete,false);assert.equal(result.drainage.production.ranges.length,0);
});
test('producció completa necessita proves de9f i cobertura separada',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);c.production={...claim(f.selection.selected[0],'p'),candidateStatus:undefined,status:'RESOLT_COMPLET_PRODUCCIO'};
 const result=certify(f,c,[receipt(),receipt('p',PRODUCTION)]);assert.equal(result.assessments[0].production.complete,true);assert.equal(result.drainage.production.ranges.length,1);assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,0);
});
test('test absent amb SHA delbuit i stdout manipulat no són rebuts vàlids',()=>{
 const r=receipt();r.sourcePins[0]={file:'src/absent.js',sha256:sha256('')};assert.equal(validateTestReceipt(r,readers).valid,false);
 const changed=receipt();changed.stdout.sha256='0'.repeat(64);assert.equal(validateTestReceipt(changed,readers).valid,false);
});
test('zero proves o comptadors deslligats del stdout són refusats',()=>{
 const r=receipt();r.stats.passed=999;assert.equal(validateTestReceipt(r,readers).valid,false);
 const zero={stdout:Buffer.from('ℹ tests 0\nℹ pass 0\nℹ fail 0\n'),stderr:Buffer.from('')};const zr=receipt();zr.stdout.sha256=sha256(zero.stdout);zr.stats={executed:0,passed:0,failed:0,skipped:0};assert.equal(validateTestReceipt(zr,{...readers,artifact:p=>zero[p]}).valid,false);
});
test('mutant negatiu no prova deute viu ni resolució del candidat',()=>{
 const f=make(row());const r=receipt();r.role='MUTANT_NEGATIVE';const c=claim(f.selection.selected[0]);c.candidateStatus='VIU_PROVAT_CANDIDAT';c.clauses[0].status='FAIL';const result=certify(f,c,[r]);assert.equal(result.assessments[0].candidate.gap,false);assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,0);
});
test('reproductor roig sobre candidata pot acreditar una violació sense resoldre la resta',()=>{
 const f=make(row());const red={stdout:Buffer.from('✖ behavior (1ms)\nℹ tests 1\nℹ pass 0\nℹ fail 1\n'),stderr:Buffer.from('')};const r=receipt();r.role='GAP_REPRODUCER';r.exitCode=1;r.stats={executed:1,passed:0,failed:1,skipped:0};r.stdout.sha256=sha256(red.stdout);
 const c=claim(f.selection.selected[0]);c.candidateStatus='VIU_PROVAT_CANDIDAT';c.fullRequirementCovered=false;c.clauses[0].status='FAIL';c.residual=['More scopes'];const result=certify(f,c,[r],{artifact:p=>red[p]});assert.equal(result.assessments[0].candidate.effective,'VIU_PROVAT_CANDIDAT');assert.equal(result.drainage.candidateOnlyHypothesis.ranges.length,0);
});
test('assignació separada permet conservar executor perkey sense canviar prioritat',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);const assignment={schema:'sdp.n1-execution-assignment.v1',selectionSha256:f.selection.selectionSha256,assignments:[{key:c.key,rank:c.rank,actor:'ROOT'}]};
 const result=certifySelection(f.selection,f.book,[bundle(f.selection,c,[receipt()],'ROOT')],{...readers,assignment});assert.equal(result.assessments[0].actor,'ROOT');assert.equal(result.assessments[0].selectionProposedOwner,'N1');
});
test('rebuts repetits, actoralié, assignació incompleta i certificats que falten fallen tancats',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);assert.throws(()=>certifySelection(f.selection,f.book,[bundle(f.selection,c,[receipt(),receipt()])],readers));
 assert.throws(()=>certifySelection(f.selection,f.book,[bundle(f.selection,c,[receipt()],'ROOT')],readers));
 assert.throws(()=>certifySelection(f.selection,f.book,[],readers));
});

test('NEW_TEST no pot fer-se passar per implementació immutable',()=>{
 const r=receipt();r.coveredScopeKeys=['scope'];r.sourcePins=[{file:'tests/mutant.test.mjs',sha256:sha256(code),role:'IMPLEMENTATION',origin:'NEW_TEST',artifactPath:'code'},{file:'tests/a.test.mjs',sha256:sha256(testCode)}];
 assert.equal(validateTestReceipt(r,{...readers,artifact:p=>p==='code'?code:readers.artifact(p)}).valid,false);
});
test('un rebut verd d’un scope alié no tanca una altra ocurrència',()=>{
 const f=make(row());const r=receipt();r.coveredScopeKeys=['FOREIGN_SCOPE'];const result=certify(f,claim(f.selection.selected[0]),[r]);assert.equal(result.assessments[0].candidate.complete,false);
});
test('Vitest amb total0/pending-1/pass1 no inventa cap prova executada',()=>{
 const raw=Buffer.from(JSON.stringify({numTotalTests:0,numPendingTests:-1,numPassedTests:1,numFailedTests:0,testResults:[]}));const r=receipt();r.kind='VITEST';r.coveredScopeKeys=['scope'];r.result={path:'result',sha256:sha256(raw)};
 assert.equal(validateTestReceipt(r,{...readers,artifact:p=>p==='result'?raw:readers.artifact(p)}).valid,false);
});
test('una clàusula completa ha de citar un cas executat real, no un títol inventat',()=>{
 const f=make(row());const c=claim(f.selection.selected[0]);c.clauses[0].testCases=['not executed'];assert.equal(certify(f,c).assessments[0].candidate.complete,false);
});

test('un cas TAP SKIP/TODO no és passed encara que un altre cas sí que passe',()=>{
 for(const directive of ['SKIP','TODO']){const f=make(row());const stdout=Buffer.from(`ok 1 - omitted # ${directive}\nok 2 - real\n# tests 2\n# pass 1\n# fail 0\n# skipped ${directive==='SKIP'?1:0}\n# todo ${directive==='TODO'?1:0}\n`);const r=receipt();r.stats={executed:1,passed:1,failed:0,skipped:1};r.stdout.sha256=sha256(stdout);const c=claim(f.selection.selected[0]);c.clauses[0].testCases=[`omitted # ${directive}`];const result=certify(f,c,[r],{artifact:p=>p==='stdout'?stdout:logs[p]});assert.equal(result.assessments[0].candidate.complete,false);}
});
test('repetir un test amb rol IMPLEMENTATION no inventa una implementació',()=>{
 const r=receipt();r.coveredScopeKeys=['scope'];r.sourcePins=[{file:'tests/a.test.mjs',sha256:sha256(testCode),role:'TEST'},{file:'tests/a.test.mjs',sha256:sha256(testCode),role:'IMPLEMENTATION'}];assert.equal(validateTestReceipt(r,readers).valid,false);
});
