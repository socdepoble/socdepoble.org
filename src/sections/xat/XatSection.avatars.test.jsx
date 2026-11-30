/**
 * Onada 3 · AV (integració final) · Les cares del Xat, traçades des de cada
 * font fins al DOM de la secció de veres (XatSection → XatWorkspace), amb la
 * base del paquet fixada com ho fa l'element <soc-de-poble> en un amfitrió
 * (PedraSecaEmbed.jsx, _aplicaBaseRecursos: fixaBaseRecursos i, d'un altre
 * origen, permetOrigenMitjans).
 *
 * El context NO es burla: es dona per XatContext.Provider. Així, sense sessió,
 * la llista és la del FakeChatOnboarding de veres. A gentdelatorre.net (llegit
 * en només lectura, revisió AV) l'element porta poble="la-torre-de-les-macanes"
 * i els Ajustos de WordPress, nomPoble «La Torre»: la fila del poble es diu
 * «La Torre» i, sense avatar_url (paquet 1.0.1), fa «LT». Amb sessió, el
 * servidor titula la comunitat «La Torre de les Maçanes», que també fa «LT».
 * Les dues formes hi són (PRODUCCIO, TITOL_DEL_SERVIDOR).
 *
 * Fonts: la mostra sense sessió (la IAIA, Sóc de Poble, la comunitat del
 * poble), i amb sessió les dades amb la forma del node (missatges.mapejaFil):
 * un recurs propi '/assets/…', una URL d'un origen permés, una data:image, un
 * grup amb imatge pròpia, la comunitat del poble sense imatge (la cara del
 * poble) i una foto PUJADA, que el node desa com a 'sdp-media://…' i només el
 * port pot resoldre (CaraXat → AvatarResolt).
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import XatSection from './XatSection';
import { XatContext } from './XatContext';
import { agrupaComunitats, mapejaFil } from './missatges.js';
import { buidaEsborranys } from './esborranys.js';
import { fixaBaseRecursos } from '../../config/assetResolver.js';
import { permetOrigenMitjans } from '../../utils/sanitize.js';
import { BENVINGUDA_IAIA } from '../../data/identitatsSeed.js';
import { rutaDEntrada } from '../../config/rutaEntrada.js';
import { AGENTS_MAP } from '../../data/agentsSeed.js';
import { CARA_DE_LA_IAIA } from '../../data/xatsPerDefecte.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';
import { TEXTOS_MODE_SENIOR } from '../../config/textosModeSenior.js';
import { delVal } from '../../config/storage.js';
import { TEXTOS_BENVINGUDA_FORASTER, desaBenvingudaForasterTancada } from './components/acollidaForasterXatModel.js';
import { ATRIBUT_SENIOR, SENIOR_KEY, reiniciaMemoriaSenior } from '../../config/theme.js';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  threadId: null,
  params: new URLSearchParams(),
  externalConfig: {},
  towns: [],
  mitjans: true,
  resol: vi.fn(),
  /* v1.2.17 · Gauntlet R1 (L1-02) · Camps de més de useUIState (la llengua demanada i la carregada). */
  ui: {}
}));

vi.mock('../../app/contexts/RouterContext', async () => {
  const { createElement } = await import('react');
  return {
    useNavigate: () => mocks.navigate,
    useLocation: () => ({ pathname: mocks.threadId ? `/xat/${mocks.threadId}` : '/xat' }),
    useSearchParams: () => [mocks.params],
    useParams: () => ({ threadId: mocks.threadId }),
    useRouter: () => ({ navigate: mocks.navigate, currentPath: '/xat' }),
    Link: ({ to, children, className, ...rest }) => createElement('a', { href: to, className, ...rest }, children)
  };
});
vi.mock('../../pages/NotFoundPage', () => ({ default: () => null }));
vi.mock('../text/TextSection', async () => {
  const { createElement } = await import('react');
  return { default: ({ pageKey }) => createElement('div', { 'data-testid': 'document-per-defecte' }, pageKey) };
});
/* Pla 261027_0845 (Guarda Nocturna), P1-55 · Amb ?comunitat= en ample, la
   columna dreta pinta la pàgina viva de la comunitat (diferida): una marca,
   que les proves d'ací miren la columna de llista i els avatars. Les seues
   proves són a components/FitxaVivaDeComunitat.test.jsx. */
vi.mock('./components/FitxaVivaDeComunitat.jsx', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('div', { 'data-testid': 'fitxa-viva-de-comunitat' }) };
});
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => ({ status: 'ready', pageCopy: {}, towns: mocks.towns }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: (_, alternativa) => alternativa, resolveAsset: (v) => v }),
  useUIState: () => ({ language: 'ca', locale: 'ca-ES', externalConfig: mocks.externalConfig, ...mocks.ui })
}));
vi.mock('../notes/NotesDataContext', () => ({ useNotesData: () => ({ creaNota: vi.fn() }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() })
}));
/* El port: la capacitat 'mitjans' i la seua resolució, com la del node
   (storage.js: getPublicUrl del bucket públic). La resta, el mòdul de veres. */
vi.mock('../../data/backendPort.js', async (importOriginal) => ({
  ...(await importOriginal()),
  teCapacitat: (cap) => cap === 'mitjans' && mocks.mitjans,
  resolveAsset: (ref, opcions) => mocks.resol(ref, opcions)
}));

Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
  configurable: true,
  get() { return 1280; }
});

const PAQUET = 'https://amfitrio.example/wp-content/plugins/socdepoble-enxufe/dist';
const NODE = 'https://node.example';
const POBLE = { id: 'la-torre-de-les-macanes', nom: 'Gent de la Torre' };
const CARA = '/assets/towns/la-torre-de-les-macanes/2.jpg';
const TORRE = { id: POBLE.id, title: 'La Torre de les Maçanes', image_url: '/assets/towns/la-torre-de-les-macanes/1.jpg', avatar_url: CARA };
/* Onada 6 (tasca 12) · La IAIA arriba amb l'avatar del padró i el xat pinta la
   seua cara: la il·lustració «Festa del Poble», retallada per l'enquadrament
   'iaia' d'Avatar (CaraXat). */
const IAIA_PADRO = AGENTS_MAP.IAIA.avatar_url;
const IAIA = CARA_DE_LA_IAIA.src;
const LOGO = '/assets/system/ui/logo-socdepoble-cuadrat-verd.svg';
/* Onada 8 (261009) · El logo de la llavor (AJUDA, sense sessió) és el PNG.
   LOGO, l'SVG d'abans, continua sent la dada que porta una fila del servidor. */
const LOGO_PNG = '/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png';
const COLLA = '/assets/uploads/avatars/mixa-comic.png';
const GOOGLE = 'https://lh3.googleusercontent.com/a/pepa=s96-c';
const DADA = 'data:image/png;base64,iVBORw0KGgo=';
const PUJADA = 'sdp-media://mitjans/11111111-2222-3333-4444-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/avatars/foto.webp';
const PUJADA_RESOLTA = `${NODE}/storage/v1/object/public/${PUJADA.slice('sdp-media://'.length)}`;

