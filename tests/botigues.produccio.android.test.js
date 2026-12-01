// @vitest-environment node
/* B9 (marató 261101_2143, spec B9-BOTIGUES §3.1.3 i §3.1.6.2) · puja-android.mjs amb --canal produccio:
   guardes abans de tocar res, pista production SEMPRE en esborrany, «sí» lligat al canal i al sha256 de
   l'AAB, verificació en sec quan el Mestre ja ha signat l'AAB (ARB-B9-04), registre de pujades després
   de la pujada i el canal intern com sempre. Cap eina real: el preflight i executa (keytool) són
   simulats; l'AAB, el registre, build.gradle i la clau del compte de servei (RSA generada al vol)
   són fitxers de veres en carpetes temporals. L’AAB és un ZIP local real, llegit per la guarda de paritat; cap eina de publicació és real.
   R32.3 · La pujada és el client REST de Google Play (sense fastlane): main rep un client fingit
   (main(argv, { play: { pujaAPlay } })) que apunta cada crida; una prova fa el camí sencer amb el
   client de veres contra un servidor HTTP local. El client a fons: tests/botigues-play-api-rest.test.mjs.
   Onada 261201 (T4 · AND-01) · Cada arrel porta el manifest fusionat net (el del build 32 sense el receptor
   d'arrencada i amb el versionCode d'este build) a RUTA_MANIFEST_DEL_BUNDLE; el bloc «T4» en prova la porta. */
import { createHash, generateKeyPairSync } from 'node:crypto';
import { aabDeProva, escriuBundleDeProva, escriuPreparacioDeProva } from './helpers/botigues-artifact.fixture.mjs';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  root: '', fora: '', valors: {}, crides: [], preflights: [], segell: '',
  /* R32.3 · El client fingit de Google Play: les crides, l'error que ha de llançar i què passa durant la pujada. */
  play: [], errorPlay: null, durantPujada: null, senseRevisio: false, verificatDespres: false,
  /* R24 botigues (D2) · Els dex de l'AAB: null és el comportament de sempre (el segell per a qualsevol nom). */
  dex: null
}));

vi.mock('../scripts/botigues/preflight.mjs', async (original) => ({
  ...(await original()),
  arrelComprovada: () => m.root,
  preflight: (opcions) => {
    m.preflights.push(opcions);
    return { codi: 0, linies: [], valors: m.valors, play: { clau: 'valida' }, jdk: { home: '/jdk/fals', major: 21 }, segell: { commit: 'b'.repeat(40) }, push: { anuncia: false, estat: {} } };
  }
}));
vi.mock('../scripts/botigues/entorn.mjs', async (original) => {
  const real = await original();
  return {
    ...real,
    /* El segell de dins de l'AAB és el de dist-natiu/: problemaDeLAab passa. */
    llegixDelZip: (_cami, nom) => (m.dex && String(nom).startsWith('base/dex/') ? m.dex(nom) : Buffer.from(m.segell)),
    executa: async (ordre, args, opcions = {}) => {
      m.crides.push([ordre, [...args], { ...opcions }]);
      if (ordre === 'keytool') return { codi: 0, crua: `Propietari: CN=Mestre\nSHA256: ${'AB:'.repeat(31)}AB\n`, eixida: '' };
      return { codi: 0, crua: '', eixida: '' };
    }
  };
});

const { EIXIDA } = await import('../scripts/botigues/entorn.mjs');
/* El nom del registre, escrit: la prova no depén de l'export que comprova (cau per asserció, no per import). */
const REGISTRE_DE_PUJADES = 'pujades.jsonl';
const { AAB, EIXIDA_PLAY_DESCONEGUT, ErrorPlay, PASSOS_DESPRES_PRODUCCIO, dexAmbFacebook, dexDeLAab, main: mainReal, planAndroid } = await import('../scripts/botigues/puja-android.mjs');
const { RUTA_MANIFEST_DEL_BUNDLE } = await import('../scripts/botigues/preflight.mjs');
const { VERSIO_CLIENT_NATIU } = await import('../scripts/botigues/versio-client.mjs');
const BUILD = String(VERSIO_CLIENT_NATIU);
const SEGELL = JSON.stringify({ commit: 'b'.repeat(40), arbreNet: true, data: '2026-11-01T12:00:00Z' });
const OCTETS_AAB = aabDeProva(SEGELL);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const SHA12 = sha256(OCTETS_AAB).slice(0, 12);
/* T4 · El manifest fusionat del build 32 (tests/fixtures/android), sense LocalNotificationRestoreReceiver (el
   que el build 33 lleva amb tools:node="remove") i amb el versionCode d'este build. */
