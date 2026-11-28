import { useEffect, useRef } from 'react';
import { sanitizeHtml } from '../../utils/sanitize.js';
import { htmlDeclaracioAccessibilitatEAA } from './declaracioAccessibilitatEAA.js';

/* Onada v1.2.28 · Kit Gemini T3 (P-AUT-08, EAA) · Annex de /legal (sense número: la projecció de lectura
   amaga el 23 i el salt confondria): la declaració
   d'accessibilitat (Directiva (UE) 2019/882 i RD 193/2023) en les cinc llengües.
   Viu fora de legalContent.js perquè la política 2.5 segellada (SDP-RGPD-021) no canvie
   ni un byte, i arriba com a tros diferit (lazyRoute a TextSection) per no pesar en
   l'arrencada del connector de WordPress. L'id va a l'embolcall de React perquè
   sanitizeHtml no conserva atributs id; l'àncora #accessibilitat-eaa funciona també
   quan el tros arriba després de la càrrega. */
export const ID_ANCORA_EAA = 'accessibilitat-eaa';
const LLENGUES = ['ca', 'es', 'en', 'eu', 'gl'];

export default function DeclaracioAccessibilitatEAA({ language = 'ca' }) {
  const codiIdioma = LLENGUES.includes(language) ? language : 'ca';
  const ref = useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined' || window.location.hash !== `#${ID_ANCORA_EAA}`) return;
    ref.current?.scrollIntoView?.({ block: 'start' });
  }, []);
  return (
    <section
      ref={ref}
      id={ID_ANCORA_EAA}
      className="sdp-legal-eaa"
      lang={codiIdioma}
      data-testid="legal-declaracio-accessibilitat-eaa"
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(htmlDeclaracioAccessibilitatEAA(codiIdioma), { enllacosEditorials: true }) }}
    />
  );
}
