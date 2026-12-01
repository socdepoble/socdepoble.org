#!/usr/bin/env node
/**
 * tooling/ota/cerimonia-claus.mjs — Onada 261201_1533 (mòbils al 100 %, build 33 OTA) · La cerimònia de claus de
 * l'OTA autoallotjada. NOMÉS l'executa el Mestre, fora de línia i en un terminal: és l'única peça del sistema que
 * crea, obri o usa una clau privada de l'OTA (el publicador, scripts/botigues/ota-publica.mjs, no en toca cap).
 *
 *   genera-rsa --sortida DIR
 *       La clau RSA del binari (generació GENERACIO_RSA_OTA): EXACTAMENT 2048 bits i e = 65537, perquè el natiu
 *       d'iOS la crea amb kSecAttrKeySizeInBits 2048 (LiveUpdate.swift isSignatureValid). La pública es valida amb
 *       clauPublicaRsa (scripts/botigues/ota-natiu.mjs), la mateixa guarda del preflight.
 *   genera-manifest --alg ecdsa-p256-sha256|ed25519 --sortida DIR [--canals alpha,prod] [--fins ISO]
 *       Una clau del manifest v2 (P-256 o Ed25519) i el seu registre per a CONFIANCA_MANIFEST.
 *   signa-zip --lot DIR --clau FITXER
 *       RSASSA-PKCS1-v1_5/SHA-256 sobre els octets de bundle.zip, en base64 canònic (bundle.zip.sig.b64).
 *   signa-manifest --lot DIR --clau FITXER --alg ecdsa-p256-sha256|ed25519
 *       Omple alg, key_id i native_sig_rsa_sha256 i signa nativeSigningBytes: P-256 en IEEE-P1363 (64 octets) o
 *       Ed25519; la signatura va en base64url de 86 caràcters. Es verifica amb verifyNativeManifest abans d'escriure.
 *   empremta --pem FITXER
 *       El sha256 del DER SPKI d'una clau pública RSA-2048.
 *
 * Regles: la frase de pas es llig NOMÉS del terminal (TTY) i sense eco, mai d'argv, de l'entorn ni d'una canonada
 * (les proves la passen per un flux injectat, només des del codi); com a mínim MINIM_FRASE caràcters. Les privades
 * són PKCS#8 xifrades amb aes-256-cbc, en mode 0600, dins d'una carpeta 0700; cap sortida ni cap clau dins d'un
 * arbre git, i mai se sobreescriu cap fitxer ('wx'). Abans i després de cada signatura es torna a calcular el
 * SHA-256 i el SHA-512 del zip (cadena de custòdia del publicador; el telèfon només verifica la RSA-SHA256 nativa).
 * Imprimix NOMÉS material públic: la clau pública, l'empremta i els fragments per a capacitor.config.json
 * (plugins.LiveUpdate.publicKey) i src/natiu/otaPolitica.js (EMPREMTA_SPKI_RSA i CONFIANCA_MANIFEST). Cap xarxa.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EIXIDA, analitzaArguments } from '../../scripts/botigues/entorn.mjs';
import { clauPublicaRsa } from '../../scripts/botigues/ota-natiu.mjs';
import {
  ErrorOta, FITXERS_LOT, PERFILS_MANIFEST, atura, custodiaDelLot, escriuNou, exigixForaDeGit, isoCanonica, llegixFitxer,
  lotExistent, sha256
} from '../../scripts/botigues/ota-publica.mjs';
import { NATIVE_PROFILE, NATIVE_SCHEMA, nativeSigningBytes, verifyNativeManifest } from './ota-capawesome.mjs';
import { DEFAULT_ALGORITHMS, canonicalJson } from './ota-manifest.mjs';
import { verifyNativeReleaseArtifact } from './verify-native-release-artifact.mjs';
import {
  BYTES_SIGNATURA_RSA_OTA, CANALS_OTA, GENERACIO_RSA_OTA, MIDA_MAXIMA_PAQUET_OTA, ORIGENS_PAQUET_OTA
} from '../../src/natiu/otaPolitica.js';

export const MINIM_FRASE = 20;
export const BITS_RSA = 2048;
export const ESQUEMA_EMPREMTA = 'sdp.ota-empremta-rsa.v1';
export const ESQUEMA_REBUT_SIGNATURA = 'sdp.ota-rebut-signatura.v1';
/** Un any després, com a mínim: un manifest viu 90 dies i la clau l'ha de cobrir 30 dies més (Gauntlet OTA-A14). */
export const DIES_MINIMS_CLAU_MANIFEST = 180;
export const ANYS_PER_DEFECTE_CLAU_MANIFEST = 5;
export const ALGS_MANIFEST = Object.freeze({
  'ecdsa-p256-sha256': Object.freeze({ curt: 'p256', tipus: 'ec', crua: 65 }),
  ed25519: Object.freeze({ curt: 'ed25519', tipus: 'ed25519', crua: 32 })
});
export const FITXERS_CLAUS = Object.freeze({
  rsaPrivada: `ota-rsa-${GENERACIO_RSA_OTA}.privada.pem`,
  rsaPublica: `ota-rsa-${GENERACIO_RSA_OTA}.publica.pem`,
  empremta: 'empremta.json',
  manifestPrivada: (alg) => `ota-manifest-${ALGS_MANIFEST[alg].curt}.privada.pem`,
  manifestClau: (alg) => `ota-manifest-${ALGS_MANIFEST[alg].curt}.clau.json`
});
const DIA_MS = 86_400_000;
const SUBORDRES = Object.freeze({
  'genera-rsa': Object.freeze({ obligatories: ['sortida'], opcionals: [], frase: true }),
  'genera-manifest': Object.freeze({ obligatories: ['alg', 'sortida'], opcionals: ['canals', 'fins'], frase: true }),
  'signa-zip': Object.freeze({ obligatories: ['lot', 'clau'], opcionals: [], frase: true }),
  'signa-manifest': Object.freeze({ obligatories: ['lot', 'clau', 'alg'], opcionals: [], frase: true }),
  empremta: Object.freeze({ obligatories: ['pem'], opcionals: [], frase: false })
});
const ADMESES = Object.freeze({ sortida: true, alg: true, canals: true, fins: true, lot: true, clau: true, pem: true });
export const US_CERIMONIA = 'Ús: node tooling/ota/cerimonia-claus.mjs genera-rsa --sortida DIR | genera-manifest --alg ecdsa-p256-sha256|ed25519 --sortida DIR [--canals alpha,prod] [--fins AAAA-MM-DDTHH:MM:SS.sssZ] | signa-zip --lot DIR --clau FITXER | signa-manifest --lot DIR --clau FITXER --alg ecdsa-p256-sha256|ed25519 | empremta --pem FITXER (la frase de pas, només pel terminal i sense eco)';
const json = (valor) => `${JSON.stringify(valor, null, 2)}\n`;

