import React, { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, useEffect, useSyncExternalStore, memo } from 'react';
import { createPortal } from 'react-dom';
import { Search, Settings, SlidersHorizontal, Inbox, Bookmark, Hash, ChevronDown, ArrowDownAZ, Folder, FileText, ArrowLeft, PanelLeftOpen } from 'lucide-react';
import AppGridShell, { useAppGrid } from '../../layout/AppGridShell.jsx';
import AppGridColumn, { TextosDeLaColumna } from '../../layout/AppGridColumn.jsx';
import { SlotErrorBoundary } from './SlotErrorBoundary.jsx';
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext.jsx';
import { entradaMestreDetall, recordaNivell } from './nivellMestreDetall.js';
import { buildWorkspaceFolderForest } from './workspaceFolderForest.js';
import { ESPAI_COMU, carpetesAmagadesDe, desaCarpetaAmagada, espaiDe, subscriuCarpetesVisibles } from './carpetesVisibles.js';
import { clauEspaiDeWorkspaceKey, columnesPlegadesDe, combinaColumnesInicialsIDesades, desaColumnaPlegada } from './persistenciaColumnesUI.js';
import { ALL_CATEGORY_ID, ORDENACIONS, ordenaElements } from './workspaceState.js';
import { navegacioPlegadaDeLaFinestra } from '../../layout/graella.js';
import { ItemMedia } from './ItemMedia.jsx';
import { NavGlyph, GlifCategoriaContext, GLIF_DOCUMENT, emojiInicial, primerGlif } from './NavGlyph.jsx';
/* IDEA-58 (ordre del Mestre, 29-10-2026 23:22 CET) · Les fletxes del teclat a
   les tres columnes, com al Finder: navegacioTeclat.js. */
import { enfoca, fitxaPrincipal, gestionaEscapeDelDetall, gestionaTeclaArbre, gestionaTeclaLlista, gestionaTeclaRail, ignoraTecla } from './navegacioTeclat.js';
import { Dialeg, Boto, Insignia } from '../../PedraSeca/index.js';
import { Interruptor } from '../../PedraSeca/organismes/formulari.jsx';
import { useCapaEnrere } from '../../PedraSeca/hooks/useCapaEnrere.js';
/* El traductor de la interfície, o null fora de l'app (o amb una prova que
   simula UIContext sense esta exportació): aleshores, la reserva en
   valencià. La còpia única de Pedra Seca (revisió del 261007). */
import { tradueix, useTraductorOpcional } from '../../PedraSeca/hooks/useTraductorOpcional.js';
import { TEXTOS_LLAVOR } from '../textosLlavor.js';
import cssAdminTaxonomia from '../../../css/diferit-admin-taxonomia.css?inline';
import { adoptaFullDiferit } from '../../../config/fullDiferit.js';

/* v1.2.18 · Sostre d'arrencada (Gauntlet R1, L5-01) · Els fills .sdp-admin-taxonomia__* viatgen en un full diferit:
   cada etiqueta que en porta una classe l'adopta abans de pintar amb este ref estable (clau literal per a la
   Porta Vocabulari i el tractor de fulls diferits). */
const adoptaEstilsAdminTaxonomia = (node) => { if (node) adoptaFullDiferit(node, 'admin-taxonomia', cssAdminTaxonomia); };

/**
 * UniversalWorkspace — esquelet genèric de tres columnes (navegació · llistat · detall).
 *
 * És 100% atòmic: no sap res del Bloc de Notes, de la Gestoria ni del Disseny.
 * Cada secció l'omple injectant:
 *   - `model`        → { status, error, navigationGroups | categories, items }
 *                       Cada opció de la navegació (les `options` de cada grup
 *                       o cada categoria) pot portar `count` (opcional, per al
 *                       Lector, model Feedly: les no llegides de cada carpeta
 *                       i de cada font): un enter >= 0. Amb més de 0, la fila
 *                       de l'arbre el pinta com a últim fill del botó del
 *                       nom, darrere del nom, amb la Insignia de Pedra Seca
 *                       (to neutre; més de 99, «99+», com la pastilla del
 *                       Xat), i el nom accessible el suma amb `labels.count`
 *                       (plantilla o formatador pur que rep el recompte;
 *                       per defecte «{n} sense llegir»: «Tecnologia 6 sense
 *                       llegir»); el rail plegat el suma al nom i al title,
 *                       sense cap xifra pintada. 0, absent o qualsevol valor
 *                       que no siga un enter: cap número, i el DOM és el de
 *                       sempre. L'espai no suma res: cada opció porta el seu
 *                       recompte (si una carpeta ha de dur el total de les
 *                       seues fonts, el calcula la secció).
 *                       Cada element de `items` pot portar `fixatATot`
 *                       (opcional, D-4 del pla 261101_1246, per a la Card
 *                       «Bloc de notes» del Bloc): amb `true` (el booleà, mai
 *                       una cadena), a «Tot» va davant de la resta amb
 *                       qualsevol ordenació (data o nom), també dins d'una
 *                       cerca que el troba; entre dos fixats mana l'ordenació.
 *                       La llista, el rail plegat i les fletxes del teclat
 *                       seguixen este mateix ordre. En una carpeta, una
 *                       categoria o una etiqueta, l'ordre de sempre. Sense el
 *                       camp, res no canvia (cap altra secció el posa).
 *                       `filtraPerConsulta` (false) i `onQueryChange(consulta)`
 *                       (opcionals, B6-B2 · IDEA-46): la lupa alimenta una
 *                       cerca de la secció, que ja dona els elements filtrats.
 *   - `labels`       → textos de capçaleres i botons. Els que la secció no
 *                       passa són els de PARELLS_ETIQUETES_ESPAI, traduïts a
 *                       la llengua de la interfície (B3 · P1-22, marató
 *                       261101_2143); fora de l'app, el valencià de sempre.
 *                       Tres claus més, dels estats propis del detall:
 *                       `openError` («No s’ha pogut obrir l’element.», amb
 *                       «Reintentar» darrere), `notFound` («L’element no és
 *                       accessible o ja no existix.») i `backToList` (el nom
 *                       de la fletxa ← del detall, «Tornar a la llista»).
 *   - `icons`        → { categories, items } icones decoratives de cada capçalera
 *   - `renderItem`   → (opcional) targeta pròpia per a cada element del llistat
 *   - `renderDetail` → l'editor o visor de la columna dreta. Rep
 *                       { item, selection, visibleItemIds, filtered }:
 *                       l'element obert (o null) i la selecció
 *                       { categoryId, itemId }, com sempre; i, opcionals (F2
 *                       del Gauntlet, 261016, per al «Marca-ho tot com a
 *                       llegit» del Lector), el que es veu a la llista:
 *                       `visibleItemIds`, els ids (en text) dels elements que
 *                       hi deixen la carpeta, les etiquetes i la cerca, en
 *                       l'ordre del model (sense l'ordenació de `sortable`),
 *                       un array congelat que conserva la referència mentre
 *                       no canvia; i `filtered`, si la persona hi té una
 *                       cerca o una etiqueta activa (el mateix criteri que el
 *                       «Netejar» de la llista). Qui només llig item i
 *                       selection no veu cap canvi, i el DOM del detall és
 *                       el de sempre.
 *   - `listClassName` / `detailClassName` → ganxos CSS per a la pell de la secció
 *   - `columnesInicials` → (opcional, T7 P3) { left, middle }: columnes que
 *                       arrenquen plegades en rail en «ample». Sense, cap
 *                       amb la finestra ampla, i la navegació en la franja
 *                       estreta (ordre del Mestre 30-10-2026,
 *                       navegacioPlegadaEnArrencar de layout/graella.js).
 *   - `inclouDescendents` → (opcional, T7 P5) triar una carpeta també mostra
 *                       els elements de les seues subcarpetes.
 *   - `compacte`     → (opcional, T7C P1) el mode compacte: el detall és la
 *                       vista i no és cap element (el Snippet Curador del
 *                       Bloc). Quatre canvis, i cap més:
 *                         · navegació i llista arrenquen plegades en rail en
 *                           «ample» (un `columnesInicials` explícit mana);
 *                         · triar una categoria no obri cap element
 *                           (WorkspaceProvider categoriaSenseElement) i, en
 *                           «mitja» i «estret», tanca el panell i torna al
 *                           detall, en lloc d'obrir la llista;
 *                         · la navegació no porta «Tot»: tria una categoria;
 *                         · si les dades fallen, el detall porta
 *                           «Reintentar» (la llista, que el porta, és plegada).
 *                       La closca porta la classe `sdp-workspace--compacte`.
 *                       Límit (correcció T7C-R4), derogat en part (ordre
 *                       del Mestre, 261004: «com a mínim una barra visible
 *                       que permeta desplegar l'altra»): en «estret»
 *                       navegació i llista continuen sent panells tancats,
 *                       però el rail de la closca (#app-grid-rail) és a la
 *                       vista i les obri. La secció continua duent la tria
 *                       al detall; un obridor al detall és decisió del
 *                       Mestre. El mestre-detall (MD) no s'hi aplica.
 *                       Cap xifra pròpia: els punts de tall són els de
 *                       layout/graella.js, via AppGridShell (`mida`).
 *   - `mestreDetall` → (opcional, MD, ordre del Mestre 261003) el patró
 *                       mestre-detall en «estret», com a les apps de
 *                       missatgeria:
 *                         · false (per defecte): com sempre, el detall és la
 *                           primera vista;
 *                         · 'navegacio' (o true): la primera vista és la
 *                           navegació, o la llista si no n'hi ha;
 *                         · 'detall': un enllaç profund (la secció llig la
 *                           URL crua): la primera vista és el detall;
 *                         · { clau, element } (revisió de MD, la forma de les
 *                           seccions): qui és el mòdul i l'element de la URL
 *                           crua. Sense element, la navegació; amb el mateix
 *                           element de quan la persona va deixar el mòdul
 *                           (Arrere, recàrrega), el nivell on era; amb un
 *                           altre, el detall (nivellMestreDetall.js).
 *                       Es llig en muntar. La cascada és la de sempre
 *                       (carpeta → llista → detall), la fletxa ← del detall
 *                       torna a la llista (tornaDelDetall de la closca) i
 *                       l'obridor de carpetes de la llista obri al primer
 *                       toc. Mai dos panells oberts. En «ample» i «mitja» res
 *                       no canvia. Ignorat en mode compacte.
 *   - `tornaDeLaLlista` → (opcional, MD) sense navegació la llista és la
 *                       primera vista en «estret» i no té on tornar dins de
 *                       l'espai: amb esta funció, la seua capçalera porta la
 *                       fletxa ← (`labels.back`). Només en estret i amb el
 *                       mestre-detall (Admin: tornar al Tauler).
 *   - `idEspai`      → (opcional, Llei de la Roda Dentada, ordre del Mestre
 *                       261007) qui és l'espai de treball per a les seues
 *                       preferències («Carpetes a la vista» de la roda
 *                       dentada, carpetesVisibles.js). Minúscules, xifres i
 *                       guions. Sense, la reserva estable: la clau del
 *                       mestre-detall ({ clau } de `mestreDetall`: 'wiki',
 *                       'notes', 'disseny', 'perfil') i, si tampoc n'hi ha,
 *                       l'espai comú (ESPAI_COMU).
 *   - `accionsLlista` → (opcional, Bloc 3.8 del Gauntlet, 261016) accions de
 *                       la secció a la capçalera de la llista oberta (la de
 *                       NOTES al Bloc), entre el títol i el [|<] de replegar:
 *                       [{ id, etiqueta, icona, onAcciona, … }], la forma de
 *                       les accions d'AppGridColumn (botó d'icona de 24 px,
 *                       amb nom i title). Només a la columna oberta: el rail
 *                       plegat no canvia. Sense, cap (el DOM de sempre).
 *   - `peuNavegacio` → (opcional, P1-71, marató nocturna 261101) un node de
 *                       la secció que va a la columna de navegació desplegada,
 *                       davall de les vistes (darrere de l'arbre, dins de la
 *                       mateixa zona de desplaçament), en un
 *                       <div class="sdp-workspace-column__peu">: /multimedia
 *                       hi posa els volums i carpetes locals muntats. Va FORA
 *                       del <nav> (Gauntlet 2 261101, G2-09): són accions, no
 *                       navegació. Amb peu, la zona de desplaçament és un
 *                       <div class="sdp-workspace-column__body"> amb el <nav>
 *                       de l'arbre i el peu dins. Les fletxes de l'arbre no
 *                       hi entren (navegacioTeclat.js només mou entre files).
 *                       El rail plegat no el porta. Sense, cap node de més
 *                       (el DOM de sempre: el <nav> és la zona de desplaçament).
 *   - `obridorALaLlista` → retirada (decisió 4 del Mestre, 30-10-2026
 *                       ~15:00). Llevava la carpeta de l'esquerra del títol
 *                       de la llista només en «mitja», on el rail fix de la
 *                       navegació (railEsquerra) era una altra porta. Amb
 *                       les columnes fixes el Workspace no passa per
 *                       «mitja» i eixe rail ja no existix: no li quedava
 *                       cap efecte. Ningú no la passa (el Bloc de Notes
 *                       la va deixar al corrector del Gauntlet f4).
 *
 * La roda dentada (⚙️) de la capçalera de la navegació és el lloc estàndard
 * de la personalització de l'espai de treball (Llei de la Roda Dentada): hi
 * és sempre, desplegada o en rail, i obri «Amplada de les columnes» i, si la
 * navegació té carpetes o categories, «Carpetes a la vista».
 * Una carpeta amagada mai és l'activa (correcció R1 del verificador): si la
 * selecció de la secció (`initialSelection`, `selection`) en porta una, o
 * una de les seues subcarpetes, l'espai la mostra des de «Tot», amb el
 * mateix document (seleccioALaVista): ni la selecció de la secció ni la
 * seua URL no canvien. En mode compacte, i sense cap categoria triada per
 * la secció, ho vigila la columna de navegació (CategoryColumn).
 *
 * Columnes fixes (ordre del Mestre, 30-10-2026 ~12:45) · Fora de mòbil, la
 * closca del Workspace és sempre «ample» (AppGridShell columnesFixes): les
 * tres columnes a la graella, amb els dos separadors, i plegar és el rail.
 * Les mencions de «mitja» d'esta capçalera i del codi (panell de la
 * navegació) ja no s'activen al Workspace; els panells i el vel queden per
 * a «estret» (fins a PUNTS_DE_TALL.estret inclòs, decisió 1 del Mestre,
 * 30-10-2026 ~15:00).
 * El rail fix de la navegació i la llista en rail de «mitja» (railEsquerra
 * i railMitja de la closca) s'han retirat (decisió 4). Els rails plegats
 * porten la icona de la navegació (la carpeta) i la de la llista (el
 * document), mai la [|<].
 *
 * Si demà cal una «Gestoria», només canvia el que s'injecta; el JSX estructural no.
 */

const CAP = Object.freeze([]);
const SENSE_ICONES = Object.freeze({});
/* T7C · En mode compacte, navegació i llista arrenquen plegades en rail. */
const COLUMNES_COMPACTE = Object.freeze({ left: true, middle: true });
/* Ordre del Mestre (30-10-2026) · En la franja estreta de la finestra
   (navegacioPlegadaEnArrencar), la navegació arrenca plegada en rail. */