const MANIFEST_BUILD32 = fs.readFileSync(new URL('./fixtures/android/manifest-fusionat-build32.xml', import.meta.url), 'utf8');
const RECEPTOR_D_ARRANCADA = /\s*<receiver\s+android:name="com\.capacitorjs\.plugins\.localnotifications\.LocalNotificationRestoreReceiver"[\s\S]*?<\/receiver>/;
const MANIFEST_NET = MANIFEST_BUILD32.replace(RECEPTOR_D_ARRANCADA, '').replace('android:versionCode="32"', `android:versionCode="${VERSIO_CLIENT_NATIU}"`);
/* R32.3 · Una clau de compte de servei de proves: RSA generada al vol, mai cap clau de veres. */
const { privateKey: CLAU_PRIVADA } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM_PROVES = CLAU_PRIVADA.export({ type: 'pkcs8', format: 'pem' });
const COMPTE_PROVES = 'robot-proves@sdp-proves.iam.gserviceaccount.com';
const JSON_CLAU = JSON.stringify({ type: 'service_account', client_email: COMPTE_PROVES, private_key_id: 'a1b2c3d4e5f6', private_key: PEM_PROVES });

/* El client fingit: apunta les opcions i fa el que diga la prova. */
async function clientFingit(opcions) {
  m.play.push(opcions);
  m.durantPujada?.();
  if (m.errorPlay) throw m.errorPlay;
  return { comprovat: true, pujat: true, versionCode: Number(opcions.build), sha256Google: opcions.sha256, pista: opcions.pista, estat: opcions.estat, senseRevisio: m.senseRevisio,
    ...(m.verificatDespres ? { verificatDespres: true, statusPlay: opcions.estat } : {}) };
}
const main = (argv, dependencies = { play: { pujaAPlay: clientFingit } }) => mainReal(argv, dependencies);

let eixida;
let errors;
beforeEach(() => {
  m.root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-b9-android-')));
  m.fora = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-b9-android-builds-')));
  m.valors = { SDP_APP_ID: 'org.socdepoble.app', SDP_PLAY_JSON_KEY_PATH: path.join(m.fora, 'play.json'), SDP_ANDROID_UPLOAD_CERT_SHA256: 'AB'.repeat(32), SDP_BUILDS_DIR: m.fora };
  fs.writeFileSync(m.valors.SDP_PLAY_JSON_KEY_PATH, JSON_CLAU, { mode: 0o600 });
  m.segell = SEGELL;
  fs.mkdirSync(path.join(m.root, 'dist-natiu'));
  fs.writeFileSync(path.join(m.root, 'dist-natiu/segell.json'), m.segell);
  escriuBundleDeProva(path.join(m.root, 'dist-natiu'), m.segell);
  escriuBundleDeProva(path.join(m.root, 'android/app/src/main/assets/public'), m.segell);
  fs.mkdirSync(path.join(m.root, 'android/app'), { recursive: true });
  fs.writeFileSync(path.join(m.root, 'android/app/build.gradle'), `android {\n  defaultConfig {\n    versionCode ${BUILD}\n    versionName "1.0.0"\n  }\n}\n`);
  escriuAab(OCTETS_AAB);
  escriuManifestFusionat(MANIFEST_NET);
  Object.assign(m, { crides: [], preflights: [], play: [], errorPlay: null, durantPujada: null, senseRevisio: false, verificatDespres: false, dex: null });
  eixida = [];
  errors = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((s) => { eixida.push(String(s)); return true; });
  vi.spyOn(process.stderr, 'write').mockImplementation((s) => { errors.push(String(s)); return true; });
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of [m.root, m.fora]) fs.rmSync(dir, { recursive: true, force: true });
});

