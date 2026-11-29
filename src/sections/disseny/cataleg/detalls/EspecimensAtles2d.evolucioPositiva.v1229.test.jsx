import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../../../app/contexts/RouterContext.jsx';
import { ATLES } from '../dades/atles2dDades.js';
import { BlocEvolucioPositiva, IDIOMES_ATLES, evolucioPositivaPerIdioma } from './atles2dComu.jsx';
import EspecimenAtles2dPresentacio from './EspecimenAtles2dPresentacio.jsx';
import EspecimenAtles2dPobleVirtual from './EspecimenAtles2dPobleVirtual.jsx';

const ARREL = process.cwd();

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('cap petició de xarxa'))));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('IDEA-451 · Evolució en positiu de l’Atles 2D en 5 llengües i zero alarmes', () => {
  test('ATLES.evolucio_positiva cobrix ca, es, en, eu i gl amb les mateixes 8 millores i 3 observacions', () => {
    expect(ATLES.evolucio_positiva).toBeTruthy();
    expect(ATLES.evolucio_positiva.sondes_cdp).toBe(48);
    expect(ATLES.evolucio_positiva.escoles_node0).toBe(7);
    expect(ATLES.evolucio_positiva.models_node0).not.toContain('qwen3:8b');
    expect(ATLES.evolucio_positiva.models_node0).not.toContain('iaia-maria:latest');

    for (const lang of IDIOMES_ATLES) {
      const resolt = evolucioPositivaPerIdioma(lang);
      expect(resolt?.codi).toBe(lang);
      expect(resolt?.textos.xifres).toHaveLength(4);
      expect(resolt?.textos.millores).toHaveLength(8);
      expect(resolt?.textos.reptes_nous).toHaveLength(3);
    }
  });

  test.each(IDIOMES_ATLES)('BlocEvolucioPositiva renderitza en %s sense cap icona ni caixa d’alarma', (lang) => {
    const { container } = render(
      <MemoryRouter rutaInicial="/disseny">
        <BlocEvolucioPositiva idPrefix={`test-evo-${lang}`} idiomaForcat={lang} />
      </MemoryRouter>
    );
    const seccio = screen.getByTestId(`test-evo-${lang}-seccio`);
    expect(seccio.getAttribute('lang')).toBe(lang);
    expect(seccio.textContent).toContain(ATLES.evolucio_positiva.idiomes[lang].titol);
    expect(container.textContent).not.toMatch(/⚠️|☠️|🚨/u);
    expect(container.querySelector('.sdp-alerta')).toBeNull();
  });

  test('cap pictograma ⚠️/☠️/🚨 en atles2dDades.js ni vora d’error a .sdp-atles__avis', () => {
    const fontDades = readFileSync(path.join(ARREL, 'src/sections/disseny/cataleg/dades/atles2dDades.js'), 'utf8');
    expect(fontDades).not.toMatch(/⚠️|☠️|🚨/u);

    const fontCss = readFileSync(path.join(ARREL, 'src/css/diferit-atles-2d.css'), 'utf8');
    const blocAvis = fontCss.match(/\.sdp-atles__avis\s*\{[^}]*\}/)?.[0] || '';
    expect(blocAvis).not.toContain('--sdp-error-text');
    expect(blocAvis).toContain('--sdp-accio');

    const { container: cPres } = render(
      <MemoryRouter rutaInicial="/disseny">
        <EspecimenAtles2dPresentacio />
      </MemoryRouter>
    );
    expect(cPres.querySelector('[data-testid="atles-presentacio-evolucio-seccio"]')).not.toBeNull();
    expect(cPres.textContent).not.toMatch(/⚠️|☠️|🚨/u);
    cleanup();

    const { container: cPoble } = render(
      <MemoryRouter rutaInicial="/disseny">
        <EspecimenAtles2dPobleVirtual />
      </MemoryRouter>
    );
    expect(cPoble.querySelector('[data-testid="atles-placa-evolucio-seccio"]')).not.toBeNull();
    expect(cPoble.textContent).not.toMatch(/⚠️|☠️|🚨/u);
  });
});
