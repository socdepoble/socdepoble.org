import test from 'node:test';
import assert from 'node:assert/strict';
import {auditaCodiAntiUnload} from '../tooling/gates/bfcache-anti-unload.mjs';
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
/* v1.2.30 · La porta de visibilitat SEO (P-AUT-03) i els seus casos queden retinguts: importa jsdom i la Porta
   Cadena (C5, Pedra Seca) no admet paquets externs a tooling/gates. Ací queden els casos de la porta anti-unload. */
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
