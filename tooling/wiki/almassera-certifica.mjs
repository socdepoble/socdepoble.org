#!/usr/bin/env node
/** N1 selection and certification of immutable debt occurrences. stdout only. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { scanDocument, sha256, codePaths, projectDrainage } from './almassera-llibre-mestre.mjs';
export const CANDIDATE = 'db3d3da7fdeaacde85430b4353f1cf19f65ea5ba';
export const PRODUCTION = '9f477ce145f1c869babe2d20ff1503524175d459';
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const unique = a => [...new Set(a)].sort(cmp);
const DOMAIN_RULES = Object.freeze([
  { name:'PORTES', pattern:/tooling\/gates\/|\bporta[- :]|\bportes\b|\bhook\b|\bSCC\b/i },
  { name:'SEGURETAT', pattern:/\bRLS\b|seguretat|privaci|\bCSP\b|\bXSS\b|secrets|OAuth|\bJSONB\b|coacci/i },
  { name:'BACKEND_PORT_ADAPTADORS', pattern:/backendPort|adaptador|src\/data\/|Supabase|Realtime|\bbackend\b/i },
  { name:'ROUTER', pattern:/\brouter\b|RouterContext|enrere|navegaci|redirect|redirecci/i },
  { name:'PWA', pattern:/\bPWA\b|service.?worker|manifest\.webmanifest|instal·lar/i },
  { name:'SEO', pattern:/\bSEO\b|OpenGraph|canonical|sitemap|prerender|schema\.org/i }
]);
export const SELECTION_POLICY = Object.freeze({ version:'sdp.n1-selection.v1',
  relation:'IDEA explícita en text semàntic del bloc; si no hi ha cap IDEA explícita, definició amb inici exactament igual al de la secció propietària.',
  mixed:'Totes les IDEA relacionades han de ser FASE_1_ARA; reservada390 exclosa encara que la fase d’entrada siga incorrecta.',
  order:'Domini del títol/requeriment primari i rutes explícites (no historial incidental): PORTES→SEGURETAT→BACKEND_PORT_ADAPTADORS→ROUTER→PWA→SEO→ALTRES; després severitatP0/P1/P2, relacióexplícita/secció i línia ascendent. Sense mirar resultats de tests.',
  scope:'Només files operatives de taula ambprioritizable=true; matrius Lxxx només si es resolen a filesdetallades del mateixIDEA+P-ID. Cada certificat ha de cobrir tot el bloc i totes les definicions resoltes.',
  ownership:'Rangs senars N1, parells ROOT:40/40 amb prioritats intercalades.',
  limitation:'Relació de fase és triatge contextual, no equivalència de requeriments ni prova funcional.' });

export function selectUnknownPhase1(study, book, { count=80 }={}) {
  if (!Number.isSafeInteger(count) || count < 1 || count > 80) throw new Error('Recompte invàlid (1..80)');
  const doc=scanDocument(book);
  if(study?.schema!=='sdp.almassera.v1'||!Array.isArray(study.debts)||!Array.isArray(study.ideas)||study.source?.sha256!==doc.source.sha256||study.source.bytes!==doc.source.bytes) throw new Error('Estudi i llibre no corresponen als mateixos bytes');
  const debtByStart=new Map(study.debts.map(d=>[d.trace.start,d]));
  const primaryCellFor=b=>b.semanticText.startsWith('|')?b.semanticText.split('|')[1]?.replace(/[*`]/g,'').trim()??'':'';
  const detailedBlocks=doc.blocks.filter(b=>!b.excluded&&b.semanticText.startsWith('|')&&/\b(?:P[012]-[A-Za-z0-9-]+|IDEA-\d+)\b/.test(primaryCellFor(b))&&b.semanticText.split('|').length>=6);
  const blocks=new Map(doc.blocks.map(b=>[b.start,b]));const ideas=new Map(study.ideas.map(i=>[i.id,i]));
  const excluded=[];const eligible=[];
  for(const debt of study.debts) {
    if(debt.status!=='DESCONEGUT_NO_TANCAR'||debt.excluded) continue;
    if(debt.prioritizable!==true){excluded.push({key:debt.key,line:debt.trace.line,reason:'NON_PRIORITIZABLE_HEADING_OR_CONTEXT'});continue;}
    const block=blocks.get(debt.trace.start);
    if(!block||block.end!==debt.trace.end||block.startLine!==debt.trace.line||block.sha256!==debt.trace.sha256) throw new Error('Traça de deute divergent');
    if(!block.semanticText.startsWith('|')){excluded.push({key:debt.key,line:debt.trace.line,reason:'CHRONICLE_OR_NON_TABLE_SCOPE_NOT_SELECTED'});continue;}
    const ids=unique([...block.semanticText.matchAll(/\bIDEA-\d+\b/g)].map(m=>m[0]));
    const sectionIdeas=study.ideas.filter(i=>debt.section&&i.definition.start===debt.section.start);
    const related=ids.length?ids.map(id=>ideas.get(id)).filter(Boolean):sectionIdeas;
    const relation=ids.length?'EXPLICIT_ID_IN_BLOCK':'EXACT_DEFINITION_SECTION';
    if((ids.length&&related.length!==ids.length)||!related.length||related.some(i=>i.phase!=='FASE_1_ARA'||i.id==='IDEA-390')) { excluded.push({key:debt.key,line:debt.trace.line,reason:!related.length?'NO_PHASE_RELATION':'MIXED_OR_NON_PHASE1',explicitIdeaIds:ids,relatedIdeaIds:related.map(i=>i.id)});continue; }
    const cells=block.semanticText.startsWith('|')?block.semanticText.split('|').slice(1).map(c=>c.replace(/[*`]/g,'').trim()):[];
    const detailed=/\b(?:P[012]-[A-Za-z0-9-]+|IDEA-\d+)\b/.test(cells[0]??'');
    const primaryCell=detailed?(/\bIDEA-\d+\b/.test(cells[0])?0:-1):cells.findIndex(c=>c.length<180&&/\bIDEA-\d+\b/.test(c));
    const primaryIds=primaryCell>=0&&primaryCell<=1?unique([...cells[primaryCell].matchAll(/\bIDEA-\d+\b/g)].map(m=>m[0])):[];
    const title=detailed?(cells[1]??block.semanticText):primaryCell>=0&&primaryCell<=1?(cells.slice(primaryCell+1).find(c=>c&&!/^[0-9.,/% -]+$/.test(c)&&!c.startsWith('[')&&!/^L[0-9]+$/.test(c))??block.semanticText):block.semanticText;
    const matrix=!detailed&&(primaryCell>0 || /^L[0-9]+$/.test(cells[primaryCell+1]??''));
    const ownIds=unique([...block.semanticText.matchAll(/\bP[012]-[A-Za-z0-9-]+\b/g)].map(m=>m[0]));
    const definitions=matrix?detailedBlocks.filter(b=>primaryIds.some(id=>(b.semanticText.match(/\bIDEA-\d+\b/g)??[]).includes(id))&&ownIds.some(id=>(b.semanticText.match(/\bP[012]-[A-Za-z0-9-]+\b/g)??[]).includes(id))):[block];
    if(!definitions.length){excluded.push({key:debt.key,line:debt.trace.line,reason:'MATRIX_FULL_DEFINITION_NOT_RESOLVED',primaryIds,ownIds});continue;}
    const scopes=definitions.map(b=>({key:debtByStart.get(b.start)?.key??`${doc.source.sha256}:line:${b.startLine}:${b.sha256}`,trace:{sourceSha256:doc.source.sha256,line:b.startLine,start:b.start,end:b.end,blockSha256:b.sha256},requirement:b.text}));
    const domainAnchor=`${title} ${unique(codePaths([block.semanticText,...definitions.map(b=>b.semanticText)].join(' '))).join(' ')}`;
    const domains=DOMAIN_RULES.filter(r=>r.pattern.test(domainAnchor)).map(r=>r.name);
    const domain=domains[0]??'ALTRES';const domainRank=domains.length?DOMAIN_RULES.findIndex(r=>r.name===domain):DOMAIN_RULES.length;
    const identity={sourceSha256:doc.source.sha256,line:block.startLine,start:block.start,end:block.end,blockSha256:block.sha256,scopeSha256:debt.section?.sha256??null};
    eligible.push({key:`${doc.source.sha256}:line:${block.startLine}:${block.sha256}`,identity,
      previousStatus:debt.status,severity:debt.severity,ids:debt.ids,section:debt.section,requirement:block.text,
      entryKind:matrix?'MATRIX_WITH_RESOLVED_FULL_SCOPE':'DETAILED_REQUIREMENT_ROW',resolvedRequirements:scopes,primaryIdeaIds:primaryIds,title,domainAnchor,ideaRelations:related.map(i=>({id:i.id,phase:i.phase,relation,role:relation==='EXACT_DEFINITION_SECTION'?'SECTION_DEFINITION':primaryIds.includes(i.id)?'PRIMARY_ID':'EXPLICIT_REFERENCE',definition:i.definition,confidence:i.confidence,limitation:SELECTION_POLICY.limitation})),
      domain,domains,domainRank,relationRank:ids.length?0:1,targetFiles:unique([...codePaths(block.semanticText),...(debt.targetFiles??[])])});
  }
  eligible.sort((a,b)=>a.domainRank-b.domainRank||cmp(a.severity,b.severity)||a.relationRank-b.relationRank||a.identity.line-b.identity.line||cmp(a.key,b.key));
  if(eligible.length<count) throw new Error(`Només${eligible.length}files deFase1 elegibles per${count}demanades`);
  const selected=eligible.slice(0,count).map((d,i)=>({...d,rank:i+1,owner:i%2===0?'N1':'ROOT'}));
  return {schema:'sdp.n1-selection.v1',policy:SELECTION_POLICY,candidateBase:CANDIDATE,productionBase:PRODUCTION,source:doc.source,
    studyCanonicalSha256:sha256(JSON.stringify(study)),eligibleCount:eligible.length,selectedCount:selected.length,excluded,
    selectionSha256:sha256(JSON.stringify({policy:SELECTION_POLICY,selected})),selected};
}
const digest = value => typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const proofKinds = new Set(['BEHAVIORAL_TEST','INTEGRATION']);
function canonicalStats(receipt, artifact) {
 if(receipt.kind==='VITEST') {
  if(!receipt.result||sha256(artifact(receipt.result.path))!==receipt.result.sha256)throw new Error('Resultat Vitest absent/divergent');
  const data=JSON.parse(artifact(receipt.result.path).toString('utf8'));
  for(const key of ['numTotalTests','numPassedTests','numFailedTests','numPendingTests','numTodoTests'])if(data[key]!==undefined&&(!Number.isSafeInteger(data[key])||data[key]<0))throw new Error('Comptador Vitest negatiu/noenter');
  const skipped=(data.numPendingTests??0)+(data.numTodoTests??0);
  if(data.numTotalTests!==data.numPassedTests+data.numFailedTests+skipped)throw new Error('Totals Vitest incoherents');
  const executedCases=(data.testResults??[]).flatMap(t=>t.assertionResults??[]).map(t=>({name:t.fullName,status:t.status}));
  if(executedCases.length!==data.numTotalTests||executedCases.filter(c=>c.status==='passed').length!==data.numPassedTests||executedCases.filter(c=>c.status==='failed').length!==data.numFailedTests)throw new Error('Resum Vitest deslligat dels casos');
  return {stats:{executed:data.numTotalTests-skipped,passed:data.numPassedTests,failed:data.numFailedTests,skipped},executedCases};
 }
 const text=artifact(receipt.stdout.path).toString('utf8');const values={};const executedCases=[];
 for(const line of text.split('\n')) {
  const trimmed=line.trim();const m=/^(?:# |ℹ )?(tests|pass|fail|cancelled|skipped|todo) (\d+)$/.exec(trimmed);
  if(m){if(Object.hasOwn(values,m[1]))throw new Error('Resum Node duplicat');values[m[1]]=Number(m[2]);}
  if(trimmed.startsWith('✔ ')||trimmed.startsWith('✖ ')){let name=trimmed.slice(2);const timing=name.lastIndexOf(' (');if(timing>=0&&name.endsWith('ms)'))name=name.slice(0,timing);executedCases.push({name,status:trimmed.startsWith('✔ ')?'passed':'failed'});}
  const tap=/^(ok|not ok) [0-9]+ - (.+)$/.exec(trimmed);if(tap)executedCases.push({name:tap[2],status:/#\s*(?:SKIP|TODO)(?:\s|$)/i.test(tap[2])?'skipped':tap[1]==='ok'?'passed':'failed'});
 }
 if(Object.values(values).some(n=>!Number.isSafeInteger(n)||n<0)||(values.cancelled??0)!==0||values.tests!==values.pass+values.fail+(values.skipped??0)+(values.todo??0))throw new Error('Resum Node incomplet');
 return {stats:{executed:values.pass+values.fail,passed:values.pass,failed:values.fail,skipped:(values.skipped??0)+(values.todo??0)},executedCases};
}
export function validateTestReceipt(receipt,{artifact,source}) {
 try {
  if(!receipt.id||!['NODE','VITEST','INTEGRATION'].includes(receipt.kind)||!['REGRESSION','GAP_REPRODUCER','MUTANT_NEGATIVE'].includes(receipt.role)||![CANDIDATE,PRODUCTION].includes(receipt.base)||!Array.isArray(receipt.command)||!receipt.command.length||!Number.isInteger(receipt.exitCode))throw new Error('Contracte de rebut incomplet');
  for(const log of [receipt.stdout,receipt.stderr])if(!log||!digest(log.sha256)||sha256(artifact(log.path))!==log.sha256)throw new Error('Log absent/divergent');
  if(!Array.isArray(receipt.coveredScopeKeys)||!receipt.coveredScopeKeys.length||receipt.coveredScopeKeys.some(k=>typeof k!=='string'||!k))throw new Error('Sense cobertura explícita peroccurrència');
  if(receipt.scopeKeys&&JSON.stringify(unique(receipt.scopeKeys))!==JSON.stringify(unique(receipt.coveredScopeKeys)))throw new Error('Cobertura contradictòria');
  if(!Array.isArray(receipt.sourcePins)||!receipt.sourcePins.length)throw new Error('Sense inputs fixats');
  const roles=new Set();const seenPins=new Set();
  for(const pin of receipt.sourcePins) {
   if(!digest(pin.sha256)||typeof pin.file!=='string')throw new Error('Pin invàlid');
   const pinKey=`${pin.origin??'BASE'}:${pin.file}`;if(seenPins.has(pinKey))throw new Error('Pin de font duplicat');seenPins.add(pinKey);
   const isTest=/(?:^|\/)tests?\/|\.test\./.test(pin.file);
   const inferredRole=pin.role??(/(?:^|\/)tests\/|\.test\./.test(pin.file)?'TEST':'IMPLEMENTATION');
   if((inferredRole==='IMPLEMENTATION'&&isTest)||(inferredRole==='TEST'&&!isTest)||!['IMPLEMENTATION','TEST'].includes(inferredRole))throw new Error('Rol de pin incompatible amb fitxer');
   if(pin.origin==='NEW_TEST'&&(inferredRole!=='TEST'||!/(?:^|\/)tests\/|\.test\./.test(pin.file)))throw new Error('NEW_TEST no pot ser implementació');
   const bytes=pin.origin==='NEW_TEST'?artifact(pin.artifactPath):source(receipt.base,pin.file);
   if(bytes===null||bytes===undefined||sha256(bytes)!==pin.sha256)throw new Error(`Input absent/divergent:${pin.file}`);
   roles.add(inferredRole);
  }
  if(!roles.has('TEST')||!roles.has('IMPLEMENTATION'))throw new Error('Cal pin de test i implementació');
  const canonical=canonicalStats(receipt,artifact);const stats=canonical.stats;
  if(!Number.isSafeInteger(stats.executed)||stats.executed<1||stats.executed!==stats.passed+stats.failed||Object.keys(stats).some(k=>stats[k]!==receipt.stats?.[k]))throw new Error('Comptadors no acreditats pel resultat real');
  return {...receipt,executedCases:canonical.executedCases,valid:true,usablePass:receipt.role==='REGRESSION'&&receipt.exitCode===0&&stats.failed===0&&stats.passed>0,
   usableGap:receipt.role==='GAP_REPRODUCER'&&receipt.exitCode!==0&&stats.failed>0,authenticatedExecution:false,
   receiptLimit:'Integritat de bytes, base i comptadors; no autentica execució ni semàntica de la cobertura.'};
 }catch(error){return {...receipt,valid:false,usablePass:false,usableGap:false,error:error.message};}
}
function evaluateAssessment(claim,expectedScopes,receipts,base) {
 const clauses=claim?.clauses??[];const keys=unique(claim?.scopeKeys??[]);const exactScopes=JSON.stringify(keys)===JSON.stringify(expectedScopes);
 const lookup=ids=>(ids??[]).map(id=>receipts.get(id)).filter(Boolean);
 const matchingPass=c=>lookup(c.testRefs).filter(r=>r.valid&&r.base===base&&r.usablePass&&r.coveredScopeKeys.includes(c.scopeKey));
 const passClause=c=>c.status==='PASS'&&proofKinds.has(c.proof)&&matchingPass(c).length>0;
 const fullPassClause=c=>passClause(c)&&Array.isArray(c.testCases)&&c.testCases.length>0&&matchingPass(c).some(r=>c.testCases.every(name=>r.executedCases.some(t=>t.name===name&&t.status==='passed')));
 const gapClause=c=>c.status==='FAIL'&&proofKinds.has(c.proof)&&lookup(c.testRefs).some(r=>r.valid&&r.base===base&&r.usableGap&&r.coveredScopeKeys.includes(c.scopeKey)&&Array.isArray(c.testCases)&&c.testCases.length>0&&c.testCases.every(name=>r.executedCases.some(t=>t.name===name&&t.status==='failed')));
 const allScopesCovered=expectedScopes.every(key=>clauses.some(c=>c.scopeKey===key));
 const noForeignClauses=clauses.every(c=>expectedScopes.includes(c.scopeKey));
 const residual=claim?.residual??[];
 const complete=claim?.fullRequirementCovered===true&&exactScopes&&allScopesCovered&&noForeignClauses&&clauses.length>0&&clauses.every(fullPassClause)&&Array.isArray(residual)&&residual.length===0;
 const gap=clauses.some(gapClause);
 const somePass=clauses.some(passClause);
 const requested=claim?.candidateStatus??claim?.status??'DESCONEGUT';
 let effective=complete?(base===PRODUCTION?'RESOLT_COMPLET_PRODUCCIO':'RESOLT_COMPLET_CANDIDAT'):gap?'VIU_PROVAT_CANDIDAT':somePass?'PARCIAL_LIMITAT':'DESCONEGUT';
 if(base===PRODUCTION&&!complete)effective='NO_ACREDITADA';
 return {requested,effective,complete,gap:base===CANDIDATE&&gap,exactScopes,allScopesCovered,noForeignClauses,clauses,residual,
  invalidClosureClaim:/^RESOLT_COMPLET/.test(requested)&&!complete,
  invalidGapClaim:requested==='VIU_PROVAT_CANDIDAT'&&!gap,
  limit:complete?'Cobertura completa declarada pel constructor i vinculada a proves conductuals; requereix revisió independent.':'No tancar: queda abast no executat, extern o sense prova funcional suficient.'};
}
export function certifySelection(selection,book,bundles,{artifact,source,requireAll=true,assignment=null}={}) {
 const doc=scanDocument(book);
 if(selection?.schema!=='sdp.n1-selection.v1'||selection.source?.sha256!==doc.source.sha256||sha256(JSON.stringify({policy:selection.policy,selected:selection.selected}))!==selection.selectionSha256)throw new Error('Selecció/font divergent');
 const expected=new Map(selection.selected.map(d=>[d.key,d]));if(expected.size!==selection.selected.length)throw new Error('Ocurrència duplicada');
 const executionActors=new Map(selection.selected.map(d=>[d.key,d.owner]));
 if(assignment) {
  if(assignment.schema!=='sdp.n1-execution-assignment.v1'||assignment.selectionSha256!==selection.selectionSha256||!Array.isArray(assignment.assignments)||assignment.assignments.length!==expected.size)throw new Error('Assignació incompatible');
  const seen=new Set();for(const a of assignment.assignments){if(!expected.has(a.key)||seen.has(a.key)||!['N1','ROOT'].includes(a.actor)||a.rank!==expected.get(a.key).rank)throw new Error('Assignació incompleta/duplicada');seen.add(a.key);executionActors.set(a.key,a.actor);}
 }
 const receipts=new Map();const claims=new Map();const actors=new Set();
 for(const bundle of bundles) {
  if(bundle.schema!=='sdp.n1-assessments.v1'||bundle.selectionSha256!==selection.selectionSha256||bundle.sourceSha256!==doc.source.sha256||bundle.candidateBase!==CANDIDATE||!['N1','ROOT'].includes(bundle.actor)||actors.has(bundle.actor))throw new Error('Lot de certificació incompatible');actors.add(bundle.actor);
  for(const r of bundle.testReceipts??[]) {if(receipts.has(r.id))throw new Error('Rebut repetit');receipts.set(r.id,validateTestReceipt(r,{artifact,source}));}
  for(const assessment of bundle.assessments??[]) {
   const entry=expected.get(assessment.key);if(!entry||executionActors.get(entry.key)!==bundle.actor||assessment.rank!==entry.rank||claims.has(assessment.key))throw new Error('Certificat alié/duplicat/desfasat');claims.set(assessment.key,assessment);
  }
 }
 if(requireAll&&claims.size!==expected.size)throw new Error(`Falten certificatsindividuals:${expected.size-claims.size}`);
 const rows=[];const productionRanges=[];const candidateRanges=[];
 for(const entry of selection.selected) {
  const identity=entry.identity;const bytes=doc.bytes.subarray(identity.start,identity.end);
  if(sha256(bytes)!==identity.blockSha256)throw new Error('Bloc canviat');
  for(const scope of entry.resolvedRequirements??[])if(sha256(doc.bytes.subarray(scope.trace.start,scope.trace.end))!==scope.trace.blockSha256)throw new Error('Definició completa canviada');
  const scopeKeys=unique([entry.key,...(entry.resolvedRequirements??[]).map(r=>r.key)]);
  const assessment=claims.get(entry.key);
  const candidate=evaluateAssessment(assessment,scopeKeys,receipts,CANDIDATE);
  const production=evaluateAssessment(assessment?.production,scopeKeys,receipts,PRODUCTION);
  const group=sha256(JSON.stringify(unique((entry.resolvedRequirements??[]).map(r=>r.key))));
  rows.push({key:entry.key,rank:entry.rank,identity,scopeKeys,scopeGroup:group,actor:executionActors.get(entry.key),selectionProposedOwner:entry.owner,candidate,production,action:assessment?.action??'Conservar sense tancament; falta rebutindividual.'});
  const range={start:identity.start,end:identity.end,startLine:identity.line,endLine:identity.line,sha256:identity.blockSha256,key:entry.key,
   replacement:`| ${entry.ids.join('/')} | ${production.complete?'Producció9f acreditada':'Candidatdb3 acreditat · NO PRODUCCIÓ'} | sha256:${identity.blockSha256} | Certificat N1 rank${entry.rank} | Custòdia pendent |\n`};
  if(production.complete)productionRanges.push(range);else if(candidate.complete)candidateRanges.push(range);
 }
 const sorted=a=>a.sort((a,b)=>a.start-b.start);sorted(productionRanges);sorted(candidateRanges);
 return {schema:'sdp.n1-certification.v1',selectionSha256:selection.selectionSha256,source:doc.source,bases:{candidate:CANDIDATE,production:PRODUCTION},
  executionAssignmentSha256:assignment?sha256(JSON.stringify(assignment)):null,valid:rows.every(r=>!r.candidate.invalidClosureClaim&&!r.candidate.invalidGapClaim&&!r.production.invalidClosureClaim)&&[...receipts.values()].every(r=>r.valid),
  counts:{occurrences:rows.length,candidateStates:Object.fromEntries(unique(rows.map(r=>r.candidate.effective)).map(s=>[s,rows.filter(r=>r.candidate.effective===s).length])),
   candidateCompleteOccurrences:rows.filter(r=>r.candidate.complete).length,candidateCompleteScopeGroups:new Set(rows.filter(r=>r.candidate.complete).map(r=>r.scopeGroup)).size,
   productionCompleteOccurrences:productionRanges.length,productionCompleteScopeGroups:new Set(rows.filter(r=>r.production.complete).map(r=>r.scopeGroup)).size},
  testReceipts:[...receipts.values()],assessments:rows,
  drainage:{production:{ranges:productionRanges,projection:projectDrainage(doc.bytes,productionRanges,{replaceReferences:true})},
   candidateOnlyHypothesis:{ranges:candidateRanges,projection:projectDrainage(doc.bytes,candidateRanges,{replaceReferences:true}),limit:'Candidata db3; no producció ni permís d’arxivamentviu.'},
   noWrites:true,noLiveCustody:true,limit:'Propostes sobre la instantània08ea, mai aplicades al llibreviu; cap antecedènciaGit o test parcial certifica el requeriment complet.'}};
}
export function immutableSourceReader(repository) {
 return(base,file)=>{
  if(![CANDIDATE,PRODUCTION].includes(base)||typeof file!=='string'||file.split('/').some(p=>!p||p==='..'||p==='.'||p.startsWith('.env'))||path.isAbsolute(file)||file.includes('\\'))return null;
  try{return execFileSync('git',['--no-optional-locks','show',`${base}:${file}`],{cwd:repository,stdio:['ignore','pipe','pipe'],maxBuffer:32*1024*1024});}catch{return null;}
 };
}
export function safeArtifactReader(root) {
 const base=fs.realpathSync(root);
 return file=>{
  if(typeof file!=='string'||file.split(/[\\/]/).some(p=>p.startsWith('.env')))throw new Error('Artifact no permés');
  const absolute=fs.realpathSync(path.resolve(root,file));if(!absolute.startsWith(`${base}${path.sep}`)||!fs.statSync(absolute).isFile())throw new Error('Artifact fora del dipòsit');
  return fs.readFileSync(absolute);
 };
}
export function main(argv=process.argv.slice(2)) {
 const opts={};const assessments=[];
 for(let i=0;i<argv.length;i+=2) {
  if(!['--study','--book','--selection','--assessment','--repository','--artifact-root','--assignment'].includes(argv[i])||!argv[i+1])throw new Error('Ús: selecció --study JSON --book SNAPSHOT; certificació --selection JSON --book SNAPSHOT --assessment JSON [--assessment JSON] --repository REPO --artifact-root OUT');
  if(argv[i]==='--assessment'){assessments.push(argv[i+1]);continue;}if(Object.hasOwn(opts,argv[i]))throw new Error('Opcióduplicada');opts[argv[i]]=argv[i+1];
 }
 if(!opts['--book'])throw new Error('Cal llibre explícit');const book=fs.readFileSync(opts['--book']);let result;
 if(opts['--selection']) {
  if(!opts['--repository']||!opts['--artifact-root']||!assessments.length)throw new Error('Falten entrades de certificació');
  result=certifySelection(JSON.parse(fs.readFileSync(opts['--selection'],'utf8')),book,assessments.map(f=>JSON.parse(fs.readFileSync(f,'utf8'))),{artifact:safeArtifactReader(opts['--artifact-root']),source:immutableSourceReader(opts['--repository']),assignment:opts['--assignment']?JSON.parse(fs.readFileSync(opts['--assignment'],'utf8')):null});
 }else{
  if(!opts['--study'])throw new Error('Cal estudi');const raw=fs.readFileSync(opts['--study']);result={...selectUnknownPhase1(JSON.parse(raw.toString('utf8')),book),studyFileSha256:sha256(raw)};
 }
 process.stdout.write(`${JSON.stringify(result,null,2)}\n`);if(result.valid===false)process.exitCode=1;return result;
}
if(process.argv[1]&&process.argv[1]!=='-'&&fs.existsSync(process.argv[1])&&import.meta.url===pathToFileURL(fs.realpathSync(process.argv[1])).href){try{main();}catch(error){process.stderr.write(`${error.message}\n`);process.exitCode=2;}}
