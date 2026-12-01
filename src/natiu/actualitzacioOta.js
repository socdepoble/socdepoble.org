/* Onada 261201 (mòbils al 100 %, build 33) · El client de l'OTA autoallotjada: la política d'este binari
   (src/natiu/otaPolitica.js) damunt de la màquina d'estats X2 v3.1 de Codex (tooling/ota/ota-capawesome.mjs,
   segellada: ací no es modifica ni es reimplementa cap transició). El connector és el de
   src/natiu/connectorLiveUpdate.js; este fitxer no nomena cap paquet natiu.

   ARRENCADA · iniciaOta(), a cada arrencada del JS del WebView, abans del primer pintat i sense esperar mai la
   xarxa ni l'arrencada del backend. Una arrencada del JS NO sempre és un llançament en fred: location.reload(),
   l'estirar per refrescar o la mort del procés WebContent a iOS tornen a carregar el document dins del mateix
   procés natiu, sense aplicar el paquet programat (OTA-C1-01). Per això, amb el diari en 'scheduled', el
   getNextBundle() natiu ja apuntant al candidat i el paquet que s'executa encara l'actiu del diari (null =
   el de sèrie), l'arrencada és una RECÀRREGA EN CALENT: no s'observa res ni es toca el diari, i el candidat
   s'aplica al llançament en fred següent:
     · el de sèrie: salut de sèrie i ready() (inofensiu: el rellotge natiu ja està aturat), SA/'programada';
     · un OTA actiu: identitat del paquet que s'executa = l'actiu del diari i not_after encara vigent, salut
       sencera i ready(), SA/'programada'; mai reset() ni reload(). Si la identitat no casa, el camí normal
       (que recupera); si la salut falla, ERROR/salut sense ready() ni reset(): el candidat ja programat és la
       sortida. Límit: X2 no pot observar l'actiu en 'scheduled' (el manifest retingut és el del candidat), i
       l'autorització criptogràfica de l'actiu és la que el va arrencar en este mateix procés: en
       'scheduled', l'actiu continua sent el paquet actual només dins del procés que ha programat, i eixe
       procés només comprova després d'una arrencada sana i autoritzada.
   Un getNextBundle() que falla, que no existix o que respon estrany torna al camí normal.
   Les altres arrencades:
     · paquet de sèrie (getCurrentBundle().bundleId === null): la salut és el primer pintat més dos fotogrames,
       i sempre és bona; després ready(), una sola vegada. Mai reset() ni reload(): no hi ha res on tornar i
       seria un bucle de recàrregues. Si el diari diu que l'arrencada anterior no va acabar, es persistix la
       recuperació i es torna a observar en el mateix llançament, sense recarregar res.
     · paquet OTA (bundleId no null): la identitat del paquet que s'executa (/sdp-ota-identity.json de
       l'origen del WebView), una autorització fresca del manifest retingut (signatura, clau, finestra de
       binari, caducitat i la seqüència actual exacta) amb el perfil (algorisme) amb què es va baixar, que el
       sobre del diari guarda (OTA-C1-03): un WebView que guanya Ed25519 no invalida un paquet P-256 retingut,
       i la salut sencera: primer pintat, dos fotogrames,
       #root amb fills i cap 'error' de finestra durant l'arrencada. Si alguna cosa falla, el diari passa a
       recuperació i reset() + reload() cap al de sèrie, sense ready().
     · sense política (EMPREMTA_SPKI_RSA o CONFIANCA_MANIFEST encara null): ready() sobre el de sèrie, que
       atura el rellotge natiu i és inofensiu, i res més; un paquet OTA sense política no s'autoritza mai
       (reset() + reload()).
   COMPROVACIÓ · comprova(), només després d'una arrencada sana (l'entrada no la crida amb la porta de
   versió bloquejada): el manifest v2 signat de l'endpoint fixat, la llista de bloquejats del natiu,
   downloadBundle amb les opcions exactes que signa el manifest i setNextBundle DESPRÉS de persistir
   'scheduled'. Mai reload(): el paquet nou s'aplica a la pròxima arrencada (App Store 2.5.2). Mai cap
   crida al núvol de Capawesome. Una baixada que falla (OTA-C1-05) no es reintenta més de dues vegades del
   mateix paquet en una sessió (la signatura RSA, a la primera), i un comptador persistent deixa de baixar
   un paquet que ha fallat tres vegades fins que el manifest porte una seqüència nova; un diari que no
   s'escriu després de baixar (persistencia) no es reintenta en la sessió.

   El diari (sobre { esquema, build, alg?, estat X2 }) i la marca d'aigua ({ seq, build }) van al magatzem natiu
   protegit (magatzemOtaProtegit.js, onada v1.2.30 T2.3: connector propi «MagatzemProtegit», fitxers atòmics de l'App
   fora de la còpia de seguretat), injectat (`magatzem`): es llig sencer abans de restaurar el diari i cada
   persistència espera que siga al disc (un sol escriptor, contract.capawesome.v2.json «restoration»). Sense
   connector o amb una lectura que falla, l'OTA no té magatzem: cap baixada es programa i un paquet que s'executa
   sense diari torna al de sèrie. Mai al localStorage del WebView. La marca d'un altre binari no puja el sòl d'un binari nou per
   damunt de SEQ_DEL_CODI (OTA-C1-04): la publicadora admet OTA entre generacions, i una OTA de la generació
   nova aplicada sota el binari vell no pot quedar refusada per sempre al binari nou.
   Mai llança, mai escriu a la consola: la diagnosi queda en memòria (diagnosiOta()). */
import { connectorLiveUpdate } from './connectorLiveUpdate.js';
import { creaMagatzemOtaProtegit } from './magatzemOtaProtegit.js';
import { buildDelBinari, esBuildValida, versioDelBinari } from '../config/buildDelBinari.js';
import { INTERVAL_MINIM_CONSULTES_MS, RETROCES_FALLADA_MS, TEMPS_MAXIM_CONSULTA_MS } from './actualitzacioAppNativa.js';
import {
  APP_ID_OTA,
  BYTES_SIGNATURA_RSA_OTA,
  CANAL_OTA,
  CLAUS_MAGATZEM_OTA,
  CONFIANCA_MANIFEST,
  EMPREMTA_SPKI_RSA,
  ENDPOINTS_OTA,
  ESQUEMA_MANIFEST_OTA,
  FITXER_IDENTITAT_OTA,
  MIDA_MAXIMA_PAQUET_OTA,
  ORIGENS_PAQUET_OTA,
  PERFIL_NATIU_OTA,
  SEQ_DEL_CODI,
  politicaOtaCompleta
} from './otaPolitica.js';
import {
  commitNativeSchedule,
  completeNativeHealth,
  createNativeState,
  nativeDownloadCompleted,
  observeNativeLaunch,
  planNativeDownload,
  planNativeSchedule,
  restoreNativeState,
  selectNativeManifestProfile,
  verifySelectedNativeManifest
} from '../../tooling/ota/ota-capawesome.mjs';
import { MAX_MANIFEST_BYTES, canonicalJson } from '../../tooling/ota/ota-manifest.mjs';

