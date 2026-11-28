/* v1.2.28 · C6 (IDEA-410/411, paquet VER-10) · Maquetació editorial de les 149 receptes de «Què dinem?»:
   paràgrafs curts i negretes a l'Elaboració sense alterar cap lletra del llibre, quadres d'icones blancs i arredonits,
   i la situació al llibre («Recepta N … · Totes les receptes») dins de «L’obra i els seus drets». */
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from '../../app/contexts/RouterContext';
import { RECEPTES_QUE_DINEM } from '../../data/patrimoni/queDinem.js';
import { FONT_MAQUETACIO_QUE_DINEM, preparacioEditorialDe } from '../../data/patrimoni/queDinemEditorial.js';
import { empremtaLinies, empremtaText } from '../../data/patrimoni/empremtaQueDinem.js';
import ItemDetailSection from '../detail/ItemDetailSection.jsx';
import { PaginaDeRecepta } from './ReceptaDetailSection.jsx';

vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ t: (_clau, reserva) => reserva, language: 'ca' })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: () => {} }) }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
afterEach(() => { cleanup(); });

const detall = (slug) => render(
  <MemoryRouter rutaInicial={`/receptes/${slug}`}>
    <Routes>
      <Route path="/page/receptes" element={<p>llista</p>} />
      <Route path="/:sectionId/:itemId" element={<ItemDetailSection />} />
    </Routes>
  </MemoryRouter>
);
const textDeSegments = (segments) => segments.map((s) => s.text).join('');

describe('la capa editorial (queDinemEditorial.js) sobre el text literal', () => {
  test('les 149 receptes tenen capa; els segments cobrixen el text viu sense buits i cap negreta té espais a les vores', () => {
    expect(RECEPTES_QUE_DINEM).toHaveLength(149);
    let paragrafs = 0, negretes = 0;
    for (const r of RECEPTES_QUE_DINEM) {
      const blocs = preparacioEditorialDe(r);
      expect(blocs, r.slug).not.toBeNull();
      expect(blocs.map((b) => b.titol)).toEqual(r.preparacio.map((b) => b.titol ?? null));
      blocs.forEach((bloc, i) => {
        expect(bloc.paragrafs.map(textDeSegments).join(' '), `${r.slug}#${i}`).toBe(r.preparacio[i].linies.join(' '));
        for (const segments of bloc.paragrafs) {
          expect(textDeSegments(segments).trim().length).toBeGreaterThan(0);
          expect(textDeSegments(segments)).toBe(textDeSegments(segments).trim());
          for (const s of segments.filter((x) => x.negreta)) expect(s.text).toBe(s.text.trim());
        }
        paragrafs += bloc.paragrafs.length;
        negretes += bloc.paragrafs.flat().filter((s) => s.negreta).length;
      });
    }
    expect([paragrafs, negretes]).toEqual([412, 334]);
    expect(FONT_MAQUETACIO_QUE_DINEM).toMatchObject({ paragrafs: 412, negretes: 334, idees: ['IDEA-410', 'IDEA-411'] });
  });

  test('cada línia original del llibre acaba en una frontera de paràgraf (cap línia es fon amb la següent)', () => {
    for (const r of RECEPTES_QUE_DINEM) {
      preparacioEditorialDe(r).forEach((bloc, i) => {
        const textos = bloc.paragrafs.map(textDeSegments);
        let acc = 0; const fins = new Set(textos.map((t) => (acc += t.length + 1) - 1));
        acc = 0;
        for (const linia of r.preparacio[i].linies) { acc += linia.length; expect(fins.has(acc), `${r.slug}#${i}`).toBe(true); acc += 1; }
      });
    }
  });

  test('si el text no casa amb la capa (una lletra canviada, un text retallat, un bloc de més o un slug estrany) torna null', () => {
    const r = RECEPTES_QUE_DINEM[0];
    const retallada = { ...r, preparacio: [{ titol: null, linies: [r.preparacio[0].linies[0].slice(0, 120)] }] };
    expect(preparacioEditorialDe(retallada)).toBeNull();
    // Gauntlet v1.2.28 · Una sola lletra canviada, amb la mateixa llargària i les mateixes fronteres: la capa ja no s'aplica.
    for (const recepta of RECEPTES_QUE_DINEM) {
      const [primer, ...resta] = recepta.preparacio;
      const linia = primer.linies.at(-1);
      const k = linia.search(/[a-z]/);
      const canviada = linia.slice(0, k) + (linia[k] === 'e' ? 'a' : 'e') + linia.slice(k + 1);
      expect(canviada.length).toBe(linia.length);
      const tocada = { ...recepta, preparacio: [{ ...primer, linies: [...primer.linies.slice(0, -1), canviada] }, ...resta] };
      expect(preparacioEditorialDe(tocada), recepta.slug).toBeNull();
    }
    expect(preparacioEditorialDe({ ...r, preparacio: [...r.preparacio, { titol: null, linies: ['x'] }] })).toBeNull();
    for (const slug of ['constructor', '__proto__', 'no-existix']) expect(preparacioEditorialDe({ ...r, slug })).toBeNull();
    expect(preparacioEditorialDe(null)).toBeNull();
  });

  test('l’empremta és FNV-1a de 32 bits (vectors coneguts) i distingix línies fusionades', () => {
    expect([empremtaText(''), empremtaText('a'), empremtaText('foobar')]).toEqual(['811c9dc5', 'e40c292c', 'bf9cf968']);
    expect(empremtaLinies(['a', 'b'])).not.toBe(empremtaLinies(['a b']));
    expect(empremtaLinies(['a', 2])).toBeNull();
  });
});

