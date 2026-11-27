/**
 * GaleriaBotanicaPedraSeca.teclat.k20.test.jsx — Onada v1.2.27 · K20-R61-01-02 (P1).
 * Les fletxes de la pista de la galeria botànica:
 *   - Premudes des d'un fill (el botó «Amplia» o un enllaç del peu) passaven de diapositiva i deixaven el focus
 *     dins de la diapositiva d'abans, que en el mateix render esdevé aria-hidden i inert: el focus no es veu ni
 *     s'anuncia. Ara el focus torna a la pista, que mai no és inert.
 *   - Alt, Ctrl o Cmd amb una fletxa són del navegador (Alt+← és «Arrere» a Windows i Linux): la pista no les
 *     intercepta ni hi fa preventDefault.
 *   - La pista és una parada de tabulació: porta role="group" i un nom propi, distint del de la secció (com la
 *     pista de CarruselImatges), i un anell de focus de teclat per dins de l'escenari, que retalla el que sobix.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import GaleriaBotanicaPedraSeca from './GaleriaBotanicaPedraSeca.jsx';
import { CODIS_LLENGUA_BOTANICA, textosFitxaBotanica } from './i18nFitxaBotanica.js';

const FOTOS = [
  {
    file_title: 'File:Taxus baccata arils.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Taxus_arils.jpg/640px-Taxus_arils.jpg',
    url_origen: 'https://commons.wikimedia.org/wiki/File:Taxus_baccata_arils.jpg', mime: 'image/jpeg', width: 640, height: 480,
    llicencia: 'CC BY-SA 4.0', llicencia_url: 'https://creativecommons.org/licenses/by-sa/4.0/', autoria: 'Botànic Test',
    verificacio_visio: { vista: 'fruit_llavor' }, aprovada: true, thumb_sha256: 'sha-fruit-1',
  },
  {
    file_title: 'File:Taxus baccata tree.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Taxus_tree.jpg/640px-Taxus_tree.jpg',
    url_origen: 'https://commons.wikimedia.org/wiki/File:Taxus_baccata_tree.jpg', mime: 'image/jpeg', width: 640, height: 480,
    llicencia: 'CC0 1.0', llicencia_url: 'https://creativecommons.org/publicdomain/zero/1.0/', autoria: 'Fotògraf Test',
    verificacio_visio: { vista: 'habit' }, aprovada: true, thumb_sha256: 'sha-habit-1',
  },
  {
    file_title: 'File:Taxus baccata leaves.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c3/Taxus_leaves.jpg/640px-Taxus_leaves.jpg',
    url_origen: 'https://commons.wikimedia.org/wiki/File:Taxus_baccata_leaves.jpg', mime: 'image/jpeg', width: 640, height: 480,
    llicencia: 'CC BY 4.0', llicencia_url: 'https://creativecommons.org/licenses/by/4.0/', autoria: 'Herbari Test',
    verificacio_visio: { vista: 'flor_fulla' }, aprovada: true, thumb_sha256: 'sha-fulla-1',
  },
];

const munta = (llengua = 'ca') => {
  const { container } = render(<GaleriaBotanicaPedraSeca fotos={FOTOS} nom="Teix" binomi="Taxus baccata" llengua={llengua} />);
  return {
    container,
    pista: container.querySelector('.sdp-galeria-botanica__pista'),
    comptador: () => container.querySelector('.sdp-galeria-botanica__comptador').textContent,
    activa: () => container.querySelector('.sdp-galeria-botanica__diapositiva:not([aria-hidden])'),
  };
};

/* El focus no pot quedar dins de cap subarbre inert ni aria-hidden (jsdom no aplica inert: es comprova l'atribut). */
const focusFora = () => {
  const enfocat = document.activeElement;
  expect(enfocat).not.toBe(document.body);
  expect(enfocat.closest('[inert], [aria-hidden="true"]')).toBeNull();
  return enfocat;
};

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('K20-R61-01-02 · les fletxes premudes des d’un fill de la pista', () => {
  test('ArrowRight des del botó «Amplia» de la diapositiva activa: avança i el focus torna a la pista, fora de tota diapositiva inert', () => {
    const tx = textosFitxaBotanica('ca');
    const { pista, comptador, activa } = munta();
    const amplia = activa().querySelector('.sdp-galeria-botanica__boto-zoom');
    act(() => amplia.focus());
    expect(document.activeElement).toBe(amplia);
    expect(fireEvent.keyDown(amplia, { key: 'ArrowRight' })).toBe(false);
    expect(comptador()).toBe(tx.diapositivaDe(2, FOTOS.length));
    expect(amplia.closest('.sdp-galeria-botanica__diapositiva').getAttribute('aria-hidden')).toBe('true');
    expect(focusFora()).toBe(pista);
  });

  test('ArrowLeft des de l’enllaç de la font del peu: torna a la darrera i el focus no queda a l’enllaç amagat', () => {
    const tx = textosFitxaBotanica('ca');
    const { pista, comptador, activa } = munta();
    const enllac = activa().querySelector('.sdp-galeria-botanica__atribucio a[href]');
    act(() => enllac.focus());
    expect(document.activeElement).toBe(enllac);
    fireEvent.keyDown(enllac, { key: 'ArrowLeft' });
    expect(comptador()).toBe(tx.diapositivaDe(FOTOS.length, FOTOS.length));
    expect(focusFora()).toBe(pista);
  });

  test('ArrowRight des de l’enllaç de la llicència, dues vegades seguides: el focus mai no queda dins d’una diapositiva amagada', () => {
    const tx = textosFitxaBotanica('ca');
    const { pista, comptador, activa } = munta();
    const enllacos = activa().querySelectorAll('.sdp-galeria-botanica__atribucio a[href]');
    const llicencia = enllacos[enllacos.length - 1];
    act(() => llicencia.focus());
    fireEvent.keyDown(llicencia, { key: 'ArrowRight' });
    expect(focusFora()).toBe(pista);
    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(comptador()).toBe(tx.diapositivaDe(3, FOTOS.length));
    expect(focusFora()).toBe(pista);
  });

  test('ArrowRight amb el focus a la mateixa pista: avança i el focus es queda a la pista', () => {
    const tx = textosFitxaBotanica('ca');
    const { pista, comptador } = munta();
    act(() => pista.focus());
    expect(fireEvent.keyDown(pista, { key: 'ArrowRight' })).toBe(false);
    expect(comptador()).toBe(tx.diapositivaDe(2, FOTOS.length));
    expect(focusFora()).toBe(pista);
  });
});

