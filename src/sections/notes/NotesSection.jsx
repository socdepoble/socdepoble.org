import { Suspense, useMemo, useCallback, useEffect, useRef, useState } from 'react';
import { NotebookPen, Folder, SmilePlus } from 'lucide-react';
import { useNavigate, useSearchParams } from '../../app/contexts/RouterContext';
import { useUIStateOpcional } from '../../app/contexts/UIContext';
import { useIdentitatOReserva } from '../../app/contexts/useIdentitatOReserva.js';
import { esIdentitatDeLectura } from '../../app/contexts/identitatDeReserva.js';
import { useNotes, ValorDeNotes, etiquetesDeNota } from './NotesContext';
import { useMur } from '../mur/MurContext';
import { usePaginesDelSistema } from '../mur/usePublicacionsDeLActor.js';
import { useMultimedia } from '../multimedia/MultimediaContext.jsx';
import { UniversalWorkspace } from '../../components/universal/workspace/UniversalWorkspace';
import { tradueix, useTraductorOpcional } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';
import NotesDetail from './NotesDetail.jsx';
import { useNotesData } from './NotesDataContext.jsx';
import { NotaFitxa } from './NotaFitxa.jsx';
import { ConnexioFitxa } from './ConnexioFitxa.jsx';
import { PublicacioDetall, PublicacioFitxa } from './PublicacioDetall.jsx';
import { esConnexio, esExtern } from '../../data/origenNota.js';
import { extractPlainText } from '../../utils/contentAdapter.js';
import { EMOTICONA_PER_DEFECTE, emojiInicial } from '../../utils/emoji.js';
import { aliesDeLActor } from '../../data/identitatsSeed.js';
import { modeDeDadesResolt } from './autoriaNota.js';
import { CARPETA_SISTEMA, iconaDeCarpeta, opcionsDeCarpetes } from './carpetes.js';
import { useCarpetesCreades } from '../../components/universal/classificacio/carpetesCreades.js';
import { useCarpetesDelBlocVisibles } from '../../components/universal/classificacio/migracioCarpetesLocals.js';
import { LLAVORS_NOTA, esLlavorDeNota } from './llavorNota.js';
import { ID_NOTA_BENVINGUDA, KIND_TUTORIAL, NOTA_TUTORIAL, itemTutorial, portaLaNotaTutorial, tutorialRetirada } from './notaTutorial.js';
import { escriuSeleccio, llegixSeleccio } from '../../components/universal/workspace/seleccioUrl.js';
import { ALL_CATEGORY_ID } from '../../components/universal/workspace/workspaceState.js';
import { CARPETA_ALTRES, CARPETA_PER_SECCIO, esAliesDelProjecte, esIdDePublicacio, itemsPublicatsDe, seccioDeCarpeta, seccioDePublicacio } from './masDeLUsuari.js';
import { usePaginesSistemaDelBloc } from './paginesSistemaBloc.js';
import { llicenciaDeLActor } from '../../components/universal/drets/herencia.js';
import { LLICENCIA_PER_DEFECTE } from '../../components/universal/drets/llicencies.js';
import { useCoreContent } from '../../app/contexts/CoreContentContext.jsx';
import { categoriesBase, etiquetesBase } from '../../data/personalitzacio.js';
import {
  clauCanonicaEtiquetaSistema,
  mareCanonicaDeCategoria,
  mareVivaDeLEtiqueta,
  useFontUnicaTaxonomia,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import PanellCategoritzacioNotes from './PanellCategoritzacioNotes.jsx';
import { CLAUS_BLOC, carpetaDeDesa, esModeDesa, escriuDesa, paramsDeLaNota } from './modeDesa.js';
import { SnippetCurador } from './SnippetCurador.jsx';
import { NotaPreparadaContext, TITOL_NOTA_PREPARADA, useNotaPreparada } from './notaPreparada.js';
import { reglaDEntrada } from '../connectar/contingutExtern.js';
import { ProveidorSincronitzacioTargetes } from '../detail/SincronitzacioTargetes.jsx';
import { PaginaEmojis } from '../../components/universal/classificacio/PaginaEmojis.jsx';
import { useToast } from '@/components/universal/NotificationContext.jsx';
import {
  CanalEmojisContext, carregaCatalegEmojis, copiaAlPortaretalls, textCopiat, textEmojiNoReconegut, textosEmojis, useCanalEmojisDelBloc
} from './canalEmojis.js';
import { CanalAmbitContext } from '../../components/universal/ambits/canalAmbit.js';
import { carpetaDeLAmbit } from '../../components/universal/ambits/carpetaAmbit.js';
import { AMBITS } from '../../utils/publicacioUniversal.js';
import { esRutaInterna } from '../../config/navigation.js';
import { lazyRoute } from '../../apps/plataforma/lazyRoute.js';

const COLUMNES_PLEGADES_EDICIO = Object.freeze({ left: true, middle: true });

function useNavigateSegur() {
  try {
    return useNavigate();
  } catch {
    return null;
  }
}

function useIdiomaNotesOpcional() {
  try {
    return useUIStateOpcional()?.language || 'ca';
  } catch {
    return 'ca';
  }
}

/* Onada R29 · R29-RUT-01 · Amb lazyRoute: un tros que no arriba dona LazyRouteError i la barrera de la
   ruta oferix «Recarrega l’aplicació» (el lazy nu de React donava un reintent fals). */
const ImportacioPaginaWpNotes = lazyRoute(() => import('./ImportacioPaginaWpNotes.jsx'));

/* Pell del Bloc de Notes: tot allò que el UniversalWorkspace no ha de saber.
   B3 · P1-22 (marató 261101_2143) · Els rètols, en parells [clau, reserva]
   (section.notes.espai.*): la reserva és el literal de sempre (Llei del Píxel). */
const parellEspai = (nom, reserva) => Object.freeze([`section.notes.espai.${nom}`, reserva]);
const TEXTOS_ESPAI_NOTES = Object.freeze({
  carpetes: parellEspai('carpetes', 'CARPETES'),
  notes: parellEspai('notes', 'NOTES'),
  crea: parellEspai('crea', 'CREAR NOTA'),
  cerca: parellEspai('cerca', 'Cercar notes'),
  buit: parellEspai('buit', 'No hi ha notes.'),
  /* P4 · Només sense sessió i amb dades remotes (reglaDEntrada). */
  calEntrar: parellEspai('calEntrar', 'Connecta per veure les teues notes.'),
  categories: parellEspai('categories', 'CATEGORIES'),
  etiquetes: parellEspai('etiquetes', 'ETIQUETES'),
  recompte: parellEspai('recompte', '{n} elements')
});
/* Les etiquetes que el Bloc passa a l'espai de treball, en la llengua de `t`
   (sense traductor, les de sempre). La resta són les de l'espai. */
const etiquetesDelBloc = (t, calEntrar) => Object.freeze({
  categories: tradueix(t, TEXTOS_ESPAI_NOTES.carpetes),
  items: tradueix(t, TEXTOS_ESPAI_NOTES.notes),
  create: tradueix(t, TEXTOS_ESPAI_NOTES.crea),
  search: tradueix(t, TEXTOS_ESPAI_NOTES.cerca),
  empty: tradueix(t, calEntrar ? TEXTOS_ESPAI_NOTES.calEntrar : TEXTOS_ESPAI_NOTES.buit),
  count: tradueix(t, TEXTOS_ESPAI_NOTES.recompte)
});
const ICONES = { categories: Folder, items: NotebookPen };
const CAP = Object.freeze([]);
/* T7 (P9) · A la URL del Bloc l'element es diu «nota» (?carpeta=&nota=&seccio=).
   T7C · La clau viu a modeDesa.js: el Snippet Curador l'escriu en eixir. */
const CLAUS_URL = CLAUS_BLOC;
/* IDEA-61 (T0, prompt 261102_1532) · ?ambit=<àmbit d'AMBITS>: l'entrada des
   d'una secció vertical («Publicar un viatge») o d'una targeta de /control. La
   nota oberta (o la preparada, si la URL no en porta cap) rep la fitxa de
   l'àmbit i l'editor obri «On es publica?» (canalAmbit.js). O4-CLAUDE-1 · En
   línia, dins de l'«Edició avançada» oberta, ja no en cap finestra modal.
   AH-04.3 (ordre del Mestre, captura de /control 261104 17:10; G3-ah-conformitat-02)
   · També 'mur': «Publicar al Mur» porta a /notes?ambit=mur i ha d'obrir el
   Bloc amb l'«Edició avançada» oberta, igual que Mercat. El Mur és la
   publicació de sempre: cap fitxa arriba al desat (netejaCamp i
   NotesContext · fitxaDeNota la deixen en null, com desaAmbit), només la
   carpeta del Mur per a la preparada (carpetaAmbit.js) i el bloc a la vista. */
const CLAU_AMBIT = 'ambit';
const ambitDeLaUrl = (params) => {
  const valor = params.get(CLAU_AMBIT);
  return typeof valor === 'string' && AMBITS.includes(valor) ? valor : null;
};
/* Ordre del Mestre (30-10-2026) · CARPETES arrenca oberta, com a la resta
   d'espais de treball: el Bloc no força cap columna plegada. En la franja
   estreta de la finestra la plega l'UniversalWorkspace, per a tots
   (layout/graella.js, navegacioPlegadaEnArrencar). */
/* F4 (bloquejant de Codex, relleus 16, 17 i 21 de l'auditoria 261004_2240) ·
   Les fonts de les publicacions del MAS: el Mur porta Mur, Mercat i agenda
   (MurContext) i Multimèdia, els mitjans (MultimediaContext). Totes dues
   exposen [] fora de 'ready'. Decisió 2 del Mestre (261007) · Una
   recàrrega (renovació de la sessió o refresh) conserva 'ready' i les dades,
   amb la marca `revalidant`; 'loading' només ix per aïllament (un altre
   àmbit: persona, actor o backend) o des d'un error, com el «Torna-ho a
   provar» (useScopedResource.js). 'revalidating' no l'emet cap font: es llig
   si arriba. Un estat absent (una font sense eixa informació) compta com a
   llest. */
const ESTATS_PENDENTS = new Set(['loading', 'revalidating', 'error']);
/* Grup E (261008) · La secció Mur també porta les pàgines del sistema, que
   arriben del contingut core: la seua font (murAmbPagines) espera el Mur i el
   core. Mercat i agenda continuen esperant només el Mur. */
const PARELL_CARPETA_SISTEMA = Object.freeze(['section.notes.carpeta.sistema', 'Sistema']);
const FONT_DE_SECCIO = Object.freeze({ mur: 'murAmbPagines', mercat: 'mur', events: 'mur', multimedia: 'multimedia', sistema: 'sistema' });
const fontDe = (fonts, seccio) => (seccio == null ? null : fonts[FONT_DE_SECCIO[seccio]] ?? null);
/* Els mateixos textos que l'espai de treball pinta quan carrega o falla
   (UniversalWorkspace · PARELLS_ETIQUETES_ESPAI loading, error i retry): les
   mateixes claus i la mateixa reserva. */
const TEXTOS_DETALL_PENDENT = Object.freeze({
  carregant: Object.freeze(['workspace.etiqueta.carregant', 'Carregant…']),
  error: Object.freeze(['workspace.etiqueta.error', 'No s’han pogut carregar les dades.']),
  reintenta: Object.freeze(['workspace.etiqueta.reintenta', 'Reintentar'])
});

const toWorkspaceNote = (note, noteFolders) => {
  /* Gauntlet 261016 (Bloc 3.9) · La llavor es reconeix normalitzada (la d'ara
     o la d'abans, escrita o tal com la torna TipTap): abans es comparava la
     cadena exacta i un cos desat per l'editor no casava mai.
     Gauntlet 261017 (WP7a; C02 de Codex) · La reserva de text pla de la
     llavor d'abans («Heading 3 (punxa…») es queda al costat del contracte:
     una nota que comença amb eixa llavor i porta text propi no és cap llavor
     per a esLlavorDeNota, i sense la reserva la seua fitxa passaria de
     l'entradilla de reserva al text pla de la llavor (Llei del Píxel). Només
     amaga l'extracte de la llista: no buida ni publica res. La prova:
     NotesSection.extracteLlavor.test.jsx. */
  const isSeedContent = esLlavorDeNota(note.content) || (note.plainText && note.plainText.startsWith('Heading 3 (punxa'));
  /* Gauntlet 261016 (Bloc 3.9; ordre del Mestre: el placeholder de l'H1 és
     exactament «Nota sense títol», idèntic a la targeta) · La reserva de la
     llista és la mateixa que la de l'H1 i la de la nota preparada. */
  const title = extractPlainText(note.title || '', Infinity) || TITOL_NOTA_PREPARADA;
  /* T71 · una connexió es pinta a la llista amb ConnexioFitxa (la fitxa
     compacta amb l'autoria de l'original); el contingut de fora (origen
     'extern') és un clon teu i s'edita com una nota. D4 (260930) · la
     connexió també s'edita (NotesDetail l'obri amb NotesEditor). */
  const connexio = esConnexio(note);
  /* Una nota sense carpeta és a «Altres notes» (CARPETA_ALTRES, la mateixa
     de sèrie que l'editor: NotesEditor · CARPETA_PER_DEFECTE). */
  const carpeta = String(note.folderId ?? CARPETA_ALTRES);
  /* F4 (ordre del Mestre, 261004; PRD de la Marató 2230, D2) · Una nota
     publicada al Mur és una sola peça: la nota editable, que també és a la
     carpeta «Mur» del MAS (la publicació virtual no s'emet: itemsPublicatsDe).
     Només al model de vista: la dada no es toca. La seua carpeta va primer,
     perquè una URL sense ?carpeta= hi torne (WorkspaceContext · reconciliació). */
  const carpetaMur = CARPETA_PER_SECCIO.mur;
  const tambeAlMur = Boolean(note.isPublished && note.publishedSubmissionId) && carpeta !== carpetaMur;
  return {
    id: String(note.id),
    categoryIds: [
      carpeta,
      ...(tambeAlMur ? [carpetaMur] : []),
      ...(note.categories || []).flatMap((c) => {
        const mareCanonica = mareCanonicaDeCategoria(c);
        return mareCanonica && mareCanonica !== c ? [`cat_${c}`, `cat_${mareCanonica}`] : [`cat_${c}`];
      }),
      ...(note.tags || []).flatMap((tag) => {
        const clauCanonica = clauCanonicaEtiquetaSistema(tag);
        const mare = mareVivaDeLEtiqueta(clauCanonica || tag);
        const ids = [`tag_${tag}`];
        if (clauCanonica && clauCanonica !== tag) ids.push(`tag_${clauCanonica}`);
        if (mare) {
          ids.push(`cat_tag_${clauCanonica || tag}`);
          ids.push(`cat_${mare}`);
        }
        return ids;
      }),
    ],
    kind: connexio ? 'connexio' : 'note',
    title,
    subtitle: note.formattedDate,
    excerpt: extractPlainText(note.subtitle || note.lead || '', Infinity) || (!isSeedContent ? note.plainText || '' : ''),
    image: note.coverImage || note.heroImage || '',
    /* T23 · l'emoticona triada per la persona (glif propi: ItemMedia i el
       rail la pinten abans que l'emoji del títol o la icona de carpeta).
       T34 · sense emoticona ni emoji al títol, la ploma en lloc de la icona
       de la carpeta. Només al model de vista: la dada `icon` no es toca.
       T71 · una connexió no porta la ploma per defecte (sense emoticona, la
       llista i el rail pinten el glif de la carpeta). Revisió de D4
       (260930) · però és editable: l'emoticona que s'hi tria mana, a la
       llista i al rail, com al contingut de fora, que tampoc porta la ploma
       per defecte i es distingix per la icona de la carpeta. */
    icon: connexio ? (note.icon || undefined)
      : note.icon || (esExtern(note) || emojiInicial(title) ? undefined : EMOTICONA_PER_DEFECTE),
    tags: note.tags || [],
    labels: etiquetesDeNota(note, noteFolders),
    searchText: note.searchText,
    revision: note.revision,
    updatedAt: note.updatedAt,
    data: note,
    /* D-4 (decisió del Mestre, pla 261101_1246) · La Card «Bloc de notes»
       (la n1: la de veres en mode 'seed' i la de lectura de notaTutorial.js,
       que espargix este element) és sempre la primera fila de «Tot», amb
       qualsevol ordenació (UniversalWorkspace · fixatATot), i la tria
       automàtica de «Tot» l'obri (T11-03, primerElementTriable). «Mentre no
       estiga arxivada»: la n1 de veres arxivada (o a la paperera, o
       esborrada) ix de la llista i el seu fixat amb ella. T11-03 (marató
       261101_2143, D-M1) · I en mode 'seed' l'arxivament persistix: la Card de
       lectura ja no hi torna (ambTutorial, davall; la marca per àmbit de
       notaTutorial.js). Sense marca (una llavor esborrada sense cap acció),
       la Card hi torna, fixada, com sempre. */
    ...(String(note.id) === ID_NOTA_BENVINGUDA ? { fixatATot: true } : {})
  };
};

/* Gauntlet 261101 · X-C-notes (C-02) · El cos de la columna de la llista,
   l'únic que es desplaça: mai la finestra ni la pàgina amfitriona (al
   WordPress, el Bloc pot viure davall de la línia de flotació). */
const COS_DE_COLUMNA = '.sdp-workspace-column__body';

/* Desplaça la columna que conté `fila` fins que la fila s'hi veu (el seu
   capdamunt al capdamunt de la columna, si no s'hi veia sencera). Cap focus
   no es mou. Sense maquetació (o amb la columna amagada, en mòbil), res. */
function mostraALaColumna(fila) {
  const columna = fila?.closest?.(COS_DE_COLUMNA);
  if (!columna || columna.scrollHeight <= columna.clientHeight) return;
  const caixa = fila.getBoundingClientRect();
  const dalt = caixa.top - columna.getBoundingClientRect().top;
  if (dalt >= 0 && dalt + caixa.height <= columna.clientHeight) return;
  columna.scrollTop += dalt;
}

/* Gauntlet 261101 · X-C-notes (C-02) · La Card «Bloc de notes» (la n1: la
   tutorial de lectura o, en mode 'seed', la nota de veres) a la llista. A
   l'entrada nua de /notes és la fitxa triada, però «Tot» s'ordenava per data
   i la seua (la de la llavor) la deixava l'última: quan hi és triada, la seua
   fila es desplaça a la vista dins de la columna, sense moure el focus.
   L'espai de treball no dona cap ref de la fila: un marcador amagat, només
   mentre cal, n'és el germà dins de l'element de la llista.
   D-4 (decidit pel Mestre, pla 261101_1246) · La Card ja va fixada dalt de
   «Tot» (fixatATot a toWorkspaceNote). Este desplaçament es conserva com a
   reserva: és inofensiu i torna la fila a la vista si la columna ja s'havia
   desplaçat avall. */
function CardDeLEntrada({ mostra, children }) {
  const marcador = useRef(null);
  useEffect(() => {
    if (mostra) mostraALaColumna(marcador.current?.parentElement ?? null);
  }, [mostra]);
  return (
    <>
      {children}
      {mostra ? <span ref={marcador} hidden /> : null}
    </>
  );
}

/* Una nota s'edita; una connexió (T71) es llig. P0-25 (Onada R6) · Una publicació
   pròpia (T1) del Mur o de l'agenda també s'edita (PublicacioDetall → PublicacioEditable).
   IDEA-59 / P1-72 · La Card tutorial de lectura (notaTutorial.js) es pinta
   amb la fitxa de nota de sempre. */
const renderNota = ({ item, active, onSelect, entradaNua = false }) => {
  if (item?.kind === 'publicacio') return <PublicacioFitxa item={item} active={active} onSelect={onSelect} />;
  if (item?.kind === 'connexio') return <ConnexioFitxa item={item} active={active} onSelect={onSelect} />;
  const fitxa = <NotaFitxa item={item} active={active} onSelect={onSelect} compacta />;
  if (String(item?.id) !== ID_NOTA_BENVINGUDA) return fitxa;
  return <CardDeLEntrada mostra={entradaNua && active}>{fitxa}</CardDeLEntrada>;
};
/* Gauntlet 261016 (Bloc 3.9; ordre del Mestre: «Eliminar el bloc inferior
   "Ja publicat al Mur" de la vista d'edició») · El detall ja no rep la secció
   de la carpeta: l'editor no pinta cap peu (deroga a l'editor l'Esmena 2 del
   pla 261007_1645). P0-25 / IDEA-96 (Onada R6, Bloc 1; ordre del Mestre) ·
   Tampoc una publicació oberta: PublicacioDetall ja no pinta cap peu, i una
   del Mur o de l'agenda s'obri editable (PublicacioEditable). */
/* IDEA-59 / P1-72 (punt 0) · La Card tutorial de lectura obri l'estat buit
   de l'editor (NotesEditor sense nota): la mateixa Card «Bloc de notes» amb la
   mà i la ploma, en lectura; sense sessió, la còpia de prova de sempre. Mai
   l'editor d'una nota que no existix al servidor. */
const renderDetall = ({ item }) => {
  if (item?.kind === 'publicacio') return <PublicacioDetall item={item} />;
  if (item?.kind === KIND_TUTORIAL) return <NotesDetail activeNote={null} />;
  return <NotesDetail activeNote={item?.data} />;
};

/* Llavor del cos d'una nota nova: la plantilla de format de Sóc de Poble.
   Gauntlet 261016 (Bloc 3.9) · Viu a llavorNota.js (H3, H4, paràgrafs i dues
   llistes). Gauntlet 261017 (C06, auditoria Codex) · Cap peça de producció no
   la llig d'ací: el DocumentEditor ja no importa el Bloc, que la hi passa per
   `seedContent` (NotesEditor · LLAVORS_NOTA).
   Revisió del Gauntlet 261017 (R6) · Fora la reexportació, que ja només
   servia a NotesSection.test.jsx: la prova la importa de llavorNota.js, la
   font canònica, i comprova que CREAR NOTA posa eixa mateixa llavor.

   L'entrada d'una nota nova segons on és la persona, la que CREAR NOTA
   enviava des de T39: una categoria o una etiqueta la porten; una carpeta,
   el folderId. Gauntlet 261016 (Bloc 3.9; ordre del Mestre: «Injectar en
   notes buides un template d'exemple canònic») · La llavor del cos va a TOTA
   nota nova: abans només a la de «Tot», i una nota creada des d'una
   carpeta, una categoria o una etiqueta naixia sense plantilla.
   IDEA-59 / P1-72 (ordre del Mestre, 261101, punt 1) · La plantilla ja no és
   contingut: TOTA nota nova naix amb el cos buit i l'editor hi pinta el
   cartell guia reversible (llavorNota.js · GUIA_NOTA), que no es desa ni es
   publica. Cap cos que buidar ni que confondre amb el text de la persona. */
function entradaDeNotaNova(categoriaId, categoria) {
  if (categoria?.groupId === 'categories') {
    const etiquetaDesar = categoria.clauCanonica || categoria.label;
    const mareDesar = categoria.mareCanonica || categoria.mareLabel;
    if (mareDesar) return { categories: [mareDesar], tags: [etiquetaDesar] };
    return { categories: [categoria.nomCanonic || categoria.label] };
  }
  if (categoria?.groupId === 'tags') return { tags: [categoria.clauCanonica || categoria.label] };
  if (categoriaId != null && categoriaId !== ALL_CATEGORY_ID) return { folderId: categoriaId };
  return {};
}

/* El grup d'una entrada de la navegació: categoria, etiqueta o (null) carpeta. */
function grupDe(id, categories, etiquetes) {
  const categoria = categories.find((opcio) => opcio.id === id);
  if (categoria) {
    return {
      groupId: 'categories',
      label: categoria.label,
      nomCanonic: categoria.nomCanonic || null,
      clauCanonica: categoria.clauCanonica || null,
      mareLabel: categoria.mareLabel || null,
      mareCanonica: categoria.mareCanonica || null,
    };
  }
  const etiqueta = etiquetes.find((opcio) => opcio.id === id);
  return etiqueta
    ? { groupId: 'tags', label: etiqueta.label, clauCanonica: etiqueta.clauCanonica || null }
    : null;
}

function NotesSectionBase() {
  const { activate, config, nomesLectura: dadesDeLectura = false } = useNotesData();
  useEffect(() => activate(), [activate]);
  const notesContextValue = useNotes();
  /* T1 · el MAS també ensenya el que l'actor ha publicat, per carpeta.
     T39 · `memberships` porta el copyright de les entitats (herència).
     D-7 (pla 261101_1246; P1-71) · Fora d'IdentitatProvider, la reserva
     anònima de només lectura (useIdentitatOReserva.js). Si la porta la
     identitat o el proveïdor de dades (NotesDataContext), el Bloc es llig
     com un visitant: ni CREAR NOTA ni nota preparada (calEntrar, davall). */
  const identitatDelBloc = useIdentitatOReserva();
  const { actor, memberships } = identitatDelBloc;
  const nomesLectura = esIdentitatDeLectura(identitatDelBloc) || dadesDeLectura === true;
  const {
    sortedFeedPosts = CAP, sortedMarketItems = CAP, sortedEvents = CAP, status: estatMur, error: errorMur, refresh: refrescaMur
  } = useMur();
  /* F4 (ordre del Mestre, 261004; PRD de la Marató 2230, Fase 1) · També els
     mitjans de l'actor, a «Multimèdia». Ja passen pel port (MultimediaContext ·
     loadMultimedia): cap petició nova. Sense proveïdor, cap mitjà. */
  const { mediaItems = CAP, status: estatMultimedia, error: errorMultimedia, refresh: refrescaMultimedia } = useMultimedia();
  /* Grup E de l'Onada 4 (prompt 261008_1201, tasca 2; decisió del Mestre del
     261008: el «Sóc de Poble loguejat» és l'entitat socdepoble) · Les pàgines
     del sistema que el Mur signa com a «Sóc de Poble» (targetesDeSistema, del
     contingut core: les construïx MurSection i no són a MurContext) també
     entren a la carpeta «Mur» de l'entitat pilot (masDeLUsuari ·
     pertanyALActor). Sense cap pàgina, la constant buida: les llistes no es
     refan a cada pintada. La font de la secció Mur (murAmbPagines) és
     pendent mentre el Mur O el contingut core carreguen: una URL
     ?nota=publicacio:mur:projecte espera, no diu «No s'ha pogut obrir
     l'element». Un error del core no fa caure la font: les publicacions del
     Mur continuen, sense les pàgines.
     Revisió del grup E (troballa 1) · I al revés: les pàgines són de la font
     del Mur i, com les seues publicacions (MurContext exposa [] fora de
     'ready'), no hi entren mentre el Mur carrega o falla. Si no, amb el core
     llest abans que el Mur, l'espai de treball en triava una per a «Mur» i,
     quan el Mur arribava, la publicació més nova ja no s'obria; amb el Mur
     caigut, el detall pintava una pàgina en lloc de l'error amb Reintentar
     (relleu 21: la tria no pot dependre de l'ordre de la xarxa). */
  const { targetes: paginesDelSistema, carregant: paginesCarregant } = usePaginesDelSistema();
  const murPendent = ESTATS_PENDENTS.has(estatMur);
  const feedDelMas = useMemo(
    () => (paginesDelSistema.length && !murPendent ? [...sortedFeedPosts, ...paginesDelSistema] : sortedFeedPosts),
    [sortedFeedPosts, paginesDelSistema, murPendent]
  );
  const estatFontMur = paginesCarregant && !murPendent ? 'loading' : estatMur;
  /* F4 (bloquejant de Codex) · L'estat de cada font, sobre valors primitius:
     el valor de reserva dels contextos sense proveïdor és un objecte nou a
     cada crida, i la resolució per ID no s'ha de refer a cada pintada.
     Revisió de F4 (ronda 1, I1) · I l'error de cada font. useScopedResource
     en guarda el rebuig capturat, un objecte nou a cada fallada
     (useScopedResource.js, catch de la càrrega), i MurContext i MultimediaContext l'exposen tal
     qual. Si una recàrrega passa d'error a error sense que el Bloc pinte cap
     'loading' entremig (el rebuig arriba abans de la pintada), l'estat
     primitiu no canvia: sense l'error, la font era la mateixa, la clau de
     petició de l'espai de treball (requestKey) també, i el detall es quedava
     en «Carregant…» per sempre. Límit: una font que rebutjara dues vegades
     amb la mateixa instància d'error encara no canviaria res. */
  const modeResolt = useMemo(() => modeDeDadesResolt(config), [config]);
  const alies = useMemo(() => aliesDeLActor(actor, { dataMode: modeResolt }), [actor, modeResolt]);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigateSegur();
  /* T7C (P1) · ?mode=desa obri el Snippet Curador (modeDesa.js): el mateix
     espai de treball en mode compacte, sense cap ruta nova. */
  const modeDesa = esModeDesa(params);
  const plegadesUrl = !modeDesa && params.get('plegades') === '1';
  const retornRaw = !modeDesa ? (params.get('retorn') || '') : '';
  const retornValid = retornRaw && esRutaInterna(retornRaw) ? retornRaw : '';
  /* R32.44 · IDEA-324 · Només l'entitat pilot Sóc de Poble disposa de la carpeta
     Sistema (`f-sistema`) amb totes les pàgines de PAGE_COPY editables i amb historial. */
  const esEntitatProjecte = useMemo(() => !modeDesa && esAliesDelProjecte(alies), [modeDesa, alies]);
  const demanaSistemaUrl = params.get('carpeta') === CARPETA_SISTEMA
    || Boolean(params.get('nota')?.startsWith('publicacio:sistema:'));
  const {
    status, error, notes, noteFolders, creaNota, setLocalNoteField, updateNote, desaNotaPreparada,
    informaError, refresh, canCreate, teSessio = false,
    notesComplete, resolveNote, workspaceKey, scopeKey
  } = notesContextValue || {
    status: 'error', error: new Error('NotesContext no disponible'), notes: [], noteFolders: []
  };
  const teCarpetaSistema = useMemo(() => {
    if (!esEntitatProjecte) return false;
    if (!Array.isArray(noteFolders) || !noteFolders.length || demanaSistemaUrl) return true;
    return noteFolders.some((f) => String(f?.id) === CARPETA_ALTRES || String(f?.id) === CARPETA_SISTEMA);
  }, [esEntitatProjecte, noteFolders, demanaSistemaUrl]);
  const { items: paginesSistema, status: estatSistema } = usePaginesSistemaDelBloc(teCarpetaSistema, { forcat: demanaSistemaUrl });
  const fontsDelMas = useMemo(() => ({
    mur: { status: estatMur, error: errorMur, refresh: refrescaMur },
    murAmbPagines: { status: estatFontMur, error: errorMur, refresh: refrescaMur },
    multimedia: { status: estatMultimedia, error: errorMultimedia, refresh: refrescaMultimedia },
    sistema: { status: estatSistema, error: null, refresh }
  }), [estatMur, estatFontMur, errorMur, refrescaMur, estatMultimedia, errorMultimedia, refrescaMultimedia, estatSistema, refresh]);
  /* F4 (D2) · Les publicacions del Mur nascudes d'una nota pròpia: la peça és
     la nota (toWorkspaceNote la posa també a «Mur»), no una còpia de lectura.
     Poliment de F4 (revisió de la Marató 2230) · Cada tecla porta un array de
     notes nou: el Set es memoritza sobre una clau de text (els ids ordenats,
     en JSON perquè cap id es confonga amb el separador), i les publicacions
     només es refan quan es publica o es despublica una nota. Així els seus
     objectes conserven la identitat entre edicions. */
  const clauPublicades = useMemo(() => JSON.stringify(notes
    .filter((nota) => nota.isPublished && nota.publishedSubmissionId)
    .map((nota) => String(nota.publishedSubmissionId))
    .sort()), [notes]);
  const publicadesDesDeNotes = useMemo(() => new Set(JSON.parse(clauPublicades)), [clauPublicades]);
  const publicacionsBase = useMemo(
    () => itemsPublicatsDe(
      { feedPosts: feedDelMas, marketItems: sortedMarketItems, events: sortedEvents, mediaItems },
      alies, { publicadesDesDeNotes }
    ),
    [feedDelMas, sortedMarketItems, sortedEvents, mediaItems, alies, publicadesDesDeNotes]
  );
  const publicacions = useMemo(
    () => (paginesSistema.length ? [...publicacionsBase, ...paginesSistema] : publicacionsBase),
    [publicacionsBase, paginesSistema]
  );
  /* IDEA-61 (T0) · L'àmbit que demana la URL queda pendent fins que l'editor
     el consumix (canalAmbit): es captura en entrar i a cada canvi de la URL
     que en porte un (la ref distingix el canvi de la mateixa URL repintada).
     Al Snippet Curador no s'aplica. */
  const ambitUrl = modeDesa ? null : ambitDeLaUrl(params);
  const [ambitPendent, setAmbitPendent] = useState(ambitUrl);
  const ambitVist = useRef(ambitUrl);
  useEffect(() => {
    if (ambitUrl === ambitVist.current) return;
    ambitVist.current = ambitUrl;
    if (ambitUrl) setAmbitPendent(ambitUrl);
  }, [ambitUrl]);
  /* P4 (ordre del Mestre, 261003) · Una sola regla per a la sessió, la de
     Connectar i el Snippet Curador (reglaDEntrada): sense sessió i amb dades
     remotes, «Connecta…» i cap botó de crear. Abans ho decidia canCreate, que
     també és fals mentre es carrega i llig el mode de dades sense normalitzar:
     el botó desapareixia en cada càrrega i, amb el mode local de la política
     de compilació, eixia «Connecta…» damunt de notes que es podien crear. */
  const { calEntrar: calEntrarPerSessio } = useMemo(() => reglaDEntrada({ teSessio, config, canCreate }), [teSessio, config, canCreate]);
  // D-7 · Amb la reserva de només lectura, com sense sessió: res no es crea.
  const calEntrar = calEntrarPerSessio || nomesLectura;
  const ambPreparada = !modeDesa && !calEntrar;
  /* P1-22 (marató 261101_2143) · El traductor de la interfície, o null (fora
     de l'app, o una prova sense UIContext): la reserva valenciana. */
  const t = useTraductorOpcional();
  const etiquetesEspai = useMemo(() => etiquetesDelBloc(t, calEntrar), [t, calEntrar]);

  /* Onada 11 (261010; prompt 261010_1730, tasca 2) · Les categories i
     etiquetes de sèrie (classificacioBloc.js), ampliades per la taxonomia del
     poble si la superadmin n'ha desat una: sense personalització són les
     mateixes llistes de sempre (categoriesBase i etiquetesBase tornen la base
     mateixa). */
  const { personalitzacio } = useCoreContent();
  const taxonomia = personalitzacio?.taxonomia?.payload;
  const categoriesDeSerie = categoriesBase(taxonomia);
  const etiquetesDeSerie = etiquetesBase(taxonomia);
  const idiomaNotes = useIdiomaNotesOpcional();
  const fontTaxonomia = useFontUnicaTaxonomia(scopeKey, {
    idioma: idiomaNotes,
    categoriesPoble: categoriesDeSerie,
    etiquetesPoble: taxonomia?.etiquetes ? etiquetesDeSerie : [],
    notes,
  });

  const allCategories = useMemo(() => {
    const opcions = [];
    const maresVistes = new Set();
    for (const mare of fontTaxonomia.categoriesMare) {
      const nomCanonicMare = mare.nomCanonic || mare.nom;
      const idMare = `cat_${nomCanonicMare}`;
      maresVistes.add(mare.nom);
      maresVistes.add(nomCanonicMare);
      opcions.push({
        id: idMare,
        label: mare.nom,
        nomCanonic: nomCanonicMare,
        icon: mare.icon,
        parentId: null,
        expandOnSelect: true,
      });
      for (const filla of fontTaxonomia.etiquetesSistema) {
        if ((filla.mareId && mare.id ? filla.mareId !== mare.id : filla.mare !== nomCanonicMare)) continue;
        opcions.push({
          id: `cat_tag_${filla.clau}`,
          label: filla.label,
          clauCanonica: filla.clau,
          parentId: idMare,
          mareLabel: mare.nom,
          mareCanonica: nomCanonicMare,
        });
      }
    }
    const altres = fontTaxonomia.totesCategories
      .filter((c) => !maresVistes.has(c) && !maresVistes.has(mareCanonicaDeCategoria(c)))
      .sort((a, b) => a.localeCompare(b, 'ca'));
    for (const c of altres) {
      opcions.push({ id: `cat_${c}`, label: c, parentId: null });
    }
    return opcions;
  }, [fontTaxonomia.categoriesMare, fontTaxonomia.etiquetesSistema, fontTaxonomia.totesCategories]);

  const allTags = useMemo(
    () => fontTaxonomia.totesEtiquetes
      .slice()
      .sort((a, b) => a.localeCompare(b, 'ca'))
      .map((etiqueta) => {
        const clauCanonica = clauCanonicaEtiquetaSistema(etiqueta);
        return {
          id: `tag_${clauCanonica || etiqueta}`,
          label: etiqueta,
          ...(clauCanonica ? { clauCanonica } : {}),
        };
      }),
    [fontTaxonomia.totesEtiquetes]
  );

  // Sense sessió o amb el backend apagat l'adaptador torna [] de carpetes:
  // pintem el catàleg de carpetes de sèrie perquè la vista siga sempre completa.
  // T7 (P5) · amb el parentId de cada carpeta: l'arbre niat ja el pinta el Workspace.
  /* P1-22 · El nom de les carpetes de sèrie, en la llengua de `t` (només el
     que es pinta: l'id és el que es desa i la llavor no es toca). */
  /* Onada R6 · Bloc 2 (P1-d) · Les carpetes creades en línia (per àmbit) també a la primera columna. */
  const carpetesLocals = useCarpetesCreades(scopeKey);
  /* Onada R30 · PF-01 · La rèplica remota d'una carpeta local migrada, mentre cap nota no hi
     apunta, no es pinta al costat de la local: la columna es queda igual (Llei del Píxel). */
  const carpetesDelServidor = useCarpetesDelBlocVisibles(noteFolders, notes, scopeKey);
  const carpetes = useMemo(() => {
    const base = opcionsDeCarpetes(carpetesDelServidor, t);
    const ambSistema = teCarpetaSistema && !base.some((c) => c.id === CARPETA_SISTEMA)
      ? (() => {
        const entradaSistema = { id: CARPETA_SISTEMA, nom: tradueix(t, PARELL_CARPETA_SISTEMA), parentId: null };
        const posMur = base.findIndex((c) => c.id === 'f-mur');
        return posMur < 0 ? [entradaSistema, ...base] : [...base.slice(0, posMur + 1), entradaSistema, ...base.slice(posMur + 1)];
      })()
      : base;
    const extres = carpetesLocals.filter((extra) => !ambSistema.some((c) => c.id === String(extra.id)))
      .map((extra) => ({ id: String(extra.id), nom: extra.nom, parentId: null }));
    return extres.length ? [...ambSistema, ...extres] : ambSistema;
  }, [carpetesDelServidor, teCarpetaSistema, t, carpetesLocals]);
  /* Totes les entrades de la navegació (carpetes, categories i etiquetes):
     la nota preparada hi pertany (itemPreparadaBase) i, des de la revisió de
     F4 (R6c), són les que l'espai de treball reconeix en una ?carpeta=. */
  const idsDeNavegacio = useMemo(
    () => [...carpetes.map((carpeta) => String(carpeta.id)), ...allCategories.map((opcio) => opcio.id), ...allTags.map((opcio) => opcio.id)],
    [carpetes, allCategories, allTags]
  );

  /* T7 (P9) · La URL porta la carpeta i la nota (seleccioUrl.js): un enllaç
     copiat obri la mateixa carpeta amb la mateixa nota. La secció (?seccio=)
     l'escriu l'Índex de la pàgina; canviar de nota l'oblida.
     IDEA-59 / P1-72 (ordre del Mestre, 261101, punt 0) · L'entrada nua de
     /notes (sense ?nota= ni ?carpeta=) és «Tot» amb la Card tutorial «Bloc
     de notes» triada, també amb sessió: la selecció es deriva ací, des de la
     primera pintada (cap efecte que reescriga la URL ni cap carrera amb la
     reconciliació de l'espai de treball, que abans hi fixava «Mur» i la nota
     preparada). La URL es queda nua fins que la persona tria res; un Arrere
     fins a l'entrada hi torna. Un enllaç amb nota o carpeta mana, com
     sempre. Al Snippet Curador no s'aplica. */
  const urlCrua = llegixSeleccio(params, CLAUS_URL);
  const subIdPublicacio = urlCrua.item?.startsWith('publicacio:mur:')
    ? urlCrua.item.slice('publicacio:mur:'.length)
    : null;
  const notaPropiaPublicada = subIdPublicacio
    ? notes.find((n) => n?.isPublished && String(n.publishedSubmissionId) === subIdPublicacio) ?? null
    : null;
  /* IDEA-61 (T0) · Amb un àmbit pendent i cap nota a la URL, l'entrada no és
     la Card tutorial: és la nota preparada, que rep la fitxa (itemDAmbit). */
  const ambitDEntrada = ambitPendent != null && !modeDesa && urlCrua.item == null;
  const entradaNua = !modeDesa && urlCrua.carpeta == null && urlCrua.item == null && !ambitDEntrada;
  const enUrl = entradaNua
    ? { ...urlCrua, carpeta: ALL_CATEGORY_ID, item: ID_NOTA_BENVINGUDA }
    : (notaPropiaPublicada ? { ...urlCrua, item: String(notaPropiaPublicada.id) } : urlCrua);

  /* ── F4 (bloquejant de Codex, relleus 16, 17 i 21 de l'auditoria 261004_2240)
     · Una publicació triada és de la seua font, no del port de notes ────────
     Amb les notes llestes i la font encara carregant, l'espai de treball la
     donava per absent (itemsComplete només sabia de notes) i hi fixava la nota
     preparada: la URL perdia l'id i la foto ja no s'obria en arribar. Per a
     una publicació triada la llista mai és completa: les fonts no són
     exhaustives (el port limita cada secció a 50, fase 2 de la Marató) i no hi
     ha resolució per ID. L'espai de treball conserva l'id; el detall diu
     «Carregant…» mentre la font carrega i «No s'ha pogut obrir l'element» si
     falla o, ja llesta, no la porta; l'id mai va a resolveNote com si fora una
     nota privada. Si ja estava oberta, es conserva l'última vista mentre la
     font torna a carregar o falla, només per a la mateixa identitat. Una nota
     ordinària continua amb itemsComplete i resolveNote de sempre.
     Revisió de F4 (ronda 2, R2d) · El camí el decidix el prefix
     (esIdDePublicacio): un id malformat ('publicacio::x', 'publicacio:mur')
     va per la via de publicació, sense cap font, com una secció desconeguda
     ('publicacio:receptes:r1'): l'avís «No s'ha pogut obrir l'element» i l'id
     a la URL; mai resolveNote. Canvi visible declarat: amb la llista de notes
     completa, un id així ja no cau a la primera nota (amb la URL reescrita),
     es queda amb l'avís. */
  const triaPublicacio = !modeDesa && esIdDePublicacio(enUrl.item);
  const seccioTriada = triaPublicacio ? seccioDePublicacio(enUrl.item) : null;
  const triadaPendent = ESTATS_PENDENTS.has(fontDe(fontsDelMas, seccioTriada)?.status);
  const vistaTriada = useMemo(
    () => (seccioTriada == null ? null : publicacions.find((item) => item.id === enUrl.item) ?? null),
    [seccioTriada, publicacions, enUrl.item]
  );
  const identitat = `${actor?.tipus ?? ''}:${actor?.id ?? ''}`;
  /* L'última vista es guarda en confirmar-se la pintada (efecte) i es llig
     quan la font ja no la porta: un estat no podria fer-ho sense repintar en
     bucle si una font no memoritza les seues llistes. */
  const darreraTriada = useRef(null);
  useEffect(() => {
    if (vistaTriada) darreraTriada.current = { item: vistaTriada, identitat };
    else if (!triadaPendent) darreraTriada.current = null;
  }, [vistaTriada, identitat, triadaPendent]);
  const darrera = darreraTriada.current;
  const conservada = !vistaTriada && triadaPendent && darrera?.identitat === identitat && darrera.item.id === enUrl.item
    ? darrera.item
    : null;
  /* Error de la font: la primera resolució el mostra («No s'ha pogut obrir
     l'element», amb Reintentar); la següent dins del mateix episodi és el
     Reintentar, i la recarrega. Mai una recàrrega soleta en bucle.
     Revisió de F4 (ronda 1, C2; ronda 2, R4b) · L'espai de treball torna a
     cridar resolveItemId a cada canvi de la seua clau de petició (requestKey,
     WorkspaceContext.jsx:219: l'intent, l'estat de Notes, la selecció, la
     funció…), i abans qualsevol segona crida amb la mateixa font comptava com
     a Reintentar: una revalidació de Notes, o anar a una altra nota i tornar
     Arrere a la foto, recarregaven la font sense que ningú ho demanara. Ara
     només és un Reintentar si, entre les dues crides, no ha canviat res del
     que el Bloc veu: la font (l'objecte de fontsDelMas, que ja porta l'error,
     I1), l'id i l'episodi, un testimoni nou cada vegada que canvien l'estat de
     Notes, la carpeta o l'element de la URL, resolveNote o workspaceKey. Totes
     estes causes ja canvien requestKey (cap crida de més): l'única crida que
     queda dins del mateix episodi és la del botó (resolutionAttempt).
     Límit conegut · La solució neta és que l'espai de treball diga quina
     crida és un Reintentar (per exemple, resolveItemId(id, { signal, reintent })
     des de retryItemResolution, WorkspaceContext.jsx:214). Toca el Workspace i
     queda fora de l'abast de F4: una causa de requestKey que el Bloc no veja i
     que no passe per cap d'estes encara comptaria com a Reintentar. */
  const errorMostrat = useRef(null);
  const resolPublicacio = useMemo(() => {
    const episodi = Object.freeze({ estatNotes: status, carpeta: enUrl.carpeta, item: enUrl.item, workspaceKey });
    return (id, opcions = {}) => {
      if (!esIdDePublicacio(id)) {
        if (typeof resolveNote !== 'function') throw new Error('La llista parcial de notes no disposa de resolució per ID.');
        return resolveNote(id, opcions);
      }
      /* Font llesta (o desconeguda, o cap per a un id malformat) que no la
         porta: pot ser fora de la finestra carregada, i res no en demostra
         l'absència. Ni s'hi salta a una altra. */
      const font = fontDe(fontsDelMas, seccioDePublicacio(id));
      if (!ESTATS_PENDENTS.has(font?.status)) {
        throw new Error('La publicació no és entre les carregades i no es pot resoldre per ID.');
      }
      if (font.status === 'error') {
        const mostrat = errorMostrat.current;
        const esReintent = mostrat?.font === font && mostrat.id === id && mostrat.episodi === episodi;
        if (!esReintent || typeof font.refresh !== 'function') {
          errorMostrat.current = { font, id, episodi };
          throw new Error('La font de la publicació no s’ha pogut carregar.');
        }
        font.refresh();
      }
      // Carregant: la resposta és la font, quan arribe (l'espai de treball avorta esta espera).
      return new Promise((_, rebutja) => {
        opcions.signal?.addEventListener('abort', () => rebutja(opcions.signal.reason), { once: true });
      });
    };
  }, [fontsDelMas, resolveNote, status, enUrl.carpeta, enUrl.item, workspaceKey]);
  /* Una entrada amb carpeta i sense element (un enllaç a la carpeta) obri el
     primer element; si la carpeta és d'una font que carrega o falla, no s'hi
     fixa la nota preparada abans que arribe (relleu 21): el detall diu que
     carrega, o que ha fallat amb Reintentar. Una nota de la carpeta (o de les
     seues subcarpetes) s'obri igual, perquè va davant de tot.
     Revisió de F4 (ronda 1, A1; relleu 22 de Codex) · Sense ?carpeta= (l'entrada
     nua de /notes) la carpeta d'entrada és la primera, la mateixa que l'espai
     de treball pinta activa (initialSelection: enUrl.carpeta ?? primeraCarpeta):
     /notes i /notes?carpeta=f-mur han d'esperar igual el Mur. Si no, amb el Mur
     carregant la nota preparada es fixava a la URL i ja no canviava en arribar.
     Revisió de F4 (ronda 2, R6c) · Igual amb una ?carpeta= que no és cap
     entrada de la navegació (un enllaç vell a una carpeta esborrada): l'espai
     de treball la canvia per la primera (WorkspaceContext.jsx:351-356,
     categoryById i normalizedCategories[0], que és carpetes[0]), i la secció
     d'entrada s'ha de derivar de la mateixa. */
  const carpetaReconeguda = enUrl.carpeta === ALL_CATEGORY_ID || idsDeNavegacio.includes(enUrl.carpeta);
  const carpetaDEntrada = carpetaReconeguda ? enUrl.carpeta : carpetes[0]?.id;
  const seccioDEntrada = ambPreparada && enUrl.item == null ? seccioDeCarpeta(carpetaDEntrada) : null;
  const { status: estatEntrada, refresh: refrescaEntrada } = fontDe(fontsDelMas, seccioDEntrada) ?? {};
  const esperaCarpeta = ESTATS_PENDENTS.has(estatEntrada);

  /* ── P4 (ordre del Mestre, 261003) · La «Nota sense títol» ─────────────
     Sempre n'hi ha una de preparada (notaPreparada.js), a la carpeta, la
     categoria o l'etiqueta on és la persona: la que l'espai de treball diu
     a cada canvi de selecció. No es desa fins que s'hi escriu. */
  const [categoriaActiva, setCategoriaActiva] = useState(null);
  const categoriaBase = categoriaActiva ?? enUrl.carpeta ?? carpetes[0]?.id ?? ALL_CATEGORY_ID;
  /* T39 (ordre del Mestre, 260928) · La nota nova hereta els drets de sèrie
     de l'actor (herencia.js): per a una entitat, el de la seua fitxa al
     servidor; si no, el que s'ha triat al Perfil en este dispositiu. Es
     compon DESPRÉS de l'entrada per carpeta, categoria o etiqueta.
     D15 (ordre del Mestre, 260930) · Sense herència, la Creative Commons de
     sèrie (LLICENCIA_PER_DEFECTE). Només en una nota nova del Bloc: no és
     retroactiva (una nota vella sense drets es pinta com sempre) i les notes
     de Connectar, del contingut de fora i del retall no la reben, perquè són
     contingut d'altri.
     O4-CLAUDE-1 (ordre del Mestre, captura 261102_2121) · Amb l'entrada
     ?ambit= (ambitDEntrada), la preparada naix a la carpeta de la secció de
     l'àmbit (carpetaAmbit.js): ?ambit=mercat, al Mercat; vehicle, treball i
     habitatge, al Mur. Només la base: la carpeta oberta de l'espai de treball
     no canvia i l'entrada no espera cap font (esperaCarpeta es deriva de la
     carpeta d'entrada, i la preparada de l'àmbit ja hi va fixada). En
     consumir el canal, l'editor li deixa la carpeta a les seues dades
     (NotesEditor). */
  const carpetaDeLAmbitDEntrada = ambitDEntrada ? carpetaDeLAmbit(ambitPendent, CARPETA_PER_SECCIO) : null;
  const carpetaAmbitPreparada = carpetaDeLAmbitDEntrada && carpetes.some((carpeta) => String(carpeta.id) === carpetaDeLAmbitDEntrada)
    ? carpetaDeLAmbitDEntrada : null;
  const basePreparada = useMemo(() => {
    const heretat = llicenciaDeLActor({ id: actor?.id, tipus: actor?.tipus, memberships });
    return {
      ...(carpetaAmbitPreparada ? { folderId: carpetaAmbitPreparada } : entradaDeNotaNova(categoriaBase, grupDe(categoriaBase, allCategories, allTags))),
      copyright: heretat || LLICENCIA_PER_DEFECTE
    };
  }, [carpetaAmbitPreparada, categoriaBase, allCategories, allTags, actor, memberships]);
  /* Revisió de P4 · Un endoll que no respecta l'id del client crea la nota
     amb un altre: si la preparada era la triada, la selecció (la URL) passa a
     la nota creada. replace: és la mateixa nota, no una navegació. */
  const adoptaNota = useCallback((idPreparat, idCreat) => {
    if (llegixSeleccio(params, CLAUS_URL).item !== String(idPreparat)) return;
    setParams(escriuSeleccio(params, { item: idCreat }, CLAUS_URL), { replace: true });
  }, [params, setParams]);
  const preparada = useNotaPreparada({
    /* Bloc 3.9 · La llavor d'ara i la d'abans: cap de les dues no crea la nota. */
    clau: workspaceKey ?? null, base: basePreparada, llavor: LLAVORS_NOTA,
    notes, creaNota, resolNota: resolveNote, setLocalNoteField, updateNote, desaNotaPreparada, informaError, adopta: adoptaNota
  });
  /* Revisió de P4 · CREAR NOTA la fixa a la llista (vegeu llistaParcial). */
  const [demanada, setDemanada] = useState(null);
  const potOferir = ambPreparada && !notes.some((nota) => String(nota.id) === preparada.id);
  /* A totes les entrades de la navegació (idsDeNavegacio), i al final de les
     dades: en una carpeta amb notes s'obri la primera de sempre; en una de
     buida, esta. */
  const itemPreparadaBase = useMemo(() => {
    if (!potOferir) return null;
    const item = toWorkspaceNote(preparada.document, noteFolders);
    return {
      ...item,
      title: extractPlainText(preparada.document.title || '', Infinity) || TITOL_NOTA_PREPARADA,
      categoryIds: [...new Set([...item.categoryIds, ...idsDeNavegacio])]
    };
  }, [potOferir, preparada.document, noteFolders, idsDeNavegacio]);
  /* Revisió de P4 · Amb la llista a mitges (més de 50 notes en remot: cada
     pàgina arriba 'ready' i notesComplete és fals fins a l'última), la
     preparada no s'oferix a la reconciliació inicial. Pertany a totes les
     entrades: en una carpeta les notes de la qual encara no han arribat, el
     Workspace l'hauria triada en lloc d'esperar, l'hauria escrita a la URL i
     ja no canviaria en arribar la pàgina bona. Es queda si està FIXADA: la
     persona l'ha demanada (CREAR NOTA) o ja és a la URL. Mentre carrega o
     revalida el Workspace no reconcilia: es conserva, i la llista no
     parpelleja a cada refresc. */
  const llistaParcial = status === 'ready' && notesComplete === false;
  /* IDEA-61 (T0) · La nota que rep l'àmbit demanat per la URL quan esta no en
     porta cap: la preparada, fixada a la llista com amb CREAR NOTA. */
  const itemDAmbit = ambitDEntrada && itemPreparadaBase ? itemPreparadaBase.id : null;
  const fixada = demanada === preparada.id || enUrl.item === preparada.id || itemDAmbit != null;
  /* F4 (relleu 21) · Tampoc mentre la font de la carpeta d'entrada carrega. */
  const itemPreparada = itemPreparadaBase && ((!llistaParcial && !esperaCarpeta) || fixada) ? itemPreparadaBase : null;
  const contextPreparada = useMemo(
    () => ({ escriu: preparada.escriu, desa: preparada.desa, creacio: preparada.creacio, reintenta: preparada.reintenta }),
    [preparada.escriu, preparada.desa, preparada.creacio, preparada.reintenta]
  );
  /* IDEA-61 (T0) · Consumir l'àmbit: l'editor ja ha obert «On es publica?» (O4-CLAUDE-1: en línia). La URL
     es queda neta (sense ?ambit=) i, si no portava cap nota, amb la preparada
     que l'ha rebuda, perquè la selecció no depenga d'un àmbit que ja no és
     pendent. Estable (refs als valors vius): l'efecte de l'editor que el
     crida no es repetix per una funció nova. */
  const paramsVius = useRef(params);
  paramsVius.current = params;
  const setParamsViu = useRef(setParams);
  setParamsViu.current = setParams;
  const itemDAmbitViu = useRef(itemDAmbit);
  itemDAmbitViu.current = itemDAmbit;
  const consumixAmbit = useCallback(() => {
    setAmbitPendent(null);
    const actuals = paramsVius.current;
    const item = itemDAmbitViu.current;
    const ambNota = llegixSeleccio(actuals, CLAUS_URL).item != null;
    const fixaLaPreparada = !ambNota && item != null;
    if (actuals.get(CLAU_AMBIT) == null && !fixaLaPreparada) return;
    const nets = escriuSeleccio(actuals, fixaLaPreparada ? { item } : {}, CLAUS_URL);
    nets.delete(CLAU_AMBIT);
    setParamsViu.current(nets, { replace: true });
  }, []);
  const canalAmbit = useMemo(() => ({ pendent: ambitPendent, consumix: consumixAmbit }), [ambitPendent, consumixAmbit]);

  /* ── IDEA-59 / P1-72 (punt 0) · La Card tutorial «Bloc de notes» ─────────
     Sempre a NOTES (Tot): quan la llista ja és llesta i no porta la n1 (amb
     sessió les notes són les del servidor; o la llavor local s'ha esborrat),
     el Bloc hi posa la Card de lectura (notaTutorial.js). Mentre carrega no:
     en mode 'seed' la n1 de veres arriba amb la llista i no ha de canviar de
     peça davall de la persona. Una revalidació (la renovació de la sessió)
     conserva les dades i també la Card: no parpelleja. Al Snippet Curador, cap.
     T11-03 (D-M1) · En mode 'seed', si la persona ha retirat la n1 (arxiu,
     paperera o esborrat; la marca de l'àmbit), tampoc. Es llig a cada pintada,
     i només en 'seed' sense la n1: la marca naix just abans que la llista
     perda la n1. Per a tornar a posar-hi la Card, es lleva `&& !n1Retirada`. */
  const senseN1 = !portaLaNotaTutorial(notes);
  const n1Retirada = senseN1 && modeResolt === 'seed' && tutorialRetirada(scopeKey);
  const ambTutorial = !modeDesa && (status === 'ready' || status === 'revalidating') && senseN1 && !n1Retirada;
  const itemDeTutorial = useMemo(
    () => (ambTutorial ? itemTutorial(toWorkspaceNote(NOTA_TUTORIAL, noteFolders)) : null),
    [ambTutorial, noteFolders]
  );

  /* F1/F2 · El Workspace pregunta per la carpeta destí abans que la URL
     canviï. Només ajornem la preparada de reserva o una carpeta sense cap
     candidat mentre la seua font és pendent. Les notes/publicacions existents
     continuen elegibles. O2-T5 / P1-73 · La preparada només és reserva si
     no queda cap altra candidata visible en la carpeta (incloent descendents,
     consulta i etiquetes, que filtra el Workspace). CREAR NOTA, la URL i les
     tries manuals no passen per esta política; una preparada recordada d'una
     carpeta buida no ha de desplaçar una nota que hi ha arribat després. */
  const canAutoSelect = useCallback(({ categoryId, item, candidates = [] }) => {
    const esPreparada = (n) => Boolean(n && (n.id === preparada.id || n.data?.preparada === true));
    if (modeDesa || (item && !esPreparada(item))) return true;
    const font = fontDe(fontsDelMas, seccioDeCarpeta(categoryId));
    return !ESTATS_PENDENTS.has(font?.status)
      && (!item || !candidates.some((candidate) => !esPreparada(candidate)));
  }, [modeDesa, preparada.id, fontsDelMas]);

  const mirantTot = (categoriaActiva ?? enUrl.carpeta) === ALL_CATEGORY_ID;
  const clausSistemaEditables = useMemo(
    () => new Set(paginesSistema.map((p) => String(p.data?.item?.id ?? ''))),
    [paginesSistema]
  );
  const publicacionsSenseDuplicatTot = useMemo(() => {
    if (!esEntitatProjecte || !mirantTot || !clausSistemaEditables.size) return publicacions;
    return publicacions.filter((pub) => {
      if (pub.id === enUrl.item) return true;
      if (pub.data?.seccio === 'mur' && pub.data?.item?.isSystem === true) {
        return !clausSistemaEditables.has(String(pub.data.item.id));
      }
      return true;
    });
  }, [esEntitatProjecte, mirantTot, clausSistemaEditables, publicacions, enUrl.item]);

  const model = useMemo(() => {
    const notesMapejades = notes.map((note) => toWorkspaceNote(
      String(note.id) === preparada.id ? { ...note, ...preparada.camps } : note,
      noteFolders
    ));
    const elementsReals = [...notesMapejades, ...publicacionsSenseDuplicatTot];
    const mapaElementsPerCat = new Map();
    for (const item of elementsReals) {
      for (const cid of item.categoryIds || []) {
        let conjunt = mapaElementsPerCat.get(cid);
        if (!conjunt) {
          conjunt = new Set();
          mapaElementsPerCat.set(cid, conjunt);
        }
        conjunt.add(item.id);
      }
    }
    const recompteAmbDescendents = (opcioId, llistaOpcions) => {
      const vistos = new Set(mapaElementsPerCat.get(String(opcioId)) || []);
      const cua = [String(opcioId)];
      while (cua.length > 0) {
        const pare = cua.shift();
        for (const filla of llistaOpcions) {
          if (filla.parentId != null && String(filla.parentId) === pare) {
            const idFilla = String(filla.id);
            cua.push(idFilla);
            for (const itemId of mapaElementsPerCat.get(idFilla) || []) vistos.add(itemId);
          }
        }
      }
      return vistos.size;
    };
    const grupCarpetes = {
      id: 'folders',
      label: null,
      options: carpetes
        .map((folder, order) => {
          const count = modeDesa ? 0 : recompteAmbDescendents(folder.id, carpetes);
          return {
            id: folder.id,
            label: folder.nom,
            icon: iconaDeCarpeta(folder.id),
            order,
            parentId: folder.parentId,
            ...(count > 0 ? { count } : {}),
          };
        })
    };
    const categoriesAmbRecompte = allCategories.map((opcio) => {
      const count = recompteAmbDescendents(opcio.id, allCategories);
      return count > 0 ? { ...opcio, count } : opcio;
    });
    const etiquetesAmbRecompte = allTags.map((opcio) => {
      const count = mapaElementsPerCat.get(opcio.id)?.size || 0;
      return count > 0 ? { ...opcio, count } : opcio;
    });
    return {
      // En entrar, la primera carpeta (Mur) es pinta activa: la mateixa cara
      // que Wiki i Disseny (pla 260924_1710 §3.4).
      primeraCarpeta: carpetes[0] ? carpetes[0].id : undefined,
      status,
      error,
      /* F4 (bloquejant de Codex) · Sense publicació triada, ni carpeta
         d'entrada esperant la seua font, les notes de sempre. */
      itemsComplete: triaPublicacio || esperaCarpeta ? false : notesComplete,
      resolveItemId: triaPublicacio ? resolPublicacio : resolveNote,
      workspaceKey,
      canAutoSelect,
      /* P4 · CREAR NOTA es pinta sempre que la persona pot tindre notes, i
         l'espai de treball el desactiva mentre carrega (abans desapareixia). */
      refresh, canCreate: !calEntrar,
      /* T7C · Al snippet la navegació tria on arriba l'enllaç: només les
         carpetes. Categories i etiquetes es trien a la botonera. */
      navigationGroups: modeDesa ? [grupCarpetes] : [
        grupCarpetes,
        { id: 'categories', label: tradueix(t, TEXTOS_ESPAI_NOTES.categories), options: categoriesAmbRecompte },
        { id: 'tags', label: tradueix(t, TEXTOS_ESPAI_NOTES.etiquetes), options: etiquetesAmbRecompte }
      ],
      /* P4 · La nota preparada que acaba d'arribar a la llista porta damunt,
         en este render, el que s'hi ha escrit mentre es creava: l'editor (el
         mateix id, cap remuntatge) no rep mai un cos vell. */
      items: [
        ...notesMapejades,
        ...publicacionsSenseDuplicatTot,
        ...(conservada ? [conservada] : []),
        ...(itemDeTutorial ? [itemDeTutorial] : []),
        ...(itemPreparada ? [itemPreparada] : [])
      ]
    };
  }, [status, error, notesComplete, esperaCarpeta, triaPublicacio, resolveNote, resolPublicacio, workspaceKey, canAutoSelect, refresh, calEntrar, noteFolders, notes, carpetes, allCategories, allTags, publicacionsSenseDuplicatTot, conservada, modeDesa, preparada.id, preparada.camps, itemDeTutorial, itemPreparada, t]);

  /* T7C · La carpeta on arriba l'enllaç (la de la URL si és del Bloc; si
     no, la Safata d’Entrada) és la categoria activa del Workspace, i el
     detall no és cap nota. */
  const carpetaDesti = modeDesa ? carpetaDeDesa(params, carpetes) : null;
  const seleccioDesa = useMemo(() => ({ categoryId: carpetaDesti, itemId: null }), [carpetaDesti]);
  const renderDesa = useCallback(
    () => <SnippetCurador carpetes={carpetes} carpetaId={carpetaDesti} />,
    [carpetes, carpetaDesti]
  );
  /* F4 (relleu 21) · Mentre la carpeta d'entrada espera la seua font no hi ha
     cap element triat: el detall diu que carrega, o que ha fallat amb
     Reintentar (recarrega eixa font), no l'editor buit (que pinta la nota de
     benvinguda). El marcatge és el dels estats propis del detall. */
  /* Gauntlet 261016 (Bloc 3.9) · Sense la secció del peu: l'editor ja no
     llista el que l'actor té publicat (vegeu renderDetall). */
  const edicioDirectaUrl = plegadesUrl || Boolean(retornValid);
  const valorNotesAmbRetorn = useMemo(() => {
    if (!edicioDirectaUrl || !notesContextValue) return notesContextValue;
    return {
      ...notesContextValue,
      edicioDirecta: true,
      publishNote: async (...args) => {
        const resultat = await notesContextValue.publishNote(...args);
        if (resultat && retornValid && typeof navigate === 'function') {
          navigate(retornValid);
        }
        return resultat;
      }
    };
  }, [edicioDirectaUrl, notesContextValue, retornValid, navigate]);

  const renderDetallBloc = useCallback((props) => {
    if (!esperaCarpeta || props?.item) {
      const detall = renderDetall(props);
      return edicioDirectaUrl && props?.item?.kind !== 'publicacio'
        ? <ValorDeNotes value={valorNotesAmbRetorn}>{detall}</ValorDeNotes>
        : detall;
    }
    if (estatEntrada !== 'error') return <p role="status" className="sdp-paragraf-centrat">{tradueix(t, TEXTOS_DETALL_PENDENT.carregant)}</p>;
    /* L'espai inicial del fragment és un node de text; botó centrat (Llei 9) i diana >= 48px.
       v1.2.24 · costura R32.75 · R32.75 va llevar el fragment i, amb ell, l'espai:
       el text de l'avís quedava «…les dades.Reintentar». Entre dos blocs no es pinta. */
    return (
      <div role="alert" className="sdp-paragraf-centrat">
        <p>{tradueix(t, TEXTOS_DETALL_PENDENT.error)}</p>
        {typeof refrescaEntrada === 'function'
          ? (
            <> <div className="sdp-accions">
              <button type="button" className="sdp-boto sdp-boto--secundari" onClick={refrescaEntrada}>
                {tradueix(t, TEXTOS_DETALL_PENDENT.reintenta)}
              </button>
            </div></>
          )
          : null}
      </div>
    );
  }, [esperaCarpeta, estatEntrada, refrescaEntrada, t, edicioDirectaUrl, valorNotesAmbRetorn]);
  /* Gauntlet 261101 · X-C-notes (C-02) · La fitxa de cada element; la Card
     «Bloc de notes» sap si és l'entrada nua (CardDeLEntrada). */
  const renderFitxaBloc = useCallback((props) => renderNota({ ...props, entradaNua }), [entradaNua]);

  const handleSelectionChange = useCallback(({ categoryId, itemId }, meta) => {
    // push si és acció de l'usuari directa (per poder tirar enrere)
    const isPush = meta?.reason === 'user';
    /* T7C · Al snippet (mode compacte, cap nota per defecte):
       · una nota triada a la llista o al rail l'obri i ix del snippet amb
         push: Arrere hi torna, amb tota la tria, que és a la URL;
       · una carpeta triada és on arribarà l'enllaç: replace, perquè el
         snippet ocupe una sola entrada de l'historial. */
    if (modeDesa) {
      if (itemId != null) {
        if (isPush) setParams(paramsDeLaNota({ carpeta: categoryId ?? null, nota: itemId }), { replace: false });
        return;
      }
      if (categoryId == null || categoryId === ALL_CATEGORY_ID) return;
      const desti = escriuDesa(params, { carpeta: categoryId });
      if (desti.toString() !== params.toString()) setParams(desti, { replace: true });
      return;
    }
    // P4 · La nota preparada es crearà on és la persona.
    if (categoryId != null) setCategoriaActiva(String(categoryId));
    /* Correcció T1 · Si el sistema només reconcilia la carpeta d'una URL que
       no en porta cap (l'entrada de /notes, en tornar Arrere), la URL ja és
       completa: la nota diu la carpeta. No es reescriu, perquè el replace del
       router en memòria talla l'historial per davant i l'Avant es perdria. */
    const actual = llegixSeleccio(params, CLAUS_URL);
    const nomesReconciliaCarpeta = !isPush && actual.carpeta === null
      && itemId != null && String(itemId) === actual.item;
    const next = escriuSeleccio(params, {
      carpeta: nomesReconciliaCarpeta ? undefined : (categoryId ?? null),
      item: itemId ?? null
    }, CLAUS_URL);
    /* IDEA-61 / T-06 · La URL conserva l'àmbit fins que l'editor el
       consumix: una reconciliació o selecció pot precedir l'inici de sessió
       i el canal en memòria no sobreviu al remuntatge. consumixAmbit és
       l'únic camí que el retira quan el diàleg ja l'ha rebut. */
    if (next.toString() === params.toString()) return;

    setParams(next, { replace: !isPush });
  }, [params, setParams, modeDesa]);

  /* IDEA-59 / P1-72 (punt 0) · Ací hi havia l'efecte que, en entrar a /notes
     sense res, escrivia ?nota=n1 a la URL només si la n1 era a la llista (el
     mode 'seed'): amb sessió no hi és mai i l'entrada queia a «Mur» amb la
     nota preparada. Ara l'entrada nua es deriva a «Tot» amb la Card tutorial
     (enUrl, més amunt) en tots els modes. T7 (P9) · Un enllaç amb carpeta i
     sense nota continua obrint la primera nota d'eixa carpeta; T7C · al
     snippet no s'obri cap nota. */

  /* P4 (ordre del Mestre, 261003) · CREAR NOTA ja no crea res al servidor:
     obri la nota preparada («Nota sense títol») on és la persona. Es crea
     amb la primera cosa que s'hi escriu, amb l'entrada i els drets de
     basePreparada (T39, D15). Així un clic no deixa cap nota buida. */
  const { camps: campsPreparada, buidaEntrada: buidaPreparada } = preparada;
  const onCreate = useCallback(async ({ activeCategoryId } = {}) => {
    if (activeCategoryId != null) setCategoriaActiva(String(activeCategoryId));
    /* O4-CLAUDE-3 (D2-publicacio-5-verticals-01) · Una preparada sense res
       escrit perd l'entrada d'abans (la fitxa d'un ?ambit= consumit i la seua
       carpeta): naix on és ara la persona, amb el mateix id. */
    if (Object.keys(campsPreparada).length) buidaPreparada?.();
    // També amb la llista a mitges: demanar-la la fixa a la llista.
    if (itemPreparadaBase) setDemanada(itemPreparadaBase.id);
    return itemPreparadaBase;
  }, [itemPreparadaBase, campsPreparada, buidaPreparada]);

  /* ── Bloc 3.8 del Gauntlet (261016) · Emojis XL al Bloc ────────────────
     «Crear un accés directe a la capçalera de la columna NOTES (entre el
     títol NOTES i el botó [|<]) per obrir el catàleg d'emojis a mà mentre
     s'edita.» La icona (SmilePlus) i l'ordre «/» Emoji de l'editor obrin el
     mateix diàleg, amb la graella en mode cos (canalEmojis.js): si en obrir-lo
     la nota oberta es pot escriure, l'emoji triat s'hi escriu al cursor quan
     el diàleg ja s'ha tancat (el focus torna a l'editor); si no (cap nota,
     una de lectura, o el detall tapat del mestre-detall en estret), es copia
     dins del mateix clic (Safari 16 només ho deixa fer dins del gest) i el
     toast ho diu, ja fora del <dialog> modal. Al Snippet (mode desa) no hi
     ha ni la icona ni el diàleg.
     Desviació declarada · El requeriment nomena usePantallaCompleta, però
     les accions d'AppGridColumn no passen l'event ni l'id de l'obridor
     (renderActions): és un Dialeg de Pedra Seca, que ja torna el focus a
     qui l'ha obert. */
  const emojis = useCanalEmojisDelBloc();
  const textosDelsEmojis = useMemo(() => textosEmojis(t), [t]);
  const { showToast } = useToast();
  const emojiPendent = useRef(null);
  const accionsLlista = useMemo(() => (modeDesa ? undefined : [{
    id: 'emojis',
    etiqueta: textosDelsEmojis.etiqueta,
    icona: SmilePlus,
    onAcciona: emojis.canal.obri
  }]), [modeDesa, emojis.canal.obri, textosDelsEmojis.etiqueta]);
  const avisaDeLaCopia = useCallback((copia, glif) => {
    if (!copia) {
      showToast(textosDelsEmojis.senseCopia, 'error');
      return;
    }
    copia.then(() => showToast(textCopiat(glif, t), 'success'), () => showToast(textosDelsEmojis.noCopiat, 'error'));
  }, [showToast, textosDelsEmojis, t]);
  const { inserir: emojiAlCursor, tanca: tancaEmojis } = emojis;
  const triaEmojiDelCos = useCallback((glif) => {
    if (emojiAlCursor) {
      emojiPendent.current = glif;
      tancaEmojis();
      return;
    }
    const copia = copiaAlPortaretalls(glif);
    tancaEmojis();
    avisaDeLaCopia(copia, glif);
  }, [emojiAlCursor, tancaEmojis, avisaDeLaCopia]);
  /* Ja tancat (el Dialeg, fill, ha tornat el focus i, en un encastament, ha
     llevat l'inert dels germans): l'emoji, al cursor. Si l'editor ja no hi
     és, la còpia de reserva (fora del gest: un navegador la pot rebutjar, i
     el toast ho diu). */
  const { obert: emojisOberts, inserix: inserixEmoji } = emojis;
  useEffect(() => {
    const glif = emojiPendent.current;
    if (emojisOberts || glif == null) return;
    emojiPendent.current = null;
    if (!inserixEmoji(glif)) avisaDeLaCopia(copiaAlPortaretalls(glif), glif);
  }, [emojisOberts, inserixEmoji, avisaDeLaCopia]);

  /* T7C · El Bloc i el snippet són dues vistes del mateix esquelet: la clau
     el remunta en canviar de mode (columnes, selecció i detall de cada un).
     Al snippet no es crea cap nota buida, i el detall és una Pàgina
     Universal que fa scroll (sense la closca de l'editor).
     P4 · L'editor de la nota preparada escriu pel canal d'este context.
     Ordre del Mestre (261007, «cards de veritat») · Les targetes incrustades
     de les notes, en lectura i a l'editor, sincronitzades amb el seu
     original (SincronitzacioTargetes.jsx). */
  return (
    <NotaPreparadaContext.Provider value={contextPreparada}>
      <CanalEmojisContext.Provider value={modeDesa ? null : emojis.canal}>
      {/* IDEA-61 (T0) · El canal de l'àmbit (?ambit=) cap a l'editor; al Snippet, cap. */}
      <CanalAmbitContext.Provider value={modeDesa ? null : canalAmbit}>
      <ProveidorSincronitzacioTargetes>
      {/* IDEA-58: el Bloc hereta ↑ ↓ Home End i els rails del manejador comú. */}
      <UniversalWorkspace
        key={modeDesa ? 'desa' : (plegadesUrl ? 'bloc-plegades' : 'bloc')}
        model={model}
        initialSelection={modeDesa ? seleccioDesa : {
          categoryId: enUrl.carpeta ?? model.primeraCarpeta,
          /* IDEA-59 / P1-72 · L'entrada nua ja naix amb la Card triada: cap
             pintada intermèdia sense element. IDEA-61 · L'entrada amb ?ambit=
             i sense nota, amb la preparada. */
          ...(entradaNua ? { itemId: enUrl.item } : itemDAmbit != null ? { itemId: itemDAmbit } : (plegadesUrl && enUrl.item ? { itemId: enUrl.item } : {}))
        }}
        selection={modeDesa ? seleccioDesa : { categoryId: enUrl.carpeta ?? undefined, itemId: enUrl.item ?? itemDAmbit ?? undefined }}
        onSelectionChange={handleSelectionChange}
        compacte={modeDesa}
        {...(plegadesUrl ? { columnesInicials: COLUMNES_PLEGADES_EDICIO, forcaColumnesInicials: true } : null)}
        /* MD (ordre del Mestre, 261003) · En mòbil, primer les carpetes; amb
           una nota a la URL d'entrada, l'editor, tret que siga la que hi
           havia quan la persona va deixar el Bloc (les tries escriuen ?nota=
           soles): llavors, el nivell on era (nivellMestreDetall.js). Al
           snippet no s'aplica. IDEA-59 / P1-72 · La URL crua: l'entrada nua
           (la Card a «Tot», derivada) comença per les CARPETES. */
        mestreDetall={plegadesUrl && (enUrl.item ?? itemDAmbit) ? 'detall' : { clau: 'notes', element: urlCrua.item ?? itemDAmbit }}
        inclouDescendents={true}
        onCreate={modeDesa ? undefined : onCreate}
        onCreateError={informaError}
        ajustosEnDetall={!modeDesa}
        titolTornadaAjustos={tradueix(t, TEXTOS_ESPAI_NOTES.notes)}
        ajustosAddicionals={!modeDesa ? <PanellCategoritzacioNotes scopeKey={scopeKey} /> : null}
        sortable={true}
        labels={etiquetesEspai}
        icons={ICONES}
        tagFilter={false}
        collapsibleNavigation={false}
        renderItem={renderFitxaBloc}
        renderDetail={modeDesa ? renderDesa : renderDetallBloc}
        className="sdp-bloc"
        listClassName="sdp-bloc-list--notes"
        detailClassName={modeDesa ? '' : 'sdp-workspace-detail--editor'}
        accionsLlista={accionsLlista}
        /* Corrector del Gauntlet f4 (30-10-2026) · Ja no hi ha
           obridorALaLlista={false} (pla 261026_1615 §6): la decisió 4 del
           Mestre la va retirar de l'espai, que no passa per «mitja», i la
           capçalera de NOTES és la mateixa amb la prop o sense. */
      />
      </ProveidorSincronitzacioTargetes>
      </CanalAmbitContext.Provider>
      {/* Selector d'emojis com a subvista / pàgina dedicada de columna (PaginaEmojis),
          substituint la finestra flotant modal: accés fluid i net. */}
      {modeDesa ? null : (
        emojisOberts ? (
          <PaginaEmojis
            onTornar={tancaEmojis}
            onTria={triaEmojiDelCos}
            carregaCataleg={carregaCatalegEmojis}
            emojiAlCursor={emojiAlCursor}
            textNoReconegut={(glif) => textEmojiNoReconegut(glif, t)}
            titol={textosDelsEmojis.titol}
            descripcio={emojiAlCursor ? textosDelsEmojis.inserir : textosDelsEmojis.copiar}
          />
        ) : null
      )}
      </CanalEmojisContext.Provider>
    </NotaPreparadaContext.Provider>
  );
}

/** The full WP corpus and its review editor are outside the ordinary Notes
 * path and outside the application entry bundle. No note is auto-created. */
export default function NotesSection() {
  const [params] = useSearchParams();
  /* P1-22 (integradora R8) · El rètol de càrrega també passa pel traductor. */
  const t = useTraductorOpcional();
  const clau = params.get('importacioWp');
  return clau
    ? <Suspense fallback={<p role="status">{tradueix(t, ['section.notes.importacioWp.obrint', 'Obrint la revisió privada…'])}</p>}><ImportacioPaginaWpNotes key={clau} clau={clau} /></Suspense>
    : <NotesSectionBase />;
}
