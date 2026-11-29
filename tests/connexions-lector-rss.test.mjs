import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CONTRACTE_CONNEXIONS_LECTOR_RSS, LIMITS_CONNEXIONS_LECTOR_RSS,
  creaConnexioLectorRss, classificaConnexioLectorRss, creaCauConnexionsLectorRss,
  desaConnexioLectorRss, resolConnexioLectorRss, derivaEsborranyPropi
} from './fixtures/contracts/connexionsLectorRss.js';

const origen = Object.freeze({ item_id: 'nota-1', sectionId: 'mur', ruta: '/mur/nota-1',
  autorId: 'autora-1', autorNom: 'Maria', autorTipus: 'persona', copyright: 'Maria',
  llicencia: 'CC-BY-SA-4.0', teDretsReservats: false });
const instantania = Object.freeze({ titol: 'Font del poble', contingutText: 'Text original',
  actualitzatEl: '2026-11-28T20:00:00Z', revisio: '1', teDretsReservats: false });
const dades = overrides => ({ id: 'connexio-1', propietariId: 'lector-1', origen, instantania,
  classificacio: { carpetes: ['Lectures'], categories: ['Patrimoni'], etiquetes: ['Font'] }, ...overrides });
const connexio = overrides => creaConnexioLectorRss(dades(overrides));
const viu = snapshot => ({ estat: 'viu', origen, instantania: snapshot });
const assertCodi = (fn, codi) => assert.throws(fn, value => value.codi === codi);

// Les assercions exercixen l'API pública: no hi ha cap backend real ni mocks
// globals; el transport és una dependència explícita del contracte de lectura.
test('guardar crea una referència readonly i no signa ni duplica una nota', () => {
  const source = dades();
  const saved = creaConnexioLectorRss(source);
  assert.equal(saved.tipus, 'lector-rss'); assert.equal(saved.editable, false);
  assert.equal(saved.origen.autorId, 'autora-1'); assert.equal(saved.propietariId, 'lector-1');
  assert.equal(Object.hasOwn(saved, 'authorId'), false); assert.equal(Object.hasOwn(saved, 'content'), false);
  source.origen = { ...origen, autorNom: 'Altra' }; source.classificacio.carpetes[0] = 'Canviada';
  assert.equal(saved.origen.autorNom, 'Maria'); assert.deepEqual(saved.classificacio.carpetes, ['Lectures']);
  assert.throws(() => { saved.origen.autorId = 'lector-1'; }, TypeError);
  assert.throws(() => saved.classificacio.etiquetes.push('X'), TypeError);
});

test('classificar preserva exactament l’origen i instantània', () => {
  const current = connexio();
  const changed = classificaConnexioLectorRss(current, { carpetes: ['Noves'], etiquetes: ['Cafe\u0301', 'Café'] });
  assert.deepEqual(changed.origen, current.origen); assert.deepEqual(changed.instantania, current.instantania);
  assert.deepEqual(changed.classificacio.etiquetes, ['Café']);
  assert.deepEqual(current.classificacio.carpetes, ['Lectures']);
});

test('la projecció tancada descarta PII, autoritats i claus de prototip sense executar toJSON', () => {
  const source = JSON.parse(JSON.stringify(dades()));
  source.email = 'privat@example.invalid'; source.origen.superadmin = true;
  Object.defineProperty(source, '__proto__', { value: { polluit: true }, enumerable: true });
  Object.defineProperty(source, 'toJSON', { get() { throw new Error('No executar'); } });
  const saved = creaConnexioLectorRss(source);
  assert.equal(Object.hasOwn(saved, 'email'), false); assert.equal(Object.hasOwn(saved.origen, 'superadmin'), false);
  assert.equal({}.polluit, undefined); assert.equal(JSON.stringify(saved).includes('privat@'), false);
});

