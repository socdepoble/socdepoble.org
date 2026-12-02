// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import CA from './idiomes/ca.js';
import ES from './idiomes/es.js';
import EN from './idiomes/en.js';
import EU from './idiomes/eu.js';
import GL from './idiomes/gl.js';
import { TEXTOS_UI_BAR } from '../apps/bar/i18nBar.js';
import { TEXTOS_BUIT_GESTORIA } from '../apps/gestoria/i18nGestoria.js';
import { textosPerfilA11y } from '../sections/profile/i18nPerfilA11y.js';
import { TEXTOS_XAT_V1225 } from '../sections/xat/i18nVistesXatV1225.js';

const LANGS = ['ca', 'es', 'en', 'eu', 'gl'];
const DICS = { ca: CA, es: ES, en: EN, eu: EU, gl: GL };
const MARCADORS_DIVERGENTS = new Set(['section.traduir.traduint']);
const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('KIT_G18 · Paritat 5L (D03) i Purga d’Argot Tècnic Veïnal (D12)', () => {
  test('paritat 0/0 absoluta en claus i {placeholders} entre ca/es/en/eu/gl', () => {
    const keysCa = Object.keys(CA).sort();
    expect(keysCa.length).toBeGreaterThanOrEqual(4193);
    for (const lang of LANGS) {
      const d = DICS[lang];
      expect(Object.keys(d).sort(), `claus ${lang}`).toEqual(keysCa);
      for (const k of keysCa) {
        expect(typeof d[k], `${lang}.${k}`).toBe('string');
        expect(d[k].trim().length, `buit ${lang}.${k}`).toBeGreaterThan(0);
        if (lang !== 'ca' && !MARCADORS_DIVERGENTS.has(k)) {
          expect(placeholders(d[k]), `placeholders ${lang}.${k}`).toEqual(placeholders(CA[k]));
        }
      }
    }
  });

  test('sense argot tècnic visible (build, slug, UUID, Token usage, alpha, opt-in, fallback, cache) als textos veïnals purgats', () => {
    const prohibited = /\b(alpha|build|opt-in|fallback|cache|UUID|slug|Token usage)\b/i;

    for (const lang of LANGS) {
      expect(TEXTOS_UI_BAR[lang].errorFontHistorica).not.toMatch(prohibited);
      expect(TEXTOS_BUIT_GESTORIA[lang].noCompiladaTitol).not.toMatch(prohibited);
      const perfil = textosPerfilA11y({ language: lang });
      expect(perfil.cercar425ArticlesPlaceholder, `perfil.${lang}`).not.toMatch(prohibited);
      expect(TEXTOS_XAT_V1225[lang]['copia.restaura.confirmacioText'], `xat.${lang}`).not.toMatch(prohibited);
    }

    expect(TEXTOS_UI_BAR.ca.errorFontHistorica).toContain('paquet');
    expect(TEXTOS_UI_BAR.en.errorFontHistorica).toContain('package');
    expect(TEXTOS_BUIT_GESTORIA.en.noCompiladaTitol).toBe('Bookkeeping is not in this package');

    const appGestoriaSrc = fs.readFileSync(path.join(process.cwd(), 'src/apps/gestoria/AppGestoria.jsx'), 'utf8');
    expect(appGestoriaSrc).toContain("Bookkeeping is not in this package");
    expect(appGestoriaSrc).not.toContain("Bookkeeping is not in this build");

    expect(EN['section.consola.lead']).toBe('Usage, credits, Matrix receipts and the swarm skill inventory.');
    expect(EN['section.consola.lead']).not.toMatch(prohibited);
  });

  test('qualitat nativa real en gl.js i eu.js sense falsos positius ni regressió de castellanismes/catalanismes', () => {
    expect(GL['veu.reproductor.enDirecte']).toBe('Radio de Poble · En directo');
    expect(GL['common.noResults']).toBe('Sen resultados.');
    expect(GL['section.search.noResults']).toBe('Sen resultados.');
    expect(GL['section.search.buit.titol']).toBe('Sen resultados para «{q}»');
    expect(GL['editor.enquadrament.valorDalt']).toBe('{n} % desde enriba');
    // Gauntlet T24 F2: «General» és el valor de CATEGORIA_GENERAL (classificacio/model.js), una dada que no es
    // tradueix: l'avís l'ha de citar tal qual en les 5 llengües.
    expect(GL['universal.classificacio.valors.avisEsborrarMinim']).toContain('«General»');
    for (const k of Object.keys(GL).filter((x) => x.startsWith('section.multimedia.local.'))) {
      expect(GL[k], `${k} no ha d'usar arquivo per a fitxers digitals`).not.toMatch(/\barquivos?\b/i);
    }
    // Preserva «Arquivo» per a arxius documentals/històrics
    expect(GL['section.multimedia.title']).toBe('Arquivo visual');
    expect(GL['section.notes.archive']).toBe('Arquivo do pobo');

    // Gauntlet T24 F3: «plantilla» de la banda és el personal fix, no un motle («txantiloia»).
    expect(EU['section.comu.banda.vinculacio.plantilla']).toBe('Plantilla');
    expect(EU['section.comu.banda.vinculacio.plantilla']).not.toMatch(/txantiloi/i);
    expect(EU['universal.classificacio.valors.avisEsborrarMinim']).toContain('«General»');
  });
});
