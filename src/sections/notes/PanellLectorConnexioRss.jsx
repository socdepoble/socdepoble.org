/**
 * PanellLectorConnexioRss.jsx — Sprint 5 v1.2.29 · IDEA-455.
 *
 * Marcador de Lectura Guardada (estil Lector RSS net) per a les publicacions
 * guardades des de `/connectar` dins `/notes` (`ConnexioDetall`) i utilitats
 * compartides de detecció i lectura ràpida a `/connectar`:
 *   1. L'obra original de l'autor roman 100 % de només lectura i immutable (cap
 *      editor TipTap, cap mutació de títol, d'autoria ni de cos de l'autor).
 *   2. Directiva de Dignitat Humana: mai no categoritza ni etiqueta un perfil
 *      de persona (`origen.objecte === 'persona'`).
 *   3. Privacitat RGPD (Decisions 261030 §7): marcat amb `data-sdp-privat="true"`,
 *      `translate="no"` i `data-sdp-no-locutar="true"`, i sense etiquetes `h1..h6`
 *      internes per no contaminar ni el Traductor extern ni l'Índex ni la Veu.
 *   4. Permet classificar el marcador amb Categories i Etiquetes personals
 *      connectades reactivament a `fontUnicaTaxonomia.js` (amb `categoriesPoble`
 *      i `etiquetesPoble`, i amb senyal gràfic `<Check>` C18 per a l'estat triat).
 *   5. Ofereix «Crear esborrany propi citant la font» només quan ni l'origen desat
 *      ni l'obra resolta en viu tenen els drets reservats (`©`).
 */