export const ESTATS_OTA = Object.freeze({
  INERT: 'inert',
  ARRENCANT: 'arrencant',
  SA: 'sa',
  RECUPERANT: 'recuperant',
  COMPROVANT: 'comprovant',
  BAIXANT: 'baixant',
  PROGRAMADA: 'programada',
  AL_DIA: 'al-dia',
  ERROR: 'error'
});

/** Els motius de la diagnosi. A més, 'http-<codi>' quan el manifest torna un estat que no és 2xx. */
export const MOTIUS_OTA = Object.freeze({
  INERT_PLATAFORMA: 'inert-plataforma',
  SENSE_CONNECTOR: 'sense-connector',
  SENSE_POLITICA: 'sense-politica',
  SENSE_CRYPTO: 'sense-crypto',
  BUILD_DESCONEGUDA: 'build-desconeguda',
  VERSIO_DESCONEGUDA: 'versio-desconeguda',
  ESTAT_CORRUPTE: 'estat-corrupte',
  BINARI_NOU: 'binari-nou',
  DEGRADACIO: 'degradacio',
  IDENTITAT: 'identitat',
  AUTORITZACIO: 'autoritzacio',
  SALUT: 'salut',
  NATIU: 'natiu',
  NATIU_CANVIAT: 'natiu-canviat',
  ARRENCADA_INTERROMPUDA: 'arrencada-interrompuda',
  RECUPERACIO_PENDENT: 'recuperacio-pendent',
  READY_FALLIT: 'ready-fallit',
  PERSISTENCIA: 'persistencia',
  DE_SERIE: 'de-serie',
  PAQUET_OTA: 'paquet-ota',
  BLOQUEJAT: 'bloquejat',
  FORA_DE_FINESTRA: 'fora-de-finestra',
  CADUCAT: 'caducat',
  RELLOTGE: 'rellotge',
  ORIGEN: 'origen',
  SIGNATURA: 'signatura',
  CANAL: 'canal',
  MANIFEST_INVALID: 'manifest-invalid',
  MIDA: 'mida',
  XARXA: 'xarxa',
  SEGON_PLA: 'segon-pla',
  INTERVAL: 'interval',
  DESCARREGA: 'descarrega',
  PROGRAMACIO: 'programacio',
  PROGRAMADA: 'programada',
  AL_DIA: 'al-dia',
  /** OTA-C1-03 · Corre el de sèrie amb una marca per damunt del codi: una OTA s'ha revertit (no és «al dia»). */
  REVERTIT: 'revertit',
  ATURAT: 'aturat'
});

/** El fitxer d'identitat el posa el publicador dins del zip (tooling/ota/native-zip-profile.mjs, MAX_IDENTITY_BYTES). */
export const MIDA_MAXIMA_IDENTITAT_OTA = 4096;
const RUTA_IDENTITAT = `/${FITXER_IDENTITAT_OTA}`;
const ESQUEMA_DIARI = 'sdp.ota-diari.v1';
const MIDA_MAXIMA_DIARI = 65_536;
const MAXIM_HISTORIAL = 32;
const PLATAFORMES = new Set(['android', 'ios']);
/** Un identificador de X2 (llançament o bundle_id). */
const LLANCAMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/;
/** La marca antiga (un número sol, sense la build que l'escrigué). */
const MARCA = /^(?:0|[1-9][0-9]{0,15})$/;
const MIDA_MAXIMA_MARCA = 128;
/** Els perfils (algorismes) del manifest: els de l'endpoint fixat. */
const ALGS_OTA = new Set(Object.keys(ENDPOINTS_OTA));
const P256 = 'ecdsa-p256-sha256';
/** OTA-C1-05 · El comptador persistent de baixades fallides (fora d'otaPolitica.js: és d'este client). */
export const CLAU_FALLADES_BAIXADA_OTA = 'sdp.ota.fallades-baixada.v1';
export const MAXIM_FALLADES_BAIXADA_SESSIO = 2;
export const MAXIM_FALLADES_BAIXADA = 3;
const MIDA_MAXIMA_FALLADES = 512;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/* La diagnosi, en memòria i acotada: cap consola, cap emmagatzematge. */
let historial = [];
function anotaDiagnosi(entrada) {
  historial = [...historial.slice(-(MAXIM_HISTORIAL - 1)), Object.freeze(entrada)];
}
/** Les darreres entrades { fase, estat, motiu, quan, … }, de la més vella a la més nova. */
export function diagnosiOta() {
  return Object.freeze([...historial]);
}
/** Només per a les proves. */
export function _oblidaDiagnosiOta() {
  historial = [];
}

const ambMotiu = (motiu) => Object.assign(new Error(motiu), { motiu });
const codiDe = (error) => (typeof error?.code === 'string' ? error.code.replace(/^ota_(?:ca_)?/, '') : '');
const SIGNATURES = new Set(['signature_invalid', 'signature_encoding', 'native_signature_encoding', 'key_revoked', 'key_untrusted',
  'native_key_pin', 'algorithm_policy', 'algorithm_unknown', 'trust']);

/** Per què la màquina X2 ha refusat un manifest. */
function motiuDeVerificacio(error) {
  const codi = codiDe(error);
  if (codi === 'native_incompatible') return MOTIUS_OTA.FORA_DE_FINESTRA;
  if (codi === 'release_policy') return MOTIUS_OTA.CADUCAT;
  if (codi === 'size' || codi === 'wire_size') return MOTIUS_OTA.MIDA;
  if (codi === 'downgrade') return MOTIUS_OTA.DEGRADACIO;
  if (codi === 'current_binding') return MOTIUS_OTA.IDENTITAT;
  if (codi === 'channel') return MOTIUS_OTA.CANAL;
  if (codi === 'crypto') return MOTIUS_OTA.SENSE_CRYPTO;
  if (codi === 'policy') return MOTIUS_OTA.AUTORITZACIO;
  if (SIGNATURES.has(codi)) return MOTIUS_OTA.SIGNATURA;
  return MOTIUS_OTA.MANIFEST_INVALID;
}

/** La política de publicació (release_policy) de X2 aplega tres casos; la diagnosi els separa (OTA-A14). */
function motiuDePublicacio(wire, nowMs) {
  try {
    const m = JSON.parse(wire);
    if (!ORIGENS_PAQUET_OTA.includes(new URL(m.bundle_url).origin)) return MOTIUS_OTA.ORIGEN;
    if (Date.parse(m.released_at) > nowMs) return MOTIUS_OTA.RELLOTGE;
  } catch { /* la verificació ja ha refusat el manifest: el motiu genèric basta */ }
  return MOTIUS_OTA.CADUCAT;
}

