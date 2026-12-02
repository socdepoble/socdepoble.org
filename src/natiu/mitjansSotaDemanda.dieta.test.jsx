// @vitest-environment-options {"url": "https://localhost/"}
/**
 * Gauntlet v1.2.30 DIETA-01, DIETA-02, DIETA-04 i DIETA-05 · Els mitjans sota demanda de l'app nativa
 * (C1-PUB-02), pintats pels embornals de veres amb l'origen de l'app d'Android (https://localhost:
 * androidScheme https i hostname localhost, capacitor.config.json) i la política que segella
 * vite.natiu.config.js. Abans, les proves de C1-PUB-02 només miraven el resolutor aïllat: donava
 * https://socdepoble.org/…, però a l'app el sanejador, Avatar i fontSegura la bloquejaven, i tres
 * embornals pintaven la cita crua, un fitxer que el paquet ja no porta.
 * Per a cada embornal:
 *   · cap <img> no queda sense src ni bloquejada;
 *   · cap cita una carpeta sota demanda en relatiu ('/assets/<carpeta>/…'): dins de l'app, un fitxer absent;
 *   · les cares del Xat que viuen en una carpeta sota demanda continuen locals (DIETA-04).
 * L'origen públic el registra natiu/entrada.jsx abans del primer pintat, i ací es fa el mateix registre al
 * beforeAll. Per això les proves DIETA-01 d'este fitxer NO cauen sobre la base (674bf7827): els embornals ja
 * admetien l'origen un cop registrat, i el defecte era que l'entrada no el registrava. Ací només vigilen que
 * continuen admetent-lo; el lligam amb l'entrada de veres el proven src/natiu/entrada.test.jsx (DIETA-01) i
 * tests/native-entry-order.node.test.mjs (el registre, abans de render.App). Les de DIETA-02 i DIETA-04 sí
 * que cauen sobre la base.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../sections/patrimoni/useRevisionsArbre.js', () => ({
  useRevisionsArbre: () => ({ key: 'dieta', files: [], fase: 'llest', disponible: false, autoritzat: false, mode: null })
}));
vi.mock('../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: () => {} }) }));
/* vite.natiu.config.js és la font de la política, però Vite i el seu esbuild no s'avaluen dins de jsdom:
   només se'n llegixen les constants i la funció pura de la política. */
vi.mock('vite', () => ({ defineConfig: (config) => config, loadEnv: () => ({}), transformWithEsbuild: async () => ({ code: '' }) }));
vi.mock('@vitejs/plugin-react', () => ({ default: () => ({ name: 'react' }) }));

import { CARPETES_NATIVES_SOTA_DEMANDA, MITJANS_NATIUS_SOTA_DEMANDA, politicaDeMitjansNativaDelReceptari } from '../../vite.natiu.config.js';
import { fixaPoliticaDeMitjans, origenDeMitjansExterns } from '../config/assetResolver.js';
import { _reiniciaOrigensPropisPerAProves, permetOrigenMitjans } from '../utils/sanitize.js';
import { MemoryRouter } from '../app/contexts/RouterContext';
import { UIActionsContext, UIContext } from '../app/contexts/objectesDeContext.js';
import { delVal, setVal } from '../config/storage.js';
import { Aplec2023Article } from '../sections/mur/articles/Aplec2023Article.jsx';
import { UniversalCard } from '../components/PedraSeca/organismes/UniversalCard.jsx';
import { fontSegura } from '../components/PedraSeca/organismes/marca.jsx';
import { Avatar } from '../components/PedraSeca/index.js';
import CaraXat from '../sections/xat/components/CaraXat.jsx';
import { AGENTS_MAP } from '../data/agentsSeed.js';
import { AJUDA_PER_CLAU, CARA_DE_LA_IAIA } from '../data/xatsPerDefecte.js';
import { POBLE_PER_DEFECTE } from '../sections/xat/pobleAmfitrio.js';
import FitxaArbreMonumental from '../sections/patrimoni/FitxaArbreMonumental.jsx';
import { ARBRES_MONUMENTALS_2020, FONT_CATALEG_ARBRES_2020 } from '../data/patrimoni/arbresMonumentals2020.js';
import JocCadaCosaAlSeuLlocPage from '../sections/taxonomia/JocCadaCosaAlSeuLlocPage.jsx';
import { CLAU_STORAGE_JOC_BASE, LLAVOR_RAPIDA_JOC } from '../sections/taxonomia/jocCadaCosaModel.js';

const ORIGEN = MITJANS_NATIUS_SOTA_DEMANDA.origen;
// Sense public/: les bessones les prova tests/natiu-build.test.mjs (DIETA-03). Ací, l'origen, les carpetes i les cares.
const POLITICA = politicaDeMitjansNativaDelReceptari(null);
const LOCALS = new Set(POLITICA.locals ?? []);
const srcDe = (img) => img.getAttribute('src') ?? '';
const esCitaCrua = (src) => CARPETES_NATIVES_SOTA_DEMANDA.some((carpeta) => src.startsWith(`/${carpeta}`)) && !LOCALS.has(src.slice(1));

