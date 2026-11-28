/**
 * PolimentUxV1227.g27_3.test.jsx — Onada Nocturna v1.2.27 (G27-3)
 * Verifica:
 *   1. IDEA-385: Bullets de /disseny?categoria=registre-de-canvis (`role="list"`,
 *      padding interior net i alineació òptica `::before` a `diferit-registre-canvis.css`).
 *   2. IDEA-377: el rètol valencià del camp és `Entradeta` (mai `Entradilla`) i les altres
 *      llengües conserven el seu terme natiu (D1 de l'integrador: es «Entradilla», en
 *      «Standfirst», eu «Sarrera», gl «Entradiña»), `TEXTOS_LLAVOR` i subtítol i entradeta
 *      1:1 Card ↔ UniversalPage al Mur.
 *   3. IDEA-380: Llei Fractal (`dataUltimaPublicacio`) i Barra Taronja amb data/hora
 *      automàtica de l'última publicació continguda.
 */
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext';
import ca from '../../config/idiomes/ca.js';
import es from '../../config/idiomes/es.js';
import en from '../../config/idiomes/en.js';
import eu from '../../config/idiomes/eu.js';
import gl from '../../config/idiomes/gl.js';
import { TEXTOS_LLAVOR } from '../../components/universal/textosLlavor.js';
import { textosEnganxatEditor } from '../../components/universal/i18nEnganxatEditor.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import RegistreCanvisDisseny from '../disseny/registre-canvis/RegistreCanvisDisseny.jsx';
import { paginaDElement } from '../detail/elementDeSeccio.js';
import { buildMurDetailSectionMeta } from '../detail/detailSectionMeta.jsx';
import { TargetaDelMur } from '../mur/TargetaDelMur.jsx';

const mocks = vi.hoisted(() => ({ language: 'ca', t: (_clau, reserva) => reserva }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ t: mocks.t, language: mocks.language }),
  useUIActionsOpcional: () => ({ t: mocks.t, language: mocks.language }),
  useUIStateOpcional: () => ({ language: mocks.language }),
}));
vi.mock('../../hooks/useEntitatDelProjecte.js', () => ({ useEntitatDelProjecte: () => null }));

afterEach(() => {
  cleanup();
  mocks.language = 'ca';
});

describe('IDEA-385 · Bullets dels blocs desplegables a Registre de Canvis', () => {
  test('RegistreCanvisDisseny pinta <ul role="list" class="sdp-rc-llista"> i el CSS fixa padding i ::before centrat', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/disseny?categoria=registre-de-canvis">
        <RegistreCanvisDisseny versioId="conjunt" llengua="ca" />
      </MemoryRouter>
    );
    const llistes = [...container.querySelectorAll('ul.sdp-rc-llista')];
    expect(llistes.length).toBeGreaterThan(0);
    for (const ul of llistes) {
      expect(ul.getAttribute('role')).toBe('list');
    }

    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/css/diferit-registre-canvis.css'),
      'utf8'
    );
    expect(css).toContain('list-style: none;');
    expect(css).toContain('padding-inline-start: var(--sdp-space-5);');
    expect(css).toContain('.sdp-rc-llista__item::before');
    expect(css).toContain('inset-block-start: 0.62em;');
    /* IDEA-444 (v1.2.28) · El pic queda 3 px més a prop del marc esquerre, lluny del text. */
    const regla = css.slice(css.indexOf('.sdp-rc-llista__item::before'));
    expect(regla.slice(0, regla.indexOf('}'))).toContain('inset-inline-start: calc(var(--sdp-space-1) - 3px);');
    expect(css).not.toMatch(/\.sdp-rc-llista__item::before\s*\{[^}]*inset-inline-start:\s*var\(--sdp-space-1\);/);
  });
});

/* D1 de l'integrador (v1.2.27) · El Mestre va aprovar el rètol VALENCIÀ «Entradeta» (IDEA-377, punt 1:
   «valencià genuí»). Cada altra llengua conserva el seu terme natiu, els valors de 9ffb7fdd6. */
const RETOL_DEL_CAMP = Object.freeze({ ca: 'Entradeta', es: 'Entradilla', en: 'Standfirst', eu: 'Sarrera', gl: 'Entradiña' });