describe('/receptes/:slug · Elaboració en paràgrafs i situació al peu', () => {
  test('Pa rústic: 6 paràgrafs amb <strong>, el mateix text i cap marca ** al DOM', async () => {
    const r = RECEPTES_QUE_DINEM[0];
    const { container } = detall(r.slug);
    await screen.findByRole('tablist', { name: 'Tria què vols vore' });
    const elaboracio = container.querySelector('section[data-bloc="elaboracio"]');
    const ps = [...elaboracio.querySelectorAll('div[lang="ca"] > p')];
    expect(ps).toHaveLength(6);
    expect(ps.map((p) => p.textContent).join(' ')).toBe(r.preparacio[0].linies.join(' '));
    expect([...elaboracio.querySelectorAll('strong')].map((s) => s.textContent).slice(0, 3)).toEqual(['desfeu el llevat', 'Pasteu-la', 'uns 15 minuts']);
    expect(container.textContent).not.toContain('**');
    expect(elaboracio.innerHTML).not.toMatch(/<(?!\/?(?:div|p|strong|h3|h4)\b)/);
  });

  test('la situació ja no encapçala la recepta: viu dins de «L’obra i els seus drets», amb l’enllaç al receptari', async () => {
    const r = RECEPTES_QUE_DINEM.find((x) => x.numero === 79);
    const { container } = detall(r.slug);
    const grup = await screen.findByRole('tablist', { name: 'Tria què vols vore' });
    const situacio = `Recepta ${r.numero} de «Què dinem?», pàgina ${r.pagina}`;
    const recepta = container.querySelector('.sdp-recepta');
    expect(recepta.firstElementChild).toBe(grup);
    const obra = screen.getByRole('region', { name: 'L’obra i els seus drets' });
    expect(obra.querySelector('h3 + p').textContent).toBe(`${situacio} · Totes les receptes`);
    expect(within(obra).getByRole('link', { name: 'Totes les receptes' }).getAttribute('href')).toBe('/page/receptes');
    expect(screen.getAllByRole('link', { name: 'Totes les receptes' })).toHaveLength(1);
    expect(container.textContent.indexOf(situacio)).toBeGreaterThan(container.textContent.indexOf('Elaboració'));
  });

  test('una recepta sense capa (text alterat) es pinta per línies literals, com abans', () => {
    const r = RECEPTES_QUE_DINEM[0];
    const tocada = { ...r, slug: 'pa-rustic', preparacio: [{ titol: null, linies: ['Primera línia.', 'Segona línia.'] }] };
    const { container } = render(<MemoryRouter rutaInicial="/receptes/pa-rustic"><PaginaDeRecepta recepta={tocada} /></MemoryRouter>);
    const ps = [...container.querySelectorAll('section[data-bloc="elaboracio"] div[lang="ca"] > p')];
    expect(ps.map((p) => p.textContent)).toEqual(['Primera línia.', 'Segona línia.']);
    expect(container.querySelector('section[data-bloc="elaboracio"] strong')).toBeNull();
  });
});

describe('quadres d’icones blancs i arredonits (diferit-receptes.css)', () => {
  const css = readFileSync(`${process.cwd()}/src/css/diferit-receptes.css`, 'utf8');
  const regla = (selector) => css.match(new RegExp(`\\n\\s*${selector.replace(/[.[\]"=]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  test('fons de targeta, vora fina de token i radi m; la mida de 96 px no canvia', () => {
    const quadrat = regla('.sdp-recepta__quadrats .sp-card-calendar-badge');
    expect(quadrat).toMatch(/border: 1px solid var\(--sdp-vora\);/);
    expect(quadrat).toMatch(/border-radius: var\(--sdp-radi-m\);/);
    expect(quadrat).toMatch(/background-color: var\(--sdp-fons-targeta\);/);
    expect(quadrat).toMatch(/width: 96px;/);
    expect(quadrat).toMatch(/height: 96px;/);
    expect(quadrat).not.toMatch(/border-radius: 0|border: none|--sdp-fons-app|padding/);
    expect(css).toMatch(/forced-colors: active\)[\s\S]*border: 2px solid ButtonText;/);
  });

  test('Gauntlet v1.2.28 · en passar el ratolí pel quadre triat, la vora continua sent la d’acció (Highlight amb colors forçats)', () => {
    // La vora de hover (0,3,1) guanyava la del triat (0,3,0): la regla «triat + hover» (0,4,1) la torna a fixar.
    expect(regla('.sdp-recepta__quadrats button.sp-card-calendar-badge[aria-selected="true"]:hover')).toMatch(/border-color: var\(--sdp-accio\);/);
    const forcats = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forcats).toMatch(/button\.sp-card-calendar-badge\[aria-selected="true"\]:hover \{\s*border-color: Highlight;/);
  });
});