/** Les <img> d'un tros pintat del DOM, i les que fallarien dins de l'app. */
function revisa(arrel) {
  const imatges = [...arrel.querySelectorAll('img')];
  return {
    imatges,
    bloquejades: imatges.filter((img) => !srcDe(img) || img.hasAttribute('data-sdp-bloquejada')).map((img) => img.getAttribute('alt')),
    crues: imatges.map(srcDe).filter(esCitaCrua)
  };
}

beforeAll(() => {
  expect(window.location.origin).toBe('https://localhost');
  fixaPoliticaDeMitjans(POLITICA);
  // El mateix registre que natiu/entrada.jsx fa abans del primer pintat.
  permetOrigenMitjans(origenDeMitjansExterns());
});
afterAll(() => {
  fixaPoliticaDeMitjans(null);
  _reiniciaOrigensPropisPerAProves();
});
afterEach(cleanup);

test('la política de la prova és la segellada: l’origen públic i les dotze carpetes', () => {
  expect(origenDeMitjansExterns()).toBe('https://socdepoble.org');
  expect(POLITICA.externs).toEqual(CARPETES_NATIVES_SOTA_DEMANDA);
  expect(esCitaCrua('/assets/uploads/brain/x.webp')).toBe(true);
  expect(esCitaCrua('/assets/system/ui/logo.svg')).toBe(false);
});

/* Guarda, no reproducció: passen també sobre la base, perquè el beforeAll ja registra l'origen (vegeu la capçalera). */
describe('DIETA-01 · el sanejador, Avatar i fontSegura admeten l’origen públic', () => {
  test('el reportatge del 2n Aplec (sanejador estricte): les 43 fotos, de l’origen públic', () => {
    const { container } = render(<Aplec2023Article />);
    const { imatges, bloquejades, crues } = revisa(container);
    expect(imatges.length).toBeGreaterThanOrEqual(43);
    expect(bloquejades).toEqual([]);
    expect(crues).toEqual([]);
    expect(imatges.filter((img) => srcDe(img).startsWith(`${ORIGEN}/assets/`)).length).toBeGreaterThanOrEqual(43);
  });

  test('fontSegura i la UniversalCard amb imatgePrivada pinten la il·lustració, no la marca', () => {
    const cita = '/assets/uploads/brain/mac_mini_m4_1787721966622.webp';
    expect(fontSegura(cita)).toBe(`${ORIGEN}${cita}`);
    const { container } = render(
      <MemoryRouter rutaInicial="/mur">
        <UniversalCard title="Mac mini" imageUrl={cita} imageAlt="Mac mini" imatgePrivada hasFooter={false} />
      </MemoryRouter>
    );
    const { imatges, bloquejades, crues } = revisa(container);
    expect(imatges.map(srcDe)).toContain(`${ORIGEN}${cita}`);
    expect(bloquejades).toEqual([]);
    expect(crues).toEqual([]);
  });

  test('un Avatar amb una il·lustració sota demanda que no és cap cara del Xat pinta la foto, no les inicials', () => {
    const cita = '/assets/uploads/brain/mac_mini_m4_1787721966622.webp';
    const { container } = render(<Avatar nom="Mac mini" src={cita} />);
    expect(container.querySelector('img') && srcDe(container.querySelector('img'))).toBe(`${ORIGEN}${cita}`);
  });
});

describe('DIETA-04 · les cares del Xat continuen dins del paquet', () => {
  /* [quina, component, nom, cita, la <img> que es pinta]. CaraXat pinta l'avatar de la IAIA amb la seua cara
     del Xat (caraDeLaIAIA); el padró i «Conversa nova» el pinten amb Avatar. */
  const CARES = [
    ['la IAIA al xat (CARA_DE_LA_IAIA)', CaraXat, 'IAIA MarIA', CARA_DE_LA_IAIA.src, CARA_DE_LA_IAIA.src],
    ['la IAIA d’AJUDA, al xat', CaraXat, 'IAIA MarIA', AJUDA_PER_CLAU.iaia.avatar, CARA_DE_LA_IAIA.src],
    ['la IAIA del catàleg d’agents, al padró', Avatar, 'IAIA MarIA', AGENTS_MAP.IAIA.avatar_url, AGENTS_MAP.IAIA.avatar_url],
    ['Gent de la Torre (POBLE_PER_DEFECTE)', CaraXat, 'Gent de la Torre', POBLE_PER_DEFECTE.avatar, POBLE_PER_DEFECTE.avatar]
  ];

  test.each(CARES)('%s: una <img> local, mai les inicials ni l’origen públic', (_, Cara, nom, cita, esperada) => {
    // La cita penja d'una carpeta sota demanda: si no, la prova no mira res.
    expect(CARPETES_NATIVES_SOTA_DEMANDA.some((carpeta) => cita.startsWith(`/${carpeta}`))).toBe(true);
    const { container } = render(<Cara nom={nom} src={cita} alt="" />);
    const img = container.querySelector('img');
    expect(img, `${cita}: inicials «${container.textContent}»`).not.toBeNull();
    expect(srcDe(img)).toBe(esperada);
  });
});

