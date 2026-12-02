// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, expect, test } from 'vitest';
import { setVal, delVal } from '../../config/storage.js';
import { CLAU_STORAGE_JOC_BASE, creaEstatInicialJoc } from './jocCadaCosaModel.js';
const IDS=['constructor','toString','hasOwnProperty','__proto__'];
const corpus=[{id:'base',title:'zzzzzzzz',initialTray:'revisar',tags:[]}];
afterEach(()=>delVal(CLAU_STORAGE_JOC_BASE));
function desaLegacy(id) {
  setVal(CLAU_STORAGE_JOC_BASE,{schema:'sdp.cada-cosa-al-seu-lloc.v1',
    conceptes:[{id,label:'Personal',rol:'categoria',troncId:'natura-i-patrimoni',parentCategoryId:null}],
    assignacions:{base:id},posicionsCartes:{},tagsCartes:{},
    itemsImportats:[{id:'imported',title:'Importada',categoryId:id,isImported:true,tags:[]}]});
}
for(const id of IDS) test(`V1 local: conserva la categoria personal ${id} i l’assignació`,()=>{
  desaLegacy(id);const state=creaEstatInicialJoc(corpus);
  expect(state.conceptes.find(c=>c.id===id)).toMatchObject({id,rol:'categoria',label:'Personal'});
  expect(state.items.find(c=>c.id==='base').categoryId).toBe(id);
});
for(const id of IDS) test(`V1 importada: conserva l’assignació personal ${id}`,()=>{
  desaLegacy(id);const state=creaEstatInicialJoc(corpus);
  expect(state.items.find(c=>c.id==='imported')).toMatchObject({categoryId:id,isImported:true});
});
for(const id of IDS) test(`suggeriment desconegut ${id}: no hereta una conversió d’Object.prototype`,()=>{
  const input=[{...corpus[0],suggestedCategoryId:id}];
  const clean=creaEstatInicialJoc(input);
  const expected=clean.items[0].suggestedCategoryId;
  const inherited=clean.conceptes.find(c=>c.esEtiquetaSistema&&c.id!==expected).id;
  const descriptor=Object.getOwnPropertyDescriptor(Object.prototype,id);
  let result;
  // Fixture síncrona dins del worker aïllat: sempre restaura el descriptor abans de les assercions.
  try {
    Object.defineProperty(Object.prototype,id,{value:inherited,writable:true,configurable:true,enumerable:false});
    result=creaEstatInicialJoc(input);
  } finally {
    Object.defineProperty(Object.prototype,id,descriptor);
  }
  expect(result.items[0].suggestedCategoryId).toBe(expected);
  expect(Object.getOwnPropertyDescriptor(Object.prototype,id)).toEqual(descriptor);
});
