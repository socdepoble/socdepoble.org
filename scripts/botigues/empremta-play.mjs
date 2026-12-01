/**
 * scripts/botigues/empremta-play.mjs — Carril 1 (r31, 261201) · L'únic pas del Mestre per a encendre els
 * App Links d'Android: enganxar l'empremta SHA-256 de la clau de signatura de l'app de Google Play
 * (Play App Signing). La resta és el cicle de publicació de sempre.
 *
 *   node scripts/botigues/empremta-play.mjs 'AB:CD:…'   l'empremta (o el fragment «Digital Asset Links JSON»
 *                                                        de Play Console): l'afig a scripts/botigues/associacio-apps.json
 *   node scripts/botigues/empremta-play.mjs --comprova  fora de línia, qualsevol IA: 0 si tot és coherent, 7 si no
 *   node scripts/botigues/empremta-play.mjs --remot     només el Mestre, després del desplegament web
 *   node scripts/botigues/empremta-play.mjs --help
 *
 * Una sola font: scripts/botigues/associacio-apps.json. La llig el build web (tooling/vite/associacio-apps.mjs,
 * que emet .well-known/assetlinks.json) i el build d'Android (android/app/associacio-apps.gradle, que encén
 * l'àlies .EnllacWeb d'AndroidManifest.xml i el seu autoVerify). Sense empremta, res no es publica i l'àlies
 * queda apagat.
 *   · Enganxar: normalitza (minúscules, sense dos punts o amb espais, o el fragment JSON de Play Console
 *     d'org.socdepoble.app; el d'un altre paquet s'ignora), valida amb validaEmpremta, és idempotent, respecta
 *     MAXIM_EMPREMTES i escriu el fitxer de forma atòmica (temporal i rename) conservant $comentari i l'ordre
 *     de les claus. Avisa (no para) si l'empremta és la de la clau de PUJADA de l'AAB local (keytool).
 *   · --comprova: la configuració, firebase.json (appAssociation NONE), l'àlies amb els dos marcadors
 *     ${sdpAppLinks} i cap altre App Link, l'apply de build.gradle, dist/.well-known/assetlinks.json (idèntic a
 *     l'esperat, o absent sense empremta) i, si hi ha manifest fusionat del bundle, l'àlies encés o apagat
 *     segons les empremtes.
 *   · --remot: l'assetlinks.json en directe (200, application/json, cap redirecció, el JSON esperat) i la
 *     declaració que en veu Google (Digital Asset Links API) per a cada empremta.
 * Cap secret: l'empremta d'un certificat és pública (va a assetlinks.json); de keytool només se'n llig
 * l'empremta, mai el propietari. Només mòduls de Node: cap dependència.
 */
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import {
  CONFIGURACIO, FITXER_ASSETLINKS, MAXIM_EMPREMTES, PAQUET_ANDROID, RELACIO, comprovaHosting, construeixAssetLinks,
  llegixConfiguracio, serialitza, validaConfiguracio, validaEmpremta
} from '../../tooling/vite/associacio-apps.mjs';
import { EIXIDA, empremtaDeKeytool, normalitzaEmpremta } from './entorn.mjs';

export const ORIGEN = 'https://socdepoble.org';
export const URL_ASSETLINKS = `${ORIGEN}/${FITXER_ASSETLINKS}`;
export const URL_DECLARACIONS = 'https://digitalassetlinks.googleapis.com/v1/statements:list'
  + `?source.web.site=${encodeURIComponent(ORIGEN)}&relation=${encodeURIComponent(RELACIO)}`;
export const MANIFEST = Object.freeze(['android', 'app', 'src', 'main', 'AndroidManifest.xml']);
export const BUILD_GRADLE = Object.freeze(['android', 'app', 'build.gradle']);
export const GRADLE_ASSOCIACIO = Object.freeze(['android', 'app', 'associacio-apps.gradle']);
export const APPLY_GRADLE = "apply from: 'associacio-apps.gradle'";
export const DIST_ASSETLINKS = Object.freeze(['dist', ...FITXER_ASSETLINKS.split('/')]);
export const MANIFEST_DEL_BUNDLE = Object.freeze(['android', 'app', 'build', 'intermediates', 'bundle_manifest', 'release',
  'processApplicationManifestReleaseForBundle', 'AndroidManifest.xml']);
