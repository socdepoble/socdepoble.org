import { describe, it, expect } from 'vitest';
import { SECTION_ORDER, SECTIONS } from './sections.js';
import { SYSTEM_PAGES } from './systemPages.js';
import { ENTRADES_MENU_CONTROL } from '../data/modesMenuControlLectura.js';
import { categoriesSistemaDePagina } from '../data/taxonomia/classificacioPaginesPubliques.js';
import { targetesDeSistema } from '../sections/mur/targetesMur.js';
import { localitzaPagina } from '../sections/text/pageContent.r10.js';
import { PAGE_COPY } from '../sections/text/pageContent.js';

const EXPECTED_BARRA_LATERAL = [
  'xat', 'mur', 'mercat', 'pobles',
  'notes', 'calendari', 'mapa', 'multimedia', 'dispositius', 'disseny', 'wikidepoble',
  'versions', 'legal'
];

describe('KIT_G5 · Barra lateral Sistema (7 eines amb mapa) i card anima al Mur', () => {
  it('SECTION_ORDER retira projecte/constitucio/ia/roadmap i col·loca mapa entre calendari i multimedia', () => {
    expect(SECTION_ORDER).toEqual(EXPECTED_BARRA_LATERAL);
    for (const eliminada of ['projecte', 'constitucio', 'ia', 'roadmap']) {
      expect(SECTION_ORDER).not.toContain(eliminada);
      expect(ENTRADES_MENU_CONTROL).not.toContain(eliminada);
    }
    const posCalendari = SECTION_ORDER.indexOf('calendari');
    expect(SECTION_ORDER[posCalendari + 1]).toBe('mapa');
    expect(SECTION_ORDER[posCalendari + 2]).toBe('multimedia');
    expect(ENTRADES_MENU_CONTROL).toEqual(EXPECTED_BARRA_LATERAL.slice(0, 11));
  });

  it('conserva les entrades de menú/rutes canonicals i la vista de mapa vertical a SECTIONS', () => {
    expect(SECTIONS.find((s) => s.id === 'mapa')).toMatchObject({ id: 'mapa', path: '/mapa' });
    expect(SECTIONS.find((s) => s.id === 'ia')).toBeTruthy();
  });

  it('restaura anima a SYSTEM_PAGES amb /anima i la projecta com a targeta al Mur en les 5 llengües', () => {
    expect(SYSTEM_PAGES.find((p) => p.key === 'anima')).toEqual({
      key: 'anima',
      isAvis: false,
      href: '/anima'
    });
    expect(categoriesSistemaDePagina('anima')).toEqual(['Sistema', 'Mur']);

    const expectedMur = { ca: 'Mur', es: 'Muro', en: 'Wall', eu: 'Horma', gl: 'Muro' };
    for (const lang of ['ca', 'es', 'en', 'eu', 'gl']) {
      const card = targetesDeSistema(PAGE_COPY, { nativa: false, language: lang }).find((c) => c.id === 'anima');
      expect(card, lang).toBeTruthy();
      expect(card.mainHref).toBe('/anima');
      expect(card.labels.filter((l) => l.className === 'sdp-badge-system').map((l) => l.text)).toContain(expectedMur[lang]);

      const localized = localitzaPagina(PAGE_COPY.anima, lang);
      expect(localized.labels.filter((l) => l.className === 'sdp-badge-system').map((l) => l.text)).toContain(expectedMur[lang]);
    }
  });
});
