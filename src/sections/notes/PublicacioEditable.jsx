/**
 * PublicacioEditable.jsx — P0-25 / IDEA-96 + R32.44 / R32.45 (IDEA-324 v3 i
 * edició completa per a Beta Testers) · Una publicació pròpia del Mur, del
 * Mercat, dels Esdeveniments/Calendari, de les verticals o una pàgina de
 * Sistema oberta al Bloc de Notes s'edita viva a NotesEditor, amb confirmació
 * de retorn d'identitat d'1 clic («Vols tornar a ser Javi?») quan s'ha commutat
 * automàticament de perfil per entrar a editar.
 */
import { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from '../../app/contexts/RouterContext';
import { useIdentitatOpcional } from '../../app/contexts/IdentitatContext';
import { useUIStateOpcional } from '../../app/contexts/UIContext';
import { useToast } from '@/components/universal/NotificationContext.jsx';
import { escriuSeleccio } from '../../components/universal/workspace/seleccioUrl.js';
import { esRutaInterna } from '../../config/navigation.js';
import { useNotes, ValorDeNotes } from './NotesContext.jsx';
import NotesEditor from './NotesEditor.jsx';
import { HistorialRevisionsBar } from './HistorialRevisionsBar.jsx';
import { bgSaveManager } from './GlobalSaveManager.js';
import { CLAUS_BLOC } from './modeDesa.js';
import { nouIdDeNota } from './notaPreparada.js';
import { ErrorPublicacio } from './visibilitatNota.js';
import { ErrorIdentitatDeLectura } from '../../app/contexts/identitatDeReserva.js';
import {
  avisDeLaRevisioEditorial,
  desaRevisioEditorialAmbServidor,
  rebutjadaPelServidor,
  revisaElement
} from '../../data/revisionsEditorials.js';
import {
  llegixCanviIdentitatEdicio,
  netejaCanviIdentitatEdicio
} from '../../data/retornIdentitatEdicio.js';
import { useIdentitatOReserva } from '../../app/contexts/useIdentitatOReserva.js';
import { useSuperadminEstable } from '../../hooks/useSuperadminEstable.js';
import { BarreraDelTrosAccessori, lazyRoute } from '../../apps/plataforma/lazyRoute.js';
import {
  avisRevisioDesada,
  campsDeLAdopcio,
  campsDeLaRevisio,
  esFilaActualitzable,
  esRevisioEditorial,
  motiuNoActualitzable,
  motiuPublicacioDAltri,
  notaDeLaPublicacio
} from './publicacioEditable.js';

const MODES_LOCALS = new Set(['seed', 'local']);

/* v1.2.29 · Tall 3 · IDEA-387 (Mestre, 29-11-2026 19:36: «Només superadmin AAL2») · El control de taxonomia de la
   pàgina, dins de l'«Edició avançada» de l'editor obert en el mateix lloc. D5 · Tros a banda: només el baixa qui el
   pinta, i només el pinta qui té `enLloc.taxonomia` (useEdicioEnLlocDeLaPagina · taxonomiaEnLloc: superadmin AAL2 amb
   l'editor obert); el mateix control torna a comprovar l'autoritat (i el panell i el servidor, també). */
const ControlEdicioTaxonomia = lazyRoute(() => import('../taxonomia/ControlEdicioTaxonomia.jsx'));

function useSetActorSegur() {
  try {
    return useIdentitatOpcional()?.setActor ?? null;
  } catch {
    return null;
  }
}

function useIdiomaUISegur() {
  try {
    const ui = useUIStateOpcional();
    return ui?.llenguaDelText || ui?.language || 'ca';
  } catch {
    return 'ca';
  }
}

/* v1.2.29 · KIT_M3D v3 (F7 + e_3e6377e8 + e_d94e69f3) · Primer fill germà que sincronitza `vivaRef`,
   incrementa de forma monòtona `epocaSessioRef` en cada canvi compromés d'`inicial.id` (invalidant
   qualsevol ACK tardà d'un cicle `A -> B -> A`) i fixa `estat` en fase de commit (`useLayoutEffect`),
   ABANS dels `useLayoutEffect` de `<NotesEditor />`: preserva la fixació en entrar, evita mutar
   `.current` o cridar `setState` durant el render i protegeix les edicions en curs quan una transició
   concurrent suspesa cap a una altra publicació avorta. */
function SincronitzadorNotaCompromesa({
  nota,
  inicial,
  clauFixada,
  clauCompromesaRef,
  epocaSessioRef,
  epocaClauRef,
  onFixaClau,
  vivaRef
}) {
  useLayoutEffect(() => {
    vivaRef.current = nota;
    if (clauFixada !== inicial.id || clauCompromesaRef.current !== inicial.id) {
      if (clauCompromesaRef.current !== inicial.id) {
        clauCompromesaRef.current = inicial.id;
        epocaSessioRef.current += 1;
        epocaClauRef.current = epocaSessioRef.current;
      }
      const novaEpoca = epocaSessioRef.current;
      onFixaClau((actual) => (
        actual.clau === inicial.id && actual.epoca === novaEpoca
          ? actual
          : { clau: inicial.id, epoca: novaEpoca, nota: inicial, alMur: inicial, versioEditor: 0 }
      ));
    }
  });
  return null;
}

/* v1.2.29 · IDEA-395 (b) (Mestre: el ✏️ es queda a la barra blava i edita en el mateix lloc, sense anar a /notes) ·
   `enLloc = { onSurt }`: la mateixa edició, muntada dins de la pàgina (TextSection, EdicioDePaginaEnLloc.jsx). No
   llig ni escriu cap paràmetre de la URL: en compte de navegar al retorn, crida onSurt, i el canvi d'identitat es
   recupera per la nota (llegixCanviIdentitatEdicio({ notaId })). Sense enLloc, el camí de /notes de sempre.
   v1.2.29 · Tall 3 · `enLloc.taxonomia = { idPagina, categoriesSistemaInicials, etiquetesInicials, labelsActuals }`:
   la taxonomia de la pàgina (taxonomia_pagines) s'edita a la mateixa «Edició avançada». Sense, cap control. */
export function PublicacioEditable({ item, enLloc = null }) {
  const base = useNotes();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();
  const { actor } = useIdentitatOReserva();
  const setActor = useSetActorSegur();
  const idioma = useIdiomaUISegur();
  const { esSuperadmin } = useSuperadminEstable();
  const inicial = useMemo(() => notaDeLaPublicacio(item), [item]);

  const epocaSessioRef = useRef(0);
  /* v1.2.29 · Costura final (M3D-R1-01, Mestre 261130_1257) · Època de l'últim canvi compromés de clau: només la mou
     el Sincronitzador (mai una restauració), i distingix «restaurat amb la mateixa clau» d'«A -> B -> A». */
  const epocaClauRef = useRef(0);
  const clauCompromesaRef = useRef(inicial.id);
  const [estat, setEstat] = useState(() => ({
    clau: inicial.id,
    epoca: 0,
    nota: inicial,
    alMur: inicial,
    versioEditor: 0
  }));
  const nota = estat.clau === inicial.id ? estat.nota : inicial;
  const versioEditor = estat.clau === inicial.id ? estat.versioEditor : 0;
  const alDia = estat.clau === inicial.id ? estat.nota === estat.alMur : true;
  const viva = useRef(nota);
  const adoptades = useRef(new Map());

  const surtEnLloc = typeof enLloc?.onSurt === 'function' ? enLloc.onSurt : null;
  /* Tall 3 · La taxonomia es fixa en entrar, com l'element (EdicioDePaginaEnLloc): les píndoles que la lectura
     recalcula a cada render no refan la ranura (la closca de l'editor no es reconstruïx mentre s'escriu), i el panell
     ja parteix de la taxonomia desada al servidor. Si l'autoritat desapareix (enLloc.taxonomia buit), la ranura també. */
  const taxonomiaRebuda = surtEnLloc && enLloc?.taxonomia?.idPagina ? enLloc.taxonomia : null;
  const [taxonomiaFixa, setTaxonomiaFixa] = useState(taxonomiaRebuda);
  useLayoutEffect(() => {
    if (taxonomiaRebuda && taxonomiaRebuda.idPagina !== taxonomiaFixa?.idPagina) {
      setTaxonomiaFixa(taxonomiaRebuda);
    }
  }, [taxonomiaRebuda, taxonomiaFixa?.idPagina]);
  const taxonomia = taxonomiaRebuda
    ? (taxonomiaFixa?.idPagina === taxonomiaRebuda.idPagina ? taxonomiaFixa : taxonomiaRebuda)
    : null;
  /* Revisió adversarial del tall 3 · P2-1 · El panell avisa si té canvis sense desar: eixir de l'editor (o el tancament
     sol d'Actualitzar) ho pregunta abans, amb la mateixa pregunta dels canvis del text. Un ref: es llig en el gest. */
  const taxonomiaBruta = useRef(false);
  const marcaTaxonomiaBruta = useCallback((bruta) => { taxonomiaBruta.current = Boolean(bruta); }, []);
  /* P2-2 · En desar, el descriptor es refixa amb la fila desada (i sense les píndoles d'abans): tancar i tornar a obrir
     el panell dins del mateix editor parteix del que s'acaba de desar, també quan només s'ha pogut desar en este
     navegador (D4). La ranura canvia una sola volta per desat, mai mentre s'escriu. */
  const refixaTaxonomia = useCallback((desada) => {
    if (!desada || typeof desada !== 'object') return;
    setTaxonomiaFixa((previ) => (previ ? {
      ...previ,
      categoriesSistemaInicials: Array.isArray(desada.categoriesSistema) && desada.categoriesSistema.length
        ? desada.categoriesSistema : previ.categoriesSistemaInicials,
      categoriesTematiquesInicials: Array.isArray(desada.categoriesTematiques) ? desada.categoriesTematiques : [],
      etiquetesInicials: Array.isArray(desada.etiquetes) ? desada.etiquetes : [],
      geografiaInicial: desada.geografia && typeof desada.geografia === 'object' ? desada.geografia : null,
      labelsActuals: null
    } : previ));
  }, []);
  const ranuraTaxonomia = useMemo(() => (taxonomia ? (
    <BarreraDelTrosAccessori>
      <Suspense fallback={null}>
        <ControlEdicioTaxonomia
          idPagina={taxonomia.idPagina}
          categoriesSistemaInicials={taxonomia.categoriesSistemaInicials}
          categoriesTematiquesInicials={taxonomia.categoriesTematiquesInicials}
          etiquetesInicials={taxonomia.etiquetesInicials}
          geografiaInicial={taxonomia.geografiaInicial}
          labelsActuals={taxonomia.labelsActuals}
          onDesat={refixaTaxonomia}
          onBrut={marcaTaxonomiaBruta}
        />
      </Suspense>
    </BarreraDelTrosAccessori>
  ) : null), [taxonomia, refixaTaxonomia, marcaTaxonomiaBruta]);
  const retornCru = surtEnLloc ? '' : (params?.get?.('retorn') || '');
  const retornValid = retornCru && esRutaInterna(retornCru) ? retornCru : '';
  const canviIdentitat = useMemo(() => {
    if (surtEnLloc) return llegixCanviIdentitatEdicio({ notaId: inicial.id });
    return retornValid ? llegixCanviIdentitatEdicio({ retorn: retornValid, notaId: inicial.id }) : null;
  }, [surtEnLloc, retornValid, inicial.id]);
  const [confirmantRetorn, setConfirmantRetorn] = useState(false);
  /* v1.2.29 · IDEA-395 (b) · Revisió adversarial · Eixir de l'edició en el mateix lloc amb canvis sense desar ho
     pregunta abans: «Continuar editant» o «Eixir sense desar» (els canvis només viuen en esta pantalla). */
  const [confirmantDescart, setConfirmantDescart] = useState(false);

  const surtARetorn = useCallback((restauraAnterior) => {
    if (restauraAnterior && canviIdentitat?.anterior && typeof setActor === 'function') {
      if (canviIdentitat.anterior.tipus === 'persona') {
        setActor('persona');
      } else if (canviIdentitat.anterior.id) {
        setActor('entitat', canviIdentitat.anterior.id);
      }
    }
    netejaCanviIdentitatEdicio();
    setConfirmantRetorn(false);
    if (surtEnLloc) {
      surtEnLloc({ desat: true });
    } else if (retornValid) {
      navigate(retornValid);
    }
  }, [canviIdentitat, setActor, retornValid, navigate, surtEnLloc]);

  const eixEnLlocSenseDesar = useCallback(() => {
    setConfirmantDescart(false);
    if (canviIdentitat?.anterior) setConfirmantRetorn(true);
    else surtEnLloc?.({ desat: false });
  }, [canviIdentitat, surtEnLloc]);

  const demanaTornar = useCallback(() => {
    if (surtEnLloc) {
      if (!alDia || taxonomiaBruta.current) {
        setConfirmantDescart(true);
        return;
      }
      eixEnLlocSenseDesar();
      return;
    }
    if (!retornValid) return;
    if (canviIdentitat?.anterior) {
      setConfirmantRetorn(true);
      return;
    }
    navigate(retornValid);
  }, [retornValid, canviIdentitat, navigate, surtEnLloc, alDia, eixEnLlocSenseDesar]);

  const escriu = useCallback((id, camp, valor) => {
    const actual = viva.current;
    if (!actual || String(id) !== actual.id) return;
    if (Object.is(actual[camp], valor)) return;
    const nova = { ...actual, [camp]: valor, ...(camp === 'heroImage' ? { coverImage: valor || undefined } : null) };
    viva.current = nova;
    setEstat((previ) => (previ.clau === nova.id ? { ...previ, nota: nova } : previ));
  }, []);

  const restauraDesDeHistorial = useCallback(() => {
    const { seccio, item: publicacio, baseCanonica } = item?.data || {};
    const fontBase = baseCanonica || publicacio;
    if (!seccio || !fontBase) return;
    const actualitzat = revisaElement(seccio, fontBase);
    const notaRestaurada = notaDeLaPublicacio({
      ...item,
      data: { ...item.data, item: actualitzat }
    });
    const novaEpoca = epocaSessioRef.current + 1;
    epocaSessioRef.current = novaEpoca;
    clauCompromesaRef.current = notaRestaurada.id;
    viva.current = notaRestaurada;
    setEstat((previ) => ({
      clau: notaRestaurada.id,
      epoca: novaEpoca,
      nota: notaRestaurada,
      alMur: notaRestaurada,
      versioEditor: (previ.versioEditor || 0) + 1
    }));
  }, [item]);

  const publica = useCallback(async (doc, opcions) => {
    const actual = doc && String(doc.id) === viva.current.id ? { ...viva.current, ...doc } : viva.current;
    if (base?.nomesLectura) throw new ErrorIdentitatDeLectura();
    if (esRevisioEditorial(item)) {
      const rebuig = base?.rebuigDePublicacio?.(actual, { seccio: false, esSuperadmin });
      if (rebuig) throw rebuig;
      const motiuAlie = motiuPublicacioDAltri(item, { actor, config: base?.config, esSuperadmin, t: base?.t });
      if (motiuAlie) {
        showToast(motiuAlie, 'info');
        throw new ErrorPublicacio(motiuAlie);
      }
      const { seccio, item: publicacio } = item.data;
      const camps = campsDeLaRevisio(inicial, actual);
      const autorNom = actor?.nom || publicacio?.author_name || 'Sóc de Poble';
      const resultat = Object.keys(camps).length
        ? await desaRevisioEditorialAmbServidor(seccio, publicacio, camps, { esSuperadmin, config: base?.config, autorNom })
        : null;
      if (resultat && !resultat.desada) {
        const motiu = motiuNoActualitzable(item, base?.t);
        showToast(motiu, 'info');
        throw new ErrorPublicacio(motiu);
      }
      showToast(
        resultat?.desti === 'servidor' || rebutjadaPelServidor(resultat)
          ? avisDeLaRevisioEditorial(resultat, base?.t)
          : avisRevisioDesada(base?.t, seccio, idioma),
        rebutjadaPelServidor(resultat) ? 'info' : 'success'
      );
      return true;
    }
    if (MODES_LOCALS.has(base?.config?.dataMode)) {
      return opcions?.poble ? base.publishNote(actual, opcions) : base.publishNote(actual);
    }
    if (!esFilaActualitzable(item)) {
      const motiu = motiuNoActualitzable(item, base?.t);
      showToast(motiu, 'info');
      throw new ErrorPublicacio(motiu);
    }
    if (typeof base?.creaNota !== 'function' || typeof base?.updateNote !== 'function') return false;
    /* Les guardes de publishNote abans d'adoptar: un rebuig no deixa cap nota lligada. */
    const rebuig = typeof base?.rebuigDePublicacio === 'function'
      ? base.rebuigDePublicacio(actual)
      : (() => {
        const motiuAlieFila = motiuPublicacioDAltri(item, { actor, config: base?.config, esSuperadmin: false, t: base?.t });
        if (!motiuAlieFila) return null;
        showToast(motiuAlieFila, 'info');
        return new ErrorPublicacio(motiuAlieFila);
      })();
    if (rebuig) throw rebuig;
    const { creacio, lligam } = campsDeLAdopcio(actual);
    const clauAdopcio = inicial.id;
    let adoptada = adoptades.current.get(clauAdopcio) ?? null;
    if (!adoptada) {
      const creada = await base.creaNota({ ...creacio, id: nouIdDeNota() });
      adoptada = { id: String(creada.id), revision: creada.revision ?? 0, lligada: false };
      adoptades.current.set(clauAdopcio, adoptada);
    }
    if (!adoptada.lligada) {
      const { id, revision } = adoptada;
      const desada = await base.updateNote(id, lligam, revision);
      adoptada = { id, revision: desada?.revision ?? revision + 1, lligada: true };
      adoptades.current.set(clauAdopcio, adoptada);
      if (base.scopeKey) bgSaveManager.setRevision(base.scopeKey, id, adoptada.revision);
    }
    const { id, revision } = adoptada;
    /* v1.2.29 · IDEA-395 (b) · En el mateix lloc, cap escriptura a la URL: la nota adoptada viu a `adoptades`. */
    if (!surtEnLloc) setParams(escriuSeleccio(params, { item: id }, CLAUS_BLOC), { replace: true });
    const payloadNota = { ...actual, id, revision, publishedSubmissionId: actual.publishedSubmissionId, isPublished: true };
    return opcions?.poble ? base.publishNote(payloadNota, opcions) : base.publishNote(payloadNota);
  }, [actor, base, esSuperadmin, idioma, inicial, item, params, setParams, showToast, surtEnLloc]);

  const publicaIMarca = useCallback(async (doc, opcions) => {
    const epocaEnPublicar = epocaSessioRef.current;
    const enviada = viva.current;
    const resultat = opcions?.poble ? await publica(doc, opcions) : await publica(doc);
    if (resultat && epocaSessioRef.current === epocaEnPublicar) {
      setEstat((previ) => (
        previ.clau === enviada.id && previ.epoca === epocaEnPublicar
          ? { ...previ, alMur: enviada }
          : previ
      ));
      /* v1.2.29 · IDEA-395 (b) · En el mateix lloc: si la identitat havia canviat, primer pregunta (IDEA-324 v3) i
         només en respondre torna a la pàgina; si no, hi torna de seguida. */
      if (surtEnLloc) {
        /* Tall 3 · P2-1 · El text ja s'ha desat; si la taxonomia té canvis sense desar, no s'ix sola: la mateixa pregunta
           de descartar («Continuar editant» hi resta; «Eixir sense desar» descarta només la taxonomia). */
        if (taxonomiaBruta.current) setConfirmantDescart(true);
        else if (canviIdentitat?.anterior) setConfirmantRetorn(true);
        else surtEnLloc({ desat: true });
      } else if (retornValid) {
        if (canviIdentitat?.anterior) {
          setConfirmantRetorn(true);
        } else {
          navigate(retornValid);
        }
      }
    } else if (resultat && epocaClauRef.current <= epocaEnPublicar) {
      /* v1.2.29 · Costura final (M3D-R1-01, Mestre 261130_1257) · L'època només ha canviat per restauracions amb la
         mateixa clau: el Mur té el que s'ha enviat, no la versió restaurada. Ni ix ni navega (protecció M3D), però
         alMur = enviada, alDia passa a fals i la pastilla no diu «publicat». */
      const epocaActual = epocaSessioRef.current;
      setEstat((previ) => (
        previ.clau === enviada.id && previ.epoca === epocaActual
          ? { ...previ, alMur: enviada }
          : previ
      ));
    }
    return resultat;
  }, [publica, retornValid, canviIdentitat, navigate, surtEnLloc]);

  const motiuModeTraduccio = useMemo(
    () => motiuPublicacioDAltri(item, { actor, config: base?.config, esSuperadmin, t: base?.t }),
    [item, actor, base?.config, base?.t, esSuperadmin]
  );
  const modeTraduccioNomesLocal = esRevisioEditorial(item);
  const edicioDirecta = Boolean(surtEnLloc) || params?.get?.('plegades') === '1' || Boolean(retornValid);

  const retornIdentitat = useMemo(() => {
    if (!canviIdentitat?.anterior) return null;
    return {
      anteriorNom: canviIdentitat.anterior.nom,
      actualNom: actor?.nom || canviIdentitat.desti?.nom || 'Sóc de Poble',
      confirmant: confirmantRetorn,
      onDemanaTornar: (retornValid || surtEnLloc) ? demanaTornar : null,
      onTornaAAnterior: () => surtARetorn(true),
      onQuedatComActual: () => surtARetorn(false)
    };
  }, [canviIdentitat, actor?.nom, confirmantRetorn, retornValid, surtEnLloc, demanaTornar, surtARetorn]);

  const valor = useMemo(() => (base ? {
    ...base,
    motiuModeTraduccio,
    modeTraduccioNomesLocal,
    edicioDirecta,
    ranuraTaxonomiaEnLloc: ranuraTaxonomia,
    setLocalNoteField: escriu,
    saveNoteField: (id, camp, nou) => {
      escriu(id, camp, nou);
      return Promise.resolve(true);
    },
    desatEnMemoria: true,
    publishNote: publicaIMarca,
    versioAlMur: (doc) => (doc?.id != null && String(doc.id) === nota.id ? alDia : null),
    compartirNota: null,
    canviaEstatPublicacio: undefined,
    mouNota: undefined,
    esborraNota: undefined,
    potEsborrar: false,
    retiraDelMur: undefined,
    retiradaPendentDeNota: undefined
  } : null), [base, escriu, publicaIMarca, motiuModeTraduccio, modeTraduccioNomesLocal, edicioDirecta, ranuraTaxonomia, nota.id, alDia]);

  if (!valor) return null;
  const { seccio, item: publicacio } = item?.data || {};
  const clauEditor = versioEditor > 0 ? `${nota.id}:${versioEditor}` : nota.id;
  return (
    <HistorialRevisionsBar
      actiu={modeTraduccioNomesLocal}
      seccio={seccio}
      itemId={publicacio?.id != null ? String(publicacio.id) : ''}
      autorNom={actor?.nom || null}
      onRestaura={restauraDesDeHistorial}
      retornIdentitat={retornIdentitat}
      onTornaALaPagina={surtEnLloc ? demanaTornar : null}
      descartCanvis={surtEnLloc && confirmantDescart
        ? { onDescarta: eixEnLlocSenseDesar, onContinua: () => setConfirmantDescart(false) }
        : null}
      focusEnMuntar={Boolean(surtEnLloc)}
    >
      <SincronitzadorNotaCompromesa
        nota={nota}
        inicial={inicial}
        clauFixada={estat.clau}
        clauCompromesaRef={clauCompromesaRef}
        epocaSessioRef={epocaSessioRef}
        epocaClauRef={epocaClauRef}
        onFixaClau={setEstat}
        vivaRef={viva}
      />
      <ValorDeNotes value={valor}>
        <NotesEditor key={clauEditor} activeNote={nota} />
      </ValorDeNotes>
    </HistorialRevisionsBar>
  );
}

export default PublicacioEditable;
