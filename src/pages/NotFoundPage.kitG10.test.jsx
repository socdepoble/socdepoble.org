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
    expect(cont.getAttribute('data-page-chrome')).toBe('system');
    expect(cont.classList.contains('sdp-404-pagina')).toBe(true);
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
    expect(bloc).not.toContain('.sdp-universal-page-container--feed');
    expect(bloc).toContain(':not([data-page-chrome="feed"])');
    expect(bloc).not.toMatch(/\d+px/);
  });

  test('KIT_G12 · modules.css compacta .sdp-404-pagina dins @layer components amb tokens Capa 2 (--sdp-*) sense trencar KIT_G10', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/css/modules.css'), 'utf8');
    const inici = css.indexOf('/* ═══ PÀGINA 404 CENTRADA');
    const fi = css.indexOf('/* ═══ PILLTOGGLE');
    const bloc = css.slice(inici, fi);
    expect(bloc).toContain('@layer components');
    expect(bloc).toContain('.sdp-404-pagina > header.page-title');
    expect(bloc).toContain('max-block-size: var(--sdp-space-10);');
    expect(bloc).toContain('padding-block-end: var(--sdp-space-2);');
    expect(bloc).not.toContain('padding-top');
    expect(bloc).not.toContain('padding-block-start');
    expect(bloc).not.toContain(':has(');
    expect(bloc).not.toMatch(/\d+px/);
  });

  /* T24 (convergència) · L'abast, amb el selector real del KIT_G10 (mecanisme de
     Codex ffc8a1b51: data-page-chrome i :where(:not(--onboarding))): la 404 sí;
     el feed, la portada i l'alta, no. Ve de les proves F4/F1 del Gauntlet T22. */
  test('el selector real del KIT_G10 casa amb la 404 i no amb un feed, una portada ni l’alta', () => {
    const [respir] = regles(blocKit());
    expect(respir.context).toEqual(['@layer components']);
    expect(respir.cos).toBe('padding-top: var(--sdp-space-10);');
    const selector = respir.selectors.join(', ');

    const { container } = munta404();
    const cont = container.querySelector('.sdp-universal-page-container');
    const capcalera = cont.querySelector(':scope > header.page-title');
    expect(capcalera.matches(selector)).toBe(true);

    cont.setAttribute('data-page-chrome', 'feed');
    expect(capcalera.matches(selector)).toBe(false);
    cont.setAttribute('data-page-chrome', 'system');

    cont.classList.add('sdp-universal-page-container--onboarding');
    expect(capcalera.matches(selector)).toBe(false);
    cont.classList.remove('sdp-universal-page-container--onboarding');

    const portada = document.createElement('div');
    portada.className = 'hero-image';
    cont.insertBefore(portada, capcalera);
    expect(capcalera.matches(selector)).toBe(false);
    portada.remove();

    /* Sense barra blava (chrome 'page'), la segona branca del selector. */
    cont.querySelector(':scope > header.bar-blue').remove();
    cont.classList.add('sdp-universal-page-container--sense-blava');
    expect(capcalera.matches(selector)).toBe(true);
  });

  /* Un feed de veres (chrome 'feed'), amb portada o sense, es queda sense el
     respir, i el nucli no nomena la classe que només declara el full diferit del
     taulell (tractor-vocabulari-diferits, cas 10). */
  test('un feed de veres, amb portada o sense, es queda sense el respir del KIT_G10 i el nucli no nomena la seua classe', () => {
    expect(llig('src/css/components.css').replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('sdp-universal-page-container--feed');
    const selector = regles(blocKit())[0].selectors.join(', ');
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
      expect(cont.getAttribute('data-page-chrome'), String(portada)).toBe('feed');
      const capcalera = cont.querySelector(':scope > header.page-title');
      expect(capcalera.matches(selector), String(portada)).toBe(false);
      cleanup();
    }
  });

  /* /registre (OnboardingSection), chrome 'system' o 'page': el respir no hi casa,
     de manera que la capçalera compacta de P0-125c (modules.css, ordre del Mestre
     R32.8) continua sola al mòbil, i l'escriptori queda com abans del G10. */
  test('l’alta no rep el respir del KIT_G10: P0-125c continua sola al mòbil', () => {
    const selector = regles(blocKit())[0].selectors.join(', ');
    const modules = llig('src/css/modules.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(modules).toMatch(/@media \(max-width: 640px\) \{\s*\.sdp-universal-page-container--onboarding > \.page-title \{[^}]*padding-block:/);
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
      expect(capcalera, chrome).not.toBeNull();
      expect(capcalera.matches(selector), chrome).toBe(false);
      cleanup();
    }
  });
});