/* ─────────────────────────── La frase de pas ─────────────────────────── */

/**
 * Llig línies d'un flux. En un TTY el posa en mode cru: cap eco, Retrocés esborra i Ctrl-C o Ctrl-D cancel·len.
 * Fora d'un TTY només el fan servir les proves (main no l'accepta de process.stdin si no és un terminal).
 */
export function lectorDeLinies(entrada) {
  const cru = entrada.isTTY === true && typeof entrada.setRawMode === 'function';
  const linies = [];
  const pendents = [];
  let tampo = '';
  let anteriorRetorn = false;
  let final = null;
  const despatxa = () => {
    while (pendents.length && (linies.length || final)) {
      const { resol, rebutja } = pendents.shift();
      if (linies.length) resol(linies.shift());
      else rebutja(final);
    }
  };
  const dades = (tros) => {
    for (const c of String(tros)) {
      if (c === '\u0003' || c === '\u0004') { final = new ErrorOta(EIXIDA.US, 'cerimònia cancel·lada: no s\'ha escrit res'); break; }
      if (c === '\r' || c === '\n') {
        if (c === '\n' && anteriorRetorn) { anteriorRetorn = false; continue; }
        anteriorRetorn = c === '\r';
        linies.push(tampo);
        tampo = '';
        continue;
      }
      anteriorRetorn = false;
      if (c === '\u007f' || c === '\b') { tampo = [...tampo].slice(0, -1).join(''); continue; }
      tampo += c;
    }
    despatxa();
  };
  const acaba = () => { final ??= new ErrorOta(EIXIDA.US, 'l\'entrada s\'ha tancat abans de la frase de pas'); despatxa(); };
  const falla = () => { final ??= new ErrorOta(EIXIDA.US, 'l\'entrada de la frase de pas ha fallat'); despatxa(); };
  if (cru) entrada.setRawMode(true);
  entrada.setEncoding?.('utf8');
  entrada.on('data', dades);
  entrada.on('end', acaba);
  entrada.on('error', falla);
  entrada.resume?.();
  return {
    seguent: () => new Promise((resol, rebutja) => { pendents.push({ resol, rebutja }); despatxa(); }),
    tanca: () => {
      entrada.off('data', dades);
      entrada.off('end', acaba);
      entrada.off('error', falla);
      if (cru) entrada.setRawMode(false);
      entrada.pause?.();
    }
  };
}

