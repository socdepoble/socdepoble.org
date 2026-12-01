#!/usr/bin/env node
/** A02 / D1 (v1.2.26, Lot C1-0c) · Coherència entre els manifests de privacitat dels SDK enllaçats
 *  i el que declara l'App (PrivacyInfo.xcprivacy + etiqueta App Privacy d'App Store Connect).
 *
 *  DADA de partida (arxiu 1.2.24-29, plutil, 26-11-2026): GoogleSignIn declara PhoneNumber,
 *  OtherDataTypes, DeviceID i OtherUsageData, i la finalitat Analytics per a UserID i OtherDataTypes;
 *  el PrivacyInfo de l'App no en declara cap.
 *
 *  Dues fonts, separades a propòsit (Gauntlet 261126, lent B):
 *   - `scripts/botigues/revisio-privacitat-sdk.json` (versionat): les parelles «Tipus|Finalitat» que
 *     declara el manifest de cada SDK, observades en un arxiu real. És un fet tècnic del codi.
 *   - `<SDP_BUILDS_DIR>/revisio-etiqueta-asc.json` (fora de Git): la revisió humana de l'etiqueta
 *     d'App Store Connect (data AAAA-MM-DD, versió, qui, parelles revisades). Apuntar-la no embruta
 *     l'arbre ni canvia el segell de dist-natiu: no obliga a compilar cap build nou.
 *  Una parella d'un SDK està coberta si el PrivacyInfo de l'App la declara o si la revisió d'ASC la llista.
 *  Abans de compilar, el preflight avisa (intern) o para (producció) si la revisió no cobrix el registre.
 *  Sobre l'IPA, `puja-ios.mjs` compara les parelles reals de cada manifest abans del rebut i de la pujada.
 *  Onada 261201 (build 33, ios_spec pas 7b) · @capawesome/capacitor-live-update enllaça Alamofire i ZIPFoundation
 *  per SPM: tots dos han de tindre entrada al registre. Si el seu manifest encara no s'ha pogut llegir (no són a
 *  node_modules: els resol Xcode), l'entrada diu «pendent» i no porta cap categoria inventada. Cada dependència
 *  SPM d'un connector enllaçat ha de constar a Package.resolved (IOS-07), i sobre l'IPA, si Package.resolved
 *  fixa ZIPFoundation, algun manifest ha de declarar NSPrivacyAccessedAPICategoryFileTimestamp (IOS-06).
 *  Només llig. CLI: node scripts/botigues/privacitat-sdk.mjs --app=CAMI/App.app [--revisio=FITXER] [--produccio] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REGISTRE = ['scripts', 'botigues', 'revisio-privacitat-sdk.json'];
export const NOM_REVISIO_ASC = 'revisio-etiqueta-asc.json';
const PREFIX_TIPUS = 'NSPrivacyCollectedDataType';
const PREFIX_FINALITAT = 'NSPrivacyCollectedDataTypePurpose';
const PARELL = /^[A-Za-z]+\|[A-Za-z]+$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const curt = (valor, prefix) => String(valor ?? '').startsWith(prefix) ? String(valor).slice(prefix.length) : String(valor ?? '');
const parellsValids = (v) => Array.isArray(v) && v.length > 0 && v.every((p) => typeof p === 'string' && PARELL.test(p));

/** SDK que aporten manifest propi i com es detecta que el projecte natiu (SPM) els enllaça. */
const CONNECTOR_OTA = Object.freeze(['node_modules', '@capawesome', 'capacitor-live-update', 'Package.swift']);
const SPM_OTA = /\.package\(\s*name:\s*"CapawesomeCapacitorLiveUpdate"/;
export const SDK_AMB_MANIFEST = Object.freeze([
  Object.freeze({
    sdk: 'GoogleSignIn',
    connector: ['node_modules', '@capgo', 'capacitor-social-login', 'Package.swift'],
    producte: /\.product\(\s*name:\s*"GoogleSignIn"/,
    spm: /\.package\(\s*name:\s*"CapgoCapacitorSocialLogin"/
  }),
  /* Onada 261201 · Les dues dependències SPM de l'OTA (@capawesome/capacitor-live-update 8.10.0). */
  Object.freeze({ sdk: 'Alamofire', connector: CONNECTOR_OTA, producte: /\.product\(\s*name:\s*"Alamofire"/, spm: SPM_OTA }),
  Object.freeze({ sdk: 'ZIPFoundation', connector: CONNECTOR_OTA, producte: /\.product\(\s*name:\s*"ZIPFoundation"/, spm: SPM_OTA })
]);

const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<![:"])\/\/[^\n]*/g, '');
const lligDe = (arrel, trossos) => { try { return fs.readFileSync(path.join(arrel, ...trossos), 'utf8'); } catch { return null; } };

/** Parelles «Tipus|Finalitat» d'un manifest ja convertit a objecte. */
export function parellsDelManifest(manifest) {
  const parells = new Set();
  for (const t of manifest?.NSPrivacyCollectedDataTypes ?? []) {
    const tipus = curt(t?.NSPrivacyCollectedDataType, PREFIX_TIPUS);
    for (const f of t?.NSPrivacyCollectedDataTypePurposes ?? []) parells.add(`${tipus}|${curt(f, PREFIX_FINALITAT)}`);
  }
  return [...parells].sort();
}

/* Una entrada del registre: parelles observades; o cap parella amb «observat» (el manifest no en declara
   cap) o amb «pendent» (encara no s'ha pogut llegir el manifest: cap categoria inventada). */
const textNoBuit = (valor) => typeof valor === 'string' && valor.trim().length > 0;
const entradaValida = (e) => {
  if (!e || typeof e !== 'object' || !Array.isArray(e.parells)) return false;
  if (e.pendent !== undefined) return textNoBuit(e.pendent) && e.parells.length === 0;
  return parellsValids(e.parells) || (e.parells.length === 0 && textNoBuit(e.observat));
};

export function llegixRegistre(arrel) {
  const text = lligDe(arrel, REGISTRE);
  if (text === null) return { registre: null, problema: `${REGISTRE.join('/')} no hi és` };
  try {
    const registre = JSON.parse(text);
    if (registre?.schema !== 'sdp.botigues.privacitat-sdk.v1' || !registre.sdks || typeof registre.sdks !== 'object'
      || Object.values(registre.sdks).some((e) => !entradaValida(e))) throw new Error('esquema');
    return { registre, problema: null };
  } catch { return { registre: null, problema: `${REGISTRE.join('/')} no és un registre sdp.botigues.privacitat-sdk.v1 amb parelles Tipus|Finalitat` }; }
}

/** La revisió humana de l'etiqueta d'ASC, fora de Git. Sense carpeta o sense fitxer: cap revisió. */
export function llegixRevisioAsc(carpeta) {
  if (!carpeta) return { revisio: null, problema: 'sense SDP_BUILDS_DIR no hi ha on llegir la revisió de l\'etiqueta d\'ASC', cami: null };
  const cami = path.join(carpeta, NOM_REVISIO_ASC);
  if (!fs.existsSync(cami)) return { revisio: null, problema: null, cami };
  try {
    const revisio = JSON.parse(fs.readFileSync(cami, 'utf8'));
    if (revisio?.schema !== 'sdp.botigues.revisio-etiqueta-asc.v1' || !revisio.sdks || typeof revisio.sdks !== 'object') throw new Error('esquema');
    return { revisio, problema: null, cami };
  } catch { return { revisio: null, problema: `${NOM_REVISIO_ASC} no és una revisió sdp.botigues.revisio-etiqueta-asc.v1`, cami }; }
}

/** Parelles revisades a ASC per a un SDK; només compten amb data AAAA-MM-DD i parelles vàlides. */
export function parellsRevisats(revisio, sdk) {
  const e = revisio?.sdks?.[sdk];
  return e && typeof e.revisadaEl === 'string' && DATA.test(e.revisadaEl) && parellsValids(e.parells) ? new Set(e.parells) : new Set();
}

/** Abans de compilar: SDK enllaçats que aporten manifest, i si la revisió d'ASC cobrix les seues parelles. */
export function privacitatSdkIos(arrel, { revisio = null } = {}) {
  const spm = lligDe(arrel, ['ios', 'App', 'CapApp-SPM', 'Package.swift']);
  const enllacats = SDK_AMB_MANIFEST.filter((s) => {
    const connector = lligDe(arrel, s.connector);
    return spm !== null && connector !== null && s.spm.test(senseComentaris(spm)) && s.producte.test(senseComentaris(connector));
  }).map((s) => s.sdk);
  if (!enllacats.length) return { enllacats, sdks: [], problema: null };
  const { registre, problema } = llegixRegistre(arrel);
  const sdks = enllacats.map((sdk) => {
    const entrada = registre?.sdks?.[sdk];
    const parells = Array.isArray(entrada?.parells) ? entrada.parells : [];
    const revisats = parellsRevisats(revisio, sdk);
    return { sdk, registrat: Boolean(entrada), pendent: textNoBuit(entrada?.pendent) ? entrada.pendent : null, parells,
      faltenARevisio: parells.filter((p) => !revisats.has(p)) };
  });
  return { enllacats, sdks, problema };
}

export function liniesPrivacitatSdk(estat, { plataformes = [], produccio = false, problemaRevisio = null } = {}) {
  const linies = [], mal = [];
  if (!plataformes.includes('ios') || !estat?.enllacats?.length) return { linies, mal };
  const errada = (text) => { linies.push(`  ✗ ${text}`); mal.push(text); };
  const avis = (text) => linies.push(`  ! ${text}`);
  if (estat.problema) { errada(`${estat.problema}: els SDK ${estat.enllacats.join(', ')} aporten manifest de privacitat propi (A02)`); return { linies, mal }; }
  if (problemaRevisio) (produccio ? errada : avis)(`${problemaRevisio} (A02)`);
  const on = `${NOM_REVISIO_ASC} de SDP_BUILDS_DIR (fora de Git: no canvia el binari)`;
  for (const s of estat.sdks) {
    if (!s.registrat) errada(`${s.sdk} s'enllaça i aporta manifest de privacitat, però no té parelles a ${REGISTRE.join('/')} (A02)`);
    else if (s.pendent) (produccio ? errada : avis)(`${s.sdk}: ${REGISTRE.join('/')} el té «${s.pendent}»; llig el seu PrivacyInfo de l'arxiu amb node scripts/botigues/privacitat-sdk.mjs --app=CAMI/App.app i apunta'n les parelles (o «observat» sense cap); puja-ios contrasta igualment els manifests reals de l'IPA (A02)`);
    else if (!s.parells.length) linies.push(`  ✓ ${s.sdk}: el seu manifest no declara cap dada recollida (observat)`);
    else if (!s.faltenARevisio.length) linies.push(`  ✓ ${s.sdk}: les ${s.parells.length} parelles del seu manifest consten revisades a l'etiqueta App Privacy d'App Store Connect`);
    else (produccio ? errada : avis)(`${s.sdk}: l'etiqueta App Privacy d'App Store Connect no consta revisada per a ${s.faltenARevisio.length} de ${s.parells.length} parelles; el Mestre la revisa i ho apunta a ${on} (A02)`);
  }
  return { linies, mal };
}

/* ───────────── Onada 261201 (IOS-07) · Dependències SPM fixades ─────────────
   Xcode resol a l'hora d'arxivar les dependències per URL dels connectors (p. ex. Alamofire 5.x i
   ZIPFoundation 0.9.x de l'OTA): sense pin a Package.resolved, el build no és reproduïble i la cadena de
   subministrament entra pel codi que descomprimix l'OTA. Una dependència que només s'usa amb un trait
   (`condition: .when(traits: …)`, apagat si CapApp-SPM no l'encén) no s'exigix: es diu. */
export const PACKAGE_RESOLVED = Object.freeze(['ios', 'App', 'App.xcodeproj', 'project.xcworkspace', 'xcshareddata', 'swiftpm', 'Package.resolved']);
const CAP_APP_SPM = Object.freeze(['ios', 'App', 'CapApp-SPM']);
const urlNormalitzada = (url) => String(url ?? '').trim().toLowerCase().replace(/\/+$/, '').replace(/\.git$/, '');
const identitatDe = (url) => urlNormalitzada(url).split('/').at(-1);
/* Un .product( … ) amb, com a molt, un nivell de parèntesis dins (el de condition: .when(…)). */
const PRODUCTE_SPM = /\.product\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;

/** Els connectors de CapApp-SPM i les seues dependències SPM per URL contrastades amb Package.resolved. Només llig. */
export function dependenciesSpmIos(arrel) {
  const spm = lligDe(arrel, [...CAP_APP_SPM, 'Package.swift']);
  const buit = { connectors: [], absents: [], falten: [], condicionals: [], requerides: 0, resolt: null };
  if (spm === null) return buit;
  const connectors = [...senseComentaris(spm).matchAll(/\.package\(\s*name:\s*"([^"]+)"\s*,\s*path:\s*"([^"]+)"\s*\)/g)].map(([, nom, rel]) => ({ nom, rel }));
  if (!connectors.length) return buit;
  const text = lligDe(arrel, PACKAGE_RESOLVED);
  let pins = null;
  try {
    const resolt = JSON.parse(text ?? 'null');
    const llista = Array.isArray(resolt?.pins) ? resolt.pins : resolt?.object?.pins;
    pins = Array.isArray(llista) ? new Set(llista.map((pin) => urlNormalitzada(pin?.location ?? pin?.repositoryURL)).filter(Boolean)) : null;
  } catch { pins = null; }
  const absents = [];
  const falten = [];
  const condicionals = [];
  let requerides = 0;
  for (const { nom, rel } of connectors) {
    const manifest = lligDe(path.resolve(arrel, ...CAP_APP_SPM, rel), ['Package.swift']);
    if (manifest === null) { absents.push({ connector: nom, rel }); continue; }
    const codi = senseComentaris(manifest);
    const productes = [...codi.matchAll(PRODUCTE_SPM)].map(([, cos]) => ({
      paquet: /package:\s*"([^"]+)"/.exec(cos)?.[1]?.toLowerCase() ?? null,
      condicional: /condition:\s*\.when\(\s*traits:/.test(cos)
    }));
    for (const [, url] of codi.matchAll(/\.package\(\s*url:\s*"([^"]+)"/g)) {
      const usos = productes.filter((producte) => producte.paquet === identitatDe(url));
      if (usos.length && usos.every((us) => us.condicional)) { condicionals.push({ connector: nom, paquet: identitatDe(url) }); continue; }
      requerides += 1;
      if (!pins?.has(urlNormalitzada(url))) falten.push({ connector: nom, paquet: identitatDe(url) });
    }
  }
  return { connectors: connectors.map(({ nom }) => nom), absents, falten, condicionals, requerides, resolt: pins !== null };
}

/** Les línies de les dependències SPM (només amb iOS). Pura. */
export function liniesDependenciesSpm(estat, { plataformes = [] } = {}) {
  const linies = [], mal = [];
  if (!plataformes.includes('ios') || !estat?.connectors?.length) return { linies, mal };
  const errada = (text) => { linies.push(`  ✗ ${text}`); mal.push(text); };
  const on = PACKAGE_RESOLVED.join('/');
  for (const { connector, rel } of estat.absents) errada(`${connector}: ios/App/CapApp-SPM/Package.swift l'enllaça des de ${rel}, però no hi ha cap Package.swift (npm ci i npx cap sync ios)`);
  if (estat.requerides && !estat.resolt) errada(`${on} no hi és o no es llig: cap dependència SPM dels connectors no té versió fixada (IOS-07)`);
  else if (estat.falten.length) {
    errada(`${estat.falten.length} dependència(es) SPM dels connectors enllaçats no consten a ${on} (${estat.falten.map((f) => `${f.paquet} de ${f.connector}`).join(', ')}): Xcode les resoldria a l'hora d'arxivar, sense versió fixada; resol els paquets una vegada i comet Package.resolved (IOS-07)`);
  }
  for (const { connector, paquet } of estat.condicionals) linies.push(`  ! ${paquet} (de ${connector}) només s'usa amb un trait de SwiftPM: si CapApp-SPM no l'encén no s'enllaça, i no s'exigix a Package.resolved`);
  if (!mal.length) linies.push(`  ✓ les ${estat.requerides} dependències SPM dels ${estat.connectors.length} connectors enllaçats consten a ${on}`);
  return { linies, mal };
}

/** Converteix un .xcprivacy (plist XML o binari) a objecte amb plutil (macOS). */
export function llegixManifest(cami) {
  return JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', '--', cami], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }));
}

/** El nom de l'SDK a partir del camí dins de l'App.app (SPM, CocoaPods, frameworks i extensions). */
export function nomDeLSdk(rel) {
  const trossos = rel.split(/[\\/]/);
  if (trossos.length === 1) return null;
  const contenidor = ['Frameworks', 'PlugIns'].includes(trossos[0]) && trossos.length > 2 ? trossos[1] : trossos[0];
  const base = contenidor.replace(/\.(bundle|framework|appex)$/, '');
  const parts = base.split('_');
  // SPM: «Paquet_Producte.bundle» → Producte. CocoaPods: «Pod_Privacy.bundle» o «PodPrivacy.bundle» → Pod.
  if (parts.length > 1 && parts.at(-1) === 'Privacy') return parts.slice(0, -1).join('_');
  return parts.at(-1).replace(/Privacy$/, '') || base;
}

/** Manifests d'una App.app: el de l'App (a l'arrel) i els dels SDK (bundles, frameworks i extensions). */
export function manifestsDeLApp(app, { llegix = llegixManifest } = {}) {
  const trobats = [];
  const camina = (dir) => {
    for (const nom of fs.readdirSync(dir).sort()) {
      const cami = path.join(dir, nom), estat = fs.lstatSync(cami);
      if (estat.isSymbolicLink()) continue;
      if (estat.isDirectory()) camina(cami);
      else if (nom === 'PrivacyInfo.xcprivacy') trobats.push(cami);
    }
  };
  camina(app);
  return trobats.map((cami) => {
    const rel = path.relative(app, cami);
    const manifest = llegix(cami);
    return { rel, sdk: nomDeLSdk(rel), parells: parellsDelManifest(manifest), apis: apisDelManifest(manifest) };
  });
}

/** Les categories d'API amb motiu (NSPrivacyAccessedAPITypes) d'un manifest ja convertit a objecte. */
export function apisDelManifest(manifest) {
  const tipus = (manifest?.NSPrivacyAccessedAPITypes ?? []).map((api) => api?.NSPrivacyAccessedAPIType).filter((t) => typeof t === 'string');
  return [...new Set(tipus)].sort();
}

/* IOS-06 · ZIPFoundation llig dates de fitxer (FileManager.attributesOfItem): una API amb motiu. Si
   Package.resolved la fixa, algun manifest de l'app (el del bundle de ZIPFoundation o el de l'App) ha de
   declarar la categoria; si no, App Store Connect avisaria amb ITMS-91053. */
export const API_DATA_DE_FITXER = 'NSPrivacyAccessedAPICategoryFileTimestamp';
export function fixaZipFoundation(arrel) {
  try {
    const resolt = JSON.parse(lligDe(arrel, PACKAGE_RESOLVED) ?? 'null');
    const pins = Array.isArray(resolt?.pins) ? resolt.pins : (resolt?.object?.pins ?? []);
    return pins.some((pin) => identitatDe(pin?.location ?? pin?.repositoryURL) === 'zipfoundation');
  } catch { return false; }
}
/** El motiu, si Package.resolved fixa ZIPFoundation i cap manifest de l'app no declara FileTimestamp; si no, null. Pura. */
export function problemaDataDeFitxer(manifests, { zipFoundation = false } = {}) {
  if (!zipFoundation) return null;
  const declarat = manifests.some((m) => (m.sdk === null || /^zipfoundation$/i.test(m.sdk)) && (m.apis ?? []).includes(API_DATA_DE_FITXER));
  return declarat ? null : `Package.resolved fixa ZIPFoundation, que llig dates de fitxer, i ni el seu manifest ni el PrivacyInfo de l'App declaren ${API_DATA_DE_FITXER} (ITMS-91053; IOS-06)`;
}

/** Parelles dels SDK que ni l'App ni la revisió d'ASC cobrixen. */
export function cobertura(manifests, { registre = null, revisio = null } = {}) {
  const app = new Set(manifests.find((m) => m.sdk === null)?.parells ?? []);
  const noCobertes = [];
  for (const m of manifests.filter((x) => x.sdk !== null)) {
    const revisats = parellsRevisats(revisio, m.sdk);
    for (const p of m.parells) if (!app.has(p) && !revisats.has(p)) noCobertes.push({ sdk: m.sdk, parell: p, registrat: Boolean(registre?.sdks?.[m.sdk]?.parells?.includes(p)) });
  }
  return { app: [...app], sdks: manifests.filter((x) => x.sdk !== null && x.parells.length).map((x) => ({ sdk: x.sdk, parells: x.parells })), noCobertes };
}

/** La decisió de puja-ios sobre l'App de l'IPA: línies per a stdout i, si cal parar, el motiu. */
export function comprovaPrivacitatIpa({ app, arrel, carpetaBuilds, produccio = false, llegix = llegixManifest }) {
  let manifests;
  try { manifests = manifestsDeLApp(app, { llegix }); }
  catch (e) {
    const motiu = `no s'han pogut llegir els manifests de privacitat (PrivacyInfo.xcprivacy) de l'app de l'IPA: ${String(e.message).split('\n')[0]}`;
    return produccio ? { linies: [], atura: `${motiu} (A02)` } : { linies: [`  ! ${motiu} (A02)`], atura: null };
  }
  const { registre } = llegixRegistre(arrel);
  const { revisio, problema } = llegixRevisioAsc(carpetaBuilds);
  const r = cobertura(manifests, { registre, revisio });
  /* Onada 261201 (IOS-06) · La data de fitxer de ZIPFoundation, a banda de la cobertura de l'etiqueta. */
  const dataDeFitxer = problemaDataDeFitxer(manifests, { zipFoundation: fixaZipFoundation(arrel) });
  if (!r.noCobertes.length && !dataDeFitxer) return { linies: [`✓ privacitat: les parelles dels ${r.sdks.length} SDK amb dades estan cobertes (A02)`], atura: null };
  const detall = r.noCobertes.map((n) => `${n.sdk} ${n.parell}`).join(', ');
  const on = `${NOM_REVISIO_ASC} de SDP_BUILDS_DIR, fora de Git`;
  const etiqueta = r.noCobertes.length ? `l'etiqueta App Privacy d'ASC no consta revisada per a ${detall}: el Mestre la revisa i ho apunta a ${on} (A02)${problema ? `; ${problema}` : ''}` : null;
  if (produccio) return { linies: [], atura: [etiqueta, dataDeFitxer].filter(Boolean).join('; ') };
  return { linies: [
    ...(etiqueta ? [`  ! privacitat dels SDK sense revisió d'ASC: ${detall} (A02; a producció no es puja)`] : [`✓ privacitat: les parelles dels ${r.sdks.length} SDK amb dades estan cobertes (A02)`]),
    ...(dataDeFitxer ? [`  ! ${dataDeFitxer} (a producció no es puja)`] : [])
  ], atura: null };
}

function main(argv) {
  const opcio = (nom) => argv.find((a) => a.startsWith(`--${nom}=`))?.slice(nom.length + 3);
  const app = opcio('app');
  if (!app || !fs.existsSync(app)) { process.stderr.write('Ús: node scripts/botigues/privacitat-sdk.mjs --app=CAMI/App.app [--revisio=FITXER] [--produccio] [--json]\n'); return 2; }
  const arrel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const { registre, problema } = llegixRegistre(arrel);
  const fitxerRevisio = opcio('revisio');
  const { revisio, problema: problemaRevisio } = fitxerRevisio ? llegixRevisioAsc(path.dirname(fitxerRevisio)) : { revisio: null, problema: null };
  const r = cobertura(manifestsDeLApp(app), { registre, revisio });
  if (argv.includes('--json')) process.stdout.write(`${JSON.stringify({ ...r, problemaRegistre: problema, problemaRevisio }, null, 2)}\n`);
  else {
    for (const s of r.sdks) process.stdout.write(`${s.sdk}: ${s.parells.join(', ')}\n`);
    for (const n of r.noCobertes) process.stdout.write(`  ${argv.includes('--produccio') ? '✗' : '!'} ${n.sdk} ${n.parell}: ni el PrivacyInfo de l'App ni la revisió d'ASC la cobrixen\n`);
    if (!r.noCobertes.length) process.stdout.write('✓ totes les parelles dels SDK estan cobertes\n');
  }
  return r.noCobertes.length && argv.includes('--produccio') ? 1 : 0;
}

const principal = (() => { try { return process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return false; } })();
if (principal) process.exitCode = main(process.argv.slice(2));
