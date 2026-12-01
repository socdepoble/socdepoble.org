/**
 * Grup E de l'Onada 4 (prompt 261008_1201, tasca 2; decisió del Mestre del
 * 261008: el «Sóc de Poble loguejat» és l'ENTITAT socdepoble) · Una pàgina del
 * sistema que el Mur signa com a «Sóc de Poble» (isSystem), oberta des del
 * Bloc de l'entitat, es llig com la seua ruta: les props de TextSection
 * (propsDePaginaDeText) i el cos pel mateix camí (CosDeLaPagina). Només
 * lectura: «Obri la pàgina» a la seua ruta, Compartir amb eixe enllaç,
 * Comentar al xat comú de la pàgina, l'acció gran si en té (El Xat) i, al
 * peu, el que l'entitat ja té publicat al Mur, sense ella mateixa.
 * Onada 10 (261010; pla 261010_1121; decisió M2 del Mestre del 261010) · La
 * Consola i el Cervell es lligen com /page/consola i /page/cervell: el botó
 * «Obrir…» davall de l'H1 i repetit al final, darrere del cos, que ara són
 * sis paràgrafs (girada la prova [DEFECTE] de l'article buit).
 * Gauntlet 261030, cicle 2 (ordres del Mestre del 30-10-2026, decisions
 * 261030) · DEROGA els «sis paràgrafs»: el cos de la Consola i del Cervell
 * seguix la llei T8 (lleiT8Prova.js), entradilla → H3 → p, H4 i ul.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), toast: vi.fn(), pagina: null, t: (_, alternativa) => alternativa,
  identitat: null, core: null, media: { status: 'ready', mediaItems: [] }, mur: null
}));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mocks.toast }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: mocks.t }),
  /* Sense UIProvider: fora de l'app, cap crida al port. */
  useUIState: () => { throw new Error('fora de l’app'); }
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => ({ currentUser: { id: 'U' } }) }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => mocks.identitat }));
vi.mock('../mur/MurContext', () => ({ useMur: () => mocks.mur }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => mocks.core }));
vi.mock('../multimedia/MultimediaContext', () => ({ useMultimedia: () => mocks.media }));
/* La pàgina de veres, però amb les props a la vista. */
vi.mock('../../components/universal/UniversalPage', async (importOriginal) => {
  const real = await importOriginal();
  return { UniversalPage: (props) => { mocks.pagina = props; return React.createElement(real.UniversalPage, props); } };
});

import { PublicacioDetall } from './PublicacioDetall.jsx';
import { publicacioComANota } from './masDeLUsuari.js';
import { targetesDeSistema } from '../mur/targetesMur.js';
import { propsDePaginaDeText } from '../text/paginaDeText.js';
import { PAGE_COPY } from '../text/pageContent.js';
import { infraccionsDelCosPintat } from '../../../tests/helpers/lleiT8Prova.js';
import { ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG } from '../../data/identitatsSeed.js';
import { TEXTOS_COMENTAR } from '../../components/PedraSeca/organismes/textosComentar.js';

const SISTEMA = targetesDeSistema(PAGE_COPY);
const pagina = (clau) => publicacioComANota(SISTEMA.find((targeta) => targeta.id === clau), 'mur');
const escriu = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pagina = null;
  mocks.identitat = { actor: { tipus: 'entitat', id: ENTITAT_PILOT_ID, slug: ENTITAT_PILOT_SLUG, rol: 'owner' } };
  mocks.core = { status: 'ready', pageCopy: PAGE_COPY, refresh: () => {} };
  mocks.mur = { status: 'ready', refresh: vi.fn(), sortedFeedPosts: [], sortedMarketItems: [], sortedEvents: [] };
  escriu.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: escriu }, configurable: true });
});
afterEach(cleanup);

/* El menú de Comentar de la barra blava i la seua via (patró de ConnexioDetall.test.jsx). */
const destiXat = () => {
  const url = new URL(mocks.navigate.mock.calls.at(-1)[0], 'http://localhost');
  return { cami: url.pathname, ...Object.fromEntries(url.searchParams) };
};
function via(container, nom) {
  const boto = container.querySelector('header.bar-blue .sp-card-actions').children[1];
  expect(boto.getAttribute('aria-label')).toBe('Comentar');
  if (boto.getAttribute('aria-expanded') !== 'true') fireEvent.click(boto);
  return within(container.querySelector('header.bar-blue [role="menu"]')).getByRole('menuitem', { name: nom });
}

