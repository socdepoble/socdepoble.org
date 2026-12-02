/**
 * scripts/botigues/ota-publica.mjs — Onada 261201_1533 (mòbils al 100 %, build 33 OTA) · El publicador de l'OTA
 * autoallotjada: «node scripts/botigues/publica-tot.mjs --ota prepara|verifica|instal·la».
 *
 * Tres fases i cap desplegament:
 *   · prepara --versio X.Y.Z --seq N --canal alpha|prod --min-build A --max-build B --caduca ISO [--sortida DIR]
 *       Amb l'arbre net i dist-natiu/ segellat al HEAD, empaqueta dist-natiu/ en un zip determinista
 *       (sdp.zip.web.v1, tooling/ota/build-native-zip-reference.mjs). sdp-ota-identity.json va a l'arrel del zip
 *       (schema, app_id, bundle_id, build_seq, not_after; JSON canònic) i es fixa ABANS de fer-lo, amb
 *       build_seq = SEQ_DEL_CODI de l'otaPolitica.js del codi empaquetat. La identitat no porta cap hash del zip:
 *       cap cercle. Al lot (per defecte ../_builds_de_poble/ota/<canal>/<versio>-<seq>/, sempre fora de
 *       qualsevol arbre git) deixa bundle.zip, l'esborrany del manifest v2 SENSE cap signatura, SHA256SUMS,
 *       SHA512SUMS, la clau pública RSA de capacitor.config.json i els rebuts.
 *   · Fora de línia, el Mestre: tooling/ota/cerimonia-claus.mjs signa-zip i signa-manifest. És l'única peça
 *       que toca una clau privada: este mòdul no en llig, no en demana i no en rep cap, mai.
 *   · verifica --lot DIR · torna a calcular SHA-256 i SHA-512, la disposició del zip, la signatura RSA nativa
 *       contra la clau de capacitor.config.json i els dos manifests (P-256 i Ed25519) contra la política.
 *   · instal·la --lot DIR --confirma=ota:<canal>:<versio>+<seq>@<sha12> · re-verifica, copia a
 *       dist/ota/v2/<generació>/<canal>/ (conserva N-1), apunta el registre i imprimix l'ordre web, que és del
 *       Mestre: no desplega res.
 *   · restaura · (Onada v1.2.30, C1-PUB-04) després de qualsevol «npm run build», torna a posar a dist/ota, des
 *       dels lots durables, N i N-1 de CADA canal del registre: custòdia SHA-256/SHA-512 contra el registre,
 *       la signatura RSA nativa del zip N contra la clau de capacitor.config.json i els dos manifests N contra la
 *       política del codi (confiança, empremta i caducitat). Idempotent: un canal que ja hi és ha de ser byte a
 *       byte l'esperat. No apunta res al registre, no exigix HEAD = commit del lot i no desplega res.
 *   · comprova · la porta de predeploy (firebase.json), només lectura: si el registre té OTA, dist/ota ha de
 *       portar exactament N i N-1 de cada canal; si no, el desplegament web les retiraria i el telèfon rebria 404.
 *   (Gauntlet v1.2.30) OTA-EGR-01: amb la política completa, un registre absent atura les dues (un de buit vol dir
 *       «encara cap OTA»). restaura i comprova lligen el registre del checkout principal també des d'una exportació
 *       amb alternates (la recepta de desplegament); prepara, verifica i instal·la, que escriuen als lots i al
 *       registre, mai: des d'una exportació o d'una còpia d'agent aturen (carpetaOtaDelCheckout). OTA-EGR-02: un
 *       canal amb N caducada o de clau revocada es retira amb un avís (ni es restaura ni es desplega), només si el
 *       manifest N verifica a la seua data de publicació; la custòdia continua aturant.
 *   PAS OPERATIU DEL DIA DE LA CERIMÒNIA (OTA-EGR-01) · El commit que fixa EMPREMTA_SPKI_RSA i CONFIANCA_MANIFEST a
 *       src/natiu/otaPolitica.js fa completa la política: des d'eixe commit, restaura i comprova (ORDRE_WEB i el
 *       predeploy de firebase.json) aturen amb EIXIDA.FALTA mentre no hi haja registre. El mateix dia, abans del
 *       primer desplegament web, el Mestre crea UNA sola vegada el registre buit al checkout principal (des de
 *       socdepoble.org: «mkdir -p ../_builds_de_poble/ota && : >> ../_builds_de_poble/ota/registre.jsonl»), i només
 *       si encara no s'ha instal·lat cap OTA. Mai en un clon, una exportació, una còpia d'agent ni una altra màquina:
 *       allà el registre absent és justament el que la porta ha de parar.
 *
 * SHA-512 · És la cadena de custòdia del PUBLICADOR (SHA256SUMS, SHA512SUMS i bundle_sha512 als rebuts,
 * recalculats a cada fase i a cada signatura de la cerimònia). El telèfon NO la verifica: el connector natiu
 * de Capawesome 8.10.0 només comprova la RSA-PKCS#1 v1.5/SHA-256 del zip (LiveUpdate.swift isSignatureValid i
 * verifyFile; amb publicKey ignora el checksum), i el manifest P-256/Ed25519 hi lliga eixa signatura i la clau.
 *
 * Cap xarxa: este mòdul no importa http, https, net ni tls i no fa servir fetch: ho prova
 * tests/botigues-ota-publica.r31.test.mjs. L'únic procés fill és git, a través d'entorn.mjs. Totes les
 * escriptures són amb el flag 'wx': mai se sobreescriu un lot, un fitxer de dist/ota ni un rebut.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';
import { EIXIDA, VERSIO, arbreNet, commitDeHead, gitIgnora, llegixSegell, problemesDelSegell } from './entorn.mjs';
import { clauPublicaRsa } from './ota-natiu.mjs';
import { buildNativeZipReference } from '../../tooling/ota/build-native-zip-reference.mjs';
import { verifyNativeZipLayout } from '../../tooling/ota/verify-native-zip-layout.mjs';
import { verifyNativeReleaseArtifact } from '../../tooling/ota/verify-native-release-artifact.mjs';
import { IDENTITY_FILE, NATIVE_PROFILE, NATIVE_SCHEMA, parseNativeManifest, verifyNativeManifest } from '../../tooling/ota/ota-capawesome.mjs';
import { canonicalJson } from '../../tooling/ota/ota-manifest.mjs';
import { findDistSecretsWeb } from '../../tooling/lib/dist-secrets.mjs';
import { avaluaBuildFresc } from '../../tooling/gates/porta-build-fresc.mjs';

/* Gauntlet c1 (C1-PUB-05) · El registre OTA (monotonia de seqüències i còpia N-1) és un de sol per al projecte, el
   del checkout principal (_builds_de_poble/ota al costat de socdepoble.org), també quan es publica des d'un worktree:
   es deriva de la carpeta comuna de git, mai de l'arrel del worktree. Sense git, la de l'arrel (com abans).
   Gauntlet v1.2.30 OTA-EGR-01 (esmena) · És la derivació de les subordres que ESCRIUEN als lots o al registre
   (prepara, verifica i instal·la): mai seguix les alternates, i atura si l'arrel no és un checkout propi (els seus
   objectes són d'un altre checkout: una exportació o una còpia d'agent feta amb la recepta de la casa), perquè
   escriuria o en un registre de veí o en el de producció des d'una còpia que no és la del Mestre. */
export function carpetaOtaDelCheckout(arrel) {
  const comuna = carpetaComunaDeGit(arrel);
  if (comuna && carpetaGitDeLesAlternates(comuna) !== comuna) {
    atura(EIXIDA.ARBRE, `${arrel} no és un checkout propi: els seus objectes de git són d'un altre checkout (.git/objects/info/alternates)`, [
      'prepara, verifica i instal·la escriuen als lots i al registre OTA: fes-les des del checkout principal o des d\'un worktree seu, mai des d\'una exportació ni d\'una còpia de treball',
      'restaura i comprova (només lectura del registre) sí que funcionen des d\'una exportació amb alternates'
    ]);
  }
  return carpetaOtaDeLaComuna(arrel, comuna);
}

/* Gauntlet v1.2.30 OTA-EGR-01 · La derivació de les subordres de LECTURA (restaura i comprova, que només escriuen a
   dist/): la recepta de desplegament exporta el commit amb un .git propi (git init, alternates cap a
   <checkout principal>/.git/objects i update-ref), i el registre que han de llegir és el del checkout principal. Una
   còpia d'agent feta amb la mateixa recepta també llig, doncs, el registre de producció (mai hi escriu). */
export function carpetaOtaDeLectura(arrel) {
  const comuna = carpetaComunaDeGit(arrel);
  return carpetaOtaDeLaComuna(arrel, comuna && carpetaGitDeLesAlternates(comuna));
}

