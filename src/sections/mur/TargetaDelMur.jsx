import { llenguaDelCosLocalitzat } from '../text/llenguaDelCosLocalitzat.js';
import { clauDePaginaPublica } from '../../data/taxonomia/classificacioPaginesPubliques.js';
/**
 * TargetaDelMur.jsx — la targeta d'un element del Mur: un acte (EventCard) o
 * una publicació, un producte o una pàgina del sistema (UniversalCard).
 *
 * Ordre del Mestre, 261001 · La pàgina /calendari pinta les MATEIXES targetes
 * que el Mur. Abans esta peça vivia dins del bucle de MurSection; ara la
 * munten tots dos, i una targeta no pot canviar d'aspecte segons la pàgina
 * on ix. Llei del Píxel: el JSX és el de MurSection, sense cap canvi.
 *
 * `esdeveniment` · el model de l'acte (acteAEsdeveniment) que ja té qui pinta
 * la llista, o null: la pastilla i la insígnia d'un acte són les del model.
 *
 * Ordre del Mestre (261007) ·
 *  · «Comentaris = xat» · Comentar és el MATEIX a totes les targetes: el
 *    menú de dues vies d'UniversalCard (useAccions), «En privat» (el xat
 *    privat amb l'autor, Onada 8; sense autor, amb Sóc de Poble) i «En
 *    públic» (el xat públic de l'element, pel seu objecte). Cap gestor propi: derogat `onComentarSistema`, que a les
 *    targetes de sistema saltava la via pública.
 *  · L'acció gran de la targeta (accioDeLaTargeta de systemPages.js: «Anar
 *    al xat» a la targeta d'El Xat) va a la ranura `accio` d'UniversalCard,
 *    en lloc de les etiquetes; la resta de la targeta continua obrint la seua
 *    pàgina.
 *
 * Onada 10 (261010; pla 261010_1121; decisió del Mestre del 261010) · Les
 * targetes de la Consola i del Cervell perden el botó gran «Obrir…» (derogat
 * de l'Onada 8, 261009) i porten Categoria i Etiqueta, les `labels` de
 * PAGE_COPY: sense `accio`, UniversalCard ja pinta les etiquetes. El botó
 * continua a la seua pàgina (/page/consola i /page/cervell). Val igual al
 * Calendari i al peu «Ja publicat», que munten esta mateixa targeta.
 *
 * Decisió 3 del Mestre (261007, confirmada) · «Imatges externes al Mur:
 * PROHIBIDES (PRIVACITAT).» La imatge i l'avatar d'una publicació passen pel
 * MODE ESTRICTE (fontImatgePropia de utils/sanitize.js: el mateix origen, el
 * nostre servidor de mitjans i els recursos del paquet, data:image i
 * sdp-media://; cap servidor de tercers, tampoc els avatars de Google,
 * Facebook o GitHub) i es demanen sense referent (`imatgePrivada`
 * d'UniversalCard). Una imatge de fora no es demana: sense portada, la
 * targeta no en pinta cap, i sense avatar, la silueta de sempre
 * (sp-card-avatar--fallback). Els actes, igual (EventCard). La mateixa
 * targeta pinta /calendari i l'històric de l'actor (PublicacionsDeLActor).
 */
