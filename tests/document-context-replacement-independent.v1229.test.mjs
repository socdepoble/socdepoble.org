import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixture } from './helpers/documental.mjs';
import { openTurn, deliverContext, readTurn, commitCreation, activeReceipts } from '../tooling/documental/turns.mjs';
import { draft, createDraft } from '../tooling/wiki/document.mjs';
import { writeIndexedDraft } from '../tooling/documental/draft-write.mjs';
const oldFile='_wiki_de_poble/04_escriptori/261129_1707_auditoria_codex.md';
const nextFile='_wiki_de_poble/04_escriptori/261129_1710_auditoria_codex.md';
const options={route:'auditoria',file:nextFile,title:'Prova independent',description:'Revalidació de substitució sota commit'};
const prepare=(root,id,old,file=nextFile)=>{
 root=fs.realpathSync(root);
 const delivery=deliverContext(root,id,{route:'auditoria',file,creation:true,replaceContext:old.reflex});
 const raw=draft(delivery,options);writeIndexedDraft(root,path.join(root,file),raw);return {delivery,raw};
};
test('independent: un document inicial esborrat no queda ocult per substitució',t=>{
 const root=fixture(t);fs.writeFileSync(path.join(root,oldFile),'preexistent');
 const {turn_id:id}=openTurn(root,{scope:'documents'});fs.unlinkSync(path.join(root,oldFile));
 const old=deliverContext(root,id,{route:'auditoria',file:oldFile});
 assert.throws(()=>createDraft(root,id,{...options,replaceContext:old.reflex}),/materialitzat/);
 assert.equal(fs.existsSync(path.join(root,nextFile)),false);
});
test('independent: un context materialitzat entre prepare i commit es revalida',t=>{
 const root=fixture(t),{turn_id:id}=openTurn(root,{scope:'documents'});
 const old=deliverContext(root,id,{route:'auditoria',file:oldFile});
 const next=prepare(root,id,old);fs.writeFileSync(path.join(root,oldFile),'concurrent');
 assert.throws(()=>commitCreation(root,id,next.delivery.reflex,next.raw),/materialitzat/);
 assert.equal(activeReceipts(readTurn(root,id)).some(r=>r.file===oldFile),true);
});
test('independent: dues substitucions preparades només poden consumir una vegada',t=>{
 const root=fixture(t),{turn_id:id}=openTurn(root,{scope:'documents'});
 const old=deliverContext(root,id,{route:'auditoria',file:oldFile});
 const one=prepare(root,id,old),two=prepare(root,id,old,'_wiki_de_poble/04_escriptori/261129_1711_auditoria_codex.md');
 commitCreation(root,id,one.delivery.reflex,one.raw);
 assert.throws(()=>commitCreation(root,id,two.delivery.reflex,two.raw),/context invàlida/);
 const turn=readTurn(root,id);assert.equal(turn.history.filter(e=>e.action==='context-superseded').length,1);
 assert.equal(activeReceipts(turn).filter(r=>r.file===oldFile).length,0);
});