/** La carpeta comuna de git de l'arrel (absoluta), o null sense git. */
function carpetaComunaDeGit(arrel) {
  try {
    return execFileSync('git', ['-C', arrel, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch { return null; /* sense git: l'arrel donada */ }
}
const carpetaOtaDeLaComuna = (arrel, comuna) => path.join(comuna && path.basename(comuna) === '.git' ? path.dirname(comuna) : arrel, '..', '_builds_de_poble', 'ota');

/* Gauntlet v1.2.30 OTA-EGR-01 · El checkout principal d'una carpeta comuna amb alternates és el de la primera alternate,
   si és la carpeta .git d'un checkout (amb HEAD). Un magatzem nu o una alternate entre cometes no canvien res. */
function carpetaGitDeLesAlternates(comuna) {
  let actual = comuna;
  const vistes = new Set();
  while (actual && vistes.size < 5 && !vistes.has(actual)) {
    vistes.add(actual);
    let primera;
    try {
      primera = llegixFitxer(path.join(actual, 'objects', 'info', 'alternates'), MAXIM_PETIT).toString('utf8').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
    } catch { break; }
    if (!primera || primera.startsWith('"')) break;
    const objectes = path.resolve(actual, 'objects', primera);
    const git = path.dirname(objectes);
    if (path.basename(objectes) !== 'objects' || path.basename(git) !== '.git' || !fs.existsSync(path.join(git, 'HEAD'))) break;
    actual = git;
  }
  return actual;
}

/* Gauntlet c1 (C1-PUB-08) · Les ordres que el Mestre copia porten el camí entre cometes simples quan cal: la carpeta
   per defecte és dins de «Som de Poble», amb espais. */
export const cometesShell = (text) => (/^[A-Za-z0-9_/.,:@%+=-]+$/.test(String(text)) ? String(text) : `'${String(text).replaceAll("'", "'\\''")}'`);

export const ESQUEMA_IDENTITAT_OTA = 'sdp.ota-bundle-identity.v1';
export const ESQUEMA_REBUT_PREPARA = 'sdp.ota-rebut-prepara.v1';
export const ESQUEMA_REBUT_VERIFICA = 'sdp.ota-rebut-verifica.v1';
export const ESQUEMA_REBUT_INSTALLA = 'sdp.ota-rebut-installa.v1';
export const ESQUEMA_REGISTRE_OTA = 'sdp.ota-registre.v1';
export const REGISTRE_OTA = 'registre.jsonl';
/** Els fitxers d'un lot. Els tres últims els escriu la cerimònia, fora de línia. */
export const FITXERS_LOT = Object.freeze({
  zip: 'bundle.zip',
  esborrany: 'manifest.esborrany.json',
  sha256: 'SHA256SUMS',
  sha512: 'SHA512SUMS',
  clauRsa: 'clau-publica-rsa.pem',
  rebutZip: 'rebut-zip.json',
  rebutPrepara: 'rebut-prepara.json',
  signaturaZip: 'bundle.zip.sig.b64',
  p256: 'manifest.p256.json',
  ed25519: 'manifest.ed25519.json'
});
/** Cada perfil del manifest v2 i el fitxer del lot que el porta (el mateix nom que ENDPOINTS_OTA). */
export const PERFILS_MANIFEST = Object.freeze([
  Object.freeze({ alg: 'ecdsa-p256-sha256', fitxer: FITXERS_LOT.p256 }),
  Object.freeze({ alg: 'ed25519', fitxer: FITXERS_LOT.ed25519 })
]);
/** Els camps que fixa prepara; la cerimònia hi afig alg, key_id, native_sig_rsa_sha256 i signature. */
export const CAMPS_ESBORRANY = Object.freeze(['app_id', 'build_seq', 'bundle_id', 'bundle_sha256', 'bundle_url', 'channel',
  'max_native_build', 'max_native_version', 'min_native_build', 'min_native_version', 'native_key_spki_sha256',
  'native_profile', 'not_after', 'released_at', 'resource_type', 'rollback_to', 'schema', 'size_bytes', 'version']);
/* Una OTA no corre mai en un binari que es declara d'una versió més nova que el codi que porta: el sòl és 0.0.0
   (les builds A..B ja fixen el rang) i el sostre, la versió del paquet. */
export const VERSIO_NATIVA_MINIMA = '0.0.0';
/** Gauntlet OTA-A14 · Un not_after massa a prop i una clau del manifest que caduca abans fan tornar al de sèrie. */
export const DIES_MINIMS_CADUCITAT = 90;
export const DIES_MARGE_CLAU = 30;
const DIA_MS = 86_400_000;
/** Gauntlet OTA-A07 · Els sostres del zip (decisió a) de l'especificació): el de l'arxiu és MIDA_MAXIMA_PAQUET_OTA. */
export const SOSTRES_ZIP = Object.freeze({ maxUncompressedBytes: 201_326_592, maxFileBytes: 16_777_216, maxEntries: 4096, maxCompressionRatio: 200 });
/* La recepta web de publica-tot.mjs (ORDRE_WEB) SENSE «npm run build»: un build nou buidaria dist/ i amb ell dist/ota.
   tests/botigues-ota-publica.r31.test.mjs exigix que ORDRE_WEB siga «npm run build && » seguit d'esta. */
const ARXIU_RETENCIO = '../_builds_de_poble/web_assets_retencio';
/* Onada v1.2.30 (C1-PUB-04) · L'ordre web comença per restaura: un dist/ acabat de construir torna a portar N i N-1 de
   cada canal (també el canal que la instal·lació no ha tocat), i la porta de predeploy (--ota comprova) ho exigix. */
export const ORDRE_RESTAURA_OTA = 'node scripts/botigues/publica-tot.mjs --ota restaura';
export const ORDRE_COMPROVA_OTA = 'node scripts/botigues/publica-tot.mjs --ota comprova';
export const ORDRE_WEB_OTA = `${ORDRE_RESTAURA_OTA} && npm run deploy:arxiva -- --arxiu ${ARXIU_RETENCIO} && npm run deploy:retencio -- --arxiu ${ARXIU_RETENCIO} && firebase deploy --only hosting`;

export const SUBORDRES_OTA = Object.freeze({
  prepara: Object.freeze({ obligatories: ['ota', 'versio', 'seq', 'canal', 'min-build', 'max-build', 'caduca'], opcionals: ['sortida'] }),
  verifica: Object.freeze({ obligatories: ['ota', 'lot'], opcionals: [] }),
  'instal·la': Object.freeze({ obligatories: ['ota', 'lot', 'confirma'], opcionals: [] }),
  restaura: Object.freeze({ obligatories: ['ota'], opcionals: [] }),
  comprova: Object.freeze({ obligatories: ['ota'], opcionals: [] })
});
/** Les subordres que només lligen el registre i els lots (restaura escriu, però només a dist/). */
const SUBORDRES_DE_LECTURA = new Set(['restaura', 'comprova']);
/** Les opcions que publica-tot.mjs només admet amb --ota. */
export const OPCIONS_NOMES_OTA = Object.freeze(['ota', 'seq', 'min-build', 'max-build', 'caduca', 'lot', 'sortida']);
export const US_OTA = 'Ús OTA: --ota prepara --versio X.Y.Z --seq N --canal alpha|prod --min-build A --max-build B --caduca AAAA-MM-DDTHH:MM:SS.sssZ [--sortida DIR] | --ota verifica --lot DIR | --ota instal·la --lot DIR --confirma=ota:<canal>:<versio>+<seq>@<sha12> | --ota restaura | --ota comprova (cap clau privada: les signatures són de tooling/ota/cerimonia-claus.mjs, fora de línia)';

const HEX64 = /^[a-f0-9]{64}$/;
const HEX128 = /^[a-f0-9]{128}$/;
const ENTER = /^[1-9]\d{0,8}$/;
/* La forma de version al manifest v2 (sense zeros al davant), més estricta que VERSIO d'entorn.mjs. */
const VERSIO_V2 = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
const ISO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const O_LECTURA = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);
const O_APUNT = fs.constants.O_RDWR | fs.constants.O_APPEND | fs.constants.O_CREAT | (fs.constants.O_NOFOLLOW ?? 0);
const MAXIM_JSON = 4 * 1024 * 1024;
const MAXIM_MANIFEST = 16384;
const MAXIM_PETIT = 16384;

export const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
export const sha512 = (bytes) => crypto.createHash('sha512').update(bytes).digest('hex');
export const isoCanonica = (valor) => typeof valor === 'string' && ISO_MS.test(valor) && Number.isFinite(Date.parse(valor))
  && new Date(valor).toISOString() === valor;
const json = (valor) => `${JSON.stringify(valor, null, 2)}\n`;
const marcaDeTemps = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

/** Un error del publicador: el codi d'eixida (EIXIDA), el títol i la llista de problemes. Mai porta cap secret. */
export class ErrorOta extends Error {
  constructor(codi, titol, problemes = []) {
    super(titol);
    this.codi = codi;
    this.problemes = problemes;
  }
}
export const atura = (codi, titol, problemes = []) => { throw new ErrorOta(codi, titol, problemes); };

/** La confirmació que exigix instal·la: lligada al canal, a la versió, a la seqüència i al sha256 del zip. */
export const confirmacioOta = ({ canal, versio, seq, bundle_sha256 }) => `ota:${canal}:${versio}+${seq}@${String(bundle_sha256).slice(0, 12)}`;

/* ─────────────────────────── Disc: lectures fitades i escriptures noves ─────────────────────────── */

/** Els octets d'un fitxer regular (sense seguir l'enllaç final) de com a molt `maxim` octets. Si no, atura. */
export function llegixFitxer(cami, maxim, nom = path.basename(cami)) {
  let fd;
  try {
    fd = fs.openSync(cami, O_LECTURA);
  } catch (error) {
    return atura(error?.code === 'ENOENT' ? EIXIDA.FALTA : EIXIDA.ARBRE, `${nom}: ${error?.code === 'ENOENT' ? 'no hi és' : 'no es pot obrir (és un enllaç o no es llig)'}`);
  }
  try {
    const fitxa = fs.fstatSync(fd);
    if (!fitxa.isFile()) atura(EIXIDA.ARBRE, `${nom}: no és un fitxer regular`);
    if (fitxa.size > maxim) atura(EIXIDA.ARBRE, `${nom}: fa ${fitxa.size} octets, més del sostre de ${maxim}`);
    const bytes = fs.readFileSync(fd);
    if (bytes.length !== fitxa.size) atura(EIXIDA.ARBRE, `${nom}: ha canviat mentre es llegia`);
    return bytes;
  } finally {
    fs.closeSync(fd);
  }
}

/** Un fitxer nou: 'wx' falla si ja hi és (també si és un enllaç), i mai se sobreescriu res. */
export function escriuNou(cami, dades, mode = 0o644) {
  try {
    fs.writeFileSync(cami, dades, { flag: 'wx', mode });
  } catch (error) {
    atura(EIXIDA.ARBRE, `${cami}: ${error?.code === 'EEXIST' ? 'ja existix i no se sobreescriu' : `no es pot escriure (${error?.code ?? 'error'})`}`);
  }
}

/** La carpeta (real) amb un .git que conté `cami`, o null. Puja des de l'ascendent més pròxim que existix, resolt
 *  amb realpath: un enllaç no amaga un repositori. Si l'ascendent no es pot resoldre, falla tancat (el torna). */
export function arbreGitQueConte(cami) {
  let actual = path.resolve(cami);
  for (;;) {
    try { fs.lstatSync(actual); break; } catch { /* encara no existix: l'ascendent */ }
    const pare = path.dirname(actual);
    if (pare === actual) return actual;
    actual = pare;
  }
  let real;
  try { real = fs.realpathSync(actual); } catch { return actual; }
  for (;;) {
    try { fs.lstatSync(path.join(real, '.git')); return real; } catch { /* cap .git en esta carpeta */ }
    const pare = path.dirname(real);
    if (pare === real) return null;
    real = pare;
  }
}

/** Atura si `cami` és dins d'un arbre git. */
export function exigixForaDeGit(cami, que) {
  const git = arbreGitQueConte(cami);
  if (git) atura(EIXIDA.US, `${que} és dins d'un arbre git (${git}): els lots, el registre i les claus viuen fora de qualsevol repositori`);
}

/** Crea `cami` (nou, mai una carpeta que ja hi és) fora de qualsevol arbre git, i torna el seu camí real. */
export function creaCarpetaNova(cami, que, mode = 0o755) {
  exigixForaDeGit(cami, que);
  fs.mkdirSync(path.dirname(cami), { recursive: true });
  try {
    fs.mkdirSync(cami, { mode });
  } catch (error) {
    atura(EIXIDA.ARBRE, `${que} (${cami}) ${error?.code === 'EEXIST' ? 'ja existix: no se sobreescriu' : `no es pot crear (${error?.code ?? 'error'})`}`);
  }
  const real = fs.realpathSync(cami);
  exigixForaDeGit(real, que);
  return real;
}

/** El camí real d'un lot que ja existix, fora de qualsevol arbre git. */
export function lotExistent(cami) {
  let real;
  try { real = fs.realpathSync(cami); } catch { return atura(EIXIDA.FALTA, `el lot ${cami} no hi és`); }
  if (!fs.statSync(real).isDirectory()) atura(EIXIDA.ARBRE, `el lot ${cami} no és una carpeta`);
  exigixForaDeGit(real, 'el lot');
  const reconeguts = new Set([...Object.values(FITXERS_LOT), 'rebut-installa.json', 'rebut-signa-zip.json',
    'rebut-signa-manifest-p256.json', 'rebut-signa-manifest-ed25519.json']);
  const noms = fs.readdirSync(real);
  if (noms.length > 256) atura(EIXIDA.ARBRE, `unrecognized: inventari del lot ${real} fora del pressupost`);
  for (const nom of noms) {
    const stat = fs.lstatSync(path.join(real, nom));
    const reconegut = reconeguts.has(nom) || /^rebut-verifica-\d{8}T\d{6}Z\.json$/.test(nom);
    if (!reconegut || !stat.isFile() || stat.nlink !== 1 || stat.isSymbolicLink()) {
      /* Gauntlet v1.2.30 OTA-EGR-05 · El rebuig (S8) es manté, però diu quin fitxer (escapat), de quin lot i per què; a
         les metadades del Finder o d'un volum FAT (.DS_Store, ._*), l'ordre exacta per a llevar-les. */
      const motiu = !reconegut ? 'nom no reconegut' : stat.isSymbolicLink() ? 'enllaç simbòlic' : !stat.isFile() ? 'no és un fitxer regular' : 'té més d\'un enllaç dur';
      const sistema = stat.isFile() && /^(?:\.DS_Store|\._[A-Za-z0-9._ -]{1,200})$/.test(nom);
      atura(EIXIDA.ARBRE, `unrecognized: el lot ${real} conté un artefacte no reconegut o no regular: ${nomVisible(nom)} (${motiu})`,
        sistema ? [`són metadades del sistema (Finder o un volum FAT), no del lot: lleva-les amb «rm -- ${cometesShell(path.join(real, nom))}» i torna-ho a provar`] : []);
    }
  }
  return real;
}

/** Un nom de fitxer per al terminal: JSON, i sense controls C1 ni de direcció (cap seqüència s'interpreta). */
const nomVisible = (nom) => JSON.stringify(String(nom)).replace(/[\u007f-\u009f\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/* ─────────────────────────── El registre de les OTA instal·lades ─────────────────────────── */

const entradaBona = (e) => e && typeof e === 'object' && !Array.isArray(e) && e.schema === ESQUEMA_REGISTRE_OTA
  && ['alpha', 'prod'].includes(e.canal) && VERSIO.test(String(e.versio)) && Number.isSafeInteger(e.seq) && e.seq >= 1
  && typeof e.bundle_id === 'string' && HEX64.test(String(e.bundle_sha256)) && HEX128.test(String(e.bundle_sha512))
  && Number.isSafeInteger(e.size_bytes) && e.size_bytes > 0 && typeof e.lot === 'string' && path.isAbsolute(e.lot);

/** Les entrades del registre (<carpetaOta>/registre.jsonl). Sense fitxer, cap. Una línia que no s'entén atura. */
export function llegixRegistreOta(carpetaOta) {
  const cami = path.join(carpetaOta, REGISTRE_OTA);
  try { fs.lstatSync(cami); } catch (error) {
    if (error?.code === 'ENOENT') return [];
    atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: no es pot llegir`);
  }
  const text = llegixFitxer(cami, MAXIM_JSON, REGISTRE_OTA).toString('utf8');
  const entrades = [];
  text.split('\n').forEach((linia, index) => {
    if (!linia.trim()) return;
    let entrada = null;
    try { entrada = JSON.parse(linia); } catch { /* es diu davall */ }
    if (!entradaBona(entrada)) atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: la línia ${index + 1} no s'entén; no es publica res fins que el registre siga net`);
    entrades.push(entrada);
  });
  return entrades;
}

/** L'última OTA instal·lada d'un canal (la de seqüència més alta), o null. */
export function darreraDelCanal(entrades, canal) {
  return entrades.filter((e) => e.canal === canal).reduce((millor, e) => (!millor || e.seq > millor.seq ? e : millor), null);
}

function apuntaRegistreOta(carpetaOta, entrada) {
  const text = JSON.stringify(entrada);
  if (!entradaBona(JSON.parse(text))) atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: l'entrada nova no tindria la forma del registre`);
  exigixForaDeGit(carpetaOta, 'la carpeta del registre OTA');
  fs.mkdirSync(carpetaOta, { recursive: true });
  let fd = null;
  try {
    fd = fs.openSync(path.join(carpetaOta, REGISTRE_OTA), O_APUNT, 0o600);
    const fitxa = fs.fstatSync(fd);
    if (!fitxa.isFile()) atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: no és un fitxer regular`);
    let davant = '';
    if (fitxa.size > 0) {
      const ultim = Buffer.alloc(1);
      if (fs.readSync(fd, ultim, 0, 1, fitxa.size - 1) === 1 && ultim[0] !== 0x0a) davant = '\n';
    }
    fs.writeSync(fd, `${davant}${text}\n`);
  } catch (error) {
    if (error instanceof ErrorOta) throw error;
    atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: no s'ha pogut apuntar (${error?.code ?? 'error'}); apunta-ho a mà abans de cap altra OTA`);
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

/* ─────────────────────────── La política del codi empaquetat ─────────────────────────── */

/**
 * Importa src/natiu/otaPolitica.js de l'ARREL QUE ES PUBLICA (no la del script) i en comprova la forma i la
 * coherència amb els kits segellats. Torna { politica, politica_sha256 }. L'URL porta el sha256 dels octets llegits:
 * el mòdul importat és el d'estos octets (es tornen a llegir després de l'import).
 */
export async function carregaPolitica(arrel) {
  const cami = path.join(arrel, 'src', 'natiu', 'otaPolitica.js');
  const bytes = llegixFitxer(cami, 256 * 1024, 'src/natiu/otaPolitica.js');
  const empremta = sha256(bytes);
  let politica;
  try {
    politica = await import(`${pathToFileURL(cami).href}?sha256=${empremta}`);
  } catch {
    atura(EIXIDA.ARBRE, 'src/natiu/otaPolitica.js no es pot importar');
  }
  if (sha256(llegixFitxer(cami, 256 * 1024, 'src/natiu/otaPolitica.js')) !== empremta) atura(EIXIDA.ARBRE, 'src/natiu/otaPolitica.js ha canviat mentre es llegia');
  const p = politica;
  const problemes = [];
  if (p.ESQUEMA_MANIFEST_OTA !== NATIVE_SCHEMA) problemes.push(`ESQUEMA_MANIFEST_OTA no és ${NATIVE_SCHEMA}`);
  if (p.PERFIL_NATIU_OTA !== NATIVE_PROFILE) problemes.push(`PERFIL_NATIU_OTA no és ${NATIVE_PROFILE}`);
  if (p.APP_ID_OTA !== 'org.socdepoble.app') problemes.push('APP_ID_OTA no és org.socdepoble.app');
  if (p.FITXER_IDENTITAT_OTA !== IDENTITY_FILE) problemes.push(`FITXER_IDENTITAT_OTA no és ${IDENTITY_FILE}`);
  if (!Array.isArray(p.CANALS_OTA) || typeof p.rutaPaquetOta !== 'function' || !p.ENDPOINTS_OTA || !Array.isArray(p.ORIGENS_PAQUET_OTA)) problemes.push('falten CANALS_OTA, rutaPaquetOta, ENDPOINTS_OTA o ORIGENS_PAQUET_OTA');
  if (p.BYTES_SIGNATURA_RSA_OTA !== 256) problemes.push('BYTES_SIGNATURA_RSA_OTA no és 256 (RSA-2048)');
  if (!Number.isSafeInteger(p.MIDA_MAXIMA_PAQUET_OTA) || p.MIDA_MAXIMA_PAQUET_OTA < 1 || p.MIDA_MAXIMA_PAQUET_OTA > 0x7fffffff) problemes.push('MIDA_MAXIMA_PAQUET_OTA no és un enter vàlid');
  if (!Number.isSafeInteger(p.ORDINAL_OTA) || !Number.isSafeInteger(p.SEQ_DEL_CODI) || typeof p.politicaOtaCompleta !== 'function') problemes.push('falten ORDINAL_OTA, SEQ_DEL_CODI o politicaOtaCompleta');
  if (problemes.length) atura(EIXIDA.ARBRE, 'src/natiu/otaPolitica.js no té la forma que comparteixen el client i el publicador', problemes);
  const versioNativa = (p.SEQ_DEL_CODI - p.ORDINAL_OTA) / 1000;
  if (!Number.isSafeInteger(versioNativa) || versioNativa < 1) atura(EIXIDA.ARBRE, 'SEQ_DEL_CODI no és VERSIO_CLIENT_NATIU × 1000 + ORDINAL_OTA');
  return { politica: p, politica_sha256: empremta, versioNativa };
}

/** La clau pública RSA de capacitor.config.json (plugins.LiveUpdate.publicKey), validada com la llegirà el natiu. */
export function clauRsaDelProjecte(arrel) {
  let config;
  try {
    config = JSON.parse(llegixFitxer(path.join(arrel, 'capacitor.config.json'), MAXIM_JSON, 'capacitor.config.json').toString('utf8'));
  } catch (error) {
    if (error instanceof ErrorOta) throw error;
    atura(EIXIDA.ARBRE, 'capacitor.config.json no és JSON');
  }
  const pem = config?.plugins?.LiveUpdate?.publicKey;
  if (typeof pem !== 'string') atura(EIXIDA.FALTA, 'capacitor.config.json no porta plugins.LiveUpdate.publicKey: la genera el Mestre amb tooling/ota/cerimonia-claus.mjs genera-rsa');
  const clau = clauPublicaRsa(pem);
  if (!clau.valida) atura(EIXIDA.VERIFICACIO, `plugins.LiveUpdate.publicKey no és una RSA de 2048 bits en SPKI que el natiu sàpiga llegir (${clau.motiu})`);
  const der = crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' });
  return { pem, empremta: sha256(der) };
}

/* ─────────────────────────── El contingut del zip ─────────────────────────── */

/** dist-natiu/ en fitxers { path, bytes }, en ordre; refusa enllaços, entrades no regulars i els sostres. */
export function recullDistNatiu(carpeta, sostres) {
  const fitxers = [];
  const visita = (relatiu) => {
    const absolut = relatiu ? path.join(carpeta, ...relatiu.split('/')) : carpeta;
    const noms = fs.readdirSync(absolut).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const nom of noms) {
      const rel = relatiu ? `${relatiu}/${nom}` : nom;
      const fitxa = fs.lstatSync(path.join(absolut, nom));
      if (fitxa.isSymbolicLink()) atura(EIXIDA.ARBRE, `dist-natiu/${rel} és un enllaç simbòlic: el zip només porta fitxers regulars`);
      if (fitxa.isDirectory()) { visita(rel); continue; }
      if (!fitxa.isFile()) atura(EIXIDA.ARBRE, `dist-natiu/${rel} no és un fitxer regular`);
      if (fitxers.length + 1 >= sostres.maxEntries) atura(EIXIDA.ARBRE, `dist-natiu/ passa de ${sostres.maxEntries - 1} fitxers`);
      fitxers.push({ path: rel, bytes: llegixFitxer(path.join(absolut, nom), sostres.maxFileBytes, `dist-natiu/${rel}`) });
    }
  };
  visita('');
  return fitxers;
}

/**
 * Gauntlet OTA-A18 · Els secrets d'un paquet: el patró general de literals-secrets-node0 (qualsevol «… PRIVATE KEY»,
 * credencials assignades, tokens de GitHub, sb_secret_ i JWT service_role) i findDistSecretsWeb (la política del
 * dist-natiu: la URL del projecte i el JWT anon hi van per contracte, decisió del Mestre del 30-10-2026; qualsevol
 * altre JWT, sb_secret_, sb_publishable_ o clau privada, no). Cap valor al diagnòstic: fitxer, línia i regla.
 */
export async function secretsDelPaquet(fitxers) {
  /* Integració (onada 261201): l'escàner general es carrega només en publicar. publica-tot.mjs importa este mòdul
     per les seues constants d'ús, i literals-secrets-node0.mjs resol l'arrel amb import.meta.url en avaluar-se: amb
     un import estàtic, qualsevol consumidor de publica-tot avaluat fora d'un file: (Vitest, zero-ia) cauria. */
  const { LIMITS_LITERAL_SECRETS, escanejaLiterals } = await import('../../tooling/gates/literals-secrets-node0.mjs');
  const troballes = [];
  const decodificador = new TextDecoder('utf-8', { fatal: true });
  for (const { path: nom, bytes } of fitxers) {
    let text;
    try { text = decodificador.decode(bytes); } catch { continue; /* binari: no és text */ }
    if (bytes.length > LIMITS_LITERAL_SECRETS.maxFile) { troballes.push(`${nom}: text de més de ${LIMITS_LITERAL_SECRETS.maxFile} octets, no es pot escanejar`); continue; }
    try {
      for (const f of escanejaLiterals(text, nom)) troballes.push(`${nom}:${f.line} · ${f.ruleId}`);
    } catch {
      troballes.push(`${nom}: l'escàner de literals no l'ha pogut acabar`);
    }
    for (const f of findDistSecretsWeb(text)) troballes.push(`${nom} · ${f.label} (${f.count})`);
  }
  return troballes;
}

const COMPRIMIBLE = /\.(?:[cm]?js|css|html?|json|webmanifest|map|svg|txt|xml|md|ico|ttf|otf|wasm)$/i;
/** El mètode de cada fitxer: deflate (8) només si el text s'hi encongix dins de la ràtio; la resta, guardat (0). */
export function ambMetode(fitxers, ratio) {
  return fitxers.map(({ path: nom, bytes }) => {
    if (!bytes.length || !COMPRIMIBLE.test(nom)) return { path: nom, bytes };
    const comprimit = deflateRawSync(bytes, { level: 9 });
    return comprimit.length < bytes.length && bytes.length <= ratio * Math.max(1, comprimit.length) ? { path: nom, bytes, method: 8 } : { path: nom, bytes };
  });
}

/** La identitat del paquet en execució (sdp.ota-bundle-identity.v1), en JSON canònic: claus ordenades, cap espai. */
export function identitatDelPaquet({ app_id, bundle_id, build_seq, not_after }) {
  const identitat = { app_id, build_seq, bundle_id, not_after, schema: ESQUEMA_IDENTITAT_OTA };
  return { identitat, text: canonicalJson(identitat) };
}

/** El zip i el seu rebut de disposició, a partir dels fitxers i de l'esborrany (que porta la identitat). */
export function empaquetaOta({ fitxers, esborrany, limits }) {
  const { identitat, text } = identitatDelPaquet(esborrany);
  let zip, disposicio;
  try {
    zip = buildNativeZipReference({ files: ambMetode(fitxers, limits.maxCompressionRatio), manifest: esborrany, limits });
    disposicio = verifyNativeZipLayout({ archiveBytes: zip, manifest: esborrany, limits });
  } catch (error) {
    return atura(EIXIDA.ARBRE, `el zip OTA no es pot fer amb el perfil sdp.zip.web.v1 (${error?.code ?? 'error'})`);
  }
  if (canonicalJson({ ...disposicio.identity }) !== text) atura(EIXIDA.VERIFICACIO, 'la identitat del zip no és la que s\'ha fixat abans de fer-lo');
  return { zip, disposicio, identitat, identitatText: text };
}

/* ─────────────────────────── La custòdia d'un lot ─────────────────────────── */

const llegixSums = (bytes, patro) => patro.exec(bytes.toString('utf8'))?.[1] ?? null;
export const liniaSums = (hex) => `${hex}  ${FITXERS_LOT.zip}\n`;

/** El JSON canònic d'un esborrany, amb exactament CAMPS_ESBORRANY. */
export function analitzaEsborrany(text) {
  let esborrany;
  try { esborrany = JSON.parse(text); } catch { return atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.esborrany} no és JSON`); }
  let canonic = null;
  try { canonic = canonicalJson(esborrany); } catch { /* es diu davall */ }
  if (canonic !== text || Object.keys(esborrany).sort().join('|') !== CAMPS_ESBORRANY.join('|')) atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.esborrany} no és l'esborrany canònic que deixa prepara`);
  return Object.freeze(esborrany);
}

/**
 * Cadena de custòdia d'un lot: torna a calcular el SHA-256 i el SHA-512 de bundle.zip i els compara amb SHA256SUMS,
 * SHA512SUMS, l'esborrany i rebut-prepara.json. La usen verifica, instal·la i la cerimònia abans i després de signar.
 */
export function custodiaDelLot(lot, { maximZip }) {
  const zip = llegixFitxer(path.join(lot, FITXERS_LOT.zip), maximZip, FITXERS_LOT.zip);
  const hex256 = sha256(zip);
  const hex512 = sha512(zip);
  const sums256 = llegixSums(llegixFitxer(path.join(lot, FITXERS_LOT.sha256), MAXIM_PETIT), /^([a-f0-9]{64}) {2}bundle\.zip\n$/);
  const sums512 = llegixSums(llegixFitxer(path.join(lot, FITXERS_LOT.sha512), MAXIM_PETIT), /^([a-f0-9]{128}) {2}bundle\.zip\n$/);
  const esborrany = analitzaEsborrany(llegixFitxer(path.join(lot, FITXERS_LOT.esborrany), MAXIM_MANIFEST).toString('utf8'));
  let rebut;
  try { rebut = JSON.parse(llegixFitxer(path.join(lot, FITXERS_LOT.rebutPrepara), MAXIM_JSON).toString('utf8')); } catch (error) {
    if (error instanceof ErrorOta) throw error;
    atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.rebutPrepara} no és JSON`);
  }
  const problemes = [];
  if (sums256 !== hex256) problemes.push(`SHA-256 de bundle.zip (${hex256.slice(0, 12)}…) ≠ ${FITXERS_LOT.sha256}`);
  if (sums512 !== hex512) problemes.push(`SHA-512 de bundle.zip (${hex512.slice(0, 12)}…) ≠ ${FITXERS_LOT.sha512}`);
  if (esborrany.bundle_sha256 !== hex256 || esborrany.size_bytes !== zip.length) problemes.push('l\'esborrany no descriu este bundle.zip (sha256 o mida)');
  if (rebut?.schema !== ESQUEMA_REBUT_PREPARA || rebut.bundle_sha256 !== hex256 || rebut.bundle_sha512 !== hex512 || rebut.size_bytes !== zip.length) problemes.push(`${FITXERS_LOT.rebutPrepara} no descriu este bundle.zip (sha256, sha512 o mida)`);
  if (problemes.length) atura(EIXIDA.VERIFICACIO, 'la cadena de custòdia del lot està trencada: bundle.zip no és el que va eixir de prepara', problemes);
  return { zip, sha256: hex256, sha512: hex512, esborrany, rebutPrepara: rebut };
}

/* ─────────────────────────── prepara ─────────────────────────── */

function nombre(opcions, nom) {
  const valor = String(opcions[nom] ?? '');
  if (!ENTER.test(valor)) atura(EIXIDA.US, `--${nom} ha de ser un enter positiu`);
  return Number(valor);
}

export async function prepara(opcions, { arrel, ara, carpetaOta, eixida }) {
  const versio = String(opcions.versio);
  if (!VERSIO_V2.test(versio)) atura(EIXIDA.US, '--versio ha de ser X.Y.Z (sense zeros al davant)');
  const seq = nombre(opcions, 'seq');
  const minim = nombre(opcions, 'min-build');
  const maxim = nombre(opcions, 'max-build');
  const canal = String(opcions.canal);
  const caduca = String(opcions.caduca);
  if (!isoCanonica(caduca)) atura(EIXIDA.US, '--caduca ha de ser una data ISO canònica en UTC amb mil·lisegons (AAAA-MM-DDTHH:MM:SS.sssZ)');
  const ara0 = ara();

  // 1 · L'arbre net i dist-natiu/ segellat al HEAD (BOT-A4): l'OTA ix d'un commit, com els binaris.
  if (!arbreNet(arrel)) atura(EIXIDA.ARBRE, 'l\'arbre té canvis sense cometre: l\'OTA ix d\'un commit');
  const head = commitDeHead(arrel);
  const delSegell = problemesDelSegell(llegixSegell(arrel), head);
  if (delSegell.length) atura(EIXIDA.ARBRE, 'dist-natiu/ no és del HEAD amb l\'arbre net', delSegell);

  // 2 · La versió de package.json i la política del codi empaquetat.
  let paquet = null;
  try { paquet = JSON.parse(llegixFitxer(path.join(arrel, 'package.json'), MAXIM_JSON, 'package.json').toString('utf8')); } catch (error) {
    if (error instanceof ErrorOta) throw error;
  }
  if (paquet?.version !== versio) atura(EIXIDA.ARBRE, `--versio ${versio} no és la de package.json (${paquet?.version ?? 'cap'})`);
  const { politica, politica_sha256, versioNativa } = await carregaPolitica(arrel);
  if (!politica.CANALS_OTA.includes(canal)) atura(EIXIDA.US, `--canal ha de ser ${politica.CANALS_OTA.join(' o ')} (canals de l'OTA)`);
  if (!politica.politicaOtaCompleta()) atura(EIXIDA.ARBRE, 'la política OTA del codi és inert (EMPREMTA_SPKI_RSA o CONFIANCA_MANIFEST a null): primer la cerimònia (tooling/ota/cerimonia-claus.mjs) i el commit de les claus públiques');
  if (seq !== politica.SEQ_DEL_CODI) atura(EIXIDA.ARBRE, `--seq ${seq} no és SEQ_DEL_CODI del codi empaquetat (${politica.SEQ_DEL_CODI} = ${versioNativa} × 1000 + ORDINAL_OTA ${politica.ORDINAL_OTA})`);
  if (politica.ORDINAL_OTA < 1 || politica.ORDINAL_OTA > 999) atura(EIXIDA.ARBRE, `ORDINAL_OTA ${politica.ORDINAL_OTA}: una OTA porta un ordinal entre 1 i 999 (el 0 és el paquet de sèrie del binari)`);

  // 3 · La monotonia del canal i el rang de binaris.
  exigixForaDeGit(carpetaOta, 'la carpeta del registre OTA');
  const registre = llegixRegistreOta(carpetaOta);
  const darrera = darreraDelCanal(registre, canal);
  if (darrera && seq <= darrera.seq) atura(EIXIDA.ARBRE, `--seq ${seq} no és més gran que l'última OTA de ${canal} (${darrera.seq}, ${darrera.versio})`);
  if (minim > maxim) atura(EIXIDA.US, `--min-build ${minim} és més gran que --max-build ${maxim}`);
  if (maxim > versioNativa) atura(EIXIDA.ARBRE, `--max-build ${maxim} passa de VERSIO_CLIENT_NATIU del codi empaquetat (${versioNativa}): una OTA no s'anuncia a binaris més nous que el seu codi`);
  if (seq <= maxim * 1000) atura(EIXIDA.ARBRE, `--seq ${seq} no passa del paquet de sèrie de la build ${maxim} (${maxim * 1000}): el binari la refusaria com a degradació`);
  if (Date.parse(caduca) < ara0 + DIES_MINIMS_CADUCITAT * DIA_MS) atura(EIXIDA.US, `--caduca ha de ser com a mínim d'ací a ${DIES_MINIMS_CADUCITAT} dies (Gauntlet OTA-A14: rellotges endarrerits i not_after vençut tornen al de sèrie)`);

  // 4 · La clau RSA del binari: la de capacitor.config.json, de 2048 bits, i la mateixa empremta que la política.
  const clau = clauRsaDelProjecte(arrel);
  if (clau.empremta !== politica.EMPREMTA_SPKI_RSA) atura(EIXIDA.VERIFICACIO, 'l\'empremta SPKI de plugins.LiveUpdate.publicKey no és EMPREMTA_SPKI_RSA de src/natiu/otaPolitica.js');

  // 5 · On anirà el lot: nou i fora de qualsevol arbre git (es crea després del zip: si el zip falla, res escrit).
  const lot = path.resolve(arrel, opcions.sortida !== undefined ? String(opcions.sortida) : path.join(carpetaOta, canal, `${versio}-${seq}`));
  exigixForaDeGit(lot, 'la sortida del lot');
  if (fs.existsSync(lot)) atura(EIXIDA.ARBRE, `el lot ${lot} ja existix: no se sobreescriu`);

  // 6 · dist-natiu/, els secrets i el zip.
  const limits = Object.freeze({ maxArchiveBytes: politica.MIDA_MAXIMA_PAQUET_OTA, ...SOSTRES_ZIP });
  const fitxers = recullDistNatiu(path.join(arrel, 'dist-natiu'), limits);
  const secrets = await secretsDelPaquet(fitxers);
  if (secrets.length) atura(EIXIDA.ARBRE, 'dist-natiu/ porta secrets o text que no es pot escanejar: no s\'empaqueta', secrets);
  const bundleId = `sdp-${versio}-${seq}`;
  const base = {
    app_id: politica.APP_ID_OTA,
    build_seq: seq,
    bundle_id: bundleId,
    bundle_url: politica.rutaPaquetOta(canal, seq),
    channel: canal,
    max_native_build: maxim,
    max_native_version: versio,
    min_native_build: minim,
    min_native_version: VERSIO_NATIVA_MINIMA,
    native_key_spki_sha256: clau.empremta,
    native_profile: NATIVE_PROFILE,
    not_after: caduca,
    released_at: new Date(ara0).toISOString(),
    resource_type: 'dist-natiu-web',
    rollback_to: 'builtin',
    schema: NATIVE_SCHEMA,
    version: versio
  };
  if (!politica.ORIGENS_PAQUET_OTA.includes(new URL(base.bundle_url).origin)) atura(EIXIDA.ARBRE, 'rutaPaquetOta no és d\'un origen de ORIGENS_PAQUET_OTA');
  /* La identitat ix de l'esborrany ABANS del zip, que encara no existix: cap hash seu hi pot entrar. */
  const { zip, disposicio, identitat, identitatText } = empaquetaOta({ fitxers, esborrany: base, limits });
  const esborrany = { ...base, bundle_sha256: sha256(zip), size_bytes: zip.length };
  const hex512 = sha512(zip);

  // 7 · Ara sí, el lot.
  const real = creaCarpetaNova(lot, 'la sortida del lot');
  const rebut = {
    schema: ESQUEMA_REBUT_PREPARA,
    commit: head,
    canal,
    versio,
    seq,
    bundle_id: bundleId,
    bundle_url: base.bundle_url,
    bundle_sha256: esborrany.bundle_sha256,
    bundle_sha512: hex512,
    size_bytes: zip.length,
    fitxers: disposicio.file_count,
    octets_descomprimits: disposicio.uncompressed_bytes,
    identitat,
    identitat_sha256: sha256(identitatText),
    min_native_build: minim,
    max_native_build: maxim,
    not_after: caduca,
    released_at: base.released_at,
    native_key_spki_sha256: clau.empremta,
    politica_sha256,
    sostres: limits,
    sha512_es_del_publicador: 'SHA-512 és custòdia del publicador; el telèfon verifica la RSA-PKCS#1 v1.5/SHA-256 nativa',
    data: new Date(ara0).toISOString()
  };
  escriuNou(path.join(real, FITXERS_LOT.zip), zip);
  escriuNou(path.join(real, FITXERS_LOT.esborrany), canonicalJson(esborrany));
  escriuNou(path.join(real, FITXERS_LOT.sha256), liniaSums(esborrany.bundle_sha256));
  escriuNou(path.join(real, FITXERS_LOT.sha512), liniaSums(hex512));
  escriuNou(path.join(real, FITXERS_LOT.clauRsa), clau.pem);
  escriuNou(path.join(real, FITXERS_LOT.rebutZip), json(disposicio));
  escriuNou(path.join(real, FITXERS_LOT.rebutPrepara), json(rebut));
  custodiaDelLot(real, { maximZip: politica.MIDA_MAXIMA_PAQUET_OTA });

  eixida.write([
    `✓ OTA preparada · ${canal} ${versio}+${seq} · ${FITXERS_LOT.zip} de ${zip.length} octets (${disposicio.file_count} fitxers, identitat build_seq ${seq})`,
    `  lot: ${real}`,
    `  sha256 ${esborrany.bundle_sha256}`,
    `  sha512 ${hex512}`,
    '  Ara, fora de línia i NOMÉS el Mestre (les claus privades no passen mai per este script):',
    `    node tooling/ota/cerimonia-claus.mjs signa-zip --lot ${cometesShell(real)} --clau <ota-rsa-${politica.GENERACIO_RSA_OTA}.privada.pem>`,
    `    node tooling/ota/cerimonia-claus.mjs signa-manifest --lot ${cometesShell(real)} --clau <ota-manifest-p256.privada.pem> --alg ecdsa-p256-sha256`,
    `    node tooling/ota/cerimonia-claus.mjs signa-manifest --lot ${cometesShell(real)} --clau <ota-manifest-ed25519.privada.pem> --alg ed25519`,
    `  I després: node scripts/botigues/publica-tot.mjs --ota verifica --lot ${cometesShell(real)}`,
    ''
  ].join('\n'));
  return EIXIDA.BE;
}

/* ─────────────────────────── verifica ─────────────────────────── */

/**
 * Tot el que ha de ser cert d'un lot signat abans de publicar-lo. Només llig. Torna el rebut (sense escriure'l).
 */
export async function verificaLot(lotDonat, { arrel, ara, carpetaOta }) {
  const lot = lotExistent(lotDonat);
  const { politica, politica_sha256, versioNativa } = await carregaPolitica(arrel);
  const custodia = custodiaDelLot(lot, { maximZip: politica.MIDA_MAXIMA_PAQUET_OTA });
  const { zip, esborrany, rebutPrepara } = custodia;
  const ara0 = ara();
  const canal = esborrany.channel;
  const seq = esborrany.build_seq;
  const problemes = [];
  const prova = (condicio, text) => { if (!condicio) problemes.push(text); };

  // La política i la clau de l'arbre han de ser les del codi empaquetat.
  prova(rebutPrepara.politica_sha256 === politica_sha256, 'src/natiu/otaPolitica.js no és la del codi empaquetat (politica_sha256 del rebut de prepara)');
  prova(politica.politicaOtaCompleta(), 'la política OTA és inert (EMPREMTA_SPKI_RSA o CONFIANCA_MANIFEST a null)');
  prova(seq === politica.SEQ_DEL_CODI, `build_seq ${seq} no és SEQ_DEL_CODI (${politica.SEQ_DEL_CODI})`);
  prova(politica.CANALS_OTA.includes(canal), `canal ${canal} desconegut`);
  prova(esborrany.bundle_url === politica.rutaPaquetOta(canal, seq), 'bundle_url no és rutaPaquetOta(canal, seq)');
  prova(esborrany.max_native_build <= versioNativa && esborrany.min_native_build <= esborrany.max_native_build && seq > esborrany.max_native_build * 1000, 'el rang de builds no és coherent amb VERSIO_CLIENT_NATIU i SEQ_DEL_CODI');
  prova(Date.parse(esborrany.not_after) >= ara0 + DIES_MINIMS_CADUCITAT * DIA_MS, `not_after ${esborrany.not_after} caduca d'ací a menys de ${DIES_MINIMS_CADUCITAT} dies`);
  const darrera = darreraDelCanal(llegixRegistreOta(carpetaOta), canal);
  const darrerSeq = darrera?.seq ?? 0;
  prova(seq > darrerSeq, `build_seq ${seq} no és més gran que l'última OTA instal·lada de ${canal} (${darrerSeq})`);
  if (problemes.length) atura(EIXIDA.VERIFICACIO, 'el lot no és publicable', problemes);

  // La clau RSA: la de capacitor.config.json (política local), la de la política i la del lot.
  const clau = clauRsaDelProjecte(arrel);
  if (clau.empremta !== politica.EMPREMTA_SPKI_RSA || esborrany.native_key_spki_sha256 !== clau.empremta) atura(EIXIDA.VERIFICACIO, 'la clau RSA no casa: capacitor.config.json, EMPREMTA_SPKI_RSA i native_key_spki_sha256 de l\'esborrany han de ser la mateixa');
  if (llegixFitxer(path.join(lot, FITXERS_LOT.clauRsa), MAXIM_PETIT).toString('utf8') !== clau.pem) atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.clauRsa} del lot no és la publicKey de capacitor.config.json`);

  // La disposició del zip (identitat inclosa).
  const limits = Object.freeze({ maxArchiveBytes: politica.MIDA_MAXIMA_PAQUET_OTA, ...SOSTRES_ZIP });
  let disposicio;
  try { disposicio = verifyNativeZipLayout({ archiveBytes: zip, manifest: { ...esborrany }, limits }); } catch (error) {
    atura(EIXIDA.VERIFICACIO, `bundle.zip no passa la disposició sdp.zip.web.v1 (${error?.code ?? 'error'})`);
  }
  if (disposicio.identity.build_seq !== politica.SEQ_DEL_CODI) atura(EIXIDA.VERIFICACIO, 'la identitat del zip no porta SEQ_DEL_CODI');

  // Els dos perfils del manifest, contra la política del codi (confiança, empremta, rang i caducitat).
  const perfils = [];
  const wires = {};
  let signaturaNativa = null;
  for (const { alg, fitxer } of PERFILS_MANIFEST) {
    const wire = llegixFitxer(path.join(lot, fitxer), MAXIM_MANIFEST, fitxer).toString('utf8');
    let m;
    try { m = parseNativeManifest(wire); } catch (error) { atura(EIXIDA.VERIFICACIO, `${fitxer} no és un manifest v2 canònic (${error?.code ?? 'error'})`); }
    if (m.alg !== alg) atura(EIXIDA.VERIFICACIO, `${fitxer} no és del perfil ${alg}`);
    const diferents = CAMPS_ESBORRANY.filter((camp) => m[camp] !== esborrany[camp]);
    if (diferents.length) atura(EIXIDA.VERIFICACIO, `${fitxer} no és l'esborrany signat: canvien ${diferents.join(', ')}`);
    if (signaturaNativa !== null && m.native_sig_rsa_sha256 !== signaturaNativa) atura(EIXIDA.VERIFICACIO, 'els dos perfils no porten la mateixa signatura RSA del zip');
    signaturaNativa = m.native_sig_rsa_sha256;
    try {
      verifyNativeReleaseArtifact({ manifest: { ...m }, archiveBytes: zip, nativePublicKeyPem: clau.pem, maxArchiveBytes: politica.MIDA_MAXIMA_PAQUET_OTA });
    } catch (error) {
      atura(EIXIDA.VERIFICACIO, `${fitxer}: la signatura RSA nativa no verifica este bundle.zip amb la clau de capacitor.config.json (${error?.code ?? 'error'})`);
    }
    for (const build of [m.min_native_build, m.max_native_build]) {
      for (const versioBinari of [m.min_native_version, m.max_native_version]) {
        try {
          await verifyNativeManifest(wire, {
            expectedSchema: NATIVE_SCHEMA, nativeProfile: NATIVE_PROFILE, expectedAlg: alg,
            nativeKeySpkiSha256: politica.EMPREMTA_SPKI_RSA, nativeRsaSignatureBytes: politica.BYTES_SIGNATURA_RSA_OTA,
            nativeBuild: build, nativeVersion: versioBinari, highestBuildSeq: Math.max(darrerSeq, build * 1000),
            nowMs: ara0, maxBundleBytes: politica.MIDA_MAXIMA_PAQUET_OTA, allowedOrigins: [...politica.ORIGENS_PAQUET_OTA], channel: canal
          }, politica.CONFIANCA_MANIFEST);
        } catch (error) {
          atura(EIXIDA.VERIFICACIO, `${fitxer} no verifica contra la política del codi per a la build ${build} (${error?.code ?? 'error'})`);
        }
      }
    }
    const clauManifest = politica.CONFIANCA_MANIFEST.keys.find((k) => k.key_id === m.key_id);
    if (!clauManifest || clauManifest.notAfterMs < Date.parse(m.not_after) + DIES_MARGE_CLAU * DIA_MS) atura(EIXIDA.VERIFICACIO, `${fitxer}: la clau ${m.key_id} caduca abans de not_after + ${DIES_MARGE_CLAU} dies`);
    perfils.push({ alg, key_id: m.key_id, fitxer, manifest_sha256: sha256(wire) });
    wires[fitxer] = Buffer.from(wire, 'utf8');
  }
  const signaturaFitxer = path.join(lot, FITXERS_LOT.signaturaZip);
  if (fs.existsSync(signaturaFitxer) && llegixFitxer(signaturaFitxer, MAXIM_PETIT).toString('utf8') !== signaturaNativa) atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.signaturaZip} no és la signatura que porten els manifests`);

  const rebut = {
    schema: ESQUEMA_REBUT_VERIFICA,
    commit: rebutPrepara.commit,
    canal,
    versio: esborrany.version,
    seq,
    bundle_id: esborrany.bundle_id,
    bundle_sha256: custodia.sha256,
    bundle_sha512: custodia.sha512,
    size_bytes: zip.length,
    native_key_spki_sha256: clau.empremta,
    native_signature_sha256: sha256(Buffer.from(signaturaNativa, 'base64')),
    perfils,
    darrera_seq_del_canal: darrerSeq,
    politica_sha256,
    verificat_a: new Date(ara0).toISOString()
  };
  return { lot, rebut, custodia, politica, wires, confirmacio: confirmacioOta({ canal, versio: esborrany.version, seq, bundle_sha256: custodia.sha256 }) };
}

export async function verifica(opcions, entorn) {
  const { lot, rebut, confirmacio } = await verificaLot(path.resolve(entorn.arrel, String(opcions.lot)), entorn);
  escriuNou(path.join(lot, `rebut-verifica-${marcaDeTemps(entorn.ara())}.json`), json(rebut));
  entorn.eixida.write([
    `✓ OTA verificada · ${rebut.canal} ${rebut.versio}+${rebut.seq} · sha256 ${rebut.bundle_sha256.slice(0, 12)}… · sha512 ${rebut.bundle_sha512.slice(0, 12)}…`,
    `  perfils: ${rebut.perfils.map((p) => `${p.alg} (${p.key_id})`).join(', ')}`,
    '  Per a instal·lar-la a dist/ (després de «npm run build» del mateix commit; no desplega res):',
    `    node scripts/botigues/publica-tot.mjs --ota instal·la --lot ${cometesShell(lot)} --confirma=${confirmacio}`,
    ''
  ].join('\n'));
  return EIXIDA.BE;
}

/* ─────────────────────────── instal·la ─────────────────────────── */

const trossosDe = (url) => new URL(url).pathname.split('/').filter(Boolean);

function escriuIComprova(cami, bytes, hex) {
  escriuNou(cami, bytes);
  if (sha256(llegixFitxer(cami, bytes.length, path.basename(cami))) !== hex) atura(EIXIDA.VERIFICACIO, `${cami}: la còpia no és byte a byte la verificada`);
}

export async function installa(opcions, entorn) {
  const { arrel, ara, carpetaOta, eixida } = entorn;
  exigixForaDeGit(carpetaOta, 'la carpeta del registre OTA');
  const { lot, rebut, custodia, politica, wires, confirmacio } = await verificaLot(path.resolve(arrel, String(opcions.lot)), entorn);
  if (opcions.confirma !== confirmacio) atura(EIXIDA.CONFIRMACIO, `--confirma no casa amb este lot: cal exactament --confirma=${confirmacio}`);

  // dist/ ha de ser el build web del mateix commit: arbre net, HEAD = commit del lot i dist/ d'esta versió.
  if (!arbreNet(arrel)) atura(EIXIDA.ARBRE, 'l\'arbre té canvis sense cometre');
  const head = commitDeHead(arrel);
  if (head !== rebut.commit) atura(EIXIDA.ARBRE, `HEAD (${String(head).slice(0, 12)}) no és el commit del lot (${rebut.commit.slice(0, 12)}): dist/ ha d'eixir del mateix codi que el paquet`);
  const fresc = avaluaBuildFresc(arrel, 'dist');
  if (!fresc.ok) atura(EIXIDA.ARBRE, `dist/ no és un build d'esta versió (${fresc.motiu}): primer «npm run build» des del commit del lot`);
  const dist = fs.realpathSync(path.join(arrel, 'dist'));
  if (path.dirname(dist) !== fs.realpathSync(arrel)) atura(EIXIDA.ARBRE, 'dist/ no és una carpeta real de l\'arrel');

  // Els camins de dist/ són els de la política (ENDPOINTS_OTA i rutaPaquetOta): el que es copia és el que es baixa.
  const canal = rebut.canal;
  const trossosManifest = PERFILS_MANIFEST.map(({ alg, fitxer }) => ({ fitxer, trossos: trossosDe(politica.ENDPOINTS_OTA[alg][canal]) }));
  const carpetaCanal = trossosManifest[0].trossos.slice(0, -1);
  for (const { fitxer, trossos } of trossosManifest) {
    if (trossos.slice(0, -1).join('/') !== carpetaCanal.join('/') || trossos.at(-1) !== fitxer) atura(EIXIDA.ARBRE, `ENDPOINTS_OTA no posa ${fitxer} a /${carpetaCanal.join('/')}/`);
  }
  const trossosZip = trossosDe(politica.rutaPaquetOta(canal, rebut.seq));
  if (trossosZip.slice(0, -2).join('/') !== carpetaCanal.join('/') || trossosZip.at(-2) !== String(rebut.seq) || trossosZip.at(-1) !== FITXERS_LOT.zip) atura(EIXIDA.ARBRE, 'rutaPaquetOta no penja de la carpeta del canal');
  const desti = path.join(dist, ...carpetaCanal);
  if (fs.existsSync(desti)) atura(EIXIDA.ARBRE, `dist/${carpetaCanal.join('/')} ja existix: torna a fer «npm run build» (mai se sobreescriu dist/ota)`);
  if (gitIgnora(arrel, desti) !== true) atura(EIXIDA.ARBRE, `git no ignora dist/${carpetaCanal.join('/')}: un zip OTA no pot entrar mai al repositori`);

  // N-1 des de la carpeta durable, verificat contra el registre abans de copiar-lo.
  const anterior = darreraDelCanal(llegixRegistreOta(carpetaOta), canal);
  let copiaAnterior = null;
  if (anterior) {
    const custodiaAnterior = custodiaDelLot(lotExistent(anterior.lot), { maximZip: politica.MIDA_MAXIMA_PAQUET_OTA });
    if (custodiaAnterior.sha256 !== anterior.bundle_sha256 || custodiaAnterior.sha512 !== anterior.bundle_sha512) atura(EIXIDA.VERIFICACIO, `el lot de l'OTA anterior (${anterior.seq}) no és el del registre`);
    copiaAnterior = { seq: anterior.seq, custodia: custodiaAnterior };
  }

  fs.mkdirSync(desti, { recursive: true });
  if (!fs.realpathSync(desti).startsWith(`${dist}${path.sep}`)) atura(EIXIDA.ARBRE, 'dist/ota no és dins de dist/');
  /* Els octets que verificaLot ha verificat, no una relectura del lot. */
  for (const { fitxer } of PERFILS_MANIFEST) escriuIComprova(path.join(desti, fitxer), wires[fitxer], sha256(wires[fitxer]));
  const copia = (seqCopia, c) => {
    const carpeta = path.join(desti, String(seqCopia));
    fs.mkdirSync(carpeta);
    escriuIComprova(path.join(carpeta, FITXERS_LOT.zip), c.zip, c.sha256);
    escriuIComprova(path.join(carpeta, FITXERS_LOT.sha512), Buffer.from(liniaSums(c.sha512)), sha256(liniaSums(c.sha512)));
  };
  copia(rebut.seq, custodia);
  if (copiaAnterior) copia(copiaAnterior.seq, copiaAnterior.custodia);

  const ara0 = ara();
  apuntaRegistreOta(carpetaOta, {
    schema: ESQUEMA_REGISTRE_OTA, canal, versio: rebut.versio, seq: rebut.seq, bundle_id: rebut.bundle_id,
    bundle_sha256: custodia.sha256, bundle_sha512: custodia.sha512, size_bytes: custodia.zip.length,
    commit: rebut.commit, lot, data: new Date(ara0).toISOString()
  });
  escriuNou(path.join(lot, 'rebut-installa.json'), json({
    ...rebut, schema: ESQUEMA_REBUT_INSTALLA, desti: `dist/${carpetaCanal.join('/')}/`, conserva_anterior: copiaAnterior?.seq ?? null,
    installat_a: new Date(ara0).toISOString(), desplegat: false
  }));
  eixida.write([
    `✓ OTA instal·lada a dist/${carpetaCanal.join('/')}/ · ${canal} ${rebut.versio}+${rebut.seq}${copiaAnterior ? ` (conserva l'anterior, ${copiaAnterior.seq})` : ''} · registre apuntat`,
    '  Cap desplegament. L\'ORDRE WEB és del Mestre, i SENSE tornar a fer «npm run build» (buidaria dist/ota):',
    `    $ ${ORDRE_WEB_OTA}`,
    ''
  ].join('\n'));
  return EIXIDA.BE;
}