test('esquema rebutja objectes en textos, getters, arrays dispersos i límits', () => {
  assertCodi(() => connexio({ origen: { ...origen, autorNom: { toString() { throw new Error(); } } } }), 'LECTOR_ESQUEMA');
  const hostile = { ...origen };
  Object.defineProperty(hostile, 'autorId', { get() { throw new Error('Getter executat'); } });
  assertCodi(() => connexio({ origen: hostile }), 'LECTOR_ESQUEMA');
  assertCodi(() => connexio({ classificacio: { etiquetes: Array(1) } }), 'LECTOR_ESQUEMA');
  const tags = ['Correcta']; Object.defineProperty(tags, '0', { get() { throw new Error('Getter executat'); } });
  assertCodi(() => connexio({ classificacio: { etiquetes: tags } }), 'LECTOR_ESQUEMA');
  assertCodi(() => connexio({ classificacio: { carpetes: Array(33).fill('x') } }), 'LECTOR_LIMIT');
  assertCodi(() => connexio({ instantania: { ...instantania, titol: 'x'.repeat(257) } }), 'LECTOR_ESQUEMA');
});

test('instantània es limita per bytes UTF-8 també amb emoji multibyte', () => {
  assertCodi(() => connexio({ instantania: { ...instantania, contingutText: '🌱'.repeat(5000) } }), 'LECTOR_LIMIT');
  assert.equal(connexio({ instantania: { ...instantania, contingutText: '🌱'.repeat(1000) } }).instantania.contingutText.length, 2000);
});

test('rutes segures: HTTPS extern i ruta Unicode interna sense credencials ni traversals', () => {
  for (const route of ['/mur/font-del-café', 'https://example.invalid/rss/article?lang=ca'])
    assert.equal(connexio({ origen: { ...origen, ruta: route } }).origen.ruta, route);
  for (const route of ['javascript:alert(1)', '//example.invalid', '/mur/../privat', '/mur/%2e%2e/privat',
    '/mur/%2fprivat', '/mur/%5cprivat', '/mur/%00', '/mur/%zz', 'https://usuari:clau@example.invalid/x'])
    assertCodi(() => connexio({ origen: { ...origen, ruta: route } }), 'LECTOR_RUTA');
});

test('lectura viva retorna la versió nova i manté l’origen immutable', async () => {
  const current = connexio(); let request;
  const result = await resolConnexioLectorRss(current, { lligOriginal: (source, options) => {
    request = { source, options }; return viu({ ...instantania, contingutText: 'Versió 2', revisio: '2' });
  } });
  assert.equal(result.estat, 'viu'); assert.equal(result.lectura.revisio, '2');
  assert.deepEqual(result.connexio.origen, current.origen); assert.equal(current.instantania.revisio, '1');
  assert.equal(request.source.item_id, 'nota-1'); assert.ok(request.options.signal instanceof AbortSignal);
  assert.equal(Object.isFrozen(request.source), true); assert.equal(Object.isFrozen(result.lectura), true);
});

test('fallada de transport i no-disponible retornen la instantània determinista', async () => {
  const current = connexio();
  for (const lligOriginal of [() => { throw new Error('sense xarxa'); }, () => Promise.reject(new Error('503')),
    () => ({ estat: 'no-disponible' })]) {
    const result = await resolConnexioLectorRss(current, { lligOriginal });
    assert.equal(result.estat, 'cau'); assert.deepEqual(result.lectura, instantania);
    assert.deepEqual(result.connexio, current);
  }
  const offline = await resolConnexioLectorRss(current);
  assert.equal(offline.motiu, 'sense-transport'); assert.deepEqual(offline.lectura, instantania);
});

test('sense instantània la fallada explicita sense-cau i no inventa contingut', async () => {
  const result = await resolConnexioLectorRss(connexio({ instantania: null }));
  assert.equal(result.estat, 'sense-cau'); assert.equal(result.lectura, null);
});

test('timeout acotat allibera la lectura i avorta el transport penjat', async () => {
  let transportSignal;
  const result = await resolConnexioLectorRss(connexio(), { timeoutMs: 10, lligOriginal: (_, options) => {
    transportSignal = options.signal; return new Promise(() => {});
  } });
  assert.equal(result.estat, 'cau'); assert.equal(result.motiu, 'temps-esgotat'); assert.equal(transportSignal.aborted, true);
});

