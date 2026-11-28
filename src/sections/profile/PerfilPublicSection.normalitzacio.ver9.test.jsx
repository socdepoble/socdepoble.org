/**
 * v1.2.28 · VER-9 (Onada 2.2; informe_ver9_caca_fantasmes_v1228.md §4.2.2) ·
 * Una fitxa pública oberta per un àlies reescriu l'adreça cap a la seua, amb
 * replace i sense perdre ?consulta ni #fragment. Les rutes netes (`id` fix) i
 * el registre d'un publicador (?registre=) no es toquen mai.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  id: 'ruta', pathname: '/', search: '', hash: '', navigate: vi.fn(), load: vi.fn(), seo: vi.fn(),
  t: (_, alternativa) => alternativa, identitat: { memberships: [], actor: null, setActor: vi.fn() },
  ui: { externalConfig: { dataMode: 'remote' } }
}));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => mocks.identitat }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useLocation: () => ({ pathname: mocks.pathname, search: mocks.search, hash: mocks.hash }),
  useParams: () => ({ agentId: mocks.id }),
  useNavigate: () => mocks.navigate
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: mocks.t }),
  useUIState: () => mocks.ui
}));
vi.mock('../../hooks/useSEO', () => ({ useSEO: (opcions) => mocks.seo(opcions) }));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (capacitat) => capacitat === 'directori',
  loadPerfilPublic: (...args) => mocks.load(...args)
}));
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));
vi.mock('../../components/universal/UniversalPage', () => ({
  UniversalPage: (props) => <header className="page-title"><h1>{props.title}</h1></header>
}));
import PerfilPublicSection from './PerfilPublicSection.jsx';
import { rutaDeNormalitzacio } from './normalitzacioDeLaFitxa.js';
import { oblidaEntitatDelProjecte } from '../../config/navigation.js';
import { rutaPublicaDePerfil } from '../../config/metadadesDePerfil.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';

const UUID_OLI = '3073b933-69fc-4c3e-80dc-b0df9c6b8391';
const UUID_VEINA = '44444444-4444-4444-8444-444444444444';
const BASE = { avatar: '', hero: '', lema: '', bio: '', presentacioHtml: '', poble: '', esIA: false, publicat: true, propietari: false, copyright: '' };

beforeEach(() => {
  vi.clearAllMocks();
  oblidaEntitatDelProjecte();
  Object.assign(mocks, { id: 'ruta', pathname: '/', search: '', hash: '' });
  mocks.load.mockResolvedValue(null);
});
afterEach(() => cleanup());

describe('VER-9 · Onada 2.2 · rutaDeNormalitzacio (pura)', () => {
  const PILOT = { ...BASE, tipus: 'entitat', id: 'socdepoble', slug: 'socdepoble' };
  const RENTONAR = { ...BASE, tipus: 'grup', id: 'rentonar', slug: 'rentonar' };
  const JAVI = { ...BASE, tipus: 'persona', id: '0001', slug: null };
  const IAIA = { ...BASE, tipus: 'ia', id: IAIA_ID, slug: 'iaia-maria', esIA: true };
  const OLI = { ...BASE, tipus: 'entitat', id: UUID_OLI, slug: 'olidelatorre' };
  const VEINA = { ...BASE, tipus: 'persona', id: UUID_VEINA, slug: null };
  const AJUNTAMENT = { ...BASE, tipus: 'entitat', kind: 'city_hall', id: '55555555-5555-4555-8555-555555555555', slug: 'ajuntament-x' };
  const UUID_COLLA = '77777777-7777-4777-8777-777777777777';
  const COLLA = { ...BASE, tipus: 'grup', kind: 'group', id: UUID_COLLA, slug: 'colla-x' };

  test.each([
    ['/empresa/socdepoble', PILOT, '/socdepoble'],
    ['/entitats/socdepoble', PILOT, '/socdepoble'],
    ['/empresa/soc-de-poble', PILOT, '/socdepoble'],
    ['/gent/0001', JAVI, '/javillinares'],
    ['/gent/javillinares', JAVI, '/javillinares'],
    ['/grup/rentonar', RENTONAR, '/rentonar'],
    ['/grup/el-rentonar', RENTONAR, '/rentonar'],
    ['/perfil/iaia-maria', IAIA, '/iaia'],
    [`/perfil/${IAIA_ID}`, IAIA, '/iaia'],
    /* Una família d'àlies passa a la pròpia amb la MATEIXA clau (un slug només és únic dins d'un poble). */
    [`/entitats/${UUID_OLI}`, OLI, `/empresa/${UUID_OLI}`],
    ['/entitats/olidelatorre', OLI, '/empresa/olidelatorre'],
    [`/perfil/${UUID_VEINA}`, VEINA, `/gent/${UUID_VEINA}`],
    ['/entitats/ajuntament-x', AJUNTAMENT, '/ajuntament/ajuntament-x'],
    /* Gauntlet v1.2.28 · Connexions i Seguidors no saben si una organització és un grup
       (el DTO només diu 'entitat') i escriuen /empresa/: un grup torna a /grup/, amb la MATEIXA clau. */
    [`/empresa/${UUID_COLLA}`, COLLA, `/grup/${UUID_COLLA}`],
    [`/entitats/${UUID_COLLA}`, COLLA, `/grup/${UUID_COLLA}`],
    ['/empresa/colla-x', COLLA, '/grup/colla-x']
  ])('%s → %s', (pathname, perfil, desti) => {
    expect(rutaDeNormalitzacio(pathname, perfil)).toBe(desti);
  });

  test.each([
    ['/socdepoble', PILOT], ['/rentonar', RENTONAR], ['/javillinares', JAVI], ['/iaia', IAIA],
    ['/empresa/olidelatorre', OLI], [`/empresa/${UUID_OLI}`, OLI], [`/gent/${UUID_VEINA}`, VEINA],
    ['/ajuntament/ajuntament-x', AJUNTAMENT], ['/perfil/agent-x', { ...BASE, tipus: 'ia', id: 'agent-x', esIA: true }],
    [`/grup/${UUID_COLLA}`, COLLA], ['/grup/colla-x', COLLA]
  ])('%s ja és bona (o és una família real): cap salt', (pathname, perfil) => {
    expect(rutaDeNormalitzacio(pathname, perfil)).toBeNull();
  });

  test('sense fitxa, sense ruta o amb una ruta que no és de fitxa, res', () => {
    expect(rutaDeNormalitzacio('/empresa/socdepoble', null)).toBeNull();
    expect(rutaDeNormalitzacio(undefined, PILOT)).toBeNull();
    expect(rutaDeNormalitzacio('/a/b/c', PILOT)).toBeNull();
    expect(rutaDeNormalitzacio('/entitats/%ZZ', OLI)).toBeNull();
  });

  test('el destí és sempre la seua canònica o una família real: cap bucle', () => {
    for (const perfil of [PILOT, RENTONAR, JAVI, IAIA, OLI, VEINA, AJUNTAMENT, COLLA]) {
      for (const familia of ['entitats', 'empresa']) {
        const desti = rutaDeNormalitzacio(`/${familia}/${encodeURIComponent(perfil.id)}`, perfil) || rutaPublicaDePerfil(perfil);
        expect(rutaDeNormalitzacio(desti, perfil), desti).toBeNull();
      }
    }
  });
});