/* ─────────────────────────── restaura i comprova (C1-PUB-04) ─────────────────────────── */

/** Les dues entrades de seqüència més alta de cada canal del registre: { canal: [N, N-1?] }. */
export function nIAnteriorPerCanal(entrades) {
  const perCanal = {};
  for (const e of entrades) (perCanal[e.canal] ??= []).push(e);
  for (const canal of Object.keys(perCanal)) {
    const vistes = new Set();
    perCanal[canal] = perCanal[canal].sort((a, b) => b.seq - a.seq).filter((e) => !vistes.has(e.seq) && vistes.add(e.seq)).slice(0, 2);
  }
  return perCanal;
}

/**
 * Els fitxers que dist/ota ha de portar segons el registre, verificats des dels lots durables: per canal, la carpeta
 * (camins de la política del codi) i { relatiu: bytes } amb els dos manifests de N, el zip i el SHA512SUMS de N i de
 * N-1. Atura si un lot no és el del registre, si la signatura RSA de N no és la de la clau del binari o si els
 * manifests de N no passen la política per una altra raó que la vigència. Un canal amb N caducada o signada amb una
 * clau revocada ix retirat (retirada: el motiu, i cap fitxer esperat), però només si el manifest verifica a la seua
 * data de publicació (autenticaPerARetirar): si no, atura.
 */