test('la resposta tardana posterior al timeout no muta el cau ni l’origen', async () => {
  let finish; const current = connexio();
  const result = await resolConnexioLectorRss(current, { timeoutMs: 5,
    lligOriginal: () => new Promise(resolve => { finish = resolve; }) });
  finish(viu({ ...instantania, revisio: 'tardana' })); await Promise.resolve();
  assert.equal(result.lectura.revisio, '1'); assert.equal(current.instantania.revisio, '1');
});

test('cancel·lar per canvi de sessió propaga l’error i no torna dades privades', async () => {
  const control = new AbortController(); let transportSignal;
  const pending = resolConnexioLectorRss(connexio(), { signal: control.signal, lligOriginal: (_, options) => {
    transportSignal = options.signal; return new Promise(() => {});
  } });
  await Promise.resolve(); const reason = new Error('sessio-canviada'); control.abort(reason);
  await assert.rejects(pending, value => value === reason); assert.equal(transportSignal.aborted, true);
  let calls = 0;
  await assert.rejects(resolConnexioLectorRss(connexio(), { signal: control.signal, lligOriginal: () => { calls++; } }), value => value === reason);
  assert.equal(calls, 0);
});

for (const estat of ['retirat', 'absent', 'prohibit']) test(`estat remot ${estat}: invalida la còpia i conserva la baixa mentre es reté`, async () => {
  const result = await resolConnexioLectorRss(connexio(), { lligOriginal: () => ({ estat }) });
  assert.equal(result.estat, 'retirat'); assert.equal(result.lectura, null); assert.equal(result.connexio.instantania, null);
  let calls = 0;
  const retry = await resolConnexioLectorRss(result.connexio, { lligOriginal: () => { calls++; return viu(instantania); } });
  assert.equal(calls, 0); assert.equal(retry.estat, 'retirat'); assert.equal(retry.lectura, null);
  assertCodi(() => derivaEsborranyPropi(result.connexio), 'LECTOR_DRETS_RESERVATS');
});

test('origen remot incompatible mai reassigna autoria, id, ruta, copyright o llicència', async () => {
  for (const key of ['autorId', 'autorNom', 'item_id', 'sectionId', 'ruta', 'copyright']) {
    const other = { ...origen, [key]: key === 'ruta' ? '/altra' : 'altre' };
    const result = await resolConnexioLectorRss(connexio(), { lligOriginal: () => ({ estat: 'viu', origen: other, instantania }) });
    assert.equal(result.estat, 'cau'); assert.equal(result.motiu, 'origen-incompatible'); assert.deepEqual(result.connexio.origen, origen);
  }
});

test('payload remot defectuós no substituïx una instantània vàlida', async () => {
  for (const response of [null, [], { estat: 'inventat' }, { estat: 'viu', origen, instantania: null },
    { estat: 'viu', origen, instantania: { ...instantania, titol: { a: 1 } } }]) {
    const result = await resolConnexioLectorRss(connexio(), { lligOriginal: () => response });
    assert.equal(result.estat, 'cau'); assert.equal(result.motiu, 'resposta-invalida'); assert.equal(result.lectura.revisio, '1');
  }
});

test('drets absents naixen reservats i qualsevol reserva bloqueja derivació', async () => {
  const noDrets = { ...origen }; delete noDrets.teDretsReservats;
  assert.equal(connexio({ origen: noDrets }).origen.teDretsReservats, true);
  for (const current of [connexio({ origen: { ...origen, teDretsReservats: true } }),
    connexio({ instantania: { ...instantania, teDretsReservats: true } }),
    connexio({ origen: { ...origen, llicencia: 'desconeguda' } })])
    assertCodi(() => derivaEsborranyPropi(current), 'LECTOR_DRETS_RESERVATS');
  const nowReserved = await resolConnexioLectorRss(connexio(), { lligOriginal: () => viu({ ...instantania, teDretsReservats: true }) });
  assert.equal(nowReserved.estat, 'viu'); assertCodi(() => derivaEsborranyPropi(nowReserved.connexio), 'LECTOR_DRETS_RESERVATS');
});

