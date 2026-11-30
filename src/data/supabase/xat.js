import { previaFilServidor } from './previaFilServidor.js';
/**
 * @module supabase/xat
 * @description Adaptador del Xat (F0): escriptura només per RPC idempotent,
 *   historial per cursor de `seq`, marques de rebut i llegit, i avisos per
 *   canal privat de Realtime. Quan `runtimeDataMode !== 'remote'` delega al
 *   magatzem en memòria `localXat` (mode seed).
 * @contract Noms del nucli intactes; signatures ampliades de manera compatible.
 *   - loadFils(config) → Conversa[]. En remot, a la cua, les files d'ajuda
 *     que encara falten (Conversa.perDefecte, xatsPerDefecte.js): no són fils
 *     del servidor i el seu id no és cap UUID.
 *   - loadMissatges(filId, config { abansDeSeq | despresDeSeq, limit }) → Missatge[] per `seq` ascendent
 *   - enviaMissatge(filId, cos | { id, text, tipus, respostaA, metadades }, config) → Missatge
 *   - marcaLlegit(filId, config { llegitFinsSeq, rebutFinsSeq }) → { llegitFinsSeq, rebutFinsSeq }
 *   - creaFilDirecte(altreUsuariId, titol, config) → filId. En remot,
 *     altreUsuariId ha de ser un UUID (crea_fil_directe, p_altre_usuari uuid):
 *     la resta es rebutja abans de cap crida amb `code: 'DESTINATARI_INVALID'`
 *     (W4-10). La interfície no ho comprova: és una regla d'este proveïdor.
 *   - carregaMembres(text, config) → { usuari_id, nom, fil_id }[]
 *   - subscribeToXat(filId, callback, config) → { subscription, error }
 *   - unsubscribeFromXat(subscription, config)
 *   Capacitat opcional 'xatDePagina' (T63.2 i T67, migració 2609282100):
 *   - obriFilDePagina(objecte, config) → { filId, fils: Conversa[] } o null si
 *     el subjecte no té xat. El servidor NO fa participant a qui l'obri: els
 *     fils que encara no has escrit tornen amb `participant: false`.
 *   - Per a un d'eixos fils, `config.visitant` fa que loadMissatges el llija
 *     sense ser-ne participant (xat_llig_fil_de_pagina) i que enviaMissatge hi
 *     entre abans del primer missatge (xat_entra_al_fil_de_pagina).
 *   - Sense la migració, la funció no existix (PGRST202 o 404) i es rebutja
 *     amb `codi: 'sense-capacitat'`. L'absència es recorda per node i poble
 *     fins que es torna a carregar la pàgina: les crides següents ja no van
 *     al servidor (reiniciaMemoriaXatDePagina, per a les proves).
 *   Capacitat opcional 'silenciXat' (B8C-2, marató 261101_2143):
 *   - silenciaFil({ filId, durada }, config) → { silenciatFinsAl } amb
 *     xat_silencia(p_fil_id, p_durada) de B8-SERVIDOR §2.9 (al final del fitxer).
 * @errors Tot error llançat porta `code` i `retriable`. El text del servidor es
 *   conserva quan comença per `SDP-XAT-`; xarxa, temps d'espera i cancel·lació
 *   són reintentables, els codis SDP no (llevat de SDP-XAT-429, el límit de
 *   missatges, que es buida als 5 s). Excepció: els codis de
 *   MISSATGES_SDP_HUMANS porten un text per a la persona (el `code` no
 *   canvia i el text del servidor queda a `cause`).
 */

import { getClient } from './config.js';
import { capturaSessio, jwtPerBackend, usuariDeSessio, versioSessio } from '../identitat.js';
import { despertaXatConfirmat } from './despertaXat.js';
import { DURADES_SILENCI, finsAlDelSilenci, subjecteDeXat } from '../contracte.js';
import { CLAU_CANAL_BETA_TESTERS, PREFIX_PER_DEFECTE, ambXatsPerDefecte, vestixLaIAIA } from '../xatsPerDefecte.js';
import { generateUUID, getResolvedConfig } from './runtime.js';
import { handleError } from './utils.js';

const LIMIT_PER_DEFECTE = 50;
const LIMIT_MAXIM = 100;
const TEXT_MAXIM = 4096;
const RE_CODI_SDP = /SDP-XAT-\d{3}/;
/* W4-10 · Les persones i les entitats de Supabase són UUID (2609272200_xat_entitats.sql). */
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES_CONEGUDES = new Set(['SESSIO_CADUCADA', 'NO_TROBAT', 'DUPLICAT', 'SENSE_PERMIS', 'XARXA']);
/* CUR-06 · El SDK reutilitza el canal per topic. El handle públic identifica
   una alta, mai el canal físic compartit. Cap pool reté un client abandonat. */
const canalsPerClient = new WeakMap();
const subscripcions = new WeakMap();

function comprovaSenyal(config) {
  if (config.signal?.aborted) throw new DOMException('Operació cancel·lada', 'AbortError');
}
/* CUR-02 (261025) · Cada RPC té un termini propi, també sense senyal extern.
   La cursa liquida qui espera encara que el transport ignore abort; els seus
   resultats tardans queden consumits i no passen al mapper ni a la cua. */
const TEMPS_RPC_MS = 30_000;
async function ambSenyal(query, config) {
  comprovaSenyal(config);
  const extern = config.signal;
  const controlador = new AbortController();
  let rebutja;
  let tall = null;
  const interrupcio = new Promise((_resol, reject) => { rebutja = reject; });
  const interromp = (nom, missatge) => {
    if (tall) return;
    tall = new DOMException(missatge, nom);
    rebutja(tall);
    controlador.abort();
  };
  const cancela = () => interromp('AbortError', 'Operació cancel·lada');
  extern?.addEventListener('abort', cancela, { once: true });
  const timer = setTimeout(() => interromp('TimeoutError', 'El servidor del xat no ha respost a temps.'), TEMPS_RPC_MS);
  /* S'enganxen els dos gestors abans d'entrar al SDK: un abort síncron dins
     d'abortSignal tampoc deixa un rebuig sense consumidor. */
  const peticio = Promise.resolve().then(() => {
    if (tall) throw tall;
    return typeof query.abortSignal === 'function' ? query.abortSignal(controlador.signal) : query;
  });
  try {
    return await Promise.race([interrupcio, peticio]);
  } finally {
    clearTimeout(timer);
    extern?.removeEventListener('abort', cancela);
  }
}

/* ─────────────────────────────── Errors ─────────────────────────────── */

const jaNormalitzat = (error) => error instanceof Error && Object.hasOwn(error, 'retriable');
const errorLocal = (missatge, code, retriable = false) => Object.assign(new Error(missatge), { code, retriable });
/* R22 (A-xat-fluxos-r1-1) · La sessió desada ha caducat (o el servidor ja no
   accepta el JWT): la lectura falla i es pot reintentar quan arribe la
   renovació. El text és el de qualsevol lectura fallida de la llista. */