export async function fitxersOtaEsperats({ arrel, ara, carpetaOta }) {
  const entrades = llegixRegistreOta(carpetaOta);
  if (!entrades.length) return [];
  const { politica } = await carregaPolitica(arrel);
  if (!politica.politicaOtaCompleta()) atura(EIXIDA.ARBRE, 'el registre té OTA publicades però la política del codi és inert: no se\'n pot verificar cap');
  const clau = clauRsaDelProjecte(arrel);
  const ara0 = ara();
  const canals = [];
  for (const [canal, [n, anterior]] of Object.entries(nIAnteriorPerCanal(entrades)).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!politica.CANALS_OTA.includes(canal)) atura(EIXIDA.ARBRE, `el registre porta el canal ${canal}, que la política no coneix`);
    const trossosManifest = PERFILS_MANIFEST.map(({ fitxer, alg }) => ({ fitxer, alg, trossos: trossosDe(politica.ENDPOINTS_OTA[alg][canal]) }));
    const carpeta = trossosManifest[0].trossos.slice(0, -1);
    for (const { fitxer, trossos } of trossosManifest) {
      if (trossos.slice(0, -1).join('/') !== carpeta.join('/') || trossos.at(-1) !== fitxer) atura(EIXIDA.ARBRE, `ENDPOINTS_OTA no posa ${fitxer} a /${carpeta.join('/')}/`);
    }
    const fitxers = new Map();
    let retirada = null;
    for (const e of [n, anterior].filter(Boolean)) {
      const trossosZip = trossosDe(politica.rutaPaquetOta(canal, e.seq));
      if (trossosZip.slice(0, -2).join('/') !== carpeta.join('/') || trossosZip.at(-2) !== String(e.seq)) atura(EIXIDA.ARBRE, 'rutaPaquetOta no penja de la carpeta del canal');
      const custodia = custodiaDelLot(lotExistent(e.lot), { maximZip: politica.MIDA_MAXIMA_PAQUET_OTA });
      if (custodia.sha256 !== e.bundle_sha256 || custodia.sha512 !== e.bundle_sha512 || custodia.zip.length !== e.size_bytes) {
        atura(EIXIDA.VERIFICACIO, `el lot de l'OTA ${canal} ${e.seq} no és el del registre (custòdia SHA-256/SHA-512)`);
      }
      fitxers.set(`${e.seq}/${FITXERS_LOT.zip}`, custodia.zip);
      fitxers.set(`${e.seq}/${FITXERS_LOT.sha512}`, Buffer.from(liniaSums(custodia.sha512)));
      if (e !== n) continue;
      let signaturaNativa = null;
      for (const { alg, fitxer } of PERFILS_MANIFEST) {
        const bytes = llegixFitxer(path.join(e.lot, fitxer), MAXIM_MANIFEST, fitxer);
        const wire = bytes.toString('utf8');
        let m;
        try { m = parseNativeManifest(wire); } catch (error) { atura(EIXIDA.VERIFICACIO, `${canal} ${e.seq}: ${fitxer} no és un manifest v2 canònic (${error?.code ?? 'error'})`); }
        if (m.alg !== alg || m.channel !== canal || m.build_seq !== e.seq || m.bundle_sha256 !== e.bundle_sha256 || m.bundle_id !== e.bundle_id) {
          atura(EIXIDA.VERIFICACIO, `${canal} ${e.seq}: ${fitxer} no és el manifest de l'OTA del registre`);
        }
        if (signaturaNativa !== null && m.native_sig_rsa_sha256 !== signaturaNativa) atura(EIXIDA.VERIFICACIO, `${canal} ${e.seq}: els dos perfils no porten la mateixa signatura RSA`);
        signaturaNativa = m.native_sig_rsa_sha256;
        try {
          verifyNativeReleaseArtifact({ manifest: { ...m }, archiveBytes: custodia.zip, nativePublicKeyPem: clau.pem, maxArchiveBytes: politica.MIDA_MAXIMA_PAQUET_OTA });
        } catch (error) {
          atura(EIXIDA.VERIFICACIO, `${canal} ${e.seq}: la signatura RSA nativa no verifica el zip amb la clau de capacitor.config.json (${error?.code ?? 'error'})`);
        }
        const motiu = motiuDeRetirada(m, politica.CONFIANCA_MANIFEST, ara0);
        if (motiu) {
          await autenticaPerARetirar(wire, m, { alg, canal, seq: e.seq, fitxer, politica });
          retirada ??= `${fitxer}: ${motiu}`;
          continue;
        }
        for (const build of [m.min_native_build, m.max_native_build]) {
          for (const versioBinari of [m.min_native_version, m.max_native_version]) {
            try {
              await verifyNativeManifest(wire, {
                expectedSchema: NATIVE_SCHEMA, nativeProfile: NATIVE_PROFILE, expectedAlg: alg,
                nativeKeySpkiSha256: politica.EMPREMTA_SPKI_RSA, nativeRsaSignatureBytes: politica.BYTES_SIGNATURA_RSA_OTA,
                nativeBuild: build, nativeVersion: versioBinari, highestBuildSeq: Math.max(e.seq - 1, build * 1000),
                nowMs: ara0, maxBundleBytes: politica.MIDA_MAXIMA_PAQUET_OTA, allowedOrigins: [...politica.ORIGENS_PAQUET_OTA], channel: canal
              }, politica.CONFIANCA_MANIFEST);
            } catch (error) {
              atura(EIXIDA.VERIFICACIO, `${canal} ${e.seq}: ${fitxer} ja no passa la política del codi (${error?.code ?? 'error'}); cal una OTA nova, no una restauració`);
            }
          }
        }
        fitxers.set(fitxer, bytes);
      }
    }
    canals.push({ canal, carpeta, n: n.seq, anterior: anterior?.seq ?? null, fitxers: retirada ? new Map() : fitxers, retirada });
  }
  return canals;
}

