import BancLlavorsWorkspaceSection from './BancLlavorsWorkspaceSection.jsx';

/* IDEA-407/408 (v1.2.28 · C5) · /page/herbari: l'Espai de Treball únic de l'Herbari amb el Llibre «Herbari de La
   Torre» obert. És el mateix espai que /page/banc-de-llavors (BancLlavorsWorkspaceSection), que hi obri el Llibre
   «Banc de Llavors»: els dos llibres, el Calendari i el Pou de la Neu comparteixen pestanyes i Base Universal. */
export default function EspaiHerbariSection(props) {
  return <BancLlavorsWorkspaceSection {...props} llibreInicial="herbari" />;
}
