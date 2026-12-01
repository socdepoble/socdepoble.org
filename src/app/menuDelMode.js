/**
 * menuDelMode.js — v1.2.29 · IDEA-396 + IDEA-397 + Fortificació F3 (Kit M1) · Costura final (REV3-CI-01):
 * el TROS DIFERIT del menú de CONTROL. No és un ganxo ni viatja al nucli d'arrencada: el carrega amb import() la fulla
 * estàtica (app/menuControlActiu.js, `sincronitzaMenuControl`) des d'un efecte de la closca, després del primer pintat.
 * Poliment (REV3B-CI-MARGE) · Fins ací es deia useSeccionsDelMenuControl.js (el nom de l'antic ganxo; les seues proves
 * conserven el nom: useSeccionsDelMenuControl.idea396.test.jsx). El nom del mòdul és el del tros, i el nucli el porta
 * dins de l'import() de la fulla: un nom curt hi pesa 14 B menys.
 * Este tros NO ha de portar CSS, ni ell ni els mòduls que importa: la fulla compta que les promeses d'import() es
 * resolen en l'ordre en què s'han demanat (vegeu app/menuControlActiu.js; ho vigila menuControlActiu.test.jsx).
 *
 * Les seccions de CONTROL ixen del mode actiu del menú (`modeMenuControlActiu`): les principals dalt, en el seu ordre
 * (i les quatre primeres com a caselles de la barra mòbil: `particioBarraMobil`), i les de tots els grups del mode
 * (`sistema`, `personal`, `eines`) dins del desplegable «Sistema», sense duplicats ni pèrdua silenciosa d'entrades.
 * Versions i Legal no hi entren mai: són del peu fix de CONTROL (IDEA-397/IDEA-443). Este tros en publica només els
 * identificadors a la fulla (`publicaMenuControlActiu`); la closca els mapeja a seccions.
 *
 * Blindatges F3 (Peixet 2), els mateixos de l'antic ganxo:
 *   · Arrencada en fred (`FASE !== SEGELLAT`): espera `await host.quanLlest({ signal })` abans de descartar per
 *     `!teCapacitat('modesMenuControl')`, perquè la primera visita anònima carregue el menú quan la bandera és activa.
 *   · `seccionsDelMode` aplana tots els grups (`grups.flatMap(...)`) sense duplicats ni ocultes.
 *   · Lectura compartida i cau qualificades per `backendScope(externalConfig)` i per la persona (`usuariId`).
 *   · Invalidació en tancar sessió: SessionContext (DESPRES_DE_TANCAR) crida `oblidaMenuControlEnEixir` de la fulla,
 *     que carrega este tros si encara no ho estava i en crida `oblida` (més avall): el gestor dels modes
 *     (`oblidaModesMenuEnEixir`) purga la memòria privada de qui ix, invalida les lectures i els desats en vol i avisa
 *     (`avisaCanviModesMenuControl`); ací s'oblida la cau, la fulla torna a l'instant a la reserva de sèrie i es torna
 *     a llegir amb els darrers arguments (així, l'avís d'un desat de mode, amb la mateixa persona i configuració, torna
 *     a pintar el menú sense recarregar).
 *   · Poliment v1.2.29 (NUC-REV-01) · El resultat d'una relectura que dispara l'avís es publica però no es desa enlloc:
 *     ni a la cau ni a la lectura compartida. En eixir, l'avís arriba abans que la closca sincronitze la persona nova
 *     (ningú): els darrers arguments encara porten qui ix i la lectura ja es fa sense sessió. Si es desara, la mateixa
 *     persona, en tornar a entrar a la mateixa pàgina, trobaria a la cau el canònic de l'anònim en lloc del seu mode.
 *     Només desen les sincronitzacions que venen de la closca, que sempre porten la persona vigent.
 *   · Una fallada de lectura deixa la reserva de sèrie, sense soroll. Només mana l'última sincronització (`torn`).
 */
