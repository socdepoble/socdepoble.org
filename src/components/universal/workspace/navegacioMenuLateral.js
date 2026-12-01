/* Costura v1.2.30 (fn009) · Només el nucli del teclat: el menú lateral viu al nucli del connector i els manejadors de
   l'UniversalWorkspace (navegacioTeclat.js) es queden en el seu tros diferit. És el camí vertical de
   gestionaTeclaLlista (↑ ↓ Inici Fi, la fila és el seu propi control), sense ← ni →, que el menú no usa. */
import { destiDeLlista, disponible, enfoca, ignoraTecla } from './navegacioTeclatNucli.js';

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
  if (ignoraTecla(event)) return;
  const files = [...arrel.querySelectorAll('.nav-item')].filter(disponible);
  const index = files.indexOf(event.target);
  if (index < 0) return;
  const desti = destiDeLlista(event.key, index, files.length);
  if (desti === index) { event.preventDefault(); return; }
  const fila = files[desti];
  if (!fila) return;
  event.preventDefault();
  if (fila.matches('a[href]')) {
    activacions.add(fila);
    try { onActivacio?.(fila); fila.click(); }
    finally { activacions.delete(fila); }
  }
  enfoca(fila);
}
