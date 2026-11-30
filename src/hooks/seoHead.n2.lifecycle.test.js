import { afterEach, beforeEach, expect, test } from 'vitest';
import { registerSeo, fixaPrefixDelTitol } from './seoHead.js';
import { ATRIBUT_SSR } from '../config/imatgeSocialBase.js';

const authority = { manageDocumentHead: true };
const route = '/mercat/prova';
const title = '  Producte de prova\n  | Sóc de Poble  ';
const served = () => {
  const nodes = new DOMParser().parseFromString(`<head>
    <title ${ATRIBUT_SSR}>${title}</title>
    <link rel="canonical" href="https://socdepoble.org${route}" ${ATRIBUT_SSR}>
    <meta property="og:title" content="Producte de prova | Sóc de Poble" ${ATRIBUT_SSR}>
    <meta property="og:url" content="https://socdepoble.org${route}" ${ATRIBUT_SSR}>
    <script type="application/ld+json" data-sdp-seo ${ATRIBUT_SSR}>{"@type":"Product","name":"Producte de prova"}</script>
  </head>`, 'text/html').head.childNodes;
  document.head.replaceChildren(...nodes);
};
let cleanups;
const register = (owner, data) => { const cleanup = registerSeo(owner, data, authority); cleanups.push(cleanup); return cleanup; };
const metadata = () => [...document.head.children].filter(node => node.tagName !== 'TITLE').map(node => node.outerHTML);
/* v1.2.29 · Absorció de KIT_N2SEO: el head de l'amfitrió es construïx amb nodes (porta InnerHTML del pre-commit). */
const amfitrio = () => {
  const titol = document.createElement('title'); titol.textContent = 'Amfitrió';
  const descripcio = document.createElement('meta'); descripcio.name = 'description'; descripcio.content = 'Original';
  document.head.replaceChildren(titol, descripcio);
};
beforeEach(() => { cleanups = []; amfitrio(); fixaPrefixDelTitol(''); });
afterEach(() => { cleanups.reverse().forEach(cleanup => cleanup()); fixaPrefixDelTitol(''); });

test('no llegits sobre ruta SSR: actualitza només el títol i restaura el text exacte sense acumular prefixos', () => {
  served(); const before = metadata(); const rawTitle = document.head.querySelector('title').textContent;
  register(Symbol('fallback'), { path: route, priority: 0, title: 'Reserva', index: true });
  fixaPrefixDelTitol('(4) ');
  expect(document.title).toBe('(4) Producte de prova | Sóc de Poble');
  fixaPrefixDelTitol('(2) ');
  expect(document.title).toBe('(2) Producte de prova | Sóc de Poble');
  expect(metadata()).toEqual(before);
  expect(document.head.querySelector('title').hasAttribute(ATRIBUT_SSR)).toBe(true);
  fixaPrefixDelTitol('');
  expect(document.head.querySelector('title').textContent).toBe(rawTitle);
  expect(metadata()).toEqual(before);
});

test('últim owner SSR desmuntat retira el prefix i conserva el head servit exacte', () => {
  served(); const before = document.head.innerHTML;
  const stop = register(Symbol('route'), { path: route, priority: 0, title: 'Reserva', index: true });
  fixaPrefixDelTitol('(3) ');
  expect(document.title).toBe('(3) Producte de prova | Sóc de Poble');
  stop();
  expect(document.head.innerHTML).toBe(before);
});

test('SSR amb no llegits → ruta privada: purga metadades servides i no restaura la fitxa quan cau l’owner antic', () => {
  served();
  const old = register(Symbol('old'), { path: route, priority: 0, index: true });
  fixaPrefixDelTitol('(2) ');
  register(Symbol('new'), { path: '/notes', priority: 0, title: 'Notes', index: false });
  old();
  expect(document.title).toBe('(2) Notes | Sóc de Poble');
  expect(document.head.querySelector(`[${ATRIBUT_SSR}], link[rel="canonical"], script[data-sdp-seo]`)).toBeNull();
  expect(document.head.querySelector('meta[name="robots"]').content).toBe('noindex, nofollow');
});

test('cleanup antic del mateix owner no pot retirar el registre nou ni cap metadada seua', () => {
  const owner = Symbol('same-owner');
  const stale = register(owner, { path: '/mur', title: 'Vella', index: false });
  const latest = register(owner, { path: '/mur', title: 'Nova', index: true, canonical: 'https://socdepoble.org/mur', jsonLd: '{"name":"Nova"}' });
  const current = document.head.innerHTML;
  stale();
  expect(document.head.innerHTML).toBe(current);
  expect(document.title).toBe('Nova | Sóc de Poble');
  latest();
  expect(document.title).toBe('Amfitrió');
  expect(document.head.querySelector('link[rel="canonical"], script[data-sdp-seo]')).toBeNull();
});

test('metadata hostil del registre és text inert, sense nodes HTML executables, i es neteja', () => {
  const hostile = '</title><img src=x onerror=alert(1)><script>alert(2)</script>';
  const before = document.head.innerHTML;
  const stop = register(Symbol('hostile'), { path: '/mur', title: hostile, description: hostile, index: true, jsonLd: JSON.stringify({ name: hostile }) });
  expect(document.title).toBe(hostile + ' | Sóc de Poble');
  expect(document.head.querySelector('meta[name="description"]').content).toBe(hostile);
  expect(document.head.querySelector('img, script:not([type="application/ld+json"])')).toBeNull();
  expect(JSON.parse(document.head.querySelector('script[data-sdp-seo]').textContent)).toEqual({ name: hostile });
  stop(); expect(document.head.innerHTML).toBe(before);
});

test('prefix sense owner ni autoritat no toca un head servit o de l’amfitrió', () => {
  served(); const before = document.head.innerHTML;
  fixaPrefixDelTitol('(5) ');
  registerSeo(Symbol('denied'), { path: route, index: true }, { manageDocumentHead: false })();
  expect(document.head.innerHTML).toBe(before);
});
