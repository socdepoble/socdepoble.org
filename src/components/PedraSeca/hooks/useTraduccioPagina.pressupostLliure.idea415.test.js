/**
 * IDEA-415 (v1.2.28) · El basc i l'alemany passen per MyMemory (4500 caràcters
 * al dia, sense clau ni correu). Quan la pàgina no hi cap, l'avís ho diu clar
 * en les cinc llengües, en lloc del «massa llarga» o el «límit» genèrics.
 */
import { expect, test } from 'vitest';
import { PARELLS_AVIS_TRADUCCIO, parellDError } from './useTraduccioPagina.js';
import { CODI_TRADUCCIO, ErrorTraductor } from '../../../data/traductor.js';
import CA from '../../../config/idiomes/ca.js';
import ES from '../../../config/idiomes/es.js';
import EN from '../../../config/idiomes/en.js';
import EU from '../../../config/idiomes/eu.js';
import GL from '../../../config/idiomes/gl.js';

const CLAU = 'section.traduir.avis.pressupostLliure';

test('l’error del pressupost de MyMemory porta l’avís propi; la resta, el de sempre', () => {
  const massaLlarga = Object.assign(new ErrorTraductor(CODI_TRADUCCIO.MASSA_LLARGA), { pressupostLliure: 'mymemory-diari' });
  const limit = Object.assign(new ErrorTraductor(CODI_TRADUCCIO.SERVIDOR, { status: 429, codiServidor: 'sdp_traduccio_limit' }), { pressupostLliure: 'mymemory-diari' });
  expect(parellDError(massaLlarga)).toBe(PARELLS_AVIS_TRADUCCIO.pressupostLliure);
  expect(parellDError(limit)).toBe(PARELLS_AVIS_TRADUCCIO.pressupostLliure);
  expect(parellDError(new ErrorTraductor(CODI_TRADUCCIO.MASSA_LLARGA))).toBe(PARELLS_AVIS_TRADUCCIO.massaLlarga);
  expect(parellDError(new ErrorTraductor(CODI_TRADUCCIO.SERVIDOR, { status: 429, codiServidor: 'sdp_traduccio_limit' }))).toBe(PARELLS_AVIS_TRADUCCIO.limit);
});

test('l’avís és en les cinc llengües i la reserva valenciana és la del diccionari', () => {
  const [clau, reserva] = PARELLS_AVIS_TRADUCCIO.pressupostLliure;
  expect(clau).toBe(CLAU);
  expect(CA[CLAU]).toBe(reserva);
  for (const diccionari of [ES, EN, EU, GL]) {
    expect(typeof diccionari[CLAU]).toBe('string');
    expect(diccionari[CLAU]).not.toBe(reserva);
    expect(diccionari[CLAU]).toMatch(/4[.,]500/);
  }
});