export const AAB = Object.freeze(['android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab']);
const MARCADOR = '${sdpAppLinks}';
const TEMPS_REMOT_MS = 15_000;

export const AJUDA = `Ús:
  node scripts/botigues/empremta-play.mjs '<empremta SHA-256 de Play App Signing>'
  node scripts/botigues/empremta-play.mjs --comprova
  node scripts/botigues/empremta-play.mjs --remot

L'únic pas del Mestre per a encendre els App Links d'Android:
  1. Play Console › Sóc de Poble › Prova i publica › Integritat de l'app › Signatura de l'app ›
     «Certificat de la clau de signatura de l'app» › Empremta del certificat SHA-256: copia-la
     (els noms dels menús poden variar; és la de signatura de l'APP, no la de PUJADA).
  2. node scripts/botigues/empremta-play.mjs '<empremta>'
     (també accepta minúscules, sense dos punts, amb espais, o el fragment «Digital Asset Links JSON»).
La resta és el cicle de publicació de sempre: commit, build web i desplegament (assetlinks.json en directe)
ABANS del build d'Android N+1, --remot, i al dispositiu «adb shell pm get-app-links ${PAQUET_ANDROID}».

--comprova  fora de línia: 0 si associacio-apps.json, firebase.json, AndroidManifest.xml, build.gradle,
            dist/ i el manifest fusionat del bundle són coherents; 7 si no.
--remot     el ${FITXER_ASSETLINKS} en directe i la Digital Asset Links API de Google (només el Mestre).`;

const llig = (arrel, trossos) => { try { return fs.readFileSync(path.join(arrel, ...trossos), 'utf8'); } catch { return null; } };
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const senseComentarisXml = (xml) => String(xml ?? '').replace(/<!--[\s\S]*?-->/g, '');
const atributs = (etiqueta) => Object.fromEntries([...etiqueta.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)].map(([, nom, valor]) => [nom, valor]));
const ambDosPunts = (hex) => hex.match(/.{2}/g).join(':');

/** Una empremta com la mostra Play Console (32 octets en majúscula amb «:»), o TypeError. */
export function empremtaCanonica(text) {
  const hex = normalitzaEmpremta(String(text ?? '').trim().replace(/^SHA-?256\s*:?\s*/i, ''));
  if (!hex) throw new TypeError('Empremta SHA-256 no vàlida: calen 32 octets en hexadecimal (64 xifres), amb dos punts o sense.');
  return validaEmpremta(ambDosPunts(hex));
}

/**
 * Les empremtes d'una entrada enganxada: una empremta sola, o el fragment «Digital Asset Links JSON» de
 * Play Console (una declaració o una llista), del qual només compten les d'org.socdepoble.app amb la
 * relació handle_all_urls. Sense cap empremta del paquet, TypeError.
 * @returns {string[]} canòniques i sense repetir
 */