/* Gauntlet v1.2.30 OTA-EGR-02 · La vigència no és custòdia: una N caducada o signada amb una clau revocada no l'accepta
   cap telèfon, i aturar el desplegament web deixaria servit eixe manifest. El canal es retira; la custòdia atura igual.
   not_after i key_id són camps del manifest: el motiu només val després d'autenticar-lo (autenticaPerARetirar). */
/* q_b960756e: retired i notAfterMs retiren només després d’autenticació històrica; notBeforeMs continua refusant. */
function motiuDeRetirada(m, confianca, ara0) {
  if (Date.parse(m.not_after) <= ara0) return `l'OTA ${m.build_seq} ha caducat (not_after ${m.not_after})`;
  if (confianca.revokedKeyIds.includes(m.key_id) || confianca.keys.some((k) => k?.key_id === m.key_id && k?.status === 'revoked')) return `la clau ${m.key_id} del manifest està revocada`;
  const clau = confianca.keys.find((k) => k?.key_id === m.key_id);
  if (clau?.status === 'retired') return `la clau ${m.key_id} del manifest està retirada`;
  if (Number.isSafeInteger(clau?.notAfterMs) && clau.notAfterMs >= 0 && ara0 > clau.notAfterMs) return `la finestra de la clau ${m.key_id} del manifest ha acabat (notAfterMs ${clau.notAfterMs})`;
  return null;
}