const errorSessioCaducada = (causa) => Object.assign(
  errorLocal('No s’han pogut carregar les converses.', 'SESSIO_CADUCADA', true),
  causa ? { cause: causa } : {}
);

/* B03 (migració 2610081543_xat_consentiment_i_metadades.sql) · Els codis SDP
   que arriben a la persona tal qual (XatSection pinta error.message al toast
   i al diàleg «Nova conversa») i que no li han de mostrar el codi cru.
   SDP-XAT-016: crea_fil_directe no obri un directe NOU amb una persona sense
   consentiment RGPD. El text no diu el motiu: el consentiment de l'altra
   persona és seu. En valencià, com la resta de textos d'este adaptador, que
   no coneix la llengua: és la reserva de la clau
   'section.xat.error.noDisponible' d'i18n.js (cinc llengües), que la
   interfície ha de traduir pel `code` (i18n.claus.test.js comprova que els
   dos textos coincidixen). No s'exporta: index.js reexporta tot xat.js com a
   part del backend.
   Onada 6 (xat per als beta testers) · Tres codis més que una persona es pot
   trobar el primer dia, amb la seua clau d'i18n (section.xat.error.*):
   SDP-XAT-003 (encara no consta com a membre del poble: noMembre), SDP-XAT-013
   (la pàgina no existix o no la pot vore: paginaNoVisible) i SDP-XAT-429 (el
   límit de 15 missatges cada 5 s de 2609080200: massaMissatges).
   Onada 8 (261009) · SDP-XAT-002: crea_fil_directe no obri un xat amb tu
   mateix ni amb una entitat que representes (ambTuMateix). «En privat» ja
   porta eixos casos al xat amb Sóc de Poble; este és el text si hi arriba
   algú per un altre camí (un enllaç ?amb= amb el seu id).
   Onada 8 (261009, revisió) · SDP-XAT-004: l'altra persona no és del poble
   (o n'ha demanat la baixa). «En privat» hi pot portar ara des de qualsevol
   publicació (noDelPoble).
   Onada 10 (261010; pla 261010_1121; decisió del Mestre del 261010) · La
   paraula «Foraster» als dos errors del poble, en les cinc llengües:
     · SDP-XAT-003 parla de TU (no constes en este poble): «Estàs en Mode
       Foraster…» (noMembre), amb el mateix remei d'eixir i tornar a entrar.
     · SDP-XAT-004 parla de L'ALTRA persona, i ara el text DIU que és
       forastera (noDelPoble). Queda DEROGADA per a este codi la regla de
       l'Onada 8 «com SDP-XAT-016, el text no diu el motiu»: l'ordre nova és
       dir-lo. SDP-XAT-016 continua sense dir-lo.
     · Risc conegut i acceptat: crea_fil_directe llança el mateix SDP-XAT-004
       també per una baixa demanada, per un id que no és de ningú i per una
       entitat que no es veu des d'este poble, i en eixos casos el text dirà
       igualment «forastera». Separar-los demana una migració nova.
     · «Foraster» volia dir fins ara només «persona sense sessió» (T22,
       components/universal/UniversalUtils.js). Ací guanya un segon sentit:
       amb sessió, però sense constar en este poble.
   localXat.js llança el seu rebuig del padró amb este mateix SDP-XAT-004 i
   este mateix text, perquè la llavor i el mode local diguen el mateix. */
const MISSATGES_SDP_HUMANS = Object.freeze({
  'SDP-XAT-002': 'No pots obrir un xat privat amb tu mateix ni amb una entitat que representes.',
  'SDP-XAT-003': 'Estàs en Mode Foraster: el xat és per a la gent d’este poble. Prova d’eixir i tornar a entrar.',
  'SDP-XAT-004': 'Esta persona és forastera en este poble.',
  'SDP-XAT-013': 'Esta pàgina ja no existix o no la pots vore.',
  'SDP-XAT-016': 'Esta persona no està disponible al xat.',
  'SDP-XAT-429': 'Has enviat molts missatges en poc de temps. Espera uns segons i torna-ho a provar.'
});

/* Onada 6 · L'únic codi SDP que es pot tornar a provar: el límit de
   missatges es buida als 5 s, i els reintents de XatContext (1, 2 i 4 s) ja
   hi arriben. La resta de codis SDP són definitius. */
const CODIS_SDP_REINTENTABLES = new Set(['SDP-XAT-429']);

/* Auditoria 261007 (B) · El text d'un fetch que no ha arribat al servidor
   (Chrome, Firefox, Safari i React Native), com RE_FETCH d'errorsBackend.js.
   SENSE àncores: postgrest-js no llança el TypeError, el torna com a objecte
   pla amb el nom davant ('TypeError: Load failed'). */
const RE_FETCH = /Failed to fetch|NetworkError|Load failed|Network request failed/i;

/**
 * Auditoria 261007 (B) · postgrest-js torna `{ data, error, status }` i deixa
 * l'estat HTTP a la RESPOSTA, no a l'error (0 si el fetch ha fallat, 5xx si
 * la passarel·la o el servidor han caigut). Sense eixe estat, errorDeXat no
 * sabia que eren reintentables i el missatge fallava a la primera. Es copia
 * a l'error només si l'error no en porta cap.
 */
function ambEstat(error, status) {
  if (error && typeof error === 'object' && error.status == null && Number.isFinite(status)) error.status = status;
  return error;
}

/**
 * Converteix qualsevol fallada en un Error amb `code` i `retriable`.
 * `handleError` no torna `message` (torna `error` i `details`), per això el
 * text del servidor es llig directament de l'error original.
 * Auditoria 261007 (B) · Amb el senyal de la crida ja avortat, la fallada és
 * una cancel·lació (AbortError), com promet la capçalera, encara que
 * postgrest-js l'haja tornada com un objecte pla amb estat 0.
 */
function errorDeXat(error, perDefecte, config = {}) {
  if (jaNormalitzat(error)) return error;
  const nom = error?.name;
  if (nom === 'AbortError' || nom === 'TimeoutError') {
    return Object.assign(new Error(error.message || perDefecte), { name: nom, code: nom, retriable: true, cause: error });
  }
  if (config.signal?.aborted) {
    return Object.assign(new Error('Operació cancel·lada'), { name: 'AbortError', code: 'AbortError', retriable: true, cause: error });
  }
  const text = String(error?.message || '');
  const codiSdp = RE_CODI_SDP.exec(text)?.[0];
  if (codiSdp) {
    const huma = Object.hasOwn(MISSATGES_SDP_HUMANS, codiSdp) ? MISSATGES_SDP_HUMANS[codiSdp] : text;
    return Object.assign(new Error(huma), { code: codiSdp, retriable: CODIS_SDP_REINTENTABLES.has(codiSdp), cause: error });
  }
  if (/PGRST20[25]/.test(`${error?.code ?? ''} ${text}`)) {
    return Object.assign(new Error('L’esquema del xat no està aplicat: cal executar la migració 2609270200_xat_f0_fonament.sql.'),
      { code: 'ESQUEMA', retriable: false, cause: error });
  }
  const detall = handleError(error);
  const categoria = CATEGORIES_CONEGUDES.has(detall?.error) ? detall.error : 'XAT';
  const retriable = categoria === 'XARXA' || error instanceof TypeError || error?.status === 0
    || Number(error?.status) >= 500 || RE_FETCH.test(text);
  const missatge = categoria === 'XAT' ? perDefecte : detall.details?.message || perDefecte;
  return Object.assign(new Error(missatge), { code: categoria, retriable, cause: error });
}

