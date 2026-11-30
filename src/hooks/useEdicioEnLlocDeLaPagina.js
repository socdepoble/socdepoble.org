/**
 * useEdicioEnLlocDeLaPagina.js — v1.2.29 · IDEA-395 (b) (Mestre, 29-11-2026: el ✏️ es queda a la barra blava, al costat
 * de CONNECTAR, i edita en la mateixa pàgina, sense desviar a /notes).
 *
 * La màquina d'estat de l'edició en el mateix lloc, compartida per les pàgines de Sistema (TextSection) i les
 * publicacions (ItemDetailSection · PaginaDelDetall). Embolcalla useEdicioEnLloc amb `onObriEnLloc` i torna, a més del
 * resultat de sempre (`edicio`, per a la barra blava), si la pàgina s'ha de pintar com a editor i les eixides:
 *   · l'estat és d'esta pàgina (`clau`) i de cada obertura: si la pàgina canvia o el permís desapareix, s'oblida (tornar
 *     enrere a la pàgina no reobri l'editor sol), i un desat lent d'una obertura anterior no tanca la nova;
 *   · la closca de l'app es busca des del ✏️ clicat (també dins de l'arrel ombra del connector de WordPress);
 *   · en tornar, la lectura recupera el desplaçament i el focus torna al ✏️;
 *   · si el tros de l'editor no arriba, es desfà el canvi d'identitat del clic i s'avisa.
 * Revisió adversarial del tall 1 (workflow wf_903639ac-121, 3 P1 confirmades i corregides).
 *
 * v1.2.29 · Tall 3 · IDEA-387 (decisió del Mestre, 29-11-2026 19:36: «Només superadmin AAL2») · `taxonomiaEnLloc` diu
 * si l'editor obert en el mateix lloc porta, dins de l'«Edició avançada», el control de categories, etiquetes i
 * geografia de la pàgina (`taxonomia_pagines`, migració 140). Només amb l'editor obert i amb la mateixa autoritat del
 * control de la lectura (usePotEditarTaxonomia: superadmin amb nivell AAL2, D4/D5); la resta de persones editen el text
 * sense cap byte del control (el tros el baixa PublicacioEditable només quan cal).
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useToast } from '@/components/universal/NotificationContext.jsx';
import { textosEdicioSistema } from '../sections/notes/i18nEdicioSistema.js';
import { useEdicioEnLloc } from './useEdicioEnLloc.js';
import { desplacadorDeNavegacio } from './useScrollDeNavegacio.js';
import { usePotEditarTaxonomia } from '../sections/taxonomia/useTaxonomiaPaginaOverlay.js';

export function useEdicioEnLlocDeLaPagina(opcionsEdicio = {}, { clau = '', language = 'ca' } = {}) {
  const { showToast } = useToast();
  const [enLloc, setEnLloc] = useState(null);
  const tornada = useRef(null);
  const obreEnLloc = useCallback(({ notaId = '', seccio = '', origen = null } = {}) => {
    const content = closcaDeLaRuta(origen);
    const node = content ? desplacadorDeNavegacio(content) : null;
    setEnLloc({ clau, notaId, seccio, content, scrollTop: node ? node.scrollTop : 0, obertura: {} });
  }, [clau]);
  const edicio = useEdicioEnLloc({ ...opcionsEdicio, onObriEnLloc: obreEnLloc });
  const potEditarTaxonomia = usePotEditarTaxonomia();

  if (enLloc && (enLloc.clau !== clau || !edicio.editarVisible)) setEnLloc(null);
  const editant = Boolean(enLloc && enLloc.clau === clau && edicio.editarVisible);
  const obertura = editant ? enLloc.obertura : null;

  const surtDeLEdicio = useCallback((propia) => {
    setEnLloc((previ) => {
      if (!previ || previ.obertura !== propia) return previ;
      tornada.current = { content: previ.content, scrollTop: previ.scrollTop };
      return null;
    });
  }, []);
  const onSurt = useCallback(() => surtDeLEdicio(obertura), [surtDeLEdicio, obertura]);
  const anula = edicio.anulaEnLloc;
  const notaId = editant ? enLloc.notaId : '';
  const onFalla = useCallback(() => {
    anula?.({ notaId });
    showToast?.(textosEdicioSistema(language).editorNoDisponible, 'info');
    surtDeLEdicio(obertura);
  }, [anula, notaId, showToast, language, surtDeLEdicio, obertura]);

  useLayoutEffect(() => {
    const desti = tornada.current;
    if (editant || !desti) return undefined;
    tornada.current = null;
    desti.content?.querySelector?.('header.bar-blue .bar-blue-right__editar')?.focus?.({ preventScroll: true });
    return restauraDesplacament(desti.content, desti.scrollTop);
  }, [editant, clau]);

  return {
    edicio,
    editant,
    notaId,
    seccio: editant ? enLloc.seccio : '',
    taxonomiaEnLloc: editant && potEditarTaxonomia,
    onSurt,
    onFalla,
    textObrint: textosEdicioSistema(language).obrintEditor
  };
}

/* En tornar de l'edició, la lectura encara no té tota l'alçada (portada, trossos diferits): es torna a posar el
   desplaçament cada 16 ms durant 1,5 s com a molt, i es para en arribar-hi, en el primer gest de la persona (roda,
   toc, punter o tecla) o quan la pàgina canvia (la neteja de l'efecte), com el restaurador del router
   (useScrollDeNavegacio). Temporitzadors i no requestAnimationFrame: una pestanya en segon pla també hi torna. */