describe('K20-R61-01-02 · Alt, Ctrl i Cmd amb fletxa són del navegador', () => {
  test.each([
    ['Alt+ArrowLeft', { key: 'ArrowLeft', altKey: true }],
    ['Alt+ArrowRight', { key: 'ArrowRight', altKey: true }],
    ['Ctrl+ArrowRight', { key: 'ArrowRight', ctrlKey: true }],
    ['Cmd+ArrowLeft', { key: 'ArrowLeft', metaKey: true }],
  ])('%s a la pista o des del botó «Amplia»: cap preventDefault i la diapositiva no canvia', (_nom, tecla) => {
    const tx = textosFitxaBotanica('ca');
    const { pista, comptador, activa } = munta();
    act(() => pista.focus());
    expect(fireEvent.keyDown(pista, tecla)).toBe(true);
    expect(comptador()).toBe(tx.diapositivaDe(1, FOTOS.length));
    const amplia = activa().querySelector('.sdp-galeria-botanica__boto-zoom');
    act(() => amplia.focus());
    expect(fireEvent.keyDown(amplia, tecla)).toBe(true);
    expect(comptador()).toBe(tx.diapositivaDe(1, FOTOS.length));
    expect(document.activeElement).toBe(amplia);
  });
});

describe('K20-R61-01-02 · la pista, parada de tabulació amb rol i nom propi', () => {
  test.each(CODIS_LLENGUA_BOTANICA)('en %s: role="group" amb un nom traduït, distint del de la secció', (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const { container, pista } = munta(idioma);
    expect(typeof tx.diapositivesAria).toBe('string');
    expect(tx.diapositivesAria.trim()).not.toBe('');
    expect(pista.getAttribute('tabindex')).toBe('0');
    expect(pista.getAttribute('role')).toBe('group');
    expect(pista.getAttribute('aria-label')).toBe(tx.diapositivesAria);
    const seccio = container.querySelector('section.sdp-galeria-botanica');
    expect(pista.getAttribute('aria-label')).not.toBe(seccio.getAttribute('aria-label'));
  });

  test('l’anell de focus de teclat de la pista va per dins (l’escenari retalla), dins de @layer components', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/css/diferit-fitxa-botanica-pedra-seca.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    /* Regles fulla amb les @-regles que les embolcallen. */
    const regles = [];
    const pila = [];
    let buf = '';
    for (const caracter of css) {
      if (caracter === '{') { pila.push(buf.replace(/\s+/g, ' ').trim()); buf = ''; }
      else if (caracter === '}') {
        const preludi = pila.pop();
        if (preludi && !preludi.startsWith('@')) regles.push({ preludi, cos: buf.replace(/\s+/g, ' ').trim(), context: pila.filter((p) => p.startsWith('@')) });
        buf = '';
      } else buf += caracter;
    }
    const anell = regles.filter((r) => r.preludi === '.sdp-galeria-botanica__pista:focus-visible');
    expect(anell).toHaveLength(1);
    expect(anell[0].context).toEqual(['@layer components']);
    expect(anell[0].cos).toContain('outline: var(--sdp-focus-gruix) solid var(--sdp-focus);');
    expect(anell[0].cos).toContain('outline-offset: calc(-1 * var(--sdp-focus-gruix));');
    /* Només l'estat de focus: cap altra regla nova sobre la pista. */
    expect(regles.filter((r) => r.preludi.startsWith('.sdp-galeria-botanica__pista')).map((r) => r.preludi).sort()).toEqual([
      '.sdp-galeria-botanica__pista',
      '.sdp-galeria-botanica__pista',
      '.sdp-galeria-botanica__pista::-webkit-scrollbar',
      '.sdp-galeria-botanica__pista:focus-visible',
    ]);
  });
});