/* El context del Xat amb els camps que llig XatWorkspace. */
function context(extra = {}) {
  return {
    scopeKey: 'A',
    ambitEstable: 'P',
    status: 'ready',
    avis: null,
    chatThreads: [],
    getThreadMessages: () => [],
    sendChatMessage: vi.fn(async () => []),
    obriFil: () => {},
    creaFil: vi.fn(),
    cercaMembres: vi.fn(async () => []),
    totalNoLlegits: 0,
    hiHaMesAntics: () => false,
    carregantAntics: () => false,
    carregaMesAntics: () => {},
    reintenta: () => {},
    descartaFallit: () => {},
    marcaVist: () => {},
    comunitats: [],
    contactesFrequents: [],
    marcaLlegides: () => 0,
    obriFilDePagina: vi.fn(async () => null),
    joId: 'jo',
    joNom: 'Javi',
    senseSessio: false,
    modeDades: 'remote',
    consumixEntrada: undefined,
    ...extra
  };
}

/* La configuració efectiva de gentdelatorre.net: l'atribut poble de l'element
   guanya al global (PedraSecaEmbed, composaCapes) i el nom ve dels Ajustos. */
const PRODUCCIO = { poble: POBLE.id, nomPoble: 'La Torre' };
/* Amb sessió, el títol de la comunitat el posa el servidor (towns.name). */
const TITOL_DEL_SERVIDOR = 'La Torre de les Maçanes';

/* Sense sessió en remot, com a gentdelatorre.net (XatContext: joId null). */
const senseSessio = () => context({ joId: null, joNom: null, senseSessio: true });

/* Amb sessió: les converses amb la forma del node (Conversa → mapejaFil). */
/* Onada R24 · IDEA-260 (a), C2 · Un directe sense cap missatge (ultimSeq 0) ja no
   es llista fins al primer (unaFilaPerPersona.js, com WhatsApp): els directes
   d'esta llista porten l'últim missatge que ja deia el seu `ultimAl`. */
const AMB_UN_MISSATGE = Object.freeze({ ultimText: 'Hola', ultimSeq: 1, llegitFinsSeq: 1 });
function ambSessio({ titolComunitat = POBLE.nom } = {}) {
  const ara = new Date().toISOString();
  const subjecte = { tipus: 'poble', id: '44444444-4444-4444-8444-444444444444', ruta: `/pobles/${POBLE.id}`, titol: titolComunitat };
  const fils = [
    { id: 'c-torre', tipus: 'comunitat', titol: titolComunitat, subjecte, imatgeUrl: null },
    { id: 'a-torre', tipus: 'canal', titol: 'Avisos', comunitatId: 'c-torre', subjecte, rol: 'membre', ultimAl: ara },
    { id: 'g-torre', tipus: 'grup', titol: 'General', comunitatId: 'c-torre', subjecte, rol: 'membre', ultimAl: ara },
    /* P1-70 (261029) · La IAIA es reconeix per id, mai pel nom: sense, la fila de reserva hi posaria la de veres. */
    { id: 'f-iaia', tipus: 'directe', titol: 'IAIA MarIA', imatgeUrl: IAIA_PADRO, ultimAl: ara, altres: [{ id: IAIA_ID, tipus: 'ia', nom: 'IAIA MarIA' }] },
    { id: 'f-sdp', tipus: 'directe', titol: 'Sóc de Poble', imatgeUrl: LOGO, ultimAl: ara, ...AMB_UN_MISSATGE },
    { id: 'g-colla', tipus: 'grup', titol: 'Colla de la Font', imatgeUrl: COLLA, ultimAl: ara },
    { id: 'f-pepa', tipus: 'directe', titol: 'Pepa', imatgeUrl: GOOGLE, ultimAl: ara, ...AMB_UN_MISSATGE },
    { id: 'f-dada', tipus: 'directe', titol: 'Dada', imatgeUrl: DADA, ultimAl: ara, ...AMB_UN_MISSATGE },
    { id: 'f-maria', tipus: 'directe', titol: 'Maria Pujada', imatgeUrl: PUJADA, ultimAl: ara, ...AMB_UN_MISSATGE }
  ].map((f) => mapejaFil(f));
  return context({ chatThreads: fils, comunitats: agrupaComunitats(fils) });
}

const munta = (valor) => render(<XatContext.Provider value={valor}><XatSection /></XatContext.Provider>);
const llista = () => screen.getByRole('list', { name: 'Converses' });
/* { nom: src | null } de cada avatar d'un element (null: les inicials). */
const caresDe = (element) => Object.fromEntries([...element.querySelectorAll('.sdp-avatar')]
  .map((avatar) => [avatar.getAttribute('title'), avatar.querySelector('img')?.getAttribute('src') ?? null]));
/* El rail de la closca (RailXat: <aside aria-label="Menú">), plegat o desplegat. */
const rail = () => document.querySelector('aside.sdp-workspace-column[aria-label="Menú"]');
/* Totes les imatges d'avatar del document: la llista, el rail, la fitxa i la vista. */
const totesLesImatges = () => [...document.querySelectorAll('img.sdp-avatar__imatge')].map((img) => img.getAttribute('src'));

/* Cap <img> d'avatar demana un recurs propi a l'arrel de l'amfitrió ni porta
   una referència que el navegador no sap carregar. */
function capImatgeTrencada() {
  const srcs = totesLesImatges();
  expect(srcs.length).toBeGreaterThan(0);
  expect(srcs.filter((src) => src.startsWith('/assets/'))).toEqual([]);
  expect(srcs.filter((src) => src.startsWith('sdp-media:'))).toEqual([]);
  expect(srcs.filter((src) => src.includes('/assets/') && !src.startsWith(`${PAQUET}/assets/`))).toEqual([]);
}

const ambLaBaseDelPaquet = () => {
  fixaBaseRecursos(PAQUET);
  permetOrigenMitjans(PAQUET);
};

beforeAll(() => {
  /* runtime.js:41 · l'origen del node és un origen de mitjans permés. */
  permetOrigenMitjans(NODE);
});
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  mocks.navigate.mockReset();
  mocks.threadId = null;
  mocks.params = new URLSearchParams();
  mocks.externalConfig = { poble: POBLE.id, nomPoble: POBLE.nom };
  mocks.towns = [TORRE];
  mocks.mitjans = true;
  mocks.ui = {};
  mocks.resol.mockReset();
  mocks.resol.mockImplementation(async (ref) => `${NODE}/storage/v1/object/public/${ref.slice('sdp-media://'.length)}`);
  buidaEsborranys();
  desaBenvingudaForasterTancada(false);
});
afterEach(() => {
  cleanup();
  fixaBaseRecursos('/');
  desaBenvingudaForasterTancada(false);
});

/* Gauntlet 261016 (Bloc 3.6) · Quatre files des d'ara: Javi Llinares, amb la
   seua foto del padró pilot (mai el logo de l'entitat), també a la mostra. */
/* P1-70 (marató nocturna 261101, T5.2) · Pintada amb la miniatura de 256 px
   de la mateixa foto (CaraXat · caresLleugeres.js): la fila no arrossega la de
   1200 px. La foto gran continua sent la del padró (avatar_url). */
const FOTO_JAVI = AGENTS_MAP.JAVI.avatar_miniatura;

