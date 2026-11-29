/**
 * EdicioDePaginaEnLloc.jsx — v1.2.29 · IDEA-395 (b) (Mestre, 29-11-2026: el ✏️ es queda a la barra blava, al costat de
 * CONNECTAR, i edita en el mateix lloc, sense desviar a /notes).
 *
 * Tros diferit de TextSection: només el baixa qui clica el ✏️ (cap byte més a l'arrencada ni a la lectura). La pàgina
 * de Sistema es convertix en l'espai de treball amb la mateixa edició que el Bloc de Notes (PublicacioEditable i
 * NotesEditor, amb les seues guardes de permís, revisions i historial), però muntada ací: cap canvi de ruta ni cap
 * escriptura a la URL. En desar o en tornar, onSurt torna a pintar la pàgina, ja amb la revisió aplicada.
 *
 * L'element es construïx com el de la carpeta Sistema del Bloc (itemsDePaginesSistema), des de la mateixa pàgina
 * canònica (no la localitzada, ni la projectada o decorada per a la lectura), i es fixa una sola volta en entrar: un
 * canvi d'identitat o una recàrrega del nucli no reinicia l'editor mentre s'escriu.
 *
 * v1.2.29 · Tall 3 · IDEA-387 (Mestre: «Només superadmin AAL2») · `taxonomia` (la de `page/<pageKey>`, la mateixa del
 * control de la lectura) només arriba per a superadmin AAL2 (TextSection · taxonomiaEnLloc) i s'edita dins de
 * l'«Edició avançada» de l'editor (PublicacioEditable). Sense, l'editor de sempre.
 */
import { useEffect, useState } from 'react';
import { useCoreContent } from '../../app/contexts/CoreContentContext';
import { PublicacioEditable } from '../notes/PublicacioEditable.jsx';
import { itemsDePaginesSistema } from '../notes/paginesSistemaBloc.js';
import { PAGE_COPY } from './pageContent.js';

export default function EdicioDePaginaEnLloc({ pageKey, original, onSurt, taxonomia = null }) {
  /* Revisió adversarial · La base és la mateixa que la de la carpeta Sistema del Bloc (core.pageCopy per damunt de
     PAGE_COPY, usePaginesSistemaDelBloc): una pàgina que la ruta decora per a la lectura (un copyright injectat,
     NaturaPatrimoniWorkspaceSection) no entra a la revisió com si fora el text canònic. Sense cap de les dues,
     la pàgina que ha arribat a TextSection. */
  const core = useCoreContent();
  const [item] = useState(() => {
    const canonica = core?.pageCopy?.[pageKey] ?? PAGE_COPY[pageKey] ?? original;
    return pageKey && canonica ? itemsDePaginesSistema({ [pageKey]: canonica })[0] ?? null : null;
  });
  /* Una pàgina que no s'edita en esta plataforma (les només web dins de l'app nativa) torna a la lectura. */
  useEffect(() => {
    if (!item) onSurt?.({ desat: false });
  }, [item, onSurt]);
  if (!item) return null;
  return <PublicacioEditable item={item} enLloc={{ onSurt, taxonomia }} />;
}