describe('VER-9 · Onada 2.2 · PerfilPublicSection normalitza amb replace', () => {
  test.each([
    ['/empresa/socdepoble', 'socdepoble', { ...BASE, tipus: 'entitat', id: 'socdepoble', slug: 'socdepoble', nom: 'Sóc de Poble' }, '/socdepoble'],
    ['/grup/el-rentonar', 'el-rentonar', null, '/rentonar'],
    ['/empresa/soc-de-poble', 'soc-de-poble', null, '/socdepoble'],
    ['/gent/0001', '0001', null, '/javillinares'],
    ['/perfil/iaia-maria', 'iaia-maria', null, '/iaia']
  ])('%s porta a %s sense perdre ?consulta ni #fragment', async (pathname, clau, delServidor, desti) => {
    Object.assign(mocks, { id: clau, pathname, search: 'tab=mur', hash: '#peu' });
    mocks.load.mockResolvedValue(delServidor);
    render(<PerfilPublicSection />);
    await screen.findByRole('heading', { level: 1 });
    await vi.waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(`${desti}?tab=mur#peu`, { replace: true }));
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
  });

  /* Gauntlet v1.2.28 · Una adreça de dos trams d'una família d'àlies, que sense la guarda `id == null` sí que
     saltaria (a /empresa/socdepoble): amb '/socdepoble' (un sol tram) rutaDeNormalitzacio ja tornava null i
     la prova no vigilava res. Comprovat: sense la guarda, esta prova és roja. */
  test('una ruta neta (`id` fix) no salta mai, encara que l’adreça siga una altra', async () => {
    Object.assign(mocks, { id: undefined, pathname: '/entitats/socdepoble' });
    mocks.load.mockResolvedValue({ ...BASE, tipus: 'entitat', id: '66666666-6666-4666-8666-666666666666', slug: 'socdepoble', nom: 'Sóc de Poble' });
    render(<PerfilPublicSection id="socdepoble" />);
    await screen.findByRole('heading', { level: 1, name: 'Sóc de Poble' });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  test('el registre d’un publicador (?registre=) conserva l’UUID de la consulta', async () => {
    const UUID = 'a240e870-4aef-4d92-b138-e8b4e2f2123a';
    Object.assign(mocks, { id: UUID, pathname: `/perfil/${UUID}`, search: 'registre=organitzacio' });
    mocks.load.mockResolvedValue({ ...BASE, tipus: 'entitat', id: UUID, slug: 'socdepoble', nom: 'Sóc de Poble' });
    render(<PerfilPublicSection />);
    await screen.findByRole('heading', { level: 1 });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  test('una fitxa per la seua adreça pública no salta', async () => {
    Object.assign(mocks, { id: UUID_VEINA, pathname: `/gent/${UUID_VEINA}` });
    mocks.load.mockResolvedValue({ ...BASE, tipus: 'persona', id: UUID_VEINA, slug: null, nom: 'Veïna' });
    render(<PerfilPublicSection />);
    await screen.findByRole('heading', { level: 1, name: 'Veïna' });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
