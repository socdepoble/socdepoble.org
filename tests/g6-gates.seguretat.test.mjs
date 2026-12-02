import test from 'node:test';
import assert from 'node:assert/strict';
import {auditaCodiAntiUnload} from '../tooling/gates/bfcache-anti-unload.mjs';
import {auditaDocumentHtml,extreuTextVisibleHtml} from '../tooling/gates/visibility-seo-author-details.mjs';
for(const [name,code] of [
 ['computed-listener','window["addEventListener"]("unload",()=>{})'],
 ['global-listener','addEventListener("unload",()=>{})'],
 ['template-event','window.addEventListener(`unload`,()=>{})'],
 ['computed-handler','window["onunload"]=()=>{}'],
 ['optional-listener','window?.addEventListener("unload",()=>{})'],
 ['optional-call','window.addEventListener?.("beforeunload",()=>{})'],
 ['jsx-handler','const view=<body onUnload={()=>{}}/>;']
])test(`anti-unload: ${name} no escapa`,()=>{
 assert.ok(auditaCodiAntiUnload(code,'src/prova.js').length>0);
});
test('anti-unload: parse recuperable tampoc produïx verd',()=>{
 assert.ok(auditaCodiAntiUnload('const x = 1; const x = 2;','src/prova.js').some(x=>x.codi==='BFCACHE_PARSE_ERROR'));
});
test('anti-unload: computed pagehide i comentaris continuen nets',()=>{
 assert.equal(auditaCodiAntiUnload('/* onunload */ window["addEventListener"](`pagehide`,()=>{});','src/prova.js').length,0);
});
/* P-AUT03: sota la cadena sense dependències DOM, els casos HTML retinguts es reincorporen baix. */
for(const [name,code] of [
 ['global-assignment','onunload = () => {};'],
 ['global-beforeunload','onbeforeunload = () => {};'],
 ['nested-global-assignment','function f(){ onunload = () => {}; }'],
 ['global-destructuring','({ handler: onunload } = objecte);']
])test(`anti-unload: ${name} no escapa`,()=>{
 assert.ok(auditaCodiAntiUnload(code,'src/prova.js').length>0);
});
for(const [name,code] of [
 ['let-local','let onunload; onunload = () => {};'],
 ['parameter-local','function f(onunload){ onunload = () => {}; }'],
 ['var-hoisted','function f(){ onunload = () => {}; var onunload; }'],
 ['block-let','{ let onbeforeunload; onbeforeunload = () => {}; }'],
 ['catch-parameter','try {} catch(onunload) { onunload = () => {}; }'],
 ['import-binding','import {onunload} from "./local.js"; function f(){ onunload = () => {}; }'],
 ['destructured-parameter','function f({onunload}){ onunload=()=>{}; }']
])test(`anti-unload: ${name} és vinculació local i no s’atribuïx a window`,()=>{
 assert.equal(auditaCodiAntiUnload(code,'src/prova.js').length,0);
});

/* ForOf i ForAwait: target estàtic, amb els mateixos àmbits i exempcions. */
const CASOS_FOROF_REBUTJATS=[
 ['global','for(onunload of [()=>{}]){}'],
 ['member','for(window.onunload of [()=>{}]){}'],
 ['computed','for(globalThis["onbeforeunload"] of [()=>{}]){}'],
 ['destructuring-object','for({handler:window.onunload}of[{handler:()=>{}}]){}'],
 ['await-member','async function f(){for await(window.onunload of [()=>{}]){}}'],
 ['await-destructuring-array','async function f(){for await([window.onunload]of[[()=>{}]]){}}']
];
for(const[name,code]of CASOS_FOROF_REBUTJATS)test(`anti-unload ForOf: ${name} no escapa`,()=>{
 assert.ok(auditaCodiAntiUnload(code,'src/fixture.js').length>0);
});
for(const[name,code]of[
 ['let-local','for(let onunload of [()=>{}]){}'],
 ['parameter-local','function f(onunload){for(onunload of [()=>{}]){}}'],
 ['block-local','{let onunload;for(onunload of [()=>{}]){}}'],
 ['await-local','async function f(){for await(const onunload of [()=>{}]){}}']
])test(`anti-unload ForOf: ${name} continua local`,()=>{
 assert.equal(auditaCodiAntiUnload(code,'src/fixture.js').length,0);
});
test('anti-unload ForOf: exempció beforeunload de treball pendent preservada',()=>{
 assert.equal(auditaCodiAntiUnload('for(window.onbeforeunload of [()=>{}]){}','src/sections/multimedia/useGestorArxiusLocals.js').length,0);
});

const schema='<script type="application/ld+json">'+JSON.stringify({'@type':'Article',author:{'@type':'Person',name:'Autora'}})+'</script>';
const doc=body=>'<html><head>'+schema+'</head><body><main>'+body+'</main></body></html>';
test('visibilitat: aria-hidden=false conserva l’autora visible',()=>{
 assert.equal(auditaDocumentHtml(doc('<p aria-hidden="false">Autora</p>')).infraccions.length,0);
});
test('visibilitat: un atribut data-hidden no amaga contingut',()=>{
 assert.equal(auditaDocumentHtml(doc('<p data-hidden="false">Autora</p>')).infraccions.length,0);
});
test('visibilitat: classe amb CSS inline display:none no acredita autoria',()=>{
 const html=doc('<style>.oculta{display:none}</style><p class="oculta">Autora</p>');
 assert.ok(auditaDocumentHtml(html).infraccions.some(x=>x.codi==='SCHEMA_AUTOR_INVISIBLE_NOM'));
});
test('visibilitat: CSS inline heretat visibility:hidden no acredita autoria',()=>{
 const html=doc('<style>.oculta{visibility:hidden}</style><div class="oculta"><p>Autora</p></div>');
 assert.ok(auditaDocumentHtml(html).infraccions.some(x=>x.codi==='SCHEMA_AUTOR_INVISIBLE_NOM'));
});
test('visibilitat: entitats HTML són text real i no noms escapats',()=>{
 assert.equal(extreuTextVisibleHtml('<p>Autora &#x1F331; &eacute;</p>'),'Autora 🌱 é');
});
test('visibilitat: no executa scripts que fabriquen autoria visible',()=>{
 assert.ok(auditaDocumentHtml(doc('<p>Altra persona</p><script>document.body.innerHTML="Autora"</script>')).infraccions.some(x=>x.codi==='SCHEMA_AUTOR_INVISIBLE_NOM'));
});