function contextDeFrase({ entrada, errors }) {
  let lector = null;
  return {
    async frase({ nova = false } = {}) {
      lector ??= lectorDeLinies(entrada);
      errors.write(nova ? `Frase de pas nova (${MINIM_FRASE} caràcters com a mínim; no es mostra): ` : 'Frase de pas (no es mostra): ');
      const primera = await lector.seguent();
      errors.write('\n');
      if (!nova) return primera;
      if ([...primera].length < MINIM_FRASE) atura(EIXIDA.US, `la frase de pas ha de tindre ${MINIM_FRASE} caràcters com a mínim: no s'ha escrit res`);
      errors.write('Repetix-la: ');
      const segona = await lector.seguent();
      errors.write('\n');
      if (segona !== primera) atura(EIXIDA.US, 'les dues frases de pas no casen: no s\'ha escrit res');
      return primera;
    },
    tanca() { lector?.tanca(); }
  };
}

/* ─────────────────────────── Peces pures (les proves les usen) ─────────────────────────── */

/** La clau pública en brut del manifest: P-256 com a punt SEC1 sense comprimir (04‖x‖y) i Ed25519 com els 32 octets,
 *  en base64url sense farciment, la forma que importa el client (DEFAULT_ALGORITHMS de tooling/ota/ota-manifest.mjs). */
export function publicaCrua(clauPublica, alg) {
  const forma = ALGS_MANIFEST[alg];
  if (!forma || clauPublica?.asymmetricKeyType !== forma.tipus
    || (forma.tipus === 'ec' && clauPublica.asymmetricKeyDetails?.namedCurve !== 'prime256v1')) atura(EIXIDA.VERIFICACIO, `la clau no és ${alg}`);
  const jwk = clauPublica.export({ format: 'jwk' });
  const crua = forma.tipus === 'ec'
    ? Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])
    : Buffer.from(jwk.x, 'base64url');
  if (crua.length !== forma.crua) atura(EIXIDA.VERIFICACIO, `la clau pública ${alg} no fa ${forma.crua} octets`);
  return crua.toString('base64url');
}

/** key_id determinista: la mateixa clau dona sempre el mateix identificador, i signa-manifest el deriva de la privada. */
export const idDeClau = (alg, crua) => `sdp-${ALGS_MANIFEST[alg].curt}-${sha256(Buffer.from(crua, 'base64url')).slice(0, 16)}`;

/** RSASSA-PKCS1-v1_5/SHA-256 dels octets del zip, en base64 canònic (amb farciment), la que espera el natiu. */
export function signaturaZipRsa(zip, clauPrivada) {
  if (clauPrivada?.asymmetricKeyType !== 'rsa' || clauPrivada.asymmetricKeyDetails?.modulusLength !== BITS_RSA) atura(EIXIDA.VERIFICACIO, `la clau del zip ha de ser RSA de ${BITS_RSA} bits`);
  return crypto.sign('sha256', zip, { key: clauPrivada, padding: crypto.constants.RSA_PKCS1_PADDING }).toString('base64');
}