test('sense sessió a un amfitrió (el cas del Mestre): les quatre files porten la seua cara i pengen del paquet', () => {
  ambLaBaseDelPaquet();
  munta(senseSessio());
  expect(caresDe(llista())).toEqual({
    [POBLE.nom]: `${PAQUET}${CARA}`,
    'IAIA MarIA': `${PAQUET}${IAIA}`,
    'Sóc de Poble': `${PAQUET}${LOGO_PNG}`,
    'Javi Llinares': `${PAQUET}${FOTO_JAVI}`
  });
  capImatgeTrencada();
});

/* Gauntlet 261016_1530 (Bloc 3.6.1; revisió adversarial de B1) · El xat de
   mostra sense sessió pinta els mateixos 4 actors en el mateix ordre que el
   de veres: la comunitat de Sóc de Poble, Javi Llinares, la comunitat del
   poble i la IAIA. Ho fixa la llista PINTADA amb el FakeChatOnboarding de
   veres (no l'ordre dels fils del context, que no és el de la pantalla). I
   cap fila directa «Sóc de Poble»: només la de la comunitat. */
test('Bloc 3.6.1 · sense sessió, la mostra de veres pinta els quatre actors en l’ordre de l’ordre, sense cap directe «Sóc de Poble»', () => {
  munta(senseSessio());
  const files = [...llista().querySelectorAll(':scope > li[data-clau]')];
  const nomDe = (li) => li.querySelector('.sdp-avatar')?.getAttribute('title') ?? null;
  expect(files.length).toBeGreaterThanOrEqual(4);
  expect(files.slice(0, 4).map((li) => [li.getAttribute('data-clau'), nomDe(li)])).toEqual([
    ['comunitat:fake-sdp', 'Sóc de Poble'],
    ['fake-javi', 'Javi Llinares'],
    ['comunitat:fake-poble', POBLE.nom],
    ['fake-iaia', 'IAIA MarIA']
  ]);
  expect(files.filter((li) => nomDe(li) === 'Sóc de Poble').map((li) => li.getAttribute('data-clau'))).toEqual(['comunitat:fake-sdp']);
  expect(files.some((li) => li.getAttribute('data-clau') === 'fake-sdp')).toBe(false);
});

test('sense sessió i sense base (dev): les mateixes cares, amb la ruta de sempre', () => {
  munta(senseSessio());
  expect(caresDe(llista())).toEqual({ [POBLE.nom]: CARA, 'IAIA MarIA': IAIA, 'Sóc de Poble': LOGO_PNG, 'Javi Llinares': FOTO_JAVI });
  expect(totesLesImatges().every((src) => src.startsWith('/assets/'))).toBe(true);
});

/* Onada 6 (tasca 12) · Només la IAIA porta l'enquadrament de la cara. */
test('la cara de la IAIA porta l’enquadrament «iaia», a la llista amb sessió i sense; cap altra cara', () => {
  for (const valor of [senseSessio(), ambSessio()]) {
    munta(valor);
    const enquadrats = [...llista().querySelectorAll('.sdp-avatar--enquadrat')].map((a) => a.getAttribute('title'));
    // L'assistent local i, si ja existix, el directe anterior conserven la mateixa identitat.
    expect(enquadrats).toEqual(valor.senseSessio ? ['IAIA MarIA'] : ['IAIA MarIA', 'IAIA MarIA']);
    expect(llista().querySelector('.sdp-avatar[title="IAIA MarIA"]').classList.contains('sdp-avatar--enquadrat-iaia')).toBe(true);
    cleanup();
  }
});

test('amb sessió a un amfitrió: cada font porta la seua cara; els recursos propis, amb la base; la resta, intacta', async () => {
  ambLaBaseDelPaquet();
  munta(ambSessio());
  await waitFor(() => expect(caresDe(llista())['Maria Pujada']).toBe(PUJADA_RESOLTA));
  expect(caresDe(llista())).toEqual({
    [POBLE.nom]: `${PAQUET}${CARA}`,
    /* P1-70 (261029) · Javi Llinares, sempre (la fila de reserva, amb la foto del padró). */
    'Javi Llinares': `${PAQUET}${FOTO_JAVI}`,
    'IAIA MarIA': `${PAQUET}${IAIA}`,
    'Sóc de Poble': `${PAQUET}${LOGO}`,
    'Colla de la Font': `${PAQUET}${COLLA}`,
    Pepa: GOOGLE,
    Dada: DADA,
    'Maria Pujada': PUJADA_RESOLTA
  });
  expect(mocks.resol).toHaveBeenCalledWith(PUJADA, expect.anything());
  /* Revisió AV · El rail llig les comunitats de useXat(): també hi va la cara. */
  expect(caresDe(rail())[POBLE.nom]).toBe(`${PAQUET}${CARA}`);
  capImatgeTrencada();
});

/* Revisió AV · Les dades exactes de producció: «LT» era la fila «La Torre»
   (sense sessió) o la comunitat «La Torre de les Maçanes» (amb sessió). */
test('gentdelatorre.net sense sessió (nomPoble «La Torre»): la fila del poble porta la cara, a la llista i al rail', () => {
  ambLaBaseDelPaquet();
  mocks.externalConfig = PRODUCCIO;
  munta(senseSessio());
  expect(caresDe(llista())['La Torre']).toBe(`${PAQUET}${CARA}`);
  expect(caresDe(rail())['La Torre']).toBe(`${PAQUET}${CARA}`);
  expect(llista().textContent).not.toContain('LT');
  capImatgeTrencada();
});

test('gentdelatorre.net amb sessió (títol del servidor): la comunitat porta la cara a la llista i al rail; sense fitxa del poble, la foto de la llavor (mai «LT»)', () => {
  ambLaBaseDelPaquet();
  mocks.externalConfig = PRODUCCIO;
  munta(ambSessio({ titolComunitat: TITOL_DEL_SERVIDOR }));
  expect(caresDe(llista())[TITOL_DEL_SERVIDOR]).toBe(`${PAQUET}${CARA}`);
  expect(caresDe(rail())[TITOL_DEL_SERVIDOR]).toBe(`${PAQUET}${CARA}`);
  cleanup();

  /* P1-70 (261029) · Derogat «sense fitxa, les inicials» per a la Torre: si
     app_content 'towns' del node no la porta, la foto de la llavor
     (POBLE_PER_DEFECTE.avatar), amb la base del paquet; mai «LT». */
  mocks.towns = [];
  munta(ambSessio({ titolComunitat: TITOL_DEL_SERVIDOR }));
  expect(caresDe(llista())[TITOL_DEL_SERVIDOR]).toBe(`${PAQUET}${CARA}`);
  expect(caresDe(rail())[TITOL_DEL_SERVIDOR]).toBe(`${PAQUET}${CARA}`);
  expect(rail().querySelector(`.sdp-avatar[title="${TITOL_DEL_SERVIDOR}"]`).textContent).not.toBe('LT');
});

/* P1-70 (261029) · Sense amfitrió (socdepoble.org, localhost) el rail i els
   Preferits també vestixen la comunitat de la Torre, com la llista:
   useCaraDelPoble pren el poble del xat (pobleDelXat). Abans, «GD» al rail. */
