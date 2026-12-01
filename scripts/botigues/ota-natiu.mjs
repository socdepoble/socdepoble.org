/**
 * scripts/botigues/ota-natiu.mjs — Onada IDEA-474 (r31) · La guarda de l'OTA autoallotjada al preflight.
 *
 * Si el projecte porta el connector @capawesome/capacitor-live-update, cap pujada (prova interna,
 * prova tancada ni producció) pot eixir si:
 *   · capacitor.config.json no porta plugins.LiveUpdate.publicKey amb una clau pública RSA de 2048
 *     bits en PEM SPKI que el connector natiu sàpiga llegir (clauPublicaRsa). Sense clau, el connector
 *     instal·la qualsevol zip i un JS injectat al WebView en podria fer un paquet persistent (Gauntlet
 *     r31, OTA-03); amb una clau que el natiu no llig, el binari no acceptaria mai cap paquet;
 *   · hi ha capacitor.config.ts o .js, que Capacitor llig abans que el .json (la guarda no els veu);
 *   · autoUpdateStrategy no és 'none', o hi ha opcions del núvol de Capawesome (serverDomain, appId,
 *     defaultChannel): l'OTA de Sóc de Poble és 100 % autoallotjada (T4 §1);
 *   · readyTimeout no és un enter entre 1000 i 60000 ms (sense temps d'espera no hi ha tornada enrere);
 *   · el graf natiu (Swift Package i Gradle) no porta el connector, o el porta sense el package.json.
 * Sense el connector, no diu res. Només llig fitxers del projecte; no imprimix mai cap clau.
 */
import { createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PAQUET_OTA = '@capawesome/capacitor-live-update';
export const MIDA_RSA = 2048;
/* Capacitor llig capacitor.config.ts i .js abans que el .json (@capacitor/cli, loadExtConfig). */
const CONFIGS_QUE_PASSEN_DAVANT = Object.freeze(['capacitor.config.ts', 'capacitor.config.js']);
const OPCIONS_DEL_NUVOL = Object.freeze(['serverDomain', 'appId', 'defaultChannel']);

const llig = (arrel, ...trossos) => {
  try { return fs.readFileSync(path.join(arrel, ...trossos), 'utf8'); } catch { return null; }
};
const jsonDe = (text) => {
  try { return text === null ? null : JSON.parse(text); } catch { return undefined; }
};

/** La clau pública tal com la llegirà el connector natiu (LiveUpdate.swift:848-856, LiveUpdate.java:835-841):
 *  lleva només «-----BEGIN PUBLIC KEY-----», «-----END PUBLIC KEY-----» i els «\n», i el que queda ha de ser
 *  base64 estricte d'un SubjectPublicKeyInfo DER RSA de 2048 bits (iOS crea la clau amb
 *  kSecAttrKeySizeInBits: 2048). PKCS#1, text abans de la capçalera, espais, tabuladors o CRLF: el natiu la
 *  refusaria i el binari no acceptaria cap paquet en tota la seua vida de botiga (Gauntlet r31,
 *  OTA-GUARD-PEM-01 i R31-REL-04). Mai torna el valor. */
export function clauPublicaRsa(pem) {
  if (typeof pem !== 'string' || !pem.includes('-----BEGIN PUBLIC KEY-----') || !pem.includes('-----END PUBLIC KEY-----')) return { valida: false, motiu: 'sense-pem-spki' };
  if (pem.includes('\r')) return { valida: false, motiu: 'crlf' };
  const base64 = pem.replaceAll('-----BEGIN PUBLIC KEY-----', '').replaceAll('-----END PUBLIC KEY-----', '').replaceAll('\n', '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return { valida: false, motiu: 'base64-no-estricte' };
  try {
    const clau = createPublicKey({ key: Buffer.from(base64, 'base64'), format: 'der', type: 'spki' });
    if (clau.asymmetricKeyType !== 'rsa') return { valida: false, motiu: 'no-rsa' };
    const bits = clau.asymmetricKeyDetails?.modulusLength ?? 0;
    return bits === MIDA_RSA ? { valida: true, bits } : { valida: false, motiu: bits < MIDA_RSA ? 'curta' : 'no-2048', bits };
  } catch {
    return { valida: false, motiu: 'il-legible' };
  }
}

export function estatOtaNatiu(arrel) {
  const paquet = jsonDe(llig(arrel, 'package.json'));
  const dependencia = Boolean(paquet && (paquet.dependencies?.[PAQUET_OTA] || paquet.devDependencies?.[PAQUET_OTA]));
  const spm = llig(arrel, 'ios', 'App', 'CapApp-SPM', 'Package.swift') ?? '';
  const gradleSettings = llig(arrel, 'android', 'capacitor.settings.gradle') ?? '';
  const gradleBuild = llig(arrel, 'android', 'app', 'capacitor.build.gradle') ?? '';
  const natiu = {
    ios: spm.includes('path: "../../../node_modules/@capawesome/capacitor-live-update"') && spm.includes('.product(name: "CapawesomeCapacitorLiveUpdate"'),
    android: gradleSettings.includes("include ':capawesome-capacitor-live-update'")
      && gradleSettings.includes("new File('../node_modules/@capawesome/capacitor-live-update/android')")
      && gradleBuild.includes("implementation project(':capawesome-capacitor-live-update')")
  };
  const algunNatiu = natiu.ios || natiu.android || /capawesome/i.test(spm) || /capawesome/i.test(gradleSettings + gradleBuild);
  if (!dependencia && !algunNatiu) return { actiu: false };
  const config = jsonDe(llig(arrel, 'capacitor.config.json'));
  const configsDavant = CONFIGS_QUE_PASSEN_DAVANT.filter((nom) => fs.existsSync(path.join(arrel, nom)));
  const lu = config && typeof config === 'object' ? config.plugins?.LiveUpdate : undefined;
  return {
    actiu: true,
    dependencia,
    natiu,
    configLlegible: config !== undefined && config !== null,
    configsDavant,
    teConfig: Boolean(lu && typeof lu === 'object'),
    estrategia: lu?.autoUpdateStrategy,
    readyTimeout: lu?.readyTimeout,
    nuvol: OPCIONS_DEL_NUVOL.filter((clau) => lu && Object.hasOwn(lu, clau)),
    clau: clauPublicaRsa(lu?.publicKey)
  };
}

export function liniesOtaNatiu(estat, { plataformes = [] } = {}) {
  const linies = [], mal = [];
  if (!estat?.actiu || !plataformes.length) return { linies, mal };
  const bé = (text) => linies.push(`  ✓ ${text}`);
  const roig = (text) => { linies.push(`  ✗ ${text}`); mal.push(text); };
  if (!estat.dependencia) roig(`el projecte natiu porta ${PAQUET_OTA} però package.json no: graf desincronitzat`);
  for (const p of plataformes) {
    if (p === 'ios' || p === 'android') {
      if (estat.natiu[p]) bé(`${p}: el connector OTA és al graf natiu amb la ruta canònica de node_modules`);
      else roig(`${p}: ${PAQUET_OTA} és a package.json però no al graf natiu (${p === 'ios' ? 'ios/App/CapApp-SPM/Package.swift' : 'android/capacitor.settings.gradle i app/capacitor.build.gradle'})`);
    }
  }
  if (estat.configsDavant?.length) roig(`${estat.configsDavant.join(' i ')}: Capacitor el llig abans que capacitor.config.json i la guarda OTA no el pot validar; cal llevar-lo`);
  if (!estat.configLlegible || !estat.teConfig) {
    roig('capacitor.config.json no porta plugins.LiveUpdate: sense configuració, ni temps d\'espera ni clau');
    return { linies, mal };
  }
  if (estat.estrategia === 'none') bé('autoUpdateStrategy = none (cap crida al núvol de Capawesome)');
  else roig(`autoUpdateStrategy ha de ser 'none' (OTA autoallotjada): ara és ${JSON.stringify(estat.estrategia ?? null)}`);
  if (estat.nuvol.length) roig(`opcions del núvol de Capawesome a plugins.LiveUpdate (${estat.nuvol.join(', ')}): l'OTA és autoallotjada`);
  if (Number.isInteger(estat.readyTimeout) && estat.readyTimeout >= 1000 && estat.readyTimeout <= 60000) bé(`readyTimeout = ${estat.readyTimeout} ms (tornada al paquet de sèrie si el nou no confirma)`);
  else roig('readyTimeout ha de ser un enter entre 1000 i 60000 ms: sense temps d\'espera no hi ha tornada enrere');
  if (estat.clau.valida) bé(`publicKey RSA de ${estat.clau.bits} bits en SPKI, llegible pel connector natiu: exigix la signatura del zip`);
  else roig(`plugins.LiveUpdate.publicKey: cal una clau pública RSA de ${MIDA_RSA} bits en PEM SPKI («BEGIN PUBLIC KEY», només LF, base64 estricte) (${estat.clau.motiu}); sense clau, qualsevol JS injectat podria instal·lar un paquet sense signar, i amb una clau que el natiu no llig no s'acceptaria mai cap paquet. La genera el Mestre fora de línia`);
  return { linies, mal };
}