/** El manifest v2 signat a partir de l'esborrany del lot i de la signatura RSA del zip, verificat abans de tornar-lo. */
export async function manifestSignat({ esborrany, signaturaZip, clauPrivada, alg, araMs }) {
  const crua = publicaCrua(crypto.createPublicKey(clauPrivada), alg);
  const key_id = idDeClau(alg, crua);
  const senseSignatura = { ...esborrany, alg, key_id, native_sig_rsa_sha256: signaturaZip };
  const dades = nativeSigningBytes(senseSignatura);
  const signatura = (alg === 'ed25519' ? crypto.sign(null, dades, clauPrivada) : crypto.sign('sha256', dades, { key: clauPrivada, dsaEncoding: 'ieee-p1363' })).toString('base64url');
  if (!/^[A-Za-z0-9_-]{86}$/.test(signatura)) atura(EIXIDA.VERIFICACIO, 'la signatura del manifest no fa 64 octets');
  const wire = canonicalJson({ ...senseSignatura, signature: signatura });
  /* Autoprova amb un registre d'esta mateixa clau: la verificació contra CONFIANCA_MANIFEST del codi la fa verifica. */
  const registre = { key_id, alg, public_key: crua, status: 'active', channels: [esborrany.channel], notBeforeMs: Date.parse(esborrany.released_at), notAfterMs: Date.parse(esborrany.not_after) };
  try {
    await verifyNativeManifest(wire, {
      expectedSchema: NATIVE_SCHEMA, nativeProfile: NATIVE_PROFILE, expectedAlg: alg, nativeKeySpkiSha256: esborrany.native_key_spki_sha256,
      nativeRsaSignatureBytes: BYTES_SIGNATURA_RSA_OTA, nativeBuild: esborrany.max_native_build, nativeVersion: esborrany.max_native_version,
      highestBuildSeq: esborrany.build_seq - 1, nowMs: araMs, maxBundleBytes: MIDA_MAXIMA_PAQUET_OTA, allowedOrigins: [...ORIGENS_PAQUET_OTA], channel: esborrany.channel
    }, { keys: [registre], revokedKeyIds: [] });
  } catch (error) {
    atura(EIXIDA.VERIFICACIO, `el manifest signat no verifica (${error?.code ?? 'error'}): no s'escriu`);
  }
  return { wire, key_id, public_key: crua };
}

/* ─────────────────────────── Disc ─────────────────────────── */

/** La carpeta de les claus: fora de git, real (no un enllaç), 0700 i del mateix usuari. Si no hi és, la crea. */
function carpetaDeClaus(cami, { crea }) {
  exigixForaDeGit(cami, 'la carpeta de les claus');
  let fitxa = null;
  try { fitxa = fs.lstatSync(cami); } catch { /* nova */ }
  if (!fitxa && crea) {
    fs.mkdirSync(path.dirname(cami), { recursive: true });
    fs.mkdirSync(cami, { mode: 0o700 });
    fs.chmodSync(cami, 0o700);
    fitxa = fs.lstatSync(cami);
  }
  if (!fitxa) return cami;
  if (fitxa.isSymbolicLink() || !fitxa.isDirectory()) atura(EIXIDA.US, `${cami} no és una carpeta real`);
  if ((fitxa.mode & 0o077) !== 0) atura(EIXIDA.ARBRE, `${cami} és llegible per al grup o els altres: la carpeta de les claus ha de ser 0700`);
  if (typeof process.getuid === 'function' && fitxa.uid !== process.getuid()) atura(EIXIDA.ARBRE, `${cami} no és de l'usuari que fa la cerimònia`);
  const real = fs.realpathSync(cami);
  exigixForaDeGit(real, 'la carpeta de les claus');
  return real;
}

const capNou = (...camins) => {
  const presents = camins.filter((cami) => { try { fs.lstatSync(cami); return true; } catch { return false; } });
  if (presents.length) atura(EIXIDA.ARBRE, 'no se sobreescriu cap fitxer de la cerimònia', presents);
};

function escriuPrivada(cami, pem) {
  escriuNou(cami, pem, 0o600);
  if ((fs.statSync(cami).mode & 0o777) !== 0o600) atura(EIXIDA.ARBRE, `${cami} no ha quedat en mode 0600`);
}

/** Obri una privada PKCS#8 xifrada (mai una en clar) amb la frase de pas del terminal. */
async function obriPrivada(cami, context, tipus) {
  exigixForaDeGit(cami, 'la clau privada');
  const fitxa = fs.lstatSync(cami, { throwIfNoEntry: false });
  if (!fitxa) atura(EIXIDA.FALTA, `${cami} no hi és`);
  if (fitxa.isSymbolicLink() || !fitxa.isFile()) atura(EIXIDA.ARBRE, `${cami} no és un fitxer regular`);
  if ((fitxa.mode & 0o077) !== 0) atura(EIXIDA.ARBRE, `${cami} és llegible per al grup o els altres: una privada va en 0600`);
  const pem = llegixFitxer(cami, 64 * 1024, path.basename(cami)).toString('utf8');
  if (!pem.startsWith('-----BEGIN ENCRYPTED PRIVATE KEY-----\n')) atura(EIXIDA.ARBRE, `${path.basename(cami)} no és una PKCS#8 xifrada («ENCRYPTED PRIVATE KEY»): la cerimònia no usa mai una clau en clar`);
  const frase = await context.frase();
  let clau;
  try { clau = crypto.createPrivateKey({ key: pem, format: 'pem', passphrase: frase }); } catch {
    atura(EIXIDA.VERIFICACIO, 'la frase de pas no obri la clau (o la clau no és vàlida)');
  }
  if (clau.asymmetricKeyType !== tipus) atura(EIXIDA.VERIFICACIO, `${path.basename(cami)} no és una clau ${tipus}`);
  return clau;
}

