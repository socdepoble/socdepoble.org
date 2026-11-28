import React from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { poblesAmbUltimaPublicacio } from '../src/sections/pobles/clauDelPoble.js';
import { dataDElement } from '../src/components/universal/editorial.js';
import { buildPoblesDetailSectionMeta } from '../src/sections/detail/detailSectionMeta.jsx';
import { ArbreTerritorial } from '../src/sections/pobles/TerritoriDelPoble.jsx';
import { MemoryRouter } from '../src/app/contexts/RouterContext.jsx';
import { PAGE_COPY } from '../src/sections/text/pageContent.js';
import { CosAmbTargetes } from '../src/components/universal/richText/extensions/targetes/CosAmbTargetes.jsx';
import { segmentsAmbTargetes } from '../src/components/universal/richText/extensions/targetes/formaDelGrup.js';
import { sanitizeHtml } from '../src/utils/sanitize.js';
import ca from '../src/config/idiomes/ca.js';
import es from '../src/config/idiomes/es.js';
import en from '../src/config/idiomes/en.js';
import eu from '../src/config/idiomes/eu.js';
import gl from '../src/config/idiomes/gl.js';
afterEach(cleanup);
const origin = '2026-01-01T10:00:00Z';
const recent = '2026-11-01T10:00:00Z';
const town = { id: 'test-town', title: 'Test Town', created_at: origin };
const rellotge = actual => dataDElement({ created_at: actual._ultimaPublicacioPublica });

for (const collection of ['feedPosts', 'marketItems', 'events']) {
  for (const [reason, flags] of [['private', { visibility: 'private' }], ['draft', { status: 'draft' }], ['unpublished', { isPublished: false }]]) {
    test(`R89-independent · ${collection}/${reason} no canvia l'última publicació pública`, () => {
      const [actual] = poblesAmbUltimaPublicacio([town], { [collection]: [{ id: 'probe', poble_id: town.id, created_at: recent, ...flags }] });
      expect(actual.created_at).toBe(origin);
      expect(actual._ultimaPublicacioPublica).toBeNull();
    });
  }
  /* Arbitratge R11 (R37-L2-04) · T40: publish_date és la data triada al
     calendari i «No programa res»; el Mur la pinta encara que siga futura.
     No veta la publicació: la data de /pobles és created_at. */
  test(`R37 · ${collection}: publish_date futur NO veta; data = created_at`, () => {
    const [actual] = poblesAmbUltimaPublicacio([town], { [collection]: [{ id: 'probe', poble_id: town.id, created_at: recent, publish_date: '2099-01-01T10:00:00Z' }] });
    expect(actual._ultimaPublicacioPublica).toBe(recent);
    expect(Date.parse(rellotge(actual).dateTime)).toBe(Date.parse(recent));
  });
}
/* Arbitratge R11 (R37-L2-05) · created_at l'assigna el servidor: un client
   amb el rellotge endarrerit no descarta la publicació que acaba de fer. */
test('R37 · un created_at per davant del rellotge del client compta igualment', () => {
  const avancat = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const [actual] = poblesAmbUltimaPublicacio([town], { feedPosts: [{ id: 'probe', poble_id: town.id, created_at: avancat }] });
  expect(actual._ultimaPublicacioPublica).toBe(avancat);
});
/* Arbitratge R11 (sonda S6 del Loop 2) · El valor es conserva tal com ve:
   una data sense hora no pinta una hora 00:00 que la dada no porta. */
test('R37 · un created_at de només dia no inventa hora a la pastilla', () => {
  const [actual] = poblesAmbUltimaPublicacio([town], { feedPosts: [{ id: 'probe', poble_id: town.id, created_at: '2026-11-01' }] });
  expect(actual._ultimaPublicacioPublica).toBe('2026-11-01');
  expect(rellotge(actual)).toEqual(dataDElement({ created_at: '2026-11-01' }));
  expect(rellotge(actual).time).toBe('');
});
/* R12a (R48 · A4) · Un created_at que arriba com a Date es desa com a instant
   ISO (contracte de cadena), i la segona passada torna el mateix arranjament
   (memo idempotent). Només la serialització: els vetos de data d'R48 queden
   fora per l'arbitratge R37-L2-04/05 d'adés (decisió del Mestre, abast T40). */