describe('PublicacioDetall · una pàgina del sistema', () => {
  test('es llig com la seua ruta: les props de TextSection, la data del copy i el cos de la pàgina', () => {
    const { container } = render(<PublicacioDetall item={pagina('projecte')} />);
    expect(mocks.pagina).toMatchObject({
      ...propsDePaginaDeText(PAGE_COPY.projecte, 'projecte', mocks.t),
      chrome: 'context', layout: 'contained', onConnect: false
    });
    expect(container.querySelector('header.page-title h1').textContent).toContain(PAGE_COPY.projecte.title);
    const cos = container.querySelector('article.cms-preview');
    expect(cos).not.toBeNull();
    expect(cos.textContent.trim().length).toBeGreaterThan(0);
    // Només lectura: cap editor ni camp editable.
    expect(container.querySelector('[contenteditable]')).toBeNull();
    expect(container.querySelector('.sdp-editor-shell-atomic')).toBeNull();
  });

  test('«Obri la pàgina» porta a la seua ruta (mainHref), mai a /mur/:id', () => {
    render(<PublicacioDetall item={pagina('projecte')} />);
    expect(screen.queryByRole('button', { name: 'Obri al Mur' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Obri la pàgina' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/projecte');
  });

  test('Compartir envia l’enllaç de la pàgina, no el del Bloc', async () => {
    render(<PublicacioDetall item={pagina('xat')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }));
    await waitFor(() => expect(escriu).toHaveBeenCalledWith(new URL('/page/xat', window.location.origin).href));
    expect(escriu.mock.calls[0][0]).not.toContain('nota=');
  });

  test('Comentar «En públic» obri el xat comú de la pàgina, com la seua targeta del Mur', () => {
    const { container } = render(<PublicacioDetall item={pagina('constitucio')} />);
    expect(mocks.pagina.objecte).toMatchObject({ tipus: 'pagina', ruta: '/constitucio' });
    fireEvent.click(via(container, TEXTOS_COMENTAR.public[1]));
    expect(destiXat()).toMatchObject({ cami: '/xat', sobre: 'pagina:/constitucio', ruta: '/constitucio' });
  });

  test('El Xat porta la seua acció gran davall de l’H1 («Anar al xat» cap a /xat); una pàgina sense, cap', () => {
    const { unmount } = render(<PublicacioDetall item={pagina('xat')} />);
    expect(mocks.pagina.accioPrincipal).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Anar al xat' }).getAttribute('href')).toBe('/xat');
    // Onada 10 · El Xat no repetix res al final: un sol botó, dalt.
    expect(document.querySelector('.sdp-pagina-accio')).toBeNull();
    unmount();
    const { container } = render(<PublicacioDetall item={pagina('projecte')} />);
    expect(Object.hasOwn(mocks.pagina, 'accioPrincipal')).toBe(false);
    // P1-60 · el cos del Projecte porta el seu accés a la Wiki dins de l'article; cap porta de pàgina fora.
    expect([...container.querySelectorAll('.sdp-pagina-accio')].filter((caixa) => !caixa.closest('article.cms-preview'))).toEqual([]);
  });

  /* Onada 10 (261010; pla 261010_1121; decisió M2 del Mestre del 261010) · El
     lector pinta la pàgina «com la seua ruta»: a /page/consola i
     /page/cervell el botó «Obrir…» va dalt (accioPrincipal, dins del bloc de
     l'H1) i repetit al final, dins de div.sdp-pagina-accio, l'últim fill de
     l'article i just darrere del cos. Les targetes del peu («Ja publicat al
     Mur») ja no porten cap «Obrir…»: només n'hi ha dos. */
  test.each([
    ['consola', 'Obrir la Consola', '/consola'],
    ['cervell', 'Obrir el Cervell', '/consola/explorador']
  ])('Onada 10 · %s: «%s» davall de l’H1 i repetit al final, darrere del cos', (clau, verb, desti) => {
    const { container } = render(<PublicacioDetall item={pagina(clau)} />);
    expect(mocks.pagina.accioPrincipal).toBeTruthy();
    const botons = screen.getAllByRole('link', { name: verb });
    expect(botons.map((boto) => boto.getAttribute('href'))).toEqual([desti, desti]);
    expect(botons[0].closest('header.page-title .page-title-accio')).not.toBeNull();
    const caixa = botons[1].closest('.sdp-pagina-accio');
    expect(caixa).not.toBeNull();
    expect(caixa.previousElementSibling).toBe(container.querySelector('article.cms-preview'));
    expect(caixa.parentElement.lastElementChild).toBe(caixa);
    expect(container.querySelectorAll('.sdp-pagina-accio')).toHaveLength(1);
  });

  /* P0-25 / IDEA-96 (Onada R6, Bloc 1; ordre del Mestre) · Fora les Cards
     «Ja publicat al Mur» de /notes: tampoc al peu d'una pàgina del sistema. */
  test('cap peu «Ja publicat al Mur» ni cap Card de les altres pàgines de l’entitat', () => {
    const { container } = render(<PublicacioDetall item={pagina('xat')} />);
    expect(screen.queryByRole('region', { name: 'Ja publicat al Mur' })).toBeNull();
    expect(container.querySelector('.sdp-pagina-peu')).toBeNull();
    expect(container.querySelector('.sp-card-title')).toBeNull();
  });

  /* Revisió del grup E (troballa 2) · /disseny munta DesignSection, /notes el
     Bloc i /wikidepoble la Wiki: cap de les tres pinta el text de PAGE_COPY, i
     paginaDeText.js ja les deixa fora del lector de connexions perquè «el
     lector mostraria una pàgina que no és la de la ruta». Ací, igual: la
     capçalera de la seua targeta del Mur i «Obri la pàgina», sense cos. Les
     altres nou són pàgines de text de la seua ruta i porten el cos, amb text.
     Onada 8 (261009) · Nou: la Consola i el Cervell hi entren com a pàgines
     de text (/page/consola i /page/cervell). Abans, deu pàgines.
     Onada 10 (261010; pla 261010_1121; decisió del Mestre del 261010) · La
     Consola i el Cervell ja tenen cos (sis paràgrafs a PAGE_COPY): la llista
     COS_BUIT de l'Onada 8 queda buida i es retira, i totes dues entren en
     esta comprovació com qualsevol pàgina de text.
     Ordre del Mestre 261026_2126 (P1-38) · Descàrregues i Aplicacions
     (/page/descarregues) hi entra com a pàgina de text: ara en són deu, i
     tretze pàgines en total.
     Ordre del Mestre (30-10-2026; candidatura NLnet NGI Fediversity) ·
     «Candidatura Europea NLnet · NGI Fediversity» (/page/fediversity) hi
     entra com a pàgina de text: ara en són onze, i catorze en total.
     9c1e6e333 (261107_0455, «publish 5 heritage cards in Mur») ·
     targetesDeSistema hi afig les cinc pàgines de patrimoni (Anatomia rural,
     Herbari, Banc de llavors, Rutes de poble i Arbres monumentals), totes de
     text: ara en són setze, i dènou en total.
     P0-51 / IDEA-182 (Mestre, 261108 02:49; R53) · Anatomia rural ix de les
     targetes del Mur: l'article complet del Pou de Neu és l'única targeta
     amb eixa portada. Ara en són quinze de text, i díhuit en total.
     R16b · «Què dinem?» (/page/receptes, la pàgina de l'Onada R14) hi entra
     com a cinquena pàgina de patrimoni, de text: ara en són setze de text, i
     dènou en total.
     v1.2.24 · costura R32.75 · IDEA-340 (ordre del Mestre) · «Reconeixements i
     fonts d'inspiració» (/page/reconeixements, R32.61 dins de R32.75), la
     Notícia #1 del Mur, hi entra com a pàgina de text: ara en són dèsset de
     text, i vint en total. */
  const SENSE_COS = ['disseny', 'notes', 'wikidepoble', 'cada-cosa-al-seu-lloc']; // R32.86 · el joc és una ruta d'aplicació, com Disseny
  test('una pàgina del sistema que no és de text (Disseny, Notes, Wiki) no pinta cap cos: la capçalera i «Obri la pàgina»', () => {
    /* PRODUCCIO-02 (R15b) · Sense VITE_SDP_CURADORIA_CULTURAL=1 (producció), La IAIA Sabuda no és cap targeta:
       dènou. Amb la bandera, hi torna (vint) i es llig com les altres.
       v1.2.24 · costura R32.75 · Amb Reconeixements, vint sense la bandera i vint-i-una amb ella. */
    /* v1.2.26 · IDEA-367 (Llibre Mestre, 23:06, punt 3) · El Mur porta també la card del llibre «Què dinem?» (22 i 23
       amb la bandera). No és cap pàgina de Sóc de Poble (P0-115: la signa l'associació, isSystem fals) i el Bloc no la
       llig com a pàgina del sistema: el recorregut és el de les pàgines de Sóc de Poble. */
    // KIT_G5 (v1.2.30) · + L'Ànima de la IAIA, de nou pàgina del sistema al Mur.
    expect(SISTEMA).toHaveLength(23);
    expect(SISTEMA.map(item => item.id)).not.toContain('la-iaia-sabuda');
    expect(SISTEMA.filter(item => !item.isSystem).map(item => item.id)).toEqual(['que-dinem']);
    vi.stubEnv('VITE_SDP_CURADORIA_CULTURAL', '1');
    let ambCuradoria;
    try { ambCuradoria = targetesDeSistema(PAGE_COPY); } finally { vi.unstubAllEnvs(); }
    expect(ambCuradoria).toHaveLength(24);
    expect(ambCuradoria.map(item => item.id)).toContain('la-iaia-sabuda');
    expect(ambCuradoria.filter(item => item.id !== 'la-iaia-sabuda')).toEqual(SISTEMA);
    expect(new Set(ambCuradoria.map(item => item.id)).size).toBe(24);
    expect(ambCuradoria.map(item => item.id)).not.toContain('anatomia-rural');
    for (const targeta of ambCuradoria.filter(item => item.isSystem)) {
      const { container, unmount } = render(<PublicacioDetall item={publicacioComANota(targeta, 'mur')} />);
      const cos = container.querySelector('article.cms-preview');
      if (SENSE_COS.includes(targeta.id)) expect([targeta.id, cos]).toEqual([targeta.id, null]);
      else expect([targeta.id, cos.textContent.trim().length > 0]).toEqual([targeta.id, true]);
      expect(container.querySelector('header.page-title h1').textContent).toContain(PAGE_COPY[targeta.id].title);
      fireEvent.click(screen.getByRole('button', { name: 'Obri la pàgina' }));
      expect(mocks.navigate).toHaveBeenLastCalledWith(targeta.mainHref);
      unmount();
    }
  });

  /* Onada 10 (261010; pla 261010_1121; decisió del Mestre del 261010) ·
     Girada la prova [DEFECTE] de l'Onada 8 (261009; requeriments
     261009_1300, punt 1: «fantasmes»), que reproduïa un
     <article class="cms-preview"> buit perquè la Consola i el Cervell no
     tenien cos. Ara en tenen, pel camí de sempre (CosDeLaPagina), els
     mateixos de /page/consola i /page/cervell.
     Gauntlet 261030, cicle 2 (ordres del Mestre del 30-10-2026; troballa
     proves-roges-sis-paragrafs-consola-cervell) · Ja no són «sis paràgrafs»:
     el cos pintat és el de PAGE_COPY, peça a peça, amb la llei T8
     (entradilla → H3, p, H4 i ul), i a la Consola, la caldera de coure. */
  test('Onada 10 i cicle 2 · la Consola i el Cervell tenen cos: el de PAGE_COPY, amb la llei T8, cap article buit', () => {
    for (const clau of ['consola', 'cervell']) {
      expect([clau, typeof PAGE_COPY[clau].html]).toEqual([clau, 'string']);
      const { container, unmount } = render(<PublicacioDetall item={pagina(clau)} />);
      const cos = container.querySelector('article.cms-preview');
      expect([clau, cos.textContent.trim().length > 0]).toEqual([clau, true]);
      expect([clau, infraccionsDelCosPintat(cos, PAGE_COPY[clau].html)]).toEqual([clau, []]);
      expect([clau, Boolean(cos.querySelector('img[src="/assets/uploads/consola-caldera.webp"]'))]).toEqual([clau, clau === 'consola']);
      unmount();
    }
  });

  test('el Foraster no veu cap peu', () => {
    mocks.identitat = { actor: { tipus: 'persona', id: '00000000-0000-4000-8000-0000000c0f1d', rol: 'convidat' } };
    const { container } = render(<PublicacioDetall item={pagina('projecte')} />);
    expect(container.querySelector('.sdp-pagina-peu')).toBeNull();
  });
});
