/**
 * DeclaracioAccessibilitatEAA.test.jsx — Onada v1.2.28 · kit Gemini T3 (P-AUT-08, EAA)
 *
 * La declaració d'accessibilitat de /legal viu fora de legalContent.js (sense número a l'H4: /legal amaga l'apartat 23):
 *   1. cinc llengües, cap taula, 6–8 negretes per paràgraf (Llei 35) i «servidor de Sóc de Poble» (Llei 32);
 *   2. el valencià diu «esta aplicació» (polida del Node 0, iaia-maria-core §3);
 *   3. compliment declarat parcial, mai total;
 *   4. el component porta l'id de l'àncora a l'embolcall de React i la llengua de la interfície;
 *   5. TextSection el carrega diferit només a /legal, i la política 2.5 segellada no canvia.
 */
import React from 'react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import DeclaracioAccessibilitatEAA, { ID_ANCORA_EAA } from './DeclaracioAccessibilitatEAA.jsx';
import { DECLARACIO_ACCESSIBILITAT_EAA_5L, htmlDeclaracioAccessibilitatEAA } from './declaracioAccessibilitatEAA.js';
import { legalContent } from './legalContent.js';
import CA from '../../config/idiomes/ca.js';
import ES from '../../config/idiomes/es.js';
import EN from '../../config/idiomes/en.js';
import EU from '../../config/idiomes/eu.js';
import GL from '../../config/idiomes/gl.js';

const LLENGUES = ['ca', 'es', 'en', 'eu', 'gl'];
const llig = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');

afterEach(() => cleanup());