/* ─────────────────────────────── Mode seed ─────────────────────────────── */

async function local(config) {
  if (getResolvedConfig(config).runtimeDataMode === 'remote') return null;
  const { localXat } = await import('../localXat.js');
  return localXat;
}

/* ─────────────────────────────── Mapeig ─────────────────────────────── */

const numero = (valor) => (valor === null || valor === undefined ? null : Number(valor));

/* T63.2 · El subjecte d'un fil de pàgina: ja format (llavor) o de les columnes
   subjecte_* del servidor. La URI canònica només hi és si el node en té. */
function subjecteDeFila(f) {
  if (f.subjecte && typeof f.subjecte === 'object') return f.subjecte;
  if (!f.subjecte_tipus || f.subjecte_id === null || f.subjecte_id === undefined) return null;
  return {
    tipus: f.subjecte_tipus, id: String(f.subjecte_id), ruta: f.subjecte_ruta ?? null, titol: f.subjecte_titol ?? null,
    ...(f.subjecte_uri ? { uri: f.subjecte_uri } : {})
  };
}

function marquesXifratDeFila(f) {
  const marques = {};
  for (const [columna, camp, minim] of [['epoca_actual','epocaActual',0],['e2ee_des_de_seq','e2eeDesDeSeq',1]]) {
    if (!Object.hasOwn(f,columna)) continue;
    const n=f[columna] == null ? null : numero(f[columna]);
    if (n !== null && (!Number.isSafeInteger(n) || n < minim)) throw new TypeError('Marca xifrada del fil invàlida.');
    marques[camp]=n;
  }
  if (Object.hasOwn(f,'cap_epoca_hash')) {
    if (f.cap_epoca_hash !== null && typeof f.cap_epoca_hash !== 'string') throw new TypeError('Cap d’època invàlid.');
    marques.capEpoca=f.cap_epoca_hash;
  }
  return marques;
}
function sobreXifratDeFila(m) {
  if (m.xifrat == null) return {};
  if (m.cos !== null || typeof m.xifrat !== 'object' || Array.isArray(m.xifrat) || m.xifrat.v !== 1) throw new TypeError('Sobre xifrat de recepció invàlid.');
  return { xifrat:m.xifrat };
}

/* R21.4 · La RPC conserva la forma: el fil propi és un directe d'una sola
   persona i projecta la identitat pròpia a altres. Un singleton buit o un
   grup de pàgina no és suficient per a etiquetar-lo com a propi. */
const esFilPropi = (f, usuariId) => typeof usuariId === 'string' && Boolean(usuariId)
  && f.tipus === 'directe' && numero(f.participants) === 1
  && !subjecteDeFila(f) && !f.org_id && !f.entitatId && !(f.comEntitat ?? f.com_entitat)
  && Array.isArray(f.altres) && f.altres.length === 1
  && f.altres[0]?.id === usuariId && f.altres[0]?.tipus === 'persona';

const mapejaFil = (f, usuariId = null) => ({
  id: f.id,
  ...(f.tipus === 'grup' && f.canal_clau === CLAU_CANAL_BETA_TESTERS && typeof f.id === 'string' && RE_UUID.test(f.id)
    ? { canalClau: CLAU_CANAL_BETA_TESTERS, canalBetaTesters: true } : {}),
  ...(esFilPropi(f, usuariId) ? { esPropi: true } : {}),
  ...marquesXifratDeFila(f),
  tipus: f.tipus || 'directe',
  titol: f.titol ?? null,
  altresNoms: Array.isArray(f.altres_noms) ? f.altres_noms : [],
  /* Lògica d'Usuari · qui són els altres (id, nom, tipus, avatar) i si el fil
     és el canal d'una entitat. xat_fils_meus v2 encara no ho torna: buit i
     null fins a la migració del directori; el magatzem local ja ho omple. */
  altres: Array.isArray(f.altres) ? f.altres : [],
  entitatId: f.entitatId ?? f.org_id ?? null,
  entitatNom: f.entitatNom ?? f.entitat_nom ?? null,
  comEntitat: Boolean(f.comEntitat ?? f.com_entitat),
  imatgeUrl: f.imatge_url ?? f.imatgeUrl ?? null,
  actualitzatAl: f.actualitzat_al ?? null,
  ...previaFilServidor(f),
  ultimSeq: numero(f.ultim_seq) ?? 0,
  llegitFinsSeq: numero(f.llegit_fins_seq) ?? 0,
  rebutFinsSeq: numero(f.rebut_fins_seq) ?? 0,
  llegitPelsAltresFinsSeq: numero(f.llegit_pels_altres_fins_seq) ?? 0,
  /* R24 · xat_entrega (P0-1) · El rebut d'entrega dels altres (20261114061000,
     columna al final). Un servidor sense la columna no el porta: la propietat
     queda absent i la interfície no diu res de l'entrega, mai un 0 acreditat. */
  ...(Object.hasOwn(f, 'rebut_pels_altres_fins_seq') ? { rebutPelsAltresFinsSeq: numero(f.rebut_pels_altres_fins_seq) ?? 0 } : {}),
  noLlegits: numero(f.no_llegits) ?? 0,
  arxivatAl: f.arxivat_al ?? null,
  fixatAl: f.fixat_al ?? null,
  silenciatFinsAl: f.silenciat_fins_al ?? null,
  preferitAl: f.preferit_al ?? null,
  noLlegitManual: Boolean(f.no_llegit_manual),
  /* Contracte del Xat §2 · la comunitat i el subjecte, tal qual. */
  comunitatId: f.comunitat_id ?? f.comunitatId ?? null,
  subjecte: subjecteDeFila(f),
  /* Només les files noves (xat_fils_meus de 2609282100 i obri_fil_de_pagina)
     porten el rol, el recompte i si ja hi participes: si no hi són, no s'escriuen. */
  ...(f.rol !== null && f.rol !== undefined ? { rol: f.rol } : {}),
  ...(f.participants !== null && f.participants !== undefined ? { participants: numero(f.participants) } : {}),
  ...(typeof f.participant === 'boolean' ? { participant: f.participant } : {})
});