import { backendScope, normalizeBackendConfig } from '../config/backendConfig.js';
import { lligModesMenuControl, teCapacitat } from '../data/backendPort.js';
import {
  ENTRADES_MENU_CONTROL,
  MODE_SOC_DE_POBLE,
  avisaCanviModesMenuControl,
  modeMenuControlActiu,
  reiniciaCanvisModesMenuPerAProves,
  subscriuCanviModesMenuControl
} from '../data/modesMenuControlLectura.js';
import { FASE, estatArrencada } from '../hostEstatIntern.js';
import { publicaMenuControlActiu } from './menuControlActiu.js';

export { avisaCanviModesMenuControl };

/* L'univers del menú: les catorze entrades del mode (SECTION_ORDER sense Versions ni Legal). */
const NAVEGABLES = Object.freeze(ENTRADES_MENU_CONTROL.map((id) => Object.freeze({ id })));
const cau = new Map();
let lecturaCompartida = { clau: null, promesa: null };
let hostPromise = null;
let darrers = null;
let torn = 0;
let controlador = null;
let clauPublicada = null;

function publica(clau, ids) {
  clauPublicada = clau;
  publicaMenuControlActiu(ids);
}

function oblidaLectures() {
  cau.clear();
  lecturaCompartida = { clau: null, promesa: null };
}

function descartaClau(clau) {
  cau.delete(clau);
  if (lecturaCompartida.clau === clau) lecturaCompartida = { clau: null, promesa: null };
}

subscriuCanviModesMenuControl(() => {
  oblidaLectures();
  publica(null, null);
  if (darrers) sincronitza(...darrers, true);
});

function esperaHostLlest(signal) {
  hostPromise ||= import('../host.js').catch((err) => {
    hostPromise = null;
    throw err;
  });
  return hostPromise.then((host) => (typeof host.quanLlest === 'function' ? host.quanLlest({ signal }) : undefined));
}

/** Les seccions d'un mode a partir de la llista ordenada de seccions navegables (sense les del peu). */
export function seccionsDelMode(mode, seccionsNavegables) {
  const perId = new Map((Array.isArray(seccionsNavegables) ? seccionsNavegables : []).map((seccio) => [seccio.id, seccio]));
  const usades = new Set();
  const ocultes = new Set(Array.isArray(mode?.ocultes) ? mode.ocultes : []);
  const pren = (ids) => (Array.isArray(ids) ? ids : []).flatMap((id) => {
    const seccio = perId.get(id);
    if (!seccio || usades.has(id) || ocultes.has(id)) return [];
    usades.add(id);
    return [seccio];
  });
  const grups = Array.isArray(mode?.grups) ? mode.grups : MODE_SOC_DE_POBLE.grups;
  const principals = pren(Array.isArray(mode?.principals) ? mode.principals : MODE_SOC_DE_POBLE.principals);
  const entradesGrups = grups.flatMap((grup) => (Array.isArray(grup?.entrades) ? grup.entrades : []));
  const sistema = pren(entradesGrups);
  return Object.freeze({ principals: Object.freeze(principals), sistema: Object.freeze(sistema) });
}

/** Els identificadors que es publiquen a la fulla: els del mode, ja aplanats i nets. */
export function idsDelMode(mode) {
  const { principals, sistema } = seccionsDelMode(mode, NAVEGABLES);
  const ids = (seccions) => Object.freeze(seccions.map((seccio) => seccio.id));
  return Object.freeze({ principals: ids(principals), sistema: ids(sistema) });
}

function teLaCapacitat(externalConfig) {
  try {
    return typeof lligModesMenuControl === 'function'
      && teCapacitat('modesMenuControl', externalConfig ?? undefined) === true;
  } catch {
    return false;
  }
}

function llegix(externalConfig) {
  return Promise.resolve()
    .then(() => (externalConfig ? lligModesMenuControl(externalConfig) : lligModesMenuControl()))
    .then((dto) => modeMenuControlActiu(dto) ?? MODE_SOC_DE_POBLE);
}

function llegixCompartit(clau, externalConfig) {
  if (lecturaCompartida.clau !== clau || !lecturaCompartida.promesa) {
    const promesa = llegix(externalConfig);
    lecturaCompartida = { clau, promesa };
    promesa.catch(() => {
      if (lecturaCompartida.promesa === promesa) lecturaCompartida = { clau: null, promesa: null };
    });
  }
  return lecturaCompartida.promesa;
}

