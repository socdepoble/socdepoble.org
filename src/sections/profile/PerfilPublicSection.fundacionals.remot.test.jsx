/**
 * Revisió adversarial del Gauntlet 261016 (encàrrec C; pla aprovat, Onada 1
 * punt 5, «perfilDeLaPersonaPilot»; prompt, Bloc 3.5.1) · En remot, que és
 * producció, les fitxes de les tres identitats del Mestre amb l'adaptador de
 * Supabase DE VERES (supabase/perfils.js; només el transport, runtime.js, és
 * simulat). Abans /javillinares, /gent/0001 i /gent/javi-llinares donaven
 * «Perfil no trobat» amb noindex, amb sessió i sense. D-R24.2-3 (R30.2)
 * resol ara els àlies declarats al UUID remot; la reserva només entra quan
 * el servidor no dona la fitxa autoritzada o quan no hi ha sessió.
 *   · La reserva del paquet val NOMÉS per a les tres identitats, per un
 *     identificador declarat a la llavor (mai pel nom ni pel slug que torne
 *     el servidor), i només quan el servidor no en dona la fitxa.
 *   · Si el servidor la dona, mana el servidor.
 *   · D12 es manté per a qualsevol altra persona o entitat.
 *   · Un homònim d'un altre poble, obert pel seu UUID, no rep ni la URL
 *     canònica ni el poble del Mestre (clauFundacional estricta).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  usuari: null, tenant: '33333333-3c3c-4000-8000-000000000000', directori: () => [], request: vi.fn(), rpc: vi.fn(),
  renders: [], seo: vi.fn(), navigate: vi.fn(), id: 'ruta',
  t: (_, alternativa) => alternativa, identitat: { memberships: [], actor: null, setActor: vi.fn() },
  ui: { externalConfig: { dataMode: 'remote' } }, ambCos: false, ambConnexions: false, connexions: vi.fn()
}));
/* Gauntlet 261025_0545 (DF-03) · La resta de runtime.js és la de veres perquè
   l'adaptador sencer es puga carregar (auth.js hi registra el refresc en
   nàixer); el transport i la configuració resolta continuen simulats. */
vi.mock('../../data/supabase/runtime.js', async (importOriginal) => ({
  ...await importOriginal(),
  getCurrentUser: () => m.usuari, request: m.request, rpc: m.rpc,
  getResolvedConfig: () => ({ hasSupabaseConfig: true, runtimeDataMode: 'remote', tenantId: m.tenant })
}));
/* El port llig l'adaptador de Supabase de veres: cap resposta inventada.
   Gauntlet 261025_0545 (DF-03) · El port és el de veres (només la capacitat es
   fixa a 'directori') i l'adaptador hi arriba per l'arrencada de l'host,
   l'única porta cap a src/data/supabase (tractor-enxufe E1): cap import seu
   ací. <soc-de-poble> no hi pinta res, i a Vitest l'espai de noms del mòdul
   porta getters que el port no admet: el mock en fa la còpia plana. */
vi.mock('../../data/backendPort.js', async (importOriginal) => ({
  ...await importOriginal(),
  teCapacitat: (capacitat) => capacitat === 'directori' || (m.ambConnexions && capacitat === 'connexionsPubliques'),
  connexionsPubliquesDe: (...args) => m.connexions(...args)
}));
vi.mock('../../PedraSecaEmbed.jsx', () => ({ defineCustomElement: vi.fn() }));
vi.mock('../../data/supabase/index.js', async (importOriginal) => ({ ...await importOriginal() }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => m.identitat }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useLocation: () => ({ search: '' }),
  useParams: () => ({ agentId: m.id }),
  useNavigate: () => m.navigate
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: m.t }),
  useUIState: () => m.ui
}));
vi.mock('../../hooks/useSEO', () => ({ useSEO: (opcions) => m.seo(opcions) }));
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));
vi.mock('../../components/universal/UniversalPage', () => ({
  UniversalPage: (props) => {
    m.renders.push(props);
    return <><header className="page-title"><h1>{props.title}</h1></header>{m.ambCos ? props.children : null}{m.ambCos ? props.peuDePagina : null}</>;
  }
}));
import PerfilPublicSection from './PerfilPublicSection.jsx';
import { oblidaEntitatDelProjecte } from '../../config/navigation.js';
import { AGENTS_MAP } from '../../data/agentsSeed.js';
import { IDS_REMOTS_FUNDACIONALS, PERSONA_PILOT, POBLE_FUNDACIONAL } from '../../data/identitatsSeed.js';