/* Gauntlet v1.2.30 OTA-EGR-02 (esmena) · Abans de retirar un canal, el manifest N s'autentica tal com era el dia que es
   va publicar: nowMs = released_at, el binari mínim que admet, i una còpia de l'anell del codi sense cap revocació i
   amb la clau del manifest activa. Un manifest reescrit al lot sense tornar-lo a signar (un not_after curt o un key_id
   revocat) no verifica: atura, mai retira (retirar-lo llevaria N i N-1, que són vàlides, dels telèfons). */
async function autenticaPerARetirar(wire, m, { alg, canal, seq, fitxer, politica }) {
  const confianca = politica.CONFIANCA_MANIFEST;
  const anellDelDia = {
    ...confianca,
    revokedKeyIds: [],
    keys: confianca.keys.map((k) => (k?.key_id === m.key_id ? { ...k, status: 'active' } : k))
  };
  try {
    await verifyNativeManifest(wire, {
      expectedSchema: NATIVE_SCHEMA, nativeProfile: NATIVE_PROFILE, expectedAlg: alg,
      nativeKeySpkiSha256: politica.EMPREMTA_SPKI_RSA, nativeRsaSignatureBytes: politica.BYTES_SIGNATURA_RSA_OTA,
      nativeBuild: m.min_native_build, nativeVersion: m.min_native_version, highestBuildSeq: Math.max(seq - 1, m.min_native_build * 1000),
      nowMs: Date.parse(m.released_at), maxBundleBytes: politica.MIDA_MAXIMA_PAQUET_OTA, allowedOrigins: [...politica.ORIGENS_PAQUET_OTA], channel: canal
    }, anellDelDia);
  } catch (error) {
    atura(EIXIDA.VERIFICACIO, `${canal} ${seq}: ${fitxer} no verifica ni el dia que es va publicar (${error?.code ?? 'error'}): un manifest sense signatura vàlida no retira cap canal`, [
      'el lot porta un manifest alterat o signat amb una clau que l\'anell del codi ja no conté: revisa el lot amb els rebuts de la cerimònia o publica una OTA nova'
    ]);
  }
}