/**
 * Rep `(usuariId, externalConfig)` cada vegada que canvien (la fulla, des de l'efecte d'AppShell; arguments posicionals,
 * que pesen menys al nucli que un objecte) i publica a la fulla els identificadors del mode actiu. No llança mai, ni en
 * síncron ni en asíncron: qualsevol fallada deixa la reserva de sèrie. La fulla no hi posa cap altra guarda que la de la
 * càrrega (el segon argument de then només cobrix el rebuig de l'import()): per això el try/catch d'ací és la guarda de
 * les fallades síncrones (NUC-REV-03).
 * `perAvis` (només el subscriptor de l'avís): una relectura amb els darrers arguments que publica sense desar res.
 * @returns {Promise<void>} resolta quan s'ha publicat (o descartat) el resultat d'esta crida
 */
export function sincronitza(usuariId, externalConfig, perAvis = false) {
  try {
    return sincronitzaAra(usuariId, externalConfig, perAvis);
  } catch {
    publica(null, null);
    return Promise.resolve();
  }
}

function sincronitzaAra(usuariId = null, externalConfig = null, perAvis = false) {
  const meu = ++torn;
  controlador?.abort();
  const ctrl = new AbortController();
  controlador = ctrl;
  /* La clau i la lectura diferida han de veure la mateixa captura, també si l'amfitrió muta el seu objecte. */
  darrers = null;
  externalConfig = Object.freeze(normalizeBackendConfig(externalConfig ?? {}));
  darrers = [usuariId, externalConfig];
  const vigent = () => meu === torn && !ctrl.signal.aborted;
  const clau = JSON.stringify([backendScope(externalConfig), usuariId]);
  const disponibleAra = teLaCapacitat(externalConfig);
  if (!disponibleAra) {
    descartaClau(clau);
    publica(clau, null);
  }
  if (disponibleAra && cau.has(clau)) {
    publica(clau, cau.get(clau));
    return Promise.resolve();
  }
  /* Una persona o un àmbit nous no hereten el menú de l'anterior: la reserva fins que arribe el seu. */
  if (clauPublicada !== clau) publica(clau, null);
  return (async () => {
    let disponible = disponibleAra;
    if (!disponible && estatArrencada.fase !== FASE.SEGELLAT) {
      await esperaHostLlest(ctrl.signal);
      if (!vigent()) return;
      disponible = teLaCapacitat(externalConfig);
    }
    if (!disponible) return;
    const actiu = await (perAvis ? llegix(externalConfig) : llegixCompartit(clau, externalConfig));
    if (!vigent()) return;
    /* Una capacitat retirada mentre arribava el DTO no pot reactivar el menú ni deixar una resposta compartida. */
    if (!teLaCapacitat(externalConfig)) {
      descartaClau(clau);
      publica(clau, null);
      return;
    }
    const ids = idsDelMode(actiu);
    if (!perAvis) cau.set(clau, ids);
    publica(clau, ids);
  })().catch(() => {
    if (vigent()) publica(clau, null);
  });
}

/**
 * Poliment (REV3B-CI-MARGE) · L'oblit en eixir dels modes del menú de qui ix, el mateix que SessionContext feia amb un
 * import() propi al nucli (passar pel tros de la fulla n'estalvia 24 B nets, mesurats amb fn009): carrega el gestor (modesMenuControlAdaptador.js, un tros a banda que només porta el
 * port en llegir o desar un mode) i en crida `oblidaModesMenuEnEixir`. Torna la promesa sencera: l'eixida l'espera, i
 * si el gestor no arriba o falla, rebutja, i l'eixida ho avisa a la consola sense tallar-se (segur, de sessio.js, o
 * oblitLocalSegur, de SessionContext).
 */
export const oblida = (usuariId) => import('../data/modesMenuControlAdaptador.js')
  .then((modul) => modul.oblidaModesMenuEnEixir(usuariId));

/** Proves: oblida la lectura compartida, la cau, els darrers arguments, els canvis anunciats i el que s'ha publicat. */
export function reiniciaMenuControlPerAProves() {
  reiniciaCanvisModesMenuPerAProves();
  oblidaLectures();
  controlador?.abort();
  controlador = null;
  darrers = null;
  torn += 1;
  publica(null, null);
}
