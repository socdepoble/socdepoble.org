import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../app/contexts/RouterContext';

vi.mock('../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../config/assetResolver', () => ({ resolveAsset: (uri) => uri }));
vi.mock('../components/PedraSeca/hooks/useAccions.js', async (importOriginal) => ({
  ...(await importOriginal()),
  useAccions: () => ({}),
}));

import NotFoundPage from './NotFoundPage.jsx';
import { UniversalPage } from '../components/universal/UniversalPage';

afterEach(cleanup);

const llig = (fitxer) => readFileSync(resolve(process.cwd(), fitxer), 'utf8');
const blocKit = () => {
  const css = llig('src/css/components.css');
  return css.slice(css.indexOf('/* KIT_G10'));
};

/* Gauntlet T22 F4 · Les regles del bloc KIT_G10, sense comentaris: la llista de
   selectors (partida per les comes de primer nivell), el cos i les at-rules que
   l'emboliquen, en l'ordre del fitxer. */
function regles(text) {
  const net = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const parteix = (llista) => {
    const trossos = [];
    let fondaria = 0;
    let ini = 0;
    for (let i = 0; i < llista.length; i += 1) {
      if (llista[i] === '(') fondaria += 1;
      else if (llista[i] === ')') fondaria -= 1;
      else if (llista[i] === ',' && fondaria === 0) { trossos.push(llista.slice(ini, i).trim()); ini = i + 1; }
    }
    return [...trossos, llista.slice(ini).trim()];
  };
  const eixida = [];
  const pila = [];
  let ini = 0;
  for (let i = 0; i < net.length; i += 1) {
    if (net[i] === '{') {
      const preludi = net.slice(ini, i).trim().replace(/\s+/g, ' ');
      if (preludi.startsWith('@')) {
        pila.push(preludi);
        ini = i + 1;
      } else {
        const fi = net.indexOf('}', i);
        eixida.push({ selectors: parteix(preludi), cos: net.slice(i + 1, fi).trim(), context: [...pila] });
        i = fi;
        ini = fi + 1;
      }
    } else if (net[i] === '}') {
      pila.pop();
      ini = i + 1;
    }
  }
  return eixida;
}

/* Gauntlet T22 F1 · Especificitat (a, b, c) d'un selector sense :is(), :where()
   ni :has() (els del KIT_G10 no en porten): :not(x) compta com x. */