describe('DIETA-02 · cap embornal pinta crua una cita sota demanda', () => {
  /* Les quatre <img> del comparador, cadascuna en almenys un arbre: la foto del 2007 sempre; la del 2020 o, si no
     n'hi ha (13 dels 19 arbres), el detall del 2007; i el plànol, que cap arbre del catàleg porta encara, en un
     arbre sintètic amb una cita sota demanda (si un dia n'hi ha, la cita és la mateixa forma). */
  const AMB_FOTO_2020 = ARBRES_MONUMENTALS_2020.find((arbre) => arbre.fotos.foto2020);
  const SENSE_FOTO_2020 = ARBRES_MONUMENTALS_2020.find((arbre) => !arbre.fotos.foto2020);
  const AMB_PLANOL = {
    ...AMB_FOTO_2020,
    fotos: { ...AMB_FOTO_2020.fotos, mapa: '/assets/uploads/patrimoni/arbres-2020/dieta-planol-sintetic.webp' }
  };
  const ARBRES = [
    ['amb foto del 2020', AMB_FOTO_2020, ['foto2007', 'foto2020']],
    ['sense foto del 2020: el detall del 2007', SENSE_FOTO_2020, ['foto2007', 'fotoDetall2007']],
    ['amb plànol (sintètic)', AMB_PLANOL, ['foto2007', 'foto2020', 'mapa']]
  ];

  test.each(ARBRES)('la fitxa d’un arbre monumental %s (pestanya viva): les fotos i el plànol, de l’origen públic', (_, arbre, claus) => {
    // Cada cita penja d'una carpeta sota demanda: si no, la prova no mira res.
    for (const clau of claus) expect(esCitaCrua(arbre.fotos[clau]), clau).toBe(true);
    const { container } = render(
      <MemoryRouter rutaInicial="/page/arbres-monumentals">
        <FitxaArbreMonumental arbre={arbre} fontDoctoral={FONT_CATALEG_ARBRES_2020} />
      </MemoryRouter>
    );
    const comparador = container.querySelector('.sdp-arbre-comparador');
    expect(comparador).not.toBeNull();
    const { imatges, bloquejades, crues } = revisa(comparador);
    expect(bloquejades).toEqual([]);
    expect(crues).toEqual([]);
    expect(imatges.map(srcDe)).toEqual(claus.map((clau) => `${ORIGEN}${arbre.fotos[clau]}`));
  });

  describe('el joc «Cada cosa al seu lloc»', () => {
    const POU = LLAVOR_RAPIDA_JOC.find((item) => item.id === 'rt-4550125026557873875');
    const pinta = () => render(
      <MemoryRouter initialEntries={['/cada-cosa-al-seu-lloc']}>
        <UIActionsContext.Provider value={{ resolveAsset: (x) => x }}>
          <UIContext.Provider value={{ language: 'ca', themeMode: 'light', externalConfig: {} }}>
            <JocCadaCosaAlSeuLlocPage />
          </UIContext.Provider>
        </UIActionsContext.Provider>
      </MemoryRouter>
    );
    const fotoDelPou = () => [...document.querySelectorAll('img')].filter((img) => img.getAttribute('alt') === POU.title);
    beforeEach(() => delVal(CLAU_STORAGE_JOC_BASE));
    afterEach(() => delVal(CLAU_STORAGE_JOC_BASE));

    test('la llavor encara cita una il·lustració sota demanda (si no, la prova no mira res)', () => {
      expect(esCitaCrua(POU.image)).toBe(true);
    });

    test('la carta a la mà i els canals RSS', () => {
      const { container } = pinta();
      fireEvent.change(screen.getAllByRole('searchbox')[0], { target: { value: 'Pou de la neu' } });
      expect(fotoDelPou().map(srcDe)).toEqual([`${ORIGEN}${POU.image}`]);
      fireEvent.click(screen.getByRole('tab', { name: /3\.\s*📡 Canals RSS/i }));
      expect(fotoDelPou().map(srcDe)).toEqual([`${ORIGEN}${POU.image}`]);
      expect(revisa(container).crues).toEqual([]);
    });

    test('la pissarra 2D', () => {
      setVal(CLAU_STORAGE_JOC_BASE, { assignacions: { [POU.id]: 'reivindicant' } });
      const { container } = pinta();
      fireEvent.click(screen.getByRole('tab', { name: /2\.\s*📌 Pissarra 2D/i }));
      expect(fotoDelPou().map(srcDe)).toEqual([`${ORIGEN}${POU.image}`]);
      expect(revisa(container).crues).toEqual([]);
    });
  });
});