function escriuManifestFusionat(text) {
  const cami = path.join(m.root, ...RUTA_MANIFEST_DEL_BUNDLE);
  fs.mkdirSync(path.dirname(cami), { recursive: true });
  fs.writeFileSync(cami, text);
}
function escriuAab(octets) {
  const cami = path.join(m.root, ...AAB);
  fs.mkdirSync(path.dirname(cami), { recursive: true });
  fs.writeFileSync(cami, octets);
  escriuPreparacioDeProva({arrel:m.root,builds:m.fora,plataforma:'android',artefacte:cami,commit:'b'.repeat(40),build:BUILD});
}
const crides = (nom) => m.crides.filter(([ordre]) => ordre === nom);
const registre = () => {
  const cami = path.join(m.fora, REGISTRE_DE_PUJADES);
  return fs.existsSync(cami) ? fs.readFileSync(cami, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
};
const produccio = (...mes) => main(['--versio', '1.0.0', '--build', BUILD, '--canal', 'produccio', ...mes]);
const text = () => eixida.join('');

describe('guardes abans de tocar res', () => {
  test('un canal desconegut: eixida 2, sense preflight ni cap eina', async () => {
    expect(await main(['--versio', '1.0.0', '--build', BUILD, '--canal', 'beta'])).toBe(EIXIDA.US);
    expect(errors.join('')).toMatch(/--canal ha de ser intern o produccio/);
    expect(m.preflights).toEqual([]);
    expect(m.crides).toEqual([]);
  });

  test('producció amb --compila i --confirma a la vegada: eixida 2 (el «sí» va en una altra execució)', async () => {
    expect(await produccio('--compila', `--confirma=produccio:1.0.0+${BUILD}@${SHA12}`)).toBe(EIXIDA.US);
    expect(errors.join('')).toMatch(/el «sí» va en una altra execució/);
    expect(m.preflights).toEqual([]);
    expect(m.crides).toEqual([]);
  });

  test('un «sí» intern no val per a producció, ni un de producció per a intern: eixida 10 sense cap eina', async () => {
    expect(await produccio(`--confirma=1.0.0+${BUILD}`)).toBe(EIXIDA.CONFIRMACIO);
    expect(errors.join('')).toMatch(/un «sí» intern no val per a producció/);
    expect(await main(['--versio', '1.0.0', '--build', BUILD, `--confirma=produccio:1.0.0+${BUILD}@${SHA12}`])).toBe(EIXIDA.CONFIRMACIO);
    expect(errors.join('')).toMatch(/va amb --canal produccio/);
    expect(m.preflights).toEqual([]);
    expect(m.crides).toEqual([]);
  });

  test('un sha12 que no és el de l’AAB: eixida 10, i Google Play no es crida mai', async () => {
    expect(await produccio(`--confirma=produccio:1.0.0+${BUILD}@ffffffffffff`)).toBe(EIXIDA.CONFIRMACIO);
    expect(errors.join('')).toMatch(new RegExp(`comença per ${SHA12}, no per ffffffffffff`));
    expect(m.play).toEqual([]);
    expect(registre()).toEqual([]);
  });

  test('el build ja és a la prova interna: eixida 7 amb «promou-lo», abans de keytool i de Google Play', async () => {
    fs.writeFileSync(path.join(m.fora, REGISTRE_DE_PUJADES), `${JSON.stringify({ plataforma: 'android', canal: 'intern', versio: '1.0.0', build: BUILD, data: '2026-11-02T00:00:00Z' })}\n`, { mode: 0o600 });
    expect(await produccio(`--confirma=produccio:1.0.0+${BUILD}@${SHA12}`)).toBe(EIXIDA.ARBRE);
    expect(errors.join('')).toMatch(/promou-lo des de Play Console/);
    expect(m.crides).toEqual([]);
  });

  test('un registre il·legible tanca la producció (7) abans de cap eina', async () => {
    fs.writeFileSync(path.join(m.fora, REGISTRE_DE_PUJADES), '{trencat\n', { mode: 0o600 });
    expect(await produccio(`--confirma=produccio:1.0.0+${BUILD}@${SHA12}`)).toBe(EIXIDA.ARBRE);
    expect(errors.join('')).toMatch(/la línia 1 no s'entén/);
    expect(m.crides).toEqual([]);
  });

  test('el preflight rep el canal i --push', async () => {
    await produccio('--push');
    expect(m.preflights[0]).toMatchObject({ canal: 'produccio', push: true, plataformes: ['android'] });
  });

  test('R32.3 · --desplega a producció: eixida 2 abans de tot (a producció sempre és un esborrany)', async () => {
    expect(await produccio('--desplega', `--confirma=produccio:1.0.0+${BUILD}@${SHA12}`)).toBe(EIXIDA.US);
    expect(errors.join('')).toMatch(/--desplega només val per a la prova interna/);
    expect(m.preflights).toEqual([]);
    expect(m.crides).toEqual([]);
    expect(m.play).toEqual([]);
  });
});

describe('pista production, sempre en esborrany', () => {
  test('el pla: production i draft a producció (també amb desplega), internal i draft per defecte; completed només a la prova interna amb desplega', () => {
    expect(planAndroid({ arrel: m.root, valors: m.valors, canal: 'produccio' })).toMatchObject({ pista: 'production', estat: 'draft' });
    expect(planAndroid({ arrel: m.root, valors: m.valors, canal: 'produccio', desplega: true })).toMatchObject({ pista: 'production', estat: 'draft' });
    expect(planAndroid({ arrel: m.root, valors: m.valors })).toMatchObject({ pista: 'internal', estat: 'draft' });
    expect(planAndroid({ arrel: m.root, valors: m.valors, desplega: true })).toMatchObject({ pista: 'internal', estat: 'completed' });
  });

  test('en sec a producció: el pla diu pista production, estat draft (API REST, sense fastlane), i res no diu completed', async () => {
    fs.rmSync(path.join(m.root, ...AAB));
    expect(await produccio()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/edits\.tracks\.update \(pista production, estat draft\)/);
    expect(text()).toMatch(/API REST de Google Play v3 \(Node, sense fastlane\)/);
    expect(text()).not.toMatch(/completed|fastlane supply/);
  });
});

describe('en sec a producció (ARB-B9-04)', () => {
  test('amb l’AAB signat pel Mestre: verifica en local i dona el «sí» exacte amb el sha12 de veres, sense Google Play; keytool sense eco', async () => {
    expect(await produccio()).toBe(EIXIDA.BE);
    expect(text()).toContain(`--confirma=produccio:1.0.0+${BUILD}@${SHA12}`);
    expect(text()).toContain(`sha256 de l'AAB: ${sha256(OCTETS_AAB)}`);
    expect(text()).toMatch(/pujat a Google Play \(esborrany, pista production\): no/);
    expect(m.play).toEqual([]);
    expect(crides('keytool')).toHaveLength(1);
    expect(crides('keytool')[0][2]).toMatchObject({ mostra: false, eco: false });
    expect(registre(), 'en sec no s’apunta res').toEqual([]);
  });

  test('sense AAB: torna 0, sense keytool, i diu que cal signar-lo i tornar a executar l’ordre en sec', async () => {
    fs.rmSync(path.join(m.root, ...AAB));
    expect(await produccio()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/torna a executar esta ordre en sec/);
    expect(text()).toMatch(/Generate Signed Bundle/);
    expect(m.crides).toEqual([]);
  });

  test('un AAB d’un altre build (segell que no casa): eixida 7, sense keytool ni rebut', async () => {
    m.segell = JSON.stringify({ commit: 'c'.repeat(40), arbreNet: true, data: '2026-10-01T12:00:00Z' });
    expect(await produccio()).toBe(EIXIDA.ARBRE);
    expect(crides('keytool')).toEqual([]);
    expect(text()).not.toContain('REBUT');
  });
});

describe('el canal intern no canvia', () => {
  test('sense --canal: pista internal, i en sec torna abans de keytool amb el «sí» de sempre', async () => {
    expect(await main(['--versio', '1.0.0', '--build', BUILD])).toBe(EIXIDA.BE);
    expect(m.preflights[0]).toMatchObject({ canal: 'intern', push: false });
    expect(text()).toContain(`--confirma=1.0.0+${BUILD}\n`);
    expect(text()).not.toMatch(/produccio|production/);
    expect(text()).toMatch(/edits\.tracks\.update \(pista internal, estat draft\)/);
    expect(m.crides).toEqual([]);
    expect(m.play).toEqual([]);
  });

  test('pujada interna: esborrany a internal, apuntada al registre com a intern, i keytool amb l’eco de sempre', async () => {
    expect(await main(['--versio', '1.0.0', '--build', BUILD, `--confirma=1.0.0+${BUILD}`])).toBe(EIXIDA.BE);
    expect(m.play).toHaveLength(1);
    expect(m.play[0]).toMatchObject({ pista: 'internal', estat: 'draft', paquet: 'org.socdepoble.app', build: BUILD, sha256: sha256(OCTETS_AAB), aab: path.join(m.root, ...AAB), nomVersio: `1.0.0 (${BUILD})` });
    expect(m.play[0].clau.email, 'la clau ix del fitxer de SDP_PLAY_JSON_KEY_PATH').toBe(COMPTE_PROVES);
    expect(crides('keytool')[0][2].eco).not.toBe(false);
    expect(registre()).toEqual([expect.objectContaining({ plataforma: 'android', canal: 'intern', versio: '1.0.0', build: BUILD, sha256: sha256(OCTETS_AAB) })]);
    expect(text()).toMatch(/pujat com a ESBORRANY a la prova interna/);
    expect(text()).toMatch(/pujat a Google Play \(esborrany, pista interna\): sí/);
  });

  test('R32.3 · --desplega a la prova interna: status completed, i el text i el rebut diuen DESPLEGAT', async () => {
    expect(await main(['--versio', '1.0.0', '--build', BUILD, '--desplega', `--confirma=1.0.0+${BUILD}`])).toBe(EIXIDA.BE);
    expect(m.play).toHaveLength(1);
    expect(m.play[0]).toMatchObject({ pista: 'internal', estat: 'completed' });
    expect(text()).toMatch(/--desplega: la pista internal queda DESPLEGADA/);
    expect(text()).toMatch(/pujat i DESPLEGAT a la prova interna/);
    expect(text()).toMatch(/pujat a Google Play \(desplegat, pista interna\): sí/);
    expect(registre()).toHaveLength(1);
  });

  test('R32.3 · Play demana changesNotSentForReview: es diu que enviar-ho a revisió és del Mestre', async () => {
    m.senseRevisio = true;
    expect(await main(['--versio', '1.0.0', '--build', BUILD, `--confirma=1.0.0+${BUILD}`])).toBe(EIXIDA.BE);
    expect(text()).toMatch(/changesNotSentForReview: els canvis queden sense enviar a revisió/);
  });
});

describe('la pujada a producció', () => {
  const si = () => `--confirma=produccio:1.0.0+${BUILD}@${SHA12}`;

  test('camí bo: puja a production en esborrany per l’API REST, apunta la pujada DESPRÉS i dona els passos del Mestre', async () => {
    expect(await produccio(si())).toBe(EIXIDA.BE);
    expect(m.play).toHaveLength(1);
    expect(m.play[0]).toMatchObject({ pista: 'production', estat: 'draft', build: BUILD, sha256: sha256(OCTETS_AAB) });
    expect(registre()).toEqual([{ plataforma: 'android', canal: 'produccio', versio: '1.0.0', build: BUILD, sha256: sha256(OCTETS_AAB), commit: 'b'.repeat(40), data: expect.any(String) }]);
    expect(fs.statSync(path.join(m.fora, REGISTRE_DE_PUJADES)).mode & 0o777).toBe(0o600);
    expect(text()).toMatch(/pujat com a ESBORRANY a la pista production/);
    expect(text()).toContain(PASSOS_DESPRES_PRODUCCIO[2]);
    expect(text()).toMatch(/pujat a Google Play \(esborrany, pista production\): sí/);
    /* ARB-N05-02 (A3) · Després de pujar, el rebut ja no ofereix cap «sí»: només valia per a esta pujada. */
    expect(text()).not.toMatch(/«sí» per a pujar ESTE AAB/);
  });

  test('si Play falla en confirmar (5xx), el registre no s’apunta (l’apunt va després de la pujada)', async () => {
    m.errorPlay = new ErrorPlay('edits.commit: HTTP 503 · UNAVAILABLE', { tipus: 'http', operacio: 'edits.commit', estat: 503 });
    expect(await produccio(si())).toBe(EIXIDA.EXTERNA);
    expect(registre()).toEqual([]);
    expect(text()).not.toMatch(/REBUT|pujat com a ESBORRANY/);
  });

  /* Elefant R32.3 · Un commit d'estat DESCONEGUT (ni fet ni no fet): eixida pròpia 11, cap registre ni
     rebut de pujat, i el consell de mirar Play Console abans de repetir-ho. */
  test('si l’estat del commit és desconegut: eixida 11, cap registre ni rebut, i el consell de Play Console', async () => {
    m.errorPlay = new ErrorPlay('edits.commit: HTTP 502 · l\'estat del commit és DESCONEGUT: Google Play no ha pogut dir si ha entrat',
      { tipus: 'desconegut', operacio: 'edits.commit', estat: 502, consell: `mira Play Console › pista production: si hi ha el versionCode ${BUILD}, la pujada ja està feta` });
    expect(await produccio(si())).toBe(EIXIDA_PLAY_DESCONEGUT);
    expect(EIXIDA_PLAY_DESCONEGUT).toBe(11);
    expect(registre()).toEqual([]);
    expect(text()).not.toMatch(/REBUT|pujat com a ESBORRANY/);
    expect(errors.join('')).toMatch(/DESCONEGUT[\s\S]*mira Play Console › pista production/);
  });

  test('si Play confirma el commit després d’una resposta ambigua: el registre s’apunta i ho diu', async () => {
    m.verificatDespres = true;
    expect(await produccio(si())).toBe(EIXIDA.BE);
    expect(registre()).toEqual([expect.objectContaining({ plataforma: 'android', canal: 'produccio', build: BUILD })]);
    expect(text()).toMatch(new RegExp(`El commit no va tornar una resposta neta, però Google Play ja té el versionCode ${BUILD} a la pista production \\(status draft\\)`));
  });

  test('si edits.validate falla a producció: res publicat, cap registre, i el missatge diu la prova tancada de Play', async () => {
    m.errorPlay = new ErrorPlay('edits.validate: HTTP 403 · PERMISSION_DENIED: no access', { tipus: 'http', operacio: 'edits.validate', estat: 403 });
    expect(await produccio(si())).toBe(EIXIDA.EXTERNA);
    expect(m.play).toHaveLength(1);
    expect(registre()).toEqual([]);
    expect(errors.join('')).toMatch(/prova tancada de 12 provadors × 14 dies \(P0-23\)/);
  });

  /* ARB-N05-02 (A1) · El client compara el sha256 dels octets enviats i el de Google amb el del «sí»:
     si l'AAB canvia durant la pujada, l'edició no es confirma (ErrorPlay de verificació). */
  test('si l’AAB canvia durant la pujada: eixida 9, cap registre ni rebut de pujat', async () => {
    m.durantPujada = () => escriuAab('un altre AAB');
    m.errorPlay = new ErrorPlay('edits.bundles.upload: l\'AAB ha canviat durant la pujada (el que s\'ha enviat no és l\'AAB verificat): no es confirma res', { tipus: 'verificacio', operacio: 'edits.bundles.upload' });
    expect(await produccio(si())).toBe(EIXIDA.VERIFICACIO);
    expect(m.play).toHaveLength(1);
    expect(errors.join('')).toMatch(/l'AAB ha canviat durant la pujada/);
    expect(registre()).toEqual([]);
    expect(text()).not.toMatch(/REBUT|pujat com a ESBORRANY/);
  });

  test('Play no coneix el paquet (primer AAB): eixida 8, els passos a mà de producció (esborrany, prova tancada) i cap registre', async () => {
    m.errorPlay = new ErrorPlay('edits.insert: HTTP 404 · NOT_FOUND: Package not found', { tipus: 'http', operacio: 'edits.insert', estat: 404, consell: 'Play no troba el paquet' });
    expect(await produccio(si())).toBe(EIXIDA.EXTERNA);
    expect(errors.join('')).toMatch(/Test and release › Production › Create new release/);
    expect(errors.join('')).toMatch(/Desar com a ESBORRANY/);
    expect(errors.join('')).toMatch(/prova tancada de 12 provadors durant 14 dies \(P0-23\)/);
    expect(registre()).toEqual([]);
  });

  test('R32.3 · sense una clau de compte de servei vàlida: eixida 5 abans de Play, cap registre i cap tros del fitxer a l’eixida', async () => {
    fs.writeFileSync(m.valors.SDP_PLAY_JSON_KEY_PATH, '{"type":"service_account","client_email":"secret-del-fitxer@x.iam.gserviceaccount.com","private_key":"trencada');
    expect(await produccio(si())).toBe(EIXIDA.FALTA);
    expect(errors.join('')).toMatch(/SDP_PLAY_JSON_KEY_PATH: no és un JSON .*guia de 3 passos/s);
    expect(errors.join('') + text()).not.toMatch(/secret-del-fitxer|trencada/);
    expect(m.play).toEqual([]);
    expect(registre()).toEqual([]);
  });

  test('un pujades.jsonl amb permisos oberts: la pujada es fa, s’apunta, s’avisa i no es fa chmod', async () => {
    const cami = path.join(m.fora, REGISTRE_DE_PUJADES);
    fs.writeFileSync(cami, '', { mode: 0o644 });
    fs.chmodSync(cami, 0o644);
    expect(await produccio(si())).toBe(EIXIDA.BE);
    expect(errors.join('')).toMatch(/permisos oberts: chmod 600/);
    expect(fs.statSync(cami).mode & 0o777).toBe(0o644);
    expect(registre()).toHaveLength(1);
  });
});

/* R24 botigues · D2 (RC-7) · Abans de keytool i de cap pujada, l'AAB es mira per dins: cap classe
   de com.facebook (el SDK de Meta) als dex del mòdul base. Si n'hi ha, o si no es pot llegir cap dex,
   no es puja (7). Els dex són sintètics; el zip de veres el prova tests/botigues.test.mjs. */
describe('R24 · D2 · l’AAB sense el SDK de Facebook', () => {
  const DEX_NET = Buffer.from('dex\n035\0Landroidx/credentials/CredentialManager;Lee/forgr/capacitor/social/login/GoogleProvider;');
  const DEX_META = Buffer.from('dex\n035\0Lcom/facebook/FacebookSdk;Lcom/facebook/login/LoginManager;');

  test('dexAmbFacebook (pura): només els dex que porten Lcom/facebook/; el nom del connector no compta', () => {
    expect(dexAmbFacebook([{ nom: 'base/dex/classes.dex', octets: DEX_NET }, { nom: 'base/dex/classes2.dex', octets: DEX_META }])).toEqual(['base/dex/classes2.dex']);
    expect(dexAmbFacebook([{ nom: 'base/dex/classes.dex', octets: Buffer.from('ee/forgr/capacitor/social/login/FacebookProvider') }])).toEqual([]);
    expect(dexAmbFacebook([])).toEqual([]);
  });

  test('dexDeLAab llig classes.dex, classes2.dex… fins al primer que falta, amb el lector que rep', () => {
    const llig = vi.fn((_cami, nom) => ({ 'base/dex/classes.dex': DEX_NET, 'base/dex/classes2.dex': DEX_META }[nom] ?? null));
    expect(dexDeLAab('/fals.aab', { llig }).map((d) => d.nom)).toEqual(['base/dex/classes.dex', 'base/dex/classes2.dex']);
    expect(llig.mock.calls.map(([, nom]) => nom)).toEqual(['base/dex/classes.dex', 'base/dex/classes2.dex', 'base/dex/classes3.dex']);
    expect(dexDeLAab('/fals.aab', { llig: () => null })).toEqual([]);
  });

  test('un AAB amb classes de com.facebook: eixida 7 abans de keytool, sense rebut ni «sí»', async () => {
    m.dex = (nom) => ({ 'base/dex/classes.dex': DEX_NET, 'base/dex/classes2.dex': DEX_META }[nom] ?? null);
    expect(await produccio()).toBe(EIXIDA.ARBRE);
    expect(errors.join('') + text()).toMatch(/l'AAB porta classes de com\.facebook \(base\/dex\/classes2\.dex\)/);
    expect(errors.join('') + text()).toMatch(/socialLogin\.facebook\.include=false/);
    expect(crides('keytool')).toEqual([]);
    expect(text()).not.toContain('REBUT');
  });

  test('un AAB sense cap dex llegible: eixida 7 (no es pot certificar), sense keytool', async () => {
    m.dex = () => null;
    expect(await produccio()).toBe(EIXIDA.ARBRE);
    expect(errors.join('') + text()).toMatch(/no s'ha pogut llegir cap base\/dex\/classes\*\.dex de l'AAB/);
    expect(crides('keytool')).toEqual([]);
  });

  test('un AAB net: ho diu i continua com sempre (keytool i el «sí»)', async () => {
    m.dex = (nom) => (nom === 'base/dex/classes.dex' ? DEX_NET : null);
    expect(await produccio()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/✓ l'AAB no porta cap classe de com\.facebook \(1 dex\)/);
    expect(crides('keytool')).toHaveLength(1);
    expect(text()).toContain(`--confirma=produccio:1.0.0+${BUILD}@${SHA12}`);
  });
});

/* R32.3 · El camí sencer amb el client de veres contra un Google Play local (http://127.0.0.1): cap
   crida a Google. L'adreça de proves només hi arriba per l'opció explícita de main. */
/* Per parts: la porta de literals secrets (literals-secrets-node0) no hi ha de vore cap credencial. */
const TOKEN_PROVES = 'ya29.' + 'TEST_ONLY_TOKEN_LOCAL';

describe('T4 · el manifest fusionat de l’AAB (AND-01), abans de keytool', () => {
  const senseManifest = () => fs.rmSync(path.join(m.root, ...RUTA_MANIFEST_DEL_BUNDLE));
  const intern = () => main(['--versio', '1.0.0', '--build', BUILD, `--confirma=1.0.0+${BUILD}`]);

  test('el manifest net: ✓ al pla i la pujada continua', async () => {
    expect(await intern()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/✓ manifest fusionat de l'AAB \(versionCode \d+\): 8 permisos de la llista blanca, 4 components exportats/);
    expect(m.play).toHaveLength(1);
  });

  test('en sec a producció sense manifest fusionat (AAB signat fora): eixida 7, sense keytool ni «sí»', async () => {
    senseManifest();
    expect(await produccio()).toBe(EIXIDA.ARBRE);
    expect(errors.join('')).toMatch(/AAB signat fora \(Android Studio\), manifest fusionat no verificable; a producció cal/);
    expect(crides('keytool')).toEqual([]);
    expect(text()).not.toContain('REBUT');
  });

  test('intern sense manifest fusionat: només un avís, i la pujada continua', async () => {
    senseManifest();
    expect(await intern()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/! no hi ha android\/app\/build\/intermediates\/bundle_manifest\/.*manifest fusionat no verificable \(a producció pararia\)/);
    expect(m.play).toHaveLength(1);
  });

  test('--compila sense manifest fusionat després de bundleRelease: eixida 7, sense keytool', async () => {
    senseManifest();
    expect(await main(['--versio', '1.0.0', '--build', BUILD, '--compila'])).toBe(EIXIDA.ARBRE);
    expect(crides(path.join(m.root, 'android', 'gradlew'))).toHaveLength(1);
    expect(errors.join('')).toMatch(/després de bundleRelease: no es pot verificar el manifest fusionat/);
    expect(crides('keytool')).toEqual([]);
  });

  test.each([
    ['un permís de biometria (USE_BIOMETRIC)', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.USE_BIOMETRIC" />'), /USE_BIOMETRIC, prohibit/],
    ['el manifest del build 32 tal com és (BOOT_COMPLETED)', () => MANIFEST_BUILD32.replace('android:versionCode="32"', `android:versionCode="${VERSIO_CLIENT_NATIU}"`), /LocalNotificationRestoreReceiver escolta android\.intent\.action\.LOCKED_BOOT_COMPLETED/],
    ['un versionCode que no és el --build', (t) => t.replace(`android:versionCode="${VERSIO_CLIENT_NATIU}"`, 'android:versionCode="1"'), /versionCode 1, no /],
    ['l’auto-init de FCM encés', (t) => t.replace(/(firebase_messaging_auto_init_enabled"\s+android:value=)"false"/, '$1"true"'), /firebase_messaging_auto_init_enabled no és "false"/]
  ])('%s: eixida 7 abans de keytool i de Google Play', async (_nom, muta, patro) => {
    escriuManifestFusionat(muta(MANIFEST_NET));
    expect(await intern()).toBe(EIXIDA.ARBRE);
    expect(text()).toMatch(patro);
    expect(crides('keytool')).toEqual([]);
    expect(m.play).toEqual([]);
    expect(registre()).toEqual([]);
  });

  test('l’àlies .EnllacWeb actiu només passa amb empremtes de Play a associacio-apps.json', async () => {
    const alies = '<activity-alias android:name="org.socdepoble.app.EnllacWeb" android:enabled="true" android:exported="true" android:targetActivity="org.socdepoble.app.MainActivity">'
      + '<intent-filter android:autoVerify="true"><action android:name="android.intent.action.VIEW" /><category android:name="android.intent.category.DEFAULT" />'
      + '<category android:name="android.intent.category.BROWSABLE" /><data android:scheme="https" /><data android:host="socdepoble.org" /><data android:path="/mur" /></intent-filter></activity-alias>\n';
    escriuManifestFusionat(MANIFEST_NET.replace('        <provider\n            android:name="androidx.core.content.FileProvider"', `${alies}        <provider\n            android:name="androidx.core.content.FileProvider"`));
    expect(await intern()).toBe(EIXIDA.ARBRE);
    expect(text()).toMatch(/l'àlies \.EnllacWeb és actiu sense empremtes de Play/);
    const empremta = Array.from({ length: 32 }, (_, i) => i.toString(16).toUpperCase().padStart(2, '0')).join(':');
    fs.mkdirSync(path.join(m.root, 'scripts', 'botigues'), { recursive: true });
    fs.writeFileSync(path.join(m.root, 'scripts', 'botigues', 'associacio-apps.json'), JSON.stringify({ esquema: 'sdp.associacio-apps.v1',
      android: { package_name: 'org.socdepoble.app', origens: ['https://socdepoble.org'], sha256_cert_fingerprints: [empremta] } }));
    eixida.length = 0;
    expect(await intern()).toBe(EIXIDA.BE);
    expect(text()).toMatch(/5 components exportats admesos amb el seu permís.*App Links encesos/);
  });
});

describe('R32.3 · main amb el client REST de veres i un Google Play local', () => {
  test('puja l’AAB en streaming, la pista i el commit arriben al servidor, el registre s’apunta i cap secret ix', async () => {
    const vist = { rutes: [], cos: null, pista: null };
    const servidor = http.createServer((req, res) => {
      const trossos = [];
      req.on('data', (tros) => trossos.push(tros));
      req.on('end', () => {
        const cos = Buffer.concat(trossos);
        const ruta = `${req.method} ${req.url}`;
        vist.rutes.push(ruta);
        const json = (dades) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(dades)); };
        if (req.url === '/token') return json({ access_token: TOKEN_PROVES, token_type: 'Bearer', expires_in: 3599 });
        if (req.headers.authorization !== `Bearer ${TOKEN_PROVES}`) { res.writeHead(401); return res.end('{}'); }
        if (ruta.endsWith('/bundles?uploadType=media')) {
          vist.cos = cos;
          return json({ versionCode: Number(BUILD), sha256: createHash('sha256').update(cos).digest('hex') });
        }
        if (req.method === 'PUT') { vist.pista = JSON.parse(cos.toString('utf8')); return json(vist.pista); }
        return json({ id: 'e1' });
      });
    });
    await new Promise((resol) => { servidor.listen(0, '127.0.0.1', resol); });
    const base = `http://127.0.0.1:${servidor.address().port}`;
    try {
      const codi = await mainReal(['--versio', '1.0.0', '--build', BUILD, `--confirma=1.0.0+${BUILD}`],
        { play: { endpoints: { token: `${base}/token`, api: `${base}/api`, pujada: `${base}/pujada` }, espera: async () => {} } });
      expect(codi, errors.join('')).toBe(EIXIDA.BE);
      const edicio = '/api/applications/org.socdepoble.app/edits';
      expect(vist.rutes).toEqual(['POST /token', `POST ${edicio}`, 'POST /pujada/applications/org.socdepoble.app/edits/e1/bundles?uploadType=media',
        `PUT ${edicio}/e1/tracks/internal`, `POST ${edicio}/e1:validate`, `POST ${edicio}/e1:commit`]);
      expect(vist.cos).toEqual(OCTETS_AAB);
      expect(vist.pista).toEqual({ track: 'internal', releases: [{ name: `1.0.0 (${BUILD})`, versionCodes: [BUILD], status: 'draft' }] });
      expect(registre()).toEqual([expect.objectContaining({ canal: 'intern', build: BUILD, sha256: sha256(OCTETS_AAB) })]);
      expect(text()).toMatch(/✓ edits\.commit: confirmat a Google Play/);
      expect(text() + errors.join('')).not.toMatch(/TEST_ONLY_TOKEN_LOCAL|robot-proves|a1b2c3d4e5f6|PRIVATE KEY/);
    } finally {
      await new Promise((resol) => { servidor.close(resol); });
    }
  });
});
