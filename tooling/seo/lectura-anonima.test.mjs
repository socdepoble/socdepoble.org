import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { cosFitat, getJsonFitat } from './lectura-anonima.mjs';

function transport({ bytes = null, close = false, error = null } = {}) {
  const state = { cancelled: 0 };
  const stream = new ReadableStream({
    start(controller) {
      if (bytes) controller.enqueue(new TextEncoder().encode(bytes));
      if (error) controller.error(error);
      else if (close) controller.close();
    },
    cancel() { state.cancelled++; }
  });
  return { state, stream };
}
const options = fetchImpl => ({ fetchImpl, termini: 500, maxResposta: 16, pausa: async () => {} });
const credentials = { anonKey: 'public-fixture' };

for (const reason of ['MIME', 'length']) test(`GET anònim rebutjat per ${reason} cancel·la el cos sense consumir-lo ni reintentar`, async () => {
  const { stream, state } = transport();
  const headers = reason === 'MIME' ? { 'content-type': 'text/html' } : { 'content-type': 'application/json', 'content-length': '1000' };
  const response = new Response(stream, { headers });
  let calls = 0;
  await assert.rejects(getJsonFitat('https://public.invalid/data', credentials, options(async (href, request) => {
    calls++;
    assert.equal(request.method, 'GET');
    assert.equal(request.redirect, 'error');
    assert.equal(request.headers.Authorization, 'Bearer public-fixture');
    return response;
  }), 'la fixture'), reason === 'MIME' ? /sense JSON/ : /massa gran/);
  assert.equal(calls, 1);
  assert.equal(state.cancelled, 1, 'el transport rebutjat ha de rebre cancel');
  assert.equal(stream.locked, false, 'cap lector sobre el cos descartat');
});

test('cosFitat acaba i allibera el lector sense cancel·lar un cos consumit', async () => {
  const { stream, state } = transport({ bytes: '{"ok":true}', close: true });
  assert.deepEqual(JSON.parse((await cosFitat(new Response(stream), 16)).toString()), { ok: true });
  assert.equal(state.cancelled, 0);
  assert.equal(stream.locked, false);
});

test('cosFitat talla el flux al sostre i allibera el lector', async () => {
  const { stream, state } = transport({ bytes: 'massa bytes per al sostre' });
  await assert.rejects(cosFitat(new Response(stream), 4), /massa gran/);
  assert.equal(state.cancelled, 1);
  assert.equal(stream.locked, false);
});

test('cosFitat allibera el lector quan read falla i conserva l’error original', async () => {
  const failure = new Error('transport fallit');
  const { stream } = transport({ error: failure });
  await assert.rejects(cosFitat(new Response(stream), 4), error => error === failure);
  assert.equal(stream.locked, false);
});

for (const kind of ['rejection', 'throw']) test(`un cancel ${kind} no substituïx l’error de MIME o del sostre`, async () => {
  const body = { cancel() { if (kind === 'throw') throw new Error('cancel'); return Promise.reject(new Error('cancel')); } };
  await assert.rejects(getJsonFitat('https://public.invalid/data', credentials, options(async () => ({ status: 200, headers: new Headers({ 'content-type': 'text/html' }), body })), 'la fixture'), /sense JSON/);
  await assert.rejects(cosFitat({ headers: new Headers({ 'content-length': '1000' }), body }, 4), /massa gran/);
});

test('429 cancel·la el cos abans del segon intent; 404 no es reintenta', async () => {
  let calls = 0;
  const first = transport();
  const value = await getJsonFitat('https://public.invalid/data', credentials, options(async () => {
    if (++calls === 1) return new Response(first.stream, { status: 429 });
    assert.equal(first.state.cancelled, 1);
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  }), 'la fixture');
  assert.deepEqual(value, { ok: true });
  assert.equal(calls, 2);
  const absent = transport(); calls = 0;
  await assert.rejects(getJsonFitat('https://public.invalid/data', credentials, options(async () => { calls++; return new Response(absent.stream, { status: 404 }); }), 'la fixture'), /HTTP 404/);
  assert.equal(calls, 1);
  assert.equal(absent.state.cancelled, 1);
});

test('JSON invàlid consumit no reintenta ni conserva un lector', async () => {
  const { stream, state } = transport({ bytes: '{invalid', close: true });
  let calls = 0;
  await assert.rejects(getJsonFitat('https://public.invalid/data', credentials, options(async () => { calls++; return new Response(stream, { headers: { 'content-type': 'application/json' } }); }), 'la fixture'), SyntaxError);
  assert.equal(calls, 1);
  assert.equal(state.cancelled, 0);
  assert.equal(stream.locked, false);
});

// Sondes independents de la segona passada, incorporades sense canviar l’oracle.
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
const pendingOptions=fetchImpl=>({fetchImpl,termini:10,maxResposta:4,pausa:async()=>{}});
function pendingCancel(bytes='oversize') {
 const blocked=deferred();let calls=0;
 const stream=new ReadableStream({start(c){if(bytes)c.enqueue(new TextEncoder().encode(bytes));},cancel(){calls++;return blocked.promise;}});
 return{stream,blocked,calls:()=>calls};
}
test('overflow settles and releases its real reader while underlying cancel is pending',async()=>{
 const body=pendingCancel();let result;
 const read=cosFitat(new Response(body.stream),4).then(v=>{result=v;},e=>{result=e;});
 await turn();
 try{
  assert.equal(body.calls(),1);
  assert.match(result?.message??'',/massa gran/,'error must settle without awaiting untrusted cancel');
  assert.equal(body.stream.locked,false,'releaseLock must not wait for underlying cancel');
 }finally{body.blocked.resolve();await read;}
});
for(const status of [200,404,429])test(`status ${status}: pending cancel cannot block rejection or bounded retry`,async()=>{
 const body=pendingCancel(null);let calls=0,result;
 const read=getJsonFitat('https://fixture.invalid/public',{anonKey:'public-fixture'},pendingOptions(async()=>{
  calls++;
  return calls===1?new Response(body.stream,{status,headers:{'content-type':'text/html'}}):new Response('{}',{headers:{'content-type':'application/json'}});
 }),'fixture').then(v=>{result=v;},e=>{result=e;});
 await turn();
 try{
  assert.equal(body.calls(),1);
  if(status===429){assert.equal(calls,2,'retry should dispatch while first body cancellation is pending');assert.deepEqual(result,{});}
  else {assert.match(result?.message??'',status===404?/HTTP 404/:/sense JSON/);assert.equal(calls,1);}
 }finally{body.blocked.resolve();await read;}
});


test('content-length massa gran no espera un cancel pendent ni adquirix lector', async () => {
  const body = pendingCancel(null);
  let result;
  const reading = cosFitat(new Response(body.stream, { headers: { 'content-length': '1000' } }), 4).catch(error => { result = error; });
  await turn();
  try {
    assert.equal(body.calls(), 1);
    assert.match(result?.message ?? '', /massa gran/);
    assert.equal(body.stream.locked, false);
  } finally { body.blocked.resolve(); await reading; }
});

test('un rebuig tardà de cancel queda observat després de tornar l’error primari', async () => {
  const blocked = deferred();
  const stream = new ReadableStream({ cancel() { return blocked.promise.then(() => { throw new Error('cancel tardà'); }); } });
  let result;
  const reading = cosFitat(new Response(stream, { headers: { 'content-length': '1000' } }), 4).catch(error => { result = error; });
  await turn();
  try { assert.match(result?.message ?? '', /massa gran/); }
  finally { blocked.resolve(); await reading; await turn(); }
});