test('derivació explícita crea un altre tipus privat amb citació, sense resignar l’original', () => {
  const original = connexio(); const draft = derivaEsborranyPropi(original);
  assert.equal(draft.tipus, 'esborrany-propi'); assert.equal(draft.publicat, false);
  assert.equal(draft.propietariId, 'lector-1'); assert.deepEqual(draft.citacions, [origen]);
  assert.equal(Object.hasOwn(draft, 'autorId'), false); assert.equal(Object.hasOwn(draft, 'origen'), false);
  assert.deepEqual(original.origen, origen); assert.equal(original.editable, false);
  assertCodi(() => creaConnexioLectorRss({ ...dades(), ...draft }), 'LECTOR_ESQUEMA');
});

test('cache personal: refusar identitats barrejades, ids duplicats i reassignació d’origen', () => {
  const empty = creaCauConnexionsLectorRss('lector-1'); const saved = desaConnexioLectorRss(empty, connexio());
  assert.deepEqual(empty.connexions, []); assert.equal(saved.connexions.length, 1);
  assertCodi(() => desaConnexioLectorRss(saved, connexio({ propietariId: 'lector-2' })), 'LECTOR_PROPIETARI');
  assertCodi(() => desaConnexioLectorRss(saved, connexio({ origen: { ...origen, autorId: 'lector-1' } })), 'LECTOR_ORIGEN');
  assertCodi(() => desaConnexioLectorRss({ ...saved, connexions: [connexio(), connexio()] }, connexio()), 'LECTOR_PROPIETARI');
  assertCodi(() => desaConnexioLectorRss({ ...saved, connexions: [connexio({ propietariId: 'altre' })] }, connexio()), 'LECTOR_PROPIETARI');
});

test('guardar dos ids de la mateixa publicació no duplica la instantània', () => {
  let cache = desaConnexioLectorRss(creaCauConnexionsLectorRss('lector-1'), connexio());
  cache = desaConnexioLectorRss(cache, connexio({ id: 'altre-id', classificacio: { carpetes: ['Nova'] } }));
  assert.equal(cache.connexions.length, 1); assert.equal(cache.connexions[0].id, 'altre-id');
  assert.deepEqual(cache.connexions[0].classificacio.carpetes, ['Nova']);
});

test('cau amb baixa coneguda rebutja còpies antigues amb id igual o diferent', () => {
  const retired = connexio({ estat: 'retirada' });
  const cache = desaConnexioLectorRss(creaCauConnexionsLectorRss('lector-1'), retired);
  for (const id of ['connexio-1', 'nou-id']) assertCodi(() => desaConnexioLectorRss(cache, connexio({ id })), 'LECTOR_RETIRADA');
});

test('sostre de 128 connexions i desallotjament FIFO determinista', () => {
  let cache = creaCauConnexionsLectorRss('lector-1');
  for (let i = 0; i < 130; i++) cache = desaConnexioLectorRss(cache, connexio({ id: `c-${i}`, origen: { ...origen, item_id: `i-${i}` } }));
  assert.equal(cache.connexions.length, 128); assert.equal(cache.connexions[0].id, 'c-2');
  assert.equal(cache.connexions.at(-1).id, 'c-129');
  const replay = JSON.parse(JSON.stringify(cache));
  assert.deepEqual(desaConnexioLectorRss(replay, replay.connexions.at(-1)), cache);
});