import { UniversalCard } from '../../components/PedraSeca';
import { resolDretsElementAmbImatge } from '../../utils/atribucioImatgeSistema.js';
import { PortaDePagina } from '../../components/PedraSeca/organismes/PortesTargeta.jsx';
import { EventCard } from '../../components/universal/EventCard';
import { useNavigate } from '../../app/contexts/RouterContext';
import { useUIActions } from '../../app/contexts/UIContext';
import { resolveAsset } from '../../config/assetResolver';
import {
  autorDe, esRutaInterna, getSectionItemPath, objecteDe, objecteDePagina, RUTA_PERFIL_PROJECTE, rutaConnectarObjecte, rutaDePerfilDAutor
} from '../../config/navigation';
import { COPYRIGHT_SDP, dataDElement } from '../../components/universal/editorial.js';
import { DEFAULT_AUTHOR } from '../../components/universal/UniversalUtils.js';
import { accioDeLaTargeta } from '../../config/systemPages.js';
import { fotoDeLaTargeta } from '../mercat/imatgesDeProducte.js';
import { preuInicialDelProducte } from '../mercat/variacionsDeProducte.js';
import { propsDeTargetaDeProducte } from '../mercat/targetaDeProducte.js';
import { formataEtiquetaHumana } from '../mercat/etiquetesMercat.js';
import { useCoreContent } from '../../app/contexts/CoreContentContext';
import { useEntitatDelProjecte } from '../../hooks/useEntitatDelProjecte.js';
import { fontImatgePropia, fontVideoPropia } from '../../utils/sanitize.js';
import { esMitjaOpac, fotoDelBucketPublic } from '../../utils/mitjaOpac.js';
import { signaturaDeQuiSigna } from '../../data/identitatsSeed.js';
import { portadaDeLaPublicacio } from '../../data/mapejadorSeccions.js';
import { TIPUS_ALERTA } from './alertesMunicipals.js';
import { arquetipDeLaData } from './arquetipDeData.js';
import { tradueix } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';
import { CLASSE_DE_LA_TARGETA, DistintiuAlertaMunicipal } from './AlertaMunicipal.jsx';
/* IDEA-61 (T0, prompt 261102_1532) · L'àmbit d'una fitxa del Flux Universal
   de Publicació (vehicle, treball, habitatge o mercat): la secció, la ruta
   del detall, les dues etiquetes (àmbit i estat) i el resum de la fitxa. Un
   element sense àmbit no rep res (Llei del Píxel). */
