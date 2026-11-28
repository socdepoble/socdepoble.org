/**
 * ModeracioContext.jsx — Fase D (261020, tasca 2; pla 261020_1300 · App
 * Store 1.2 i Google Play UGC) · El proveïdor ÚNIC de la moderació: el
 * conjunt de bloquejos de qui mira, les regles de què es denuncia i què
 * s'amaga (config/moderacio.js), l'amfitrió dels diàlegs (denúncia, bloqueig
 * i normes) i la porta de les normes de convivència abans de publicar. El
 * context i la seua lectura viuen a Pedra Seca
 * (components/PedraSeca/hooks/moderacioDePoble.js); el valor hi és descrit.
 * Es munta una vegada a App.jsx, per damunt del Mur i del Xat.
 *
 * BLOQUEJOS
 * ─────────
 *   · Es carreguen amb useScopedResource per àmbit (backend + qui mira):
 *     eixir, entrar amb una altra persona o canviar de backend els buida en el
 *     MATEIX pintat (Decisió 2), i una renovació del JWT els torna a demanar
 *     en segon pla sense canviar res.
 *   · Damunt, la capa optimista de la sessió ({ ambit, afegits, llevats }):
 *     bloquejar amaga a l'instant, davall del diàleg; si el servidor ho
 *     rebutja, la clau torna exactament a com era (revertix). Sense la
 *     migració ('no-disponible'), el bloqueig dura la sessió i ho diu un avís.
 *   · esPersonaBloquejada i esElementBloquejat canvien d'identitat NOMÉS quan
 *     canvia el conjunt de claus (firmaDeClaus): una renovació que torna la
 *     mateixa llista no torna a pintar cap targeta (crítica 261020, 12).
 *
 * DIÀLEGS
 * ───────
 * L'estat dels diàlegs no va al valor del context (obrir-ne un no torna a
 * pintar cap targeta). Els pinta el component `Dialegs` (la prop), després
 * dels fills i en este ordre: denúncia, bloqueig, normes. Rep tres objectes:
 *   denuncia: { obert, objectiu, potBloquejarTambe, onTanca(),
 *               onEnvia({ motiu, detall }) → Promise<{ rebuda, repetida }>,
 *               onBloqueja() }   (passa al diàleg de bloqueig, amb el mateix obridor)
 *   bloqueig: { obert, objectiu, onTanca(), onConfirma() → Promise<void> }
 *               (resol quan ja ha tancat; rebutja amb el `code` i continua obert)
 *   normes:   { obert, onTanca(motiu?), onAccepta() → Promise<void> }
 *               (onTanca declina: «Ara no», Escape, el fons i l'enllaç /legal)
 * Els errors porten `code` de CODI_MODERACIO. Cap avís (toast) dins d'un
 * modal: els de bloquejar i desbloquejar ixen amb el diàleg ja tancat. Quan
 * es tanca i l'obridor ja no és al document (la targeta o la bombolla
 * bloquejada se n'ha anat), el focus va a la llista de missatges o a `main`.
 *
 * NORMES DE CONVIVÈNCIA
 * ─────────────────────
 * Només en remot, amb sessió, amb alguna de les dues capacitats i amb un
 * amfitrió de diàlegs (sense ell ningú no podria respondre i la porta
 * penjaria l'enviament). En llavor i en local és una demostració sense
 * comunitat: la porta no s'aplica. L'acceptació es desa al servidor
 * (acceptaNormes) i es contrasta amb ell (estatNormes); este dispositiu la
 * recorda per persona a storage.js ('normes-convivencia:<id>') NOMÉS quan el
 * servidor l'ha confirmada: { versio, servidor: true }.
 * T2 (261024; Codex C-02) · En remot, sense la migració ('no-disponible') o
 * sense la capacitat normesConvivencia, acceptar rebutja amb el `code`: el
 * diàleg continua obert, no es desa res i la porta no s'obri. Un record antic
 * (la versió sola, de quan s'acceptava només al dispositiu) ja no compta: es
 * torna a preguntar al servidor. El servidor també ho exigix (SDP-MOD-428,
 * 2610241400_normes_exigides_ugc.sql). Integració 261024 (Codex C-02) · Quan
 * el servidor rebutja igualment (SDP-MOD-428: el record d'este dispositiu o
 * l'estat del servidor no valien), qui l'ha rebut crida
 * asseguraNormes({ rebutjades: true }): s'oblida el record de la versió
 * vigent, l'estat del servidor ja no les dona per acceptades fins a una
 * acceptació explícita i el diàleg es torna a obrir. Sense porta (llavor,
 * local, sense sessió o sense amfitrió) resol false: qui crida no reintenta.
 * Qui crida ho reintenta UNA sola vegada. asseguraNormes només llig refs:
 * és estable, dues crides alhora comparteixen la MATEIXA promesa, una
 * resposta tardana d'una altra persona no accepta per a la nova, i després
 * d'acceptar la crida següent resol a l'instant, encara abans del pintat.
 * Canviar d'àmbit o desmuntar resol la pendent amb false.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  acceptaNormes, bloquejaAutor, denunciaContingut, desbloquejaAutor, estatNormes, llistaBloquejos, teCapacitat
} from '../../data/backendPort.js';
import { CODI_MODERACIO, VERSIO_NORMES_CONVIVENCIA, errorDeModeracio } from '../../data/contracte.js';
/* De la font, identitat.js, com XatContext: appSeed.js només el reexporta. */
import { getDefaultUserId } from '../../data/identitat.js';
import { backendScope, normalizeBackendConfig } from '../../config/backendConfig.js';
import { delVal, getVal, setVal } from '../../config/storage.js';
import { desaBloquejosAlDispositiu, llegeixBloquejosAlDispositiu } from '../../config/bloquejosAlDispositiu.js';
import {
  TIPUS_BLOQUEIG_PUBLICACIO, afigAlCanvi, canviBuit, clauDeBloqueig, elementBloquejat, firmaDeClaus, fotoDelCanvi, fusionaBloquejos,
  llevaDelCanvi, objectiuDeContrapart, objectiuDeMissatge, objectiuDeTargeta, omple, revertix
} from '../../config/moderacio.js';
import { useSession } from './SessionContext.jsx';
import { useScopedResource } from './useScopedResource.js';
import { useToast } from '../../components/universal/NotificationContext.jsx';
import { ModeracioContext } from '../../components/PedraSeca/hooks/moderacioDePoble.js';
import { useXatSocDePoble } from '../../components/PedraSeca/hooks/xatSocDePoble.js';
import { tradueix, useTraductorOpcional } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';