const NAVEGACIO_PLEGADA = Object.freeze({ left: true });

/* B3 · P1-22 (marató 261101_2143) · Les etiquetes per defecte, en parells
   [clau i18n, reserva en valencià]: la reserva és el text de sempre, lletra
   per lletra (apòstrof recte a «Data d'actualització»), i el traductor de la
   interfície les dona en la llengua de la persona. Les que passa la secció
   (`labels`) continuen manant. L'ajudant és d'una línia: i18n.usades.test.js
   (AJUDANT) en llig les claus. */
const parellEtiqueta = (nom, reserva) => Object.freeze([`workspace.etiqueta.${nom}`, reserva]);
export const PARELLS_ETIQUETES_ESPAI = Object.freeze({
  categories: parellEtiqueta('categories', 'CATEGORIES'),
  items: parellEtiqueta('elements', 'ELEMENTS'),
  create: parellEtiqueta('crea', 'CREAR'),
  creating: parellEtiqueta('creant', 'CREANT…'),
  all: parellEtiqueta('tot', 'Tot'),
  search: parellEtiqueta('cerca', 'Cercar elements'),
  close: parellEtiqueta('tanca', 'Tancar'),
  clear: parellEtiqueta('neteja', 'Netejar'),
  tags: parellEtiqueta('etiquetes', 'Filtrar per etiquetes'),
  manage: parellEtiqueta('configura', 'Configurar categories'),
  settings: parellEtiqueta('ajustos', 'Configuració de l’espai de treball'),
  loading: parellEtiqueta('carregant', 'Carregant…'),
  error: parellEtiqueta('error', 'No s’han pogut carregar les dades.'),
  empty: parellEtiqueta('buit', 'No hi ha elements.'),
  select: parellEtiqueta('tria', 'Selecciona un element.'),
  /* MD · La fletxa ← de la llista sense navegació (tornaDeLaLlista). */
  back: parellEtiqueta('torna', 'Tornar arrere'),
  /* El recompte d'una opció de la navegació (`count`), per al lector de
     pantalla: {n} és el número sencer. */
  count: parellEtiqueta('recompte', '{n} sense llegir'),
  /* Gauntlet 261029 (cicle 1, i18n) · Els textos que abans eren literals
     dins del JSX: el chevron d'una carpeta amb fills ({nom}, la carpeta), el
     «Reintentar» dels estats d'error i el menú de `sortable` (el botó, el
     títol i les dues opcions). /multimedia els passa traduïts amb les seues
     claus. */
  expand: parellEtiqueta('desplega', 'Desplegar {nom}'),
  collapse: parellEtiqueta('plega', 'Plegar {nom}'),
  retry: parellEtiqueta('reintenta', 'Reintentar'),
  sort: parellEtiqueta('ordena', 'Ordenar per data o nom'),
  sortTitle: parellEtiqueta('ordena.titol', 'Ordenar notes per'),
  sortDate: parellEtiqueta('ordena.data', 'Data d\'actualització'),
  sortName: parellEtiqueta('ordena.nom', 'Nom (A-Z)'),
  /* Els estats propis del detall (DetailColumn) i la fletxa ← que hi torna
     a la llista (TornadaDelDetall), abans literals dins del JSX. */
  openError: Object.freeze(['workspace.detall.errorObrir', 'No s’ha pogut obrir l’element.']),
  notFound: Object.freeze(['workspace.detall.noAccessible', 'L’element no és accessible o ja no existix.']),
  backToList: Object.freeze(['workspace.detall.tornaLlista', 'Tornar a la llista'])
});
/* Les etiquetes per defecte en la llengua del traductor (null: les reserves).
   `untitled` és la reserva de les targetes (textosLlavor.js), que no canvia. */
const etiquetesDe = (t) => Object.freeze({
  ...Object.fromEntries(Object.entries(PARELLS_ETIQUETES_ESPAI).map(([nom, parell]) => [nom, tradueix(t, parell)])),
  untitled: TEXTOS_LLAVOR.titol
});
/* Les reserves de sempre: textDelRecompte, CategoryBranch i DefaultItemCard
   en continuen llegint. */
const DEFAULT_LABELS = etiquetesDe(null);

/* Amplàries predefinides de les columnes (AppGridShell.PRESETS), amb la seua
   etiqueta en parell [clau i18n, reserva en valencià]: les claus són les de
   les mateixes tres opcions als Ajustos del xat (section.xat.control.espai.*,
   amb el mateix valor valencià). */
const PRESETS_AMPLARIA = Object.freeze([
  ['compacta', Object.freeze(['section.xat.control.espai.compacta', 'Compacta'])],
  ['defecte', Object.freeze(['section.xat.control.espai.defecte', 'Per defecte'])],
  ['ampla', Object.freeze(['section.xat.control.espai.ampla', 'Ampla'])]
]);

/* Ordre d'usabilitat del Mestre (30-10-2026) · El nom de la icona de
   l'esquerra de les capçaleres, germana del [|<] («Plegar la columna
   CARPETES»): l'espai el tradueix i el dona a AppGridColumn pel context
   TextosDeLaColumna (AppGridColumn no pot portar el traductor). {nom} és el
   títol de la columna.
   Corrector del Gauntlet (30-10-2026) · També el del [|<], el del botó de
   dalt del rail i el títol de l'acordió: traduir només la icona deixava la
   capçalera en dos llengües. La reserva és el text de sempre.
   Corrector del Gauntlet f4 (30-10-2026, separadors-nom-sense-traduir) · I
   el dels dos separadors de les mateixes columnes («Redimensionar {nom}»),
   que la closca llig del mateix context. */
const TEXTOS_DE_LA_COLUMNA = Object.freeze({
  plegaColumna: Object.freeze(['nav.plegaColumna', 'Plegar la columna {nom}']),
  replegaColumna: Object.freeze(['nav.replegaColumna', 'Replegar {nom}']),
  expandeixColumna: Object.freeze(['nav.expandeixColumna', 'Expandir {nom}']),
  acordioColumna: Object.freeze(['nav.acordioColumna', 'Plegar o desplegar {nom}']),
  redimensionaColumna: Object.freeze(['nav.redimensionaColumna', 'Redimensionar {nom}'])
});
/* Corrector del Gauntlet f4 (30-10-2026) · El nom de l'article de la closca
   del Workspace, traduït com els botons de les seues columnes. */
const TEXT_ESPAI_DE_TREBALL = Object.freeze(['nav.espaiDeTreball', 'Espai de treball de tres columnes']);

/* Llei de la Roda Dentada (ordre del Mestre, 261007) · Els textos de la
   roda, en parells [clau i18n, reserva en valencià]: la reserva és el valor
   valencià del diccionari (i18n.js). {tot} és l'etiqueta de «Tot»
   (labels.all), {carpeta} el nom de la carpeta, i {esquerra} i {mig}
   l'amplada de la navegació i del llistat.
   Revisió del 261007 (M2-02, M2-09) · També «Fet», la línia d'estat i el
   «Sí»/«No» dels interruptors, abans fixos en valencià; i l'ajuda del mode
   compacte, que no té «Tot». */
const TEXTOS_AJUSTOS = Object.freeze({
  descripcio: Object.freeze(['workspace.ajustos.descripcio', 'Personalitza este espai de treball. El tema clar o fosc es tria a la barra superior.']),
  fet: Object.freeze(['workspace.ajustos.fet', 'Fet']),
  amplada: Object.freeze(['workspace.ajustos.amplada', 'Amplada de les columnes']),
  ara: Object.freeze(['workspace.ajustos.ara', 'Ara: navegació {esquerra}px · llistat {mig}px']),
  restableix: Object.freeze(['workspace.ajustos.amplada.restableix', 'Restablir l’amplada de les columnes']),
  carpetes: Object.freeze(['workspace.ajustos.carpetes', 'Carpetes a la vista']),
  ajuda: Object.freeze(['workspace.ajustos.carpetes.ajuda', 'Amagar una carpeta la lleva de la navegació, però no l’esborra: els seus documents continuen a «{tot}» i a la cerca.']),
  ajudaCompacte: Object.freeze(['workspace.ajustos.carpetes.ajudaCompacte', 'Amagar una carpeta la lleva de la navegació, però no l’esborra: els seus documents continuen a la cerca.']),
  vullVore: Object.freeze(['workspace.ajustos.carpetes.vullVore', 'Vull vore {carpeta}']),
  ultima: Object.freeze(['workspace.ajustos.carpetes.ultima', 'Sempre n’hi ha d’haver almenys una a la vista.']),
  si: Object.freeze(['workspace.ajustos.interruptor.si', 'Sí']),
  no: Object.freeze(['workspace.ajustos.interruptor.no', 'No'])
});

/* Revisió del 261007 (M2-10) · Omple un text amb { marcador: valor }. El
   reemplaçador és una funció: amb una cadena, String.replace interpretaria
   «$&», «$$»… del nom d'una carpeta que escriu la persona. */
const omple = (text, valors) => Object.entries(valors)
  .reduce((acumulat, [marcador, valor]) => acumulat.replace(`{${marcador}}`, () => String(valor)), text);

/* El nom d'una carpeta o categoria de la navegació. */
const nomDe = (node) => String(node.label ?? node.nom ?? node.name ?? node.id);

/* El recompte opcional d'una opció de la navegació (`count`, per al Lector):
   només un enter més gran que 0 es pinta; 0, absent o qualsevol altre valor
   (un text, un decimal, un negatiu) torna 0 i la fila és la de sempre. */
const recompteDe = (node) => (Number.isSafeInteger(node?.count) && node.count > 0 ? node.count : 0);
/* La xifra que es veu: més de 99, «99+», com la pastilla de no llegits del
   Xat (PastillaNoLlegits.jsx). El lector de pantalla rep el número sencer. */
const xifraDelRecompte = (n) => (n > 99 ? '99+' : String(n));
/* El nom accessible admet una plantilla o un formatador per al recompte.
   El consumidor tria el singular de la seua llengua; la xifra visible no canvia. */
const textDelRecompte = (plantilla, n) => {
  const text = typeof plantilla === 'function' ? plantilla(n) : plantilla;
  return omple(typeof text === 'string' ? text : DEFAULT_LABELS.count, { n });
};

/* Si la persona filtra la llista: una cerca o una etiqueta activa. És el
   criteri del «Netejar» de la llista (ItemListColumn) i, des de l'F2 del
   Gauntlet (261016), el `filtered` que rep renderDetail: un sol criteri. */
const teFiltres = (state) => Boolean(state.query || state.activeTagIds.length);

/* Correcció R1 del verificador (Llei de la Roda Dentada, 261007) · La
   navegació (els grups, cadascun amb el seu bosc de carpetes) es calcula una
   sola vegada, a UniversalWorkspace i des del model, i la columna de
   navegació pinta eixe mateix bosc: així l'espai pot mirar la selecció de
   la secció a través de les carpetes a la vista ABANS de donar-la al
   WorkspaceProvider. La normalització és la del proveïdor (ids i parentId
   en text; amb grups, cada opció porta el groupId del seu grup) i
   l'agrupació, la que feia la columna. */
const normalitzaCategoria = (category) => ({
  ...category,
  id: String(category.id),
  parentId: category.parentId == null ? null : String(category.parentId)
});

function grupsDeNavegacio(navigationGroups, categories) {
  const ambGrups = navigationGroups.length > 0;
  const opcions = ambGrups
    ? navigationGroups.flatMap((group) => (group.options || []).map((category) => ({ ...normalitzaCategoria(category), groupId: group.id })))
    : categories.map(normalitzaCategoria);
  const grups = ambGrups
    ? navigationGroups.map((group) => ({ ...group, options: opcions.filter((category) => category.groupId === group.id) }))
    : [{ id: 'default', label: null, options: opcions }];
  return grups.map((group) => ({ ...group, tree: buildWorkspaceFolderForest(group.options) }));
}

/* La carpeta de primer nivell que conté una categoria (ella mateixa, si ho
   és), o null si no és a la navegació. */
function arrelDeCategoria(grups, categoryId) {
  if (categoryId == null) return null;
  const id = String(categoryId);
  for (const group of grups) {
    let node = group.tree.nodes.get(id) || null;
    while (node?.parentId != null) node = group.tree.nodes.get(node.parentId) || null;
    if (node) return node.id;
  }
  return null;
}

/* Les carpetes de primer nivell amagades (un Set d'ids), segons la
   preferència de l'espai (carpetesAmagadesDe). Sense «Tot» (el mode
   compacte), sempre en queda una a la vista: la primera, si la preferència
   les amagava totes. */
function carpetesAmagadesDeLaNavegacio(grups, preferides, compacte) {
  const ids = new Set();
  let totes = 0;
  let primera = null;
  for (const group of grups) {
    for (const node of group.tree.roots) {
      totes += 1;
      if (primera === null) primera = node.id;
      if (preferides[node.id] === false) ids.add(node.id);
    }
  }
  if (compacte && totes > 0 && ids.size >= totes) ids.delete(primera);
  return ids;
}

/* La selecció que demana la secció, vista des de la navegació: si la seua
   categoria és una carpeta amagada (o hi viu dins), «Tot», amb el mateix
   document. Sense categoria, o amb una a la vista, la mateixa selecció (la
   mateixa referència). */
function seleccioALaVista(seleccio, grups, amagades) {
  if (!amagades.size || seleccio?.categoryId == null) return seleccio;
  const arrel = arrelDeCategoria(grups, seleccio.categoryId);
  return arrel != null && amagades.has(arrel) ? { ...seleccio, categoryId: ALL_CATEGORY_ID } : seleccio;
}

/* Les tornades automàtiques seguides a la vista, com a molt, sense cap tria
   de la persona entremig (CategoryColumn): una secció que tornara a imposar
   una carpeta amagada no fa cap bucle. */
const TORNADES_MAXIMES = 2;

/**
 * Configuració pròpia de cada espai de treball, darrere de la roda dentada.
 * La roda és SEMPRE present (sdp-app-grid-shell §2; pla 260924_1710 §3.4):
 * si la secció no injecta la seua pròpia configuració, obri esta.
 *
 * Llei de la Roda Dentada (ordre del Mestre, 261007) · És el lloc estàndard
 * de la personalització de l'espai a tots els UniversalWorkspace (el Xat té
 * el seu full «Ajustos»). Dues seccions:
 *   · «Amplada de les columnes»: els tres valors predefinits d'AppGridShell i
 *     «Restablir l'amplada de les columnes» (el valor per defecte).
 *   · «Carpetes a la vista»: un interruptor per cada carpeta o categoria de
 *     primer nivell de la navegació («Tot» no s'amaga mai), a la manera
 *     d'una llista d'ajustos de missatgeria (icona, nom, interruptor). Sense
 *     carpetes (Admin), la secció no es pinta.
 * En tancar, el Dialeg torna el focus a la roda que l'havia obert.
 */
