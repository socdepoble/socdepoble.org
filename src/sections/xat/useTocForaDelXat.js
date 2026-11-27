/* cl27-12 (Gauntlet nucli, troballa 12; esmena del revisor) · El toc d'un avís
   push amb la pàgina de la web FORA del Xat.

   Abans, el worker hi feia navigate('/xat?obri=no-llegits'): una recàrrega del
   document que perdia els esborranys del Xat i l'estat que hiHaEstatPendent()
   protegix a les altres recàrregues. Ara el worker l'enfoca i li ho diu per
   missatge; src/pwa/registre.js hi dispara ESDEVENIMENT_OBRI_XAT i este hook
   porta la pàgina a la mateixa ruta neutra DINS de l'SPA, amb un push com la
   navegació d'abans. useObriDesDeLAvis hi entra pel disparador 'ruta' i dona
   les pantalles de sempre: la llista al moment i, després, /xat/<id> amb
   replace, o /xat sense candidates o sense sessió.

   preventDefault() diu al registre que el toc ja té qui l'obri. Sense este
   hook (el tros encara no ha arribat o no ha pogut arribar), el registre prova
   el toc del Xat de l'adaptador i, si tampoc no l'obri ningú, el worker torna
   a navegar de seguida. Només a la web: l'app nativa no dispara mai
   l'esdeveniment, i el seu toc continua sent un toc.

   El munta SincronitzaAvisosPush.jsx, un tros diferit: res d'açò no viatja a
   l'arrencada ni al nucli de WordPress. Per això els dos noms hi són escrits i
   no importats (la ruta neutra de destiDelAvis.js aniria al nucli): la prova
   useObriDesDeLAvis.foraDelXat.cl27.test.jsx en fixa la paritat. */
import { useEffect, useRef } from 'react';
import { useNavigate } from '../../app/contexts/RouterContext';

/** El nom de src/pwa/registre.js (ESDEVENIMENT_OBRI_XAT). */
export const ESDEVENIMENT_OBRI_XAT = 'sdp:obri-xat';
/** La ruta neutra de l'avís (destiDelAvis.js, CAMI_AVIS_XAT). */
export const CAMI_AVIS_XAT = '/xat?obri=no-llegits';

export default function useTocForaDelXat() {
  const navigate = useNavigate();
  const navegaViu = useRef(navigate);
  useEffect(() => { navegaViu.current = navigate; });
  useEffect(() => {
    const finestra = globalThis.window;
    if (!finestra || typeof finestra.addEventListener !== 'function') return undefined;
    const obri = (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      navegaViu.current(CAMI_AVIS_XAT);
    };
    finestra.addEventListener(ESDEVENIMENT_OBRI_XAT, obri);
    return () => { finestra.removeEventListener(ESDEVENIMENT_OBRI_XAT, obri); };
  }, []);
}