const MAI = () => false;
const CAP = Object.freeze([]);

/* Els avisos que ixen d'ací, amb el diàleg ja tancat. Les claus són les de
   section.moderacio.* (i18n.js) i la reserva, el valencià: la mateixa que
   la taula de textos de la interfície. */
const AVISOS_MODERACIO = Object.freeze({
  bloqueigPublicFet: Object.freeze(['section.moderacio.bloqueig.fetPublic', 'Has bloquejat qui firma esta publicació.']),
  bloqueigFet: Object.freeze(['section.moderacio.bloqueig.fet', 'Has bloquejat {nom}.']),
  bloqueigNomesSessio: Object.freeze(['section.moderacio.bloqueig.nomesSessio',
    'Has bloquejat {nom} en esta sessió: el servidor encara no guarda els bloquejos.']),
  desbloqueigFet: Object.freeze(['section.moderacio.desbloqueig.fet', 'Has desbloquejat {nom}.']),
  senseNom: Object.freeze(['section.moderacio.bloquejos.senseNom', 'Sense nom']),
  /* R22 · El nom d'un bloqueig opac per UUID de publicació: mai l'autor. */
  autorPublic: Object.freeze(['section.moderacio.autorPublic', 'qui firma esta publicació'])
});

/* Com MurContext (potPaginar): un port sense adaptador encara instal·lat és
   «sense capacitat», mai una excepció en pintar. */
function capacitat(nom) {
  try { return teCapacitat(nom) === true; } catch { return false; }
}