import { useId, useState } from 'react';
import { BookOpen, Check, FilePlus2, Tag } from 'lucide-react';
import { adoptaFullDiferit } from '../../config/fullDiferit.js';
import cssLectorRss from '../../css/diferit-lector-connexio-rss.css?inline';
import * as uiContextMod from '../../app/contexts/UIContext';
import { Boto, Camp, CampText } from '../../components/PedraSeca/index.js';
import { esConnexio, teDretsReservats } from '../../data/origenNota.js';
import { categoriesBase, etiquetesBase } from '../../data/personalitzacio.js';
import {
  afigCategoriaUsuari,
  afigEtiquetaUsuari,
  useFontUnicaTaxonomia,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { extractPlainText } from '../../utils/contentAdapter.js';
import { rutaVigentDePagina } from '../text/paginaDeText.js';
import { CARPETA_CONNECTATS } from './carpetes.js';
import { aHtml, rutaSegura } from './connexions.js';
import { htmlEsborranyCitantFont } from './esborranyCitantFontHtml.js';

export const adoptaEstilsLectorRss = (node) => {
  if (node) adoptaFullDiferit(node, 'lector-connexio-rss', cssLectorRss);
};

const TEXTOS_LECTOR_5L = Object.freeze({
  ca: Object.freeze({
    insigniaViu: 'Lectura guardada · Sincronitzada amb l’original',
    insigniaReserva: 'Lectura guardada · Còpia de reserva al teu lector',
    ajudaImmutable: 'Lliges la publicació en mode lector net: l’autoria i el text original es mantenen intactes.',
    classificacioResum: 'Classificació personal al teu lector',
    categoriesTitol: 'Categories del teu marcador',
    novaCategoria: 'Categoria personal nova',
    afegirCategoria: 'Afegir categoria',
    etiquetesTitol: 'Etiquetes del teu marcador',
    novaEtiqueta: 'Etiqueta personal nova',
    afegirEtiqueta: 'Afegir etiqueta',
    derivaTitol: 'Anotació personal separada',
    derivaAjuda: 'Si vols escriure les teues pròpies notes a partir d’esta lectura, es crearà un esborrany independent citant la font.',
    derivaBoto: 'Crear esborrany propi citant la font',
    derivaError: 'No s’ha pogut crear l’esborrany ara mateix. Torna-ho a provar més tard.',
    dretsReservatsNota: 'L’obra original declara tots els drets reservats (©): es conserva com a lectura guardada sense derivació d’esborrany.',
    esborranyPrefixTitol: 'Notes sobre:',
    esborranyCitaIntro: 'Esborrany personal creat a partir de la lectura guardada:',
    esborranyCitaAutor: 'Autoria original:',
    jaGuardadaTitol: 'Ja tens esta publicació al teu lector de guardats',
    jaGuardadaAjuda: 'Pots obrir directament la teua fitxa de lectura sense crear un marcador duplicat.',
    jaGuardadaBoto: 'Obrir al lector de guardats',
    vistaRapidaResum: 'Llegir ara en vista lector (sense eixir de Connectar)',
    anotacionsPropiesTitol: 'Les teues anotacions',
    anotacionsPropiesAjuda: 'Notes privades que havies escrit en esta connexió (només visibles per a tu).',
  }),
  es: Object.freeze({
    insigniaViu: 'Lectura guardada · Sincronizada con el original',
    insigniaReserva: 'Lectura guardada · Copia de respaldo en tu lector',
    ajudaImmutable: 'Lees la publicación en modo lector limpio: la autoría y el texto original permanecen intactos.',
    classificacioResum: 'Clasificación personal en tu lector',
    categoriesTitol: 'Categorías de tu marcador',
    novaCategoria: 'Nueva categoría personal',
    afegirCategoria: 'Añadir categoría',
    etiquetesTitol: 'Etiquetas de tu marcador',
    novaEtiqueta: 'Nueva etiqueta personal',
    afegirEtiqueta: 'Añadir etiqueta',
    derivaTitol: 'Anotación personal separada',
    derivaAjuda: 'Si quieres escribir tus propias notas a partir de esta lectura, se creará un borrador independiente citando la fuente.',
    derivaBoto: 'Crear borrador propio citando la fuente',
    derivaError: 'No se ha podido crear el borrador ahora mismo. Inténtalo más tarde.',
    dretsReservatsNota: 'La obra original declara todos los derechos reservados (©): se conserva como lectura guardada sin derivación de borrador.',
    esborranyPrefixTitol: 'Notas sobre:',
    esborranyCitaIntro: 'Borrador personal creado a partir de la lectura guardada:',
    esborranyCitaAutor: 'Autoría original:',
    jaGuardadaTitol: 'Ya tienes esta publicación en tu lector de guardados',
    jaGuardadaAjuda: 'Puedes abrir directamente tu ficha de lectura sin crear un marcador duplicado.',
    jaGuardadaBoto: 'Abrir en el lector de guardados',
    vistaRapidaResum: 'Leer ahora en vista lector (sin salir de Conectar)',
    anotacionsPropiesTitol: 'Tus anotaciones',
    anotacionsPropiesAjuda: 'Notas privadas que habías escrito en esta conexión (solo visibles para ti).',
  }),
  en: Object.freeze({
    insigniaViu: 'Saved reading · Synced with original',
    insigniaReserva: 'Saved reading · Cached copy in your reader',
    ajudaImmutable: 'You are reading in clean reader mode: the original authorship and text remain untouched.',
    classificacioResum: 'Personal classification in your reader',
    categoriesTitol: 'Your bookmark categories',
    novaCategoria: 'New personal category',
    afegirCategoria: 'Add category',
    etiquetesTitol: 'Your bookmark tags',
    novaEtiqueta: 'New personal tag',
    afegirEtiqueta: 'Add tag',
    derivaTitol: 'Separate personal draft',
    derivaAjuda: 'If you want to write your own notes from this reading, a separate draft citing the source will be created.',
    derivaBoto: 'Create personal draft citing source',
    derivaError: 'Could not create the draft right now. Please try again later.',
    dretsReservatsNota: 'The original work reserves all rights (©): kept as a saved reading without draft derivation.',
    esborranyPrefixTitol: 'Notes on:',
    esborranyCitaIntro: 'Personal draft created from saved reading:',
    esborranyCitaAutor: 'Original authorship:',
    jaGuardadaTitol: 'This post is already in your saved reader',
    jaGuardadaAjuda: 'You can open your saved reading entry directly without creating a duplicate bookmark.',
    jaGuardadaBoto: 'Open in saved reader',
    vistaRapidaResum: 'Read now in clean reader view (staying in Connect)',
    anotacionsPropiesTitol: 'Your personal notes',
    anotacionsPropiesAjuda: 'Private notes you previously wrote on this saved entry (visible only to you).',
  }),
  eu: Object.freeze({
    insigniaViu: 'Gordetako irakurketa · Jatorrizkoarekin sinkronizatua',
    insigniaReserva: 'Gordetako irakurketa · Ordezko kopia zure irakurgailuan',
    ajudaImmutable: 'Irakurgailu garbian ari zara irakurtzen: jatorrizko egiletza eta testua bere horretan mantentzen dira.',
    classificacioResum: 'Sailkapen pertsonala zure irakurgailuan',
    categoriesTitol: 'Zure laster-markaren kategoriak',
    novaCategoria: 'Kategoria pertsonal berria',
    afegirCategoria: 'Gehitu kategoria',
    etiquetesTitol: 'Zure laster-markaren etiketak',
    novaEtiqueta: 'Etiketa pertsonal berria',
    afegirEtiqueta: 'Gehitu etiketa',
    derivaTitol: 'Ohar pertsonal bereizia',
    derivaAjuda: 'Irakurketa honetatik zure oharrak idatzi nahi badituzu, zirriborro bereizi bat sortuko da iturria aipatuz.',
    derivaBoto: 'Sortu zirriborro propioa iturria aipatuz',
    derivaError: 'Ezin izan da zirriborroa sortu une honetan. Saiatu berriro geroago.',
    dretsReservatsNota: 'Jatorrizko lanak eskubide guztiak erreserbatzen ditu (©): gordetako irakurketa gisa gordetzen da.',
    esborranyPrefixTitol: 'Oharrak:',
    esborranyCitaIntro: 'Gordetako irakurketatik sortutako zirriborro pertsonala:',
    esborranyCitaAutor: 'Jatorrizko egiletza:',
    jaGuardadaTitol: 'Argitalpen hau dagoeneko zure irakurgailuan dago',
    jaGuardadaAjuda: 'Zure irakurketa-fitxa zuzenean ireki dezakezu bikoizturik sortu gabe.',
    jaGuardadaBoto: 'Ireki gordetakoen irakurgailuan',
    vistaRapidaResum: 'Irakurri orain irakurgailu ikuspegian (Konektatu utzi gabe)',
    anotacionsPropiesTitol: 'Zure oharrak',
    anotacionsPropiesAjuda: 'Lotura honetan aurrez idatzitako ohar pribatuak (zuk bakarrik ikus ditzakezu).',
  }),
  gl: Object.freeze({
    insigniaViu: 'Lectura gardada · Sincronizada co orixinal',
    insigniaReserva: 'Lectura gardada · Copia de reserva no teu lector',
    ajudaImmutable: 'Les a publicación en modo lector limpo: a autoría e o texto orixinal mantéñense intactos.',
    classificacioResum: 'Clasificación persoal no teu lector',
    categoriesTitol: 'Categorías do teu marcador',
    novaCategoria: 'Nova categoría persoal',
    afegirCategoria: 'Engadir categoría',
    etiquetesTitol: 'Etiquetas do teu marcador',
    novaEtiqueta: 'Nova etiqueta persoal',
    afegirEtiqueta: 'Engadir etiqueta',
    derivaTitol: 'Anotación persoal separada',
    derivaAjuda: 'Se queres escribir as túas propias notas a partir desta lectura, crearase un borrador independente citando a fonte.',
    derivaBoto: 'Crear borrador propio citando a fonte',
    derivaError: 'Non se puido crear o borrador agora mesmo. Téntao máis tarde.',
    dretsReservatsNota: 'A obra orixinal declara todos os dereitos reservados (©): consérvase como lectura gardada sen derivación de borrador.',
    esborranyPrefixTitol: 'Notas sobre:',
    esborranyCitaIntro: 'Borrador persoal creado a partir da lectura gardada:',
    esborranyCitaAutor: 'Autoría orixinal:',
    jaGuardadaTitol: 'Xa tes esta publicación no teu lector de gardados',
    jaGuardadaAjuda: 'Podes abrir directamente a túa ficha de lectura sen crear un marcador duplicado.',
    jaGuardadaBoto: 'Abrir no lector de gardados',
    vistaRapidaResum: 'Ler agora en vista lector (sen saír de Conectar)',
    anotacionsPropiesTitol: 'As túas anotacións',
    anotacionsPropiesAjuda: 'Notas privadas que escribiras nesta conexión (só visibles para ti).',
  }),
});

export function textosLectorRss5L(language = 'ca') {
  const base = String(language || 'ca').toLowerCase().split('-')[0];
  return Object.hasOwn(TEXTOS_LECTOR_5L, base) ? TEXTOS_LECTOR_5L[base] : TEXTOS_LECTOR_5L.ca;
}

export function normalitzaRutaInternaComparacio(ruta, objecte = '') {
  const segura = rutaSegura({ ruta });
  if (!segura) return '';
  const esPagina = !objecte || objecte === 'pagina';
  const vigent = esPagina ? rutaVigentDePagina(segura) : segura;
  const senseHash = vigent.split('#')[0];
  const tallQuery = senseHash.indexOf('?');
  const camiCru = tallQuery === -1 ? senseHash : senseHash.slice(0, tallQuery);
  const cerca = tallQuery === -1 ? '' : senseHash.slice(tallQuery);
  const camiNet = camiCru.replace(/\/+$/, '') || '/';
  return `${camiNet}${cerca}`;
}

/**
 * Busca si al Bloc de l'usuari ja hi ha una connexió guardada activa per al mateix destí.
 */
export function trobaConnexioGuardada(notes, origen) {
  if (!Array.isArray(notes) || !origen || typeof origen !== 'object') return null;
  const secObj = String(origen.sectionId || '').trim();
  const itemObj = String(origen.itemId || '').trim();
  const rutaObj = normalitzaRutaInternaComparacio(origen.ruta, origen.objecte);

  for (const n of notes) {
    if (!n || !n.id || !esConnexio(n)) continue;
    if (
      n.trashed
      || n.deletedAt
      || n.archived
      || n.estat === 'paperera'
      || n.estat === 'arxivada'
      || n.estat === 'arxiu'
      || n.folderId === 'f-paperera'
      || n.folderId === 'f-arxiu'
    ) {
      continue;
    }
    const origN = n.origen || {};
    const secN = String(origN.sectionId || '').trim();
    const itemN = String(origN.itemId || '').trim();
    if (secObj && itemObj && secN === secObj && itemN === itemObj) {
      return n;
    }
    const rutaN = normalitzaRutaInternaComparacio(origN.ruta, origN.objecte);
    if (rutaObj && rutaN && rutaObj === rutaN) {
      return n;
    }
  }
  return null;
}

/**
 * Construeix el payload d'un esborrany personal nou i independent (`origen: undefined`)
 * citant l'enllaç i l'autoria de la lectura guardada sense doble escapament d'entitats HTML.
 */
export function construeixEsborranyCitantFont({ nota, titolVisible, rutaOriginal, autorOriginal, idioma = 'ca' }) {
  const tx = textosLectorRss5L(idioma);
  const titolNotaPla = extractPlainText(nota?.title || '', Infinity).trim();
  const titolNet = String(titolVisible || nota?.origen?.titol || titolNotaPla || '').trim() || 'Lectura';
  const ruta = rutaSegura({ ruta: rutaOriginal || nota?.origen?.ruta });
  const autor = String(autorOriginal || nota?.origen?.autorNom || '').trim();
  const referenciaHtml = ruta
    ? `<a href="${aHtml(ruta)}">${aHtml(titolNet)}</a>`
    : `<strong>${aHtml(titolNet)}</strong>`;
  const blocAutor = autor ? ` (${aHtml(tx.esborranyCitaAutor)} ${aHtml(autor)})` : '';

  return {
    title: aHtml(`${tx.esborranyPrefixTitol} ${titolNet}`),
    content: htmlEsborranyCitantFont({ intro: aHtml(tx.esborranyCitaIntro), referenciaHtml, blocAutor }),
    folderId: nota?.folderId || CARPETA_CONNECTATS,
    categories: Array.isArray(nota?.categories) ? [...nota.categories] : [],
    tags: Array.isArray(nota?.tags) ? [...nota.tags] : [],
  };
}

const ambValorUnic = (llista, valor) => {
  const net = String(valor || '').trim();
  return !net || llista.includes(net) ? llista : [...llista, net];
};

function idiomaDesDAjuda(uiActions) {
  if (uiActions?.language) return uiActions.language;
  const t = uiActions?.t;
  if (typeof t === 'function') {
    const mostra = t('editorial.pobleNoIndicat', 'Poble no indicat');
    if (mostra === 'Pueblo no indicado') return 'es';
    if (mostra === 'Town not stated') return 'en';
    if (mostra === 'Herria adierazi gabe') return 'eu';
    if (mostra === 'Pobo non indicado') return 'gl';
  }
  return 'ca';
}

const useAccionsUIOpcional = 'useUIActionsOpcional' in uiContextMod
  ? uiContextMod.useUIActionsOpcional
  : uiContextMod.useUIActions;

function useLlenguaLectorOpcional() {
  const uiActions = useAccionsUIOpcional();
  return idiomaDesDAjuda(uiActions);
}

export function BlocAnotacionsPropiesConnexio({ titolPersonalitzat = '', children }) {
  const language = useLlenguaLectorOpcional();
  const tx = textosLectorRss5L(language);
  if (!titolPersonalitzat && !children) return null;
  return (
    <section
      ref={adoptaEstilsLectorRss}
      className="sdp-lector-rss sdp-lector-rss__anotacions"
      aria-label={tx.anotacionsPropiesTitol}
      data-sdp-privat="true"
      translate="no"
      data-sdp-no-locutar="true"
    >
      <p className="sdp-lector-rss__subtitol">{tx.anotacionsPropiesTitol}</p>
      <p className="sdp-lector-rss__ajuda">{tx.anotacionsPropiesAjuda}</p>
      {titolPersonalitzat ? (
        <p className="sdp-lector-rss__titol-propi"><strong>{titolPersonalitzat}</strong></p>
      ) : null}
      {children}
    </section>
  );
}

export function PanellLectorConnexioRss({
  nota,
  enViu = false,
  titolVisible = '',
  rutaOriginal = '',
  autorOriginal = '',
  dretsVius = '',
  personalitzacio = null,
  scopeKey = '',
  notes = null,
  setLocalNoteField = null,
  creaNota = null,
  canCreate = false,
  onNavegaNota = null,
}) {
  const language = useLlenguaLectorOpcional();
  const tx = textosLectorRss5L(language);
  const id = useId();
  const origen = nota?.origen || {};

  // Directiva de Dignitat Humana: una connexió a una persona mai es categoritza ni etiqueta
  const esPerfilPersona = origen.objecte === 'persona';

  const categoriesNota = Array.isArray(nota?.categories) ? nota.categories.filter(Boolean) : [];
  const etiquetesNota = Array.isArray(nota?.tags) ? nota.tags.filter(Boolean) : [];
  const payloadTaxonomiaPoble = personalitzacio?.taxonomia?.payload;
  const fontTaxonomia = useFontUnicaTaxonomia(scopeKey, {
    idioma: language,
    categoriesPoble: categoriesBase(payloadTaxonomiaPoble),
    etiquetesPoble: etiquetesBase(payloadTaxonomiaPoble),
    notes,
  });

  const [catInput, setCatInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [creantEsborrany, setCreantEsborrany] = useState(false);
  const [errorDeriva, setErrorDeriva] = useState('');

  if (esPerfilPersona) return null;

  const potClassificar = Boolean(nota?.id && typeof setLocalNoteField === 'function');
  const dretsReservats = teDretsReservats(origen) || teDretsReservats({ drets: dretsVius });
  const potCrearEsborrany = Boolean(typeof creaNota === 'function' && canCreate !== false);

  const categoriesDisponibles = [...new Set([...(fontTaxonomia.totesCategories || []), ...categoriesNota])];
  const etiquetesDisponibles = [...new Set([...(fontTaxonomia.totesEtiquetes || []), ...etiquetesNota])].filter(
    (e) => !categoriesDisponibles.includes(e)
  );

  const commutaCategoria = (cat) => {
    if (!potClassificar) return;
    const noves = categoriesNota.includes(cat)
      ? categoriesNota.filter((c) => c !== cat)
      : [...categoriesNota, cat];
    setLocalNoteField(nota.id, 'categories', noves);
  };

  const afigCategoria = () => {
    const net = catInput.trim();
    if (!net || !potClassificar) return;
    afigCategoriaUsuari(scopeKey, net);
    setLocalNoteField(nota.id, 'categories', ambValorUnic(categoriesNota, net));
    setCatInput('');
  };

  const commutaEtiqueta = (tag) => {
    if (!potClassificar) return;
    const noves = etiquetesNota.includes(tag)
      ? etiquetesNota.filter((tItem) => tItem !== tag)
      : [...etiquetesNota, tag];
    setLocalNoteField(nota.id, 'tags', noves);
  };

  const afigEtiqueta = () => {
    const net = tagInput.trim();
    if (!net || !potClassificar) return;
    afigEtiquetaUsuari(scopeKey, net);
    setLocalNoteField(nota.id, 'tags', ambValorUnic(etiquetesNota, net));
    setTagInput('');
  };

  const handleCrearEsborrany = async () => {
    if (!potCrearEsborrany || dretsReservats || creantEsborrany) return;
    setErrorDeriva('');
    setCreantEsborrany(true);
    try {
      const payload = construeixEsborranyCitantFont({
        nota,
        titolVisible,
        rutaOriginal,
        autorOriginal,
        idioma: language,
      });
      const creada = await creaNota(payload);
      if (creada?.id && typeof onNavegaNota === 'function') {
        onNavegaNota(`/notes?nota=${encodeURIComponent(creada.id)}`);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setErrorDeriva(tx.derivaError);
      }
    } finally {
      setCreantEsborrany(false);
    }
  };

  const totalXips = categoriesNota.length + etiquetesNota.length;

  return (
    <section
      ref={adoptaEstilsLectorRss}
      className="sdp-lector-rss"
      aria-labelledby={`${id}-estat`}
      data-testid="lector-connexio-rss"
      data-sdp-privat="true"
      data-sdp-no-locutar="true"
      translate="no"
    >
      <div className="sdp-lector-rss__cap">
        <p id={`${id}-estat`} className="sdp-lector-rss__estat">
          <BookOpen size={16} aria-hidden="true" focusable="false" />
          <span>{enViu ? tx.insigniaViu : tx.insigniaReserva}</span>
        </p>
      </div>
      <p className="sdp-lector-rss__ajuda">{tx.ajudaImmutable}</p>

      {totalXips > 0 ? (
        <ul className="sdp-lector-rss__pindoles-actives" aria-label={tx.classificacioResum}>
          {categoriesNota.map((c) => (
            <li key={`cat-${c}`} className="sdp-lector-rss__xip">{c}</li>
          ))}
          {etiquetesNota.map((tg) => (
            <li key={`tag-${tg}`} className="sdp-lector-rss__xip">{`#${tg}`}</li>
          ))}
        </ul>
      ) : null}

      {potClassificar || potCrearEsborrany ? (
        <details className="sdp-lector-rss__desplegable">
          <summary className="sdp-lector-rss__resum">
            <span>
              <Tag size={15} aria-hidden="true" focusable="false" />{' '}
              {tx.classificacioResum}
              {totalXips > 0 ? ` (${totalXips})` : ''}
            </span>
          </summary>
          <div className="sdp-lector-rss__cos">
            {potClassificar ? (
              <>
                <div className="sdp-lector-rss__grup" role="group" aria-labelledby={`${id}-grup-cat`}>
                  <p id={`${id}-grup-cat`} className="sdp-lector-rss__subtitol">{tx.categoriesTitol}</p>
                  <ul className="sdp-lector-rss__pindoles" aria-label={tx.categoriesTitol}>
                    {categoriesDisponibles.map((cat) => {
                      const triada = categoriesNota.includes(cat);
                      return (
                        <li key={cat}>
                          <button
                            type="button"
                            className="sdp-lector-rss__pindola"
                            aria-pressed={triada}
                            onClick={() => commutaCategoria(cat)}
                          >
                            {triada ? <Check size={16} aria-hidden="true" focusable="false" /> : null}
                            <span>{cat}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="sdp-lector-rss__entrada">
                    <Camp etiqueta={tx.novaCategoria}>
                      <CampText
                        value={catInput}
                        onChange={(e) => setCatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            afigCategoria();
                          }
                        }}
                      />
                    </Camp>
                    <Boto varietat="secundari" onClick={afigCategoria} disabled={!catInput.trim()}>
                      {tx.afegirCategoria}
                    </Boto>
                  </div>
                </div>

                <div className="sdp-lector-rss__grup" role="group" aria-labelledby={`${id}-grup-tag`}>
                  <p id={`${id}-grup-tag`} className="sdp-lector-rss__subtitol">{tx.etiquetesTitol}</p>
                  <ul className="sdp-lector-rss__pindoles" aria-label={tx.etiquetesTitol}>
                    {etiquetesDisponibles.map((tg) => {
                      const triada = etiquetesNota.includes(tg);
                      return (
                        <li key={tg}>
                          <button
                            type="button"
                            className="sdp-lector-rss__pindola"
                            aria-pressed={triada}
                            onClick={() => commutaEtiqueta(tg)}
                          >
                            {triada ? <Check size={16} aria-hidden="true" focusable="false" /> : null}
                            <span>{tg}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="sdp-lector-rss__entrada">
                    <Camp etiqueta={tx.novaEtiqueta}>
                      <CampText
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            afigEtiqueta();
                          }
                        }}
                      />
                    </Camp>
                    <Boto varietat="secundari" onClick={afigEtiqueta} disabled={!tagInput.trim()}>
                      {tx.afegirEtiqueta}
                    </Boto>
                  </div>
                </div>
              </>
            ) : null}

            {potCrearEsborrany ? (
              <div className="sdp-lector-rss__grup" role="group" aria-labelledby={`${id}-grup-deriva`}>
                <p id={`${id}-grup-deriva`} className="sdp-lector-rss__subtitol">{tx.derivaTitol}</p>
                {dretsReservats ? (
                  <p className="sdp-lector-rss__ajuda">{tx.dretsReservatsNota}</p>
                ) : (
                  <>
                    <p className="sdp-lector-rss__ajuda">{tx.derivaAjuda}</p>
                    <div className="sdp-lector-rss__accions">
                      <Boto
                        varietat="secundari"
                        icona={FilePlus2}
                        carregant={creantEsborrany}
                        onClick={handleCrearEsborrany}
                      >
                        {tx.derivaBoto}
                      </Boto>
                    </div>
                    {errorDeriva ? <p className="sdp-lector-rss__ajuda" role="status">{errorDeriva}</p> : null}
                  </>
                )}
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
    </section>
  );
}

export default PanellLectorConnexioRss;