/** Un canal retirat no es desplega: dist/ota no en pot portar la carpeta (ni restaura la sobreescriu mai). */
function exigixCanalsRetiratsFora(arrel, canals, codi, remei) {
  const distOta = canals.some((c) => c.retirada) ? arrelOtaDistSegura(arrel) : null;
  for (const { canal, carpeta, retirada } of canals) {
    if (!retirada || !distOta) continue;
    if (carpeta[0] !== 'ota') atura(EIXIDA.ARBRE, 'la política OTA no penja de dist/ota');
    try { fs.lstatSync(path.join(distOta, ...carpeta.slice(1))); } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') continue;
      throw error;
    }
    atura(codi, `el canal ${canal} està retirat (${retirada}): dist/${carpeta.join('/')} no s'ha de desplegar; ${remei}`);
  }
}
const avisosDeRetirada = (canals) => canals.filter((c) => c.retirada)
  .map(({ canal, retirada }) => `  ⚠ ${canal}: canal retirat (${retirada}); no es restaura ni es desplega: cal una OTA nova per a tornar-lo a servir`);

/* Gauntlet v1.2.30 OTA-EGR-01 · Un registre absent no és «cap OTA»: amb la política completa (ja es poden publicar OTA),
   restaura i comprova fallen tancats. «Encara cap OTA» és un registre buit, creat a posta una sola vegada: és el pas
   operatiu del dia de la cerimònia (capçalera), que el Mestre fa al checkout principal abans del primer desplegament. */
async function exigixRegistreOta({ arrel, carpetaOta }) {
  const cami = path.join(carpetaOta, REGISTRE_OTA);
  try { fs.lstatSync(cami); return; } catch (error) {
    if (error?.code !== 'ENOENT') atura(EIXIDA.ARBRE, `${REGISTRE_OTA}: no es pot llegir`);
  }
  const { politica } = await carregaPolitica(arrel);
  if (!politica.politicaOtaCompleta()) return;
  atura(EIXIDA.FALTA, `no trobe el registre OTA (${cami}) i la política OTA del codi és completa: no se sap si hi ha OTA publicades, i el desplegament les retiraria`, [
    'des d\'una còpia que no arriba al registre del checkout principal (un clon, una altra màquina o una exportació sense alternates), desplega des del checkout principal, un worktree seu o una exportació amb .git/objects/info/alternates cap a ell',
    `si encara no s'ha instal·lat cap OTA del projecte, crea el registre buit una sola vegada, al checkout principal: mkdir -p ${cometesShell(carpetaOta)} && : >> ${cometesShell(cami)}`
  ]);
}

