import { UniversalCard } from './../PedraSeca';
import { resolveAsset } from '../../config/assetResolver';
import { COPYRIGHT_SDP, RUTA_CALENDARI, dataDElement, dataHoraDeBarra, insigniaDeCalendari, rutaCalendariDeLaData } from './editorial.js';
import { resolDretsElementAmbImatge } from '../../utils/atribucioImatgeSistema.js';
import { DEFAULT_AUTHOR } from './UniversalUtils.js';
import { esRutaInterna } from '../../config/objecteConnectable.js';
import { ofereixTraduir, planTraduccioPublicacio, propia } from './traduccio/planTraduccioPublicacio.js';
import { fontImatgePropia, fontVideoPropia } from '../../utils/sanitize.js';
import { usePastillaDelDia } from './barres/pastillaCalendari.js';
import { tradueix, useTraductorOpcional } from '../PedraSeca/hooks/useTraductorOpcional.js';
import { ETIQUETA_ESPECIAL_APLEC, pindolaEtiquetaComuna } from '../../data/taxonomia/fontUnicaTaxonomia.js';

export { insigniaDeCalendari };

/**
 * T5 (ordre del Mestre, 260930) · Les fonts de la pastilla d'un acte del
 * model d'esdeveniment (utils/esdeveniment.js), per als lectors
 * d'editorial.js (dataHoraDeBarra, dataDeDocument): el seu inici, un dia sol o
 * un dia amb hora. El Mur ordena les targetes pel mateix instant (MurSection).
 */
export const fontsDeLActe = ({ inici, totElDia }) => ({ publicat: totElDia ? inici.data : inici.dataHora });

/* Llei del Píxel · Una hora escrita al costat del dia que el model no sap
   llegir («19h», «10:00:00», «A les 19:00») es pinta tal qual, com abans: no
   s'inventa cap hora, però tampoc no se'n perd cap d'escrita. Per al calendari
   l'acte continua sent de tot el dia. Amb un `inici` al payload, mana el model. */
function horaEscrita(esdeveniment, item) {
  if (!esdeveniment.totElDia || item.inici != null || typeof item.time !== 'string') return '';
  return item.time.trim();
}

/* La pastilla d'un acte: el dia (i l'hora) del model, llegits en hora local
   amb el lector únic del Mur (editorial.js). Un dia sol no porta hora. Sense
   acte vàlid, la regla T51 de qualsevol element (dataDElement): la de
   publicació, mai com a dia de l'acte. Cap toISOString ni new
   Date('AAAA-MM-DD'), que es lligen en UTC. */
function dataDeLActe(esdeveniment, item) {
  if (!esdeveniment || item?.boinaDataPublicacio === true) return dataDElement(item);
  const data = dataHoraDeBarra(fontsDeLActe(esdeveniment));
  return { ...data, time: data.time || horaEscrita(esdeveniment, item) };
}

/* Onada 6 · La classe de l'etiqueta que porta a una pàgina: la píndola fa
   24px i l'enllaç de dins l'ompli i allarga la diana fins a --sdp-touch
   (components.css). Només la porten les etiquetes «Agenda» d'un acte (ací i
   al detall, elementDeSeccio.js): les etiquetes enllaçades d'altres targetes
   no canvien de píxels. */
const CLASSE_ETIQUETA_ENLLACADA = 'sp-card-label--enllac';

/**
 * Onada 6 (prompt 261009_0230, punt 1; pla de l'Onada 5, tasca 16: «El botó
 * "Agenda" de la targeta portarà a la data específica del Calendari») ·
 * L'etiqueta «Agenda» d'un acte porta al Calendari en el dia de l'acte (el de
 * la seua insígnia, `dia` 'AAAA-MM-DD'): la vista Mes amb el dia triat i les
 * seues targetes davall (editorial.js · rutaCalendariDeLaData). Sense dia (cap
 * acte vàlid), l'etiqueta de sempre, sense enllaç. Des del 261109 (P0-77 /
 * IDEA-208, R16-P), la pastilla de data de l'acte també porta al seu dia
 * (usePastillaDelDia); la d'una publicació continua portant al mes.
 */
/* v1.2.28 · C4 · IDEA-412 (ordre del Mestre, 261128_0013: «adeu a la dispersió Agenda / Esdeveniments /
   Calendari») · L'etiqueta de secció d'un acte diu «Calendari», el nom de la seua pàgina única (/calendari).
   Gauntlet · «en les 5 llengües»: amb el traductor de la interfície (`t`, opcional), el nom de la secció (nav.events:
   Calendario, Calendar, Egutegia); sense, la reserva en valencià. */
const ETIQUETA_CALENDARI = Object.freeze(['nav.events', 'Calendari']);
export function etiquetaAgendaDelDia(dia, t = null) {
  const ruta = rutaCalendariDeLaData(dia);
  const text = tradueix(t, ETIQUETA_CALENDARI);
  return ruta !== RUTA_CALENDARI
    ? { text, className: `sdp-badge-category ${CLASSE_ETIQUETA_ENLLACADA}`, href: ruta }
    : { text, className: 'sdp-badge-category' };
}

