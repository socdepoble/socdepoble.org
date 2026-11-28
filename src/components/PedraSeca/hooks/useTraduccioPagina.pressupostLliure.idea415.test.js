/**
 * IDEA-415 (v1.2.28) · El basc i l'alemany passen per MyMemory (4500 caràcters
 * al dia, sense clau ni correu). Quan la pàgina no hi cap, l'avís ho diu clar
 * en les cinc llengües, en lloc del «massa llarga» o el «límit» genèrics.
 * Gauntlet v1.2.28 · Quan el que s'ha esgotat és la quota de hui (403/429,
 * quotaFinished, la pausa fins a les 00:00 UTC o el que queda del comptador),
 * l'avís no parla de la mida de la pàgina: diu que es torne a provar demà.
 */
import { beforeEach, expect, test } from 'vitest';
import { PARELLS_AVIS_TRADUCCIO, parellDError } from './useTraduccioPagina.js';
import { CODI_TRADUCCIO, ErrorTraductor, tradueixTot } from '../../../data/traductor.js';
import { MYMEMORY, buidaSessioLliure, creaTraductorApertium } from '../../../data/traductorLliure.js';
import CA from '../../../config/idiomes/ca.js';
import ES from '../../../config/idiomes/es.js';
import EN from '../../../config/idiomes/en.js';
import EU from '../../../config/idiomes/eu.js';
import GL from '../../../config/idiomes/gl.js';

const CLAU = 'section.traduir.avis.pressupostLliure';
const CLAU_HUI = 'section.traduir.avis.pressupostLliureHui';
const DICCIONARIS = [ES, EN, EU, GL];

const errorDe = (promesa) => promesa.then(() => null, (error) => error);

beforeEach(() => buidaSessioLliure());

test('la pàgina que no cap mai porta l’avís propi; la resta d’errors, el de sempre', () => {
  const massaLlarga = Object.assign(new ErrorTraductor(CODI_TRADUCCIO.MASSA_LLARGA), { pressupostLliure: 'mymemory-diari' });
  expect(parellDError(massaLlarga)).toBe(PARELLS_AVIS_TRADUCCIO.pressupostLliure);
  expect(parellDError(new ErrorTraductor(CODI_TRADUCCIO.MASSA_LLARGA))).toBe(PARELLS_AVIS_TRADUCCIO.massaLlarga);
  expect(parellDError(new ErrorTraductor(CODI_TRADUCCIO.SERVIDOR, { status: 429, codiServidor: 'sdp_traduccio_limit' }))).toBe(PARELLS_AVIS_TRADUCCIO.limit);
});

test('Gauntlet · la quota de hui de MyMemory no diu «esta pàgina no hi cap»: diu que es torne a provar demà', () => {
  const limit = Object.assign(new ErrorTraductor(CODI_TRADUCCIO.SERVIDOR, { status: 429, codiServidor: 'sdp_traduccio_limit' }), { pressupostLliure: 'mymemory-diari' });
  const parell = parellDError(limit);
  expect(parell).not.toBe(PARELLS_AVIS_TRADUCCIO.pressupostLliure);
  expect(parell).toBe(PARELLS_AVIS_TRADUCCIO.pressupostLliureHui);
  expect(parell[1]).not.toMatch(/no hi cap|pàgina/);
  expect(parell[1]).toMatch(/demà/);
});

/* De punta a punta, amb el transport lliure real i un MyMemory fals: un text de
   3 caràcters amb la quota esgotada no és «una pàgina que no hi cap». */
test('Gauntlet · amb el transport real: quotaFinished i la pausa donen l’avís de hui; 2×2300 caràcters, el de la pàgina', async () => {
  const fetch = async (url) => {
    if (!String(url).startsWith(`${MYMEMORY}?`)) throw new TypeError('cap Apertium en esta prova');
    return { status: 200, ok: true, json: async () => ({ quotaFinished: true, responseData: { translatedText: 'x' }, responseStatus: 200 }) };
  };
  const traductor = creaTraductorApertium({ fetch, ara: () => 0 });
  const quota = await errorDe(traductor.tradueix(['Bon dia'], 'DE'));
  expect(parellDError(quota)[0]).toBe(CLAU_HUI);
  // En pausa fins a les 00:00 UTC, sense cap crida.
  const pausa = await errorDe(traductor.tradueix(['Nit'], 'EU'));
  expect(parellDError(pausa)[0]).toBe(CLAU_HUI);

  buidaSessioLliure();
  const llarga = await errorDe(tradueixTot(creaTraductorApertium({ fetch, ara: () => 0 }), ['a'.repeat(2300), 'b'.repeat(2300)], 'EU'));
  expect(parellDError(llarga)[0]).toBe(CLAU);
});

test('els dos avisos són en les cinc llengües i la reserva valenciana és la del diccionari', () => {
  const [clau, reserva] = PARELLS_AVIS_TRADUCCIO.pressupostLliure;
  expect(clau).toBe(CLAU);
  expect(CA[CLAU]).toBe(reserva);
  for (const diccionari of DICCIONARIS) {
    expect(typeof diccionari[CLAU]).toBe('string');
    expect(diccionari[CLAU]).not.toBe(reserva);
    expect(diccionari[CLAU]).toMatch(/4[.,]500/);
  }
  const [clauHui, reservaHui] = PARELLS_AVIS_TRADUCCIO.pressupostLliureHui;
  expect(clauHui).toBe(CLAU_HUI);
  expect(CA[CLAU_HUI]).toBe(reservaHui);
  for (const diccionari of DICCIONARIS) {
    expect(typeof diccionari[CLAU_HUI]).toBe('string');
    expect(diccionari[CLAU_HUI]).not.toBe(reservaHui);
    expect(diccionari[CLAU_HUI]).not.toBe(diccionari[CLAU]);
  }
});