function WorkspaceSettingsContent({ id, labels, grupsDeCarpetes = CAP, amagades, onAlterna, ambTot = true }) {
  const { applyPreset, columnWidths } = useAppGrid();
  const t = useTraductorOpcional();
  const text = (parell) => tradueix(t, parell);
  const titolAmplada = text(TEXTOS_AJUSTOS.amplada);
  /* Sense «Tot» (el mode compacte), l'última carpeta a la vista no s'amaga. */
  const visibles = grupsDeCarpetes.reduce(
    (suma, { arrels }) => suma + arrels.filter((node) => !amagades.has(node.id)).length, 0
  );
  const ultimaBloquejada = !ambTot && visibles <= 1;
  const ambSubtitols = grupsDeCarpetes.length > 1;
  const textosEstat = { si: text(TEXTOS_AJUSTOS.si), no: text(TEXTOS_AJUSTOS.no) };
  return (
    <div className="sdp-workspace-settings">
      <section className="sdp-workspace-settings__seccio" aria-labelledby={`${id}-amplada`}>
        <h3 id={`${id}-amplada`} className="sdp-workspace-settings__titol">{titolAmplada}</h3>
        <p className="sdp-workspace-settings__estat">
          {omple(text(TEXTOS_AJUSTOS.ara), { esquerra: columnWidths.left, mig: columnWidths.middle })}
        </p>
        <div className="sdp-workspace-settings__opcions" role="group" aria-label={titolAmplada}>
          {PRESETS_AMPLARIA.map(([preset, etiqueta]) => (
            <Boto key={preset} varietat="secundari" onClick={() => applyPreset(preset)}>{text(etiqueta)}</Boto>
          ))}
        </div>
        <Boto varietat="secundari" className="sdp-workspace-settings__restableix" onClick={() => applyPreset('defecte')}>
          {text(TEXTOS_AJUSTOS.restableix)}
        </Boto>
      </section>
      {grupsDeCarpetes.length ? (
        <section className="sdp-workspace-settings__seccio" aria-labelledby={`${id}-carpetes`}>
          <h3 id={`${id}-carpetes`} className="sdp-workspace-settings__titol">{text(TEXTOS_AJUSTOS.carpetes)}</h3>
          {/* M2-09 · En compacte no hi ha «Tot»: l'ajuda no l'esmenta. */}
          <p className="sdp-workspace-settings__ajuda">
            {ambTot ? omple(text(TEXTOS_AJUSTOS.ajuda), { tot: labels.all }) : text(TEXTOS_AJUSTOS.ajudaCompacte)}
            {ambTot ? null : ` ${text(TEXTOS_AJUSTOS.ultima)}`}
          </p>
          {grupsDeCarpetes.map(({ grup, arrels }) => {
            const nomDelGrup = grup.label || labels.categories;
            return (
              <div key={grup.id}>
                {ambSubtitols ? <h4 className="sdp-workspace-settings__subtitol">{nomDelGrup}</h4> : null}
                <ul className="sdp-workspace-settings__carpetes" aria-label={nomDelGrup}>
                  {arrels.map((node) => {
                    const visible = !amagades.has(node.id);
                    const nom = nomDe(node);
                    return (
                      <li key={node.id}>
                        <Interruptor
                          className="sdp-workspace-settings__carpeta"
                          etiqueta={(
                            <>
                              <span className="sdp-workspace-settings__glif" aria-hidden="true">
                                <NavGlyph glyph={glifDeclarat(node, grup)} size={20} />
                              </span>
                              <span className="sdp-sr-only">{omple(text(TEXTOS_AJUSTOS.vullVore), { carpeta: nom })}</span>
                              <span aria-hidden="true">{nom}</span>
                            </>
                          )}
                          textosEstat={textosEstat}
                          actiu={visible}
                          desactivat={visible && ultimaBloquejada}
                          onCanvi={(actiu) => onAlterna?.(node.id, actiu)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}
    </div>
  );
}

function WorkspaceSettingsDialog({ obert, onTanca, labels, grupsDeCarpetes = CAP, amagades, onAlterna, ambTot = true }) {
  const t = useTraductorOpcional();
  const text = (parell) => tradueix(t, parell);
  const id = useId();
  return (
    <Dialeg
      obert={obert}
      onTanca={onTanca}
      titol={labels.settings}
      mida="s"
      descripcio={text(TEXTOS_AJUSTOS.descripcio)}
      accions={<Boto varietat="secundari" onClick={() => onTanca?.('boto')}>{text(TEXTOS_AJUSTOS.fet)}</Boto>}
    >
      <WorkspaceSettingsContent
        id={id}
        labels={labels}
        grupsDeCarpetes={grupsDeCarpetes}
        amagades={amagades}
        onAlterna={onAlterna}
        ambTot={ambTot}
      />
    </Dialeg>
  );
}

/* C6-04 (R16b) · El panell substituïx el Dialeg, i en conserva el teclat: el títol
   (tabIndex -1, cap parada de tabulació nova) rep el focus en obrir-se (WorkspaceFrame),
   Escape el tanca i l'Arrere d'Android fa el mateix camí que l'Escape (useCapaEnrere,
   P0-24). Una tecla que ja ha gastat una capa de dins (defaultPrevented) no el tanca. */
function WorkspaceSettingsInlinePanel({ onTanca, labels, grupsDeCarpetes = CAP, amagades, onAlterna, ambTot = true, titolTornada = null, titolRef = null, addicionals = null }) {
  const t = useTraductorOpcional();
  const text = (parell) => tradueix(t, parell);
  const id = useId();
  const etiquetaTornar = titolTornada ? `← ${titolTornada}` : `← ${text(TEXTOS_AJUSTOS.fet)}`;
  useCapaEnrere(true, onTanca);
  const tancaAmbEscape = (event) => {
    if (event.key !== 'Escape' || ignoraTecla(event)) return;
    event.preventDefault();
    onTanca?.();
  };
  return (
    <article className="sdp-admin-taxonomia sdp-workspace-settings-inline" aria-label={labels.settings} data-testid="workspace-settings-inline-panel"
      onKeyDown={tancaAmbEscape}>
      <div className="sdp-workspace-settings-inline__barra">
        <Boto varietat="secundari" onClick={onTanca} data-testid="workspace-settings-inline-top-back">
          {etiquetaTornar}
        </Boto>
      </div>
      <section ref={adoptaEstilsAdminTaxonomia} className="sdp-admin-taxonomia__panel">
        <header ref={adoptaEstilsAdminTaxonomia} className="sdp-admin-taxonomia__header">
          <h2 ref={titolRef} tabIndex={-1}>{labels.settings}</h2>
          <p ref={adoptaEstilsAdminTaxonomia} className="sdp-admin-taxonomia__lead">{text(TEXTOS_AJUSTOS.descripcio)}</p>
        </header>
        <WorkspaceSettingsContent
          id={id}
          labels={labels}
          grupsDeCarpetes={grupsDeCarpetes}
          amagades={amagades}
          onAlterna={onAlterna}
          ambTot={ambTot}
        />
        {addicionals}
      </section>
      <div className="sdp-workspace-settings-inline__barra">
        <Boto varietat="primari" onClick={onTanca} data-testid="workspace-settings-inline-bottom-back">
          {etiquetaTornar}
        </Boto>
      </div>
    </article>
  );
}

/* Una sola petició de focus per espai: canviar de columna substituïx
   l'anterior i desmuntar cancel·la també el segon fotograma. El focus que
   l'editor o la persona ja han posat dins del destí es conserva. */
function useFocusAfterLayout() {
  const pending = useRef(null);
  const cancel = useCallback(() => {
    const request = pending.current;
    pending.current = null;
    if (request?.frame != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(request.frame);
    }
  }, []);
  useLayoutEffect(() => cancel, [cancel]);

  return useCallback((ref) => {
    cancel();
    const request = { frame: null };
    pending.current = request;
    const focus = () => {
      if (pending.current !== request) return;
      pending.current = null;
      const node = ref.current;
      if (!node?.isConnected || node.closest('[inert], [aria-hidden="true"], [hidden], dialog:not([open])')) return;
      const active = node.getRootNode().activeElement;
      /* AppGridShell pot deixar provisionalment el focus a l'obridor de
         la columna que acaba de tancar: eixa reserva sí que ha d'arribar
         al destí. Un control del contingut que ja té focus, no es mou. */
      if (node.contains(active) && !active.hasAttribute('data-obri-columna')) return;
      node.focus();
    };
    if (typeof requestAnimationFrame !== 'function') {
      focus();
      return;
    }
    request.frame = requestAnimationFrame(() => {
      if (pending.current !== request) return;
      request.frame = requestAnimationFrame(focus);
    });
  }, [cancel]);
}

export function UniversalWorkspace({
  model = {},
  initialSelection,
  selection,
  onSelectionChange,
  onCreate,
  onCreateError,
  onManageCategories,
  renderItem,
  renderDetail,
  labels = {},
  icons = SENSE_ICONES,
  tagFilter = true,
  collapsibleNavigation = true,
  /* Corrector del Gauntlet (30-10-2026) · replegaTotaCapcalera ja no hi
     és: l'ordre d'usabilitat del Mestre deixa el títol fix i els dos botons
     de plegar declaren sempre la seua columna, així que no li quedava cap
     efecte. Disseny, Wiki i Multimèdia ja no la passen (corrector del
     Gauntlet f4, 30-10-2026): el seu títol és fix per collapsibleNavigation
     false, que no deixa cap acordió a la capçalera. */
  sortable = false,
  listClassName = '',
  detailClassName = '',
  className = '',
  columnesInicials,
  forcaColumnesInicials = false,
  inclouDescendents = false,
  compacte = false,
  mestreDetall = false,
  duesColumnesEstret = false,
  tornaDeLaLlista = null,
  idEspai,
  accionsLlista = CAP,
  accionsSubcapcalera = CAP,
  peuNavegacio = null,
  avisLlista = null,
  amagaRodaAjustos = false,
  ajustosEnDetall = false,
  titolTornadaAjustos = null,
  /* IDEA-409/Arbres (v1.2.28 · C5) · Una secció pròpia del domini al final del panell ⚙️ (opcional). */
  ajustosAddicionals = null
  /* Decisió 4 del Mestre (30-10-2026 ~15:00) · obridorALaLlista ja no hi és:
     només llevava la carpeta de la capçalera de la llista en «mitja», on el
     rail fix de la navegació (railEsquerra) era una altra porta. Amb les
     columnes fixes el Workspace no passa per «mitja» i eixe rail s'ha retirat:
     no li quedava cap efecte. El Bloc tampoc no la passa ja (corrector del
     Gauntlet f4, 30-10-2026). */
}) {
  /* El traductor de la interfície (null fora de l'app). Puja ací des dels
     textos de les columnes (B3 · P1-22): les etiquetes per defecte també
     passen per ell. Cap retorn primerenc abans: l'ordre dels hooks no canvia
     d'un pintat a l'altre. */
  const traductor = useTraductorOpcional();
  const etiquetesPerDefecte = useMemo(() => (traductor ? etiquetesDe(traductor) : DEFAULT_LABELS), [traductor]);
  const copy = { ...etiquetesPerDefecte, ...labels };
  /* Llei de la Roda Dentada · Qui és l'espai per a les seues preferències:
     idEspai i, de reserva, la clau del mestre-detall (també en mode
     compacte: el Snippet és el mateix Bloc) o l'espai comú. */
  const espai = espaiDe(idEspai, mestreDetall && typeof mestreDetall === 'object' ? mestreDetall.clau : null);
  /* Correcció R1 del verificador · La navegació i les carpetes amagades
     d'este espai, una sola vegada (la columna de navegació les rep fetes).
     La selecció que demana la secció passa per les carpetes a la vista: una
     carpeta amagada (o una subcarpeta seua) es mostra des de «Tot», amb el
     mateix document, també en muntar i amb un enllaç. En mode compacte no:
     la carpeta triada és on arriba l'enllaç i la secció ho ha de saber; la
     columna la torna a la vista amb selectCategory, que li ho diu. */
  const grupsNavegacio = useMemo(
    () => grupsDeNavegacio(model.navigationGroups ?? CAP, model.categories ?? CAP),
    [model.navigationGroups, model.categories]
  );
  const preferides = useSyncExternalStore(
    subscriuCarpetesVisibles,
    () => carpetesAmagadesDe(espai),
    () => carpetesAmagadesDe(espai)
  );
  const amagades = useMemo(
    () => carpetesAmagadesDeLaNavegacio(grupsNavegacio, preferides, compacte),
    [grupsNavegacio, preferides, compacte]
  );
  const seleccioInicial = compacte ? initialSelection : seleccioALaVista(initialSelection, grupsNavegacio, amagades);
  const seleccio = compacte ? selection : seleccioALaVista(selection, grupsNavegacio, amagades);
  /* Sense cap categoria triada per la secció, o en compacte, la vigila la
     columna de navegació. */
  const vigilaAmagada = compacte || selection?.categoryId == null;

  /* MD · El nivell on és la persona en estret viu ací, FORA del
     WorkspaceProvider amb clau: un remuntatge per workspaceKey (la sessió
     que l'amfitrió torna a injectar) no la trau de l'editor ni de la llista.
     L'entrada es llig una vegada, en muntar (nivellMestreDetall.js). */
  const ambMestreDetall = Boolean(mestreDetall) && !compacte;
  const [entrada] = useState(() => entradaMestreDetall(mestreDetall));
  const nivell = useRef(entrada);
  /* Revisió de MD · Amb { clau, element }, el mòdul recorda l'element de la
     URL i el nivell: tornar-hi amb l'Arrere o recarregar no és cap enllaç. */
  const memoria = ambMestreDetall && mestreDetall && typeof mestreDetall === 'object' ? mestreDetall.clau : null;
  const element = memoria ? (mestreDetall.element ?? null) : null;
  const elementRef = useRef(element);
  useEffect(() => {
    elementRef.current = element;
    if (memoria) recordaNivell(memoria, element, nivell.current);
  }, [memoria, element]);
  const grups = model.navigationGroups ?? CAP;
  const teNavegacio = grups.length
    ? grups.some((grup) => grup.options?.length)
    : Boolean(model.categories?.length);
  const panellEstret = useCallback(
    () => (nivell.current === 'left' && !teNavegacio ? 'middle' : nivell.current),
    [teNavegacio]
  );
  const recordaPanell = useCallback((panell) => {
    nivell.current = panell;
    if (memoria) recordaNivell(memoria, elementRef.current, panell);
  }, [memoria]);
  /* Prompt 261014_0400 (ordre del Mestre), front B · El plegat de les columnes
     també viu ací, FORA del WorkspaceProvider amb clau, com `nivell`: al Bloc,
     la reinjecció de la sessió de l'amfitrió canvia workspaceKey, remunta el
     proveïdor i el plegat tornava a columnesInicials sense cap acció de la
     persona (un salt de layout real). WorkspaceFrame hi escriu l'últim
     plegat abans del pintat (useLayoutEffect, escriure en una ref no pinta) i
     la remuntada l'hereta. La primera muntada no canvia: la ref naix buida i
     mana columnesInicials, com sempre. */
  const columnesRef = useRef(null);
  const espaiColumnes = espaiDe(
    idEspai,
    mestreDetall && typeof mestreDetall === 'object' ? mestreDetall.clau : null,
    clauEspaiDeWorkspaceKey(model.workspaceKey)
  );
  const persisteixColumnes = !compacte && !forcaColumnesInicials && espaiColumnes !== ESPAI_COMU;
  const alAlternarColumna = useCallback((columna, plegada) => {
    if (persisteixColumnes) desaColumnaPlegada(espaiColumnes, columna, plegada);
  }, [persisteixColumnes, espaiColumnes]);
  /* Ordre del Mestre (30-10-2026, Bloc de Notes) + P0-127 (R32.9) · Sense
     columnesInicials ni mode compacte, la navegació arrenca plegada en rail en
     la franja estreta de la finestra i oberta per damunt; quan la persona ja ha
     plegat o desplegat manualment una columna d'este espai, la seua preferència
     desada a storage.js (`workspace.columnesPlegades.v1`) es conserva en passar
     d'un capítol a un altre, canviar de secció i tornar. */
  const [plegadaPerLaFinestra] = useState(navegacioPlegadaDeLaFinestra);
  const baseColumnesArrencada = columnesInicials
    ?? (compacte ? COLUMNES_COMPACTE : (plegadaPerLaFinestra ? NAVEGACIO_PLEGADA : undefined));
  const columnesDeMuntada = columnesRef.current ?? (
    persisteixColumnes
      ? combinaColumnesInicialsIDesades(baseColumnesArrencada, columnesPlegadesDe(espaiColumnes))
      : baseColumnesArrencada
  );
  /* Ordre d'usabilitat (30-10-2026) · Els noms traduïts dels botons que
     pleguen i despleguen cada columna (AppGridColumn, TextosDeLaColumna). */
  const textosDeLaColumna = useMemo(
    () => Object.freeze(Object.fromEntries(
      Object.entries(TEXTOS_DE_LA_COLUMNA).map(([nom, parell]) => [nom, tradueix(traductor, parell)])
    )),
    [traductor]
  );
  const etiquetaEspai = tradueix(traductor, TEXT_ESPAI_DE_TREBALL);

  return (
    <TextosDeLaColumna.Provider value={textosDeLaColumna}>
    <WorkspaceProvider
      key={model.workspaceKey}
      itemsComplete={model.itemsComplete}
      resolveItemId={model.resolveItemId}
      canAutoSelect={model.canAutoSelect}
      navigationGroups={model.navigationGroups ?? CAP}
      categories={model.categories ?? CAP}
      items={model.items ?? CAP}
      status={model.status || 'ready'}
      initialSelection={seleccioInicial}
      selection={seleccio}
      onSelectionChange={onSelectionChange}
      columnesInicials={columnesDeMuntada}
      /* P1-73 (T3, prompt 261102_1532) · L'ordre de la llista en muntar (per
         data, ORDENACIONS[0], el mateix que el selector d'ItemListColumn):
         la selecció inicial seguix la primera fila pintada des del primer
         pintat. Després, ItemListColumn el sincronitza amb setSort. */
      ordreInicial={{ sortable }}
      inclouDescendents={inclouDescendents}
      categoriaSenseElement={compacte}
      filtraPerConsulta={model.filtraPerConsulta !== false}
      onQueryChange={model.onQueryChange ?? null}
      onToggleColumn={alAlternarColumna}
    >
      <WorkspaceFrame
        columnesRef={columnesRef}
        compacte={compacte}
        espai={espai}
        grups={grupsNavegacio}
        amagades={amagades}
        vigilaAmagada={vigilaAmagada}
        mestreDetall={ambMestreDetall}
        duesColumnesEstret={duesColumnesEstret}
        panellEstret={panellEstret}
        onPanell={recordaPanell}
        tornaDeLaLlista={ambMestreDetall ? tornaDeLaLlista : null}
        error={model.error || null}
        onCreate={onCreate}
        onCreateError={onCreateError}
        onManageCategories={onManageCategories}
        renderItem={renderItem}
        renderDetail={renderDetail}
        labels={copy}
        icons={icons}
        tagFilter={tagFilter}
        collapsibleNavigation={collapsibleNavigation}
        sortable={sortable}
        canCreate={model.canCreate !== false}
        onRetry={model.refresh}
        listClassName={listClassName}
        detailClassName={detailClassName}
        className={className}
        accionsLlista={accionsLlista}
        accionsSubcapcalera={accionsSubcapcalera}
        peuNavegacio={peuNavegacio}
        avisLlista={avisLlista}
        etiquetaEspai={etiquetaEspai}
        amagaRodaAjustos={amagaRodaAjustos}
        ajustosEnDetall={ajustosEnDetall}
        titolTornadaAjustos={titolTornadaAjustos}
        ajustosAddicionals={ajustosAddicionals}
      />
    </WorkspaceProvider>
    </TextosDeLaColumna.Provider>
  );
}

function WorkspaceFrame({
  columnesRef, compacte, espai, grups, amagades, vigilaAmagada, mestreDetall, duesColumnesEstret = false, panellEstret, onPanell, tornaDeLaLlista, error, onCreate, onCreateError, onManageCategories, renderItem, renderDetail,
  labels, icons, tagFilter, collapsibleNavigation, sortable, canCreate, onRetry, listClassName, detailClassName, className,
  /* etiquetaEspai: sense valor per defecte (B3 · P1-22). L'únic que la crida,
     UniversalWorkspace, sempre li passa la traduïda de TEXT_ESPAI_DE_TREBALL. */
  accionsLlista, accionsSubcapcalera = CAP, etiquetaEspai, peuNavegacio = null, avisLlista = null, amagaRodaAjustos = false, ajustosEnDetall = false, titolTornadaAjustos = null,
  ajustosAddicionals = null
}) {
  const workspace = useWorkspace();
  const focusAfterLayout = useFocusAfterLayout();
  const [settingsInlineOpen, setSettingsInlineOpen] = useState(false);
  const grupsDeCarpetesFrame = useMemo(
    () => grups.filter((group) => group.tree.roots.length > 0).map((group) => ({ grup: group, arrels: group.tree.roots })),
    [grups]
  );
  const primeraALaVistaFrame = useCallback(
    (excepte = null) => grupsDeCarpetesFrame.flatMap(({ arrels }) => arrels).find((node) => node.id !== excepte && !amagades.has(node.id))?.id ?? null,
    [grupsDeCarpetesFrame, amagades]
  );
  /* C6-04 (R16b) · La carpeta a la qual torna el mateix panell en amagar l'activa: eixe canvi de
     selecció no el tanca (undefined: cap tornada pendent). */
  const destiDelPanellRef = useRef(undefined);
  const alternaCarpetaFrame = useCallback((id, visible) => {
    desaCarpetaAmagada(espai, id, !visible);
    if (visible || arrelDeCategoria(grups, workspace.state.activeCategoryId) !== id) return;
    const desti = compacte ? primeraALaVistaFrame(id) : ALL_CATEGORY_ID;
    if (desti != null) {
      destiDelPanellRef.current = desti;
      workspace.selectCategory(desti);
    }
  }, [espai, grups, workspace, compacte, primeraALaVistaFrame]);
  useEffect(() => {
    if (destiDelPanellRef.current !== undefined && destiDelPanellRef.current === workspace.state.activeCategoryId) {
      destiDelPanellRef.current = undefined;
      return;
    }
    destiDelPanellRef.current = undefined;
    setSettingsInlineOpen(false);
  }, [workspace.state.activeCategoryId, workspace.state.activeItemId]);
  /* R16b (3a ronda) · Cada tria explícita de la persona a la llista (el clic, l'Enter, el rail de
     documents: chooseItem) tanca el panell, també la de la fitxa que ja és activa, que no canvia la
     selecció i l'efecte de dalt no veu. El focus és el de la tria (chooseItem i la secció). */
  const tancaAjustosPerTria = useCallback(() => setSettingsInlineOpen(false), []);
  /* Prompt 261014_0400 · L'últim plegat, per a la remuntada per workspaceKey
     (UniversalWorkspace, columnesRef). */
  const plegat = workspace.state.collapsed;
  useLayoutEffect(() => {
    columnesRef.current = plegat;
  }, [columnesRef, plegat]);
  /* F2 del Gauntlet (261016, defecte L1-2 del Lector) · El que es veu a la
     llista, per al detall (renderDetail): els ids dels elements que hi deixen
     la carpeta, les etiquetes i la cerca (filteredItems) i si la persona
     filtra. Els ids es fixen pel contingut (una clau de text): els mateixos,
     en el mateix ordre, conserven la referència, i una tecla de la cerca que
     no canvia el resultat no torna a pintar el detall (DetailColumn és memo). */
  const clauVisibles = useMemo(
    () => JSON.stringify(workspace.filteredItems.map((item) => item.id)),
    [workspace.filteredItems]
  );
  const visibleItemIds = useMemo(() => Object.freeze(JSON.parse(clauVisibles)), [clauVisibles]);
  const filtrat = teFiltres(workspace.state);
  const listFocusRef = useRef(null);
  const detailFocusRef = useRef(null);
  const collapseLeftRef = useRef(null);
  const expandLeftRef = useRef(null);
  const collapseMiddleRef = useRef(null);
  const expandMiddleRef = useRef(null);
  /* IDEA-58 · L'<aside> de la navegació: on porta ← des de la llista. */
  const navegacioRef = useRef(null);
  /* C6-04 (R16b) · En obrir-se, el focus va al títol del panell (després de la guarda de
     tancaPanells en estret: focusAfterLayout espera dos fotogrames). En tancar-se, torna a la
     roda que l'ha obert si és a la vista; en estret la roda queda dins d'una columna inert, i
     el focus va a l'arrel de la columna 3, on vivia el panell. Mai cau a <body>. */
  const settingsTitolRef = useRef(null);
  const obriAjustosEnDetall = useCallback(() => {
    setSettingsInlineOpen(true);
    focusAfterLayout(settingsTitolRef);
  }, [focusAfterLayout]);
  const etiquetaAjustos = labels.settings;
  const tancaAjustosEnDetall = useCallback(() => {
    setSettingsInlineOpen(false);
    const roda = [...(navegacioRef.current?.querySelectorAll('button') ?? [])].find((boto) => boto.getAttribute('aria-label') === etiquetaAjustos
      && !boto.disabled && !boto.closest('[inert], [aria-hidden="true"], [hidden]'));
    focusAfterLayout(roda ? { current: roda } : detailFocusRef);
  }, [focusAfterLayout, etiquetaAjustos]);

  return (
    <AppGridShell
      aria-label={etiquetaEspai}
      /* Barres (ordre del Mestre, 261004) · sdp-workspace--universal és
         l'abast positiu de la reserva de la barra mòbil als scrollers del
         Workspace (modules.css): el Xat també porta sdp-workspace i ja la
         reserva dins dels seus contenidors. */
      className={['sdp-workspace', 'sdp-workspace--universal', compacte ? 'sdp-workspace--compacte' : '', className].filter(Boolean).join(' ')}
      leftTitle={labels.categories}
      middleTitle={labels.items}
      leftIcon={icons.categories}
      middleIcon={icons.items}
      leftCollapsed={workspace.state.collapsed.left}
      middleCollapsed={workspace.state.collapsed.middle}
      /* MD · Sense l'activació, null: la closca d'abans. */
      panellEstret={mestreDetall ? panellEstret : null}
      tornaEstret={mestreDetall ? (duesColumnesEstret ? 'left' : 'middle') : null}
      onPanell={mestreDetall ? onPanell : null}
      duesColumnesEstret={duesColumnesEstret}
      /* P6 (ordre del Mestre, 261003) · La llista té desplegador en
         pantalles xicotetes: en «estret», amb el mestre-detall (sense, estret
         és com abans) o en mode compacte (vegeu davall).
         Barres (ordre del Mestre, 261004: «com a mínim una d'elles visible
         que permeta desplegar l'altra») · També en mode compacte: el Snippet
         en «estret» no tenia cap barra ni cap obridor (límit T7C-R4). El
         rail de la closca no és cap obridor al detall (el que T7C-R4 deixa
         al Mestre): és la columna plegada, a l'esquerra del detall, que
         continua sent la vista d'eixida. El mestre-detall no s'hi aplica. */
      railEstret={mestreDetall || compacte}
      /* Ordre del Mestre (30-10-2026 ~12:45) · «Fora de mòbil,
         l'UniversalWorkspace ha de mantindre sempre les 3 columnes fixes en
         la graella, mai superposades com a calaix flotant amb fons fosc»:
         per damunt d'«estret» (graella.js) la closca és «ample», també en el
         mode compacte; navegació i llista es despleguen dins de la graella
         amb els seus dos separadors, i si l'espai no hi arriba les pistes
         s'ajusten (graella.js, pistesAjustades). El mestre-detall d'«estret»
         no canvia.
         Decisió 4 del Mestre (30-10-2026 ~15:00) · railMitja (la llista en
         rail en «mitja», 261003) i railEsquerra (la navegació en rail fix en
         «mitja», barres 261004) ja no s'activaven al Workspace i ningú més
         no els passava: s'han retirat de la closca. */
      columnesFixes
      leftColumn={
        <CategoryColumn
          compacte={compacte}
          espai={espai}
          grups={grups}
          amagades={amagades}
          vigilaAmagada={vigilaAmagada}
          mestreDetall={mestreDetall}
          focusTarget={compacte ? detailFocusRef : listFocusRef}
          focusAfterLayout={focusAfterLayout}
          onManageCategories={onManageCategories}
          collapsibleNavigation={collapsibleNavigation}
          labels={labels}
          icon={icons.categories}
          collapseBtnRef={collapseLeftRef}
          expandBtnRef={expandLeftRef}
          rootRef={navegacioRef}
          llistaRef={listFocusRef}
          peuNavegacio={peuNavegacio}
          amagaRodaAjustos={amagaRodaAjustos}
          onOpenSettingsInline={ajustosEnDetall ? obriAjustosEnDetall : null}
        />
      }
      middleColumn={
        <SlotErrorBoundary domini="llista" resetKey={workspace.state.activeCategoryId}>
          <ItemListColumn
            mestreDetall={mestreDetall}
            tornaDeLaLlista={tornaDeLaLlista}
            rootRef={listFocusRef}
            detailFocusRef={detailFocusRef}
            focusAfterLayout={focusAfterLayout}
            onCreate={onCreate}
            onCreateError={onCreateError}
            renderItem={renderItem}
            labels={labels}
            icon={icons.items}
            categoryIcon={icons.categories}
            tagFilter={tagFilter}
            sortable={sortable}
            canCreate={canCreate}
            onRetry={onRetry}
            listClassName={listClassName}
            collapseBtnRef={collapseMiddleRef}
            expandBtnRef={expandMiddleRef}
            accionsLlista={accionsLlista}
            accionsSubcapcalera={accionsSubcapcalera}
            avisLlista={avisLlista}
            navegacioRef={navegacioRef}
            expandirNavegacioRef={expandLeftRef}
            onTriaExplicita={tancaAjustosPerTria}
          />
        </SlotErrorBoundary>
      }
      rightColumn={
        <SlotErrorBoundary domini="detall" resetKey={workspace.activeItem?.id || '~buit'}>
          <DetailColumn
            rootRef={detailFocusRef}
            error={error}
            renderDetail={renderDetail}
            labels={labels}
            className={detailClassName}
            activeItem={workspace.activeItem}
            status={workspace.status}
            activeCategoryId={workspace.state.activeCategoryId}
            activeItemId={workspace.state.activeItemId}
            resolution={workspace.itemResolution}
            onRetry={workspace.retryItemResolution}
            onRetryLoad={compacte ? onRetry : null}
            visibleItemIds={visibleItemIds}
            filtered={filtrat}
            llistaRef={listFocusRef}
            settingsInlinePanel={ajustosEnDetall && settingsInlineOpen ? (
              <WorkspaceSettingsInlinePanel
                onTanca={tancaAjustosEnDetall}
                titolRef={settingsTitolRef}
                labels={labels}
                grupsDeCarpetes={grupsDeCarpetesFrame}
                amagades={amagades}
                onAlterna={alternaCarpetaFrame}
                ambTot={!compacte}
                titolTornada={titolTornadaAjustos || labels.items}
                addicionals={ajustosAddicionals}
              />
            ) : null}
          />
        </SlotErrorBoundary>
      }
    />
  );
}

/* ── Columna esquerra: navegació per grups (carpetes, categories, etiquetes…) ── */

function CategoryColumn({
  compacte, espai, grups: groupsToRender, amagades, vigilaAmagada = false, mestreDetall = false, collapsibleNavigation, focusTarget,
  onManageCategories, labels, icon, collapseBtnRef, expandBtnRef, focusAfterLayout, rootRef = null, llistaRef = null,
  peuNavegacio = null, amagaRodaAjustos = false, onOpenSettingsInline = null
}) {
  const { state, status, selectCategory, toggleColumn } = useWorkspace();
  const { mida, panellObert, setPanellObert, tancaPanells, obriPanell, duesColumnesEstret } = useAppGrid();
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [expandedFolders, setExpandedFolders] = useState(new Set());

  const toggleGroup = (id) => setCollapsedGroups(prev => ({ ...prev, [id]: !prev[id] }));

  /* Llei de la Roda Dentada (ordre del Mestre, 261007) · Les carpetes de
     sistema no s'esborren mai, però la persona tria quines vol a la vista.
     S'amaguen les carpetes o categories de PRIMER NIVELL (les arrels de cada
     grup), amb tot el que porten dins, de l'arbre desplegat i del rail
     plegat; els documents continuen a «Tot» i a la cerca (el filtre és de
     la navegació, no de les dades). La preferència és de l'espai
     (carpetesVisibles.js) i només guarda les amagades. Correcció R1 · El
     bosc de la navegació (`grups`) i les amagades (`amagades`) venen fets
     d'UniversalWorkspace, que hi mira la selecció de la secció. */
  const grupsDeCarpetes = useMemo(
    () => groupsToRender
      .filter(group => group.tree.roots.length > 0)
      .map(group => ({ grup: group, arrels: group.tree.roots })),
    [groupsToRender]
  );
  const grupsVisibles = useMemo(() => (amagades.size ? groupsToRender.flatMap(group => {
    if (!group.tree.roots.some(node => amagades.has(node.id))) return [group];
    const roots = group.tree.roots.filter(node => !amagades.has(node.id));
    /* Un grup amb totes les arrels amagades no deixa cap capçalera buida. */
    return roots.length ? [{ ...group, tree: { ...group.tree, roots } }] : [];
  }) : groupsToRender), [groupsToRender, amagades]);

  /* La primera carpeta de primer nivell a la vista (sense comptar-ne una), o null. */
  const primeraALaVista = (excepte = null) => grupsDeCarpetes
    .flatMap(({ arrels }) => arrels)
    .find(node => node.id !== excepte && !amagades.has(node.id))?.id ?? null;
  /* On es torna si la carpeta activa s'amaga: «Tot»; sense «Tot» (el mode
     compacte), la primera carpeta que queda a la vista. */
  const destiALaVista = compacte ? primeraALaVista() : ALL_CATEGORY_ID;

  /* Correcció R1 · Les tornades automàtiques a la vista des de l'última tria
     de la persona (una carpeta, «Tot» o un interruptor), i si la passada
     d'espera ja s'ha fet (vegeu l'efecte de davall). */
  const tornadesRef = useRef(0);
  const esperaFetaRef = useRef(false);
  const [passada, setPassada] = useState(0);

  /* Amagar no esborra res. Si la carpeta activa (o la que la conté) s'amaga,
     es torna a «Tot»; sense «Tot» (el mode compacte), a la primera carpeta
     que queda a la vista. */
  const alternaCarpeta = (id, visible) => {
    tornadesRef.current = 0;
    desaCarpetaAmagada(espai, id, !visible);
    if (visible || arrelDeCategoria(groupsToRender, state.activeCategoryId) !== id) return;
    const desti = compacte ? primeraALaVista(id) : ALL_CATEGORY_ID;
    if (desti != null) selectCategory(desti);
  };

  /* Correcció R1 del verificador · La regla de l'interruptor val també quan
     s'hi arriba d'una altra manera: la carpeta activa mai queda amagada.
     Quan la secció tria la categoria (selection), ja ho resol
     UniversalWorkspace (seleccioALaVista, amb el mateix document). Ací, la
     resta (`vigilaAmagada`): sense categoria de la secció (el Perfil,
     l'entrada nua del Bloc), el mode compacte (la secció ha de saber on
     arriba l'enllaç) i l'interruptor premut mentre les dades carregaven o
     revalidaven (selectCategory no fa res fins a 'ready'). Es torna com amb
     l'interruptor (selectCategory), però una passada després: el proveïdor
     posa al dia els seus refs (estat i status) i aplica la selecció de la
     secció als seus efectes, que van després dels d'esta columna. Com a molt
     TORNADES_MAXIMES tornades seguides sense cap tria de la persona: una
     secció que la tornara a imposar no fa cap bucle. */
  const arrelActiva = arrelDeCategoria(groupsToRender, state.activeCategoryId);
  const activaAmagada = arrelActiva != null && amagades.has(arrelActiva);
  useEffect(() => {
    if (!vigilaAmagada || status !== 'ready' || !activaAmagada || destiALaVista == null) {
      esperaFetaRef.current = false;
      return;
    }
    if (!esperaFetaRef.current) {
      esperaFetaRef.current = true;
      setPassada((n) => n + 1);
      return;
    }
    if (tornadesRef.current >= TORNADES_MAXIMES) return;
    tornadesRef.current += 1;
    selectCategory(destiALaVista);
    /* Una passada més: si la secció la torna a imposar, es veu. */
    setPassada((n) => n + 1);
  }, [vigilaAmagada, status, activaAmagada, destiALaVista, passada, selectCategory]);

  const folderKey = (groupId, id) => JSON.stringify([groupId, id]);
  /* Gauntlet 261029 (cicle 1, IDEA-57) · Una categoria amb `expandOnSelect`
     (opt-in del model: /multimedia ho posa a «Carpeta local · Volums
     muntats») es desplega quan és l'activa, també quan els fills li arriben
     després (el volum s'obri més tard que el clic). Una sola vegada per
     activació i per arribada de fills: si la persona la plega amb el
     chevron, un model nou no la torna a obrir. Sense el camp (Disseny, la
     Wiki…), res no canvia. */
  const autoDesplegada = useRef(null);
  useEffect(() => {
    const ancestors = [];
    const activeGroups = [];
    for (const group of groupsToRender) {
      let node = group.tree.nodes.get(state.activeCategoryId);
      if (node) activeGroups.push(group.id);
      if (node?.expandOnSelect === true && node.children.length > 0) {
        const clau = folderKey(group.id, node.id);
        if (autoDesplegada.current !== clau) {
          autoDesplegada.current = clau;
          ancestors.push(clau);
        }
      } else if (node) {
        autoDesplegada.current = null;
      }
      while (node?.parentId != null) {
        ancestors.push(folderKey(group.id, node.parentId));
        node = group.tree.nodes.get(node.parentId);
      }
    }
    setExpandedFolders(previous => new Set([...previous, ...ancestors]));
    setCollapsedGroups(previous => {
      const next = { ...previous };
      for (const id of activeGroups) delete next[id];
      return next;
    });
  }, [state.activeCategoryId, groupsToRender]);

  const toggleFolder = (key) => setExpandedFolders(previous => {
    const next = new Set(previous);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const openFolder = (key) => setExpandedFolders(previous => (
    previous.has(key) ? previous : new Set(previous).add(key)
  ));
  /* IDEA-58 · Les fletxes de l'arbre (navegacioTeclat.js, gestionaTeclaArbre):
     → desplega i ← plega la fila (una carpeta, per la seua clau; una
     capçalera de grup, pel data-group del grup). Plegar o desplegar no tria
     res: el focus es queda a la fila. La clau de cada carpeta es registra
     amb el ref del seu botó de nom (CategoryBranch), sense cap atribut: el
     DOM de l'arbre és node a node el de sempre (Llei del Píxel, la captura
     d'UniversalWorkspace.recompte.test.jsx). */
  const clausDeFila = useRef(null);
  if (clausDeFila.current === null) clausDeFila.current = new WeakMap();
  const registraFila = useCallback((node, clau) => {
    if (node) clausDeFila.current.set(node, clau);
  }, []);
  const plegaOdesplega = (fila, obri) => {
    const clau = clausDeFila.current.get(fila);
    if (clau != null) {
      setExpandedFolders(previous => {
        if (previous.has(clau) === obri) return previous;
        const next = new Set(previous);
        if (obri) next.add(clau);
        else next.delete(clau);
        return next;
      });
      return;
    }
    const grup = fila.closest('.sdp-workspace-group')?.getAttribute('data-group');
    if (grup != null) setCollapsedGroups(prev => ({ ...prev, [grup]: !obri }));
  };
  const onTeclaArbre = (event) => gestionaTeclaArbre(event, {
    llista: llistaRef?.current ?? null,
    onDesplega: (fila) => plegaOdesplega(fila, true),
    onPlega: (fila) => plegaOdesplega(fila, false)
  });
  /* Corrector del Gauntlet f4 (30-10-2026) · Les fletxes del rail de la
     navegació plegada (gestionaTeclaRail): ↑ ↓ Inici Fi entre els seus
     botons, i → torna a la fitxa activa de la llista. */
  const onTeclaRail = (event) => gestionaTeclaRail(event, { llista: llistaRef?.current ?? null });

  // El primer grup sense etiqueta es plega des de la mateixa capçalera de la columna;
  // la resta tenen la seua pròpia capçalera acordió.
  /* Revisió del 261007 (M2-04) · Dels grups que es pinten: si totes les
     carpetes del grup sense etiqueta s'amaguen, el grup no es pinta i la
     capçalera no ha de plegar res (cap aria-expanded que no controle res). */
  const headerGroup = grupsVisibles.find((group) => !group.label) || null;
  const isGroupOpen = (id) => !collapsedGroups[id];
  const vistaDuesColumnes = duesColumnesEstret && mida === 'estret' && panellObert === 'left';
  const commutadorEstret = !vistaDuesColumnes && ((mestreDetall && mida === 'estret' && (Boolean(icon) || grupsVisibles.length > 0))
    || (mida !== 'ample' && Boolean(icon)));

  /* El plegat d'«ample» (collapsed.left), la decisió de la persona.
     Decisió 4 del Mestre (30-10-2026 ~15:00) · El rail fix de «mitja»
     (railEsquerra, barres 261004), que també la pintava plegada, s'ha
     retirat: amb les columnes fixes el Workspace no passa per «mitja». */
  const collapsed = state.collapsed.left && mida === 'ample';
  // La roda dentada no depén de cap secció: sense configuració injectada,
  // obri la de l'espai de treball (amplada de les columnes i, Llei de la Roda
  // Dentada, carpetes a la vista).
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsActions = [
    ...(onManageCategories ? [{
      id: 'manage-categories',
      etiqueta: labels.manage,
      icona: SlidersHorizontal,
      onAcciona: onManageCategories
    }] : []),
    ...(amagaRodaAjustos ? [] : [{
      id: 'settings',
      etiqueta: labels.settings,
      icona: Settings,
      onAcciona: () => {
        if (onOpenSettingsInline) {
          onOpenSettingsInline();
          if (mida !== 'ample') tancaPanells();
          return;
        }
        setSettingsOpen(true);
      }
    }])
  ];
  const settingsDialog = amagaRodaAjustos || onOpenSettingsInline ? null : (
    <WorkspaceSettingsDialog
      obert={settingsOpen}
      onTanca={() => setSettingsOpen(false)}
      labels={labels}
      grupsDeCarpetes={grupsDeCarpetes}
      amagades={amagades}
      onAlterna={alternaCarpeta}
      ambTot={!compacte}
    />
  );

  const chooseCategory = (categoryId) => {
    tornadesRef.current = 0;
    selectCategory(categoryId);
    /* T7C · En mode compacte el detall és la vista: triar torna a ell (el
       focus, `focusTarget`, és el detall), també en «estret». */
    if (compacte) {
      tancaPanells();
      if (mida !== 'ample') focusAfterLayout(focusTarget);
      return;
    }
    /* Corrector del Gauntlet f4 (30-10-2026) · Amb les columnes fixes la
       closca del Workspace només és «estret» o «ample» (midaDeGraella): la
       branca de «mitja», que també duia el focus a la llista, no s'executava
       mai i s'ha retirat. */
    if (mida === 'estret') {
      if (!(duesColumnesEstret && panellObert === 'left')) setPanellObert('middle');
      focusAfterLayout(focusTarget);
    } else {
      tancaPanells();
    }
  };

  // El nom d'una carpeta amb fills també la desplega: si no és l'activa, es
  // desplega i se selecciona; si ja ho és, el clic només la plega o la desplega,
  // sense tornar-la a triar (el document obert no canvia). El chevron continua
  // sent un interruptor que no selecciona.
  // MD (revisió) · En estret, amb el mestre-detall, la navegació és la primera
  // vista i no té tornada: el nom de la carpeta activa porta a la seua llista,
  // com qualsevol altra carpeta (sense tornar-la a triar), i la deixa
  // desplegada, com fa el nom de les altres. Plegar-la és cosa del chevron.
  // En mitja i en ample, el d'abans.
  const chooseFolder = (categoryId, key, category) => {
    // Opcional: el nom de la carpeta torna a seleccionar-la; el chevron continua plegant-la.
    if (category?.selectOnRepeat === true) {
      openFolder(key);
      chooseCategory(categoryId);
      return;
    }
    if (state.activeCategoryId === categoryId) {
      if (mestreDetall && mida === 'estret') {
        if (duesColumnesEstret && panellObert === 'left') {
          toggleFolder(key);
          return;
        }
        openFolder(key);
        setPanellObert('middle');
        focusAfterLayout(focusTarget);
        return;
      }
      toggleFolder(key);
      return;
    }
    openFolder(key);
    chooseCategory(categoryId);
  };

  // El rail no plega mai res: una carpeta amb fills queda oberta per a quan
  // es torne a desplegar la columna i se selecciona si no ho estava; una
  // fulla se selecciona sempre, com a l'arbre.
  const chooseFromRail = (group, category) => {
    if (!category.children.length) {
      chooseCategory(category.id);
      return;
    }
    openFolder(folderKey(group.id, category.id));
    if (state.activeCategoryId !== category.id) chooseCategory(category.id);
  };

  if (collapsed) {
    return (
      <aside ref={rootRef} className="sdp-workspace-column" aria-label={labels.categories}>
        <AppGridColumn
          variant="collapsed"
          esDark={true}
          titol={labels.categories}
          /* Ordre del Mestre (30-10-2026) · El botó de dalt del rail plegat
             porta la icona de la navegació (la carpeta, o la de categories
             de la secció), no la [|<] genèrica de PanelLeftOpen (prompt
             261014_0400, que continua per a qui no passa icona). */
          icona={icon || Folder}
          endActions={settingsActions}
          expandBtnRef={expandBtnRef}
          /* En «ample», el plegat de sempre.
             Corrector del Gauntlet (30-10-2026) · Declara sempre la columna
             que desplega (aria-controls i aria-expanded), a totes les pàgines:
             abans només amb replegaTotaCapcalera, i /notes, /lector i /perfil
             no en deien l'estat. Cap data-obri-columna (expandObridor): el
             rail de «mitja» que obria el panell (railEsquerra) s'ha retirat
             (decisió 4 del Mestre, 30-10-2026 ~15:00). */
          controls="app-grid-sidebar"
          onReplega={() => {
            toggleColumn('left');
            focusAfterLayout(collapseBtnRef);
          }}
        >
          <CategoryRail
            groups={grupsVisibles}
            activeId={state.activeCategoryId}
            onChoose={chooseFromRail}
            label={labels.categories}
            textRecompte={labels.count}
            onKeyDown={onTeclaRail}
          />
        </AppGridColumn>
        {settingsDialog}
      </aside>
    );
  }

  /* IDEA-58 · Les fletxes de l'arbre, delegades (gestionaTeclaArbre). */
  const arbre = (
    <div className="sdp-workspace-groups" onKeyDown={onTeclaArbre}>
      {grupsVisibles.map(group => (
        <div
          key={group.id}
          className="sdp-workspace-group"
          data-group={group.id}
          data-obert={isGroupOpen(group.id) ? 'true' : 'false'}
        >
          {group.label && (
            <div className="sdp-workspace-group-heading">
              <button
                type="button"
                className="sdp-workspace-nav-item"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isGroupOpen(group.id)}
              >
                <span className="sdp-workspace-nav-item__label">{group.label}</span>
                <span className="sdp-workspace-group-chevron">
                  <ChevronDown size={18} aria-hidden="true" focusable="false" />
                </span>
              </button>
            </div>
          )}
          {isGroupOpen(group.id) && (
            <CategoryBranch
              nodes={group.tree.roots}
              group={group}
              activeId={state.activeCategoryId}
              expandedFolders={expandedFolders}
              toggleFolder={toggleFolder}
              chooseCategory={chooseCategory}
              chooseFolder={chooseFolder}
              label={group.label || labels.categories}
              textRecompte={labels.count}
              textDesplega={labels.expand}
              textPlega={labels.collapse}
              registraFila={registraFila}
            />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <aside ref={rootRef} className="sdp-workspace-column" aria-label={labels.categories}>
      {settingsDialog}
      <AppGridColumn
        esDark={true}
        titol={labels.categories}
        icona={icon}
        replegaCompacte={commutadorEstret}
        plegable={collapsibleNavigation && Boolean(headerGroup)}
        obert={headerGroup ? isGroupOpen(headerGroup.id) : true}
        onPlega={headerGroup ? () => toggleGroup(headerGroup.id) : null}
        collapseBtnRef={collapseBtnRef}
        /* Ordre d'usabilitat del Mestre (30-10-2026) · Ja no hi ha fila
           sencera que plegue (replegaTotaCapcalera d'AppGridColumn): plega la
           icona de l'esquerra, germana del [|<], i el títol és text fix.
           Corrector del Gauntlet (30-10-2026) · Tots dos botons declaren
           sempre la columna que pleguen (controls), a totes les pàgines, i no
           només amb replegaTotaCapcalera: a l'espai, eixa prop ja no canvia
           res. */
        controls="app-grid-sidebar"
        onReplega={() => {
          /* Barres (261004) · Fora d'«ample», la navegació desplegada és un
             panell: Replegar el tanca. Abans commutava el plegat d'«ample»:
             per davall del mínim d'ample no feia res visible i deixava
             l'estat latent. La guarda del focus de la closca porta el focus
             a l'obridor de la capçalera de la llista (data-obri-columna).
             Decisió 4 del Mestre (30-10-2026 ~15:00) · El rail fix de
             «mitja» on tornava, amb el focus a l'Expandir, s'ha retirat. */
          if (mida !== 'ample') {
            if (mida === 'estret' && duesColumnesEstret) {
              obriPanell('middle');
              return;
            }
            tancaPanells();
            return;
          }
          toggleColumn('left');
          focusAfterLayout(expandBtnRef);
        }}
      />
      {/* T7C · En mode compacte es tria una categoria: sense «Tot». */}
      <AppGridColumn
        esDark="intens"
        startActions={compacte ? CAP : [{
          id: 'all',
          etiqueta: labels.all,
          label: labels.all,
          icona: Inbox,
          variant: 'text',
          onAcciona: () => chooseCategory('__all__'),
          pressed: state.activeCategoryId === '__all__'
        }]}
        endActions={settingsActions}
      />
      {peuNavegacio ? (
        /* P1-71 · Gauntlet 2 261101 (G2-09) · Amb peu, la zona de desplaçament
           de la columna és este div: dins, el <nav> només porta l'arbre, i el
           peu de la secció (accions com Vincular o Desconnectar, amb el seu
           h2) va darrere, fora del landmark de navegació. Sense peu, el DOM
           de sempre: el <nav> és la zona de desplaçament. */
        <div className="sdp-workspace-column__body">
          <nav aria-label={labels.categories}>{arbre}</nav>
          <div className="sdp-workspace-column__peu">{peuNavegacio}</div>
        </div>
      ) : (
        <nav className="sdp-workspace-column__body" aria-label={labels.categories}>{arbre}</nav>
      )}
    </aside>
  );
}

/* Icona per defecte segons el tipus de grup; cada opció o grup pot dur la seua. */
const KIND_ICONS = Object.freeze({ categories: Bookmark, tags: Hash });

/* Glif declarat d'una categoria: el propi, el del grup o el del tipus de grup
   (emoji o component). Null si no en declara cap: l'arbre i el rail hi posen
   la carpeta per defecte; la fitxa d'un document, la seua inicial. */
function glifDeclarat(category, group) {
  const tipus = group?.id ?? category?.groupId;
  const glifDelTipus = Object.prototype.hasOwnProperty.call(KIND_ICONS, tipus) ? KIND_ICONS[tipus] : null;
  return primerGlif(category?.icon, group?.icon, glifDelTipus);
}

/* Rail de la columna de navegació plegada: un botó d'icona per cada carpeta o
   categoria de primer nivell, grup a grup, amb el mateix gestor de selecció
   que l'arbre. Una arrel que conté la selecció (una subcarpeta activa) es
   declara aria-current="true"; l'activa exacta, "page", com a l'arbre.
   El recompte (`count`) d'una arrel va al nom accessible i al title, com a
   l'arbre: el botó del rail només té lloc per al glif i cap peça de Pedra
   Seca no en pinta cap damunt. Sense recompte, el nom és el de sempre. */
function CategoryRail({ groups, activeId, onChoose, label, textRecompte, onKeyDown = null }) {
  const grups = groups.filter(group => group.tree.roots.length > 0);
  if (!grups.length) return null;
  return (
    <nav className="sdp-workspace-rail" aria-label={label} onKeyDown={onKeyDown ?? undefined}>
      {grups.map(group => {
        let arrelActiva = group.tree.nodes.get(activeId) || null;
        while (arrelActiva?.parentId != null) arrelActiva = group.tree.nodes.get(arrelActiva.parentId) || null;
        return (
          <ul key={group.id} className="sdp-workspace-rail__grup" aria-label={group.label || label}>
            {group.tree.roots.map(category => {
              const actual = activeId === category.id
                ? 'page'
                : arrelActiva?.id === category.id ? 'true' : undefined;
              const recompte = recompteDe(category);
              const nom = recompte ? `${nomDe(category)} ${textDelRecompte(textRecompte, recompte)}` : category.label;
              return (
                <li key={category.id}>
                  <button
                    type="button"
                    className="sdp-workspace-rail__boto"
                    aria-label={nom}
                    title={nom}
                    aria-current={actual}
                    onClick={() => onChoose(group, category)}
                  >
                    <NavGlyph glyph={glifDeclarat(category, group)} size={20} />
                  </button>
                </li>
              );
            })}
          </ul>
        );
      })}
    </nav>
  );
}

/* L'arbre de la navegació. Amb recompte (`count` > 0), el nom de la fila
   porta al final la Insignia neutra de Pedra Seca: la xifra es veu i el
   lector de pantalla la sent sencera amb el seu text («Tecnologia 6 sense
   llegir»). L'espai del davant separa el nom del text quan es compon el
   nom accessible; entre els fills d'un flex (el botó ho és) un text només
   d'espais no es pinta. Sense recompte, cap node de més. */
function CategoryBranch({
  nodes, group, activeId, expandedFolders, toggleFolder, chooseCategory, chooseFolder, label, textRecompte,
  textDesplega = DEFAULT_LABELS.expand, textPlega = DEFAULT_LABELS.collapse, registraFila = null
}) {
  return (
    <ul className="sdp-workspace-categories" aria-label={label}>
      {nodes.map(category => {
        const key = JSON.stringify([group.id, category.id]);
        const expanded = expandedFolders.has(key);
        const hasChildren = category.children.length > 0;
        const recompte = recompteDe(category);
        return (
          <li key={category.id}>
            <div className="sdp-workspace-folder-row">
              {/* Amb fills, el nom també desplega: declara l'expansió igual que el chevron.
                  IDEA-58 · El ref registra la clau que despleguen i pleguen
                  les fletxes → i ← (gestionaTeclaArbre), sense cap atribut. */}
              <button
                ref={hasChildren && registraFila ? (node) => registraFila(node, key) : undefined}
                type="button"
                aria-current={activeId === category.id ? 'page' : undefined}
                aria-expanded={hasChildren ? expanded : undefined}
                className="sdp-workspace-nav-item"
                onClick={() => (hasChildren ? chooseFolder(category.id, key, category) : chooseCategory(category.id))}
              >
                {/* Emoji o component: el resol NavGlyph (un emoji en text ja no peta). */}
                <span className="sdp-workspace-nav-item__icon" aria-hidden="true">
                  <NavGlyph glyph={glifDeclarat(category, group)} size={18} />
                </span>
                <span className="sdp-workspace-nav-item__label">{category.label}</span>
                {recompte ? (
                  <>
                    {' '}
                    <span className="sdp-sr-only">{textDelRecompte(textRecompte, recompte)}</span>
                  </>
                ) : null}
              </button>
              {hasChildren ? (
                <button
                  type="button"
                  className="sdp-workspace-nav-item sdp-workspace-folder-toggle"
                  aria-label={omple(String((expanded ? textPlega : textDesplega) ?? ''), { nom: category.label })}
                  title={omple(String((expanded ? textPlega : textDesplega) ?? ''), { nom: category.label })}
                  aria-expanded={expanded}
                  onClick={() => toggleFolder(key)}
                >
                  <ChevronDown size={18} aria-hidden="true" focusable="false" />
                </button>
              ) : null}
              {recompte ? (
                <span
                  className="sdp-workspace-folder-count"
                  aria-hidden="true"
                  onClick={() => (hasChildren ? chooseFolder(category.id, key, category) : chooseCategory(category.id))}
                >
                  <Insignia>{xifraDelRecompte(recompte)}</Insignia>
                </span>
              ) : null}
            </div>
            {expanded && hasChildren && (
              <CategoryBranch
                nodes={category.children} group={group} activeId={activeId}
                expandedFolders={expandedFolders} toggleFolder={toggleFolder}
                chooseCategory={chooseCategory} chooseFolder={chooseFolder} label={category.label}
                textRecompte={textRecompte} textDesplega={textDesplega} textPlega={textPlega}
                registraFila={registraFila}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ── Columna central: cerca, filtres i llistat ── */

function ItemListColumn({
  mestreDetall = false, tornaDeLaLlista = null, rootRef, detailFocusRef, onCreate, onCreateError, renderItem, labels, icon, categoryIcon,
  tagFilter, sortable, canCreate, onRetry, listClassName, collapseBtnRef, expandBtnRef, focusAfterLayout,
  accionsLlista = CAP, accionsSubcapcalera = CAP, avisLlista = null, navegacioRef = null, expandirNavegacioRef = null, onTriaExplicita = null
}) {
  const {
    items, categories, navigationGroups, state, status, filteredItems, selectItem, requestItem,
    toggleColumn, setQuery, clearFilters, openSearch, closeSearch, toggleTag, setSort
  } = useWorkspace();
  const { mida, panellObert, setPanellObert, tancaPanells, obriPanell, llistaPlegable, duesColumnesEstret, nodeRail } = useAppGrid();
  /* MD · En estret, amb el mestre-detall, l'obridor de la navegació l'obri
     al primer toc (toggleColumn commuta el rail d'«ample» i només obria en
     un toc de cada dos), du el focus a la carpeta activa i es declara obridor
     de la closca (data-obri-columna i aria-controls) per a la guarda del
     focus. Sense icona de la secció, la carpeta. En mitja i en ample, el
     d'abans. */
  const obridorEstret = mestreDetall && mida === 'estret' && (Boolean(categoryIcon) || categories.length > 0);
  /* MD (revisió) · Sense navegació, la llista és la primera vista en estret:
     si qui munta l'espai té on tornar (el Tauler d'Admin), la capçalera porta
     la fletxa ←. En mitja i en ample, res. */
  const tornadaEstret = mestreDetall && mida === 'estret' && !obridorEstret && typeof tornaDeLaLlista === 'function';
  /* P6 (ordre del Mestre, 261003) · Amb el desplegador de la llista
     (llistaPlegable de la closca, ara només en «estret»), l'obridor de la
     navegació obri al primer toc (abans commutava el rail d'«ample» i obria
     un toc de cada dos), sense tocar eixe rail, i es declara obridor de la
     closca. El rail de la llista plegada en porta un d'igual: la primera
     columna estreta dona el menú sense desplegar la llista. */
  /* Barres (261004) · En «estret» amb el rail i sense el mestre-detall (el
     mode compacte), la capçalera de la llista oberta porta el mateix
     obridor: abans era el toggleColumn d'«ample», que obria un toc de cada
     dos.
     Correcció dels verificadors (261004) · També en «mitja» sense el
     desplegador de la llista (el mode compacte, el Snippet en «mitja»):
     era l'única porta a la navegació i obria un toc de cada dos. Fora
     d'«ample», l'obridor de la capçalera és sempre este: el mateix botó i
     la mateixa icona, i ara obri al primer toc, tanca al segon i es declara
     obridor de la closca. El toggleColumn que hi havia ha quedat sense cap
     cas i s'ha retirat. */
  const obridorDelRail = llistaPlegable && (Boolean(categoryIcon) || categories.length > 0);
  /* Decisió 4 del Mestre (30-10-2026 ~15:00) · obridorALaLlista={false} (el
     Bloc de Notes, pla 261026_1615 §6) llevava esta carpeta només en «mitja»,
     on el rail fix de la navegació (railEsquerra) era una altra porta. Eixe
     rail s'ha retirat i el Workspace ja no passa per «mitja»: en «estret» la
     carpeta sempre es quedava (la llista oberta tapa el rail i n'és l'única
     porta), i en «ample» no n'hi ha cap. */
  const vistaDuesColumnes = duesColumnesEstret && mida === 'estret' && panellObert === 'left';
  const obridorNavegacio = !vistaDuesColumnes && (obridorEstret || (mida !== 'ample' && Boolean(categoryIcon)));
  /* P6 (revisió) · L'obridor declara aria-expanded: amb el panell obert, el
     torna a tancar. En «mitja» el panell de la navegació no tapa la llista i
     l'obridor continua a l'abast del teclat; abans no feia res i el panell
     només es tancava triant una carpeta. En estret, amb el panell obert,
     l'obridor és inert: res no canvia. */
  const commutaNavegacio = () => (panellObert === 'left'
    ? (mida === 'estret' && duesColumnesEstret ? setPanellObert('middle') : tancaPanells())
    : obriPanell('left'));
  /* P6 (revisió) · La lupa del rail d'estret porta el focus al camp de cerca.
     autoFocus només actua quan el camp naix: amb la cerca ja oberta (el camp
     continua muntat dins de la llista tancada), el focus es quedava a la
     lupa del rail que es tapa i la guarda de la closca l'alliberava a
     <body>. Efecte de layout: el del fill corre abans que la guarda de la
     closca, en el mateix commit. */
  const campCercaRef = useRef(null);
  const [cercaDemanada, setCercaDemanada] = useState(0);
  useLayoutEffect(() => {
    if (cercaDemanada) campCercaRef.current?.focus({ preventScroll: true });
  }, [cercaDemanada]);
  const [creating, setCreating] = useState(false);
  const [sortBy, setSortBy] = useState(ORDENACIONS[0]);
  const [sortOpen, setSortOpen] = useState(false);
  /* P1-73 (T3, prompt 261102_1532) · L'ordre de la llista puja al context
     (sort/set): la tria automàtica (primerElementTriable) seguix el mateix
     sortBy que la llista entre els fixats de «Tot». El selector no canvia. */
  useEffect(() => {
    setSort({ sortBy, sortable });
  }, [setSort, sortBy, sortable]);
  /* D-4 (pla 261101_1246) · A «Tot», els elements amb `fixatATot: true` (la
     Card «Bloc de notes») van davant, en l'ordre de l'ordenació; la resta,
     darrere i en el seu. P1-73 · El comparador i els fixats viuen a
     ordenaElements (workspaceState), un sol criteri per a la llista i la tria. */
  const sortedItems = useMemo(
    () => ordenaElements(filteredItems, { sortable, sortBy, categoryId: state.activeCategoryId }),
    [filteredItems, sortable, sortBy, state.activeCategoryId]
  );
  /* P6 · En estret la columna continua sent el panell del mestre-detall i el
     rail viu a part (#app-grid-rail, railAPart). En «ample», el plegat de
     sempre. Decisió 4 del Mestre (30-10-2026 ~15:00) · La columna de la
     llista pintada en rail en «mitja» (railMitja) s'ha retirat. */
  const collapsed = state.collapsed.middle && mida === 'ample';

  // Glif de categoria de cada document (per a la fitxa sense imatge i el rail):
  // primer el de la categoria activa, si el document hi pertany; després, el
  // de la primera categoria seua que en declare un.
  const categoryById = useMemo(() => new Map(categories.map(category => [category.id, category])), [categories]);
  const groupById = useMemo(() => new Map((navigationGroups || CAP).map(group => [group.id, group])), [navigationGroups]);
  const glifDeCategoria = useCallback((item) => {
    const ids = item?.categoryIds || CAP;
    const ordre = ids.includes(state.activeCategoryId) ? [state.activeCategoryId, ...ids] : ids;
    for (const id of ordre) {
      const category = categoryById.get(String(id));
      const glif = category ? glifDeclarat(category, groupById.get(category.groupId)) : null;
      if (glif) return glif;
    }
    return null;
  }, [categoryById, groupById, state.activeCategoryId]);

  const availableTags = useMemo(
    () => (tagFilter ? [...new Set(items.flatMap((item) => item.tags || []))].sort() : CAP),
    [items, tagFilter]
  );
  const hasFilters = teFiltres(state);

  const createGenerationRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    createGenerationRef.current += 1;
  }, [state.activeCategoryId, state.activeItemId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  /* IDEA-58 · Les fletxes de la llista (gestionaTeclaLlista): ↑ ↓ Inici Fi
     trien l'element com el clic en «ample» (selectItem, amb la raó del
     recorregut, davall) i el focus va a la fitxa nova. Sense tancar cap
     panell ni dur el focus al detall en «mitja» o «estret»: la persona
     continua baixant (el clic i l'Enter fan el chooseItem de sempre). Una
     secció pot pintar la fitxa activa amb un altre element (la TargetaViva
     del Bloc i del Perfil): si el pintat de la tria se l'endú, el focus
     torna a la fitxa principal de la fila nova abans que es pinte. */
  const llistaRef = useRef(null);
  const focusPendent = useRef(null);
  useLayoutEffect(() => {
    const id = focusPendent.current;
    if (id == null) return;
    focusPendent.current = null;
    const index = sortedItems.findIndex((item) => String(item.id) === id);
    const fila = index < 0 ? null : llistaRef.current?.children[index];
    const fitxa = fila ? fitxaPrincipal(fila) : null;
    if (!fitxa) return;
    const actiu = fitxa.getRootNode().activeElement;
    if (!actiu || actiu === fitxa.ownerDocument.body || !actiu.isConnected) enfoca(fitxa);
  });

  /* Gauntlet 261030 (cicle 2) · Un recorregut de fletxes és una sola
     entrada de l'historial, com al Finder: la primera fletxa tria amb la raó
     del clic ('user': les seccions fan push) i les següents amb 'teclat'
     (replace), mentre la tria activa siga la de l'última fletxa. Qualsevol
     altra tria (un clic, l'Enter, una carpeta, l'Arrere o l'Avant del
     navegador) tanca el recorregut, i la fletxa següent n'obri un altre:
     l'Arrere torna on era la persona abans de recórrer la llista. Si eixa
     tria de fora arriba amb el focus en la fitxa d'una altra fila, el focus
     va a la fitxa activa: la fletxa següent continua des de la tria. */
  const triaDeTeclat = useRef(null);
  const triaDeClic = useRef(null);
  const ultimaTriaVisible = useRef(null);
  const recorregutObert = useRef(false);
  const triaVista = useRef(null);
  useLayoutEffect(() => {
    const clau = `${state.activeCategoryId}\u0000${state.activeItemId}`;
    if (triaVista.current === clau) return;
    const primera = triaVista.current === null;
    triaVista.current = clau;
    const deTeclat = triaDeTeclat.current !== null && triaDeTeclat.current === state.activeItemId;
    triaDeTeclat.current = null;
    recorregutObert.current = deTeclat;
    if (primera || deTeclat || state.activeItemId == null) return;
    const llista = llistaRef.current;
    const actiu = llista?.getRootNode().activeElement;
    if (!actiu || !llista.contains(actiu)) return;
    const files = [...llista.children];
    const ambFocus = files.findIndex((fila) => fila.contains(actiu));
    if (ambFocus < 0 || fitxaPrincipal(files[ambFocus]) !== actiu) return;
    const index = sortedItems.findIndex((item) => String(item.id) === state.activeItemId);
    const fitxa = index < 0 || index === ambFocus ? null : fitxaPrincipal(files[index] ?? null);
    if (fitxa) enfoca(fitxa);
  });

  /* Onada R21.10 (T1 · P0-WORKSPACE-SUBCARPETA-I-CARD-ACTIVA) · Quan la selecció
     arriba en fred per URL o per navegació externa (mai quan la persona acaba de
     punxar una fitxa que ja té davant dels ulls), desplacem la Columna 2 amb
     scrollIntoView({ block: 'nearest' }) NOMÉS si la fila activa cau fora de la
     caixa visible del cos amb scroll (.sdp-workspace-column__body). */
  useEffect(() => {
    if (status === 'loading' || state.activeItemId == null || !sortedItems.length) return;
    const clau = `${state.activeCategoryId}\u0000${state.activeItemId}`;
    if (ultimaTriaVisible.current === clau) return;
    ultimaTriaVisible.current = clau;
    if (triaDeClic.current === state.activeItemId) {
      triaDeClic.current = null;
      return;
    }
    triaDeClic.current = null;
    const llista = llistaRef.current;
    if (!llista) return;
    const index = sortedItems.findIndex((item) => String(item.id) === state.activeItemId);
    if (index < 0) return;
    const fila = llista.children?.[index] ?? null;
    if (!fila || typeof fila.scrollIntoView !== 'function') return;
    const contenidor = llista.closest('.sdp-workspace-column__body');
    const rectCont = contenidor?.getBoundingClientRect?.();
    const rectFila = fila.getBoundingClientRect?.();
    const teCaixa = Boolean(rectCont && rectFila && rectCont.height > 0 && rectFila.height > 0);
    const foraDeVista = teCaixa
      ? (rectFila.top < rectCont.top || rectFila.bottom > rectCont.bottom)
      : Boolean(contenidor && contenidor.clientHeight > 0
        && (fila.offsetTop < contenidor.scrollTop
          || (fila.offsetTop + fila.offsetHeight) > (contenidor.scrollTop + contenidor.clientHeight)));
    if (!foraDeVista) return;
    /* Sense behavior: mana el scroll-behavior del CSS, que ja respecta prefers-reduced-motion (una sola
       font de mides i preferències: cap consulta de mitjans al JavaScript; notes/qualitat.test.js). */
    fila.scrollIntoView({ block: 'nearest' });
  }, [state.activeCategoryId, state.activeItemId, status, sortedItems]);

  const createAndSelect = async () => {
    if (!onCreate || creating) return;
    setCreating(true);

    createGenerationRef.current += 1;
    const currentGen = createGenerationRef.current;
    const catId = state.activeCategoryId;
    const category = categories.find(c => c.id === catId);

    try {
      const created = await onCreate({ activeCategoryId: catId, category });
      if (!mountedRef.current || createGenerationRef.current !== currentGen) return;
      if (created?.id != null) {
        requestItem(created.id);
        tancaPanells();
        if (mida === 'estret') focusAfterLayout(detailFocusRef);
      }
    } catch (error) {
      if (!mountedRef.current || createGenerationRef.current !== currentGen) return;
      if (onCreateError) onCreateError(error);
      else console.error('[UniversalWorkspace] Error creant element:', error);
    } finally {
      if (mountedRef.current) setCreating(false);
    }
  };

  const chooseItem = (itemId) => {
    /* El clic i l'Enter tanquen el recorregut de fletxes, també sobre la fitxa que ja és activa,
       i el panell d'ajustos de la columna 3 (onTriaExplicita, de WorkspaceFrame). */
    triaDeClic.current = itemId != null ? String(itemId) : null;
    recorregutObert.current = false;
    onTriaExplicita?.();
    selectItem(itemId);
    tancaPanells();
    if (mida === 'estret') focusAfterLayout(detailFocusRef);
  };

  const onTeclaLlista = (event) => gestionaTeclaLlista(event, {
    navegacio: navegacioRef?.current ?? null,
    expandir: expandirNavegacioRef?.current ?? null,
    detall: detailFocusRef?.current ?? null,
    onTria: (index) => {
      const item = sortedItems[index];
      if (!item) return;
      const id = String(item.id);
      if (status === 'ready') {
        focusPendent.current = id;
        if (id !== state.activeItemId) triaDeTeclat.current = id;
      }
      selectItem(item.id, recorregutObert.current ? { reason: 'teclat' } : undefined);
    }
  });
  /* Corrector del Gauntlet f4 (30-10-2026) · Les fletxes del rail de
     documents de la llista plegada (gestionaTeclaRail): ↑ ↓ Inici Fi entre
     els seus botons sense triar res, ← a l'opció activa de la navegació i →
     a l'entrada del detall, com des de la fitxa. */
  const onTeclaRail = (event) => gestionaTeclaRail(event, {
    navegacio: navegacioRef?.current ?? null,
    expandir: expandirNavegacioRef?.current ?? null,
    detall: detailFocusRef?.current ?? null
  });

  /* P6 · En estret, el rail és a part i desplegar-lo és obrir el panell de
     la llista (el de la fletxa ←), no el rail d'«ample». En mitja i en
     ample, el plegat de sempre. */
  const enEstret = mida === 'estret' && llistaPlegable;
  const railDuesColumnes = enEstret && duesColumnesEstret;
  const accionsDeCerca = (desDelRail) => [{
    id: 'search',
    etiqueta: labels.search,
    icona: Search,
    onAcciona: () => {
      /* El camp de cerca porta autoFocus: en estret el panell s'obri sense
         moure el focus (setPanellObert, no obriPanell) i el camp el rep
         també si ja era obert (cercaDemanada). En duesColumnesEstret obri el
         tauler aparellat ('left') perquè les dues columnes seguisquen visibles. */
      if (desDelRail && enEstret) {
        setPanellObert(duesColumnesEstret ? 'left' : 'middle');
        setCercaDemanada((n) => n + 1);
      } else if (desDelRail) toggleColumn('middle');
      openSearch();
    }
  }];

  /* La llista plegada: el desplegador (Expandir) dalt de tot i, davall, les
     accions i els glifs dels documents. P6 · Fora d'«ample», el rail és la
     primera columna estreta: porta també l'obridor de la navegació, i en
     estret l'Expandir es declara obridor de la llista (la guarda del focus
     hi torna quan el panell es tanca).
     Ordre del Mestre (30-10-2026) · L'Expandir porta la icona de la llista
     (la de la secció; al Bloc, NotebookPen), no la [|<] de PanelLeftOpen.
     I la carpeta de davall (obridorDelRail) només hi és on la navegació no
     és visible al costat: amb les columnes fixes (columnesFixes), fora
     d'«estret» la navegació és a la graella, desplegada o en el seu rail, i
     llistaPlegable és false; en «estret» la navegació és un panell tancat i
     esta carpeta n'és la porta.
     R32.3 · En duesColumnesEstret, obrir des del rail torna directament a la
     vista aparellada de dues columnes (PERFIL + APARTATS) amb PanelLeftOpen
     ([>|], parella simètrica del [|<] que les plega) i sense apilar un segon
     botó d'identitat que es confonia amb el glif de «La fitxa». */
  const pintaRail = () => (
    <AppGridColumn
      variant="collapsed"
      esDark="intens"
      titol={railDuesColumnes ? labels.categories : labels.items}
      icona={railDuesColumnes ? PanelLeftOpen : (icon || FileText)}
      startActions={obridorDelRail && !railDuesColumnes ? [{
        id: 'obri-navegacio',
        etiqueta: labels.categories,
        icona: categoryIcon || Folder,
        onAcciona: commutaNavegacio,
        controls: 'app-grid-sidebar',
        expanded: panellObert === 'left',
        obridor: true
      }] : CAP}
      endActions={accionsDeCerca(true)}
      expandBtnRef={expandBtnRef}
      expandObridor={enEstret}
      /* Corrector del Gauntlet (30-10-2026) · Sempre: com a la navegació. */
      controls={railDuesColumnes ? 'app-grid-sidebar app-grid-list' : 'app-grid-list'}
      onReplega={() => {
        if (enEstret) {
          obriPanell(duesColumnesEstret ? 'left' : 'middle');
          return;
        }
        toggleColumn('middle');
        focusAfterLayout(collapseBtnRef);
      }}
    >
      {status !== 'loading' && status !== 'error' ? (
        <DocumentRail
          items={sortedItems}
          activeItemId={state.activeItemId}
          glifDeCategoria={glifDeCategoria}
          onChoose={chooseItem}
          label={labels.items}
          untitled={labels.untitled}
          onKeyDown={onTeclaRail}
        />
      ) : null}
    </AppGridColumn>
  );

  if (collapsed) {
    return (
      <aside ref={rootRef} tabIndex={-1} className="sdp-workspace-column" aria-label={labels.items}>
        {pintaRail()}
      </aside>
    );
  }

  /* P6 · En estret, el rail es pinta al seu lloc de la closca (nodeRail)
     amb un portal: el mateix component, el mateix estat (ordre, cerca) i els
     mateixos refs que la llista. */
  const railAPart = enEstret && nodeRail ? createPortal(
    <aside className="sdp-workspace-column" aria-label={labels.items}>
      {pintaRail()}
    </aside>,
    nodeRail
  ) : null;

  return (
    <>
    {railAPart}
    <aside ref={rootRef} tabIndex={-1} className="sdp-workspace-column" aria-label={labels.items}>
      <AppGridColumn
        esDark={true}
        titol={labels.items}
        icona={icon}
        esquerra={
          obridorNavegacio ? (
            <button
              type="button"
              className="app-grid-col-header__accio-icon"
              onClick={commutaNavegacio}
              aria-label={labels.categories}
              title={labels.categories}
              aria-controls="app-grid-sidebar"
              aria-expanded={panellObert === 'left'}
              data-obri-columna=""
              data-commutador-columna=""
            >
              {React.createElement(categoryIcon || Folder, { size: 24, "aria-hidden": true, focusable: "false" })}
            </button>
          ) : tornadaEstret ? (
            <button
              type="button"
              className="app-grid-col-header__accio-icon"
              onClick={() => tornaDeLaLlista()}
              aria-label={labels.back}
              title={labels.back}
            >
              <ArrowLeft size={24} aria-hidden="true" focusable="false" />
            </button>
          ) : null
        }
        /* Bloc 3.8 (261016) · Les accions de la secció, entre el títol i el
           [|<] (AppGridColumn les pinta a .app-grid-col-header__accions,
           davant del Replegar). Sense, la llista buida de sempre. */
        endActions={Array.isArray(accionsLlista) ? accionsLlista : CAP}
        collapseBtnRef={collapseBtnRef}
        /* Ordre d'usabilitat del Mestre (30-10-2026) · Com a la navegació:
           plega la icona de l'esquerra (germana del [|<]) i el títol és fix;
           replegaTotaCapcalera ja no fa de tota la fila un botó. */
        replegaCompacte={llistaPlegable || Boolean(obridorNavegacio)}
        /* Corrector del Gauntlet (30-10-2026) · Sempre: com a la navegació. */
        controls="app-grid-list"
        onReplega={() => {
          /* P6 · En estret, plegar és tancar el panell: el detall torna amb
             el rail, i el focus, a l'Expandir del rail. */
          if (mida !== 'ample') {
            tancaPanells();
            if (enEstret) focusAfterLayout(expandBtnRef);
            return;
          }
          toggleColumn('middle');
          focusAfterLayout(expandBtnRef);
        }}
      />
      <AppGridColumn
        esDark="intens"
        startActions={accionsDeCerca(false)}
        endActions={[
          ...(Array.isArray(accionsSubcapcalera) ? accionsSubcapcalera : CAP),
          /* Ordre del Mestre (261026_2126, pla 261026_1615 §6) · El glif
             d'ordenar ja no va forçat a 20px: els 24px de totes les icones de
             les dues files (el valor per defecte d'AppGridColumn). */
          ...(sortable ? [{
            id: 'sort',
            etiqueta: labels.sort,
            icona: ArrowDownAZ,
            pressed: sortOpen,
            className: 'sdp-workspace-sort-action',
            onAcciona: () => setSortOpen(value => !value) 
          }] : []),
          /* Sense `onCreate` no hi ha res a crear: un botó mut és un fantasma
             (Disseny i Wiki en pintaven un de desactivat). */
          ...(canCreate && onCreate ? [{
            id: 'create',
            etiqueta: labels.create,
            label: creating ? labels.creating : labels.create,
            variant: 'primary',
            desactivat: status !== 'ready' || creating,
            onAcciona: createAndSelect
          }] : [])
        ]}
      />

      {/* Corrector del Gauntlet f4 (30-10-2026) · L'opció triada també la
          diu aria-pressed, no només la classe .active: el lector de pantalla
          sap quina ordenació hi ha (WCAG 4.1.2). Cap regla CSS en penja. */}
      {sortable && sortOpen && (
        <div className="sdp-workspace-sort-menu">
          <div className="sdp-workspace-sort-menu__title">{labels.sortTitle}</div>
          <button type="button" className={`sdp-workspace-sort-menu__option ${sortBy === 'date' ? 'active' : ''}`} aria-pressed={sortBy === 'date'} onClick={() => { setSortBy('date'); setSortOpen(false); }}>
            {labels.sortDate}
          </button>
          <button type="button" className={`sdp-workspace-sort-menu__option ${sortBy === 'name' ? 'active' : ''}`} aria-pressed={sortBy === 'name'} onClick={() => { setSortBy('name'); setSortOpen(false); }}>
            {labels.sortName}
          </button>
        </div>
      )}
      {state.searchOpen ? (
        <div className="sdp-workspace-search-row">
          <label className="sdp-workspace-search">
            <span className="sr-only">{labels.search}</span>
            <Search size={18} aria-hidden="true" />
            <input
              ref={campCercaRef}
              autoFocus
              type="search"
              value={state.query}
              placeholder={labels.search}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button type="button" className="sdp-workspace-clear" onClick={closeSearch}>
            {labels.close}
          </button>
        </div>
      ) : null}

      {/* Les píndoles d'etiquetes només acompanyen la cerca: tancada, no ocupen espai. */}
      {state.searchOpen && availableTags.length ? (
        <div className="sdp-workspace-tags" aria-label={labels.tags}>
          {availableTags.map((tag) => {
            const active = state.activeTagIds.includes(String(tag));
            return (
              <button
                key={tag}
                type="button"
                className="sdp-workspace-tag"
                aria-pressed={active}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            );
          })}
          {hasFilters ? (
            <button type="button" className="sdp-workspace-clear" onClick={clearFilters}>
              {labels.clear}
            </button>
          ) : null}
        </div>
      ) : null}

      {vistaDuesColumnes && state.activeCategoryId !== ALL_CATEGORY_ID && categoryById.has(String(state.activeCategoryId)) ? (() => {
        const activa = categoryById.get(String(state.activeCategoryId));
        return (
          <div className="sdp-workspace-context-actiu" data-testid="workspace-active-context">
            <span className="sdp-workspace-context-actiu__icona" aria-hidden="true">
              <NavGlyph glyph={glifDeclarat(activa, groupById.get(activa.groupId))} size={18} />
            </span>
            <span className="sdp-workspace-context-actiu__nom">{nomDe(activa)}</span>
          </div>
        );
      })() : null}

      {/* Gauntlet R22 (ronda 4) · El modificador --llista dona el scroll suau només a la Columna 2 (modules.css). */}
      <div className="sdp-workspace-column__body sdp-workspace-column__body--llista">
        {avisLlista}
        {status === 'loading' || (status === 'revalidating' && !filteredItems.length) ? (
          <p className="sdp-workspace-state" role="status" aria-live="polite">{labels.loading}</p>
        ) : status === 'error' ? (
          <div className="sdp-workspace-state" role="alert">{labels.error}{onRetry && <button type="button" onClick={onRetry}>{labels.retry}</button>}</div>
        ) : filteredItems.length ? (
          // Les fitxes sense imatge (també les injectades amb renderItem) hi
          // troben el glif de la seua categoria via ItemMedia.
          <GlifCategoriaContext.Provider value={glifDeCategoria}>
            <ul ref={llistaRef} className={`sdp-gestor-llista ${listClassName}`.trim()} onKeyDown={onTeclaLlista}>
              {sortedItems.map((item) => {
                const active = state.activeItemId === String(item.id);
                const onSelect = () => chooseItem(item.id);
                return (
                  <li key={item.id}>
                    {renderItem
                      ? renderItem({ item, active, onSelect })
                      : <DefaultItemCard item={item} active={active} onSelect={onSelect} untitled={labels.untitled} />}
                  </li>
                );
              })}
            </ul>
          </GlifCategoriaContext.Provider>
        ) : (
          /* Gauntlet 261029 (cicle 1) · `labels.noResults` (opcional): la llista
             buida per culpa de la cerca o de les etiquetes no és una carpeta
             buida. Sense l'etiqueta (Disseny, la Wiki…), `empty` com sempre. */
          <p className="sdp-workspace-state">{hasFilters && labels.noResults ? labels.noResults : labels.empty}</p>
        )}
      </div>
    </aside>
    </>
  );
}

/* Targeta per defecte: mitjà (imatge · icona · inicial) + títol + subtítol.
   S'exporta (correcció D4 de la revisió de T50): un `renderItem` que només
   canvia algunes fitxes (el Perfil, amb la targeta viva) hi cau per a la
   resta, sense copiar-ne el DOM.
   P0-115 (R18) · `idElement` (opcional) posa `data-element` al botó, com la
   UniversalCard: CatalegWorkspace hi torna el focus en tancar una fitxa. Sense
   eixa prop (Disseny, la Wiki, el Perfil) el DOM és el de sempre.
   P0-115 (correcció WCAG 3.1.2) · `llenguaContingut` (opcional) posa `lang`
   al text de la fila (títol i subtítol) quan el contingut és en una llengua
   diferent de la interfície; qui crida ja decidix si cal (com langSiDiferent
   de PageFrame). Sense eixa prop el DOM tampoc no canvia. */
export function DefaultItemCard({ item, active, onSelect, untitled = DEFAULT_LABELS.untitled, idElement = null, llenguaContingut = null, nomAccessible, imageAlt }) {
  return (
    <button
      type="button"
      className="sdp-gestor-fitxa"
      aria-label={nomAccessible}
      aria-current={active ? 'true' : undefined}
      data-element={idElement != null ? String(idElement) : undefined}
      onClick={onSelect}
    >
      <ItemMedia item={item} titleFallback={untitled} imageAlt={imageAlt} />
      <span className="sdp-gestor-fitxa__text" lang={llenguaContingut || undefined}>
        <span className="sdp-gestor-fitxa__titol">{item.title || untitled}</span>
        {item.subtitle ? (
          <span className="sdp-gestor-fitxa__subtitol">{item.subtitle}</span>
        ) : null}
      </span>
    </button>
  );
}

/* Rail de la columna de documents plegada: el glif de cada document visible
   (el propi, l'emoji del títol, el de la categoria o el document per defecte;
   mai una lletra). Clicar-lo obri el document, com la fitxa. */
function DocumentRail({ items, activeItemId, glifDeCategoria, onChoose, label, untitled, onKeyDown = null }) {
  if (!items.length) return null;
  return (
    <nav className="sdp-workspace-rail sdp-workspace-rail--documents" aria-label={label} onKeyDown={onKeyDown ?? undefined}>
      <ul className="sdp-workspace-rail__grup">
        {items.map((item) => {
          const titol = item.title || untitled;
          return (
            <li key={item.id}>
              <button
                type="button"
                className="sdp-workspace-rail__boto"
                aria-label={titol}
                title={titol}
                aria-current={activeItemId === String(item.id) ? 'true' : undefined}
                onClick={() => onChoose(item.id)}
              >
                <NavGlyph
                  glyph={primerGlif(item.icon, emojiInicial(item.title), glifDeCategoria(item))}
                  fallback={GLIF_DOCUMENT}
                  size={20}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ── Columna dreta: detall injectat ── */

/* MD (revisió) · Els estats propis del detall (càrrega, error, element no
   accessible, cap element) no són cap Pàgina Universal i no porten cap
   fletxa: en estret, amb un enllaç profund i les dades en error, la persona
   quedava al detall sense camí cap a la llista, on hi ha «Reintentar». Quan
   la closca oferix la tornada (estret, mestre-detall, detall a la vista), una
   capçalera de columna porta la fletxa ←, la mateixa peça que el detall
   d'Admin. Fora d'això, res: ni en mitja ni en ample canvia cap píxel. */
/* B3 · P1-22 · El nom de la fletxa és `labels.backToList` (DetailColumn el
   passa): traduït, o el que done la secció. */
function TornadaDelDetall({ etiqueta }) {
  const { tornaDelDetall } = useAppGrid();
  if (!tornaDelDetall) return null;
  return (
    <AppGridColumn
      esquerra={(
        <button
          type="button"
          className="app-grid-col-header__accio-icon"
          onClick={() => tornaDelDetall()}
          aria-label={etiqueta}
          title={etiqueta}
        >
          <ArrowLeft size={24} aria-hidden="true" focusable="false" />
        </button>
      )}
    />
  );
}

const DetailColumn = memo(function DetailColumn({
  rootRef, error, renderDetail, labels, className, activeItem, status, activeCategoryId, activeItemId, resolution, onRetry,
  onRetryLoad = null, visibleItemIds = CAP, filtered = false, llistaRef = null, settingsInlinePanel = null
}) {
  let content;
  /* Si el contingut és un estat propi (sense la fletxa d'una Pàgina Universal). */
  let estatPropi = true;
  if (settingsInlinePanel) {
    estatPropi = false;
    content = settingsInlinePanel;
  } else if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>;
  } else if (status === 'error') {
    /* T7C · En mode compacte la llista (que porta «Reintentar») és plegada:
       el detall el porta. Sense, el de sempre. */
    content = onRetryLoad
      ? <div role="alert">{labels.error} <Boto varietat="secundari" onClick={onRetryLoad}>{labels.retry}</Boto></div>
      : <p role="alert">{labels.error}</p>;
  } else if (resolution?.status === 'loading') {
    content = <p role="status">{labels.loading}</p>;
  } else if (resolution?.status === 'error') {
    content = <div role="alert">{labels.openError} <button type="button" onClick={onRetry}>{labels.retry}</button></div>;
  } else if (resolution?.status === 'not-found') {
    content = <p role="status">{labels.notFound}</p>;
  } else {
    const injectat = renderDetail?.({
      item: activeItem || null,
      selection: {
        categoryId: activeCategoryId,
        itemId: activeItemId
      },
      /* F2 (261016) · Opcionals: el que es veu a la llista i si la persona
         la filtra (WorkspaceFrame). Cap canvi de DOM. */
      visibleItemIds,
      filtered
    });
    estatPropi = injectat == null && !activeItem;
    content = injectat ?? (activeItem ? null : <p>{labels.select}</p>);
  }

  /* IDEA-58 · Escape dins del detall torna el focus a la fitxa activa de la
     llista (gestionaEscapeDelDetall): no des d'un camp ni des d'un diàleg o
     un menú, que tenen el seu propi Escape. */
  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className={`sdp-workspace-detail ${className}`.trim()}
      data-error={error ? 'true' : 'false'}
      onKeyDown={(event) => gestionaEscapeDelDetall(event, llistaRef?.current ?? null)}
    >
      {estatPropi ? <TornadaDelDetall etiqueta={labels.backToList} /> : null}
      {content}
    </div>
  );
});