/* Les RPC tornen id, usuari_id, autor_nom, cos, tipus, seq, resposta_a, editat_al, esborrat_al, metadades, es_ia, creat_al. */
const mapejaMissatge = (m, filId) => ({
  id: m.id,
  ...sobreXifratDeFila(m),
  filId: m.fil_id ?? filId,
  seq: numero(m.seq),
  usuariId: m.usuari_id,
  autorNom: m.autor_nom ?? null,
  text: m.cos ?? null,
  tipus: m.tipus || 'text',
  respostaA: m.resposta_a ?? null,
  editatAl: m.editat_al ?? null,
  esborratAl: m.esborrat_al ?? null,
  metadades: m.metadades && typeof m.metadades === 'object' ? m.metadades : {},
  esIA: Boolean(m.es_ia),
  comOrgId: m.com_org_id ?? null,
  creatAl: m.creat_al
});

/* `cos` pot ser una cadena (content.js) o un objecte amb `id` per a la idempotència. */
function normalitzaCos(cos) {
  const entrada = cos !== null && typeof cos === 'object' ? cos : { text: cos };
  /* El servidor retalla els extrems (btrim): ací igual, perquè el que es pinta siga el que es guarda. */
  const text = entrada.text === null || entrada.text === undefined ? null : String(entrada.text).trim();
  const tipus = typeof entrada.tipus === 'string' && entrada.tipus ? entrada.tipus : 'text';
  /* En F0 el client només envia text; la resta de tipus són del servidor (xat_envia). */
  if (tipus !== 'text') throw errorLocal('SDP-XAT-010: tipus de missatge no admés des del client.', 'SDP-XAT-010');
  if (!text) throw errorLocal('SDP-XAT-007: missatge buit o massa llarg.', 'SDP-XAT-007');
  if (text.length > TEXT_MAXIM) throw errorLocal('SDP-XAT-007: missatge buit o massa llarg.', 'SDP-XAT-007');
  return {
    id: typeof entrada.id === 'string' && entrada.id ? entrada.id : generateUUID(),
    text,
    tipus,
    respostaA: entrada.respostaA ?? null,
    metadades: entrada.metadades && typeof entrada.metadades === 'object' ? entrada.metadades : {}
  };
}

function opcionsDePagina(config) {
  const limit = config.limit ?? LIMIT_PER_DEFECTE;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > LIMIT_MAXIM) {
    throw errorLocal(`SDP-XAT-009: el límit ha d’estar entre 1 i ${LIMIT_MAXIM}.`, 'SDP-XAT-009');
  }
  /* Mateixos límits que xat_historial (abans ≥ 1) i xat_nous (després ≥ 0). */
  const cursor = (valor, minim) => {
    if (valor === null || valor === undefined) return null;
    const n = Number(valor);
    if (!Number.isSafeInteger(n) || n < minim) throw errorLocal('SDP-XAT-009: cursor o límit invàlid.', 'SDP-XAT-009');
    return n;
  };
  return { abansDeSeq: cursor(config.abansDeSeq, 1), despresDeSeq: cursor(config.despresDeSeq, 0), limit };
}

const primeraFila = (data) => (Array.isArray(data) ? data[0] : data) || null;

/* ─────────────────────────────── Temps real ─────────────────────────────── */

/**
 * Canal privat `xat:f:<filId>`. El servidor només avisa («hi ha missatges nous
 * a partir del seq X»); les dades es demanen amb `loadMissatges({ despresDeSeq })`.
 * Si el canal falla, `callback(error, null)` i el context continua amb el sondeig.
 */
function notifica(consumidor, error, avis) {
  if (consumidor.tancat || consumidor.signal?.aborted) return;
  // El SDK pot lliurar avisos mentre la baixa física encara és pendent.
  try { consumidor.vigent?.(); } catch { return; }
  /* Un callback de la interfície no pot interrompre els altres consumidors. */
  try { consumidor.callback(error, avis); } catch { /* Aïllament del consumidor. */ }
}

function distribueix(canal, error, avis) {
  if (canal.fase !== 'obert') return;
  /* La còpia evita altes durant el mateix avís; notifica revalida les baixes
     que un altre callback haja fet síncronament. */
  for (const consumidor of [...canal.consumidors]) notifica(consumidor, error, avis);
}

function obriCanal(canal) {
  canal.fisic = canal.client.channel(canal.topic, { config: { private: true, broadcast: { self: false } } });
  canal.fisic.on('broadcast', { event: 'nous' }, (missatge) => {
    if (canal.fase !== 'obert') return;
    /* CUR-03 · Un avís vàlid també prova que el canal s'ha recuperat. */
    canal.error = null;
    const seq = numero(missatge?.payload?.seq);
    distribueix(canal, null, { tipus: 'nous', filId: canal.filId, seq: Number.isFinite(seq) ? seq : null });
  });
  canal.fisic.subscribe((estat, error) => {
    if (canal.fase !== 'obert') return;
    if (estat === 'CLOSED') {
      /* El SDK ja ha tret el físic. Invalidem abans d'avisar: una alta nova
         ha d'obrir-ne un altre; les baixes dels handles vells són innocues. */
      canal.fase = 'tancat';
      if (canal.pool.get(canal.topic) === canal) canal.pool.delete(canal.topic);
      const tancat = errorLocal('El canal del xat s’ha tancat.', 'XARXA', true);
      for (const consumidor of [...canal.consumidors]) {
        notifica(consumidor, tancat, null);
        consumidor.tancat = true;
        consumidor.callback = null;
        consumidor.signal = null;
      }
      canal.consumidors.clear();
      return;
    }
    /* CUR-03 · Recuperar pot haver perdut avisos: el context rellegix pel seu
       cursor i una nova fallada torna a ser visible. */
    if (estat === 'SUBSCRIBED') {
      if (canal.error) {
        canal.error = null;
        distribueix(canal, null, { tipus: 'nous', filId: canal.filId, seq: null });
      }
      return;
    }
    if (canal.error || (estat !== 'CHANNEL_ERROR' && estat !== 'TIMED_OUT')) return;
    canal.error = errorDeXat(error || new Error(`El canal del xat ha quedat en estat ${estat}.`), 'No s’ha pogut obrir el canal del xat.');
    distribueix(canal, canal.error, null);
  });
}

/* Cancel·lar un waiter no interromp la baixa física compartida. */
async function esperaBaixa(canal, config) {
  comprovaSenyal(config);
  const signal = config.signal;
  if (!signal) return canal.tancament;
  let cancela;
  const interrupcio = new Promise((_resolve, reject) => {
    cancela = () => reject(new DOMException('Operació cancel·lada', 'AbortError'));
  });
  signal.addEventListener('abort', cancela, { once: true });
  try {
    return await Promise.race([canal.tancament, interrupcio]);
  } finally {
    signal.removeEventListener('abort', cancela);
  }
}

