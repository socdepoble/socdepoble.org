import { Suspense, useState } from 'react';
import { useCapaEnrere } from '../components/PedraSeca/hooks/useCapaEnrere.js';
import { lazyRoute } from '../apps/plataforma/lazyRoute.js';
import { useEnLinia } from '../components/universal/connexio/useEnLinia.js';
import { RouteErrorBoundary } from './RouteErrorBoundary.jsx';

const Calaix = lazyRoute(() => import('../components/universal/identitat/CalaixIdentitats.jsx'));

// Mentre arriba el tros, Arrere cancel·la la intenció amb el mateix camí del Dialeg.
// Suspense retira esta capa quan munta el Dialeg; no crea DOM ni un segon gestor d'Escape.
function EsperaCalaix({ obert, onTanca }) {
  useCapaEnrere(obert, () => onTanca?.('esc'));
  return null;
}

// Mateix patró que DialegsModeracioAjornats: primer gest i muntatge conservat per al retorn del focus.
export default function CalaixIdentitatsAjornat({ externalConfig, ...props }) {
  const [activat, setActivat] = useState(Boolean(props.obert));
  const enLinia = useEnLinia();
  if (props.obert && !activat) setActivat(true);
  if (!props.obert && !activat) return null;
  return <RouteErrorBoundary resetKey="identitats" activa={props.obert} externalConfig={externalConfig} enLinia={enLinia} prenElFocus>
    <Suspense fallback={<EsperaCalaix {...props} />}><Calaix {...props} /></Suspense>
  </RouteErrorBoundary>;
}