test('P1-70 · sense amfitrió i sense la fitxa del node, la comunitat de la Torre porta la foto de la llavor a la llista i al rail', () => {
  ambLaBaseDelPaquet();
  mocks.externalConfig = {};
  mocks.towns = [];
  munta(ambSessio());
  expect(caresDe(llista())[POBLE.nom]).toBe(`${PAQUET}${CARA}`);
  expect(caresDe(rail())[POBLE.nom]).toBe(`${PAQUET}${CARA}`);
  expect(rail().querySelector(`.sdp-avatar[title="${POBLE.nom}"]`).textContent).not.toContain('GD');
});

test('amb sessió i sense base (dev): els recursos propis, com ara', async () => {
  munta(ambSessio());
  await waitFor(() => expect(caresDe(llista())['Maria Pujada']).toBe(PUJADA_RESOLTA));
  const cares = caresDe(llista());
  expect([cares[POBLE.nom], cares['IAIA MarIA'], cares['Sóc de Poble'], cares['Colla de la Font']]).toEqual([CARA, IAIA, LOGO, COLLA]);
});

test('la fitxa de la comunitat i la vista Comunitats porten la cara del poble amb la base', () => {
  ambLaBaseDelPaquet();
  mocks.params = new URLSearchParams('comunitat=c-torre');
  munta(ambSessio());
  const fitxa = screen.getByRole('region', { name: POBLE.nom });
  expect(fitxa.querySelector('.sdp-xat-fitxa-comunitat__cap img')?.getAttribute('src')).toBe(`${PAQUET}${CARA}`);
  cleanup();

  mocks.params = new URLSearchParams('vista=comunitats');
  munta(ambSessio());
  const bloc = document.querySelector('.sdp-xat-vista-comunitats__bloc[data-comunitat="c-torre"]');
  expect(bloc?.querySelector('.sdp-xat-vista-comunitats__avatar img')?.getAttribute('src')).toBe(`${PAQUET}${CARA}`);
});

/* Pla 261014_1450 (front A) · El peu del rail porta la foto de la persona
   (joAvatar, la mateixa font que la TopBar en mode persona). Una foto pujada
   ('sdp-media://…') la resol el port, com les files de la llista: abans el peu
   pintava sempre les inicials. */
const PUJADA_JO = 'sdp-media://mitjans/11111111-2222-3333-4444-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/avatars/jo.webp';
const PUJADA_JO_RESOLTA = `${NODE}/storage/v1/object/public/${PUJADA_JO.slice('sdp-media://'.length)}`;
const SDP_ACTIVA = { id: 'socdepoble', nom: 'Sóc de Poble', avatar: LOGO_PNG };

test('front A · la foto pujada de la persona es resol pel port i va al peu del rail', async () => {
  ambLaBaseDelPaquet();
  munta({ ...ambSessio(), joAvatar: PUJADA_JO });
  await waitFor(() => expect(caresDe(rail()).Javi).toBe(PUJADA_JO_RESOLTA));
  expect(mocks.resol).toHaveBeenCalledWith(PUJADA_JO, expect.anything());
  expect(screen.getByRole('button', { name: 'Javi: Amb qui actues?' }).querySelector('img.sdp-avatar__imatge').getAttribute('src')).toBe(PUJADA_JO_RESOLTA);
  capImatgeTrencada();
});

test('front A · la foto pujada de la persona en un node sense «mitjans»: inicials al peu, i el port no es crida', async () => {
  mocks.mitjans = false;
  ambLaBaseDelPaquet();
  munta({ ...context(), joAvatar: PUJADA_JO });
  expect(caresDe(rail()).Javi).toBeNull();
  expect(rail().querySelector('.sdp-avatar[title="Javi"]').textContent).toBe('J');
  expect(mocks.resol).not.toHaveBeenCalled();
});

/* Pla 261014_1450 (front C) · Amb una entitat activa a la barra negra, el peu
   del rail porta el SEU logo (amb la base del paquet), mai la foto de la
   persona, i el nom accessible ho diu. La conversa oberta diu qui signa: en
   un xat personal, la persona. */
test('front C + R21.8 · amb entitatActiva, el peu porta el logo de l’entitat sense cap rètol intrusiu damunt del compositor', async () => {
  ambLaBaseDelPaquet();
  mocks.threadId = 'f-pepa';
  munta({ ...ambSessio(), joAvatar: PUJADA_JO, entitatActiva: SDP_ACTIVA });
  const boto = screen.getByRole('button', { name: 'Sóc de Poble: Amb qui actues?' });
  const avatar = boto.querySelector('.sdp-avatar');
  expect(avatar.getAttribute('title')).toBe('Sóc de Poble');
  expect(avatar.classList.contains('sdp-xat-avatar--quadrat')).toBe(true);
  expect(avatar.querySelector('img').getAttribute('src')).toBe(`${PAQUET}${LOGO_PNG}`);
  expect(caresDe(rail()).Javi).toBeUndefined();
  expect(screen.queryByText(/Escrius com a/)).toBeNull();
});

test('una foto pujada (sdp-media) en un node sense la capacitat «mitjans»: inicials, mai una imatge trencada', async () => {
  mocks.mitjans = false;
  ambLaBaseDelPaquet();
  munta(ambSessio());
  await waitFor(() => expect(caresDe(llista())['IAIA MarIA']).toBe(`${PAQUET}${IAIA}`));
  expect(caresDe(llista())['Maria Pujada']).toBeNull();
  expect(llista().querySelector('[title="Maria Pujada"]').textContent).toContain('MP');
  expect(mocks.resol).not.toHaveBeenCalled();
  capImatgeTrencada();
});


/* Pla 261027_0845 (Guarda Nocturna), P1-54 · Desempapussament: sense sessió,
   els tres botons d'accés viuen NOMÉS a l'aterratge genèric (/xat sense fil,
   comunitat, vista ni conversa demanada). Revertix XATR-1.
   v1.2.17 · Gauntlet R1 (L1-07) · Contracte nou de la pantalla: la parella del peu («Entrar» i
   «Registrar-se») més l'«Entrar» de la benvinguda del Foraster (IDEA-313), a dalt de la llista. En
   total, exactament dos «Entrar» (un a la targeta i un al peu) i un sol «Registrar-se», al peu. */
test('sense sessió, a l’aterratge, la parella del peu (Entrar i Registrar-se) més l’Entrar de la benvinguda del Foraster (IDEA-313): 2 «Entrar» i 1 «Registrar-se»', () => {
  munta(senseSessio());
  /* Totes dues «Entrar» porten a la mateixa ruta. */
  const peu = peuDAccesAlCos();
  const benvinguda = document.querySelector('[data-sdp-foraster="benvinguda"]');
  fireEvent.click(within(peu).getByRole('button', { name: 'Entrar' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ tornar: '/xat' }));
  fireEvent.click(within(benvinguda).getByRole('button', { name: 'Entrar' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ tornar: '/xat' }));
  fireEvent.click(screen.getByRole('button', { name: 'Registrar-se' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ mode: 'crear', tornar: '/xat' }));
  /* Gauntlet 261022_0225 (XAT-4) · Cap «Registra't» del compositor ni cap enllaç cru a /registre.
     Dins de XatSection: dos «Entrar», un a la targeta i un al peu, i un «Registrar-se», al peu. A la pantalla real
     n'hi ha un tercer, la icona d'entrar de la barra negra (Gauntlet R2, L1R2-04; decisió del Mestre L1-01). */
  const entrars = screen.getAllByRole('button', { name: 'Entrar' });
  expect(entrars).toHaveLength(2);
  expect(entrars.filter((b) => benvinguda.contains(b))).toHaveLength(1);
  expect(entrars.filter((b) => peu.contains(b))).toHaveLength(1);
  const registres = screen.getAllByRole('button', { name: 'Registrar-se' });
  expect(registres).toHaveLength(1);
  expect(peu.contains(registres[0])).toBe(true);
  expect(within(peu).getAllByRole('button', { name: /^(Entrar|Registrar-se)$/ })).toHaveLength(2);
  expect(screen.queryByRole('link', { name: "Registra't" })).toBeNull();
  expect(document.querySelector('a[href^="/registre"]')).toBeNull();
  /* XAT-1 · Al DOM: l'accés és l'últim fill del cos amb scroll, darrere de
     la llista. La cascada que el deixa baixar al fons i compactar-se en una
     pantalla baixa, jsdom no la resol: la comprova
     XatSection.acces.capes.test.js. */
  const acces = document.querySelector('.sdp-xat-acces');
  expect(peuDAccesAlCos()).toBe(acces.parentElement);
  expect(acces.parentElement.previousElementSibling).toBe(llista());
});

