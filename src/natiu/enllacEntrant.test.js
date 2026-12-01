// @vitest-environment node
/* Carril 1 (r31, 261201) · L'adaptador dels Universal Links (iOS) i App Links
   (Android): la validació pura de l'URL que dona el connector «EnllacEntrant» i
   el pont, amb un Capacitor fals. La paritat amb el natiu i amb el manifest
   d'Android és a associacioDominis.test.js. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { _reiniciaEnllacEntrant, registraObridorEnllac } from '../config/enllacEntrant.js';
import {
  ARRELS_ENLLACOS, CONNECTOR_ENLLAC, ESDEVENIMENT_ENLLAC, MAX_CARACTERS_ENLLAC, ORIGEN_ENLLACOS, connectaEnllacEntrant, rutaDeLEnllac
} from './enllacEntrant.js';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* Un pont com el que injecta Capacitor: addListener(connector, esdeveniment, cb) → { remove }. */
function pontFals({ disponible = true } = {}) {
  const oients = [];
  const remove = vi.fn(async () => {});
  const Capacitor = {
    isPluginAvailable: vi.fn((nom) => disponible && nom === CONNECTOR_ENLLAC),
    addListener: vi.fn((connector, esdeveniment, cb) => { oients.push({ connector, esdeveniment, cb }); return { remove }; })
  };
  const emet = (dades, error) => { for (const { cb } of oients) cb(dades, error); };
  return { finestra: { Capacitor }, Capacitor, emet, remove, oients };
}

afterEach(() => { _reiniciaEnllacEntrant(); });