const xifrada = (clauPrivada, frase) => clauPrivada.export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: frase });

/* ─────────────────────────── Subordres ─────────────────────────── */

async function generaRsa(opcions, { context, eixida, ara }) {
  const carpeta = path.resolve(String(opcions.sortida));
  carpetaDeClaus(carpeta, { crea: false });
  const [privada, publica, empremtaJson] = [FITXERS_CLAUS.rsaPrivada, FITXERS_CLAUS.rsaPublica, FITXERS_CLAUS.empremta].map((nom) => path.join(carpeta, nom));
  capNou(privada, publica, empremtaJson);
  const frase = await context.frase({ nova: true });

  const parell = crypto.generateKeyPairSync('rsa', { modulusLength: BITS_RSA, publicExponent: 65537 });
  const pem = parell.publicKey.export({ type: 'spki', format: 'pem' });
  const clau = clauPublicaRsa(pem);
  if (!clau.valida || clau.bits !== BITS_RSA) atura(EIXIDA.VERIFICACIO, `la clau pública no passa clauPublicaRsa (${clau.motiu ?? clau.bits})`);
  const empremta = sha256(parell.publicKey.export({ type: 'spki', format: 'der' }));
  const repte = crypto.randomBytes(64);
  const prova = crypto.sign('sha256', repte, { key: parell.privateKey, padding: crypto.constants.RSA_PKCS1_PADDING });
  if (!crypto.verify('sha256', repte, { key: parell.publicKey, padding: crypto.constants.RSA_PKCS1_PADDING }, prova)) atura(EIXIDA.VERIFICACIO, 'l\'autoprova de signatura RSA ha fallat');
  const tancada = xifrada(parell.privateKey, frase);
  if (!tancada.startsWith('-----BEGIN ENCRYPTED PRIVATE KEY-----\n')
    || sha256(crypto.createPublicKey(crypto.createPrivateKey({ key: tancada, passphrase: frase })).export({ type: 'spki', format: 'der' })) !== empremta) {
    atura(EIXIDA.VERIFICACIO, 'la privada xifrada no es torna a obrir amb la frase de pas');
  }

  const real = carpetaDeClaus(carpeta, { crea: true });
  escriuPrivada(path.join(real, FITXERS_CLAUS.rsaPrivada), tancada);
  escriuNou(path.join(real, FITXERS_CLAUS.rsaPublica), pem);
  escriuNou(path.join(real, FITXERS_CLAUS.empremta), json({ schema: ESQUEMA_EMPREMTA, generacio: GENERACIO_RSA_OTA, esquema_signatura: 'RSASSA-PKCS1-v1_5/SHA-256', bits: BITS_RSA, spki_sha256: empremta, creada: new Date(ara()).toISOString() }));
  eixida.write([
    `✓ Clau RSA-${BITS_RSA} de l'OTA (generació ${GENERACIO_RSA_OTA}) a ${real}: la privada, xifrada (aes-256-cbc) i en 0600, no s'imprimix mai.`,
    `  Empremta SPKI (sha256 del DER): ${empremta}`,
    '',
    '  1) capacitor.config.json · plugins.LiveUpdate:',
    `"publicKey": ${JSON.stringify(pem)}`,
    '',
    '  2) src/natiu/otaPolitica.js:',
    `export const EMPREMTA_SPKI_RSA = '${empremta}';`,
    '',
    '  Clau pública (PEM):',
    pem
  ].join('\n'));
  return EIXIDA.BE;
}

