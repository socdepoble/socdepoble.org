import assert from 'node:assert/strict';
import test from 'node:test';
import { BANDERES_DE_CAPACITAT, defineDeLesBanderes } from './banderes-de-capacitat.mjs';

test('la co-publicació només s’activa amb una declaració de desplegament exacta', () => {
  assert.ok(BANDERES_DE_CAPACITAT.includes('VITE_SDP_COPUBLICACIO'));
  for (const valor of [undefined, '', 'true', ' 1', 'yes', '0']) {
    assert.equal(defineDeLesBanderes({ VITE_SDP_COPUBLICACIO: valor })['import.meta.env.VITE_SDP_COPUBLICACIO'], '""');
  }
  assert.equal(defineDeLesBanderes({ VITE_SDP_COPUBLICACIO: '1' })['import.meta.env.VITE_SDP_COPUBLICACIO'], '"1"');
});

/* R24 · CODEX-R24-03 · El consens del joc «D'on parles?» depén de migracions R23 encara no
   aplicades: la seua bandera es plega a un literal en compilar, perquè apagada Rollup deixe fora
   src/data/supabase/consensIsoglosses.js i el paquet no crida cap RPC absent. */
test('el consens d’isoglosses només s’activa amb una declaració de desplegament exacta', () => {
  assert.ok(BANDERES_DE_CAPACITAT.includes('VITE_SDP_CONSENS_ISOGLOSSES'));
  for (const valor of [undefined, '', 'true', ' 1', 'yes', '0']) {
    assert.equal(defineDeLesBanderes({ VITE_SDP_CONSENS_ISOGLOSSES: valor })['import.meta.env.VITE_SDP_CONSENS_ISOGLOSSES'], '""');
  }
  assert.equal(defineDeLesBanderes({ VITE_SDP_CONSENS_ISOGLOSSES: '1' })['import.meta.env.VITE_SDP_CONSENS_ISOGLOSSES'], '"1"');
});

/* v1.2.23 · costura bandera del Mur · La RPC7 del Mur públic (llig_mur_public_v7, migració 20261122160300)
   només es negocia amb VITE_SDP_MUR_VISIBILITAT exactament '1' (src/data/supabase/content.js). La bandera es
   plega a literal en els tres builds; qualsevol altre valor compta com a apagat i deixa la lectura en la RPC6. */
test('la visibilitat del Mur només s’activa amb una declaració de desplegament exacta', () => {
  assert.ok(BANDERES_DE_CAPACITAT.includes('VITE_SDP_MUR_VISIBILITAT'));
  for (const valor of [undefined, '', 'true', ' 1', 'yes', '0']) {
    assert.equal(defineDeLesBanderes({ VITE_SDP_MUR_VISIBILITAT: valor })['import.meta.env.VITE_SDP_MUR_VISIBILITAT'], '""');
  }
  assert.equal(defineDeLesBanderes({ VITE_SDP_MUR_VISIBILITAT: '1' })['import.meta.env.VITE_SDP_MUR_VISIBILITAT'], '"1"');
});

/* v1.2.25 · Costures 8 i 9 · La cerca dins d'una conversa (capacitat xatCerca) depén de 20261125010000, NO aplicada:
   la bandera es plega a literal en compilar i, apagada, Rollup deixa fora src/data/supabase/xatCerca.js. */
test('la cerca dins de la conversa només s’activa amb una declaració de desplegament exacta', () => {
  assert.ok(BANDERES_DE_CAPACITAT.includes('VITE_SDP_XAT_CERCA'));
  for (const valor of [undefined, '', 'true', ' 1', 'yes', '0']) {
    assert.equal(defineDeLesBanderes({ VITE_SDP_XAT_CERCA: valor })['import.meta.env.VITE_SDP_XAT_CERCA'], '""');
  }
  assert.equal(defineDeLesBanderes({ VITE_SDP_XAT_CERCA: '1' })['import.meta.env.VITE_SDP_XAT_CERCA'], '"1"');
});

/* v1.2.28 · Integració C3 (decisió D-C3-3) · El directori públic de persones (capacitat perfilsPublics, contracte
   CX-2) depén de la RPC directori_persones_publiques del kit SQL CX-1, NO aplicada: apagada, Rollup deixa fora
   src/data/supabase/directoriPersones.js i /perfil no fa cap POST que torne 404. */
test('el directori de persones només s’activa amb una declaració de desplegament exacta', () => {
  assert.ok(BANDERES_DE_CAPACITAT.includes('VITE_SDP_DIRECTORI_PERSONES'));
  for (const valor of [undefined, '', 'true', ' 1', 'yes', '0']) {
    assert.equal(defineDeLesBanderes({ VITE_SDP_DIRECTORI_PERSONES: valor })['import.meta.env.VITE_SDP_DIRECTORI_PERSONES'], '""');
  }
  assert.equal(defineDeLesBanderes({ VITE_SDP_DIRECTORI_PERSONES: '1' })['import.meta.env.VITE_SDP_DIRECTORI_PERSONES'], '"1"');
});