describe('rutaDeLEnllac', () => {
  test('els noms del contracte, els mateixos que fan servir els dos connectors natius', () => {
    expect([CONNECTOR_ENLLAC, ESDEVENIMENT_ENLLAC, ORIGEN_ENLLACOS, MAX_CARACTERS_ENLLAC]).toEqual(['EnllacEntrant', 'enllac', 'https://socdepoble.org', 2048]);
    expect(ARRELS_ENLLACOS).toEqual(['/mur', '/notes', '/pobles', '/mercat']);
    expect(Object.isFrozen(ARRELS_ENLLACOS)).toBe(true);
  });

  test.each([
    ['https://socdepoble.org/mur/123', '/mur/123'],
    ['https://socdepoble.org/notes/a?b=1', '/notes/a?b=1'],
    ['https://socdepoble.org/mur', '/mur'],
    ['https://socdepoble.org/mur/x?y=1', '/mur/x?y=1'],
    ['https://socdepoble.org/pobles/la-torre', '/pobles/la-torre'],
    ['https://socdepoble.org/pobles/s%C3%B3c', '/pobles/s%C3%B3c'],
    ['https://socdepoble.org/mercat/', '/mercat/']
  ])('%s → %s', (url, ruta) => {
    expect(rutaDeLEnllac(url)).toBe(ruta);
  });

  test.each([
    ['http, no https', 'http://socdepoble.org/mur/1'],
    ['un altre host que comença igual', 'https://socdepoble.org.evil.example/mur/1'],
    ['el domini dins del camí d’un altre', 'https://evil.example/socdepoble.org/mur/1'],
    ['usuari i contrasenya', 'https://u:p@socdepoble.org/mur/1'],
    ['usuari davant d’un altre host', 'https://socdepoble.org@evil.example/mur/1'],
    ['port', 'https://socdepoble.org:8443/mur/1'],
    ['port per defecte explícit', 'https://socdepoble.org:443/mur/1'],
    ['host en majúscules (el natiu el canonitza)', 'https://SOCDEPOBLE.org/mur/1'],
    ['tornada d’OAuth', 'https://socdepoble.org/auth/callback.html'],
    ['tornada del calendari', 'https://socdepoble.org/auth/calendari-google.html'],
    ['recuperació amb fragment', 'https://socdepoble.org/registre?sdp_auth=recuperacio#token_hash=x&type=recovery'],
    ['recuperació sense fragment', 'https://socdepoble.org/registre?sdp_auth=recuperacio'],
    ['punts codificats', 'https://socdepoble.org/mur/%2e%2e/admin'],
    ['punts codificats que tornen a un eix', 'https://socdepoble.org/mur/%2E%2E/notes/x'],
    ['barra codificada', 'https://socdepoble.org/mur%2F..%2Fadmin'],
    ['contrabarra codificada', 'https://socdepoble.org/mur/%5c..'],
    ['pujada literal', 'https://socdepoble.org/mur/../admin'],
    ['doble barra', 'https://socdepoble.org/mur//x'],
    ['contrabarra', 'https://socdepoble.org/mur\\x'],
    ['credencial a la consulta', 'https://socdepoble.org/mur/1?access_token=x'],
    /* Gauntlet c1 (C1-ENLL-02) · Claus codificades que la URL crua amaga i URLSearchParams descodifica. */
    ['credencial amb la clau codificada', 'https://socdepoble.org/mur/1?access%5Ftoken=x'],
    ['token_hash codificat', 'https://socdepoble.org/mur/1?a=1&token%5Fhash=abc'],
    ['type=recovery codificat', 'https://socdepoble.org/mur/1?a=1&%74ype=recovery&token%5Fhash=abc'],
    ['enllaç de verificació a la consulta', 'https://socdepoble.org/mur/1?r=%2Fauth%2Fv1%2Fverify%3Ftoken%3Dx'],
    ['fragment', 'https://socdepoble.org/mur/1#x'],
    ['fragment buit', 'https://socdepoble.org/mur/1#'],
    ['un eix que no és dels quatre', 'https://socdepoble.org/xat'],
    ['prefix fals d’un eix', 'https://socdepoble.org/murx'],
    ['l’arrel', 'https://socdepoble.org/'],
    ['sense barra', 'https://socdepoble.org'],
    ['caràcter de control', 'https://socdepoble.org/mur/\u0001'],
    ['salt de línia (el parser el llevaria)', 'https://socdepoble.org/mu\nr/1'],
    ['tabulador', 'https://socdepoble.org/mur/\t1'],
    ['espai', 'https://socdepoble.org/mur/a b'],
    ['caràcter que el parser codifica', 'https://socdepoble.org/mur/{x}'],
    ['ruta relativa', '/mur/1'],
    ['protocol relatiu', '//socdepoble.org/mur/1'],
    ['massa llarga (2049)', `https://socdepoble.org/mur/${'a'.repeat(MAX_CARACTERS_ENLLAC - 'https://socdepoble.org/mur/'.length + 1)}`]
  ])('rebutja: %s', (_motiu, url) => {
    expect(rutaDeLEnllac(url)).toBeNull();
  });

  test('just al sostre de 2048 caràcters encara passa', () => {
    const url = `https://socdepoble.org/mur/${'a'.repeat(MAX_CARACTERS_ENLLAC - 'https://socdepoble.org/mur/'.length)}`;
    expect(url).toHaveLength(MAX_CARACTERS_ENLLAC);
    expect(rutaDeLEnllac(url)).toBe(url.slice(ORIGEN_ENLLACOS.length));
  });

  test('cap no-text', () => {
    for (const valor of [null, undefined, 7, {}, ['https://socdepoble.org/mur/1'], new URL('https://socdepoble.org/mur/1')]) {
      expect(rutaDeLEnllac(valor)).toBeNull();
    }
  });

  test('paritat: els eixos són els ios.camins de scripts/botigues/associacio-apps.json, sols i amb «/*», i cap més', () => {
    const { ios } = JSON.parse(fs.readFileSync(path.join(ARREL, 'scripts', 'botigues', 'associacio-apps.json'), 'utf8'));
    expect([...ios.camins].sort()).toEqual(ARRELS_ENLLACOS.flatMap((arrel) => [arrel, `${arrel}/*`]).sort());
  });
});