export const subscribeToXat = async (filId, callback, config = {}) => {
  let consumidor, vigent;
  try {
    const entrada = capturaSessio();
    const actor = usuariDeSessio()?.id ?? null;
    // Una renovació conserva l'entrada; eixir o reentrar com A la invalida.
    vigent = () => {
      entrada();
      if ((usuariDeSessio()?.id ?? null) !== actor) throw new DOMException('La sessió ha canviat.', 'AbortError');
    };
    comprovaSenyal(config);
    const seed = await local(config);
    vigent();
    if (seed) return seed.subscribeToXat(filId, callback, config);
    const client = await getClient(config);
    vigent();
    comprovaSenyal(config);
    let pool = canalsPerClient.get(client);
    if (!pool) { pool = new Map(); canalsPerClient.set(client, pool); }
    const topic = `xat:f:${filId}`;
    let canal = pool.get(topic);
    /* Una alta nova és una demanda explícita de reobrir: pot reintentar
       també una baixa normal fallida si la UI ja ha perdut el handle.
       Qui esperava el cicle anterior ix amb error, sense autoreintentar. */
    if (canal?.fase === 'fallit') iniciaBaixa(canal).catch(() => {});
    /* L'alta espera també el segon intent de baixa, sense tornar a unir un
       canal que el SDK encara conserva en leaving. Dues fallades fan fallback. */
    while (canal?.fase === 'tancant') {
      await esperaBaixa(canal, config);
      vigent();
      comprovaSenyal(config);
      canal = pool.get(topic);
    }
    if (canal?.fase === 'fallit') throw canal.errorDeBaixa;
    const nou = !canal;
    if (nou) {
      canal = { client, pool, topic, filId, fase: 'obert', consumidors: new Set(), error: null, fisic: null, baixa: null, tancament: null };
      pool.set(topic, canal);
    }
    const subscription = Object.freeze({});
    consumidor = { canal, callback, signal: config.signal, vigent, tancat: false, ultimaBaixa: false };
    subscripcions.set(subscription, consumidor);
    canal.consumidors.add(consumidor);
    /* La primera alta ja és present abans del subscribe: alguns errors del
       SDK són síncrons. Les altres només s'afigen al fanout existent. */
    if (nou) obriCanal(canal);
    else if (canal.error) notifica(consumidor, canal.error, null);
    vigent();
    return { subscription, error: null };
  } catch (error) {
    if (consumidor) {
      const canal = consumidor.canal;
      consumidor.tancat = true;
      canal.consumidors.delete(consumidor);
      if (!canal.consumidors.size) {
        if (canal.fisic) iniciaBaixa(canal).catch(() => {});
        else if (canal.pool.get(canal.topic) === canal) canal.pool.delete(canal.topic);
      }
    }
    const normalitzat = errorDeXat(error, 'No s’ha pogut obrir el canal del xat.', config);
    if (!config.signal?.aborted) notifica({ callback, vigent }, normalitzat, null);
    return { subscription: null, error: normalitzat };
  }
};

/* La baixa física manté el client propietari i el contracte existent: tot
   estat excepte 'error' és efectiu (també 'timed out', que Phoenix tanca).
   El primer rebuig arriba a qui crida; UN segon intent automàtic allibera el
   canal. Si també falla, queda per a un reintent explícit, sense cap bucle. */
function intentDeBaixa(canal) {
  const intent = Promise.resolve()
    .then(() => canal.client.removeChannel(canal.fisic))
    .then((estat) => {
      if (estat === 'error') throw new Error(`El canal ha tornat l’estat ${estat} en donar-se de baixa.`);
      canal.fase = 'tancat';
      if (canal.pool.get(canal.topic) === canal) canal.pool.delete(canal.topic);
    })
    .catch((cause) => {
      throw Object.assign(errorLocal('No s’ha pogut tancar el canal del xat.', 'CANAL_NO_TANCAT', true), { cause });
    })
    .finally(() => { if (canal.baixa === intent) canal.baixa = null; });
  canal.baixa = intent;
  return intent;
}

function iniciaBaixa(canal) {
  if (canal.fase === 'tancat') return Promise.resolve();
  if (canal.baixa) return canal.baixa;
  canal.fase = 'tancant';
  const primera = intentDeBaixa(canal);
  /* Es registra abans del consumidor: un reintent explícit s'afig al segon
     intent ja en marxa. Les altes esperen el cicle complet, no el primer. */
  const complet = primera.catch(() => intentDeBaixa(canal)).catch((error) => {
    if (canal.tancament === complet) {
      canal.fase = 'fallit';
      canal.errorDeBaixa = error;
    }
    throw error;
  });
  canal.tancament = complet;
  complet.catch(() => {});
  return primera;
}

export const unsubscribeFromXat = async (subscription, config = {}) => {
  if (!subscription) return;
  const consumidor = subscripcions.get(subscription);
  if (!consumidor) {
    await (await local(config))?.unsubscribeFromXat(subscription);
    return;
  }
  const canal = consumidor.canal;
  if (!consumidor.tancat) {
    consumidor.tancat = true;
    consumidor.callback = null;
    consumidor.signal = null;
    canal.consumidors.delete(consumidor);
    consumidor.ultimaBaixa = canal.consumidors.size === 0;
  }
  /* Només la lease de l'última baixa pot reintentar-ne un tancament fallit:
     una baixa anterior ja resolta continua sent un no-op per sempre. */
  if (!consumidor.ultimaBaixa) return;
  return iniciaBaixa(canal);
};

/* ─────────────────────────────── Missatges ─────────────────────────────── */

export const enviaMissatge = async (filId, cos, config = {}) => {
  try {
    comprovaSenyal(config);
    const user = usuariDeSessio();
    const epoch = versioSessio;
    const seed = await local(config);
    if (seed) return seed.enviaMissatge(filId, normalitzaCos(cos), config);
    if (!user) throw errorLocal('Cal iniciar sessió per a escriure al xat.', 'SESSIO');
    const entrada = normalitzaCos(cos);
    const supabase = await getClient(config);
    comprovaSenyal(config);
    if (usuariDeSessio()?.id !== user.id) throw errorLocal('La sessió ha canviat.', 'SESSIO');

    /* T63.2 · En un fil de pàgina que encara llegixes com a visitant, escriure
       és entrar-hi: l'alta és idempotent i la valida el servidor. */
    if (config.visitant) {
      const alta = await ambSenyal(supabase.rpc('xat_entra_al_fil_de_pagina', { p_fil_id: filId }), config);
      if (alta.error) throw ambEstat(alta.error, alta.status);
      comprovaSenyal(config);
    }

    const { data, error, status } = await ambSenyal(supabase.rpc('xat_envia', {
      p_id: entrada.id,
      p_fil_id: filId,
      p_tipus: entrada.tipus,
      p_text: entrada.text,
      p_resposta_a: entrada.respostaA,
      p_metadades: entrada.metadades
    }), config);
    if (error) throw ambEstat(error, status);
    const fila = primeraFila(data);
    /* Auditoria de Codex 261016 (P2, confirmació invàlida) · Sense un seq enter
       segur i positiu no hi ha confirmació: XatContext prendria la promesa per
       un èxit i retiraria el pendent amb un seq NaN. Postgres pot serialitzar
       el bigint com a enter decimal en text; cap coerció de booleans, arrays o
       objectes hi val. L'error és reintentable i el reintent porta el mateix
       id (xat_envia és idempotent per p_id). */
    const seq = typeof fila?.seq === 'number' || (typeof fila?.seq === 'string' && /^[0-9]+$/.test(fila.seq))
      ? Number(fila.seq) : NaN;
    if (!Number.isSafeInteger(seq) || seq < 1) {
      throw errorLocal('El servidor no ha confirmat el missatge.', 'SENSE_CONFIRMACIO', true);
    }
    despertaXatConfirmat(supabase, { missatgeId: fila.id || entrada.id, seq, signal: config.signal },
      () => usuariDeSessio()?.id === user.id && versioSessio === epoch);
    return {
      id: fila.id || entrada.id,
      filId,
      seq,
      usuariId: user.id,
      autorNom: fila.autor_nom ?? null,
      comOrgId: fila.com_org_id ?? null,
      text: entrada.text,
      tipus: entrada.tipus,
      respostaA: entrada.respostaA,
      editatAl: null,
      esborratAl: null,
      metadades: entrada.metadades,
      esIA: false,
      creatAl: fila.creat_al || new Date().toISOString()
    };
  } catch (error) {
    throw errorDeXat(error, 'No s’ha pogut enviar el missatge.', config);
  }
};

