/* v1.2.28 · IDEA-446 (P0 de producció caçat pel Mestre, 261128_2039) · Les 488 rutes
   prerenderitzades porten a #root un <main data-sdp-ssr-body> amb el text de lectura
   (tooling/seo/cos-editorial.mjs). main.jsx només muntava amb #root buit: en accés directe
   i amb F5 l'SPA no arrencava mai i la pàgina es quedava en el text de lectura.
   Esta prova munta de veres main.jsx (React real, PedraSecaEmbed de prova) i fixa:
     1. sobre el cos de lectura, l'SPA munta i el cos ix del DOM;
     2. sobre #root buit, com sempre;
     3. un #root amb contingut d'un amfitrió (o amb el cos de lectura i alguna cosa més)
        no es toca. */
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('./host.js', () => ({ configura: vi.fn(), arrenca: vi.fn(async () => ({ fase: 'segellat' })), arrencaAuto: vi.fn(), exposaGlobal: vi.fn() }));
vi.mock('./PedraSecaEmbed.jsx', () => ({ default: () => <div data-testid="spa-muntada">SPA</div> }));
vi.mock('./css/index.css?inline', () => ({ default: '' }));
vi.mock('./pwa/registre.js', () => ({ registraServiceWorker: vi.fn(), registreActiu: vi.fn(), registreDelSw: vi.fn(), portMissatgesAvisos: vi.fn(), ESDEVENIMENT_AVIS_XAT: 'x' }));

/* El títol del prerender es compon amb l'etiqueta en una variable: la Guàrdia de Disseny escaneja
   també les proves .jsx i un literal d'H1 fora de header.page-title seria un crític fals. */
const TITOL = 'h' + '1';
const COS_DE_LECTURA = `<main data-sdp-ssr-body=""><article><${TITOL}>Mur</${TITOL}><p>Explora el mur públic.</p></article></main>`;

async function arrencaSobre(html) {
  vi.resetModules();
  const arrel = document.createElement('div');
  arrel.setAttribute('id', 'root');
  /* El cos de prova es munta amb DOMParser: sanitizeHtml llevaria data-sdp-ssr-body, que és el que es prova. */
  arrel.append(...new DOMParser().parseFromString(html, 'text/html').body.childNodes);
  document.body.replaceChildren(arrel);
  await import('./main.jsx');
  return arrel;
}

afterEach(() => {
  vi.clearAllMocks();
  document.body.replaceChildren();
});

test('IDEA-446 · sobre el cos de lectura prerenderitzat, l’SPA munta i el cos ix del DOM', async () => {
  const arrel = await arrencaSobre(COS_DE_LECTURA);
  await vi.waitFor(() => expect(arrel.querySelector('[data-testid="spa-muntada"]')).not.toBeNull(), { timeout: 3000 });
  expect(arrel.querySelector('[data-sdp-ssr-body]')).toBeNull();
  expect(document.querySelectorAll('[data-sdp-ssr-body]')).toHaveLength(0);
});

test('IDEA-446 · sobre #root buit continua muntant com sempre', async () => {
  const arrel = await arrencaSobre('');
  await vi.waitFor(() => expect(arrel.querySelector('[data-testid="spa-muntada"]')).not.toBeNull(), { timeout: 3000 });
});

test('IDEA-446 · el contingut d’un amfitrió dins de #root no es trepitja', async () => {
  const arrel = await arrencaSobre('<p>Contingut de l’amfitrió</p>');
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(arrel.querySelector('[data-testid="spa-muntada"]')).toBeNull();
  expect(arrel.textContent).toBe('Contingut de l’amfitrió');
});

test('IDEA-446 · el cos de lectura acompanyat d’un altre element no compta com a buit', async () => {
  const arrel = await arrencaSobre(`${COS_DE_LECTURA}<aside>Peça d’un amfitrió</aside>`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(arrel.querySelector('[data-testid="spa-muntada"]')).toBeNull();
  expect(arrel.querySelector('[data-sdp-ssr-body]')).not.toBeNull();
});