/** Els fitxers regulars d'una carpeta, recursivament: { relatiu: bytes }. Un enllaç o una entrada estranya atura. */
function fitxersDe(carpeta) {
  const fitxers = new Map();
  const pendents = [''];
  while (pendents.length) {
    const rel = pendents.pop();
    for (const entrada of fs.readdirSync(path.join(carpeta, rel), { withFileTypes: true })) {
      const nom = rel ? `${rel}/${entrada.name}` : entrada.name;
      if (entrada.isDirectory()) { pendents.push(nom); continue; }
      if (!entrada.isFile()) atura(EIXIDA.ARBRE, `dist/ota porta una entrada que no és un fitxer regular: ${nom}`);
      fitxers.set(nom, llegixFitxer(path.join(carpeta, nom), 64 * 1024 * 1024, nom));
    }
  }
  return fitxers;
}

/** Cert si una carpeta de dist/ota porta exactament els fitxers esperats, byte a byte. */
const coincidix = (presents, esperats) => presents.size === esperats.size
  && [...esperats].every(([rel, bytes]) => presents.has(rel) && presents.get(rel).equals(bytes));

function distDeLArrel(arrel) {
  const dist = fs.realpathSync(path.join(arrel, 'dist'));
  if (path.dirname(dist) !== fs.realpathSync(arrel)) atura(EIXIDA.ARBRE, 'dist/ no és una carpeta real de l\'arrel');
  return dist;
}

/* KIT_S9 · Inventari global de dist/ota: un registre buit no autoritza orfes, ni una
   generació desconeguda pot quedar fora de la comprovació. No se seguix cap ancestre symlink. */
function arrelOtaDistSegura(arrel) {
  let carpeta = fs.realpathSync(arrel);
  for (const tros of ['dist', 'ota']) {
    carpeta = path.join(carpeta, tros);
    let estat;
    try { estat = fs.lstatSync(carpeta); }
    catch (error) { if (error?.code === 'ENOENT') return null; throw error; }
    if (!estat.isDirectory() || estat.isSymbolicLink()) atura(EIXIDA.ARBRE, 'dist/ota ha de penjar de directoris reals, sense enllaços');
  }
  return carpeta;
}
function inventariOtaEsperat(canals) {
  const esperats = new Map();
  for (const { carpeta, fitxers } of canals) {
    if (carpeta[0] !== 'ota') atura(EIXIDA.ARBRE, 'la política OTA no penja de dist/ota');
    const prefix = carpeta.slice(1).join('/');
    for (const [rel, bytes] of fitxers) esperats.set(`${prefix}/${rel}`, bytes);
  }
  return esperats;
}
function inventariOtaPresent(arrel, esperats, codi) {
  const carpeta = arrelOtaDistSegura(arrel);
  const presents = new Map();
  if (!carpeta) return presents;
  const directoris = new Set();
  for (const nom of esperats.keys()) {
    const trossos = nom.split('/');
    for (let n = 1; n < trossos.length; n++) directoris.add(trossos.slice(0, n).join('/'));
  }
  const pendents = [''];
  while (pendents.length) {
    const prefix = pendents.pop();
    for (const entrada of fs.readdirSync(path.join(carpeta, prefix), { withFileTypes: true })) {
      const nom = prefix ? `${prefix}/${entrada.name}` : entrada.name;
      if (entrada.isDirectory() && directoris.has(nom)) { pendents.push(nom); continue; }
      if (!entrada.isFile() || !esperats.has(nom)) atura(codi, `dist/ota porta una entrada aliena al registre: ${JSON.stringify(nom)}`);
      // Refusa noms i mides abans d'obrir ni carregar el payload: l'orfe no pot consumir 64 MiB per fitxer.
      const cami = path.join(carpeta, nom);
      const mida = esperats.get(nom).length;
      const estat = fs.lstatSync(cami);
      if (!estat.isFile() || estat.isSymbolicLink() || estat.size !== mida) atura(codi, `dist/ota porta una mida o tipus divergent: ${JSON.stringify(nom)}`);
      presents.set(nom, llegixFitxer(cami, mida, nom));
    }
  }
  return presents;
}

/* restaura i comprova · Dia de la cerimònia: amb la política completa i sense registre aturen amb EIXIDA.FALTA fins que
   el Mestre crea el registre buit al checkout principal (el pas operatiu de la capçalera; una sola vegada). */
export async function restaura(entorn) {
  const { arrel, eixida } = entorn;
  exigixForaDeGit(entorn.carpetaOta, 'la carpeta del registre OTA');
  const canals = await fitxersOtaEsperats(entorn);
  exigixCanalsRetiratsFora(arrel, canals, EIXIDA.ARBRE, 'torna a fer «npm run build» (mai se sobreescriu dist/ota)');
  const esperats = inventariOtaEsperat(canals);
  for (const [rel, bytes] of inventariOtaPresent(arrel, esperats, EIXIDA.ARBRE)) {
    if (!esperats.has(rel) || !bytes.equals(esperats.get(rel))) atura(EIXIDA.ARBRE, `dist/ota porta un fitxer alié a N/N-1 del registre: ${rel}; torna a fer «npm run build»`);
  }
  if (!canals.length) { await exigixRegistreOta(entorn); eixida.write('  Cap OTA al registre: res a restaurar.\n'); return EIXIDA.BE; }
  const avisos = avisosDeRetirada(canals);
  const vius = canals.filter((c) => !c.retirada);
  if (!vius.length) { eixida.write(['✓ Cap OTA vigent a restaurar (registre intacte, cap desplegament):', ...avisos, ''].join('\n')); return EIXIDA.BE; }
  const fresc = avaluaBuildFresc(arrel, 'dist');
  if (!fresc.ok) atura(EIXIDA.ARBRE, `dist/ no és un build d'esta versió (${fresc.motiu}): primer «npm run build»`);
  const dist = distDeLArrel(arrel);
  const linies = [];
  for (const { canal, carpeta, n, anterior, fitxers } of vius) {
    const desti = path.join(dist, ...carpeta);
    if (fs.existsSync(desti)) {
      if (!coincidix(fitxersDe(desti), fitxers)) atura(EIXIDA.ARBRE, `dist/${carpeta.join('/')} ja existix i no és N i N-1 del registre: torna a fer «npm run build» (mai se sobreescriu dist/ota)`);
      linies.push(`  · ${canal}: ja hi era (${n}${anterior ? `, ${anterior}` : ''})`);
      continue;
    }
    if (gitIgnora(arrel, desti) !== true) atura(EIXIDA.ARBRE, `git no ignora dist/${carpeta.join('/')}: un zip OTA no pot entrar mai al repositori`);
    fs.mkdirSync(desti, { recursive: true });
    if (!fs.realpathSync(desti).startsWith(`${dist}${path.sep}`)) atura(EIXIDA.ARBRE, 'dist/ota no és dins de dist/');
    for (const [rel, bytes] of [...fitxers].sort(([a], [b]) => (a < b ? -1 : 1))) {
      fs.mkdirSync(path.dirname(path.join(desti, rel)), { recursive: true });
      escriuIComprova(path.join(desti, rel), bytes, sha256(bytes));
    }
    linies.push(`  · ${canal}: restaurada ${n}${anterior ? ` i ${anterior}` : ''}`);
  }
  eixida.write([`✓ OTA restaurades a dist/ota des dels lots durables (registre intacte, cap desplegament):`, ...linies, ...avisos, ''].join('\n'));
  return EIXIDA.BE;
}

export async function comprova(entorn) {
  const { arrel, eixida } = entorn;
  const canals = await fitxersOtaEsperats(entorn);
  exigixCanalsRetiratsFora(arrel, canals, EIXIDA.VERIFICACIO, `torna a fer «npm run build» i «${ORDRE_RESTAURA_OTA}»`);
  const esperats = inventariOtaEsperat(canals);
  const presents = inventariOtaPresent(arrel, esperats, EIXIDA.VERIFICACIO);
  if (!coincidix(presents, esperats)) atura(EIXIDA.VERIFICACIO, `dist/ota no porta exactament N i N-1 del registre: falten fitxers o hi ha orfes/generacions alienes (executa «${ORDRE_RESTAURA_OTA}» després d'un build nou)`);
  if (!canals.length) { await exigixRegistreOta(entorn); eixida.write('  Cap OTA al registre: dist/ota no porta res.\n'); return EIXIDA.BE; }
  const vius = canals.filter((c) => !c.retirada).map(({ canal }) => canal);
  eixida.write([vius.length ? `✓ dist/ota porta N i N-1 de ${vius.join(' i ')}` : '✓ dist/ota no porta cap canal retirat', ...avisosDeRetirada(canals), ''].join('\n'));
  return EIXIDA.BE;
}

/* ─────────────────────────── L'entrada des de publica-tot.mjs ─────────────────────────── */

/**
 * @param {Record<string,string|boolean>} opcions  les de analitzaArguments de publica-tot.mjs, amb --ota
 * @param {{ arrel?: string|null, ara?: () => number, carpetaOta?: string|null, eixida?: object, errors?: object }} [dependencies]
 *   arrel, ara i carpetaOta, injectables només per a les proves (mai per argv ni per l'entorn).
 */
export async function mainOta(opcions, { arrel = null, ara = () => Date.now(), carpetaOta = null, eixida = process.stdout, errors = process.stderr } = {}) {
  try {
    const subordre = opcions.ota;
    const forma = typeof subordre === 'string' && Object.hasOwn(SUBORDRES_OTA, subordre) ? SUBORDRES_OTA[subordre] : null;
    if (!forma) atura(EIXIDA.US, US_OTA, ['--ota necessita una subordre: prepara, verifica, instal·la, restaura o comprova']);
    const sobren = Object.keys(opcions).filter((nom) => !forma.obligatories.includes(nom) && !forma.opcionals.includes(nom));
    const falten = forma.obligatories.filter((nom) => opcions[nom] === undefined || opcions[nom] === true);
    if (sobren.length || falten.length) {
      atura(EIXIDA.US, US_OTA, [
        ...(sobren.length ? [`--ota ${subordre} no es mescla amb ${sobren.map((n) => `--${n}`).join(', ')}`] : []),
        ...(falten.length ? [`--ota ${subordre} necessita ${falten.map((n) => `--${n}`).join(', ')}`] : [])
      ]);
    }
    if (!arrel) atura(EIXIDA.EINA, 'git no reconeix l\'arrel del repositori');
    /* Gauntlet v1.2.30 OTA-EGR-01 (esmena) · Només restaura i comprova (lectura del registre) seguixen les alternates. */
    const derivada = () => (SUBORDRES_DE_LECTURA.has(subordre) ? carpetaOtaDeLectura(arrel) : carpetaOtaDelCheckout(arrel));
    const entorn = { arrel, ara, carpetaOta: path.resolve(carpetaOta ?? derivada()), eixida };
    eixida.write(`  registre OTA: ${entorn.carpetaOta}\n`);
    if (subordre === 'prepara') return await prepara(opcions, entorn);
    if (subordre === 'verifica') return await verifica(opcions, entorn);
    if (subordre === 'restaura') return await restaura(entorn);
    if (subordre === 'comprova') return await comprova(entorn);
    return await installa(opcions, entorn);
  } catch (error) {
    if (error instanceof ErrorOta) {
      errors.write(`\n✗ ${error.message}\n${error.problemes.map((p) => `  · ${p}`).join('\n')}${error.problemes.length ? '\n' : ''}`);
      return error.codi;
    }
    errors.write(`\n✗ OTA: error inesperat (${error?.code ?? error?.name ?? 'desconegut'}); no s'ha publicat res\n`);
    return EIXIDA.EINA;
  }
}