describe('EAA · declaració d’accessibilitat de /legal (v1.2.28)', () => {
  test('cinc llengües, cap taula i 6–8 negretes en cada paràgraf', () => {
    expect(Object.keys(DECLARACIO_ACCESSIBILITAT_EAA_5L).sort()).toEqual([...LLENGUES].sort());
    for (const llengua of LLENGUES) {
      const html = DECLARACIO_ACCESSIBILITAT_EAA_5L[llengua];
      expect(html, llengua).not.toMatch(/<table\b/i);
      expect(html, llengua).toMatch(/<h3>/);
      const paragrafs = html.match(/<p>[\s\S]*?<\/p>/g) || [];
      expect(paragrafs.length, llengua).toBeGreaterThanOrEqual(4);
      for (const p of paragrafs) {
        const negretes = (p.match(/<strong>/g) || []).length;
        expect(negretes, `${llengua}: ${p.slice(0, 60)}`).toBeGreaterThanOrEqual(6);
        expect(negretes, `${llengua}: ${p.slice(0, 60)}`).toBeLessThanOrEqual(8);
      }
    }
  });

  test('el valencià diu «esta aplicació» i declara un compliment parcial', () => {
    const ca = DECLARACIO_ACCESSIBILITAT_EAA_5L.ca;
    expect(ca).toContain('esta aplicació és <strong>parcialment conforme</strong>');
    expect(ca).not.toMatch(/\baquest(a|s|es)?\b/);
    expect(ca).toContain('<strong>No declarem un compliment total</strong>');
    expect(ca).toContain('<strong>servidor de Sóc de Poble</strong>');
  });

  /* v1.2.28 · Revisió adversarial (28-11-2026) · Els rètols són els literals dels diccionaris, l'H4 no porta cap número
     (/legal amaga l'apartat 23 i la numeració visible saltaria de 22 a 24), la norma té el mateix nom en cada llengua, la
     Llei 11/2023 hi és al costat del Reial Decret 193/2023 i la UNE-EN 301 549 va amb WCAG 2.1 AA, no amb WCAG 2.2. */
  test('rètols literals dels diccionaris, H4 sense número i base legal precisa en les cinc llengües', () => {
    const DICCIONARIS = { ca: CA, es: ES, en: EN, eu: EU, gl: GL };
    const NOM_DE_LA_NORMA = {
      ca: 'Llei Europea d’Accessibilitat', es: 'Ley Europea de Accesibilidad', en: 'European Accessibility Act',
      eu: 'Irisgarritasunaren Europako Legea', gl: 'Lei Europea de Accesibilidade'
    };
    const LLEI_11_2023 = {
      ca: 'Llei 11/2023, de 8 de maig', es: 'Ley 11/2023, de 8 de mayo', en: 'Law 11/2023 of 8 May',
      eu: 'maiatzaren 8ko 11/2023 Legearekin', gl: 'Lei 11/2023, do 8 de maio'
    };
    for (const llengua of LLENGUES) {
      const html = DECLARACIO_ACCESSIBILITAT_EAA_5L[llengua];
      const pla = html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
      expect(html, llengua).not.toMatch(/<h4>\s*\d/);
      expect(html.match(/<h3>[^<]*<\/h3>/)?.[0], llengua).toContain(`(${NOM_DE_LA_NORMA[llengua]} · EAA)`);
      expect(pla, llengua).toContain(LLEI_11_2023[llengua]);
      expect(pla, llengua).toContain('193/2023');
      expect(pla, llengua).toContain('2019/882');
      expect(pla, llengua).toMatch(/WCAG 2\.1 AA \((?:UNE-)?EN 301 549\)/);
      expect(pla, llengua).not.toMatch(/WCAG 2\.2 (?:Level )?AA/);
      expect(pla, llengua).toContain(DICCIONARIS[llengua]['section.xat.ajustos.contrast.bancal']);
      expect(pla, llengua).toContain(DICCIONARIS[llengua]['page.avisador.titol']);
      expect(pla, llengua).not.toMatch(/Acta Europea|\bAkta\b|Notifier|Abisatzaile|El Avisador|no Avisador/);
      expect(pla, llengua).not.toMatch(/\bdark\b|\bfosc\b|\boscuro\b|\bilun\b|\bescuro\b/i);
    }
  });

  test('una llengua desconeguda torna al valencià', () => {
    expect(htmlDeclaracioAccessibilitatEAA('fr')).toBe(DECLARACIO_ACCESSIBILITAT_EAA_5L.ca);
    expect(htmlDeclaracioAccessibilitatEAA(' ES ')).toBe(DECLARACIO_ACCESSIBILITAT_EAA_5L.es);
  });

  test('el component porta l’àncora a l’embolcall i la llengua de la interfície', () => {
    const { container } = render(<DeclaracioAccessibilitatEAA language="gl" />);
    const seccio = container.querySelector(`section#${ID_ANCORA_EAA}`);
    expect(seccio).not.toBeNull();
    expect(seccio.getAttribute('lang')).toBe('gl');
    expect(seccio.classList.contains('sdp-legal-eaa')).toBe(true);
    const css = llig('src/css/modules.css');
    const regla = css.slice(css.indexOf('.sdp-legal-eaa {'));
    expect(regla.slice(0, regla.indexOf('}'))).toContain('margin-block-start: var(--sdp-space-8);');
    expect(seccio.querySelector('h3')?.textContent).toMatch(/accesibilidade/i);
    expect(seccio.querySelector('a[href^="mailto:socdepoble@socdepoble.org"]')).not.toBeNull();
  });

  test('TextSection el carrega diferit només a /legal i la política 2.5 no canvia', () => {
    const font = llig('src/sections/text/TextSection.jsx');
    expect(font).toContain("lazyRoute(() => import('./DeclaracioAccessibilitatEAA.jsx'))");
    expect(font).toMatch(/pageKey==='legal'\?<BarreraDelTrosAccessori><Suspense fallback=\{null\}><DeclaracioAccessibilitatEAA language=\{language\}\/>/);
    expect(llig('src/sections/text/legalContent.js')).not.toMatch(/declaracioAccessibilitatEAA|DeclaracioAccessibilitatEAA/);
    expect(createHash('sha256').update(legalContent.html, 'utf8').digest('hex')).toBe('ea13f0c4ca8f69ebf8c29035d6f7804d401d48dbdc6e3b5d5fb2b1b975fc1fc7');
  });
});
