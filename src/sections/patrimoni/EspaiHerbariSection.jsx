import { Suspense } from 'react';
import { lazyRoute } from '../../apps/plataforma/lazyRoute.js';

const HerbariWorkspaceSection = lazyRoute(() => import('./HerbariWorkspaceSection.jsx'));

/* IDEA-456 (v1.2.29) · /page/herbari pinta directament el seu CatalegWorkspace net, sense banner superior de pestanyes,
   conservant lazyRoute perquè qualsevol error de baixada del tros es traduïsca a LazyRouteError. */
export default function EspaiHerbariSection(props) {
  return (
    <Suspense fallback={null}>
      <HerbariWorkspaceSection {...props} />
    </Suspense>
  );
}