export function empremtesDeLEntrada(entrada) {
  const text = String(entrada ?? '').trim();
  if (!/^[[{]/.test(text)) return [empremtaCanonica(text)];
  let json = null;
  try { json = JSON.parse(text); } catch { throw new TypeError('El fragment de Play Console no és JSON vàlid.'); }
  const declaracions = Array.isArray(json) ? json : [json];
  const del = declaracions.filter((d) => d?.target?.namespace === 'android_app' && d.target.package_name === PAQUET_ANDROID
    && Array.isArray(d.relation) && d.relation.includes(RELACIO));
  const empremtes = del.flatMap((d) => (Array.isArray(d.target.sha256_cert_fingerprints) ? d.target.sha256_cert_fingerprints : []));
  if (!empremtes.length) throw new TypeError(`El fragment no porta cap empremta d'${PAQUET_ANDROID} amb ${RELACIO}.`);
  return [...new Set(empremtes.map(empremtaCanonica))];
}

/**
 * La configuració amb les empremtes noves al final (les que ja hi eren no es repetixen). Pura: no toca
 * l'objecte d'entrada; conserva $comentari i l'ordre de les claus. Llança TypeError si passa de
 * MAXIM_EMPREMTES o si el resultat no el validaria el build web.
 * @returns {{ configuracio: object, afegides: string[] }}
 */
export function afegixEmpremtes(configuracio, noves) {
  const copia = JSON.parse(JSON.stringify(configuracio));
  const existents = Array.isArray(copia?.android?.sha256_cert_fingerprints) ? copia.android.sha256_cert_fingerprints : [];
  const afegides = [...new Set(noves)].filter((empremta) => !existents.includes(empremta));
  if (existents.length + afegides.length > MAXIM_EMPREMTES) {
    throw new TypeError(`${CONFIGURACIO} › android.sha256_cert_fingerprints: com a molt ${MAXIM_EMPREMTES} (ja n'hi ha ${existents.length}).`);
  }
  if (copia?.android && typeof copia.android === 'object') copia.android.sha256_cert_fingerprints = [...existents, ...afegides];
  validaConfiguracio(copia);
  return { configuracio: copia, afegides };
}

/** El text del fitxer (JSON amb dos espais i salt final), escrit de colp: temporal al mateix directori i rename. */
export function escriuAtomic(fitxer, text) {
  const temporal = path.join(path.dirname(fitxer), `.${path.basename(fitxer)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(temporal, text, { flag: 'wx' });
    fs.renameSync(temporal, fitxer);
  } catch (error) {
    fs.rmSync(temporal, { force: true });
    throw error;
  }
}

/** El text esperat de .well-known/assetlinks.json per a l'origen canònic, o null sense empremtes. */
export function assetLinksEsperat(configuracio) {
  const declaracions = construeixAssetLinks(configuracio, ORIGEN);
  return declaracions ? serialitza(declaracions) : null;
}

/** L'empremta de la clau de pujada de l'AAB local (keytool -printcert -jarfile), o null si no n'hi ha. */
export function empremtaDePujada(arrel, { certificat = certificatAmbKeytool } = {}) {
  const aab = path.join(arrel, ...AAB);
  if (!fs.existsSync(aab)) return null;
  try {
    const hex = empremtaDeKeytool(certificat(aab));
    return hex ? ambDosPunts(hex) : null;
  } catch {
    return null;
  }
}

function certificatAmbKeytool(aab) {
  const resultat = spawnSync('keytool', ['-printcert', '-jarfile', aab], { encoding: 'utf8', timeout: 20_000 });
  return resultat.status === 0 ? resultat.stdout : '';
}

/** Els eixos que reclama la configuració (ios.camins sense «/*»), sense repetir. */
const eixosDe = (configuracio) => [...new Set((configuracio?.ios?.camins ?? []).map((cami) => cami.replace(/\/\*$/, '')))];

/**
 * Comprovació fora de línia de tota la cadena dels App Links. Pura de lectura.
 * @returns {{ problemes: string[], linies: string[] }}
 */
export function comprova(arrel) {
  const problemes = [];
  const linies = [];
  let configuracio = null;
  try {
    configuracio = llegixConfiguracio(arrel);
    linies.push(`✓ ${CONFIGURACIO} és vàlid (${configuracio.android.sha256_cert_fingerprints.length} empremta/es de Play)`);
  } catch (error) {
    problemes.push(error.message);
  }
  try {
    comprovaHosting(arrel);
    linies.push('✓ firebase.json porta "appAssociation": "NONE"');
  } catch (error) {
    problemes.push(error.message);
  }
  const encesos = Boolean(configuracio?.android.sha256_cert_fingerprints.length);

  const manifest = llig(arrel, MANIFEST);
  if (manifest === null) problemes.push(`falta ${MANIFEST.join('/')}`);
  else {
    const net = senseComentarisXml(manifest);
    const alies = [...net.matchAll(/<activity-alias\b([^>]*)>([\s\S]*?)<\/activity-alias>/g)]
      .filter(([, obertura]) => atributs(obertura)['android:name'] === '.EnllacWeb');
    if (alies.length !== 1) problemes.push('AndroidManifest.xml ha de portar un sol <activity-alias android:name=".EnllacWeb">');
    else {
      const [sencer, obertura, cos] = alies[0];
      const filtre = /<intent-filter\b([^>]*)>/.exec(cos);
      if (atributs(obertura)['android:enabled'] !== MARCADOR) problemes.push(`l'àlies .EnllacWeb ha de portar android:enabled="${MARCADOR}" (mai un valor literal)`);
      if (!filtre || atributs(filtre[1])['android:autoVerify'] !== MARCADOR) problemes.push(`l'intent-filter de .EnllacWeb ha de portar android:autoVerify="${MARCADOR}"`);
      const fora = net.replace(sencer, '');
      if (/android:autoVerify|android:scheme\s*=\s*"https?"|android:host\s*=/.test(fora)) {
        problemes.push('AndroidManifest.xml declara un altre App Link (autoVerify, https o host) fora de l\'àlies .EnllacWeb');
      }
      if (configuracio?.ios) {
        const valors = (atribut) => [...cos.matchAll(new RegExp(`${atribut}\\s*=\\s*"([^"]*)"`, 'g'))].map(([, valor]) => valor);
        const eixos = eixosDe(configuracio);
        if (!isDeepStrictEqual(valors('android:path'), eixos) || !isDeepStrictEqual(valors('android:pathPrefix'), eixos.map((e) => `${e}/`))) {
          problemes.push(`els camins de .EnllacWeb no són els eixos d'${CONFIGURACIO} (${eixos.join(', ')})`);
        }
      }
    }
    if (/android:(?:enabled|autoVerify)="true"/.test(net)) problemes.push('AndroidManifest.xml porta un enabled o un autoVerify literal "true": l\'encén només associacio-apps.gradle');
    if (!problemes.some((p) => p.includes('AndroidManifest') || p.includes('.EnllacWeb'))) linies.push('✓ AndroidManifest.xml: l\'únic App Link és l\'àlies .EnllacWeb, amb els dos marcadors');
  }

  const build = llig(arrel, BUILD_GRADLE);
  const gradle = llig(arrel, GRADLE_ASSOCIACIO);
  const aplica = build !== null && build.split('\n').filter((linia) => linia.trim() === APPLY_GRADLE).length === 1;
  if (!aplica) problemes.push(`${BUILD_GRADLE.join('/')} ha d'aplicar una sola vegada associacio-apps.gradle («${APPLY_GRADLE}»)`);
  if (gradle === null || !gradle.includes("rootProject.file('../scripts/botigues/associacio-apps.json')")
    || !gradle.includes("manifestPlaceholders.put('sdpAppLinks'")) {
    problemes.push(`${GRADLE_ASSOCIACIO.join('/')} ha de llegir ${CONFIGURACIO} i fixar el marcador sdpAppLinks`);
  }
  if (aplica && gradle !== null) linies.push('✓ build.gradle aplica associacio-apps.gradle');

  const dist = llig(arrel, DIST_ASSETLINKS);
  if (configuracio && dist !== null) {
    const esperat = assetLinksEsperat(configuracio);
    if (esperat === null) problemes.push(`${DIST_ASSETLINKS.join('/')} existix sense cap empremta a ${CONFIGURACIO}: torna a fer el build web`);
    else if (dist !== esperat) problemes.push(`${DIST_ASSETLINKS.join('/')} no és l'esperat (sha256 ${sha256(dist).slice(0, 12)}…, n'esperava ${sha256(esperat).slice(0, 12)}…): torna a fer el build web`);
    else linies.push(`✓ ${DIST_ASSETLINKS.join('/')} és l'esperat`);
  }

  const fusionat = llig(arrel, MANIFEST_DEL_BUNDLE);
  if (configuracio && fusionat !== null) {
    const alies = [...senseComentarisXml(fusionat).matchAll(/<activity-alias\b([^>]*)>([\s\S]*?)<\/activity-alias>/g)]
      .filter(([, obertura]) => atributs(obertura)['android:name'] === `${PAQUET_ANDROID}.EnllacWeb`);
    const esperat = encesos ? 'true' : 'false';
    if (alies.length !== 1) problemes.push('el manifest fusionat del bundle no porta l\'àlies .EnllacWeb: torna a compilar l\'AAB');
    else {
      const filtre = /<intent-filter\b([^>]*)>/.exec(alies[0][2]);
      if (atributs(alies[0][1])['android:enabled'] !== esperat || atributs(filtre?.[1] ?? '')['android:autoVerify'] !== esperat) {
        problemes.push(`al manifest fusionat del bundle, .EnllacWeb no està ${encesos ? 'encés' : 'apagat'} com diuen les empremtes: torna a compilar l'AAB`);
      } else linies.push(`✓ manifest fusionat del bundle: .EnllacWeb ${encesos ? 'encés' : 'apagat'}`);
    }
  }
  return { problemes, linies };
}

/**
 * Comprovació en directe (només el Mestre, després del desplegament web). Totes les peticions sense
 * cap dada de la persona; `obte` és el fetch (injectat a les proves).
 * @returns {Promise<{ codi: number, problemes: string[], linies: string[] }>}
 */
export async function comprovaRemot(configuracio, { obte = globalThis.fetch, tempsMs = TEMPS_REMOT_MS } = {}) {
  const problemes = [];
  const linies = [];
  const empremtes = configuracio.android.sha256_cert_fingerprints;
  if (!empremtes.length) return { codi: EIXIDA.ARBRE, problemes: [`${CONFIGURACIO} no porta cap empremta: primer enganxa la de Play`], linies };
  const senyal = () => (typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(tempsMs) : undefined);
  let directe;
  let google;
  try {
    directe = await obte(URL_ASSETLINKS, { method: 'GET', redirect: 'manual', headers: { Accept: 'application/json' }, signal: senyal() });
    google = await obte(URL_DECLARACIONS, { method: 'GET', redirect: 'manual', headers: { Accept: 'application/json' }, signal: senyal() });
  } catch {
    return { codi: EIXIDA.EXTERNA, problemes: ['no s\'ha pogut consultar la xarxa (socdepoble.org o la Digital Asset Links API)'], linies };
  }
  const tipus = String(directe?.headers?.get?.('content-type') ?? '');
  if (directe?.status !== 200) problemes.push(`${URL_ASSETLINKS} ha tornat ${directe?.status ?? 'res'}${directe?.type === 'opaqueredirect' ? ' (redirecció)' : ''}: ha de ser 200 sense redirecció`);
  else if (!/^application\/json\b/i.test(tipus)) problemes.push(`${URL_ASSETLINKS} no es servix com a application/json (${tipus || 'sense Content-Type'})`);
  else {
    let publicat = null;
    try { publicat = JSON.parse(await directe.text()); } catch { publicat = null; }
    if (!isDeepStrictEqual(publicat, construeixAssetLinks(configuracio, ORIGEN))) problemes.push(`${URL_ASSETLINKS} no és el JSON esperat: torna a desplegar el web`);
    else linies.push(`✓ ${URL_ASSETLINKS}: 200, application/json i el JSON esperat`);
  }
  let declaracions = null;
  if (google?.status === 200) {
    try { declaracions = (await google.json())?.statements; } catch { declaracions = null; }
  }
  if (!Array.isArray(declaracions)) problemes.push(`la Digital Asset Links API no ha tornat cap llista de declaracions (${google?.status ?? 'res'})`);
  else {
    const vistes = new Set(declaracions
      .filter((d) => d?.relation === RELACIO && d?.target?.androidApp?.packageName === PAQUET_ANDROID)
      .map((d) => normalitzaEmpremta(d.target.androidApp.certificate?.sha256Fingerprint))
      .filter(Boolean));
    const falten = empremtes.filter((empremta) => !vistes.has(normalitzaEmpremta(empremta)));
    if (falten.length) problemes.push(`Google encara no veu ${falten.length} empremta/es d'${PAQUET_ANDROID} (la memòria cau de Google pot tardar; torna-ho a provar)`);
    else linies.push(`✓ Digital Asset Links API: ${PAQUET_ANDROID} amb ${empremtes.length} empremta/es`);
  }
  return { codi: problemes.length ? EIXIDA.VERIFICACIO : EIXIDA.BE, problemes, linies };
}

const PASSOS = [
  'Passos (el cicle de publicació de sempre):',
  `  1. Comet ${CONFIGURACIO}.`,
  `  2. Build web i desplegament: ${URL_ASSETLINKS} en directe ABANS del build d'Android N+1.`,
  '  3. node scripts/botigues/empremta-play.mjs --remot',
  '  4. Build d\'Android N+1 (l\'àlies .EnllacWeb s\'encén sol) i, al dispositiu:',
  `       adb shell pm verify-app-links --re-verify ${PAQUET_ANDROID}`,
  `       adb shell pm get-app-links ${PAQUET_ANDROID}   → ha de dir «socdepoble.org: verified»`
];

/**
 * L'entrada del script. Torna el codi d'eixida (EIXIDA).
 * @param {string[]} argv
 * @param {{ arrel?: string, obte?: Function, certificat?: (aab: string) => string, eixida?: (text: string) => void, errada?: (text: string) => void }} [opcions]
 */
export async function mainEmpremtaPlay(argv = [], {
  arrel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'),
  obte = globalThis.fetch,
  certificat,
  eixida = (text) => process.stdout.write(text),
  errada = (text) => process.stderr.write(text)
} = {}) {
  const plega = (codi, titol, problemes = []) => {
    errada(`✗ ${titol}\n${problemes.map((p) => `  · ${p}\n`).join('')}`);
    return codi;
  };
  if (argv.length !== 1) return plega(EIXIDA.US, AJUDA);
  const [opcio] = argv;
  if (opcio === '--help' || opcio === '-h') { eixida(`${AJUDA}\n`); return EIXIDA.BE; }

  if (opcio === '--comprova') {
    const { problemes, linies } = comprova(arrel);
    eixida(linies.map((l) => `${l}\n`).join(''));
    return problemes.length ? plega(EIXIDA.ARBRE, 'Els App Links d\'Android no són coherents:', problemes) : EIXIDA.BE;
  }

  let configuracio;
  try { configuracio = llegixConfiguracio(arrel); } catch (error) { return plega(EIXIDA.ARBRE, error.message); }

  if (opcio === '--remot') {
    const { codi, problemes, linies } = await comprovaRemot(configuracio, { obte });
    eixida(linies.map((l) => `${l}\n`).join(''));
    return problemes.length ? plega(codi, 'Els App Links en directe encara no estan a punt:', problemes) : EIXIDA.BE;
  }
  if (opcio.startsWith('--')) return plega(EIXIDA.US, AJUDA);

  let noves;
  try { noves = empremtesDeLEntrada(opcio); } catch (error) { return plega(EIXIDA.US, error.message); }
  const fitxer = path.join(arrel, CONFIGURACIO);
  let afegides;
  try {
    const cru = JSON.parse(fs.readFileSync(fitxer, 'utf8'));
    const resultat = afegixEmpremtes(cru, noves);
    afegides = resultat.afegides;
    if (afegides.length) escriuAtomic(fitxer, `${JSON.stringify(resultat.configuracio, null, 2)}\n`);
    configuracio = llegixConfiguracio(arrel);
  } catch (error) {
    return plega(EIXIDA.ARBRE, error.message);
  }
  eixida(afegides.length
    ? `✓ ${CONFIGURACIO}: afegida/es ${afegides.join(', ')} (${configuracio.android.sha256_cert_fingerprints.length}/${MAXIM_EMPREMTES})\n`
    : `✓ ${CONFIGURACIO}: ja la porta; res a escriure\n`);
  const pujada = empremtaDePujada(arrel, certificat ? { certificat } : {});
  if (pujada && noves.includes(pujada)) {
    errada(`⚠ ${pujada} és l'empremta de la clau de PUJADA de l'AAB local (keytool), no la de signatura de l'app de Play: comprova que l'has copiada de «Certificat de la clau de signatura de l'app».\n`);
  }
  const esperat = assetLinksEsperat(configuracio);
  eixida(`${FITXER_ASSETLINKS} esperat (sha256 ${sha256(esperat)}):\n${esperat}${PASSOS.join('\n')}\n`);
  return EIXIDA.BE;
}

const principal = (() => {
  try { return process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return false; }
})();
if (principal) mainEmpremtaPlay(process.argv.slice(2)).then((codi) => { process.exitCode = codi; });
