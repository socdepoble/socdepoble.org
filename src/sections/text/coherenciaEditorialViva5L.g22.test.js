// @vitest-environment node
import { describe, expect, test } from 'vitest';
import ca from '../../config/idiomes/ca.js';
import es from '../../config/idiomes/es.js';
import en from '../../config/idiomes/en.js';
import eu from '../../config/idiomes/eu.js';
import gl from '../../config/idiomes/gl.js';
import { PAGE_COPY } from './pageContent.js';
import { localitzaPagina } from './pageContent.r10.js';

const LANGS = ['ca', 'es', 'en', 'eu', 'gl'];
const DICS = { ca, es, en, eu, gl };
const RUTES_SISTEMA = ['projecte', 'constitucio', 'anima', 'roadmap', 'node-zero', 'fediversity', 'versions', 'descarregues', 'legal'];
const FRONTISSA_LEGACY_IAIA_MARIA_KEYS = new Set(['node-zero', 'fediversity']);
const MARCADORS_DIVERGENTS = new Set(['section.traduir.traduint']);
const placeholdersDe = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('KIT_G22 · Coherència Editorial Viva en les 5 llengües (ca/es/en/eu/gl)', () => {
  test.each(RUTES_SISTEMA)('la pàgina /%s manté les 5 llengües sense qwen3 ni camps buits', (key) => {
    expect(PAGE_COPY[key]).toBeTruthy();
    for (const lang of LANGS) {
      const loc = localitzaPagina(PAGE_COPY[key], lang, key);
      const textPla = `${loc.title || ''}\n${loc.subtitle || ''}\n${loc.lead || ''}\n${loc.html || ''}`
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      expect(String(loc.title || '').trim().length, `${key}.${lang}.title`).toBeGreaterThan(0);
      expect(String(loc.html || '').trim().length, `${key}.${lang}.html`).toBeGreaterThan(20);
      expect(textPla, `${key}.${lang} qwen3`).not.toMatch(/\bqwen3(?::[a-z0-9._-]+)?\b/i);

      if (!FRONTISSA_LEGACY_IAIA_MARIA_KEYS.has(key)) {
        expect(textPla, `${key}.${lang} iaia-maria`).not.toMatch(/\biaia(?:-maria)?:latest\b/i);
      }
      if (key === 'roadmap' || key === 'legal') {
        expect(loc.contentLanguage ?? 'ca').toBe('ca');
      } else {
        expect(loc.contentLanguage ?? 'ca').toBe(lang);
      }
    }
  });

  test('les mencions heretades iaia-maria:latest dins Frontissa no superen el topall congelat (<= 6)', () => {
    let total = 0;
    for (const key of Object.keys(PAGE_COPY)) {
      for (const lang of LANGS) {
        const loc = localitzaPagina(PAGE_COPY[key], lang, key);
        const textPla = `${loc.title || ''}\n${loc.subtitle || ''}\n${loc.lead || ''}\n${loc.html || ''}`;
        const hits = textPla.match(/\biaia(?:-maria)?:latest\b/gi) || [];
        total += hits.length;
      }
    }
    expect(total).toBeLessThanOrEqual(6);
  });

  test('els diccionaris ca/es/en/eu/gl tenen paritat 5L exacta (0/0), placeholders alineats i 0 models prohibits', () => {
    const keysCa = Object.keys(ca).sort();
    expect(keysCa.length).toBeGreaterThan(4000);

    for (const lang of LANGS) {
      const dic = DICS[lang];
      expect(Object.keys(dic).sort()).toEqual(keysCa);
      for (const k of keysCa) {
        const val = String(dic[k] ?? '');
        expect(val.trim().length, `${lang}.${k}`).toBeGreaterThan(0);
        expect(val, `${lang}.${k} model prohibit`).not.toMatch(/\b(?:qwen3|iaia-maria:latest|iaia:latest)\b/i);
        if (lang !== 'ca' && !MARCADORS_DIVERGENTS.has(k)) {
          expect(placeholdersDe(val), `${lang}.${k} placeholders`).toEqual(placeholdersDe(ca[k]));
        }
      }
    }
  });
});