/**
 * T6 (ordre del Mestre, 261004, prompt 261004_0515 §5) · On porta la boina
 * d'un acte: la pàgina de qui signa (`deQuiSigna`, la ruta que en fa qui
 * pinta la targeta) o, si no se sap qui és, el sistema i la reserva «Sóc de
 * Poble» (sense nom propi) van al perfil de Sóc de Poble (DEFAULT_AUTHOR.href,
 * RUTA_PERFIL_PROJECTE de config/navigation.js; Onada 8, 261009: abans, la
 * pàgina del projecte). Un nom sense identitat coneguda no s'endevina: sense
 * enllaç.
 */
export function rutaDeLaBoinaDeLActe(item, deQuiSigna) {
  if (deQuiSigna) return deQuiSigna;
  const ambNomPropi = Boolean(item?.author_name || item?.author);
  return item?.isSystem || !ambNomPropi ? DEFAULT_AUTHOR.href : undefined;
}

/* T43 (ordre del Mestre, 260928) · `onConnect`: qui pinta la targeta hi passa
   el Connectar amb el descriptor de l'esdeveniment. Sense ell, el genèric.
   T63.2 · `objecte`: el mateix descriptor tipat ('esdeveniment'); Comentar
   obri el xat comú de l'acte (useAccions). Sense ell, el de la 'pagina'.
   T5 · `esdeveniment`: el model de l'acte (acteAEsdeveniment), que fa qui
   pinta la targeta (MurSection): components/ no importa de sections/.
   T6 · `authorHref`: la pàgina de qui signa (rutaDePerfilDAutor), que fa qui
   pinta la targeta pel mateix motiu: navigation.js arrossega la llavor.
   Decisió 3 del Mestre (261007, confirmada) · «Imatges externes al Mur:
   PROHIBIDES (PRIVACITAT).» La imatge i l'avatar d'un acte, com els d'una
   publicació (TargetaDelMur): el mode estricte (fontImatgePropia de
   utils/sanitize.js, cap servidor de tercers, tampoc els avatars OAuth) i
   sense referent (`imatgePrivada`). Una de fora no es demana: cap portada, i
   la silueta de sempre en lloc de l'avatar.
   Gauntlet 261016 (Bloc -1; ordre del Mestre: l'avatar de la persona pilot
   és «sempre» la seua foto, mai el logotip verd) · `authorName` i
   `authorAvatar`, opcionals: el nom i l'avatar de qui signa ja resolts per
   qui pinta la targeta (TargetaDelMur, amb signaturaDeQuiSigna de la llavor),
   pel mateix motiu que `authorHref`. Hi passen davant de les dades de
   l'acte. Sense elles, el DOM de sempre (Llei del Píxel).
   Revisió del Gauntlet 261017 (ID1, actes) · `authorAvatar` null, a
   propòsit: signa una persona i no té foto. Cap logotip de reserva al costat
   del seu nom (vegeu avatarUrl). components/ no llig qui signa (autorDe és de
   navigation.js): ho diu qui pinta la targeta (TargetaDelMur).
   Fase D (261020, tasca 2) · `ambModeracio` (false), explícita: «Més
   opcions» a la caputxa (UniversalCard). Sense, el DOM de sempre.
   R51 (P0-46 / IDEA-177; forat G1 de l'auditoria R11) · El Traduir de l'acte
   el decidix qui pinta la targeta (TargetaDelMur, amb el pla del contracte),
   com a la targeta d'una publicació: `showTranslate` (true per defecte, el
   de sempre), `translate` ('no' perquè el Traduir de la pàgina no n'envie
   cap text), `modeTraduccio` (el translation_mode, que UniversalCard torna a
   comprovar) i `avis` (l'avís d'una traducció mal configurada, al capdamunt
   del cos). Sense elles, el DOM de sempre. */
