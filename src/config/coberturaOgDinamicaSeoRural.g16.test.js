// @vitest-environment node
/**
 * KIT_G16 · D10 · D-SEO-16 — Cobertura OG Dinàmica i SEO Rural.
 *
 * Verifica sobre l'arbre real (0 tocs a runtime del navegador, +0 B a fn009):
 *   1. Les 9 famílies del mandat: /pobles/:slug, /page/:slug, /mercat/:id,
 *      /mur/:id, /mapa, /versions, /fediversity, /descarregues i /legal.
 *   2. Cobertura dinàmica D-SEO-16 amb snapshots públics i veïnals (origen:'veinal').
 *   3. Defensa anti-XSS en renderSocialHead, jsonLdDeRuta, selectMetadata,
 *      createSocialHandler i projectaElement (inclòs ogUrl/canonical/image.url javascript:).
 *   4. Zero exposició de dades privades (notes, xat/:id, perfils privats, esborranys,
 *      secrets sb_secret_/JWT, contactes personals i buckets signats).
 *   5. Integritat de public/sitemap.xml contra buildSocialManifest({ estricte: true }).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { buildSocialManifest } from '../../tooling/seo/build-social-manifest.mjs';
import { projectaElement } from '../../tooling/seo/projeccio-publica.mjs';
import { projectaEntitat } from '../../tooling/seo/fonts-veinals.mjs';
import { sniffImage } from '../../tooling/seo/prerender-social.mjs';
import { createSocialHandler, jsonLdDeRuta, renderSocialHead, selectMetadata } from '../../tooling/seo/social-edge.mjs';
import { prepareShell } from '../../tooling/seo/prepare-social-shell.mjs';
import { CAP_SOCIAL_BASE, ORIGEN_SOCIAL_PER_DEFECTE } from './imatgeSocialBase.js';
import { routeAllowsIndex } from '../hooks/useSEO.js';

const ARREL = process.cwd();
const ORIGIN = ORIGEN_SOCIAL_PER_DEFECTE;
const PUBLIC_DIR = path.join(ARREL, 'public');
const { JSDOM } = createRequire(path.join(ARREL, 'package.json'))('jsdom');

function capHtmlAmbDimensions(manifest, ruta, extraOpts = {}) {
  const meta = selectMetadata(manifest, new URL(ruta, ORIGIN));
  expect(meta, `Metadada absent per a ${ruta}`).toBeTruthy();
  const imgUrl = new URL(meta.image.url);
  const imgFile = path.join(PUBLIC_DIR, decodeURIComponent(imgUrl.pathname));
  expect(fs.existsSync(imgFile), `Imatge social absent a disc: ${imgFile}`).toBe(true);
  const bytes = fs.readFileSync(imgFile);
  expect(bytes.length).toBeLessThanOrEqual(300_000);
  const sniff = sniffImage(bytes);
  expect(sniff?.type).toMatch(/^image\/(?:jpeg|png)$/);

  const html = renderSocialHead({
    ...meta,
    image: { ...meta.image, type: sniff.type, width: sniff.width, height: sniff.height }
  }, ORIGIN, extraOpts);
  const doc = new JSDOM(`<!doctype html><html><head>${html}</head><body></body></html>`).window.document;
  return { meta, html, doc };
}

describe('KIT_G16 (D10 · D-SEO-16) · Cobertura OG dinàmica i SEO rural', () => {
  test('cobreix les 9 famílies del mandat amb OG, Twitter Card, imatge <= 300 KB i política canonical/noindex', async () => {
    const { manifest } = await buildSocialManifest({ root: ARREL, origin: ORIGIN, estricte: true });

    // 1. Rutes indexables directes i àlies del mandat
    const directesIndexables = [
      '/mapa',
      '/versions',
      '/legal',
      '/page/fediversity',
      '/page/descarregues',
      '/page/node-zero',
      '/page/herbari',
      '/page/banc-de-llavors',
      '/page/arbres-monumentals',
      '/page/rutes-de-poble',
      '/page/receptes',
      '/mercat/mac-mini-m4',
      '/mercat/samarreta-socdepoble',
      '/mur/copies-de-seguretat-soc-de-poble',
      '/mur/la-veu-de-soc-de-poble',
      '/mur/manifest-de-poble',
      '/mur/noves-tecnologies-aplicades-a-la-cultura-rural'
    ];
    for (const ruta of directesIndexables) {
      const { meta, doc } = capHtmlAmbDimensions(manifest, ruta);
      expect(meta.index, ruta).toBe(true);
      expect(doc.querySelector('meta[property="og:title"]')?.content).toBe(`${meta.title} | Sóc de Poble`);
      expect(doc.querySelector('meta[property="og:description"]')?.content).toBe(meta.description);
      expect(doc.querySelector('meta[property="og:image"]')?.content).toMatch(/^https:\/\/socdepoble\.org\/.*\.(?:jpe?g|png)$/);
      expect(doc.querySelector('meta[name="twitter:card"]')?.content).toBe('summary_large_image');
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${ORIGIN}${ruta}`);
      expect(doc.querySelector('meta[name="robots"]')).toBeNull();
      const jsonLd = doc.querySelector('script[type="application/ld+json"]');
      expect(jsonLd).not.toBeNull();
      expect(() => JSON.parse(jsonLd.textContent)).not.toThrow();
    }

    // 2. Àlies /fediversity i /descarregues conserven el canonical de la seua ruta canònica
    for (const [alies, desti] of [['/fediversity', '/page/fediversity'], ['/descarregues', '/page/descarregues']]) {
      const { doc } = capHtmlAmbDimensions(manifest, alies);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${ORIGIN}${desti}`);
      expect(doc.querySelector('meta[property="og:url"]')?.content).toBe(`${ORIGIN}${desti}`);
    }

    // 3. Tots els 30 pobles (/pobles/:slug) tenen targeta OG completa i compartible sense doorway indexing
    const pobles = Object.keys(manifest.routes).filter((r) => r.startsWith('/pobles/'));
    expect(pobles.length).toBeGreaterThanOrEqual(30);
    expect(pobles).toContain('/pobles/la-torre-de-les-macanes');
    for (const poble of pobles) {
      const { meta, doc } = capHtmlAmbDimensions(manifest, poble);
      expect(meta.index, poble).toBe(false);
      expect(meta.compartible, poble).toBe(true);
      expect(doc.querySelector('meta[property="og:title"]')?.content).toBeTruthy();
      expect(doc.querySelector('meta[property="og:description"]')?.content).toBeTruthy();
      expect(doc.querySelector('meta[property="og:image"]')?.content).toBeTruthy();
      expect(doc.querySelector('meta[name="twitter:card"]')?.content).toBe('summary_large_image');
      expect(doc.querySelector('meta[name="robots"]')?.content).toBe('noindex, nofollow');
      expect(doc.querySelector('meta[property="og:url"]')?.content).toBe(`${ORIGIN}${poble}`);
      expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    }
  });

  test('D-SEO-16 dinàmic: snapshot públic (/mercat/:id, /mur/:id) i veïnal (origen:"veinal") sense filtració privada', async () => {
    const imgUrl = `${ORIGIN}/assets/system/ui/og-socdepoble-1200x630.png`;
    const { manifest } = await buildSocialManifest({
      root: ARREL,
      origin: ORIGIN,
      estricte: true,
      publicSnapshot: [
        {
          sectionId: 'mercat',
          id: 'mel-aitana-2026',
          visibility: 'public',
          status: 'published',
          title: 'Mel de romer d’Aitana',
          description: 'Pot de 500g de collita artesanal.',
          image: imgUrl,
          imageAlt: 'Pot de mel'
        },
        {
          sectionId: 'mur',
          id: 'vei-avui-1',
          visibility: 'public',
          status: 'published',
          title: 'Recordatori de reg comunitari',
          description: 'Dimecres a les 18h al safareig.',
          image: null,
          imageAlt: '',
          origen: 'veinal'
        },
        {
          sectionId: 'perfil',
          id: '11111111-2222-4333-8444-555555555555',
          slug: 'cooperativa-la-torre',
          tipus: 'entitat',
          visibility: 'public',
          status: 'published',
          title: 'Cooperativa Agrícola de La Torre',
          description: 'Oli i ametla de muntanya.',
          image: imgUrl,
          imageAlt: 'Cooperativa'
        }
      ]
    });

    const mercat = capHtmlAmbDimensions(manifest, '/mercat/mel-aitana-2026');
    expect(mercat.meta.index).toBe(true);
    expect(mercat.doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${ORIGIN}/mercat/mel-aitana-2026`);

    const veinal = capHtmlAmbDimensions(manifest, '/mur/vei-avui-1');
    expect(veinal.meta.index).toBe(false);
    expect(veinal.meta.compartible).toBe(true);
    expect(veinal.doc.querySelector('meta[name="robots"]')?.content).toBe('noindex, nofollow');
    expect(veinal.doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(veinal.doc.querySelector('meta[property="og:image"]')?.content).toBe(imgUrl);

    const entitat = capHtmlAmbDimensions(manifest, '/empresa/cooperativa-la-torre');
    expect(entitat.meta.index).toBe(true);
    expect(entitat.doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${ORIGIN}/empresa/cooperativa-la-torre`);
  });

  test('defensa anti-XSS exhaustiva en renderSocialHead, jsonLdDeRuta, projectaElement i edge handler', async () => {
    const vectors = [
      '</title><script>alert(1)</script>',
      '"><meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
      '</script><img src=x onerror=alert(1)>',
      '<!-- --><script>alert(2)</script>',
      'Cometes "dobles" i \'simples\' & coses \u2028\u2029',
      '" onmouseover="alert(1)" data-hack="'
    ];
    const htmlBase = fs.readFileSync(path.join(ARREL, 'index.html'), 'utf8');
    const shell = prepareShell(htmlBase, JSDOM);

    for (const vector of vectors) {
      const head = renderSocialHead({
        title: vector,
        description: vector,
        image: { url: `${ORIGIN}/assets/system/ui/og-socdepoble-1200x630.png`, alt: vector, type: 'image/png', width: 1200, height: 630 },
        type: 'article',
        canonical: `${ORIGIN}/legal`,
        index: true
      }, ORIGIN, { ogUrl: `${ORIGIN}/legal?q="><script>alert(1)</script>` });

      const dom = new JSDOM(`<!doctype html><html><head>${head}</head><body></body></html>`);
      const doc = dom.window.document;
      expect(doc.querySelectorAll('img').length).toBe(0);
      expect(doc.querySelectorAll('meta[http-equiv="refresh"]').length).toBe(0);
      expect(doc.querySelectorAll('script:not([type="application/ld+json"])').length).toBe(0);
      const ld = doc.querySelector('script[type="application/ld+json"]');
      expect(ld.textContent).not.toMatch(/[<>&\u2028\u2029]/);
      expect(JSON.parse(ld.textContent).headline).toBe(vector);
      expect(head).not.toMatch(/&amp;(?:amp|quot|#39|lt|gt);/);
      dom.window.close();
    }

    // Bloqueig d'URLs javascript:, data: i vbscript: a ogUrl, canonical i image.url
    for (const badUrl of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'https://user:pass@socdepoble.org/a']) {
      const head = renderSocialHead({
        title: 'Prova segura',
        description: 'Descripció segura',
        image: { url: badUrl, alt: 'Alt segur' },
        type: 'website',
        canonical: badUrl,
        index: true
      }, ORIGIN, { ogUrl: badUrl });
      expect(head).not.toContain('javascript:');
      expect(head).not.toContain('data:text/html');
      expect(head).not.toContain('vbscript:');
      expect(head).not.toContain('user:pass@');
      expect(head).toContain(`${ORIGIN}${CAP_SOCIAL_BASE.image.url}`);
    }

    // Prototype pollution i rutes amb traversal contra createSocialHandler
    const { manifest } = await buildSocialManifest({ root: ARREL, origin: ORIGIN, estricte: true });
    const handler = createSocialHandler({
      manifest,
      shell,
      fetchOrigin: async () => new Response(htmlBase, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    });
    for (const evilPath of ['/__proto__', '/constructor', '/toString', '/wikidepoble?item=../../.env']) {
      const res = await handler(new Request(`${ORIGIN}${evilPath}`));
      expect(res.headers.get('X-SDP-Social')).toBe('generic');
      const body = await res.text();
      expect(body).toContain('noindex, nofollow');
      expect(body).not.toContain('rel="canonical"');
    }

    // Sanejament de markup en projectaElement
    const net = projectaElement('mur', {
      id: 'item-net-1',
      visibility: 'public',
      status: 'published',
      title: '<script>evil()</script>Fira de La Torre',
      description: '<img src=x onerror=alert(1)>Diumenge al matí'
    }, { origen: ORIGIN });
    expect(net.element.title).toBe('Fira de La Torre');
    expect(net.element.description).toBe('Diumenge al matí');

    // Escapat segur de JSON-LD standalone
    expect(jsonLdDeRuta({ title: '</script><!--', description: 'a & b', type: 'article' }, `${ORIGIN}/mur/1`, `${ORIGIN}/a.png`))
      .not.toMatch(/[<>&\u2028\u2029]/);
  });

  test('zero exposició de dades privades, esborranys, secrets ni buckets signats', async () => {
    const { manifest } = await buildSocialManifest({ root: ARREL, origin: ORIGIN, estricte: true });

    // Cap ruta privada entra al manifest com indexable ni com pública
    for (const privRoute of ['/notes', '/notes/123', '/xat/fil-1', '/el-meu-perfil', '/admin/usuaris', '/control', '/gestoria']) {
      expect(Object.hasOwn(manifest.routes, privRoute), privRoute).toBe(false);
      expect(routeAllowsIndex(privRoute), `routeAllowsIndex(${privRoute})`).toBe(false);
    }
    expect(Object.hasOwn(manifest.routes, '/app/gestoria/facturacio')).toBe(false);

    // projectaElement rebutja privades, esborranys, quarantena, secrets i imatges privades/SVG
    expect(projectaElement('mur', { id: 'p1', visibility: 'private', title: 'Privat', description: 'Privat' }, { origen: ORIGIN })).toEqual({ motiu: 'privades' });
    expect(projectaElement('mur', { id: 'p2', status: 'draft', title: 'Esborrany', description: 'Text' }, { origen: ORIGIN })).toEqual({ motiu: 'privades' });
    expect(projectaElement('mur', { id: 'p3', status: 'quarantena', title: 'Quarantena', description: 'Text' }, { origen: ORIGIN })).toEqual({ motiu: 'privades' });
    expect(projectaElement('mur', { id: 'p4', status: null, title: 'Nul', description: 'Text' }, { origen: ORIGIN })).toEqual({ motiu: 'privades' });
    expect(projectaElement('mur', { id: 'p5', visibility: 'public', status: 'published', title: 'sb_secret_1234567890abcdef', description: 'Text' }, { origen: ORIGIN })).toEqual({ motiu: 'secrets' });

    // projectaEntitat bloqueja dades de contacte personals i suplantacions
    const entContacteAlNom = projectaEntitat({
      id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      slug: 'entitat-test',
      name: 'Forn tel 600123456',
      kind: 'company',
      lema: 'Pa artesanal'
    }, { origen: ORIGIN }, {});
    expect(entContacteAlNom).toEqual({ motiu: 'contacteAlNom' });

    const entDescripcioContacte = projectaEntitat({
      id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeef',
      slug: 'entitat-test-2',
      name: 'Forn de La Torre',
      kind: 'company',
      lema: 'Pa bo cada dia',
      description: 'Escriu a privat@example.com'
    }, { origen: ORIGIN }, {});
    expect(entDescripcioContacte.element.description).not.toContain('privat@example.com');
  });

  test('public/sitemap.xml és XML net, 0 duplicats, 0 privades i 100 % canòniques indexables', async () => {
    const { manifest } = await buildSocialManifest({ root: ARREL, origin: ORIGIN, estricte: true });
    const sitemap = fs.readFileSync(path.join(ARREL, 'public/sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThanOrEqual(40);
    expect(new Set(locs).size).toBe(locs.length);
    /* T25 (q_42ed3e68) · /xat és l'àlies de la SPA del xat, no una canònica indexable: fora del sitemap
       i sense cap excepció al bucle de baix. La pàgina pública del xat és /page/xat. */
    expect(locs).not.toContain(`${ORIGIN}/xat`);
    expect(locs).toContain(`${ORIGIN}/page/xat`);

    for (const loc of locs) {
      const u = new URL(loc);
      expect(u.origin).toBe(ORIGIN);
      const pathname = u.pathname === '/' ? '' : u.pathname;
      expect(pathname).not.toMatch(/^\/(?:notes|admin|el-meu-perfil|control|app|perfil|registre)/);
      if (pathname) {
        const entry = manifest.routes[pathname];
        expect(entry, `Ruta de sitemap absent al manifest: ${pathname}`).toBeTruthy();
        expect(entry.index, `Ruta de sitemap no indexable (noindex): ${pathname}`).toBe(true);
        expect(entry.canonical, `Canonical divergent a sitemap: ${pathname}`).toBe(loc);
      }
    }

    // Rutes clau presents al sitemap
    for (const required of [
      `${ORIGIN}/pobles`,
      `${ORIGIN}/page/node-zero`,
      `${ORIGIN}/page/fediversity`,
      `${ORIGIN}/page/descarregues`,
      `${ORIGIN}/mercat/mac-mini-m4`,
      `${ORIGIN}/mur/manifest-de-poble`,
      `${ORIGIN}/mapa`,
      `${ORIGIN}/versions`,
      `${ORIGIN}/legal`
    ]) {
      expect(locs).toContain(required);
    }
  });
});