async function generaManifest(opcions, { context, eixida, ara }) {
  const alg = String(opcions.alg);
  if (!Object.hasOwn(ALGS_MANIFEST, alg)) atura(EIXIDA.US, '--alg ha de ser ecdsa-p256-sha256 o ed25519');
  const canals = String(opcions.canals ?? CANALS_OTA.join(',')).split(',').map((c) => c.trim());
  if (!canals.length || canals.some((c) => !CANALS_OTA.includes(c)) || new Set(canals).size !== canals.length) atura(EIXIDA.US, `--canals és una llista sense repetir de ${CANALS_OTA.join(', ')}`);
  const ara0 = ara();
  const desDe = Math.floor(ara0 / 1000) * 1000;
  const fins = opcions.fins === undefined ? new Date(desDe + ANYS_PER_DEFECTE_CLAU_MANIFEST * 365 * DIA_MS).toISOString() : String(opcions.fins);
  if (!isoCanonica(fins)) atura(EIXIDA.US, '--fins ha de ser una data ISO canònica en UTC amb mil·lisegons');
  if (Date.parse(fins) < ara0 + DIES_MINIMS_CLAU_MANIFEST * DIA_MS) atura(EIXIDA.US, `--fins ha de ser d'ací a ${DIES_MINIMS_CLAU_MANIFEST} dies com a mínim`);
  const carpeta = path.resolve(String(opcions.sortida));
  carpetaDeClaus(carpeta, { crea: false });
  const privada = path.join(carpeta, FITXERS_CLAUS.manifestPrivada(alg));
  const registreJson = path.join(carpeta, FITXERS_CLAUS.manifestClau(alg));
  capNou(privada, registreJson);
  const frase = await context.frase({ nova: true });

  const parell = alg === 'ed25519' ? crypto.generateKeyPairSync('ed25519') : crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const crua = publicaCrua(parell.publicKey, alg);
  const repte = crypto.randomBytes(64);
  const prova = alg === 'ed25519' ? crypto.sign(null, repte, parell.privateKey) : crypto.sign('sha256', repte, { key: parell.privateKey, dsaEncoding: 'ieee-p1363' });
  let bona = false;
  try { bona = await DEFAULT_ALGORITHMS[alg].verify({ subtle: globalThis.crypto.subtle, publicKey: crua, signature: new Uint8Array(prova), data: repte }); } catch { bona = false; }
  if (bona !== true) atura(EIXIDA.VERIFICACIO, `l'autoprova ${alg} amb la clau en brut del client ha fallat`);
  const tancada = xifrada(parell.privateKey, frase);
  const registre = { key_id: idDeClau(alg, crua), alg, public_key: crua, status: 'active', channels: canals, notBeforeMs: desDe, notAfterMs: Date.parse(fins) };

  const real = carpetaDeClaus(carpeta, { crea: true });
  escriuPrivada(path.join(real, FITXERS_CLAUS.manifestPrivada(alg)), tancada);
  escriuNou(path.join(real, FITXERS_CLAUS.manifestClau(alg)), json(registre));
  eixida.write([
    `✓ Clau ${alg} del manifest a ${real}: la privada, xifrada (aes-256-cbc) i en 0600, no s'imprimix mai.`,
    `  key_id ${registre.key_id} · canals ${canals.join(', ')} · vàlida fins ${fins}`,
    '',
    '  Registre de la clau (un objecte de CONFIANCA_MANIFEST.keys; el client necessita una P-256 i una Ed25519):',
    JSON.stringify(registre),
    '',
    '  src/natiu/otaPolitica.js (si ja hi ha l\'altra clau, afig este registre a keys):',
    `export const CONFIANCA_MANIFEST = Object.freeze({ keys: [${JSON.stringify(registre)}], revokedKeyIds: [] });`,
    ''
  ].join('\n'));
  return EIXIDA.BE;
}

/** El lot, la custòdia i la clau pública RSA que va deixar prepara (la de capacitor.config.json). */
function lotPerSignar(opcions) {
  const lot = lotExistent(path.resolve(String(opcions.lot)));
  const custodia = custodiaDelLot(lot, { maximZip: MIDA_MAXIMA_PAQUET_OTA });
  const pem = llegixFitxer(path.join(lot, FITXERS_LOT.clauRsa), 16384).toString('utf8');
  const clau = clauPublicaRsa(pem);
  if (!clau.valida) atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.clauRsa} del lot no és una RSA-2048 SPKI (${clau.motiu})`);
  if (sha256(crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' })) !== custodia.esborrany.native_key_spki_sha256) atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.clauRsa} no és la de native_key_spki_sha256 de l'esborrany`);
  return { lot, custodia, pem };
}