test('R48 · un created_at Date es serialitza com a instant ISO i el memo és idempotent', () => {
  const fonts = { feedPosts: [{ id: 'probe', poble_id: town.id, created_at: new Date(Date.UTC(2026, 10, 1, 10)) }] };
  const primera = poblesAmbUltimaPublicacio([town], fonts);
  expect(primera[0]._ultimaPublicacioPublica).toBe('2026-11-01T10:00:00.000Z');
  expect(Date.parse(rellotge(primera[0]).dateTime)).toBe(Date.UTC(2026, 10, 1, 10));
  expect(poblesAmbUltimaPublicacio(primera, fonts)).toBe(primera);
});
/* Arbitratge R11 (R37-L2-07) · Divergència acceptada respecte a T51, pendent
   de decisió del Mestre: /pobles diu l'última publicació pública declarada (i
   cap pastilla sense publicació); la pàgina del poble i el lector del MAS
   (buildPoblesDetailSectionMeta) continuen amb el naixement. Si el Mestre
   tria una sola data, esta prova ha de canviar amb detailSectionMeta.jsx. */
test('R37 · divergència T51: /pobles diu l’última publicació; la pàgina del poble, el naixement', () => {
  const towns = [{ id: 'vell', title: 'Vell', content: '.', created_at: '2026-08-01T08:00:00Z' }];
  const publicacions = {
    feedPosts: [
      { id: 'p1', poble_id: 'vell', created_at: '2026-07-01T08:00:00Z' },
      { id: 'p2', poble_id: 'vell', created_at: '2026-09-15T08:00:00Z' }
    ],
    marketItems: [],
    events: []
  };
  const t = (_clau, fallback) => fallback ?? _clau;
  const [aPobles] = poblesAmbUltimaPublicacio(towns, publicacions);
  const [aLaPagina] = buildPoblesDetailSectionMeta({ towns, t, publicacions }).items;
  expect(aPobles._ultimaPublicacioPublica).toBe('2026-09-15T08:00:00Z');
  expect(aLaPagina.created_at).toBe('2026-07-01T08:00:00Z');
  const [senseMur] = poblesAmbUltimaPublicacio(towns, { feedPosts: [], marketItems: [], events: [] });
  const [paginaSenseMur] = buildPoblesDetailSectionMeta({ towns, t, publicacions: { feedPosts: [], marketItems: [], events: [] } }).items;
  expect(senseMur._ultimaPublicacioPublica).toBeNull();
  expect(rellotge(senseMur).dateTime).toBe('');
  expect(paginaSenseMur.created_at).toBe('2026-08-01T08:00:00Z');
});
test('R89-independent · una edició de fitxa no substitueix el rellotge de publicació', () => {
  const [actual] = poblesAmbUltimaPublicacio([{ ...town, updated_at: '2026-11-06T10:00:00Z' }], { feedPosts: [{ id: 'probe', poble_id: town.id, created_at: recent }] });
  expect(Date.parse(rellotge(actual).dateTime)).toBe(Date.parse(recent));
  expect(actual.created_at).toBe(origin);
  expect(actual.updated_at).toBe('2026-11-06T10:00:00Z');
});
test('R89-independent · un acte futur ja publicat compta quan es publica, no quan comença', () => {
  const [actual] = poblesAmbUltimaPublicacio([town], { events: [{ id: 'event', poble_id: town.id, created_at: recent, date: '2099-01-01', start_at: '2099-01-01T10:00:00Z' }] });
  expect(Date.parse(rellotge(actual).dateTime)).toBe(Date.parse(recent));
});
test('R89-independent · editar una publicació antiga no equival a una publicació nova', () => {
  const [actual] = poblesAmbUltimaPublicacio([town], { feedPosts: [{ id: 'post', poble_id: town.id, created_at: recent, updated_at: '2026-11-06T10:00:00Z' }] });
  expect(Date.parse(rellotge(actual).dateTime)).toBe(Date.parse(recent));
});
test('R37 · sense instant real o amb metadades privades anidades no fabrica cap data', () => {
  expect(poblesAmbUltimaPublicacio(null, null)).toEqual([]);
  const candidates = [null, { id: 'empty', poble_id: town.id }, { id: 'bad', poble_id: town.id, created_at: '2026-02-30' },
    { id: 'nested', poble_id: town.id, created_at: recent, attributes: { visibility: 'private' } },
    { id: 'nested-array', poble_id: town.id, created_at: recent, attributes: [] }];
  const [actual] = poblesAmbUltimaPublicacio([town], { feedPosts: candidates });
  expect(actual._ultimaPublicacioPublica).toBeNull(); expect(actual.created_at).toBe(origin);
  expect(rellotge(actual).dateTime).toBe('');
});
/* v1.2.28 · C4 · IDEA-404 · El desplegable natiu és ara la píndola «Xarxa de Pobles» de la barra secundària
   (SubnavigacioPoblesIGent): l'arbre conserva el nom localitzat del territori, de la Xarxa i de cada demarcació, que
   es pleguen amb un <details> natiu. */