import { ambitDe, esFitxaDAmbit, etiquetesDAmbit, resumDeFitxa, rutaDAmbit } from '../../utils/publicacioUniversal.js';
import { localitzaCategoriesMares } from '../../data/taxonomia/taxonomiaCanonica.js';
import { labelsSistema } from '../../data/taxonomia/taxonomiaPublicacio.js';
import { projectaLabelsV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { idPaginaValidTaxonomia, projectaOverlayAPaginaDeSistema, useEstatUITaxonomia, useTaxonomiaPaginaOverlay } from '../taxonomia/useTaxonomiaPaginaOverlay.js';
import { localitzaPindolesDeSistema } from './pindolesDeSistema.js';
import { Alerta } from '../../components/PedraSeca/molecules/Alerta.jsx';
import { ofereixTraduir, planTraduccioPublicacio, propia } from '../../components/universal/traduccio/planTraduccioPublicacio.js';
import { textPlaSenseMarkdown } from '../../config/textPlaSenseMarkdown.js';

const OPCIONS_OVERLAY_TARGETA = Object.freeze({ recordaAbsencia: true });

/**
 * T6 (ordre del Mestre, 261004, prompt 261004_0515 §5) · On porta la boina
 * d'una publicació del Mur: la pàgina de qui signa (una persona o una
 * entitat, rutaDePerfilDAutor, que ja porta l'entitat pilot al seu perfil);
 * si no se sap qui és, una pàgina del sistema o una publicació signada amb la
 * reserva «Sóc de Poble» (sense nom propi) van al perfil de Sóc de Poble
 * (RUTA_PERFIL_PROJECTE; Onada 8, 261009: abans, la pàgina del projecte). Un
 * nom sense identitat coneguda no s'endevina: sense enllaç.
 */
export function rutaDeLaBoinaDelMur(item) {
  const deQuiSigna = rutaDePerfilDAutor(item);
  if (deQuiSigna) return deQuiSigna;
  if (item?._murPublic === true) return undefined;
  const ambNomPropi = Boolean(item?.author_name || item?.seller);
  return item?.isSystem || !ambNomPropi ? RUTA_PERFIL_PROJECTE : undefined;
}

/* T3.3 (marató nocturna 261101, carril B3) · `alertaMunicipal`: el tipus
   d'alerta ('alerta' | 'bandol_urgent') que qui pinta la llista JA ha
   comprovat (etiqueta i ajuntament que signa: alertesMunicipals.js ·
   alertaMunicipalDe, amb useAjuntamentsDelMur). La targeta no ho decidix: el
   MurSection és qui pregunta al directori. Sense la prop (el Calendari,
   l'històric de l'actor, el peu «Ja publicat»), el DOM de sempre. */
export function TargetaDelMur({ item: original, esdeveniment = null, alertaMunicipal = null, varietatPorta = 'secundari' }) {
  const { t, language = 'ca' } = useUIActions();
  /* Cadena R11, Loop 3 (L2-09) · Les categories mares (P0-40) es lligen en la
     llengua de la interfície, com a les pàgines (localitzaPagina). En
     valencià, o sense cap mare, l'element és el mateix objecte.
     C26-2 #9 (IDEA-365, 21:40, regla 3; 21:58, punt 1) · I les píndoles de Categoria de Sistema d'un element
     que les declara (categoriesSistema), amb labelsSistema: el text de la interfície i la ruta canònica, les
     mateixes que la seua UniversalPage (elementDeSeccio.js). Ho hereta l'acte (EventCard). */
  const clauSistemaV27 = original?.isSystem ? original.id : (original?.id === 'que-dinem' ? 'que-dinem' : null);
  const externalConfigTaxonomia = useEstatUITaxonomia()?.externalConfig ?? null;
  const idPaginaOverlay = original?.isSystem && original?.id ? idPaginaValidTaxonomia(`page/${original.id}`) : null;
  /* Gauntlet v1.2.30 UTMR-05 · Una targeta per pàgina de Sistema: l'absència d'overlay ja llegida no es torna
     a demanar al servidor en cada remuntatge del Mur (la Pàgina sí que la torna a llegir). */
  const overlayTaxonomia = useTaxonomiaPaginaOverlay(idPaginaOverlay, externalConfigTaxonomia, OPCIONS_OVERLAY_TARGETA);
  const etiquetesBase = localitzaPindolesDeSistema(localitzaCategoriesMares(original.labels, language), original.categoriesSistema, language);
  const etiquetesProjectades = projectaLabelsV27(etiquetesBase, { clauPagina: clauSistemaV27, idioma: language, item: original });
  const etiquetesDeLOverlay = overlayTaxonomia
    ? projectaOverlayAPaginaDeSistema(overlayTaxonomia, Array.isArray(etiquetesProjectades) ? etiquetesProjectades : [], language,
      llenguaDelCosLocalitzat(original, language, Boolean(clauDePaginaPublica(original) || clauDePaginaPublica(original, clauSistemaV27))))
    : null;
  const etiquetesLocals = etiquetesDeLOverlay?.length ? etiquetesDeLOverlay : etiquetesProjectades;
  const ambEtiquetes = etiquetesLocals === original.labels ? original : { ...original, labels: etiquetesLocals };
  /* R51 (P0-46 / IDEA-177; R51V-03) · Una publicació que porta translation_mode
     es pinta segons el pla del contracte (planTraduccioPublicacio.js): la
     revisada, el títol i el cos de la llengua de la interfície; un mode o una
     configuració invàlids, l'original amb un avís i sense Traduir. Sense mode,
     l'element de sempre. */
  const plaTraduccio = planTraduccioPublicacio(ambEtiquetes, language);
  const item = plaTraduccio?.element ?? ambEtiquetes;
  const navigate = useNavigate();
  /* C26-2 #1 (Gauntlet c13; IDEA-365, 21:58, punt 1) · Les fitxes de /pobles, per a l'última
     pastilla d'un producte (la que porta a /pobles/<slug>): la mateixa font que la Card del Mercat
     (TargetaDelMercat) i la UniversalPage (useElementDeSeccio). Fora del proveïdor, cap fitxa. */
  const { towns } = useCoreContent();
  /* T6 en remot · l'id de servidor de l'entitat pilot: quan arriba, la boina
     de les seues publicacions torna a pintar-se i porta al seu perfil. */
  useEntitatDelProjecte();
  /* IDEA-42 (B7h) · El punt focal de la targeta 16:9, tornat a coaccionar
     (portadaDeLaPublicacio és pura i idempotent): la llavor i app_content no
     passen pel mapejador. Sense enquadrament net, la targeta de sempre. */
  const { targeta: enquadrament } = portadaDeLaPublicacio(item);
  /* R51V-03 · Un translation_mode o una configuració de traducció invàlids:
     l'original, sense Traduir, i ho diu a la targeta (sense regió viva: una
     llista no anuncia cada targeta en pintar-se). Val per a l'acte i per a
     la publicació. */
  const errorDeTraduccio = plaTraduccio?.tipus === 'error' ? (
    <Alerta to="avis" viva={false}>
      {t('section.mur.traduccioR51Error', 'Esta publicació no té la traducció ben configurada: es mostra en la llengua original, sense traducció automàtica.')}
    </Alerta>
  ) : null;
  /* R51 (defensa en profunditat) · El mode declarat (propietat pròpia de
     dades, com el llig el pla) també va a UniversalCard, a l'acte i a la
     publicació: el torna a comprovar i el passa al motor (tradueixTot). */
  const modeTraduccio = propia(item, 'translation_mode');

  if (item.type === 'event') {
    /* T43 (ordre del Mestre, 260928) · el calendari també es connecta amb el seu
       descriptor; T63.2 · i Comentar obri el xat comú de l'acte.
       T5 · la pastilla i la insígnia, del model de l'acte (el mateix
       del Calendari i del filtre ?date=).
       T6 (261004) · la pàgina de qui signa l'acte, si se sap; la reserva i
       el sistema els resol EventCard (components/ no llig navigation.js).
       Gauntlet 261016 (Bloc -1; ordre del Mestre: «sempre la seua foto») ·
       El nom i l'avatar de la persona pilot, ja resolts (signaturaDeQuiSigna):
       EventCard no llig la llavor. Per a qualsevol altre autor, undefined, i
       l'acte es pinta com sempre.
       Revisió del Gauntlet 261017 (ID1, actes) · Derogat en part «com
       sempre»: una altra persona (autorDe) porta null, i EventCard no hi posa
       el logotip de reserva (DEFAULT_AUTHOR): la silueta, la mateixa del
       detall de l'acte (elementDeSeccio.js). L'avatar propi de l'acte
       (author_avatar), si en porta, el pinta EventCard com sempre. Una
       entitat o un acte sense signatura, undefined: el logotip de sempre. */
    const acte = objecteDe(item, 'events');
    const quiSignaLActe = signaturaDeQuiSigna(item);
    const signaPersonaLActe = autorDe(item)?.tipus === 'persona';
    return (
      <EventCard
        item={item}
        plaTraduccio={plaTraduccio}
        avisTraduccio={errorDeTraduccio}
        esdeveniment={esdeveniment}
        objecte={acte}
        authorHref={rutaDePerfilDAutor(item) || undefined}
        authorName={quiSignaLActe.nom}
        authorAvatar={quiSignaLActe.avatar ?? (signaPersonaLActe ? null : undefined)}
        onConnect={() => navigate(rutaConnectarObjecte(acte))}
        /* Fase D (261020, tasca 2) · «Més opcions»: denunciar i bloquejar. */
        ambModeracio
        /* IDEA-42 (B7h) · L'enquadrament net de la targeta de l'acte; EventCard
           el passarà a UniversalCard (formaMitja i posicioMitja) quan el seu
           carril l'accepte: fins llavors, la targeta de sempre. */
        enquadramentTargeta={enquadrament}
        /* R51 (P0-46; forats G1 i G1b de l'auditoria R11) · L'acte segueix
           el pla com la publicació: amb 'none', la revisada o un error, cap
           Traduir a la targeta, l'avís de l'error i translate="no" a
           l'article (el Traduir de la pàgina no n'envia cap text). Abans
           EventCard posava Traduir sempre. */
        showTranslate={ofereixTraduir(plaTraduccio)}
        translate={ofereixTraduir(plaTraduccio) ? undefined : 'no'}
        modeTraduccio={modeTraduccio}
        avis={errorDeTraduccio}
      />
    );
  }
  /* T51 · La pastilla de LECTURA amb el format i el lector únics
     (editorial.js · dataDElement), els mateixos del detall: el dia de
     l'acte, la data triada o la de creació. R51 (SPEC §2) · Cap edició
     (updated_at): el mateix instant editorial pel qual s'ordena la llista.
     Cap data inventada: sense cap font real, la targeta no porta pastilla
     (un deute de dades, no de pantalla). */
  const data = dataDElement(item);
  /* Lògica d'Usuari (T4, T5): l'autoria enllaça al perfil públic de qui
     signa, i Connectar s'emporta l'origen sencer cap al MAS.
     IDEA-61 (T0, prompt 261102_1532) · La secció és l'àmbit (ambitDe): per a
     un element sense àmbit, 'mercat' si és un producte i 'mur' per a la resta,
     exactament com abans; per a una fitxa vertical, el seu àmbit
     ('vehicle', 'treball' o 'habitatge'), que té detall propi (/vehicle/:id). */
  const seccio = ambitDe(item);
  const fitxaDAmbit = esFitxaDAmbit(item);
  /* T43 (D9) · els avisos del sistema també es connecten: són pàgines
     del sistema, amb la seua ruta, i no porten cap autor inventat.
     T63.2 · el mateix descriptor diu quin és el xat públic de Comentar
     (261007, la via «En públic»): el de la publicació, del producte o de la
     pàgina del sistema, si en té.
     C26-2 #4 (Gauntlet c13; IDEA-367, 23:06, punt 3) · La card d'un llibre dels Catàlegs («Què dinem?»: type
     'cataleg', fora de Sistema i signada per l'associació) també és una pàgina, la del seu lector
     (/page/receptes/que-dinem): Connectar i Comentar porten eixa pàgina, no una publicació /mur/<id> que no
     existix. mainHref no viatja mai en un payload (mapejadorSeccions.js el lleva): només el posa la llavor. */
  const esPaginaDeCataleg = !item.isSystem && item.type === 'cataleg'
    && esRutaInterna(item.mainHref) && item.mainHref.startsWith('/page/');
  const objecte = item.isSystem || esPaginaDeCataleg
    ? objecteDePagina({ titol: item.title || item.name, ruta: item.mainHref, id: item.id })
    : objecteDe(item, seccio);
  /* Ordre del Mestre (261007) · Una targeta de sistema porta la seua acció
     gran, si en té, en lloc de les etiquetes.
     Onada 10 (261010; pla 261010_1121; decisió del Mestre del 261010) · La
     de la TARGETA (accioDeLaTargeta), que hui només declara El Xat: la
     Consola i el Cervell tenen el botó a la seua pàgina, no ací. */
  const porta = item.isSystem ? accioDeLaTargeta(item.id, t) : null;
  /* Ordre del Mestre (261007) · La foto principal d'un producte és la mateixa
     a les tres superfícies (Mercat, Mur i pàgina): imatgesDeProducte, mai el
     logotip de qui ven. En remot, el mapejador posa el logotip a image_url
     quan el producte no porta image_url ni image, i el Mur el pintava davant
     de la foto. Sense cap foto pròpia, la reserva de sempre. */
  const imatge = item.image_url || item.image || item.images?.[0] || item.imageSrc || '';
  /* Gauntlet 261016 (Bloc -1; ordre del Mestre: «sempre la seua foto
     personal de perfil», mai el logotip verd) · Qui signa, amb el resolutor
     únic (signaturaDeQuiSigna): la persona pilot porta SEMPRE el seu nom i la
     seua foto, també sense avatar (abans queia a DEFAULT_AUTHOR, el quadrat
     verd) o amb el logotip a avatar_url. Qualsevol altre autor, els valors i
     les reserves de sempre.
     Revisió del Gauntlet 261017 (ID1; la mateixa ordre del Mestre i el
     relleu 3: una sessió de veres és UNA identitat a totes les superfícies) ·
     La reserva de la marca (DEFAULT_AUTHOR) només per a qui no signa com a
     persona: una publicació sense signatura, del sistema o d'una entitat.
     Una persona (autorDe) sense cap avatar ja no hi cau: null i la silueta
     de sempre, la mateixa de la targeta del Mercat (targetaDeProducte.js),
     del lector del MAS i de la barra taronja del detall (elementDeSeccio.js).
     Abans el quadrat verd signava al costat del seu nom.
     C26-2 #4 (P0-115, Llei d'Autoria de Dos Nivells) · Un llibre dels Catàlegs el signa la seua associació,
     no Sóc de Poble: sense avatar propi, null i la silueta, mai el logotip al costat del nom de l'associació. */
  const signaPersona = autorDe(item)?.tipus === 'persona';
  const signatura = signaturaDeQuiSigna(item, {
    nom: item.author_name || item.seller || (item._murPublic ? "Autoria no publicada" : "Sóc de Poble"),
    avatar: item.author_avatar || item.avatar_url || (signaPersona || item._murPublic || esPaginaDeCataleg ? null : DEFAULT_AUTHOR.avatarUrl)
  });
  /* P0-33 / IDEA-150 · IDEA-357 (v1.2.26) · IDEA-377 (v1.2.27): Entradeta i subtítol 1:1
     entre la Card del Mur i la seua UniversalPage (detailSectionMeta / elementDeSeccio). */
  const netMd = (v) => (typeof v === 'string' ? textPlaSenseMarkdown(v) : v);
  const textEntradilla = netMd(item.entradilla || item.lead || item.description);
  const cos = typeof textEntradilla === 'string' ? <p className="sp-card-text">{textEntradilla}</p> : textEntradilla;
  const subCandidat = textPlaSenseMarkdown(item.post_subtitle || item.subtitle);
  const subtitolDeReserva = subCandidat && subCandidat !== (typeof textEntradilla === 'string' ? textEntradilla : '') ? subCandidat : undefined;
  /* T3.3 · Una alerta municipal porta el distintiu (text visible i icona
     redundant, sense regió viva) al capdamunt del cos, davall del títol i
     del subtítol (qui salta per encapçalaments el troba en arribar), la
     vora del seu to i el text del distintiu com a descripció
     accessible de l'enllaç de la targeta. Mai una pàgina del sistema ni un
     producte; un tipus desconegut, res.
     Gauntlet 2 · 261101 (G2-B3-01; T7 · P1-22, WCAG 3.1.2) · La descripció
     diu el MATEIX text que el distintiu visible, en la llengua de la
     interfície (el parell de TIPUS_ALERTA); en valencià, el de sempre. */
  const alerta = !item.isSystem && seccio !== 'mercat' && Object.hasOwn(TIPUS_ALERTA, alertaMunicipal)
    ? TIPUS_ALERTA[alertaMunicipal] : null;
  /* IDEA-61 (T0, prompt 261102_1532) · Les etiquetes de sempre, tal qual (un
     element sense àmbit les rep byte a byte). Una fitxa d'àmbit porta
     davant les dues del contracte (l'àmbit i l'estat), calculades en pintar.
     Correcció L3-A6 · Darrere, les `labels` del payload si en porta; si no,
     les de reserva SENSE la primera (el type cru, 'vehicle', o «Mercat»:
     text sense t() i redundant amb l'etiqueta de l'àmbit), només les del
     Mercat que afigen informació (variants, categoria, etiqueta).
     C26-2 · IDEA-365 (21:40, regles 1 i 3; D3 de l'integrador) · Cap píndola amb un type intern: el type
     cru d'una publicació («feed», «post») ja no es pinta com a categoria (/categoria/feed, «no trobada»). Una
     publicació del Mur sense labels porta les seues Categories de Sistema (labelsSistema) o, si no en declara
     cap, Mur, el destí de sèrie de la secció (Llibre Mestre, línia 3804; publicacioSistema.js); i el
     recompte de variants no és taxonomia: text inert (`inerta`). La categoria i l'etiqueta del producte són
     taxonomia i continuen clicables. */
  const esProducte = item.type === 'market' || item.type === 'product';
  const destinsDeReserva = Array.isArray(item.categoriesSistema) ? labelsSistema(item.categoriesSistema, language) : [];
  const sistemaDeReserva = item.isSystem ? labelsSistema(['Sistema'], language).map(({ text, className }) => ({ text, className }))
    : esProducte ? labelsSistema(['Mercat'], language).map(({ text, className }) => ({ text, className }))
      : (destinsDeReserva.length ? destinsDeReserva : labelsSistema(['Mur'], language));
  const xipsMercatReserva = [];
  if (esProducte && item.variations?.length) {
    xipsMercatReserva.push({ text: `${item.variations.length} ${t('section.mercat.variations', 'variants')}`, className: 'sdp-badge-accent', inerta: true });
  }
  if (esProducte && item.category_slug) xipsMercatReserva.push({ text: formataEtiquetaHumana(item.category_slug, language), className: 'sdp-badge-category' });
  if (esProducte && item.tag) xipsMercatReserva.push({ text: formataEtiquetaHumana(item.tag, language), className: 'sdp-badge-tag' });
  const etiquetesDeSempre = item.labels || [...sistemaDeReserva, ...xipsMercatReserva];
  /* C26-2 #1 (Gauntlet c13) · IDEA-365 (21:40, regla 1; 21:58, punts 1 i 2) · Un producte del
     Mercat que també ix al Mur pinta ací EXACTAMENT les pastilles de la seua Card del Mercat i de
     la seua UniversalPage (propsDeTargetaDeProducte): els destins de sistema davant (Mur + Mercat,
     traduïts amb nomEstructural), la categoria i l'etiqueta humanes en la llengua de la
     interfície, el recompte de variants i el poble. Abans, la reserva amb els slugs crus
     («Mercat · 2 variants · roba · samarreta»), i amb C26-2 només «Mur · Mercat». Una fitxa
     d'àmbit conserva el seu contracte (IDEA-61). */
  const etiquetes = fitxaDAmbit
    ? [...etiquetesDAmbit(item, t), ...(Array.isArray(item.labels) ? item.labels : xipsMercatReserva)]
    : seccio === 'mercat' ? propsDeTargetaDeProducte(item, t, { towns, idioma: language }).labels : etiquetesDeSempre;
  /* IDEA-61 · El resum de la fitxa («Oferisc places · La Torre → Alcoi …»)
     fa de subtítol quan n'hi ha; sense àmbit, el subtítol de sempre. */
  const resum = fitxaDAmbit ? resumDeFitxa(item, t) : '';
  /* IDEA-61 · La ruta del detall d'una fitxa d'àmbit (/vehicle/<id>); la de
     sempre per a la resta. */
  const rutaDeSempre = getSectionItemPath(item.type === 'event' ? 'events' : ((item.type === 'market' || item.type === 'product') ? 'mercat' : (item.type === 'poble' ? 'pobles' : 'mur')), item.id);

  const territoriCard = objecte?.tipus === 'persona'
    ? undefined
    : elementsTerritorialsDe(item, towns);

  return (
    <UniversalCard
      className={alerta ? CLASSE_DE_LA_TARGETA[alerta.to] : undefined}
      descripcioAccessible={alerta ? tradueix(t, alerta.etiqueta) : undefined}
      title={item.title || item.name}
      /* T51 · l'emoticona que la nota porta al payload (icon); la
         targeta només la pinta si és un sol emoji. */
      emoticona={item.icon}
      subtitle={resum || subtitolDeReserva}
      body={alerta || errorDeTraduccio ? (
        <>
          {alerta ? <DistintiuAlertaMunicipal tipus={alerta.clau} /> : null}
          {errorDeTraduccio}
          {typeof cos === 'string' ? <p className="sp-card-text">{cos}</p> : cos}
        </>
      ) : cos}
      /* Decisió 3 (261007) · Només una imatge pròpia, resolta (la que es
         demanaria); una de fora, null: cap petició i cap portada. */
      imageUrl={fontImatgePropia(resolveAsset(seccio === 'mercat' ? fotoDeLaTargeta(item, imatge) : imatge))}
      videoUrl={typeof item.video_url === 'string' && item.video_url ? (fontVideoPropia(resolveAsset(item.video_url)) || undefined) : undefined}
      imageAlt={item.imageAlt || item.title || ''}
      imatgePrivada
      /* IDEA-42 (B7h) · La targeta 16:9 amb el punt focal de l'autor. */
      formaMitja={enquadrament?.format}
      posicioMitja={enquadrament ?? undefined}
      author={signatura.nom}
      /* T6 · Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515):
         el sistema ja no porta a /pobles, sinó a la pàgina de qui signa. */
      authorHref={rutaDeLaBoinaDelMur(item)}
      objecte={objecte}
      accio={porta ? <PortaDePagina porta={porta} varietat={varietatPorta} /> : null}
      onConnect={() => navigate(rutaConnectarObjecte(objecte))}
      /* Decisió 3 (261007) · L'avatar declarat, si és propi. Un de fora (un
         avatar de Google) no cau al logotip de Sóc de Poble, que signaria la
         publicació d'un veí amb la marca: null i la silueta de sempre.
         Onada 8 (261009) · Sense cap avatar, el de Sóc de Poble (el PNG).
         Revisió del Gauntlet 261017 (ID1) · Només si no signa cap persona
         (vegeu signaPersona, dalt).
         Revisió del Gauntlet 261017 (ID2) · Una referència opaca
         (sdp-media://, la foto de perfil pujada a l'app) passa tal qual:
         la resol el port (UniversalCard · useResolvedAsset), com a la barra
         taronja. Abans resolveAsset la convertia en '/sdp-media://…', un camí
         del mateix origen que no carregava res. Continua sent pròpia
         (Decisió 3: fontImatgePropia ja l'admetia).
         Revisió del Gauntlet 261017 (ID2, contrast) · Només la del bucket
         PÚBLIC (AVATAR_DEL_BUCKET_PUBLIC, la regla de fotoPublica a
         autoriaNota.js). Abans hi passava qualsevol referència opaca, també
         sdp-media://mitjans_privats/…, i el client de cada lector demanava al
         port que en signara una URL que només podia obrir la propietària.
         Qualsevol altra referència opaca, null: la silueta, cap petició ni
         cap «/sdp-media://…». La resta, el camí de sempre.
         Contrast final · La regla és la de utils/mitjaOpac.js
         (fotoDelBucketPublic): forma canònica, sense '..' cap al bucket privat. */
      avatarUrl={esMitjaOpac(signatura.avatar)
        ? fotoDelBucketPublic(signatura.avatar)
        : fontImatgePropia(resolveAsset(signatura.avatar))}
      location={item.author_location || item.population || (item._murPublic ? "Poble no indicat" : "La Torre de les Maçanes")}
      date={data.date}
      time={data.time}
      dateTime={data.dateTime}
      /* P0-77 / IDEA-208 (R16-P; ordre del Mestre, 261109 20:57) · Un avís
         efímer (busco gos, claus trobades, avís d'aigua, una fitxa
         d'Animalets d'animal perdut o trobat, una alerta municipal) porta la
         data com un <time> informatiu, sense clic: les seues accions són
         Comentar (el xat) i Compartir, al peu. Les etiquetes i la modalitat
         es lligen de l'original, no de les localitzades. La resta, la pastilla
         de sempre, cap al mes del Calendari. */
      onDateTime={arquetipDeLaData(original, { alertaMunicipal }) === 'efimer' ? false : undefined}
      /* T39 · els drets triats a la publicació (payload.copyright); el
         text de sèrie, només per a la llavor i les d'abans de T39. */
      copyright={item._murPublic && !item.copyright ? undefined : resolDretsElementAmbImatge(item, COPYRIGHT_SDP)}
      calendarBadge={null}
      /* v1.2.21 · L3-05 (Gauntlet R1 de la v1.2.20) · Un producte del Mercat porta al Mur el mateix
         preu que la seua targeta de /mercat i que la variant que obri el detall (preuInicialDelProducte,
         R32.36 lot 03): «15,00 €» en els dos llocs. Qualsevol altra publicació, el preu tal com ve. */
      price={seccio === 'mercat' ? preuInicialDelProducte(item) : item.price}
      labels={etiquetes}
      territori={territoriCard}
      /* Auditoria 261007 (B) · Defensa en profunditat: només una ruta de l'app
         (esRutaInterna). Un mainHref de fora en un payload escrit per PostgREST
         navegava la pestanya de l'amfitrió; les pàgines de sistema
         (targetesMur.js) ja porten rutes internes. */
      mainHref={(esRutaInterna(item.mainHref) ? item.mainHref : null) || (fitxaDAmbit ? rutaDAmbit(seccio, item.id) : rutaDeSempre)}
      showPin={item.isAvis}
      /* Fase D (261020, tasca 2) · «Més opcions» (denunciar i bloquejar) a
         tota publicació d'algú; mai a una pàgina del sistema. */
      ambModeracio={!item.isSystem}
      hasFooter={true}
      /* R51 (P0-46 / IDEA-177; R51V-03) · Traduir només amb el pla on_the_fly
         (o sense mode declarat): ni amb 'none', ni amb la revisada, ni amb un
         mode invàlid. Cap petició ix de la targeta.
         V2-01 · Ni de la pàgina: amb eixos tres plans, l'article porta
         translate="no" i el Traduir de la pàgina (PageFrame ·
         useTraduccioPagina · blocsTraduibles) no n'envia cap text al motor.
         UniversalCard va en un tros a banda, no a l'entrada (pressupost). */
      showTranslate={ofereixTraduir(plaTraduccio)}
      translate={ofereixTraduir(plaTraduccio) ? undefined : 'no'}
      modeTraduccio={modeTraduccio}
      showComment={true}
      showShare={true}
      showConnect={true}
    />
  );
}
