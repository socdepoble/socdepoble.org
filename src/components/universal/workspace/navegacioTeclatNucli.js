/**
 * navegacioTeclatNucli.js — Costura v1.2.30 (build 33, Carril 1): el nucli mínim de la navegació amb fletxes
 * (IDEA-58), separat de navegacioTeclat.js perquè el menú lateral de la closca (navegacioMenuLateral.js, KIT_S5
 * B7-D23) el puga fer servir des del nucli del connector sense endur-se els manejadors de l'UniversalWorkspace
 * (arbre, rail, graella, detall), que continuen en el seu tros diferit (fn009). Les regles són les de
 * navegacioTeclat.js, que reexporta estes peces amb el mateix nom: cap importador no canvia.
 */

const TECLES_VERTICALS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End']);
const ROLS_EDITABLES = new Set(['textbox', 'combobox', 'slider', 'spinbutton', 'searchbox']);
/* Els tipus d'<input> on les fletxes no escriuen ni mouen cap cursor: les
   caselles, els ràdios i els que són botons (G5). */
const INPUTS_SENSE_CURSOR = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'file', 'color']);
const FLETXES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const NO_DISPONIBLE = '[hidden], [inert], [aria-hidden="true"], dialog:not([open])';

/**
 * El destí d'una tecla en una llista vertical de `total` elements, des de
 * `index`: ↓ el següent, ↑ l'anterior, Inici el primer i Fi l'últim. Als
 * extrems torna el mateix `index` (no hi ha on anar). Null si la tecla no és
 * de la llista o la llista és buida.
 */
export function destiDeLlista(tecla, index, total) {
  if (!TECLES_VERTICALS.has(tecla) || !(total > 0)) return null;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  if (tecla === 'ArrowDown') return Math.min(index + 1, total - 1);
  return Math.max(index - 1, 0);
}

/**
 * Si l'element és un camp on les fletxes escriuen o mouen un cursor: un
 * <textarea>, un <select>, un <input> de text (també de número, de data o un
 * interval), dins d'un contenteditable o amb un rol de camp. Una casella, un
 * ràdio o un <input> que és un botó no ho són (G5), tret que visquen dins
 * d'un contenteditable o porten un rol de camp.
 */
export function esCampEditable(element) {
  if (!element || element.nodeType !== 1) return false;
  if (element.matches('textarea, select')) return true;
  if (element.matches('input') && !INPUTS_SENSE_CURSOR.has(element.type)) return true;
  const editable = element.closest('[contenteditable]');
  if (editable && editable.getAttribute('contenteditable') !== 'false') return true;
  const rol = (element.getAttribute('role') || '').trim().split(/\s+/)[0];
  return ROLS_EDITABLES.has(rol);
}

/**
 * Les guardes comunes: true si el manejador no ha de fer res amb esta tecla
 * (ja atesa, amb un modificador, composició d'un mètode d'entrada, o des
 * d'un camp editable). Val per a l'esdeveniment de React i per al natiu.
 * Les fletxes d'un ràdio natiu són del seu grup (el navegador hi mou la
 * tria): s'ignoren; Inici, Fi i l'Escape, no (G5).
 */
export function ignoraTecla(event) {
  if (!event || event.defaultPrevented) return true;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return true;
  if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) return true;
  const desti = event.target;
  if (esCampEditable(desti)) return true;
  return FLETXES.has(event.key) && desti?.nodeType === 1 && desti.matches('input') && desti.type === 'radio';
}

/** Si un destí pot rebre el focus: connectat, no desactivat i fora de les capes amagades. */
export function disponible(element) {
  if (!element || !element.isConnected || element.disabled === true) return false;
  return !element.closest(NO_DISPONIBLE);
}

/**
 * Enfoca un element i el porta a la vista pel camí més curt
 * (scrollIntoView({ block: 'nearest' }), si el navegador el té: jsdom no).
 * El focus no desplaça res pel seu compte (preventScroll): així el
 * desplaçament és només el «nearest». Torna si l'element té el focus.
 */
export function enfoca(element) {
  if (!element || typeof element.focus !== 'function') return false;
  element.focus({ preventScroll: true });
  if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return element.getRootNode?.()?.activeElement === element;
}
