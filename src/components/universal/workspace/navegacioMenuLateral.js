import { disponible, gestionaTeclaLlista } from './navegacioTeclat.js';

// Només durant el clic síncron de la fletxa: Enter, ratolí i tàctil conserven el seu camí.
const activacions = new WeakSet();
export const esActivacioTeclatMenu = (element) => Boolean(element && activacions.has(element));

/** Fletxes del menú principal i de les apps, sense alterar Tab o activar desplegables. */
export function gestionaTeclaMenuLateral(event, onActivacio = null) {
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  const arrel = event.currentTarget;
  const modal = event.target?.closest?.('dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
  // El calaix mòbil és el menú mateix; qualsevol altre modal té el seu propi teclat.
  if (modal && !modal.classList.contains('sdp-dialeg-sidebar')) return;
  const files = [...arrel.querySelectorAll('.nav-item')].filter(disponible);
  gestionaTeclaLlista(event, { files, controlDeFila: (fila) => fila, onTria: (index) => {
    const fila = files[index];
    if (!fila?.matches('a[href]')) return;
    activacions.add(fila);
    try { onActivacio?.(fila); fila.click(); }
    finally { activacions.delete(fila); }
  } });
}
