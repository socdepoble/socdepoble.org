import {afterEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {obriCapaEnrere,tancaCapaSuperior,capesEnrereObertes,teCapaEnrereDamunt,_reiniciaPilaEnrere} from '../src/config/pilaEnrere.js';
import {connectaEnrereNatiu} from '../src/natiu/enrereNatiu.js';
afterEach(_reiniciaPilaEnrere);
const fixture=()=>{const reports=[],bridge={Capacitor:{nativePromise:async(_p,_m,value)=>reports.push(value.capes)}},connection=connectaEnrereNatiu({plataforma:'android',finestra:bridge});return {bridge,connection,reports};};
const flush=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();};
test('real native adapter reports0/1/0 and consumes actual registered pending layer',async()=>{
 const f=fixture();try{await flush();assert.equal(f.bridge.__sdpEnrere(),false);let called=0;const remove=obriCapaEnrere(()=>called++);await flush();assert.equal(f.bridge.__sdpEnrere(),true);assert.equal(called,1);remove();await flush();assert.equal(f.bridge.__sdpEnrere(),false);assert.deepEqual(f.reports,[0,1,0]);}finally{f.connection.tanca();}
});
test('real stack absorbs repeated pending Back until cleanup instead of calling close twice',()=>{
 let called=0;const remove=obriCapaEnrere(()=>called++);assert.equal(tancaCapaSuperior(1000),true);assert.equal(tancaCapaSuperior(1001),true);assert.equal(called,1);remove();assert.equal(tancaCapaSuperior(1002),false);
});
test('scope relation remains local although native Back always closes global top layer',()=>{
 const a={},b={},base=()=>{},remove=obriCapaEnrere(base,a),removeB=obriCapaEnrere(()=>{},b);assert.equal(teCapaEnrereDamunt(base),false);const removeA=obriCapaEnrere(()=>{},a);assert.equal(teCapaEnrereDamunt(base),true);removeA();assert.equal(teCapaEnrereDamunt(base),false);removeB();remove();assert.equal(capesEnrereObertes(),0);
});
test('disconnect removes native callback and a previously captured callback does not close later layers',()=>{
 const f=fixture(),old=f.bridge.__sdpEnrere;f.connection.tanca();assert.equal('__sdpEnrere' in f.bridge,false);let called=0;obriCapaEnrere(()=>called++);assert.equal(old(),false);assert.equal(called,0);
});
