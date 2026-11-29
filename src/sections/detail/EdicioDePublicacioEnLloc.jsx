/**
 * EdicioDePublicacioEnLloc.jsx — v1.2.29 · IDEA-395 (b), tall 2 (Mestre, 29-11-2026: el ✏️ es queda a la barra blava,
 * al costat de CONNECTAR, i edita en la mateixa pàgina, sense desviar a /notes).
 *
 * Tros diferit de PaginaDelDetall: només el baixa qui clica el ✏️ d'una publicació (Mur, Mercat, Calendari i
 * verticals). Munta la mateixa edició que el Bloc obria a /notes per a `publicacio:<seccio>:<id>` (PublicacioEditable
 * amb NotesEditor, les seues guardes d'autoria, revisions i adopció de la fila), però en el lloc de la pàgina: cap canvi
 * de ruta ni cap escriptura a la URL.
 *
 * L'element es fa amb publicacioComANota, com el Bloc, des de l'element cru de la ruta (no el traduït ni l'hidratat per
 * a la lectura), i es fixa una sola volta en entrar. Si no és editable des d'ací, torna a la lectura.
 *
 * v1.2.29 · Tall 3 · IDEA-387 (Mestre: «Només superadmin AAL2») · `taxonomia` (la de `<seccio>/<id>`, la mateixa del
 * control de la lectura) només arriba per a superadmin AAL2 (PaginaDelDetall · taxonomiaEnLloc) i s'edita dins de
 * l'«Edició avançada» (PublicacioEditable). Les files UUID i els canvis d'identitat continuen per /notes (política
 * segura de f5ff54bf4, esPublicacioEnLloc): este tros no s'obri per a elles.
 */
import { useEffect, useState } from 'react';
import { PublicacioEditable } from '../notes/PublicacioEditable.jsx';
import { publicacioComANota } from '../notes/masDeLUsuari.js';
import { esPublicacioEditable } from '../notes/publicacioEditable.js';

export default function EdicioDePublicacioEnLloc({ seccio, element, onSurt, taxonomia = null }) {
  const [item] = useState(() => {
    if (!seccio || !element || element.id == null) return null;
    const nota = publicacioComANota(element, seccio);
    return esPublicacioEditable(nota) ? nota : null;
  });
  useEffect(() => {
    if (!item) onSurt?.({ desat: false });
  }, [item, onSurt]);
  if (!item) return null;
  return <PublicacioEditable item={item} enLloc={{ onSurt, taxonomia }} />;
}