/* Constant de mòdul: useScopedResource la té a la clau d'aïllament. */
const carregaBloquejos = async (_actor, config) => (capacitat('moderacio') ? llistaBloquejos(config) : []);

const clauDeNormes = (usuariId) => `normes-convivencia:${usuariId}`;
/* T2 (261024; Codex C-02) · El record d'este dispositiu, només després que
   el servidor haja confirmat la versió vigent; el que no té eixa forma (la
   cadena antiga, una altra versió) no val. */
const recordDeNormes = () => ({ versio: VERSIO_NORMES_CONVIVENCIA, servidor: true });
const esRecordVerificat = (record) => record?.versio === VERSIO_NORMES_CONVIVENCIA && record?.servidor === true;
const ESTAT_DEL_RECURS = Object.freeze({ loading: 'carregant', ready: 'llest', error: 'error' });

/* L'element amb el focus, també dins d'un shadow root (la incrustació); mai
   el cos del document. */
function focusProfund() {
  if (typeof document === 'undefined') return null;
  let actiu = document.activeElement;
  while (actiu?.shadowRoot?.activeElement) actiu = actiu.shadowRoot.activeElement;
  return actiu && actiu.tagName !== 'BODY' ? actiu : null;
}

/* On va el focus si l'obridor desapareix: la llista de missatges o el main
   (tots dos amb tabIndex -1). */
const alternatiuDe = (obridor) => obridor?.closest?.('ol.sdp-xat-missatges, main') ?? null;

/**
 * El proveïdor de la moderació. `config` és la de l'app; `Dialegs`, el
 * component que pinta els tres diàlegs (vegeu la capçalera), o null.
 */