/** Per què la màquina X2 ha demanat tornar al de sèrie (lastOutcome). */
const MOTIU_DE_RESULTAT = Object.freeze({
  restart_pending: MOTIUS_OTA.ARRENCADA_INTERROMPUDA,
  recovery_pending: MOTIUS_OTA.RECUPERACIO_PENDENT,
  restart_download_incomplete: MOTIUS_OTA.DESCARREGA,
  native_bundle_mismatch: MOTIUS_OTA.NATIU_CANVIAT,
  boot_unauthorized: MOTIUS_OTA.AUTORITZACIO,
  identity_mismatch: MOTIUS_OTA.IDENTITAT,
  health_failed: MOTIUS_OTA.SALUT,
  health_exception: MOTIUS_OTA.SALUT
});
const motiuDeResultat = (resultat) => MOTIU_DE_RESULTAT[resultat] ?? MOTIUS_OTA.NATIU_CANVIAT;

/** El bundleId del que s'executa: null (el de sèrie) o un text; qualsevol altra forma és una resposta estranya. */
function idDelPaquet(actual) {
  if (!actual || typeof actual !== 'object' || !Object.hasOwn(actual, 'bundleId')) throw ambMotiu(MOTIUS_OTA.NATIU);
  if (actual.bundleId === null || typeof actual.bundleId === 'string') return actual.bundleId;
  throw ambMotiu(MOTIUS_OTA.NATIU);
}

/** La marca d'aigua { seq, build } (build null: una marca antiga, o escrita amb la build desconeguda), o null. */
function llegeixMarca(magatzem) {
  const text = magatzem.getItem(CLAUS_MAGATZEM_OTA.marcaAigua);
  if (typeof text !== 'string' || text.length > MIDA_MAXIMA_MARCA) return null;
  if (MARCA.test(text)) {
    const n = Number(text);
    return Number.isSafeInteger(n) ? { seq: n, build: null } : null;
  }
  try {
    const json = JSON.parse(text);
    if (!json || typeof json !== 'object' || Array.isArray(json) || Object.keys(json).sort().join('|') !== 'build|seq'
      || !Number.isSafeInteger(json.seq) || json.seq < 0 || !(json.build === null || esBuildValida(json.build))) return null;
    return { seq: json.seq, build: json.build };
  } catch {
    return null;
  }
}

/** OTA-C1-01 · La identitat del paquet que s'executa és la de l'actiu del diari i encara no ha vençut. */
function esIdentitatDelActiu(identitat, actiu, nowMs) {
  return Boolean(identitat) && Boolean(actiu) && Object.keys(identitat).sort().join('|') === 'app_id|build_seq|bundle_id|not_after|schema'
    && identitat.schema === 'sdp.ota-bundle-identity.v1' && identitat.app_id === APP_ID_OTA
    && identitat.bundle_id === actiu.bundle_id && identitat.build_seq === actiu.build_seq
    && typeof identitat.not_after === 'string' && ISO.test(identitat.not_after)
    && Number.isFinite(Date.parse(identitat.not_after)) && new Date(identitat.not_after).toISOString() === identitat.not_after
    && Date.parse(identitat.not_after) > nowMs;
}

/** Un subtle que diu NotSupportedError per a Ed25519: la selecció cau, sense cap altra crida, en el perfil P-256. */
function subtleSenseEd25519(base) {
  if (!base || typeof base.importKey !== 'function') return base;
  return Object.freeze({
    importKey: (format, clau, algorisme, ...resta) => (algorisme?.name === 'Ed25519'
      ? Promise.reject(Object.assign(new Error('perfil retingut P-256'), { name: 'NotSupportedError' }))
      : base.importKey(format, clau, algorisme, ...resta)),
    verify: (...args) => base.verify(...args),
    digest: (...args) => base.digest(...args)
  });
}

/** Text d'una resposta, sense passar mai de `maxim` octets (UTF-8 estricte). */
async function llegeixAcotat(resposta, maxim) {
  const longitud = Number(resposta?.headers?.get?.('content-length'));
  if (Number.isFinite(longitud) && longitud > maxim) throw ambMotiu(MOTIUS_OTA.MIDA);
  const cos = resposta?.body;
  if (cos && typeof cos.getReader === 'function') {
    const lector = cos.getReader();
    const trossos = [];
    let mida = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!ArrayBuffer.isView(value)) throw ambMotiu(MOTIUS_OTA.MANIFEST_INVALID);
      mida += value.byteLength;
      if (mida > maxim) {
        try { lector.cancel().catch(() => {}); } catch { /* el tall ja està decidit */ }
        throw ambMotiu(MOTIUS_OTA.MIDA);
      }
      trossos.push(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    }
    const tot = new Uint8Array(mida);
    let posicio = 0;
    for (const tros of trossos) { tot.set(tros, posicio); posicio += tros.byteLength; }
    return new TextDecoder('utf-8', { fatal: true }).decode(tot);
  }
  if (typeof resposta?.text !== 'function') throw ambMotiu(MOTIUS_OTA.MANIFEST_INVALID);
  const text = await resposta.text();
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > maxim) throw ambMotiu(MOTIUS_OTA.MIDA);
  return text;
}

function nouLlancament() {
  try { return globalThis.crypto.randomUUID(); } catch { return null; }
}

/* T2.3 · Un sol magatzem protegit per procés: un sol escriptor (la cua del magatzem) i una sola lectura. */
let magatzemProtegitDelProces = null;
function magatzemOtaPerDefecte() {
  magatzemProtegitDelProces ??= creaMagatzemOtaProtegit();
  return magatzemProtegitDelProces;
}

/**
 * Engega l'OTA d'este llançament. Torna { arrencada, comprova, atura }: `arrencada` resol { estat, motiu } i no
 * rebutja mai; `comprova()` resol { estat, motiu } i no rebutja mai; `atura()` desconnecta escoltes i observadors.
 * Inert (sense cap crida nativa) fora d'Android i iOS o sense el connector. Mai llança ni escriu a la consola.
 * `binari` és la promesa de la lectura de la build i la versió natives (natiu/versioBinari.js, fixaNatiu).
 * `politica` només la canvien les proves: en producció és la de src/natiu/otaPolitica.js.
 */