test('sostre agregat d’un MiB encara que totes les instantànies siguen vàlides', () => {
  let cache = creaCauConnexionsLectorRss('lector-1');
  for (let i = 0; i < 128; i++) cache = desaConnexioLectorRss(cache, connexio({ id: `c-${i}`,
    origen: { ...origen, item_id: `i-${i}` }, instantania: { ...instantania, contingutText: 'a'.repeat(12000) } }));
  assert.ok(Buffer.byteLength(JSON.stringify(cache)) <= LIMITS_CONNEXIONS_LECTOR_RSS.bytesCau);
  assert.ok(cache.connexions.length < 128); assert.equal(cache.connexions.at(-1).id, 'c-127');
});

test('rehidratar descarta toJSON desconegut i refusa esquema/versions incompatibles', () => {
  const cache = { ...creaCauConnexionsLectorRss('lector-1'), toJSON() { throw new Error('No executar'); } };
  assert.equal(desaConnexioLectorRss(cache, connexio()).connexions.length, 1);
  assertCodi(() => desaConnexioLectorRss({ ...cache, versio: 2 }, connexio()), 'LECTOR_ESQUEMA');
  for (const value of [{ versio: 2 }, { tipus: 'nota' }, { editable: true }])
    assertCodi(() => connexio(value), 'LECTOR_ESQUEMA');
});

test('contracte i dependències: transport/persistència explícits i cap React, DOM o proveïdor', async () => {
  assert.equal(CONTRACTE_CONNEXIONS_LECTOR_RSS.persistencia, 'injectada');
  const source = await readFile(new URL('./fixtures/contracts/connexionsLectorRss.js', import.meta.url), 'utf8');
  assert.equal(/^import\s/m.test(source), false);
  assert.equal(/\b(?:document|window|localStorage|indexedDB|fetch)\s*\./u.test(source), false);
});

test('revisió adversarial: drets nous a origen bloquegen derivació sense mutar atribució', async () => {
  const original = connexio();
  for (const restrictive of [{ ...origen, teDretsReservats: true }, { ...origen, llicencia: 'All rights reserved' }]) {
    const result = await resolConnexioLectorRss(original, { lligOriginal: () => ({ estat: 'viu',
      origen: restrictive, instantania: { ...instantania, revisio: 'nova-reservada', teDretsReservats: true } }) });
    assert.equal(result.estat, 'viu'); assert.equal(result.motiu, 'drets-mes-restrictius');
    assert.equal(result.lectura.revisio, 'nova-reservada');
    assert.equal(result.connexio.dretsVigentsReservats, true);
    assert.deepEqual(result.connexio.origen, origen);
    assertCodi(() => derivaEsborranyPropi(result.connexio), 'LECTOR_DRETS_RESERVATS');
    const cache = desaConnexioLectorRss(creaCauConnexionsLectorRss('lector-1'), result.connexio);
    assertCodi(() => desaConnexioLectorRss(cache, original), 'LECTOR_DRETS_RESERVATS');
    assertCodi(() => desaConnexioLectorRss(cache, connexio({ id: 'id-nou' })), 'LECTOR_DRETS_RESERVATS');
    const offline = await resolConnexioLectorRss(cache.connexions[0]);
    assertCodi(() => derivaEsborranyPropi(offline.connexio), 'LECTOR_DRETS_RESERVATS');
    const replay = await resolConnexioLectorRss(offline.connexio, { lligOriginal: () => viu(instantania) });
    assertCodi(() => derivaEsborranyPropi(replay.connexio), 'LECTOR_DRETS_RESERVATS');
  }
});

test('revisió adversarial: snapshot reservat activa restricció sticky i refusa replay antic', async () => {
  const original = connexio();
  const result = await resolConnexioLectorRss(original, { lligOriginal: () => viu({ ...instantania, teDretsReservats: true }) });
  assert.equal(result.connexio.dretsVigentsReservats, true);
  const cache = desaConnexioLectorRss(creaCauConnexionsLectorRss('lector-1'), result.connexio);
  for (const id of ['connexio-1', 'id-nou'])
    assertCodi(() => desaConnexioLectorRss(cache, connexio({ id })), 'LECTOR_DRETS_RESERVATS');
  assert.equal(connexio({ instantania: { ...instantania, teDretsReservats: true } }).dretsVigentsReservats, true);
});