export function EventCard({ item, esdeveniment = null, onConnect, objecte, authorHref, authorName, authorAvatar, ambModeracio = false, enquadramentTargeta = null, showTranslate = true, translate, modeTraduccio, avis = null, plaTraduccio = null, avisTraduccio = null }) {
  // R56: standalone cards obey the declared mode; preserve R51 caller props.
  const pla = plaTraduccio ?? planTraduccioPublicacio(item, propia(item, 'source_language'));
  const potTraduir = showTranslate && ofereixTraduir(pla);
  const avisUnic = avisTraduccio ?? avis;
  const t = useTraductorOpcional();
  const data = dataDeLActe(esdeveniment, item);
  const insignia = insigniaDeCalendari(esdeveniment, data.dateTime, item);
  /* P0-77 / IDEA-208 (R16-P; ordre del Mestre, 261109 20:57) · La pastilla
     d'un acte porta al DIA que pinta (el de l'acte, del model) i no obri la
     targeta. Quan la boina porta la data de publicació
     (boinaDataPublicacio) o no hi ha model d'acte, la pastilla no diu el dia
     de l'acte: la del mes, com sempre. */
  const diaDeLActe = esdeveniment && item?.boinaDataPublicacio !== true && typeof data.dateTime === 'string'
    ? data.dateTime.slice(0, 10)
    : null;
  const alDia = usePastillaDelDia({ dia: diaDeLActe, time: data.time, date: data.date });

  // Use entradilla if available, then lead, then description (unless omitted for protagonist video cards)
  const entradilla = item.ometEntradillaTargeta === true
    ? null
    : (item.entradilla || item.lead || (item.description ? <p className="sp-card-text">{item.description}</p> : null));
  const bodyContent = avisUnic
    ? <>{avisUnic}{typeof entradilla === 'string' ? <p className="sp-card-text">{entradilla}</p> : entradilla}</>
    : entradilla;

  // Custom badges for event
  /* Onada 6 · «Agenda» porta al dia de l'acte al Calendari (el de la insígnia). */
  const pindolesReservaActe = [];
  const pindolaAgenda = etiquetaAgendaDelDia(insignia?.dateTime, t);
  if (pindolaAgenda) pindolesReservaActe.push(pindolaAgenda);
  if (item.id === 'aplec-2023' || item?.title?.toLowerCase().includes('aplec')) {
    pindolesReservaActe.push(pindolaEtiquetaComuna(ETIQUETA_ESPECIAL_APLEC, { idioma: pla?.llengua || 'ca', className: 'sdp-badge-category' }));
  }
  const labels = item.labels || pindolesReservaActe;

  return (
    <UniversalCard
      title={item.title || item.name}
      subtitle={item.subtitle}
      body={bodyContent}
      llenguaContingut={pla?.llengua || undefined}
      imageUrl={fontImatgePropia(resolveAsset((typeof item.image_url === 'string' ? item.image_url : null) || (typeof item.image === 'string' ? item.image : null) || ''))}
      imageAlt={item.imageAlt || item.title || item.name || ''}
      videoUrl={typeof item.video_url === 'string' && item.video_url.trim() ? fontVideoPropia(resolveAsset(item.video_url)) : undefined}
      imatgePrivada
      /* IDEA-42 (B7h, marató 261101_2143) · La targeta 16:9 amb el punt focal
         de l’autor: l’enquadrament ja net que passa TargetaDelMur
         (mapejadorSeccions · portadaDeLaPublicacio; components/ no el llig).
         Sense, la targeta de sempre. */
      formaMitja={enquadramentTargeta?.format}
      posicioMitja={enquadramentTargeta ?? undefined}
      author={authorName || item.author_name || item.author || "Sóc de Poble"}
      /* T6 · Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515):
         el sistema ja no porta a /pobles, i qui signa ja té enllaç. */
      authorHref={rutaDeLaBoinaDeLActe(item, authorHref)}
      /* Onada 8 (261009) · La reserva és l'avatar de Sóc de Poble (el PNG),
         no un literal: ja ve resolt i resolveAsset no el torna a tocar.
         Revisió del Gauntlet 261017 (ID1, actes) · `authorAvatar={null}` (qui
         pinta la targeta sap que signa una persona sense foto): cap reserva de
         la marca, la silueta, com al detall de l'acte. Sense la prop, com
         sempre. */
      avatarUrl={fontImatgePropia(resolveAsset((typeof authorAvatar === 'string' ? authorAvatar : null) || (typeof item.author_avatar === 'string' ? item.author_avatar : null) || (authorAvatar === null ? '' : DEFAULT_AUTHOR.avatarUrl)))}
      location={item.author_location || item.location || item.population || "La Torre de les Maçanes"}
      date={data.date}
      time={data.time}
      dateTime={data.dateTime}
      onDateTime={alDia.onClick || undefined}
      etiquetaData={alDia.onClick ? alDia.etiqueta : undefined}
      copyright={resolDretsElementAmbImatge(item, COPYRIGHT_SDP)}
      calendarBadge={insignia}
      labels={labels}
      /* Auditoria 261007 (B) · Defensa en profunditat: l'enllaç de tota la
         targeta només és una ruta de l'app (esRutaInterna). Un mainHref de
         fora (un payload escrit per PostgREST) navegava la pestanya de
         l'amfitrió; el de les pàgines de sistema ja és intern. */
      mainHref={esRutaInterna(item.mainHref) ? item.mainHref : `/events/${item.id}`}
      showPin={item.isAvis || false}
      hasFooter={true}
      showTranslate={potTraduir}
      translate={potTraduir ? translate : 'no'}
      modeTraduccio={modeTraduccio ?? propia(item, 'translation_mode')}
      showComment={true}
      showShare={true}
      showConnect={true}
      onConnect={onConnect}
      objecte={objecte}
      ambModeracio={ambModeracio}
    />
  );
}