export function iniciaOta({
  plataforma,
  primerPintat = Promise.resolve(),
  arrel = null,
  binari = null,
  finestra = globalThis,
  magatzem = magatzemOtaPerDefecte,
  ara = () => Date.now(),
  nucli,
  fetchImpl = typeof finestra?.fetch === 'function' ? (url, opcions) => finestra.fetch(url, opcions) : null,
  llancament = nouLlancament(),
  subtle = globalThis.crypto?.subtle,
  politica = { empremta: EMPREMTA_SPKI_RSA, confianca: CONFIANCA_MANIFEST }
} = {}) {
  /* OTA-C1-02 · El pintat té amo des del primer instant: una promesa rebutjada no queda sense gestor mentre
     l'arrencada encara espera el pont, la identitat o la verificació (i «mai llança» també ací). */
  const pintat = Promise.resolve(primerPintat);
  pintat.catch(() => {});
  const instant = () => {
    try { const t = ara(); return Number.isSafeInteger(t) && t >= 0 ? t : 0; } catch { return 0; }
  };
  let estatActual = ESTATS_OTA.ARRENCANT;
  const anota = (fase, estat, motiu, extra = {}) => {
    estatActual = estat;
    anotaDiagnosi({ fase, estat, motiu, quan: instant(), ...extra });
    return Object.freeze({ estat, motiu });
  };
  const inert = (motiu) => {
    const resultat = anota('arrencada', ESTATS_OTA.INERT, motiu);
    return Object.freeze({ arrencada: Promise.resolve(resultat), comprova: () => Promise.resolve(resultat), atura() {} });
  };

  if (!PLATAFORMES.has(plataforma)) return inert(MOTIUS_OTA.INERT_PLATAFORMA);
  const connector = connectorLiveUpdate(nucli);
  if (!connector) return inert(MOTIUS_OTA.SENSE_CONNECTOR);

  /* Tot efecte natiu passa per ací, i cada fallada en deixa el motiu. El connector (un Proxy del pont amb
     `then`) no es torna mai d'una funció async ni es resol en cap promesa: només s'hi criden mètodes. */
  let fallada = null;
  const crida = (motiu, efecte) => async (...args) => {
    try { return await efecte(...args); } catch (error) { fallada = motiu; throw error; }
  };
  const natiu = Object.freeze({
    getCurrentBundle: crida(MOTIUS_OTA.NATIU, () => connector.getCurrentBundle()),
    getNextBundle: crida(MOTIUS_OTA.NATIU, () => connector.getNextBundle()),
    getBlockedBundles: crida(MOTIUS_OTA.NATIU, () => connector.getBlockedBundles()),
    ready: crida(MOTIUS_OTA.READY_FALLIT, () => connector.ready()),
    reset: crida(MOTIUS_OTA.NATIU, () => connector.reset()),
    reload: crida(MOTIUS_OTA.NATIU, () => connector.reload()),
    downloadBundle: crida(MOTIUS_OTA.DESCARREGA, (opcions) => connector.downloadBundle(opcions)),
    deleteBundle: crida(MOTIUS_OTA.DESCARREGA, (opcions) => connector.deleteBundle(opcions)),
    setNextBundle: crida(MOTIUS_OTA.PROGRAMACIO, (opcions) => connector.setNextBundle(opcions))
  });
  /* El de sèrie no torna enrere mai: ni reset() ni reload(), passe el que passe (correcció de l'integrador). */
  let reinicisEvitats = 0;
  const natiuDeSerie = Object.freeze({
    ...natiu,
    reset: async () => { reinicisEvitats += 1; },
    reload: async () => {}
  });

  let aturat = false;
  const desconnexions = new Set();
  const document = finestra?.document;

  /* ── El magatzem ──────────────────────────────────────────────────────────────────────────── */
  /* T2.3 · Si el magatzem no es pot llegir (sense connector, resposta estranya o temps esgotat), l'OTA no en té:
     magatzemViu() torna null, cap persistència no passa i res es programa (fail-closed). */
  let magatzemFallit = false;
  const magatzemViu = () => {
    if (magatzemFallit) return null;
    try { return magatzem(); } catch { return null; }
  };
  const preparaMagatzem = async () => {
    try {
      const lloc = magatzem();
      if (typeof lloc?.prepara === 'function') await lloc.prepara();
    } catch {
      magatzemFallit = true;
    }
  };
  const confirmaMagatzem = async () => {
    const lloc = magatzemViu();
    if (typeof lloc?.confirma === 'function') await lloc.confirma();
  };

  /* ── El diari ─────────────────────────────────────────────────────────────────────────────── */
  let x2 = null;
  let buildActual = null;
  /** El diari és d'un altre binari (restaura() ho decidix una vegada per arrencada). */
  let binariNou = false;
  /* OTA-C1-03 · El perfil (algorisme) amb què es va admetre cada candidat, pel seu JSON canònic: va al sobre del
     diari (mai dins de l'estat X2, que és exacte) i torna a l'arrencada per a verificar-lo amb el mateix perfil. */
  const perfils = new Map();
  const perfilDe = (candidat) => (candidat ? perfils.get(canonicalJson(candidat)) ?? null : null);
  /** OTA-C1-04 · La seqüència d'una marca que val per a este binari: la d'un altre binari no puja el sòl. */
  const seqVigent = (marca) => {
    if (!marca) return 0;
    // Una marca antiga (sense build) val llevat que el sobre del diari diga que el binari ha canviat.
    if (marca.build === null) return binariNou ? 0 : marca.seq;
    // Amb la build d'este binari desconeguda no es pot comparar: es conserva (fail-closed).
    return buildActual === null || marca.build === buildActual ? marca.seq : 0;
  };
  const desa = (estat) => {
    const lloc = magatzemViu();
    if (!lloc || typeof lloc.setItem !== 'function' || typeof lloc.getItem !== 'function') throw ambMotiu(MOTIUS_OTA.PERSISTENCIA);
    /* La marca d'aigua primer i mai cap avall dins d'un mateix binari: un diari que no s'escriu no rebaixa res.
       La d'un altre binari se substituïx per la d'este (OTA-C1-04). */
    const marca = Math.max(seqVigent(llegeixMarca(lloc)), estat.highWater);
    lloc.setItem(CLAUS_MAGATZEM_OTA.marcaAigua, JSON.stringify({ seq: marca, build: buildActual }));
    const alg = perfilDe(estat.candidate);
    lloc.setItem(CLAUS_MAGATZEM_OTA.estat, JSON.stringify({ esquema: ESQUEMA_DIARI, build: buildActual, ...(alg ? { alg } : {}), estat }));
  };
  const persisteix = async (estat) => {
    try { desa(estat); } catch (error) { fallada = MOTIUS_OTA.PERSISTENCIA; throw error; }
    /* T2.3 · L'estat no val fins que és al disc protegit (abans de cap crida nativa que en depenga). */
    try { await confirmaMagatzem(); } catch { fallada = MOTIUS_OTA.PERSISTENCIA; throw ambMotiu(MOTIUS_OTA.PERSISTENCIA); }
    x2 = estat;
  };
  /** L'estat X2 del diari, amb highWater = max(diari, marca d'este binari, SEQ_DEL_CODI del codi que s'executa). */
  const restaura = () => {
    let lloc = null;
    lloc = magatzemViu();
    const llegible = Boolean(lloc) && typeof lloc.getItem === 'function';
    let marcaLlegida = null;
    try { marcaLlegida = llegible ? llegeixMarca(lloc) : null; } catch { marcaLlegida = null; }
    let diari = null;
    let motiu = null;
    try {
      const text = llegible ? lloc.getItem(CLAUS_MAGATZEM_OTA.estat) : null;
      if (text !== null) {
        if (typeof text !== 'string' || text.length > MIDA_MAXIMA_DIARI) throw ambMotiu(MOTIUS_OTA.ESTAT_CORRUPTE);
        const json = JSON.parse(text);
        const claus = json && typeof json === 'object' && !Array.isArray(json) ? Object.keys(json).sort().join('|') : '';
        // El sobre: el d'abans (sense alg) o el d'OTA-C1-03 (amb el perfil del candidat).
        if ((claus !== 'build|esquema|estat' && claus !== 'alg|build|esquema|estat') || json.esquema !== ESQUEMA_DIARI
          || !(json.build === null || esBuildValida(json.build)) || (Object.hasOwn(json, 'alg') && !ALGS_OTA.has(json.alg))) {
          throw ambMotiu(MOTIUS_OTA.ESTAT_CORRUPTE);
        }
        diari = { build: json.build, alg: json.alg ?? null, estat: restoreNativeState(json.estat) };
      }
    } catch {
      diari = null;
      motiu = MOTIUS_OTA.ESTAT_CORRUPTE;
    }
    binariNou = Boolean(diari) && buildActual !== null && diari.build !== null && diari.build !== buildActual;
    const marca = seqVigent(marcaLlegida);
    if (binariNou) {
      // OTA-C1-04 · Ni el diari ni la marca d'un altre binari pugen el sòl d'este per damunt de SEQ_DEL_CODI.
      return { estat: createNativeState({ highWater: Math.max(marca, SEQ_DEL_CODI) }), motiu: MOTIUS_OTA.BINARI_NOU };
    }
    if (diari?.estat.candidate && diari.alg) perfils.set(canonicalJson(diari.estat.candidate), diari.alg);
    const sostre = Math.max(marca, diari?.estat.highWater ?? 0, SEQ_DEL_CODI);
    if (!diari) return { estat: createNativeState({ highWater: sostre }), motiu };
    if (diari.estat.highWater === sostre) return { estat: diari.estat, motiu: null };
    try {
      return { estat: restoreNativeState({ ...JSON.parse(JSON.stringify(diari.estat)), highWater: sostre }), motiu: null };
    } catch {
      // Un paquet retingut per davall del sòl (marca o codi que s'executa) ja no s'autoritza: estat nou.
      return { estat: createNativeState({ highWater: sostre }), motiu: MOTIUS_OTA.DEGRADACIO };
    }
  };

  /* ── La salut ─────────────────────────────────────────────────────────────────────────────── */
  let errorsFatals = 0;
  const enError = () => { errorsFatals += 1; };
  let escoltantErrors = false;
  const escoltaErrors = () => {
    try { finestra.addEventListener('error', enError); escoltantErrors = true; } catch { escoltantErrors = false; }
  };
  const deixaDEscoltarErrors = () => {
    if (!escoltantErrors) return;
    escoltantErrors = false;
    try { finestra.removeEventListener('error', enError); } catch { /* res */ }
  };
  /** Resol true després de `n` fotogrames; false si la finestra no en té. Cap rellotge propi. */
  const esperaFotogrames = (n) => new Promise((resol) => {
    if (typeof finestra?.requestAnimationFrame !== 'function') { resol(false); return; }
    let falten = n;
    const pas = () => {
      if (aturat) return;
      falten -= 1;
      if (falten <= 0) resol(true);
      else finestra.requestAnimationFrame(pas);
    };
    finestra.requestAnimationFrame(pas);
  });
  /** Resol true quan #root té fills. Un sol MutationObserver, només childList de #root, desconnectat en acabar. */
  const arrelAmbFills = () => {
    const teFills = () => Boolean(arrel) && Number(arrel.childElementCount) > 0;
    if (teFills()) return Promise.resolve(true);
    const Observador = finestra?.MutationObserver;
    if (!arrel || typeof Observador !== 'function') return Promise.resolve(false);
    return new Promise((resol) => {
      let observador = null;
      const desconnecta = () => { try { observador?.disconnect(); } catch { /* res */ } desconnexions.delete(desconnecta); };
      const acaba = () => { desconnecta(); resol(true); };
      try {
        observador = new Observador(() => { if (teFills()) acaba(); });
        observador.observe(arrel, { childList: true });
      } catch {
        desconnecta();
        resol(false);
        return;
      }
      desconnexions.add(desconnecta);
      if (teFills()) acaba();
    });
  };
  const salutDeSerie = async () => {
    try {
      await pintat;
      await esperaFotogrames(2);
    } catch { /* el de sèrie és sa per definició: no hi ha res on tornar */ }
    return true;
  };
  const salutOta = async () => {
    try {
      await pintat;
      if (!(await esperaFotogrames(2))) return false;
      if (!(await arrelAmbFills())) return false;
      return errorsFatals === 0;
    } finally {
      deixaDEscoltarErrors();
    }
  };

  /* ── La política d'este binari ────────────────────────────────────────────────────────────── */
  const ambPolitica = politicaOtaCompleta(politica) && typeof llancament === 'string' && LLANCAMENT.test(llancament);
  const motiuSensePolitica = politicaOtaCompleta(politica) ? MOTIUS_OTA.SENSE_CRYPTO : MOTIUS_OTA.SENSE_POLITICA;
  let seleccio = null;
  let seleccioP256 = null;
  const perfilNatiu = (ambSubtle) => selectNativeManifestProfile({
    expectedSchema: ESQUEMA_MANIFEST_OTA,
    nativeProfile: PERFIL_NATIU_OTA,
    nativeKeySpkiSha256: politica.empremta,
    channel: CANAL_OTA,
    endpoints: ENDPOINTS_OTA
  }, { subtle: ambSubtle });
  /** La selecció fresca (la millor capacitat local) o, per a un candidat retingut P-256, la del seu perfil (OTA-C1-03). */
  const selecciona = (alg = null) => {
    if (alg === P256) {
      seleccioP256 ??= perfilNatiu(subtleSenseEd25519(subtle));
      return seleccioP256;
    }
    seleccio ??= perfilNatiu(subtle);
    return seleccio;
  };
  const verifica = async (wire, { nowMs, build, versio, alg = null, ...extra }) => verifySelectedNativeManifest(wire, await selecciona(alg), {
    channel: CANAL_OTA,
    nativeKeySpkiSha256: politica.empremta,
    nativeRsaSignatureBytes: BYTES_SIGNATURA_RSA_OTA,
    nativeBuild: build,
    nativeVersion: versio,
    highestBuildSeq: x2.highWater,
    nowMs,
    maxBundleBytes: MIDA_MAXIMA_PAQUET_OTA,
    allowedOrigins: [...ORIGENS_PAQUET_OTA],
    ...extra
  }, politica.confianca, { subtle });

  /** La identitat del paquet que s'executa, del seu propi origen; JSON canònic estricte i acotat, o null. */
  const llegeixIdentitat = async () => {
    if (typeof fetchImpl !== 'function') return null;
    try {
      const resposta = await fetchImpl(RUTA_IDENTITAT, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
      if (!resposta?.ok) return null;
      const text = await llegeixAcotat(resposta, MIDA_MAXIMA_IDENTITAT_OTA);
      const json = JSON.parse(text);
      if (!json || typeof json !== 'object' || Array.isArray(json) || canonicalJson(json) !== text) return null;
      return json;
    } catch {
      return null;
    }
  };

  /* ── L'arrencada ──────────────────────────────────────────────────────────────────────────── */
  const arrencaSensePolitica = async () => {
    const bundleId = idDelPaquet(await natiu.getCurrentBundle());
    if (bundleId === null) {
      await salutDeSerie();
      await natiu.ready();
      return anota('arrencada', ESTATS_OTA.INERT, motiuSensePolitica);
    }
    // Sense confiança no s'autoritza cap paquet: cap al de sèrie.
    await natiu.reset();
    await natiu.reload();
    return anota('arrencada', ESTATS_OTA.RECUPERANT, motiuSensePolitica);
  };

  /* OTA-C1-01 · Una recàrrega en calent: el diari ha programat un candidat, el natiu el té com a «següent» i el
     que s'executa encara és l'actiu del diari (null = el de sèrie). Un llançament en fred que ja l'aplica té el
     candidat com a actual. getNextBundle va directe al connector: si falla, no existix o respon estrany, no és cap
     motiu de l'arrencada, només el camí normal. */
  const esRecarregaEnCalent = async (bundleId) => {
    if (x2?.phase !== 'scheduled' || !x2.candidate || bundleId === x2.candidate.bundle_id) return false;
    if (bundleId !== (x2.active?.bundle_id ?? null)) return false;
    try {
      const seguent = await connector.getNextBundle();
      return Boolean(seguent) && typeof seguent === 'object' && seguent.bundleId === x2.candidate.bundle_id;
    } catch {
      return false;
    }
  };
  /** La recàrrega en calent, sense observar ni tocar el diari; null si l'actiu no es reconeix (camí normal). */
  const arrencaEnCalent = async (bundleId, nowMs) => {
    if (bundleId !== null && !esIdentitatDelActiu(await llegeixIdentitat(), x2.active, nowMs)) return null;
    const sa = bundleId === null ? await salutDeSerie() : await salutOta();
    // Sense ready() i sense reset(): l'actiu ja va arrencar sa en este procés i el candidat programat és la sortida.
    if (!sa) return anota('arrencada', ESTATS_OTA.ERROR, MOTIUS_OTA.SALUT, { recarrega: true });
    await natiu.ready();
    return anota('arrencada', ESTATS_OTA.SA, MOTIUS_OTA.PROGRAMADA, { recarrega: true });
  };

  let bundleIdArrencada;
  const arrencaAmbPolitica = async () => {
    const [actual] = await Promise.all([natiu.getCurrentBundle(), Promise.resolve(binari).catch(() => null)]);
    const bundleId = idDelPaquet(actual);
    bundleIdArrencada = bundleId;
    buildActual = buildDelBinari(plataforma, true);
    const versio = versioDelBinari(plataforma);
    await preparaMagatzem();
    const restaurat = restaura();
    x2 = restaurat.estat;
    if (restaurat.motiu) anota('diari', ESTATS_OTA.ARRENCANT, restaurat.motiu);
    const nowMs = instant();
    let motiuEnCalent = null;
    if (await esRecarregaEnCalent(bundleId)) {
      const enCalent = await arrencaEnCalent(bundleId, nowMs);
      if (enCalent) return enCalent;
      motiuEnCalent = MOTIUS_OTA.IDENTITAT;
    }
    let identitat = null;
    let autoritzacio = null;
    let motiuAutoritzacio = null;
    if (bundleId !== null) {
      identitat = await llegeixIdentitat();
      if (!identitat) motiuAutoritzacio = MOTIUS_OTA.IDENTITAT;
      else if (!x2.candidate) motiuAutoritzacio = restaurat.motiu ?? MOTIUS_OTA.AUTORITZACIO;
      else if (buildActual === null) motiuAutoritzacio = MOTIUS_OTA.BUILD_DESCONEGUDA;
      else if (versio === null) motiuAutoritzacio = MOTIUS_OTA.VERSIO_DESCONEGUDA;
      else {
        try {
          // OTA-C1-03 · Amb el perfil amb què es va baixar (el sobre del diari); sense, la selecció fresca.
          autoritzacio = await verifica(canonicalJson(x2.candidate), {
            nowMs, build: buildActual, versio, allowCurrentSequence: true, expectedCurrentBundleId: bundleId, alg: perfilDe(x2.candidate)
          });
        } catch (error) {
          motiuAutoritzacio = motiuDeVerificacio(error);
          if (motiuAutoritzacio === MOTIUS_OTA.CADUCAT) motiuAutoritzacio = motiuDePublicacio(canonicalJson(x2.candidate), nowMs);
        }
      }
    }
    let observacio = observeNativeLaunch(x2, { bundleId }, identitat, llancament, autoritzacio, nowMs);
    if (observacio.resetAndReloadBuiltin && bundleId === null) {
      /* El de sèrie amb un diari pendent (p. ex. l'arrencada anterior es va tancar a mitges): es deixa constància
         de la recuperació i es torna a observar en este mateix llançament. Cap reset() ni reload(). */
      await persisteix(observacio.state);
      anota('arrencada', ESTATS_OTA.ARRENCANT, motiuDeResultat(observacio.state.lastOutcome));
      observacio = observeNativeLaunch(observacio.state, { bundleId: null }, null, llancament, null, nowMs);
    }
    if (observacio.resetAndReloadBuiltin) {
      const resultat = observacio.state.lastOutcome;
      const motiu = resultat === 'boot_unauthorized' ? (motiuAutoritzacio ?? MOTIUS_OTA.AUTORITZACIO)
        : resultat === 'native_bundle_mismatch' ? (motiuEnCalent ?? restaurat.motiu ?? MOTIUS_OTA.NATIU_CANVIAT)
          : motiuDeResultat(resultat);
      await persisteix(observacio.state);
      // La diagnosi abans de recarregar: després de reload() este document ja no hi és.
      const resultatRecuperacio = anota('arrencada', ESTATS_OTA.RECUPERANT, motiu);
      await natiu.reset();
      await natiu.reload();
      return resultatRecuperacio;
    }
    const deSerie = bundleId === null;
    const resolt = await completeNativeHealth({
      state: observacio.state,
      launchId: llancament,
      native: deSerie ? natiuDeSerie : natiu,
      persist: persisteix,
      checkHealth: deSerie ? salutDeSerie : salutOta
    });
    if (resolt.resetAndReloadBuiltin) {
      // Al de sèrie, ready() ja ha aturat el rellotge: el llançament següent reconcilia el diari, sense recarregar.
      return anota('arrencada', deSerie ? ESTATS_OTA.ERROR : ESTATS_OTA.RECUPERANT, motiuDeResultat(resolt.state.lastOutcome),
        deSerie ? { reinicisEvitats } : {});
    }
    return anota('arrencada', ESTATS_OTA.SA, deSerie ? MOTIUS_OTA.DE_SERIE : MOTIUS_OTA.PAQUET_OTA);
  };

  if (ambPolitica) escoltaErrors();
  const arrencada = (ambPolitica ? arrencaAmbPolitica() : arrencaSensePolitica())
    .catch((error) => anota('arrencada', ESTATS_OTA.ERROR,
      fallada ?? error?.motiu ?? (codiDe(error) === 'ready_result' ? MOTIUS_OTA.READY_FALLIT : MOTIUS_OTA.NATIU)))
    .finally(deixaDEscoltarErrors);

  /* ── La comprovació ───────────────────────────────────────────────────────────────────────── */
  let enCurs = null;
  let darrera = -Infinity;
  let espera = 0;
  let fallades = 0;
  let senseReintent = null;
  let escoltant = false;
  const visible = () => document?.visibilityState !== 'hidden';
  const correcta = (estat, motiu, extra) => {
    fallades = 0;
    espera = INTERVAL_MINIM_CONSULTES_MS;
    return anota('comprovacio', estat, motiu, extra);
  };
  const fallida = (motiu, extra) => {
    fallades += 1;
    espera = Math.min(RETROCES_FALLADA_MS[fallades - 1] ?? INTERVAL_MINIM_CONSULTES_MS, INTERVAL_MINIM_CONSULTES_MS);
    return anota('comprovacio', ESTATS_OTA.ERROR, motiu, { fallades, ...extra });
  };
  const deixaDeReintentar = (motiu, extra) => {
    senseReintent = motiu;
    return anota('comprovacio', ESTATS_OTA.ERROR, motiu, extra);
  };

  /* OTA-C1-05 · Les baixades fallides: per sessió (per bundle_id) i persistents ({ bundle_id, build_seq,
     fallades }, una sola entrada: la del darrer paquet que ha fallat). La confirmació del comptador es completa abans de resoldre la comprovació;
     una fallada de persistència atura els reintents de la sessió. */
  const falladesDeSessio = new Map();
  const llegeixFalladesBaixada = () => {
    try {
      const text = magatzemViu()?.getItem?.(CLAU_FALLADES_BAIXADA_OTA);
      if (typeof text !== 'string' || text.length > MIDA_MAXIMA_FALLADES) return null;
      const json = JSON.parse(text);
      if (!json || typeof json !== 'object' || Array.isArray(json) || Object.keys(json).sort().join('|') !== 'build_seq|bundle_id|fallades'
        || typeof json.bundle_id !== 'string' || !LLANCAMENT.test(json.bundle_id) || !Number.isSafeInteger(json.build_seq)
        || !Number.isSafeInteger(json.fallades) || json.fallades < 1) return null;
      return json;
    } catch {
      return null;
    }
  };
  const falladesPersistides = (m) => {
    const anotades = llegeixFalladesBaixada();
    return anotades && anotades.bundle_id === m.bundle_id && anotades.build_seq === m.build_seq ? anotades.fallades : 0;
  };
  const anotaFalladaBaixada = async (m) => {
    const persistides = falladesPersistides(m) + 1;
    try {
      const lloc = magatzemViu();
      if (typeof lloc?.setItem !== 'function') throw ambMotiu(MOTIUS_OTA.PERSISTENCIA);
      lloc.setItem(CLAU_FALLADES_BAIXADA_OTA, JSON.stringify({ bundle_id: m.bundle_id, build_seq: m.build_seq, fallades: persistides }));
      await confirmaMagatzem();
    } catch { throw ambMotiu(MOTIUS_OTA.PERSISTENCIA); }
    const deSessio = (falladesDeSessio.get(m.bundle_id) ?? 0) + 1;
    falladesDeSessio.set(m.bundle_id, deSessio);
    return { persistides, deSessio };
  };

  /** El manifest de l'endpoint fixat: GET sense galetes ni Referer, cap redirecció, tall de 5 s, 16 KiB com a molt. */
  const baixaManifest = async (url) => {
    if (typeof fetchImpl !== 'function') throw ambMotiu(MOTIUS_OTA.XARXA);
    let control = null;
    try { control = typeof AbortController === 'function' ? new AbortController() : null; } catch { control = null; }
    const rellotge = typeof finestra?.setTimeout === 'function' ? finestra : globalThis;
    let temporitzador = null;
    const tall = new Promise((_, rebutja) => {
      temporitzador = rellotge.setTimeout(() => {
        try { control?.abort(); } catch { /* res */ }
        rebutja(ambMotiu(MOTIUS_OTA.XARXA));
      }, TEMPS_MAXIM_CONSULTA_MS);
    });
    const lectura = (async () => {
      let resposta;
      try {
        resposta = await fetchImpl(url, {
          method: 'GET',
          cache: 'no-cache',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
          headers: { Accept: 'application/json' },
          ...(control ? { signal: control.signal } : {})
        });
      } catch {
        throw ambMotiu(MOTIUS_OTA.XARXA);
      }
      if (!resposta?.ok) throw ambMotiu(`http-${Number.isSafeInteger(resposta?.status) ? resposta.status : 0}`);
      return llegeixAcotat(resposta, MAX_MANIFEST_BYTES);
    })();
    try {
      return await Promise.race([lectura, tall]);
    } finally {
      try { rellotge.clearTimeout(temporitzador); } catch { /* res */ }
      lectura.catch(() => {});
      tall.catch(() => {});
    }
  };

  /** downloadBundle amb les opcions exactes; un paquet que ja hi és (ni l'actual ni el següent) s'esborra i es torna a baixar una vegada. */
  const descarrega = async (opcions) => {
    const exactes = { artifactType: opcions.artifactType, bundleId: opcions.bundleId, url: opcions.url, signature: opcions.signature };
    try {
      await natiu.downloadBundle(exactes);
    } catch (error) {
      if (error?.code !== 'BUNDLE_ALREADY_EXISTS') throw error;
      const [actual, seguent] = await Promise.all([natiu.getCurrentBundle(), natiu.getNextBundle()]);
      if (actual?.bundleId === exactes.bundleId || seguent?.bundleId === exactes.bundleId) throw error;
      await natiu.deleteBundle({ bundleId: exactes.bundleId });
      await natiu.downloadBundle(exactes);
    }
  };

  const comprovaAra = async () => {
    const inici = await arrencada;
    if (aturat) return anota('comprovacio', estatActual, MOTIUS_OTA.ATURAT);
    if (inici.estat !== ESTATS_OTA.SA) return Object.freeze({ estat: inici.estat, motiu: inici.motiu });
    if (senseReintent) return anota('comprovacio', ESTATS_OTA.ERROR, senseReintent);
    if (x2?.phase === 'scheduled') return anota('comprovacio', ESTATS_OTA.PROGRAMADA, MOTIUS_OTA.PROGRAMADA);
    if (!visible()) return anota('comprovacio', estatActual, MOTIUS_OTA.SEGON_PLA);
    if (finestra?.navigator?.onLine === false) return anota('comprovacio', estatActual, MOTIUS_OTA.XARXA);
    const build = buildDelBinari(plataforma, true);
    const versio = versioDelBinari(plataforma);
    if (build === null) return anota('comprovacio', estatActual, MOTIUS_OTA.BUILD_DESCONEGUDA);
    if (versio === null) return anota('comprovacio', estatActual, MOTIUS_OTA.VERSIO_DESCONEGUDA);
    const nowMs = instant();
    // En valor absolut: un rellotge que torna arrere no deixa l'OTA muda per hores.
    if (Math.abs(nowMs - darrera) < espera) return anota('comprovacio', estatActual, MOTIUS_OTA.INTERVAL);
    darrera = nowMs;
    fallada = null;
    anota('comprovacio', ESTATS_OTA.COMPROVANT, null);

    let triat;
    try { triat = await selecciona(); } catch { return deixaDeReintentar(MOTIUS_OTA.SENSE_CRYPTO); }
    let wire;
    try { wire = await baixaManifest(triat.endpoint); } catch (error) { return fallida(error?.motiu ?? MOTIUS_OTA.XARXA); }
    if (aturat) return anota('comprovacio', estatActual, MOTIUS_OTA.ATURAT);

    let manifest;
    try {
      manifest = await verifica(wire, { nowMs, build, versio, allowCurrentSequence: false });
    } catch (error) {
      const motiu = motiuDeVerificacio(error);
      if (motiu === MOTIUS_OTA.DEGRADACIO) {
        /* El cas de cada dia: el manifest porta la seqüència de la marca (o una de més vella, que es refusa).
           Si eixa marca és per damunt del codi i corre el de sèrie, una OTA s'ha revertit (OTA-C1-03): no és «al dia». */
        let seq = null;
        try { seq = JSON.parse(wire).build_seq; } catch { seq = null; }
        if (seq !== x2.highWater) return correcta(ESTATS_OTA.AL_DIA, MOTIUS_OTA.DEGRADACIO);
        return correcta(ESTATS_OTA.AL_DIA, bundleIdArrencada === null && x2.highWater > SEQ_DEL_CODI ? MOTIUS_OTA.REVERTIT : MOTIUS_OTA.AL_DIA);
      }
      if (motiu === MOTIUS_OTA.SIGNATURA || motiu === MOTIUS_OTA.SENSE_CRYPTO) return deixaDeReintentar(motiu);
      return fallida(motiu === MOTIUS_OTA.CADUCAT ? motiuDePublicacio(wire, nowMs) : motiu);
    }

    let bloquejats;
    try { bloquejats = await natiu.getBlockedBundles(); } catch { return fallida(MOTIUS_OTA.NATIU); }
    if (!Array.isArray(bloquejats?.bundleIds)) return fallida(MOTIUS_OTA.NATIU);
    if (bloquejats.bundleIds.includes(manifest.bundle_id)) return correcta(ESTATS_OTA.AL_DIA, MOTIUS_OTA.BLOQUEJAT, { bundleId: manifest.bundle_id });
    if (aturat) return anota('comprovacio', estatActual, MOTIUS_OTA.ATURAT);
    // OTA-C1-05 · Un paquet que ja ha fallat MAXIM_FALLADES_BAIXADA vegades no es torna a baixar fins a una seq nova.
    const jaFallades = falladesPersistides(manifest);
    if (jaFallades >= MAXIM_FALLADES_BAIXADA) {
      return deixaDeReintentar(MOTIUS_OTA.DESCARREGA, { bundleId: manifest.bundle_id, seq: manifest.build_seq, falladesPaquet: jaFallades });
    }

    let pla;
    try { pla = planNativeDownload(x2, manifest, llancament, nowMs); } catch { return fallida(MOTIUS_OTA.DEGRADACIO); }
    anota('comprovacio', ESTATS_OTA.BAIXANT, null, { bundleId: manifest.bundle_id, seq: manifest.build_seq });
    try {
      await descarrega(pla.downloadBundle);
    } catch (error) {
      let anotades;
      try { anotades = await anotaFalladaBaixada(manifest); } catch { return deixaDeReintentar(MOTIUS_OTA.PERSISTENCIA); }
      const { persistides, deSessio } = anotades;
      const extra = { bundleId: manifest.bundle_id, seq: manifest.build_seq, falladesPaquet: persistides };
      // La signatura RSA del zip la verifica el natiu: un refús no es reintenta en esta sessió.
      if (/signature/i.test(String(error?.message ?? ''))) return deixaDeReintentar(MOTIUS_OTA.SIGNATURA, extra);
      // OTA-C1-05 · Una fallada determinista (descompressió, disc ple) no torna a baixar el zip sencer a cada primer pla.
      if (deSessio >= MAXIM_FALLADES_BAIXADA_SESSIO || persistides >= MAXIM_FALLADES_BAIXADA) return deixaDeReintentar(MOTIUS_OTA.DESCARREGA, extra);
      return fallida(MOTIUS_OTA.DESCARREGA, extra);
    }
    // OTA-C1-03 · El perfil amb què s'ha admés el candidat viatja al sobre del diari des de 'scheduled'.
    perfils.set(canonicalJson(manifest), triat.alg);
    try {
      const programacio = planNativeSchedule(nativeDownloadCompleted(pla.state, manifest.bundle_id), llancament);
      fallada = null;
      await commitNativeSchedule(programacio, { persist: persisteix, native: natiu });
    } catch {
      // OTA-C1-05 · Sense diari no es pot programar: cap altra baixada en esta sessió.
      if (fallada === MOTIUS_OTA.PERSISTENCIA) return deixaDeReintentar(MOTIUS_OTA.PERSISTENCIA);
      // 'scheduled' ja és al diari (la marca no baixa): no es torna a provar en esta sessió.
      return deixaDeReintentar(MOTIUS_OTA.PROGRAMACIO);
    }
    // Cap reload(): el natiu l'aplica a la pròxima arrencada.
    return correcta(ESTATS_OTA.PROGRAMADA, MOTIUS_OTA.PROGRAMADA, { bundleId: manifest.bundle_id, seq: manifest.build_seq });
  };

  const comprova = () => {
    if (aturat) return Promise.resolve(Object.freeze({ estat: estatActual, motiu: MOTIUS_OTA.ATURAT }));
    // Sense política no hi ha res a tornar a comprovar: cap escolta.
    if (ambPolitica) escolta();
    if (enCurs) return enCurs;
    enCurs = comprovaAra()
      .catch(() => fallida(fallada ?? MOTIUS_OTA.NATIU))
      .finally(() => { enCurs = null; });
    return enCurs;
  };
  const enTornarVisible = () => { if (document?.visibilityState === 'visible') comprova(); };
  const enReprendre = () => { comprova(); };
  function escolta() {
    if (escoltant || typeof document?.addEventListener !== 'function') return;
    escoltant = true;
    try {
      document.addEventListener('visibilitychange', enTornarVisible);
      document.addEventListener('resume', enReprendre);
    } catch { /* sense escoltes, només la comprovació d'ara */ }
  }

  const atura = () => {
    if (aturat) return;
    aturat = true;
    deixaDEscoltarErrors();
    for (const desconnecta of [...desconnexions]) desconnecta();
    if (escoltant) {
      try {
        document.removeEventListener('visibilitychange', enTornarVisible);
        document.removeEventListener('resume', enReprendre);
      } catch { /* res */ }
    }
  };

  return Object.freeze({ arrencada, comprova, atura });
}
