import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=process.env.SDP_G7_AUDIT_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const m=await import(pathToFileURL(path.join(root,'tooling/node0/normalitzador_observatori_node0.mjs')));
test('S11: dates europees documentades i ISO malformat no es normalitzen a una altra data',()=>{
 assert.equal(m.normalitzaDataISO('04/12/2026'),'2026-12-04');
 assert.equal(m.normalitzaDataISO('31/12/2026'),'2026-12-31');
 for(const value of ['2026-12-01Tgarbage','2026-12-01T99:99:99Z','2026-12-01 garbage','2026-02-30','1800-01-01'])assert.equal(m.normalitzaDataISO(value),'0000-00-00',value);
 assert.equal(m.normalitzaDataISO('2026-12-01T07:30:00+02:00'),'2026-12-01');
 assert.equal(m.normalitzaDataISO('Fri, 20 Nov 2026 08:15:00 GMT'),'2026-11-20');
});
test('S11: família qwen3 queda bloquejada també amb sufix i namespace',()=>{
 for(const name of ['qwen3_coder:8b','qwen3next:8b','owner/qwen3:8b','hf.co/Qwen/Qwen3-Coder-GGUF:Q4_K_M'])assert.throws(()=>m.assertModelPermesNode0(name),/MODEL_PROHIBIT_NODE0/,name);
 assert.equal(m.assertModelPermesNode0('qwen2.5-coder:14b'),'qwen2.5-coder:14b');
});
test('S11: puntuació no finita o fora de 0..10 no entra en Top accionable',()=>{
 const good={url:'https://example.test/a',titol:'React CSS millora',resumCurt:'Canvi tècnic amb evidència de millora en CSS i React.',veredicte:'APLICAR_JA',dataPublicacio:'2026-12-01'};
 for(const utilitat of ['NaN','text',Infinity,11,{},[]])assert.deepEqual(m.seleccionaTopAccionables([{...good,utilitat}]).items,[],String(utilitat));
 assert.equal(m.seleccionaTopAccionables([{...good,utilitat:'8'}]).items.length,1);
});
test('S11: Hermes no invoca ni fetch injectat per model prohibit amb namespace',async()=>{
 const {processaMissatgeHermesWhatsapp,NODE0_HERMES_WHATSAPP_CONFIG}=await import(pathToFileURL(path.join(root,'tooling/node0/hermes-whatsapp-iaia-bridge.mjs')));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-hermes-'));let calls=0;
 try {
  fs.mkdirSync(path.join(dir,'pou-de-neu'));fs.writeFileSync(path.join(dir,'pou-de-neu/00_BIBLIOTECA_POU_DE_NEU_CULTURA_RURAL_NODE0.md'),'El pou de neu del Rentonar és patrimoni.');
  await assert.rejects(()=>processaMissatgeHermesWhatsapp({fromPhone:'+34000000000',text:'Què saps del pou de neu?',fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({response:'fixture'})};},config:{...NODE0_HERMES_WHATSAPP_CONFIG,allowedSenders:[],corpusRoot:dir,primaryModel:'owner/qwen3:8b'}}),/MODEL_PROHIBIT_NODE0/);
  assert.equal(calls,0);
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('S11: inspector Python exclou família prohibida abans del transport injectat',()=>{
 const source=`import importlib.util,json,sys
p=sys.argv[1]
spec=importlib.util.spec_from_file_location('sdp_s11_inspector',p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
calls=[]
m.ask_ollama=lambda model,prompt: calls.append(model) or 'fixture'
e={'estat_global':'OK','ultima_onada_detectada':33,'checks':[],'extracte_focus':''}
for model in ['qwen3_coder:8b','qwen3next:8b','owner/qwen3:8b','hf.co/Qwen/Qwen3-Coder-GGUF:Q4_K_M']:
 m.run_ollama_deliberation({'ollama_ok':True,'escoles_ollama':[model]},e)
assert calls==[],calls
print(json.dumps({'transport_calls':calls}))
`;
 const result=spawnSync('python3',['-B','-c',source,path.join(root,'tooling/node0/inspector_frescor_editorial_node0.py')],{encoding:'utf8'});
 assert.equal(result.status,0,result.stdout+result.stderr);
});