const GESTOS_QUE_ATUREN = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
const TERMINI_RESTAURACIO_MS = 1500;
export function restauraDesplacament(content, top) {
  if (typeof window === 'undefined' || !content || !Number.isFinite(top)) return undefined;
  const inici = Date.now();
  let marca = null;
  let aturat = false;
  let escrit = null;
  const geometria = (node) => ({
    node,
    valor: node.scrollTop,
    alt: node.scrollHeight,
    vista: node.clientHeight
  });
  /* Guarda A11y (com a useScrollDeNavegacio): VoiceOver, TalkBack o NVDA desplacen el visor sense
     wheel/touchstart/pointerdown/keydown. Si scrollTop canvia respecte del que s'ha escrit sense que
     haja canviat la geometria del desplaçador, el desplaçament és aliè i acaba la restauració. */
  const alie = () => {
    const node = desplacadorDeNavegacio(content);
    if (!node || !escrit || escrit.node !== node || Math.abs(node.scrollTop - escrit.valor) <= 1) return false;
    if (node.scrollHeight === escrit.alt && node.clientHeight === escrit.vista) return true;
    escrit = geometria(node);
    return false;
  };
  const enScroll = (event) => {
    const node = desplacadorDeNavegacio(content);
    if (event && event.target !== content && event.target !== node) return;
    if (alie()) atura();
  };
  function atura() {
    if (aturat) return;
    aturat = true;
    if (marca != null) window.clearTimeout(marca);
    content.removeEventListener?.('scroll', enScroll, true);
    for (const gest of GESTOS_QUE_ATUREN) window.removeEventListener(gest, atura, true);
  }
  content.addEventListener?.('scroll', enScroll, { capture: true, passive: true });
  for (const gest of GESTOS_QUE_ATUREN) window.addEventListener(gest, atura, { capture: true, passive: true });
  const prova = () => {
    if (aturat) return;
    if (alie()) {
      atura();
      return;
    }
    const node = desplacadorDeNavegacio(content);
    if (node) {
      node.scrollTop = top;
      escrit = geometria(node);
    }
    if (!node || Math.abs(node.scrollTop - top) <= 1 || Date.now() - inici >= TERMINI_RESTAURACIO_MS) {
      atura();
      return;
    }
    marca = window.setTimeout(prova, 16);
  };
  prova();
  return atura;
}

/* La closca de l'app (.app-main__content, la del restaurador del router) buscada des del ✏️ clicat: closest funciona
   dins de l'arrel ombra del connector de WordPress, on document no hi arriba. Sense origen (proves, cridades sense
   esdeveniment), la del document. */
function closcaDeLaRuta(origen) {
  const desDelBoto = origen?.closest?.('.app-main__content');
  if (desDelBoto) return desDelBoto;
  if (typeof document === 'undefined') return null;
  return document.querySelector('.app-main__content');
}
