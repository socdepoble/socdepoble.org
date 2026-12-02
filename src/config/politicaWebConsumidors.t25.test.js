/* T25 (Gauntlet de la composició, KIT_G21) · Els consumidors que comparen per camí, avaluats amb la política de
   mitjans que el build web segella ara (import.meta.env.SDP_POLITICA_DE_MITJANS). Vitest avalua vite.config.js
   com a `serve` i cap suite no la veia: amb la bessona .webp al src pintat, el visor etiquetava una il·lustració
   de la IAIA com a «Fotografia» i la guarda de marca de useSEO deixava de reconéixer el logotip absolut. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { politicaMitjansWeb } from '../../tooling/vite/politica-mitjans-web.mjs';

// Vitest corre des de l'arrel (vitest.config); amb jsdom, import.meta.url no és un file:// i no serveix ací.
const ARREL = process.cwd();

async function ambPoliticaWeb() {
  vi.stubEnv('SDP_POLITICA_DE_MITJANS', JSON.stringify(politicaMitjansWeb(ARREL)));
  vi.resetModules();
  const resolutor = await import('./assetResolver.js');
  const utils = await import('../components/universal/UniversalUtils.js');
  const origen = await import('../sections/multimedia/origenImatges.js');
  const cens = await import('../sections/multimedia/censImatges.js');
  return { resolutor, utils, origen, cens };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('T25 · consumidors per camí amb la política web de bessones', () => {
  test('el visor llig el cens per l’original: una il·lustració de la IAIA no passa a «Fotografia»', async () => {
    const { resolutor, origen, cens } = await ambPoliticaWeb();
    const index = origen.indexaCens(cens.CENS_IMATGES);
    // Una il·lustració que només el cens marca com a IA (cap patró de nom la delata) i una amb patró de nom.
    for (const original of ['/assets/fotos/iaia-maria.png', '/assets/fotos/el-viatjant.png', '/assets/events/nano_sessio_treball.png']) {
      const pintat = { src: resolutor.resolveAsset(original) };
      expect(pintat.src, original).toMatch(/\.webp$/);
      expect(origen.origenDe(pintat, index), original).toBe('ia');
    }
  });

  test('la foto d’una persona del cens es reconeix també per la bessona (sense cap patró de nom que la delate)', async () => {
    const { origen } = await ambPoliticaWeb();
    const index = origen.indexaCens([{ src: '/assets/arxiu/retrat-01.jpg', ambit: 'persona', origen: 'foto' }]);
    expect(origen.esFotoDePersona({ src: '/assets/arxiu/retrat-01.webp' }, index)).toBe(true);
    expect(origen.esFotoDePersona({ src: '/assets/arxiu/retrat-02.webp' }, index)).toBe(false);
  });

  test('l’Arxiu no duplica una llavor pintada amb la bessona i la seua entrada del cens', async () => {
    const { resolutor } = await ambPoliticaWeb();
    const { fusionaMitjans } = await import('../sections/multimedia/fotosVives.js');
    const original = '/assets/towns/tibi/1.jpg';
    expect(resolutor.resolveAsset(original)).toMatch(/1\.webp$/);
    const fusio = fusionaMitjans([{ id: 'cens-tibi-1', src: original }], [{ id: 'town-tibi', src: resolutor.resolveAsset(original) }]);
    expect(fusio.map((item) => item.id)).toEqual(['cens-tibi-1']);
  });

  test('la guarda de marca reconeix el logotip absolut .png quan la marca resolta és la bessona', async () => {
    const { utils } = await ambPoliticaWeb();
    for (const nom of ['logo-socdepoble-cuadrat-verd-256x256.png', 'logo-socdepoble-rect-negre-985x256.png', 'logo-socdepoble-rect-blanc-985x256.png']) {
      expect(utils.esMarcaDeLEntitat(`https://socdepoble.org/assets/system/ui/${nom}`), nom).toBe(true);
      expect(utils.esMarcaDeLEntitat(`/assets/system/ui/${nom}`), `relatiu ${nom}`).toBe(true);
    }
    expect(utils.esMarcaDeLEntitat('https://socdepoble.org/assets/events/nano_sessio_treball.png')).toBe(false);
  });

  test('la imatge social base no es bessona: l’og:image continua sent el .png declarat', async () => {
    const { resolutor } = await ambPoliticaWeb();
    expect(resolutor.resolveAsset('/assets/system/ui/og-socdepoble-1200x630.png')).toMatch(/og-socdepoble-1200x630\.png$/);
  });
});