const SESSIO = Object.freeze({ id: '7a7a7a7a-1b1b-4c4c-8d8d-9e9e9e9e9e9e' });
const UUID_VEI = '5b0c1d2e-3f40-4a51-8b62-7c83d94ea5f6';
const UUID_SDP = '6c1d2e3f-4051-4b62-8c73-8d94ea5fb607';
const UUID_ALCOI = '0c1d2e3f-4051-4a62-8b73-94a5b6c7d8e9';
const UUID_ALTRA = '22222222-2b2b-4000-8000-000000000000';
const NO_TROBAT = 'Perfil no trobat';
/* Gauntlet 261022_0225 (Tasca 2) · L'entradilla oficial de Javi Llinares, literal de l'ordre. */
const ENTRADILLA_DE_JAVI = "Dissenyador gràfic, sempre disposat a integrar-me en equips de treball on aprendre i aportar valor als projectes. Dins de l'Associació El Rentonar, coordine el Projecte Sóc de Poble.";

const darrer = (nom) => m.renders.filter((props) => props.title === nom).at(-1);
const pobleDe = (props) => props.labels.filter((etiqueta) => etiqueta.className === 'sdp-badge-category').map((etiqueta) => etiqueta.text);
const consultesAlDirectori = () => m.request.mock.calls.map(([ruta]) => ruta).filter((ruta) => ruta.startsWith('/rest/v1/organization_directory'));
/* P0-SEO-UNIVERSAL (13-11-2026) · Abans, «cap canonical»: una fitxa que no era del Mestre no en declarava cap. Ara
   tota fitxa declara la SEUA adreça (rutaPublicaDePerfil), i el que es vigila és el que importava: mai la d'una
   identitat del Mestre que no és. Un slug reservat amb un id no declarat ix pel seu id (/empresa/<uuid>). */
const senseCanonicaDelMestre = () => m.seo.mock.calls.every(([opcions]) => !/\/(?:socdepoble|rentonar|javillinares|iaia)$/.test(opcions.canonical || ''));
const canonicaDeclarada = () => m.seo.mock.calls.at(-1)[0].canonical;

/* Gauntlet 261025_0545 (DF-03) · L'host de veres compon i segella el port; la
   pàgina continua veient l'host simulat de dalt. */
beforeAll(async () => {
  const { arrenca } = await vi.importActual('../../host.js');
  await arrenca();
});