/* v1.2.29 · Gauntlet r30 (X5) · loadMissatges, marcaLlegit, loadFils,
   creaFilDirecte, carregaMembres i silenciaFil capturen l'entrada de sessió en
   començar (capturaSessio, com subscribeToXat amb N2) i la validen després de
   getClient: si mentrestant ha entrat una altra persona, o s'ha eixit i tornat
   a entrar, rebutgen amb AbortError sense cridar cap RPC amb el client nou. Una
   renovació conserva l'entrada i no les talla. Protecció PARCIAL: una crida que
   comença després de desaSessio(B) però abans que React confirme el testimoni
   nou (un temporitzador o una resposta en eixa finestra) ja captura B i passa;
   tancar-la de veres demana portar l'època de sessió a l'operació de
   XatContext (vigent(op)), que és una proposta per al Mestre. */
export const loadMissatges = async (filId, config = {}) => {
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    const opcions = opcionsDePagina(config);
    const seed = await local(config);
    if (seed) return seed.loadMissatges(filId, config);
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    /* T63.2 · Un fil de pàgina es llig sense ser-ne participant: llegir no et publica. */
    const crida = config.visitant
      ? supabase.rpc('xat_llig_fil_de_pagina', {
        p_fil_id: filId, p_abans_de_seq: opcions.abansDeSeq, p_despres_de_seq: opcions.despresDeSeq, p_limit: opcions.limit
      })
      : opcions.despresDeSeq !== null
        ? supabase.rpc('xat_nous', { p_fil_id: filId, p_despres_de_seq: opcions.despresDeSeq, p_limit: opcions.limit })
        : supabase.rpc('xat_historial', { p_fil_id: filId, p_abans_de_seq: opcions.abansDeSeq, p_limit: opcions.limit });
    const { data, error, status } = await ambSenyal(crida, config);
    if (error) throw ambEstat(error, status);
    return (Array.isArray(data) ? data : [])
      .map((m) => mapejaMissatge(m, filId))
      .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  } catch (error) {
    throw errorDeXat(error, 'No s’han pogut carregar els missatges.', config);
  }
};

export const marcaLlegit = async (filId, config = {}) => {
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    const rebut = config.rebutFinsSeq ?? config.llegitFinsSeq ?? null;
    const nomesRebut = config.rebutFinsSeq != null && (config.llegitFinsSeq == null || config.llegitFinsSeq === 0);
    const llegit = config.llegitFinsSeq ?? (nomesRebut ? 0 : null);
    if ([rebut, llegit].some(n => n !== null && (!Number.isSafeInteger(n) || n < 0))) throw errorLocal('Cursor de lectura invàlid.', 'CURSOR_INVALID');
    const seed = await local(config);
    if (seed) return seed.marcaLlegit(filId, { ...config, rebutFinsSeq: rebut, llegitFinsSeq: llegit });
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    // L’RPC antiga modifica hora i lectura manual: mai s’usa de reserva per a una entrega.
    const nom = nomesRebut ? 'xat_marca_rebut' : 'xat_marca';
    const params = nomesRebut ? { p_fil_id: filId, p_rebut_fins: rebut }
      : { p_fil_id: filId, p_rebut_fins: rebut, p_llegit_fins: llegit };
    const { data, error, status } = await ambSenyal(supabase.rpc(nom, params), config);
    if (error) {
      if (nomesRebut && (status === 404 || error.code === 'PGRST202')) throw errorLocal('Este servidor encara no té els rebuts d’entrega independents.', 'SENSE_CAPACITAT_REBUTS');
      throw ambEstat(error, status);
    }
    const fila = primeraFila(data);
    return { llegitFinsSeq: numero(fila?.llegit_fins_seq), rebutFinsSeq: numero(fila?.rebut_fins_seq) };
  } catch (error) {
    if (error?.code === 'SENSE_CAPACITAT_REBUTS') throw error;
    throw errorDeXat(error, 'No s’ha pogut marcar com a llegit.', config);
  }
};

/* ─────────────────────────────── Converses ─────────────────────────────── */

