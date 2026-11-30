import { useCallback, useLayoutEffect, useRef } from 'react';
import { novaClauDeRuta } from '../app/contexts/historialDeRuta.js';

/** Refs nous de l'entrada Browser; MemoryRouter no crida este hook. */
export function useIdentitatDelDocument() {
  const inicial = useRef(null);
  inicial.current ??= { clau: novaClauDeRuta(), href: window.location.href };
  const accio = useRef('INITIAL');
  return [inicial, accio];
}

/** Captura síncrona abans que el router substituïsca el DOM de la ruta. */
export function useCapturaDeNavegacio() {
  const listeners = useRef(new Set());
  const captura = useCallback(() => { for (const listener of listeners.current) listener(); }, []);
  const subscriu = useCallback(listener => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);
  return [captura, subscriu];
}

const CONTAINED = 'sdp-universal-page-container--contained';
const GESTOS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
export const MAX_POSICIONS_SCROLL = 200;

function desaPosicioLRU(mapa, clau, valor) {
  if (mapa.has(clau)) mapa.delete(clau);
  mapa.set(clau, valor);
  while (mapa.size > MAX_POSICIONS_SCROLL) {
    const mesVella = mapa.keys().next().value;
    mapa.delete(mesVella);
  }
}

function lligPosicioLRU(mapa, clau) {
  if (!mapa.has(clau)) return undefined;
  const valor = mapa.get(clau);
  mapa.delete(clau);
  mapa.set(clau, valor);
  return valor;
}

/** Només els dos desplaçadors de ruta del CSS. Cap taula, xat o diàleg intern. */
export function desplacadorDeNavegacio(content) {
  return [...(content?.children ?? [])].find(node => node.classList.contains(CONTAINED)
    && !node.hidden && node.style.display !== 'none') || content;
}

function posa(node, top) {
  if (!node) return;
  try { node.scrollTo?.({ top, behavior: 'instant' }); } catch { /* Safari sense instant. */ }
  node.scrollTop = top;
}

/** P0-44 · Posicions per entrada del router, només durant la vida de la
    instància. Espera geometria/càrregues reals; cap termini fals de 280 ms. */
export function useScrollDeNavegacio({ contentRef, pathname, search = '', hash = '', navegacio, subscriuAbansDeNavegar }) {
  const posicions = useRef(new Map());
  const actual = useRef(null);
  const pendent = useRef(null);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;
    const desa = event => {
      const current = actual.current;
      if (!current || current.clau == null || !current.pathname) return;
      const node = desplacadorDeNavegacio(content);
      if (event && event.target !== content && event.target !== node) return;
      // Onada R29 · Un desplaçament aliè acaba la restauració: es desa el real.
      if (pendent.current?.alie()) pendent.current.atura();
      if (event && pendent.current) return;
      const top = pendent.current?.top ?? node?.scrollTop;
      if (Number.isFinite(top)) desaPosicioLRU(posicions.current, current.clau, Math.max(0, top));
    };
    content.addEventListener('scroll', desa, { capture: true, passive: true });
    const unsubscribe = subscriuAbansDeNavegar?.(() => desa());
    return () => {
      content.removeEventListener('scroll', desa, true);
      unsubscribe?.(); pendent.current?.atura();
    };
  }, [contentRef, subscriuAbansDeNavegar]);

  useLayoutEffect(() => {
    pendent.current?.atura();
    const clau = navegacio?.clau;
    actual.current = { clau, pathname };
    const content = contentRef.current;
    if (!content || !pathname || clau == null || navegacio.accio === 'INITIAL') return undefined;
    // L'àncora existent governa el seu desplaçador, també en POP.
    if (hash || new URLSearchParams(search).has('seccio')) return undefined;
    const top = navegacio.accio === 'POP' ? lligPosicioLRU(posicions.current, clau) ?? 0 : 0;
    let cancelat = false, marc = null;
    const view = content.ownerDocument.defaultView;
    const gestos = content.parentElement || content;
    const observats = new Set();
    const programa = () => {
      if (cancelat || marc !== null) return;
      if (view?.requestAnimationFrame) marc = view.requestAnimationFrame(aplica);
      else aplica();
    };
    const mides = typeof ResizeObserver === 'function' ? new ResizeObserver(programa) : null;
    /* Onada R29 · VoiceOver, TalkBack o NVDA desplacen el visor sense cap
       gest dins del <main>. Un moviment respecte del que va escriure aplica()
       amb la mateixa geometria és aliè i acaba la restauració. Si la geometria
       ha canviat, el moviment és del navegador (retall en minvar el contingut
       o ancoratge del scroll) i la restauració continua. */
    let escrit = null;
    const geometria = node => ({ node, valor: node.scrollTop, alt: node.scrollHeight, vista: node.clientHeight });
    const alie = () => {
      const node = desplacadorDeNavegacio(content);
      if (!escrit || escrit.node !== node || Math.abs(node.scrollTop - escrit.valor) <= 1) return false;
      if (node.scrollHeight === escrit.alt && node.clientHeight === escrit.vista) return true;
      escrit = geometria(node);
      return false;
    };
    const aplica = () => {
      marc = null;
      if (cancelat || !content.isConnected) return;
      if (alie()) { atura(); return; }
      const node = desplacadorDeNavegacio(content);
      if (node !== content && content.scrollTop !== 0) posa(content, 0);
      if (node.scrollTop !== top) posa(node, top);
      escrit = geometria(node);
      // Els fills de mida natural reflectixen scrollHeight encara que el
      // viewport contained no canvie de mida quan arriba text o una imatge.
      const vius = new Set([content, node, ...node.children]);
      for (const old of observats) if (!vius.has(old)) { mides?.unobserve(old); observats.delete(old); }
      for (const element of vius) if (!observats.has(element)) { mides?.observe(element); observats.add(element); }
    };
    const mutacions = typeof MutationObserver === 'function' ? new MutationObserver(programa) : null;
    const atura = () => {
      if (cancelat) return;
      cancelat = true;
      if (marc !== null) view?.cancelAnimationFrame?.(marc);
      mutacions?.disconnect(); mides?.disconnect();
      for (const gest of GESTOS) gestos.removeEventListener(gest, atura, true);
      for (const event of ['load', 'error', 'loadedmetadata']) content.removeEventListener(event, programa, true);
      if (pendent.current?.atura === atura) pendent.current = null;
    };
    pendent.current = { top, atura, alie };
    for (const gest of GESTOS) gestos.addEventListener(gest, atura, { capture: true, passive: true });
    for (const event of ['load', 'error', 'loadedmetadata']) content.addEventListener(event, programa, true);
    mutacions?.observe(content, { childList: true, subtree: true, characterData: true });
    aplica();
    return atura;
  }, [contentRef, pathname, search, hash, navegacio?.clau, navegacio?.accio]);
}