/* v1.2.23 · IDEA-323 / IDEA-327 v2 (ordre del Mestre 261123) · Sense sessió no hi
   ha identitat activa: el peu del rail és el de la v1.2.22, «Tu: ajustos», que
   obri el full d'Ajustos i no navega enlloc. No és cap tercer «Entrar» amagat:
   el contracte d'L1-07 (dos «Entrar», dalt) continua igual. */
test('v1.2.23 · sense sessió, el peu del rail diu «Tu: ajustos», obri els Ajustos i no hi afig cap «Entrar»', () => {
  munta(senseSessio());
  expect(screen.getAllByRole('button', { name: 'Entrar' })).toHaveLength(2);
  expect(within(rail()).queryByRole('button', { name: /Amb qui actues\?/ })).toBeNull();
  const peu = within(rail()).getByRole('button', { name: 'Tu: ajustos' });
  expect(peu.getAttribute('aria-haspopup')).toBe('dialog');
  mocks.navigate.mockClear();
  fireEvent.click(peu);
  expect(screen.getByRole('dialog', { name: 'Ajustos' })).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Amb qui actues?' })).toBeNull();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

/* P1-54 · Cap rastre de l'accés: ni la parella, ni «Descarrega l'App», ni el
   peu, ni el cos amb peu; i, com sempre (XAT-4), cap «Registra't» ni cap
   enllaç cru a /registre. Onada R29 · DECISIÓ-R29-02.7 · L'únic camí a
   /registre dins d'una conversa de mostra és el de la invitació de la IAIA
   (m2), dins de la seua bombolla (EnllacARegistre de Bombolla): no és cap
   botó d'accés ni és al compositor ni al peu. */
function capAcces({ invitacioDeLaIAIA = false } = {}) {
  /* v1.2.17 · IDEA-313 · La benvinguda del Foraster viu al mateix aterratge estricte: fora, tampoc. */
  expect(document.querySelector('[data-sdp-foraster]')).toBeNull();
  expect(document.querySelectorAll('.sdp-xat-acces')).toHaveLength(0);
  expect(document.querySelectorAll('.sdp-xat-llista__peu--acces')).toHaveLength(0);
  expect(document.querySelectorAll('.sdp-xat-cos--amb-peu')).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: /^(Entrar|Registrar-se|Descarrega l'App)$/ })).toEqual([]);
  expect(screen.queryByRole('link', { name: "Registra't" })).toBeNull();
  const aRegistre = [...document.querySelectorAll('a[href^="/registre"]')];
  expect(aRegistre.filter((a) => !a.closest('.sdp-xat-bombolla'))).toEqual([]);
  expect(aRegistre.map((a) => a.textContent)).toEqual(invitacioDeLaIAIA ? ['Entra o registra’t ara →'] : []);
}

/* P1-54 · Dins d'una conversa (Javi Llinares, la IAIA, un canal d'una
   comunitat) els tres botons desapareixen sencers: del peu de la conversa i
   del peu de la llista que l'acompanya en ample. */
test.each(['fake-javi', 'fake-iaia', 'fake-poble-avisos'])('sense sessió, dins del fil %s no hi ha cap botó d’accés', (filId) => {
  mocks.threadId = filId;
  munta(senseSessio());
  expect(document.querySelector('.sdp-xat-conversa')).toBeTruthy();
  expect(llista()).toBeTruthy();
  capAcces({ invitacioDeLaIAIA: filId === 'fake-iaia' });
});

/* P1-54 · Les rutes de pas tampoc no són l'aterratge: «Escriu-li» (?amb=),
   «Comentar» (?sobre=, que sense sessió porta a entrar), una fila d'ajuda
   (/xat/sdp-per-defecte:<clau>) i el fil d'una comunitat (/xat/<comunitat>). */
test.each([
  ['?amb=', null, 'amb=ajuda:ia'],
  ['?sobre=', null, 'sobre=pagina:/iaia&titol=IAIA%20MarIA&ruta=/iaia'],
  ['una fila d’ajuda', 'sdp-per-defecte:iaia', ''],
  ['el fil d’una comunitat', 'fake-poble', '']
])('sense sessió, la ruta de pas %s no porta l’accés', (_, filId, consulta) => {
  mocks.threadId = filId;
  mocks.params = new URLSearchParams(consulta);
  munta(senseSessio());
  capAcces();
});

/* P1-54 · L'aterratge és /xat sense fil, comunitat, vista ni conversa
   demanada: ?context= (Connectar, «Nova conversa») no en trau, perquè tancar
   el diàleg deixa ?context= a la URL i l'accés no tornaria. */
test('sense sessió, /xat?context= continua sent l’aterratge i porta l’accés', () => {
  mocks.params = new URLSearchParams('context=Hola');
  munta(senseSessio());
  const peu = peuDAccesAlCos();
  /* P0-ANDROID-PUSH (v1.2.16) · B9 · Amb ?context= el diàleg «Nova conversa» també oferix el seu
     «Entrar»: el de l'accés es busca dins del peu. */
  fireEvent.click(within(peu).getByRole('button', { name: 'Entrar' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ tornar: '/xat?context=Hola' }));
});

/* P1-54 · Tornar a /xat (la fletxa d'una conversa o d'una comunitat) hi
   torna a portar l'accés, al mateix lloc, amb la tornada a /xat. */
test.each([
  ['una conversa', 'fake-iaia', ''],
  ['la comunitat de Sóc de Poble', null, 'comunitat=fake-sdp'],
  ['la comunitat del poble', null, 'comunitat=fake-poble']
])('sense sessió, tornar a /xat des de %s hi torna a portar l’accés', (_, filId, consulta) => {
  mocks.threadId = filId;
  mocks.params = new URLSearchParams(consulta);
  const xat = senseSessio();
  const { rerender } = munta(xat);
  capAcces({ invitacioDeLaIAIA: filId === 'fake-iaia' });
  mocks.threadId = null;
  mocks.params = new URLSearchParams();
  rerender(<XatContext.Provider value={xat}><XatSection /></XatContext.Provider>);
  const peu = peuDAccesAlCos();
  expect(peu.previousElementSibling).toBe(llista());
  expect(within(peu).getAllByRole('button', { name: /^(Descarrega l'App|Entrar|Registrar-se)$/ })).toHaveLength(3);
  /* v1.2.17 · IDEA-313 · I la benvinguda hi torna, a dalt. */
  expect(document.querySelector('[data-sdp-foraster="benvinguda"]')).toBeTruthy();
  fireEvent.click(within(peu).getByRole('button', { name: 'Entrar' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ tornar: '/xat' }));
});

/* v1.2.17 · IDEA-313 (literal del Mestre, 261121 16:03) · La benvinguda del Foraster: a l'aterratge
   sense sessió, a dalt del cos de la llista (abans de la llista), amb el títol, les dues línies i
   un sol «Entrar» cap a /registre amb la tornada al Xat. La ✕ la tanca sense pastilla, deixa el
   peu d'accés com estava i ho recorda: tornar a aterrar no la torna a mostrar. */
test('sense sessió, a l’aterratge, la benvinguda del Foraster va a dalt de la llista i porta a entrar', () => {
  munta(senseSessio());
  const regio = screen.getByRole('region', { name: 'Sóc de Poble. Portal de Pobles Connectats' });
  expect(regio.getAttribute('data-sdp-foraster')).toBe('benvinguda');
  expect(regio.parentElement).toBe(llista().closest('.sdp-workspace-column__body'));
  expect(regio.compareDocumentPosition(llista()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect([...regio.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
    'Passeja al teu ritme, com a foraster pots veure qualsevol informació pública.',
    'Entra quan vulgues CONNECTAR amb la teua gent, o treballar en privat.'
  ]);
  fireEvent.click(within(regio).getByRole('button', { name: 'Entrar' }));
  expect(mocks.navigate).toHaveBeenLastCalledWith(rutaDEntrada({ tornar: '/xat' }));
});

test('sense sessió, la ✕ tanca la benvinguda sense pastilla, conserva el peu d’accés i ho recorda', () => {
  const { unmount } = munta(senseSessio());
  fireEvent.click(screen.getByRole('button', { name: 'Tanca la benvinguda' }));
  expect(document.querySelector('[data-sdp-foraster]')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Sóc de Poble. Portal de Pobles Connectats' })).toBeNull();
  const peu = peuDAccesAlCos();
  expect(within(peu).getAllByRole('button', { name: /^(Descarrega l'App|Entrar|Registrar-se)$/ })).toHaveLength(3);
  unmount();
  munta(senseSessio());
  expect(document.querySelector('[data-sdp-foraster]')).toBeNull();
  peuDAccesAlCos();
});

/* v1.2.17 · Gauntlet R1 (L1-07) · Dins del Xat de veres, la ✕ deixa el focus al control següent del
   cos de la llista (el teclat i el lector de pantalla no tornen al començament de la pàgina). */
test('sense sessió, després de la ✕ de la benvinguda el focus va al control següent, no a body', () => {
  munta(senseSessio());
  const benvinguda = document.querySelector('[data-sdp-foraster="benvinguda"]');
  const cos = benvinguda.parentElement;
  const seguent = [...cos.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .find((el) => !benvinguda.contains(el) && (benvinguda.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
  expect(seguent).toBeTruthy();
  const tanca = screen.getByRole('button', { name: 'Tanca la benvinguda' });
  tanca.focus();
  fireEvent.click(tanca);
  expect(document.querySelector('[data-sdp-foraster]')).toBeNull();
  expect(document.activeElement).not.toBe(document.body);
  expect(document.activeElement).toBe(seguent);
  /* Avui, la primera fila de la llista de converses. */
  expect(llista().contains(document.activeElement)).toBe(true);
});

/* v1.2.17 · Gauntlet R1 (L1-02) · La benvinguda va amb la llengua carregada (llenguaDelText), la del
   lang del document, i no amb la demanada mentre el seu diccionari encara no ha arribat. Sense
   llenguaDelText (un amfitrió vell), la demanada. */
test.each([
  ['la castellana demanada i encara no carregada', { language: 'es', llenguaDelText: 'ca' }, 'ca'],
  ['la castellana ja carregada', { language: 'es', llenguaDelText: 'es' }, 'es'],
  ['la gallega sense llenguaDelText', { language: 'gl' }, 'gl']
])('sense sessió, amb %s, la benvinguda del Foraster pinta els textos i el lang de la llengua del text', (_, ui, codi) => {
  mocks.ui = ui;
  munta(senseSessio());
  const regio = screen.getByRole('region', { name: TEXTOS_BENVINGUDA_FORASTER[codi].titol });
  expect(regio.getAttribute('lang')).toBe(codi);
  expect(within(regio).getByRole('button', { name: TEXTOS_BENVINGUDA_FORASTER[codi].entrar })).toBeTruthy();
});

/* P1-54 · Amb sessió, l'accés no ix mai: ni a l'aterratge, ni en una
   conversa, ni en una comunitat, ni en una vista del rail. */
test.each([
  ['l’aterratge', null, ''],
  ['una conversa', 'f-pepa', ''],
  ['una comunitat', null, 'comunitat=c-torre'],
  ['la vista Comunitats', null, 'vista=comunitats']
])('amb sessió, %s no porta mai l’accés', (_, filId, consulta) => {
  mocks.threadId = filId;
  mocks.params = new URLSearchParams(consulta);
  munta(ambSessio());
  capAcces();
});

/* Ordre del Mestre (261026_2126; prompt 261026_2130, tasca 1; P1-38) · Damunt
   de la parella, «Descarrega l'App»: la píndola de sèrie, entre la frase i la
   parella, una sola a la pantalla, porta a /descarregues, l'adreça curta de
   la pàgina (App.jsx). P1-54 · Només a l'aterratge: dins d'un fil, cap
   (capAcces, damunt). */
/* P0-ANDROID-PUSH (v1.2.16) · B9 · La parella diu «Entrar» i «Registrar-se».
   v1.2.28 · C8-c (IDEA-420, ordre del Mestre 261128_0238) · «Descarrega l'App» té fila pròpia, entre la del
   xip «Mode Bancal» (damunt) i la parella (davall): abans compartia la primera fila amb el xip (B11c). */
test('sense sessió, a l’aterratge «Descarrega l’App» té fila pròpia, entre el xip i la parella, i porta a /descarregues', () => {
  munta(senseSessio());
  expect(screen.getAllByRole('button', { name: "Descarrega l'App" })).toHaveLength(1);
  const boto = screen.getByRole('button', { name: "Descarrega l'App" });
  expect([...boto.classList]).toEqual(['sdp-xat-pindola', 'sdp-xat-acces__descarrega']);
  expect(boto.getAttribute('type')).toBe('button');
  const acces = document.querySelector('.sdp-xat-acces');
  const fila = boto.parentElement;
  expect([...fila.classList]).toEqual(['sdp-alerta__accions']);
  expect(fila.parentElement).toBe(acces);
  expect(fila.children).toHaveLength(1);
  expect(fila.previousElementSibling.querySelector('[role="switch"]')).toBeTruthy();
  expect(within(fila.nextElementSibling).getAllByRole('button').map((b) => b.textContent)).toEqual(['Entrar', 'Registrar-se']);
  /* L'únic paràgraf de l'accés és la frase del Mode Bancal (cap benvinguda: IDEA-323.3). */
  expect([...acces.querySelectorAll(':scope > p')].map((p) => p.className)).toEqual(['sdp-xat-acces__bancal']);
  expect([...acces.querySelectorAll('button.sdp-xat-pindola')].map((b) => b.textContent)).toEqual(["Descarrega l'App", 'Entrar', 'Registrar-se']);
  fireEvent.click(boto);
  expect(mocks.navigate).toHaveBeenCalledTimes(1);
  expect(mocks.navigate).toHaveBeenLastCalledWith('/descarregues');
});

/* Dins de l'app nativa (el pont de Capacitor que el WebView injecta, el que
   llig esAppNativa), oferir-ne la descàrrega no té sentit: només la parella. */
test('dins de l’app nativa, l’accés no oferix «Descarrega l’App»: només la parella', () => {
  window.Capacitor = { isNativePlatform: () => true };
  try {
    munta(senseSessio());
    expect(screen.queryByRole('button', { name: "Descarrega l'App" })).toBeNull();
    expect(document.querySelector('.sdp-xat-acces__descarrega')).toBeNull();
    const acces = document.querySelector('.sdp-xat-acces');
    expect([...acces.querySelectorAll('button.sdp-xat-pindola')].map((b) => b.textContent)).toEqual(['Entrar', 'Registrar-se']);
    /* B11c · Dins de l'app nativa el xip ocupa sol la seua fila. v1.2.28 · C8-c · I la frase hi és, damunt. */
    const xip = acces.querySelector('[role="switch"]');
    expect(xip).toBeTruthy();
    expect(xip.closest('.sdp-alerta__accions').querySelectorAll('button')).toHaveLength(1);
    expect(acces.firstElementChild.className).toBe('sdp-xat-acces__bancal');
    expect(acces.querySelectorAll(':scope > .sdp-alerta__accions')).toHaveLength(2);
  } finally {
    delete window.Capacitor;
  }
});

/* El peu de l'accés (l'únic de la pantalla) si és l'últim fill del cos amb
   scroll de la columna central; si no, falla. */
function peuDAccesAlCos() {
  const totes = document.querySelectorAll('.sdp-xat-acces');
  expect(totes).toHaveLength(1);
  const peu = totes[0].parentElement;
  expect([...peu.classList]).toEqual(['sdp-xat-llista__peu', 'sdp-xat-llista__peu--acces']);
  expect([...peu.parentElement.classList]).toEqual(['sdp-workspace-column__body', 'sdp-xat-cos--amb-peu']);
  expect(peu.parentElement.lastElementChild).toBe(peu);
  return peu;
}

/* Pla 261027_0845 (Guarda Nocturna), P1-54 · Revertix XATR-1 (Gauntlet
   261022_0225): sense sessió, la fitxa d'una comunitat («Sóc de Poble»,
   «Gent de la Torre») i la vista «Comunitats» ja no porten l'accés al peu
   del seu cos. Només l'aterratge. */
test.each([
  ['la fitxa de la comunitat del poble', 'comunitat=fake-poble', '.sdp-xat-fitxa-comunitat'],
  ['la fitxa de la comunitat de Sóc de Poble', 'comunitat=fake-sdp', '.sdp-xat-fitxa-comunitat'],
  ['la vista Comunitats', 'vista=comunitats', '.sdp-xat-vista-comunitats']
])('sense sessió, %s no porta l’accés', (_, consulta, contingut) => {
  mocks.params = new URLSearchParams(consulta);
  munta(senseSessio());
  expect(document.querySelector(contingut)).toBeTruthy();
  capAcces();
});

/* XATR-1 · La cerca (a l'aterratge, l'únic lloc de l'accés des de P1-54): la
   llista de filtres en obrir el camp i els resultats amb un terme. El peu és
   el mateix node que davall de la llista (obrir o tancar la cerca no el torna
   a muntar davall del dit). P1-36 · La cerca s'obri amb la lupa de la fila de
   títol, i la fila de control canvia de les píndoles al camp: el cos, amb el
   seu peu, és el mateix node. */
test('sense sessió, la cerca conserva l’accés al peu del cos, sense tornar-lo a muntar', () => {
  munta(senseSessio());
  const peu = peuDAccesAlCos();
  fireEvent.click(screen.getByRole('button', { name: 'Cerca converses' }));
  const camp = document.querySelector('input[name="xatSearch"]');
  fireEvent.focus(camp);
  expect(document.querySelector('.sdp-xat-filtres-cerca')).toBeTruthy();
  expect(peuDAccesAlCos()).toBe(peu);
  fireEvent.change(camp, { target: { value: 'Torre' } });
  expect(screen.getByRole('region', { name: 'Resultats de la cerca' })).toBeTruthy();
  expect(peuDAccesAlCos()).toBe(peu);
  fireEvent.keyDown(camp, { key: 'Escape' });
  fireEvent.keyDown(camp, { key: 'Escape' });
  expect(document.querySelector('input[name="xatSearch"]')).toBeNull();
  expect(peuDAccesAlCos()).toBe(peu);
});

/* P1-54 · Multimèdia i les vistes «En construcció» pinten el seu cos
   (fora d'esta secció) i ja no porten l'accés darrere: no són l'aterratge. */
test.each(['multimedia', 'telefonades'])('sense sessió, la vista %s no porta l’accés', (vista) => {
  mocks.params = new URLSearchParams(`vista=${vista}`);
  munta(senseSessio());
  expect(screen.queryByRole('list', { name: 'Converses' })).toBeNull();
  capAcces();
});

/* Gauntlet 261022_0225 (XAT-6) · Sense sessió, un filtre sense cap conversa
   diu el seu text, i la crida a entrar només ix una vegada: la del peu. */
test('sense sessió, el filtre buit no repetix la crida a entrar', () => {
  munta(senseSessio());
  /* P1-36 · Els filtres són píndoles (aria-pressed), no un desplegable.
     Ordre 0 (Mestre, 261030 03:49) · Viuen dins de la lupa: amb «Tot» i la
     lupa plegada, cap barra; un altre filtre la manté amb la lupa plegada. */
  expect(screen.queryByRole('group', { name: 'Filtra les converses' })).toBeNull();
  const lupa = screen.getByRole('button', { name: 'Cerca converses' });
  fireEvent.click(lupa);
  fireEvent.click(within(screen.getByRole('group', { name: 'Filtra les converses' })).getByRole('button', { name: 'Preferits' }));
  fireEvent.click(lupa);
  expect(lupa.getAttribute('aria-expanded')).toBe('false');
  const pindoles = screen.getByRole('group', { name: 'Filtra les converses' });
  expect(within(pindoles).getByRole('button', { name: 'Preferits' }).getAttribute('aria-pressed')).toBe('true');
  const cos = pindoles.closest('aside').querySelector(':scope > .sdp-workspace-column__body');
  expect(cos.querySelector('.sdp-workspace-state').textContent).toBe('Cap conversa amb este filtre.');
  // Ordre del Mestre (261026, prompt 261026_1615, tasca 4) · La benvinguda substituïx la crida a entrar.
  // IDEA-323.3 (v1.2.22, ordre del Mestre del 261122) · I ja no es repetix al peu: la diu la targeta d'acollida de dalt.
  expect([...cos.querySelectorAll('p')].filter((p) => p.textContent === 'Benvinguda a Sóc de Poble')).toHaveLength(0);
  // v1.2.28 · C8-c (IDEA-420) · L'únic paràgraf de l'accés és la frase del Mode Bancal.
  expect([...cos.querySelectorAll('.sdp-xat-acces > p')].map((p) => p.className)).toEqual(['sdp-xat-acces__bancal']);
  // Ordre del Mestre (261026_2126; prompt 261026_2130, tasca 1) · «Descarrega l'App», damunt de la parella.
  expect([...cos.querySelectorAll('button.sdp-xat-pindola')].map((b) => b.textContent)).toEqual(["Descarrega l'App", 'Entrar', 'Registrar-se']);
});

test('el fil remot de la IAIA porta la benvinguda oficial, sense afegir missatges al servidor', () => {
  const fil = mapejaFil({ id: 'iaia-remota', tipus: 'grup', titol: 'IAIA MarIA', subjecte: { tipus: 'pagina', id: '/iaia', ruta: '/iaia' } });
  mocks.threadId = fil.id;
  const xat = context({ chatThreads: [fil] });
  munta(xat);
  expect(screen.getByText(BENVINGUDA_IAIA)).toBeTruthy();
  expect(screen.getByText(/Benvinguda automàtica/)).toBeTruthy();
  expect(xat.sendChatMessage).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Registrar-se' })).toBeNull();
});

/* P0-ANDROID-PUSH (v1.2.16) · B11c (doctrina del Foraster, ordre del Mestre 261121; prompt 0216, T2.5) ·
   El xip és a l'accés del Xat. És el ControlModeSenior de sempre (role="switch", la pastilla d'estat amb
   text) i un toc encén el Mode Sènior.
   v1.2.28 · C8-c (IDEA-420, ordre del Mestre 261128_0238) · L'ordre de dalt a baix és: la frase fixa del
   Mode Bancal, el xip «Mode Bancal», «Descarrega l'App» i la parella «Entrar» · «Registrar-se». Sense cap
   desplegable que moga botons. La frase descriu el xip (aria-describedby). */
const ETIQUETA_CURTA = TEXTOS_MODE_SENIOR.ca.xipCurt;
const controlsDeLAcces = () => [...document.querySelectorAll('.sdp-xat-acces button')]
  .map((b) => (b.getAttribute('role') === 'switch' ? 'xip' : b.textContent));

test('C8-c · sense sessió, a l’aterratge: la frase, el xip «Mode Bancal», «Descarrega l’App» i la parella, de dalt a baix', () => {
  try {
    munta(senseSessio());
    expect(controlsDeLAcces()).toEqual(['xip', "Descarrega l'App", 'Entrar', 'Registrar-se']);
    const acces = document.querySelector('.sdp-xat-acces');
    const fills = [...acces.children];
    const frase = fills[0];
    expect(frase.tagName).toBe('P');
    expect(frase.className).toBe('sdp-xat-acces__bancal');
    expect(frase.textContent).toBe(TEXTOS_MODE_SENIOR.ca.fraseAcces);
    expect(frase.textContent).toBe('Activa el Mode Bancal per vore la lletra i els botons més grans i tot el disseny més contrastat.');
    const xip = screen.getByTestId('xat-acces-lletra-gran');
    expect(fills[1].contains(xip)).toBe(true);
    expect(fills[2].contains(screen.getByRole('button', { name: "Descarrega l'App" }))).toBe(true);
    expect(fills[3].contains(within(acces).getByRole('button', { name: 'Entrar' }))).toBe(true);
    expect(fills).toHaveLength(4);
    expect(acces.querySelector('[aria-expanded], details, select')).toBeNull();
    expect(xip.getAttribute('aria-describedby')).toBe(frase.id);
    expect(frase.id).toBeTruthy();
    expect(xip.getAttribute('role')).toBe('switch');
    expect(xip.getAttribute('aria-checked')).toBe('false');
    /* La marca simbòlica no cromàtica de l'estat compacte (C-2, Onada R32.28), mai només el color. */
    expect(xip.querySelector('.sdp-mode-senior-xip__estat').textContent).toBe('○');
    expect(xip.closest('.sdp-alerta__accions')).not.toBe(screen.getByRole('button', { name: "Descarrega l'App" }).parentElement);
    fireEvent.click(xip);
    expect(xip.getAttribute('aria-checked')).toBe('true');
    expect(xip.querySelector('.sdp-mode-senior-xip__estat').textContent).toBe('✓');
  } finally {
    delVal(SENIOR_KEY);
    reiniciaMemoriaSenior();
    document.documentElement.removeAttribute(ATRIBUT_SENIOR);
  }
});

/* Costura C-1 de l'informe del carril A: l'etiqueta curta (`xipCurt`, textosModeSenior.js) i la prop
   `etiquetaCurta` de ControlModeSenior.jsx són de fitxers fora del carril. Fins que l'integrador
   aplique la costura, esta prova queda en espera (i el xip diu l'etiqueta llarga de sempre). */
/* IDEA-323.4 · DOL-31 (v1.2.22, ordre del Mestre del 261122) · L'etiqueta curta és ara «Mode Bancal». */
test.runIf(Boolean(ETIQUETA_CURTA))('B11c · IDEA-323.4 · el xip de l’accés diu «Mode Bancal» (etiqueta curta), amb la pastilla d’estat', () => {
  munta(senseSessio());
  const xip = screen.getByRole('switch', { name: ETIQUETA_CURTA });
  expect(ETIQUETA_CURTA).toBe('Mode Bancal');
  expect(xip.querySelector('.sdp-mode-senior-xip__etiqueta').textContent).toBe('Mode Bancal');
});

test('B11c · amb sessió, l’accés no hi és i el xip tampoc', () => {
  munta(ambSessio());
  expect(screen.queryByTestId('xat-acces-lletra-gran')).toBeNull();
});

/* P0-ANDROID-PUSH (v1.2.16) · B5 (doctrina del Foraster, ordre del Mestre 261121; CA-P2) · Qui aterra a
   /xat sense sessió (/ → /xat, sense canvis) no hi llig cap no llegit fals: ni «(N)» al títol del
   document ni cap insígnia «Un missatge no llegit» a les files de mostra. */
test('B5 · sense sessió, el títol de /xat no porta cap «(N)» i cap fila de mostra porta insígnia de no llegits', () => {
  document.title = 'Sóc de Poble';
  /* Com socdepoble.org (main.jsx): la pàgina governa el <head> i useSEO hi escriu el títol. */
  mocks.externalConfig = { ...mocks.externalConfig, manageDocumentHead: true };
  munta(senseSessio());
  expect(llista()).toBeTruthy();
  /* v1.2.29 · Marca i lema (ordre del Mestre 261130_1257) · A l'aterratge, la pestanya és la marca i el lema. */
  expect(document.title).toBe('Sóc de Poble · Portal de Pobles Connectats');
  expect(screen.queryAllByText(/no llegit/)).toEqual([]);
  expect(document.querySelectorAll('.sdp-xat-llista .sdp-xat-fila__noLlegits, .sdp-xat-llista [class*="no-llegits"]')).toHaveLength(0);
});