describe('connectaEnllacEntrant', () => {
  test('sense pont, sense el connector al binari o amb un pont que llança: null, cap escolta i mai llança', () => {
    expect(connectaEnllacEntrant({ finestra: {} })).toBeNull();
    expect(connectaEnllacEntrant({ finestra: null })).toBeNull();
    expect(connectaEnllacEntrant({ finestra: { Capacitor: {} } })).toBeNull();
    const vell = pontFals({ disponible: false });
    expect(connectaEnllacEntrant({ finestra: vell.finestra })).toBeNull();
    expect(vell.Capacitor.addListener).not.toHaveBeenCalled();
    const trencat = { Capacitor: { addListener: () => { throw new Error('pont'); } } };
    expect(() => connectaEnllacEntrant({ finestra: trencat })).not.toThrow();
    expect(connectaEnllacEntrant({ finestra: trencat })).toBeNull();
    const disponibilitatTrencada = { Capacitor: { addListener: vi.fn(), isPluginAvailable: () => { throw new Error('x'); } } };
    expect(connectaEnllacEntrant({ finestra: disponibilitatTrencada })).toBeNull();
    expect(disponibilitatTrencada.Capacitor.addListener).not.toHaveBeenCalled();
    expect(connectaEnllacEntrant()).toBeNull();
  });

  test('escolta «EnllacEntrant»/«enllac» i lliura només rutes netes, mai la URL absoluta', () => {
    const pont = pontFals();
    const lliura = vi.fn();
    expect(connectaEnllacEntrant({ finestra: pont.finestra, lliura })).toEqual({ tanca: expect.any(Function) });
    expect(pont.oients.map(({ connector, esdeveniment }) => [connector, esdeveniment])).toEqual([[CONNECTOR_ENLLAC, ESDEVENIMENT_ENLLAC]]);
    pont.emet({ url: 'https://socdepoble.org/mur/123' });
    pont.emet({ url: 'https://socdepoble.org/auth/callback.html' });
    pont.emet({ url: 'https://evil.example/mur/1' });
    pont.emet({ cami: '/mur/1' });
    pont.emet(null);
    pont.emet({ url: 'https://socdepoble.org/notes/a?b=1' }, { message: 'error del pont' });
    pont.emet({ url: 'https://socdepoble.org/notes/a?b=1' });
    expect(lliura.mock.calls).toEqual([['/mur/123'], ['/notes/a?b=1']]);
  });

  test('arrencada en fred: l’enllaç retingut pel natiu arriba al registre abans de la closca, i l’obridor el rep en registrar-se', () => {
    const pont = pontFals();
    connectaEnllacEntrant({ finestra: pont.finestra });
    pont.emet({ url: 'https://socdepoble.org/pobles/la-torre?vista=fotos' });
    const navega = vi.fn();
    registraObridorEnllac(navega);
    expect(navega).toHaveBeenCalledExactlyOnceWith('/pobles/la-torre?vista=fotos');
    pont.emet({ url: 'https://socdepoble.org/mercat/7' });
    expect(navega).toHaveBeenLastCalledWith('/mercat/7');
  });

  test('un lliurador que llança no tomba el pont; tanca() deixa d’escoltar i lleva l’oient una sola vegada', async () => {
    const pont = pontFals();
    const lliura = vi.fn(() => { throw new Error('trencat'); });
    const asa = connectaEnllacEntrant({ finestra: pont.finestra, lliura });
    expect(() => pont.emet({ url: 'https://socdepoble.org/mur/1' })).not.toThrow();
    expect(lliura).toHaveBeenCalledTimes(1);
    asa.tanca();
    asa.tanca();
    pont.emet({ url: 'https://socdepoble.org/mur/2' });
    expect(lliura).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(pont.remove).toHaveBeenCalledTimes(1);
  });

  test('l’adaptador no toca mai window.location ni importa el nucli de Capacitor', () => {
    const font = fs.readFileSync(path.join(ARREL, 'src', 'natiu', 'enllacEntrant.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    expect(font).not.toMatch(/\blocation\b|\bhistory\b|\bwindow\.open\b/);
    expect(font).not.toMatch(new RegExp(['@capa', 'citor'].join('')));
  });
});