export const loadFils = async (config = {}) => {
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    const seed = await local(config);
    /* Gauntlet 261016 (Bloc 3.6: «permanentment 4 converses visibles»; i la
       IAIA a localhost) · La llavor i el local també reben les files que hi
       falten. Abans no passaven per ací: en local la llista naixia buida,
       sense la IAIA, i /xat/sdp-per-defecte:iaia acabava en un 404. El
       magatzem local fa de servidor i no en sintetitza cap, com el remot.
       Auditoria adversarial 261016 (P2) · Ací el xat públic de /iaia és un
       grup on la IAIA no contesta (localXat només fa respondre el fil
       'iaia'): no retira la fila «IAIA MarIA» (paginaDeLaIAIA: false), que
       porta al directe. Comentar a /iaia ja no se l'endú.
       Gauntlet 261016_1530 (Bloc 3.6.1) · Derogada la fila directa
       sintètica de «Sóc de Poble»: la llavor ja porta la COMUNITAT, i les dos
       juntes eren el duplicat que l'ordre prohibix. Ara només Javi i la IAIA
       (ACTORS_PERMANENTS). */
    if (seed) return ambXatsPerDefecte(await seed.loadFils(config), { paginaDeLaIAIA: false });
    const user = usuariDeSessio();
    /* Visitant anònim sense sessió: no té fils privats al servidor. Evitem la
       crida a xat_fils_meus (que tornaria 401 Unauthorized i embrutaria la consola)
       i servim directament les converses per defecte de la plataforma.
       R22 (A-xat-fluxos-r1-1) · Anònim vol dir sense cap JWT desat per a este
       backend. Amb el JWT desat però caducat (usuariDeSessio() torna null mentre
       la renovació vola, p. ex. en despertar el mòbil) no és cap visitant: una
       llista «bona» amb només les files per defecte buidava el xat i passava la
       conversa oberta a 404. És una lectura fallida i reintentable: XatContext
       conserva la llista (B04) i la renovació torna a demanar-la. */
    if (!user?.id) {
      if (jwtPerBackend(config)) throw errorSessioCaducada();
      return ambXatsPerDefecte([]);
    }
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    const tenantId = getResolvedConfig(config).tenantId;
    if (!tenantId) return [];
    const { data, error, status } = await ambSenyal(supabase.rpc('xat_fils_meus', { p_tenant_id: tenantId }), config);
    if (error) {
      /* R22 (A-xat-fluxos-r1-1) · Amb sessió, un 401 és un JWT que el servidor
         ja no accepta, no un visitant: el mateix error reintentable. */
      if (status === 401 || error?.status === 401 || error?.code === '401') throw errorSessioCaducada(error);
      throw ambEstat(error, status);
    }
    /* Ordre del Mestre (261007) · «Sóc de Poble» i la «IAIA MarIA» són a la
       llista de tota persona, també el primer dia: si encara no en té la
       conversa real, una fila sintètica a la cua (Conversa.perDefecte). La
       regla és del mòdul neutre (xatsPerDefecte.js); ací només es crida, i
       només amb la resposta del servidor: sense poble no hi ha llista, i un
       error es propaga sense cap fila inventada. La llavor ja porta els seus
       fils i no passa per ací (Gauntlet 261016: derogat, vegeu dalt; i des
       d'ara Javi Llinares també és a la cua, ACTORS_PERMANENTS).
       Gauntlet 261016_1530 (Bloc 3.6.1) · Sóc de Poble ja no hi és: el seu
       actor és la comunitat, que porta (o hi porta) la llista
       (sections/xat/actorsDelXat.js), mai un directe inventat.
       Onada 6 (tasca 12) · El xat de la IAIA es diu «IAIA MarIA» i porta la
       seua cara (vestixLaIAIA): el xat públic de /iaia que la fila obri ja no
       la canvia de nom. La llavor no en necessita: el seu fil 'iaia' ja es
       diu així, i el xat públic de la pàgina hi és un altre xat. */
    return ambXatsPerDefecte((Array.isArray(data) ? data : []).map((f) => vestixLaIAIA(mapejaFil(f, user.id))));
  } catch (error) {
    throw errorDeXat(error, 'No s’han pogut carregar les converses.', config);
  }
};

export const creaFilDirecte = async (altreUsuariId, titol = null, config = {}) => {
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    const seed = await local(config);
    if (seed) return seed.creaFilDirecte(altreUsuariId, titol, config);
    /* W4-10 · El destinatari arriba tal com el va donar el port o la URL
       (?amb=), en el format del backend que siga. Esta RPC només sap obrir un
       fil amb un UUID: un altre id es rebutja ací, sense client ni crida. */
    if (typeof altreUsuariId !== 'string' || !RE_UUID.test(altreUsuariId)) {
      throw errorLocal(
        'No es pot obrir la conversa: este servidor identifica les persones i les entitats amb un UUID, i el destinatari no en porta cap.',
        'DESTINATARI_INVALID'
      );
    }
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    const tenantId = getResolvedConfig(config).tenantId;
    if (!tenantId) throw errorLocal('No s’ha seleccionat cap poble.', 'SENSE_POBLE');
    const { data, error, status } = await ambSenyal(supabase.rpc('crea_fil_directe', {
      p_tenant_id: tenantId,
      p_altre_usuari: altreUsuariId,
      p_titol: titol
    }), config);
    if (error) throw ambEstat(error, status);
    return data;
  } catch (error) {
    throw errorDeXat(error, 'No s’ha pogut crear la conversa.', config);
  }
};

/* ─────────────────────── Xat de pàgina (T63.2, T67) ─────────────────────── */

/* La RPC no existix: el node no té la migració 2609282100. PostgREST ho diu
   amb PGRST202 o amb un 404. Un error ja normalitzat d'ací no ho és mai. */
const esFuncioAbsent = (error) => !jaNormalitzat(error)
  && (/PGRST202/.test(`${error?.code ?? ''} ${error?.message ?? ''}`) || Number(error?.status) === 404);

const senseCapacitat = (error) => Object.assign(
  new Error('Este node encara no té el xat de les pàgines (falten les migracions 2609282100_xat_de_pagina.sql i 2610042330_xat_pagina_iaia.sql).'),
  { codi: 'sense-capacitat', code: 'SENSE_CAPACITAT', retriable: false, cause: error }
);

/* F6 (Onada 5) · Memòria de la RPC absent en esta càrrega de pàgina, per node
   i poble, com la de contacte (T48, organizations.js). Una RPC que ha tornat
   PGRST202 o 404 ja no es torna a cridar: cada clic deixava un altre 404 a la
   consola. Només compta l'esquema absent, mai un SDP-XAT-0xx, la xarxa, la
   cancel·lació ni un 5xx. Aplicada la migració, cal tornar a carregar. */
const xatDePaginaAbsent = new Set();

/* Per a les proves: la memòria és del mòdul i duraria d'una prova a l'altra. */
export function reiniciaMemoriaXatDePagina() {
  xatDePaginaAbsent.clear();
}

/**
 * Troba o crea el xat comú d'una Pàgina Universal. Una entitat, un poble o
 * una organització són una comunitat: el servidor en torna la comunitat,
 * «Avisos» i «General», i marca General com a destí. La resta, un grup. El
 * servidor no et fa participant: ho seràs quan hi escrigues.
 */
export const obriFilDePagina = async (objecte, config = {}) => {
  let clau = '';
  try {
    comprovaSenyal(config);
    const seed = await local(config);
    if (seed) return seed.obriFilDePagina(objecte, config);
    const subjecte = subjecteDeXat(objecte);
    if (!subjecte) return null;
    const user = usuariDeSessio();
    if (!user) throw errorLocal('Cal iniciar sessió per a obrir el xat de la pàgina.', 'SESSIO');
    const supabase = await getClient(config);
    comprovaSenyal(config);
    if (usuariDeSessio()?.id !== user.id) throw errorLocal('La sessió ha canviat.', 'SESSIO');
    const { tenantId, supabaseUrl } = getResolvedConfig(config);
    if (!tenantId) throw errorLocal('No s’ha seleccionat cap poble.', 'SENSE_POBLE');
    /* Entre la consulta de la memòria i la crida no hi ha cap await. */
    clau = JSON.stringify(['obri_fil_de_pagina', supabaseUrl || '', tenantId]);
    if (xatDePaginaAbsent.has(clau)) throw senseCapacitat();
    /* Cap ruta: el servidor la deriva del subjecte. El títol només li val si
       el subjecte no en té cap de propi (un contingut sense títol). */
    const { data, error, status } = await ambSenyal(supabase.rpc('obri_fil_de_pagina', {
      p_tenant_id: tenantId,
      p_tipus: subjecte.tipus,
      p_id: subjecte.id,
      p_titol: subjecte.titol
    }), config);
    if (error) throw ambEstat(error, status);
    const files = Array.isArray(data) ? data : [];
    const desti = files.find((f) => f?.desti === true);
    if (!desti?.id) throw errorLocal('El servidor no ha tornat el xat de la pàgina.', 'SENSE_CONFIRMACIO');
    /* Onada 6 (tasca 12) · El mateix vestit que loadFils: obrir-lo no el reanomena. */
    return { filId: desti.id, fils: files.map((f) => vestixLaIAIA(mapejaFil(f))) };
  } catch (error) {
    if (esFuncioAbsent(error)) {
      if (clau) xatDePaginaAbsent.add(clau);
      throw senseCapacitat(error);
    }
    throw errorDeXat(error, 'No s’ha pogut obrir el xat de la pàgina.', config);
  }
};