const projeccioNativa = (esborrany, signatura) => ({
  schema: esborrany.schema, native_profile: esborrany.native_profile, bundle_sha256: esborrany.bundle_sha256,
  size_bytes: esborrany.size_bytes, native_sig_rsa_sha256: signatura, native_key_spki_sha256: esborrany.native_key_spki_sha256
});

function custodiaIntacta(lot, abans) {
  const despres = custodiaDelLot(lot, { maximZip: MIDA_MAXIMA_PAQUET_OTA });
  if (despres.sha256 !== abans.sha256 || despres.sha512 !== abans.sha512) atura(EIXIDA.VERIFICACIO, 'bundle.zip ha canviat durant la signatura: no s\'escriu res');
  return despres;
}

async function signaZip(opcions, { context, eixida, ara }) {
  const { lot, custodia, pem } = lotPerSignar(opcions);
  const desti = path.join(lot, FITXERS_LOT.signaturaZip);
  const rebut = path.join(lot, 'rebut-signa-zip.json');
  capNou(desti, rebut);
  const clauPrivada = await obriPrivada(path.resolve(String(opcions.clau)), context, 'rsa');
  if (sha256(crypto.createPublicKey(clauPrivada).export({ type: 'spki', format: 'der' })) !== custodia.esborrany.native_key_spki_sha256) atura(EIXIDA.VERIFICACIO, 'esta privada no és la parella de la publicKey de capacitor.config.json (native_key_spki_sha256)');
  const signatura = signaturaZipRsa(custodia.zip, clauPrivada);
  let lligam;
  try {
    lligam = verifyNativeReleaseArtifact({ manifest: projeccioNativa(custodia.esborrany, signatura), archiveBytes: custodia.zip, nativePublicKeyPem: pem, maxArchiveBytes: MIDA_MAXIMA_PAQUET_OTA });
  } catch (error) {
    atura(EIXIDA.VERIFICACIO, `la signatura RSA no verifica el zip amb la pública del lot (${error?.code ?? 'error'})`);
  }
  const despres = custodiaIntacta(lot, custodia);
  escriuNou(desti, signatura);
  escriuNou(rebut, json({
    schema: ESQUEMA_REBUT_SIGNATURA, fitxer: FITXERS_LOT.signaturaZip, esquema_signatura: lligam.signature_scheme,
    bundle_sha256: despres.sha256, bundle_sha512: despres.sha512, native_key_spki_sha256: lligam.native_key_spki_sha256,
    native_signature_sha256: lligam.native_signature_sha256, signat_a: new Date(ara()).toISOString()
  }));
  eixida.write(`✓ bundle.zip signat (RSA-${BITS_RSA}, PKCS#1 v1.5/SHA-256) · sha256 ${despres.sha256.slice(0, 12)}… · sha512 ${despres.sha512.slice(0, 12)}… · ${desti}\n`);
  return EIXIDA.BE;
}

async function signaManifest(opcions, { context, eixida, ara }) {
  const alg = String(opcions.alg);
  const perfil = PERFILS_MANIFEST.find((p) => p.alg === alg);
  if (!perfil) atura(EIXIDA.US, '--alg ha de ser ecdsa-p256-sha256 o ed25519');
  const { lot, custodia, pem } = lotPerSignar(opcions);
  const desti = path.join(lot, perfil.fitxer);
  const rebut = path.join(lot, `rebut-signa-manifest-${ALGS_MANIFEST[alg].curt}.json`);
  capNou(desti, rebut);
  const signaturaZip = llegixFitxer(path.join(lot, FITXERS_LOT.signaturaZip), 1024, `${FITXERS_LOT.signaturaZip} (primer signa-zip)`).toString('utf8');
  try {
    verifyNativeReleaseArtifact({ manifest: projeccioNativa(custodia.esborrany, signaturaZip), archiveBytes: custodia.zip, nativePublicKeyPem: pem, maxArchiveBytes: MIDA_MAXIMA_PAQUET_OTA });
  } catch (error) {
    atura(EIXIDA.VERIFICACIO, `${FITXERS_LOT.signaturaZip} no és la signatura RSA d'este bundle.zip (${error?.code ?? 'error'})`);
  }
  const clauPrivada = await obriPrivada(path.resolve(String(opcions.clau)), context, ALGS_MANIFEST[alg].tipus);
  const { wire, key_id } = await manifestSignat({ esborrany: custodia.esborrany, signaturaZip, clauPrivada, alg, araMs: ara() });
  const despres = custodiaIntacta(lot, custodia);
  escriuNou(desti, wire);
  escriuNou(rebut, json({
    schema: ESQUEMA_REBUT_SIGNATURA, fitxer: perfil.fitxer, alg, key_id, manifest_sha256: sha256(wire),
    bundle_sha256: despres.sha256, bundle_sha512: despres.sha512, signat_a: new Date(ara()).toISOString()
  }));
  eixida.write(`✓ ${perfil.fitxer} signat (${alg}, ${key_id}) · sha256 del manifest ${sha256(wire).slice(0, 12)}… · ${desti}\n`);
  return EIXIDA.BE;
}