describe('IDEA-377 · Entradeta en valencià, terme natiu a la resta i subtítol i entradeta 1:1 Mur Card ↔ Page', () => {
  test.each([
    ['ca', ca],
    ['es', es],
    ['en', en],
    ['eu', eu],
    ['gl', gl],
  ])('%s · editor.closca.camp.entradilla és el terme natiu de la llengua i inclou les claus diferides de «Desfés l’enganxat»', (codi, dic) => {
    expect(dic['editor.closca.camp.entradilla']).toBe(RETOL_DEL_CAMP[codi]);
    const txEnganxat = textosEnganxatEditor(codi);
    expect(txEnganxat.repartit).toBeTruthy();
    expect(txEnganxat.desfes).toBeTruthy();
    expect(txEnganxat.desfet).toBeTruthy();
  });

  /* D1 · Cap mot «Entradeta» a es/en/eu/gl: ni al rètol ni dins de cap frase («la entradeta»). */
  test.each([
    ['es', es],
    ['en', en],
    ['eu', eu],
    ['gl', gl],
  ])('%s · cap valor del diccionari diu «Entradeta»', (_codi, dic) => {
    const fuites = Object.entries(dic).filter(([, valor]) => typeof valor === 'string' && /entradeta/i.test(valor)).map(([clau]) => clau);
    expect(fuites).toEqual([]);
  });

  /* La unificació valenciana és sencera: cap valor de ca.js diu «entradilla». */
  test('ca · cap valor del diccionari diu «entradilla»', () => {
    const vells = Object.entries(ca).filter(([, valor]) => typeof valor === 'string' && /entradilla/i.test(valor)).map(([clau]) => clau);
    expect(vells).toEqual([]);
  });

  test('TEXTOS_LLAVOR usa Entradeta: i mai Entradilla:', () => {
    expect(TEXTOS_LLAVOR.entradilla.startsWith('Entradeta:')).toBe(true);
    expect(TEXTOS_LLAVOR.entradilla).not.toMatch(/entradilla/i);
  });

  /* K1 (Gauntlet cl27_3) · Una publicació que porta l'entradeta només a `description` (tota nota publicada
     des del Mas, NotesContext · description: resumPublicat, i tota la projecció pública anònima,
     elementDeMurPublic) no pot quedar sense subtítol ni entradeta a la seua UniversalPage mentre la Card la
     pinta: la pàgina la pinta al MATEIX lloc que la Card, l'entradeta (lead ↔ .sp-card-text). */
  test('Paritat 1:1 del subtítol i de l’entradeta entre TargetaDelMur i paginaDElement (incloent post_subtitle vs subtitle, dedup d’entradeta i description)', () => {
    const casos = [
      { id: 'm1', type: 'post', title: 'Festa', post_subtitle: '**Nou** subtítol', subtitle: 'Vell subtítol', entradilla: 'Cos curt', created_at: '2026-11-26T10:00:00Z' },
      { id: 'm2', type: 'post', title: 'Festa', subtitle: 'Subtítol únic', entradilla: 'Entradeta distinta', created_at: '2026-11-26T10:00:00Z' },
      { id: 'm3', type: 'post', title: 'Festa', post_subtitle: 'Mateix text', entradilla: 'Mateix text', created_at: '2026-11-26T10:00:00Z' },
      { id: 'm4', type: 'post', title: 'Festa', description: 'Només **descripció**', created_at: '2026-11-26T10:00:00Z' },
      { id: 'm5', type: 'post', title: 'Festa', post_subtitle: 'Resum', description: 'Resum', created_at: '2026-11-26T10:00:00Z' },
      { id: 'm6', type: 'post', title: 'Festa', post_subtitle: 'Subtítol propi', description: 'Entradeta de la nota', created_at: '2026-11-26T10:00:00Z' },
    ];
    for (const item of casos) {
      const pag = paginaDElement(buildMurDetailSectionMeta({ feedPosts: [item], t: mocks.t }), item, { idioma: 'ca', t: mocks.t });
      const { container, unmount } = render(
        <MemoryRouter rutaInicial="/mur">
          <TargetaDelMur item={item} />
        </MemoryRouter>
      );
      const subCard = container.querySelector('.sp-card-subtitle')?.textContent || undefined;
      const entradetaCard = container.querySelector('p.sp-card-text')?.textContent || undefined;
      expect(subCard, `${item.id} · subtítol`).toBe(pag.subtitle);
      expect(entradetaCard, `${item.id} · entradeta`).toBe(pag.lead);
      /* Cap text de la Card es perd a la pàgina. */
      if (item.description) expect([pag.subtitle, pag.lead], item.id).toContain(entradetaCard);
      unmount();
    }
  });
});

describe('IDEA-380 · dataUltimaPublicacio (Llei Fractal de Barra Taronja)', () => {
  test('tria automàticament la data i hora més recent entre les Cards contingudes', () => {
    const items = [
      { id: '1', created_at: '2026-10-01T08:30:00Z' },
      { id: '2', publish_date: '2026-11-26T18:45:00+01:00' },
      { id: '3', created_at: '2026-11-10T12:00:00Z' },
    ];
    const res = dataUltimaPublicacio(items);
    expect(res.date).toBe('26/11/26');
    expect(res.time).toBeTruthy();
    expect(res.dateTime).toContain('2026-11-26');
  });

  test('sense cap publicació amb data real ni reserva, no inventa cap data', () => {
    expect(dataUltimaPublicacio([{ id: 'sense-data' }])).toEqual({ time: '', date: '', dateTime: '' });
  });

  test('respecta la data de reserva de la pàgina quan és més recent o no hi ha Cards', () => {
    const res = dataUltimaPublicacio([], { reserva: { modificat: '2026-11-26T19:30:00+01:00' } });
    expect(res.date).toBe('26/11/26');
    expect(res.dateTime).toContain('2026-11-26');
  });
});