test.each(Object.entries({ ca, es, en, eu, gl }))('R89-independent · %s territori amb noms localitzats i demarcacions plegables', (_, dict) => {
  const t = (key, fallback) => dict[key] ?? fallback ?? key;
  const { container } = render(<MemoryRouter><ArbreTerritorial pobles={[]} t={t} /></MemoryRouter>);
  const nav = container.querySelector('nav.sdp-xarxa-pobles');
  expect(nav.getAttribute('aria-label')).toBe(dict['section.pobles.territori']);
  expect(nav.querySelector('ul.sdp-arbre > li > a').textContent).toBe(dict['section.pobles.xarxa']);
  const details = nav.querySelector('ul.sdp-arbre details');
  const summary = details.querySelector(':scope > summary');
  expect(summary.textContent).toBe(dict['section.pobles.demarcacio.alacant'] ?? "Comarques d'Alacant");
  expect(details.open).toBe(false); fireEvent.click(summary); expect(details.open).toBe(true);
});
/* IDEA-353 (ordre del Mestre, 25-11-2026) · Derogat el clear:both de R89 sobre h2 ~ h2 / h3 ~ h3: l'encapçalament
   real «R5–R10» de /page/fediversity i /page/node-zero (el segon títol, el que R89 empenyia davall de la targeta)
   flueix al costat de la targeta flotant. Gauntlet 261125 (CSS-R3291-08, R3291-PROVA-04) · La prova no compara
   amb un selector escrit a mà: llig els fulls de src/css (sense comentaris) i casa les seues regles amb el DOM
   real de les 10 combinacions. Cap regla amb clear li aplica (amb el CSS d'abans d'IDEA-353 sí: la de R89), i la
   regla d'IDEA-353 que li dona el context de format de bloc (display: flow-root) sí. */
const CSS_SENSE_COMENTARIS = readdirSync(path.join(process.cwd(), 'src/css'))
  .filter((nom) => nom.endsWith('.css'))
  .map((nom) => readFileSync(path.join(process.cwd(), 'src/css', nom), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
/** Els selectors d'un prelud, partits per les comes de fora de parèntesis. */
const selectorsDe = (prelud) => {
  const eixida = [];
  let nivell = 0;
  let actual = '';
  for (const c of prelud) {
    if (c === '(') nivell += 1;
    if (c === ')') nivell -= 1;
    if (c === ',' && nivell === 0) { eixida.push(actual.trim()); actual = ''; } else actual += c;
  }
  if (actual.trim()) eixida.push(actual.trim());
  return eixida;
};
/* Un selector amb pseudoelement (::after del clearfix) pinta una caixa generada, mai el títol. */
const SELECTORS_AMB_CLEAR = CSS_SENSE_COMENTARIS
  .flatMap((css) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\bclear\s*:/.test(m[2])))
  .flatMap((m) => selectorsDe(m[1].trim()))
  .filter((selector) => !selector.includes('::'));
const MODULS = readFileSync(path.join(process.cwd(), 'src/css/modules.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const SELECTOR_IDEA_353 = /@media \(min-width: 40\.01rem\) \{\s*([^{}]+?)\s*\{\s*display: flow-root;/.exec(MODULS)?.[1];
test.each(['fediversity', 'node-zero'].flatMap(key => ['ca', 'es', 'en', 'eu', 'gl'].map(lang => [key, lang])))('IDEA-353 · %s/%s encapçalament R5–R10 real: cap regla amb clear el toca i la d’IDEA-353 l’adapta al costat de la flotant', (key, lang) => {
  const html = lang === 'ca' ? PAGE_COPY[key].html : PAGE_COPY[key].translations[lang].html;
  const { container } = render(<CosAmbTargetes segments={segmentsAmbTargetes(sanitizeHtml(html))} />);
  const prepared = [...container.querySelectorAll('h2,h3')].find(el => el.textContent.includes('R5–R10'));
  expect(prepared).toBeTruthy();
  expect(SELECTORS_AMB_CLEAR.length).toBeGreaterThan(0);
  expect(SELECTORS_AMB_CLEAR.filter((selector) => prepared.matches(selector))).toEqual([]);
  expect(SELECTOR_IDEA_353).toBeTruthy();
  expect(prepared.matches(SELECTOR_IDEA_353)).toBe(true);
});
