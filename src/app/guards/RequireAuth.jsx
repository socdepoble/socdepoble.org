// src/app/guards/RequireAuth.jsx
import { useLayoutEffect, useState } from 'react';
import { Navigate, useLocation } from '../contexts/RouterContext';
import { useSession, ESTAT } from '../contexts/SessionContext';
import { RUTA_ENTRADA, rutaDEntrada } from '../../config/rutaEntrada.js';

/** Pantalla d'espera. Mai cap redirecció mentre l'estat és 'comprovant'.
 *  Onada R30 · T3-VOC · Sense la classe sdp-route-loading-screen: cap full no
 *  l'estilava (classe forastera). El DOM pintat és el mateix. */
function Comprovant() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Comprovant la sessió…</span>
    </div>
  );
}

function SenseRol({ rol }) {
  return (
    <div className="sdp-buit">
      <div className="sdp-alerta sdp-alerta--error" role="alert">
        <h3>Accés restringit</h3>
        <p>Esta àrea necessita el rol <strong>{rol}</strong>. El teu compte no el té.</p>
      </div>
    </div>
  );
}

/**
 * Barrera de client. NO és seguretat: la seguretat és la RLS de Sollutia.
 * Açò evita muntar vistes que faran 42501 i filtrar-ne l'estructura.
 *
 * `?tornar=` en lloc de state del router: sobreviu a una recàrrega i al
 * viatge d'anada i tornada de l'OAuth, que és quan més falta fa.
 */
export function RequireAuth({ children, rol = null, fallback = RUTA_ENTRADA }) {
  const { currentUser, estat, rol: rolActual } = useSession();
  const location = useLocation();
  /* Compte al qual ja s'ha mostrat el contingut al DOM compromés (F7 + A2: estat
     sincronitzat només en commit via useLayoutEffect, sense mutar ni llegir .current
     durant el render). La renovació del JWT torna a llegir el rol ('comprovant' amb
     el mateix usuari): desmuntar els fills perdria el que s'hi estava fent. */
  const [usuariMostrat, setUsuariMostrat] = useState(null);
  const usuariId = currentUser?.id ?? null;
  const mostraEnRenovacio = estat === ESTAT.COMPROVANT && usuariId != null && usuariMostrat === usuariId;
  const mostraResolt = estat !== ESTAT.COMPROVANT && Boolean(currentUser) && (!rol || rolActual === rol);
  const mostrantContingut = mostraEnRenovacio || mostraResolt;

  useLayoutEffect(() => {
    const seguent = mostrantContingut ? usuariId : null;
    setUsuariMostrat((previ) => (previ === seguent ? previ : seguent));
  }, [mostrantContingut, usuariId]);

  if (estat === ESTAT.COMPROVANT) {
    return mostraEnRenovacio ? children : <Comprovant />;
  }

  if (!currentUser) {
    const desti = location.pathname + (location.search ? `?${location.search}` : '');
    /* T4 (ordre del Mestre, 260930) · una pàgina protegida és de qui ja té
       compte: /registre s'obri en «Entrar», amb la tornada validada. */
    const entrada = fallback === RUTA_ENTRADA
      ? rutaDEntrada({ mode: 'entrar', tornar: desti })
      : `${fallback}?tornar=${encodeURIComponent(desti)}`;
    return <Navigate to={entrada} replace />;
  }

  if (rol) {
    if (rolActual === null) return <Comprovant />;   // rol encara en vol
    if (rolActual !== rol) return <SenseRol rol={rol} />;
  }

  return children;
}