beforeEach(() => {
  vi.clearAllMocks();
  m.renders = [];
  m.usuari = null;
  m.id = 'ruta';
  m.ambCos = false;
  m.ambConnexions = false;
  m.connexions.mockResolvedValue([]);
  m.directori = () => [];
  m.request.mockImplementation(async (ruta) => {
    if (ruta.startsWith('/rest/v1/organization_directory')) return m.directori(ruta);
    if (ruta.startsWith('/rest/v1/profiles')) return [];
    throw new Error(`Consulta inesperada: ${ruta}`);
  });
  m.rpc.mockResolvedValue([]);
  vi.stubEnv('VITE_CANONICAL_URL', 'https://socdepoble.org/');
  oblidaEntitatDelProjecte();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe.each([['sense sessió', null], ['amb sessió', SESSIO]])('remot, %s', (_cas, usuari) => {
  test.each(['javillinares', '0001', 'javi-llinares', 'javi'])('la clau «%s» obri la fitxa de Javi Llinares del paquet, amb el seu poble i la URL canònica neta', async (clau) => {
    m.usuari = usuari;
    render(<PerfilPublicSection id={clau} />);
    await screen.findByRole('heading', { level: 1, name: AGENTS_MAP.JAVI.name });
    /* R30.2 · La persona no es consulta mai com un slug d'organització.
       Amb sessió, perfil_public rep l'UUID declarat i en esta fixture és buit. */
    expect(consultesAlDirectori().some(ruta => ruta.includes(`slug=eq.${clau}&`))).toBe(false);
    if (usuari) expect(m.rpc).toHaveBeenCalledWith('perfil_public', { p_id: IDS_REMOTS_FUNDACIONALS.javillinares[0] }, expect.any(Object), expect.any(Object));
    else expect(m.rpc).not.toHaveBeenCalled();
    const props = darrer(AGENTS_MAP.JAVI.name);
    /* R30.2 · El mateix municipi ja és el subtítol de la capçalera. */
    expect(pobleDe(props)).toEqual([]);
    /* Gauntlet 261022_0225 (Tasca 2) · La fitxa autèntica, la mateixa que dona
       el servidor: H2 el seu poble, l'entradilla oficial i res de la vella. */
    expect([props.title, props.subtitle, props.lead]).toEqual([AGENTS_MAP.JAVI.name, POBLE_FUNDACIONAL, ENTRADILLA_DE_JAVI]);
    expect(JSON.stringify(m.renders.map(({ title, subtitle, lead }) => [title, subtitle, lead]))).not.toMatch(/Coordinador|visionari|buscant el trellat/);
    expect(props.topBarData.authorLocation).toBe(POBLE_FUNDACIONAL);
    expect(props.labels.map((etiqueta) => etiqueta.text)).not.toContain('La teua fitxa');
    expect(props.avatarAutor).toBeNull();
    expect(props.topBarData.authorAvatar).toBe(PERSONA_PILOT.avatar);
    expect(m.seo).toHaveBeenLastCalledWith(expect.objectContaining({
      title: AGENTS_MAP.JAVI.name, index: true, canonical: 'https://socdepoble.org/javillinares'
    }));
    expect(m.renders.some((props) => props.title === NO_TROBAT)).toBe(false);
  });

  test('una organització que pren el slug «javillinares» no es queda la fitxa del Mestre', async () => {
    m.usuari = usuari;
    m.directori = (ruta) => (ruta.includes('slug=eq.javillinares')
      ? [{ id: UUID_VEI, kind: 'company', slug: 'javillinares', name: 'Forn del Veí', town_name: POBLE_FUNDACIONAL }]
      : []);
    render(<PerfilPublicSection id="javillinares" />);
    await screen.findByRole('heading', { level: 1, name: AGENTS_MAP.JAVI.name });
    expect(m.renders.some((props) => props.title === 'Forn del Veí')).toBe(false);
  });

  test('D12 es manté per a tota altra persona o entitat: si el servidor no la torna, «Perfil no trobat»', async () => {
    m.usuari = usuari;
    for (const clau of ['pepa-soler', 'forn', UUID_ALTRA, 'Javi Llinares', 'Sóc de Poble']) {
      m.renders = [];
      render(<PerfilPublicSection id={clau} />);
      expect(await screen.findByRole('heading', { level: 1, name: NO_TROBAT })).toBeTruthy();
      expect([clau, m.renders.some((props) => props.title !== NO_TROBAT && props.title !== 'Carregant el perfil…')]).toEqual([clau, false]);
      cleanup();
    }
  });
});

test('D-R24.2-3 · /javillinares mostra avatar/portada vigents i consulta les connexions amb el UUID remot', async () => {
  const id = IDS_REMOTS_FUNDACIONALS.javillinares[0];
  m.usuari = SESSIO;
  m.ambCos = true;
  m.ambConnexions = true;
  m.rpc.mockResolvedValue([{ id, full_name: 'Perfil remot vigent', avatar_url: '/assets/avatar-vigent.webp',
    hero_url: '/assets/portada-vigent.webp', bio: 'Biografia vigent', lema: 'Lema vigent', town_name: 'Poble vigent', is_public: true }]);
  m.connexions.mockResolvedValue([{ tipus: 'entitat', id: UUID_SDP, nom: 'Connexió vigent' }]);
  render(<PerfilPublicSection id="javillinares" />);
  /* v1.2.28 · C3 · Les connexions són al peu, en pestanyes per tipus de fila: una entitat, a «Entitats». */
  fireEvent.click(await screen.findByRole('button', { name: 'Entitats' }));
  expect(await screen.findByRole('link', { name: 'Connexió vigent' })).toBeTruthy();
  const props = darrer('Perfil remot vigent');
  expect(props).toMatchObject({ heroImage: '/assets/portada-vigent.webp', subtitle: 'Biografia vigent', lead: 'Lema vigent' });
  expect(props.topBarData.authorAvatar).toBe('/assets/avatar-vigent.webp');
  expect(m.connexions).toHaveBeenCalledWith({ tipus: 'persona', id }, expect.any(Object));
  expect(m.seo).toHaveBeenLastCalledWith(expect.objectContaining({ canonical: 'https://socdepoble.org/javillinares' }));
});

test('D-R24.2-3 · la fitxa pròpia remota manté el propietari i les dades de profiles', async () => {
  const id = IDS_REMOTS_FUNDACIONALS.javillinares[0];
  m.usuari = { id };
  m.request.mockImplementation(async ruta => ruta.startsWith('/rest/v1/profiles')
    ? [{ id, full_name: 'Fitxa pròpia vigent', hero_url: '/assets/propia.webp', town_name: POBLE_FUNDACIONAL, is_public: true }]
    : []);
  render(<PerfilPublicSection id="javillinares" />);
  await screen.findByRole('heading', { level: 1, name: 'Fitxa pròpia vigent' });
  expect(darrer('Fitxa pròpia vigent').heroImage).toBe('/assets/propia.webp');
  expect(darrer('Fitxa pròpia vigent').labels.map(fila => fila.text)).toContain('La teua fitxa');
  expect(m.rpc).not.toHaveBeenCalled();
});

test('D-R24.2-3 · un error de xarxa conserva la reserva del paquet sense inventar dades remotes', async () => {
  m.usuari = SESSIO;
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    m.rpc.mockRejectedValue(Object.assign(new Error('Sense xarxa'), { status: 0 }));
    render(<PerfilPublicSection id="javillinares" />);
    await screen.findByRole('heading', { level: 1, name: AGENTS_MAP.JAVI.name });
    const props = darrer(AGENTS_MAP.JAVI.name);
    expect(props.heroImage).toBeUndefined();
    expect(props.topBarData.authorAvatar).toBe(PERSONA_PILOT.avatar);
    expect(props.labels.map(fila => fila.text)).not.toContain('La teua fitxa');
  } finally { warn.mockRestore(); }
});

test('si el servidor dona la fitxa, mana el servidor: /socdepoble pinta la fila del servidor, amb el seu poble', async () => {
  m.directori = (ruta) => (ruta.includes('slug=eq.socdepoble')
    ? [{ id: UUID_SDP, kind: 'company', slug: 'socdepoble', name: 'Sóc de Poble (servidor)', town_name: 'Benilloba' }]
    : []);
  render(<PerfilPublicSection id="socdepoble" />);
  await screen.findByRole('heading', { level: 1, name: 'Sóc de Poble (servidor)' });
  expect(pobleDe(darrer('Sóc de Poble (servidor)'))).toEqual(['Benilloba']);
  /* Sense l'id remot declarat (IDS_REMOTS_FUNDACIONALS, identitatsSeed.js), la
     fila del servidor no es reconeix per un slug que qualsevol podria
     registrar: cap URL canònica creuada. La seua és la del seu id. */
  expect(senseCanonicaDelMestre()).toBe(true);
  expect(canonicaDeclarada()).toMatch(new RegExp(`/empresa/${UUID_SDP}$`));
});

test.each([
  ['rentonar', 'Rentonar', 'https://socdepoble.org/rentonar'],
  ['socdepoble', AGENTS_MAP.SOCDEPOBLE.name, 'https://socdepoble.org/socdepoble']
])('si el servidor no dona res per a «%s», la fitxa del paquet, amb el seu poble i la canònica neta', async (clau, nom, canonica) => {
  render(<PerfilPublicSection id={clau} />);
  await screen.findByRole('heading', { level: 1, name: nom });
  expect(consultesAlDirectori().length).toBeGreaterThan(0);
  const props = darrer(nom);
  expect(pobleDe(props)).toEqual([POBLE_FUNDACIONAL]);
  expect(props.labels.map((etiqueta) => etiqueta.text)).not.toContain('La teua fitxa');
  expect(m.seo).toHaveBeenLastCalledWith(expect.objectContaining({ title: nom, index: true, canonical: canonica }));
});

test.each([
  ['un grup «rentonar»', { id: UUID_ALCOI, kind: 'group', slug: 'rentonar', name: 'Rentonar d’Alcoi', town_name: null }],
  ['una empresa «socdepoble»', { id: UUID_ALCOI, kind: 'company', slug: 'socdepoble', name: 'Sóc de Poble d’Alcoi', town_name: null }]
])('homònim · %s d’un altre poble, obert pel seu UUID, no rep ni la URL canònica ni el poble del Mestre', async (_cas, fila) => {
  m.directori = (ruta) => (ruta.includes(`id=eq.${UUID_ALCOI}`) ? [fila] : []);
  render(<PerfilPublicSection id={UUID_ALCOI} />);
  await screen.findByRole('heading', { level: 1, name: fila.name });
  const props = darrer(fila.name);
  expect(pobleDe(props)).toEqual([]);
  expect(props.topBarData.authorLocation).toBe('');
  expect(senseCanonicaDelMestre()).toBe(true);
  expect(canonicaDeclarada()).toMatch(new RegExp(`/(?:empresa|grup)/${UUID_ALCOI}$`));
});