function especificitat(selector) {
  expect(selector).not.toMatch(/:(?:is|where|has|matches)\(/);
  const s = selector.replace(/:not\(([^()]*)\)/g, ' $1 ').replace(/[>+~]/g, ' ');
  const ids = (s.match(/#[\w-]+/g) ?? []).length;
  const classes = (s.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):(?!:)[\w-]+/g) ?? []).length;
  const tipus = (s.match(/(?:^|\s)[a-z][\w-]*/gi) ?? []).length + (s.match(/::[\w-]+/g) ?? []).length;
  return [ids, classes, tipus];
}
const compara = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const maxima = (selectors) => selectors.map(especificitat).sort(compara).at(-1);

/* Gauntlet T22 VOC-G10 · L'excepció dels feeds, al full diferit del taulell:
   la capçalera torna al coixí de header.page-title (layout.css, capa legacy). */
const excepcioFeed = () => {
  const excepcio = regles(llig('src/css/diferit-taulell-feed.css')).find((r) => r.cos === 'padding-top: revert-layer;');
  expect(excepcio).toBeTruthy();
  expect(excepcio.context).toEqual(['@layer components']);
  return excepcio;
};
/* Les dues hi casen i l'excepció té més especificitat que el respir: guanya
   siga quin siga l'ordre d'adopció del full diferit. */
const guanyaAlRespir = (capcalera, respir, excepcio) => {
  const rivals = respir.selectors.filter((s) => capcalera.matches(s));
  const propis = excepcio.selectors.filter((s) => capcalera.matches(s));
  return rivals.length > 0 && propis.length > 0 && compara(maxima(propis), maxima(rivals)) > 0;
};

const munta404 = () => render(
  <MemoryRouter rutaInicial="/media">
    <NotFoundPage />
  </MemoryRouter>
);

describe('KIT_G10 · Capçalera 404 i pàgines sense portada (.hero-image)', () => {
  test('NotFoundPage rendera bar-blue -> bar-orange -> header.page-title sense .hero-image i amb logotip', () => {
    const { container } = munta404();
    const cont = container.querySelector('.sdp-universal-page-container');
    expect(cont).not.toBeNull();
    expect(cont.classList.contains('sdp-universal-page-container--feed')).toBe(false);
    expect(cont.querySelector('.hero-image')).toBeNull();

    const fills = [...cont.children].map((el) => `${el.tagName}.${el.className.split(/\s+/)[0]}`);
    expect(fills.slice(0, 3)).toEqual(['HEADER.bar-blue', 'SECTION.bar-orange', 'HEADER.page-title']);
    expect(cont.querySelector('header.page-title .page-title-logo')).not.toBeNull();
  });

  test('src/css/components.css definix el respir superior --sdp-space-10 dins @layer components sense :has() ni px literals', () => {
    const bloc = blocKit();
    expect(bloc).toContain('@layer components');
    expect(bloc).toContain('header.bar-blue + section.bar-orange + header.page-title');
    expect(bloc).toContain('padding-top: var(--sdp-space-10);');
    expect(bloc).not.toContain(':has(');
    /* Gauntlet T22 F1 · La condició del @media és la de P0-125c (modules.css),
       no cap literal de declaració. */
    expect(bloc.replace(/@media[^{]*\{/g, '')).not.toMatch(/\d+px/);
  });

  /* Gauntlet T22 F4 · L'abast, amb el selector real: la 404 sí; el feed i la
     portada, no. Gauntlet T22 VOC-G10 · El feed en queda fora pel seu full
     diferit (diferit-taulell-feed.css), que guanya al KIT per especificitat. */
  test('el selector real del KIT_G10 casa amb la capçalera de la 404; un feed el perd davant del seu full diferit i una portada no hi casa', () => {
    const [respir] = regles(blocKit());
    expect(respir.context).toEqual(['@layer components']);
    expect(respir.cos).toBe('padding-top: var(--sdp-space-10);');
    const selector = respir.selectors.join(', ');
    const excepcio = excepcioFeed();

    const { container } = munta404();
    const cont = container.querySelector('.sdp-universal-page-container');
    const capcalera = cont.querySelector(':scope > header.page-title');
    expect(capcalera.matches(selector)).toBe(true);
    expect(excepcio.selectors.some((s) => capcalera.matches(s))).toBe(false);

    cont.classList.add('sdp-universal-page-container--feed');
    expect(guanyaAlRespir(capcalera, respir, excepcio)).toBe(true);
    cont.classList.remove('sdp-universal-page-container--feed');

    const portada = document.createElement('div');
    portada.className = 'hero-image';
    cont.insertBefore(portada, capcalera);
    expect(capcalera.matches(selector)).toBe(false);
    portada.remove();

    /* Sense barra blava (chrome 'page'), la segona branca del selector. */
    cont.querySelector(':scope > header.bar-blue').remove();
    cont.classList.add('sdp-universal-page-container--sense-blava');
    expect(capcalera.matches(selector)).toBe(true);
    expect(excepcio.selectors.some((s) => capcalera.matches(s))).toBe(false);
  });

  /* Gauntlet T22 VOC-G10 · El nucli no nomena la classe que només declara el
     full diferit del taulell (tractor-vocabulari, V4): l'excepció dels feeds
     hi viatja. Amb el DOM de veres de chrome 'feed' (sempre amb barra blava):
     sense portada, l'excepció guanya al respir; amb portada, cap no hi casa. */
  test('un feed de veres, amb portada o sense, es queda sense el respir del KIT_G10 i el nucli no nomena la seua classe', () => {
    expect(llig('src/css/components.css').replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('sdp-universal-page-container--feed');
    const [respir] = regles(blocKit());
    const excepcio = excepcioFeed();
    for (const portada of [false, true]) {
      const { container } = render(
        <MemoryRouter rutaInicial="/mercat">
          <UniversalPage title="Mercat" chrome="feed" showLogos traduccio={false}
            {...(portada ? { heroImage: '/assets/portada.png', heroWidth: 4, heroHeight: 3 } : null)}>
            <div className="content-wrapper" />
          </UniversalPage>
        </MemoryRouter>
      );
      const cont = container.querySelector('.sdp-universal-page-container');
      expect(cont.classList.contains('sdp-universal-page-container--feed'), String(portada)).toBe(true);
      expect(cont.classList.contains('sdp-universal-page-container--sense-blava'), String(portada)).toBe(false);
      const capcalera = cont.querySelector(':scope > header.page-title');
      if (portada) {
        expect(cont.querySelector(':scope > .hero-image')).not.toBeNull();
        expect(respir.selectors.some((s) => capcalera.matches(s))).toBe(false);
        expect(excepcio.selectors.some((s) => capcalera.matches(s))).toBe(false);
      } else {
        expect(guanyaAlRespir(capcalera, respir, excepcio)).toBe(true);
      }
      cleanup();
    }
  });

  /* Gauntlet T22 F1 · /registre (OnboardingSection) a ≤640 px: la compactació de
     P0-125c (ordre del Mestre R32.8) guanya al respir; a l'escriptori, el G10. */
  test('al mòbil, l’alta conserva la capçalera compacta de P0-125c: guanya al respir per especificitat i ordre', () => {
    expect(especificitat('header.page-title:not(#x) > a:first-child::before')).toEqual([1, 2, 3]);
    const totes = regles(blocKit());
    const respir = totes[0];
    const compacta = totes.find((r) => r.context.length === 2 && r.selectors.every((s) => s.includes('sdp-universal-page-container--onboarding')));
    expect(compacta).toBeTruthy();
    expect(totes.indexOf(compacta)).toBeGreaterThan(totes.indexOf(respir));

    /* El mateix @media i el mateix valor que P0-125c a modules.css. */
    const modules = llig('src/css/modules.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const p0125c = modules.match(/(@media \(max-width: 640px\)) \{\s*\.sdp-universal-page-container--onboarding > \.page-title \{([^}]*)\}/);
    expect(p0125c).not.toBeNull();
    const valor = p0125c[2].match(/padding-block:\s*([^;]+);/)[1].trim();
    expect(compacta.context).toEqual(['@layer components', p0125c[1]]);
    expect(compacta.cos).toBe(`padding-top: ${valor};`);

    for (const chrome of ['system', 'page']) {
      const { container } = render(
        <MemoryRouter rutaInicial="/registre">
          <UniversalPage title="Benvinguda al Mas Electrònic" showLogos chrome={chrome}
            className="sdp-universal-page-container--onboarding" traduccio={false}>
            <div className="content-wrapper onboarding-vista" />
          </UniversalPage>
        </MemoryRouter>
      );
      const capcalera = container.querySelector('.sdp-universal-page-container--onboarding > header.page-title');
      const rivals = respir.selectors.filter((s) => capcalera.matches(s));
      const guanyadors = compacta.selectors.filter((s) => capcalera.matches(s));
      expect(rivals.length, chrome).toBeGreaterThan(0);
      expect(guanyadors.length, chrome).toBeGreaterThan(0);
      expect(compara(maxima(guanyadors), maxima(rivals)), chrome).toBeGreaterThanOrEqual(0);
      cleanup();
    }

    /* Només l'alta: la 404 es queda amb el respir també al mòbil. */
    const { container } = munta404();
    const capcalera404 = container.querySelector('.sdp-universal-page-container > header.page-title');
    expect(compacta.selectors.some((s) => capcalera404.matches(s))).toBe(false);
  });
});