export function ProveidorModeracio({ config, children, Dialegs = null }) {
  const { currentUser } = useSession();
  const usuariId = currentUser?.id ?? null;
  const modeDades = normalizeBackendConfig(config || {}).dataMode;
  const disponible = capacitat('moderacio');
  const ambNormes = capacitat('normesConvivencia');
  /* Qui bloqueja: la sessió o, en llavor i en local, el convidat (com joId
     a XatContext). En remot sense sessió, ningú: només es denuncia. */
  const quiSoc = usuariId || (modeDades !== 'remote' ? getDefaultUserId() : null);
  const potBloquejar = disponible && Boolean(quiSoc);
  const ambit = JSON.stringify([backendScope(config), quiSoc]);
  const recurs = useScopedResource(carregaBloquejos, null, ambit, config);
  /* Gauntlet cl27 (13) · Sense la llista ningú no és bloquejat (el Xat ho
     ensenyaria tot): amb 'error' (l'únic estat amb `error`), es torna a
     demanar cada 30 s, menys 'no-disponible' (sense la migració no hi ha res
     a recuperar). El reintent no es publica: fins al resultat, l'error d'abans. */
  const [reintent, setReintent] = useState(null);
  useEffect(() => {
    const espera = recurs.error && recurs.error.code !== CODI_MODERACIO.NO_DISPONIBLE
      && setTimeout(() => { setReintent(recurs); recurs.refresh(); }, 3e4);
    return () => clearTimeout(espera);
  }, [recurs]);
  const vist = recurs.status === 'loading' && reintent?.token === recurs.token ? reintent : recurs;
  const { showToast } = useToast();
  const t = useTraductorOpcional();
  const xatSocDePoble = useXatSocDePoble();
  const esDeQuiMira = xatSocDePoble.esDeQuiMira ?? MAI;

  /* ── La capa optimista, amb una ref síncrona (com mutaFils a XatContext) ── */
  const [canvis, setCanvis] = useState(() => canviBuit(ambit));
  const canvisRef = useRef(canvis);
  const ambitRef = useRef(ambit);
  const configRef = useRef(config);
  const desmuntat = useRef(false);
  useLayoutEffect(() => {
    ambitRef.current = ambit;
    configRef.current = config;
  }, [ambit, config]);
  const vigentsDe = useCallback((ambitAra) => (canvisRef.current.ambit === ambitAra ? canvisRef.current : canviBuit(ambitAra)), []);
  const mutaCanvis = useCallback((ambitAra, fn) => {
    const nou = fn(vigentsDe(ambitAra));
    canvisRef.current = nou;
    setCanvis(nou);
  }, [vigentsDe]);

  const vigents = canvis.ambit === ambit ? canvis : null;
  const servidor = recurs.status === 'ready' ? recurs.payload : null;
  const mapa = fusionaBloquejos(servidor, vigents ?? canviBuit(ambit));
  /* v1.2.28 · C1 (MOD-UGC-01) · Fins que arriba la llista del servidor (en
     fred, o si falla), falla TANCAT per a les claus que este dispositiu ja
     sap confirmades (config/bloquejosAlDispositiu.js: només en remot amb
     sessió, només les claus, esborrades en eixir), menys les desbloquejades
     ara. Es lligen en el MATEIX pintat de l'àmbit: cap parpelleig. */
  const alDispositiu = modeDades === 'remote' && Boolean(usuariId);
  /* Gauntlet v1.2.28 (MOD-UGC-01, CX3 #11) · Es torna a llegir cada vegada
     que el recurs es reinicia (el seu `token`), no només amb l'àmbit: una
     config nova del MATEIX backend (la incrustació, en calent) el torna a
     'loading' sense payload, i la foto del muntatge (buida en el primer inici
     de sessió) obria el Xat. En eixe pintat la cau ja té l'última llista
     confirmada, que l'efecte d'avall va desar. */
  const tokenDelRecurs = recurs.token;
  const coneguts = useMemo(
    () => (alDispositiu && tokenDelRecurs ? llegeixBloquejosAlDispositiu(ambit) : CAP),
    [alDispositiu, ambit, tokenDelRecurs]
  );
  const provisionals = servidor || !coneguts.length ? null : coneguts.filter((k) => !vigents?.llevats.has(k));
  const firma = firmaDeClaus(provisionals ? new Set([...mapa.keys(), ...provisionals]) : mapa.keys());
  /* El que val ara es desa (només si canvia). Sense la migració, el bloqueig
     és de la sessió (l'avís ho diu) i no es desa. Sense la llista del
     servidor ('loading' o 'error') només es desa el que esta sessió ha
     canviat (bloquejar o desbloquejar): la cau no s'esborra mai per una
     lectura que encara no ha arribat. */
  const sensePersistencia = recurs.error?.code === CODI_MODERACIO.NO_DISPONIBLE;
  const ambCanvis = Boolean(vigents && (vigents.afegits.size || vigents.llevats.size));
  const potDesar = alDispositiu && !sensePersistencia && (Boolean(servidor) || ambCanvis);
  useEffect(() => {
    if (potDesar) desaBloquejosAlDispositiu(ambit, firma ? firma.split('\n') : CAP);
  }, [potDesar, ambit, firma]);
  const firmaLlista = [...mapa.values()].map((b) => `${b.tipus}:${b.id}\t${b.nom ?? ''}\t${b.creatAl ?? ''}`).join('\n');
  const claus = useMemo(() => new Set(firma ? firma.split('\n') : []), [firma]);
  const autorPublic = tradueix(t, AVISOS_MODERACIO.autorPublic);
  /* Com App.jsx (stableConfig): la llista nova només quan canvia el que es
     veu; `mapa` és nou a cada pintat. R22 · Un bloqueig opac (per UUID de
     publicació) es diu «qui firma esta publicació», mai amb cap autor. */
  const bloquejats = useMemo(() => (firmaLlista
    ? Object.freeze([...mapa.values()].map((b) => (b.tipus === TIPUS_BLOQUEIG_PUBLICACIO && !b.nom ? Object.freeze({ ...b, nom: autorPublic }) : b)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
    : CAP), [firmaLlista, autorPublic]);
  const mapaRef = useRef(mapa);
  useLayoutEffect(() => { mapaRef.current = mapa; });

  /* Sense cap bloqueig, la mateixa funció constant: cap consumidor no torna a
     pintar per res. */
  const esPersonaBloquejada = useMemo(
    () => (claus.size ? (id) => claus.has(clauDeBloqueig('persona', String(id ?? ''))) : MAI),
    [claus]
  );
  const [publicsBloquejats, setPublicsBloquejats] = useState(() => ({ ambit, ids: new Set(), versio: 0 }));
  const publics = publicsBloquejats.ambit === ambit ? publicsBloquejats : null;
  const esElementBloquejat = useMemo(
    () => (item) => publics?.ids.has(String(item?.id)) || elementBloquejat(item, claus, { esDeQuiMira }),
    [claus, esDeQuiMira, publics]
  );
  const versioBloquejos = publics?.versio || 0;
  const objectiuDeTargetaDeQuiMira = useCallback((objecte) => objectiuDeTargeta(objecte, { esDeQuiMira }), [esDeQuiMira]);

  /* ── Els diàlegs ── */
  const [dialeg, setDialeg] = useState(null);   // { tipus: 'denuncia' | 'bloqueig' | 'normes', objectiu, obridor, alternatiu }
  const obre = useCallback((tipus, objectiu, obridor) => {
    const element = obridor ?? focusProfund();
    setDialeg({ tipus, objectiu, obridor: element ?? null, alternatiu: alternatiuDe(element) });
  }, []);
  const demanaDenuncia = useCallback((objectiu, obridor = null) => {
    if (objectiu?.tipus && objectiu.id) obre('denuncia', objectiu, obridor);
  }, [obre]);
  const demanaBloqueig = useCallback((objectiu, obridor = null) => {
    if (objectiu?.bloquejable === true && (objectiu.autor?.id || objectiu.murPublic === true)) obre('bloqueig', objectiu, obridor);
  }, [obre]);
  const tanca = useCallback(() => setDialeg(null), []);

  /* El focus, si l'obridor ja no hi és. Després del retorn de Dialeg: el
     setTimeout(0) corre quan el diàleg ja l'ha intentat tornar. */
  const darrerDialeg = useRef(null);
  useEffect(() => {
    if (dialeg) { darrerDialeg.current = dialeg; return undefined; }
    const darrer = darrerDialeg.current;
    darrerDialeg.current = null;
    if (!darrer || darrer.obridor?.isConnected) return undefined;
    const temporitzador = setTimeout(() => {
      if (darrer.obridor?.isConnected || !darrer.alternatiu?.isConnected) return;
      darrer.alternatiu.focus?.({ preventScroll: true });
    }, 0);
    return () => clearTimeout(temporitzador);
  }, [dialeg]);

  const nomDe = useCallback((autor) => {
    const nom = autor?.nom || mapaRef.current.get(clauDeBloqueig(autor?.tipus, autor?.id))?.nom;
    if (!nom && autor?.tipus === TIPUS_BLOQUEIG_PUBLICACIO) return tradueix(t, AVISOS_MODERACIO.autorPublic);
    return nom || tradueix(t, AVISOS_MODERACIO.senseNom);
  }, [t]);

  /* Bloquejar: s'amaga a l'instant, davall del diàleg. */
  const confirmaBloqueig = useCallback(async (objectiu) => {
    const autor = objectiu?.autor;
    if (objectiu?.murPublic === true) {
      const ambitAra = ambitRef.current;
      await bloquejaAutor({ publicacioId: objectiu.id }, configRef.current);
      if (desmuntat.current || ambitRef.current !== ambitAra) return;
      /* R22 · El bloqueig opac entra a la llista pel UUID públic, sense
         autor: es pot desfer des d'ací mateix, sense recarregar. */
      mutaCanvis(ambitAra, (c) => afigAlCanvi(c, Object.freeze({ tipus: TIPUS_BLOQUEIG_PUBLICACIO, id: String(objectiu.id), nom: null, creatAl: null })));
      setPublicsBloquejats(actual => ({ ambit: ambitAra,
        ids: new Set([...(actual.ambit === ambitAra ? actual.ids : []), objectiu.id]),
        versio: (actual.ambit === ambitAra ? actual.versio : 0) + 1 }));
      setDialeg(null);
      showToast(tradueix(t, AVISOS_MODERACIO.bloqueigPublicFet), 'success');
      return;
    }
    if (!autor?.id) return;
    const ambitAra = ambitRef.current;
    const k = clauDeBloqueig(autor.tipus, autor.id);
    const foto = fotoDelCanvi(vigentsDe(ambitAra), k);
    const nom = autor.nom || null;
    mutaCanvis(ambitAra, (c) => afigAlCanvi(c, Object.freeze({ tipus: autor.tipus, id: autor.id, nom, creatAl: null })));
    let desat;
    try {
      desat = await bloquejaAutor({ tipus: autor.tipus, id: autor.id, nom }, configRef.current);
    } catch (error) {
      if (desmuntat.current || ambitRef.current !== ambitAra) return;
      if (error?.code === CODI_MODERACIO.NO_DISPONIBLE) {
        setDialeg(null);
        showToast(omple(tradueix(t, AVISOS_MODERACIO.bloqueigNomesSessio), { nom: nomDe(autor) }), 'info');
        return;
      }
      mutaCanvis(ambitAra, (c) => revertix(c, k, foto));
      throw error;
    }
    if (desmuntat.current || ambitRef.current !== ambitAra) return;
    /* El que ha desat el servidor (el nom i l'hora) substituïx el provisional. */
    if (desat?.tipus === autor.tipus && String(desat.id) === autor.id) {
      mutaCanvis(ambitAra, (c) => (c.llevats.has(k) ? c : afigAlCanvi(c, Object.freeze({ ...desat, id: autor.id }))));
    }
    setPublicsBloquejats(actual => ({ ambit: ambitAra, ids: actual.ambit === ambitAra ? actual.ids : new Set(), versio: (actual.ambit === ambitAra ? actual.versio : 0) + 1 }));
    setDialeg(null);
    showToast(omple(tradueix(t, AVISOS_MODERACIO.bloqueigFet), { nom: nomDe(autor) }), 'success');
  }, [vigentsDe, mutaCanvis, showToast, t, nomDe]);

  /* Desbloquejar (la llista de bloquejos): si falla, la clau torna a com era
     i es rebutja amb el `code` perquè qui crida ho diga al seu lloc. */
  const desbloqueja = useCallback(async (autor) => {
    const tipus = String(autor?.tipus ?? '');
    const id = String(autor?.id ?? '');
    const ambitAra = ambitRef.current;
    const k = clauDeBloqueig(tipus, id);
    const foto = fotoDelCanvi(vigentsDe(ambitAra), k);
    const nom = nomDe({ tipus, id, nom: autor?.nom });
    mutaCanvis(ambitAra, (c) => llevaDelCanvi(c, k));
    try {
      await desbloquejaAutor({ tipus, id }, configRef.current);
    } catch (error) {
      if (desmuntat.current || ambitRef.current !== ambitAra) return;
      if (error?.code !== CODI_MODERACIO.NO_DISPONIBLE) {
        mutaCanvis(ambitAra, (c) => revertix(c, k, foto));
        throw error;
      }
    }
    if (desmuntat.current || ambitRef.current !== ambitAra) return;
    setPublicsBloquejats(actual => ({ ambit: ambitAra, ids: new Set(), versio: (actual.ambit === ambitAra ? actual.versio : 0) + 1 }));
    showToast(omple(tradueix(t, AVISOS_MODERACIO.desbloqueigFet), { nom }), 'success');
  }, [vigentsDe, mutaCanvis, nomDe, showToast, t]);

  /* Denunciar: el resultat el diu el diàleg, mai un avís. */
  const enviaDenuncia = useCallback(async (objectiu, { motiu, detall } = {}) => {
    if (!objectiu) throw errorDeModeracio(CODI_MODERACIO.OBJECTIU_INVALID);
    return denunciaContingut({
      objecte: { tipus: objectiu.tipus, id: objectiu.id },
      motiu,
      detall,
      autor: objectiu.autor ? { tipus: objectiu.autor.tipus, id: objectiu.autor.id } : null,
      filId: objectiu.filId,
      ...(objectiu.murPublic === true ? { murPublic: true } : {})
    }, configRef.current);
  }, []);

  /* ── Les normes de convivència (només refs: asseguraNormes és estable) ── */
  const normesActives = modeDades === 'remote' && Boolean(usuariId) && (disponible || ambNormes) && Boolean(Dialegs);
  const [acceptadesPer, setAcceptadesPer] = useState(null);
  /* Integració 261024 (Codex C-02) · La persona a qui el servidor ha dit que
     no (SDP-MOD-428): fins que les torne a acceptar, ni el record d'este
     dispositiu ni l'estat del servidor no les donen per acceptades. */
  const [rebutjadesPer, setRebutjadesPer] = useState(null);
  const acceptades = useMemo(
    () => Boolean(usuariId) && (acceptadesPer === usuariId
      || (rebutjadesPer !== usuariId && esRecordVerificat(getVal(clauDeNormes(usuariId), null)))),
    [usuariId, acceptadesPer, rebutjadesPer]
  );
  const estatRef = useRef({ normesActives, acceptades, usuariId });
  useLayoutEffect(() => {
    estatRef.current = { normesActives, acceptades, usuariId };
  }, [normesActives, acceptades, usuariId]);
  const pendent = useRef(null);   // { promesa, resol }
  const resolNormes = useCallback((valor) => {
    const actual = pendent.current;
    pendent.current = null;
    actual?.resol(valor);
  }, []);

  /* El servidor pot saber que ja les havia acceptades (un altre dispositiu). */
  useEffect(() => {
    /* Integració 261024 · Després d'un rebuig del servidor, l'estat no les accepta: el disparador mana. */
    if (!normesActives || !ambNormes || acceptades || rebutjadesPer === usuariId) return undefined;
    const uid = usuariId;
    const controller = new AbortController();
    estatNormes({ ...configRef.current, signal: controller.signal }).then((estat) => {
      if (controller.signal.aborted || estatRef.current.usuariId !== uid || !estat?.acceptadaAl) return;
      setVal(clauDeNormes(uid), recordDeNormes());
      estatRef.current = { ...estatRef.current, acceptades: true };
      setAcceptadesPer(uid);
    }).catch(() => {});
    return () => controller.abort();
  }, [normesActives, ambNormes, acceptades, usuariId, rebutjadesPer]);

  /* Integració 261024 (Codex C-02) · `{ rebutjades: true }`: el servidor ha
     rebutjat una publicació o un missatge per les normes (SDP-MOD-428,
     errorsBackend.js · esRebuigDeNormes). El record d'esta versió s'oblida i
     el diàleg es torna a obrir; sense porta, false (ningú no pot respondre).
     Qualsevol altra crida (sense opcions, o amb un esdeveniment) és la de
     sempre. */
  const asseguraNormes = useCallback((opcions) => {
    const estat = estatRef.current;
    if (opcions?.rebutjades === true) {
      if (!estat.normesActives || !estat.usuariId) return Promise.resolve(false);
      delVal(clauDeNormes(estat.usuariId));
      estatRef.current = { ...estat, acceptades: false };
      setRebutjadesPer(estat.usuariId);
      setAcceptadesPer((actual) => (actual === estat.usuariId ? null : actual));
    } else if (!estat.normesActives || estat.acceptades) return Promise.resolve(true);
    if (pendent.current) return pendent.current.promesa;
    let resol;
    const promesa = new Promise((r) => { resol = r; });
    pendent.current = { promesa, resol };
    obre('normes', null, null);
    return promesa;
  }, [obre]);

  const acceptaLesNormes = useCallback(async () => {
    const uid = estatRef.current.usuariId;
    if (!uid) {
      setDialeg(null);
      resolNormes(false);
      return;
    }
    /* T2 (261024; Codex C-02) · Sense on desar-la (la capacitat o la
       migració), cap acceptació: el diàleg continua obert i diu per què. */
    if (!capacitat('normesConvivencia')) throw errorDeModeracio(CODI_MODERACIO.NO_DISPONIBLE);
    try {
      await acceptaNormes(VERSIO_NORMES_CONVIVENCIA, configRef.current);
    } catch (error) {
      if (desmuntat.current || estatRef.current.usuariId !== uid) return;
      throw error;
    }
    if (desmuntat.current || estatRef.current.usuariId !== uid) return;
    setVal(clauDeNormes(uid), recordDeNormes());
    estatRef.current = { ...estatRef.current, acceptades: true };
    setAcceptadesPer(uid);
    setRebutjadesPer((actual) => (actual === uid ? null : actual));
    setDialeg(null);
    resolNormes(true);
  }, [resolNormes]);
  const declinaNormes = useCallback(() => {
    setDialeg(null);
    resolNormes(false);
  }, [resolNormes]);

  /* Canviar d'àmbit (eixir, una altra persona, un altre backend) tanca el
     diàleg obert i resol la porta pendent amb false; desmuntar, també. */
  const ambitDelDialeg = useRef(ambit);
  useLayoutEffect(() => {
    if (ambitDelDialeg.current === ambit) return;
    ambitDelDialeg.current = ambit;
    setDialeg(null);
    resolNormes(false);
  }, [ambit, resolNormes]);
  useLayoutEffect(() => {
    desmuntat.current = false;
    return () => {
      desmuntat.current = true;
      resolNormes(false);
    };
  }, [resolNormes]);

  const normesPendents = normesActives && !acceptades;
  const codiErrorBloquejos = vist.error?.code ?? null;
  const value = useMemo(() => ({
    disponible,
    potBloquejar,
    estatBloquejos: ESTAT_DEL_RECURS[vist.status] ?? 'carregant',
    codiErrorBloquejos,
    bloquejats,
    esPersonaBloquejada,
    esElementBloquejat,
    versioBloquejos,
    objectiuDeTargeta: objectiuDeTargetaDeQuiMira,
    objectiuDeMissatge,
    objectiuDeContrapart,
    demanaDenuncia,
    demanaBloqueig,
    desbloqueja,
    normesPendents,
    asseguraNormes
  }), [disponible, potBloquejar, vist.status, codiErrorBloquejos, bloquejats, esPersonaBloquejada, esElementBloquejat, versioBloquejos,
    objectiuDeTargetaDeQuiMira, demanaDenuncia, demanaBloqueig, desbloqueja, normesPendents, asseguraNormes]);

  const objectiu = dialeg?.objectiu ?? null;
  const autorDelDialeg = objectiu?.autor ?? null;
  const potBloquejarTambe = potBloquejar && objectiu?.bloquejable === true && (objectiu.murPublic === true || Boolean(autorDelDialeg?.id))
    && !claus.has(clauDeBloqueig(autorDelDialeg?.tipus, autorDelDialeg?.id));

  return (
    <ModeracioContext.Provider value={value}>
      {children}
      {Dialegs ? (
        <Dialegs
          externalConfig={config}
          denuncia={{
            obert: dialeg?.tipus === 'denuncia',
            objectiu: dialeg?.tipus === 'denuncia' ? objectiu : null,
            potBloquejarTambe: dialeg?.tipus === 'denuncia' && potBloquejarTambe,
            onTanca: tanca,
            onEnvia: (dades) => enviaDenuncia(objectiu, dades),
            onBloqueja: () => setDialeg((d) => (d?.tipus === 'denuncia' ? { ...d, tipus: 'bloqueig' } : d))
          }}
          bloqueig={{
            obert: dialeg?.tipus === 'bloqueig',
            objectiu: dialeg?.tipus === 'bloqueig' ? objectiu : null,
            onTanca: tanca,
            onConfirma: () => confirmaBloqueig(objectiu)
          }}
          normes={{
            obert: dialeg?.tipus === 'normes',
            onTanca: declinaNormes,
            onAccepta: acceptaLesNormes
          }}
        />
      ) : null}
    </ModeracioContext.Provider>
  );
}
