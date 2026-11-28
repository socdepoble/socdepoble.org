/* v1.2.28 · Gauntlet C3+C1 (troballa 6, aplicada per l'integrador) · La cau de bloquejos confirmats mai passa
   dels 10 KB síncrons de BOOTSTRAP. Abans, 1.000 claus de persona feien ~47 KB a localStorage. */
import { afterEach, expect, test } from 'vitest';
import { delVal, getVal } from './storage.js';
import {
  CLAU_BLOQUEJOS_AL_DISPOSITIU, LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU, desaBloquejosAlDispositiu, llegeixBloquejosAlDispositiu
} from './bloquejosAlDispositiu.js';

const AMBIT = JSON.stringify(['https://abcdefghijklmnopqrst.supabase.co', '0f0e0d0c-0b0a-4908-8706-050403020100']);
const uuid = (i) => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`;
afterEach(() => delVal(CLAU_BLOQUEJOS_AL_DISPOSITIU));

test('1.000 claus de persona es retallen fins a cabre en 10 KB, i les que hi caben es llegixen', () => {
  const claus = Array.from({ length: 1000 }, (_, i) => `persona:${uuid(i)}`);
  desaBloquejosAlDispositiu(AMBIT, claus);
  const desat = getVal(CLAU_BLOQUEJOS_AL_DISPOSITIU);
  const mida = new TextEncoder().encode(JSON.stringify(desat)).length;
  expect(mida).toBeLessThanOrEqual(LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU);
  expect(mida).toBeLessThanOrEqual(10240);
  expect(desat.claus.length).toBeGreaterThan(150);
  expect(desat.claus.length).toBeLessThan(1000);
  expect(llegeixBloquejosAlDispositiu(AMBIT)).toEqual(desat.claus);
  expect(desat.claus).toEqual([...claus].sort().slice(0, desat.claus.length));
});

test('una llista menuda es desa sencera i igual que abans', () => {
  const claus = ['persona:abc', 'entitat:def', 'publicacio:ghi'];
  desaBloquejosAlDispositiu(AMBIT, claus);
  expect(llegeixBloquejosAlDispositiu(AMBIT)).toEqual([...claus].sort());
});