function empremta(opcions, { eixida }) {
  const text = llegixFitxer(path.resolve(String(opcions.pem)), 16384, 'el PEM').toString('utf8');
  if (/PRIVATE KEY/.test(text)) atura(EIXIDA.US, 'empremta només llig claus PÚBLIQUES: el fitxer porta una privada i no es processa');
  const clau = clauPublicaRsa(text);
  if (!clau.valida) atura(EIXIDA.VERIFICACIO, `no és una RSA-${BITS_RSA} SPKI que el natiu sàpiga llegir (${clau.motiu})`);
  const hex = sha256(crypto.createPublicKey(text).export({ type: 'spki', format: 'der' }));
  eixida.write(`${hex}\nexport const EMPREMTA_SPKI_RSA = '${hex}';\n`);
  return EIXIDA.BE;
}

const FASES = Object.freeze({ 'genera-rsa': generaRsa, 'genera-manifest': generaManifest, 'signa-zip': signaZip, 'signa-manifest': signaManifest, empremta });

/**
 * @param {string[]} argv
 * @param {{ entrada?: import('node:stream').Readable|null, eixida?: object, errors?: object, ara?: () => number }} [dependencies]
 *   entrada: el flux de la frase de pas, injectable NOMÉS des del codi (les proves). Sense, és process.stdin i ha de
 *   ser un terminal.
 */
export async function main(argv = process.argv.slice(2), { entrada = null, eixida = process.stdout, errors = process.stderr, ara = () => Date.now() } = {}) {
  let context = null;
  try {
    const [subordre, ...resta] = argv;
    const forma = typeof subordre === 'string' && Object.hasOwn(SUBORDRES, subordre) ? SUBORDRES[subordre] : null;
    if (!forma) atura(EIXIDA.US, US_CERIMONIA);
    const { opcions, errors: errorsArgs } = analitzaArguments(resta, ADMESES);
    const sobren = Object.keys(opcions).filter((nom) => !forma.obligatories.includes(nom) && !forma.opcionals.includes(nom));
    const falten = forma.obligatories.filter((nom) => opcions[nom] === undefined);
    if (errorsArgs.length || sobren.length || falten.length) {
      atura(EIXIDA.US, US_CERIMONIA, [...errorsArgs, ...sobren.map((n) => `${subordre} no admet --${n}`), ...falten.map((n) => `${subordre} necessita --${n}`)]);
    }
    if (forma.frase) {
      if (!entrada && process.stdin.isTTY !== true) atura(EIXIDA.US, 'la frase de pas només es llig d\'un terminal (TTY) i sense eco: mai d\'una canonada, d\'argv ni de l\'entorn');
      context = contextDeFrase({ entrada: entrada ?? process.stdin, errors });
    }
    return await FASES[subordre](opcions, { context, eixida, ara });
  } catch (error) {
    if (error instanceof ErrorOta) {
      errors.write(`\n✗ ${error.message}\n${error.problemes.map((p) => `  · ${p}`).join('\n')}${error.problemes.length ? '\n' : ''}`);
      return error.codi;
    }
    errors.write(`\n✗ cerimònia: error inesperat (${error?.code ?? error?.name ?? 'desconegut'}); cap clau impresa\n`);
    return EIXIDA.EINA;
  } finally {
    context?.tanca();
  }
}

const principal = (() => {
  try { return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return false; }
})();
if (principal) main().then((codi) => { process.exitCode = codi; });