/* La cerca va al servidor (`p_cerca`) i l'error puja: la interfície ja el pinta. */
export const carregaMembres = async (textSearch, config = {}) => {
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    const seed = await local(config);
    if (seed) return seed.carregaMembres(textSearch, config);
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    const tenantId = getResolvedConfig(config).tenantId;
    if (!tenantId) return [];
    const cerca = String(textSearch ?? '').trim();
    const { data, error, status } = await ambSenyal(supabase.rpc('membres_del_poble', {
      p_tenant_id: tenantId,
      p_cerca: cerca || null
    }), config);
    if (error) throw ambEstat(error, status);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    throw errorDeXat(error, 'No s’ha pogut carregar la llista del poble.', config);
  }
};

/* ─────────────────── Silenci d'una conversa (B8C-2, 'silenciXat') ─────────────────── */

const silenciInvalid = () => errorLocal('No es pot silenciar: la durada o la conversa no són vàlides.', 'SILENCI_INVALID');
/* Llargària màxima d'una data ISO de timestamptz: res més llarg no és una data. */
const MAXIM_TEXT_DATA = 40;

/* La data que ha posat el servidor, tal qual, si es pot llegir. Si no (una
   resposta fora de contracte, però la RPC no ha fallat i el silenci ja és
   desat): 'cap' és null i la resta, la mateixa durada amb el rellotge de
   l'aparell; el sondeig següent porta la data exacta de la fila. */
function finsDeLaResposta(valor, durada) {
  if (typeof valor === 'string' && valor.length <= MAXIM_TEXT_DATA && !Number.isNaN(Date.parse(valor))) return valor;
  return durada === 'cap' ? null : finsAlDelSilenci(durada, Date.now());
}

/* ARB-B8C2-05 · La memòria de F6 (xatDePaginaAbsent, dalt) per a xat_silencia:
   un node sense la migració 2611020417 respon 404 o PGRST202 i, en esta
   càrrega de pàgina, ja no es torna a cridar (cada silenci deixava un altre
   404 a la consola; la interfície passa al silenci en memòria). Per node i
   poble; mai per un SDP-XAT-0xx, la xarxa, la cancel·lació ni un 5xx.
   Aplicada la migració, cal tornar a carregar. */
const silenciAbsent = new Set();
const silenciNoDisponible = (cause) => Object.assign(
  errorLocal('Este servidor encara no sap silenciar converses.', 'NO-DISPONIBLE'),
  cause ? { codi: 'NO-DISPONIBLE', cause } : { codi: 'NO-DISPONIBLE' }
);

/* Per a les proves: la memòria és del mòdul i duraria d'una prova a l'altra. */
export function reiniciaMemoriaSilenci() {
  silenciAbsent.clear();
}

/**
 * B8C-2 (marató 261101_2143; Bloc B8) · silenciaFil({ filId, durada }, config)
 * → { silenciatFinsAl }. Contracte de B8-SERVIDOR §2.9: xat_silencia(p_fil_id
 * uuid, p_durada text) returns timestamptz, i la data de fi la posa el
 * rellotge del servidor ('sempre' → 9999-12-31 00:00:00 UTC, 'cap' → null).
 * Abans de cap petició: una durada fora de DURADES_SILENCI, un fil que no és
 * cap text o que és una fila d'ajuda (Conversa.perDefecte) → SILENCI_INVALID;
 * en remot, a més, un fil que no és cap UUID. En llavor, el magatzem local
 * (localXat, amb finsAlDelSilenci). Errors del servidor: sense la RPC (404 o
 * PGRST202) → NO-DISPONIBLE, i ja no es torna a cridar en esta càrrega de
 * pàgina (reiniciaMemoriaSilenci); SDP-XAT-050 → SILENCI_INVALID; SDP-XAT-006 →
 * XAT_NO_PARTICIPANT; la resta, errorDeXat (amb code i retriable).
 */
export const silenciaFil = async (dades = {}, config = {}) => {
  const filId = dades?.filId;
  const durada = dades?.durada;
  try {
    const valida = capturaSessio();
    comprovaSenyal(config);
    if (typeof durada !== 'string' || !DURADES_SILENCI.includes(durada)
      || typeof filId !== 'string' || !filId.trim() || filId.startsWith(PREFIX_PER_DEFECTE)) throw silenciInvalid();
    const seed = await local(config);
    if (seed) return await seed.silenciaFil(filId, durada, config);
    if (!RE_UUID.test(filId)) throw silenciInvalid();
    const supabase = await getClient(config);
    valida();
    comprovaSenyal(config);
    const { supabaseUrl, tenantId } = getResolvedConfig(config);
    const clau = JSON.stringify(['xat_silencia', supabaseUrl || '', tenantId || '']);
    /* Entre la consulta de la memòria i la crida no hi ha cap await. */
    if (silenciAbsent.has(clau)) throw silenciNoDisponible();
    const { data, error, status } = await ambSenyal(supabase.rpc('xat_silencia', { p_fil_id: filId, p_durada: durada }), config);
    if (error) {
      if (status === 404 || esFuncioAbsent(error)) {
        silenciAbsent.add(clau);
        throw silenciNoDisponible(error);
      }
      const codiSdp = RE_CODI_SDP.exec(String(error?.message || ''))?.[0];
      if (codiSdp === 'SDP-XAT-050') throw Object.assign(silenciInvalid(), { cause: error });
      if (codiSdp === 'SDP-XAT-006') {
        throw Object.assign(errorLocal('No eres membre d’esta conversa.', 'XAT_NO_PARTICIPANT'), { cause: error });
      }
      throw ambEstat(error, status);
    }
    return { silenciatFinsAl: finsDeLaResposta(data, durada) };
  } catch (error) {
    throw errorDeXat(error, 'No s’ha pogut canviar el silenci de la conversa.', config);
  }
};
