/**
 * datesModificacioPagines.js — IDEA-386 (Onada Nocturna v1.2.27 · G27-4),
 * reduït per l'integrador de Claude (Gauntlet cl27_3, K6 i decisió D6).
 *
 * La Barra Taronja d'una pàgina de Sistema diu la data i l'hora reals de la
 * pàgina: la de creació del seu copy (`page.date`) o, si és posterior, la de
 * la seua última modificació real (`updated_at` del contingut, o la revisió
 * humana desada a `sistema:<pageKey>` QUAN ES VEU a la pàgina pintada). Ho
 * pinta TextSection (paginaDeText.js); la portada de /disseny no pinta cap
 * revisió i es queda amb la data del seu copy (DesignSection.jsx).
 *
 * D6 · Retirats el registre DATES_MODIFICACIO_PAGINES i resolBarraFractal: les
 * marques «modificat/versió» no arribaven a cap pàgina, els `creat` del
 * registre contradeien PAGE_COPY i /dispositius hi rebia una hora sense font.
 * Sense cap font real, la barra queda buida: cap data s'inventa.
 *
 * Reesmena del revisor (grup «taxonomia-dates») · Abans es comptava l'instant
 * de desar de QUALSEVOL revisió amb camps. Una revisió que només tocava `tags`
 * o `mostrarAlMur` (revisaPaginaSistema no els aplica: la pàgina és la mateixa)
 * movia la barra a un instant que no es veu, i una que només triava
 * `publishDate` (revisaPaginaSistema l'aplica a `page.date`) tapava la data que
 * el Mestre havia triat. Ara només compta l'instant de desar quan la revisió
 * canvia, respecte de la pàgina sense revisar, un camp que es veu (títol,
 * subtítol, entradeta, cos, imatges, copyright o icona), i mai quan la revisió
 * tria una data de publicació: la data triada mana, com a HEAD.
 *
 * Qui solapa la revisió (TextSection i paginaDeRuta) té la base i la revisada
 * a la mà: marcaRevisioVisible apunta, per a la pàgina que lliurarà a pintar,
 * l'instant de desar si la revisió s'hi veu. dataRealPaginaSistema el llig per
 * la identitat d'eixa pàgina (WeakMap: no s'afig cap camp a la pàgina ni a
 * PAGE_COPY). Una pàgina sense revisar, o una còpia que en fa un altre
 * consumidor, no porta cap marca i pinta la data del seu copy.
 *
 * Sense React ni DOM.
 */
import { dataHoraDeBarra } from '../components/universal/editorial.js';
import { carregaMapa, normalitzaClau } from '../data/lectorRevisionsEditorials.js';

/* Els destins de revisaPaginaSistema que es veuen a la pàgina, sense `date`
   (publishDate): els de CLAUS_PAGINA_SISTEMA i `content`. */
const CAMPS_VISIBLES = Object.freeze(['title', 'subtitle', 'lead', 'html', 'content', 'image', 'logo_image', 'copyright', 'icon']);
const revisionsVisibles = new WeakMap();

/**
 * Apunta a `pintada` (la pàgina que es lliura a pintar: la revisada, o la que
 * en fa paginaPerAppNativa) l'instant de desar de la revisió `sistema:<pageKey>`
 * si esta canvia algun camp visible de `base` (la pàgina sense revisar). Torna
 * `pintada`. revisaPaginaSistema torna la mateixa base si no canvia res o si el
 * servidor ja ha superat la revisió: aleshores no s'apunta res.
 */
export function marcaRevisioVisible(pageKey, base, revisada, pintada = revisada) {
  if (!base || !revisada || base === revisada || !pintada || typeof pintada !== 'object') return pintada;
  try {
    const clau = normalitzaClau('sistema', pageKey);
    const entrada = clau ? carregaMapa().get(clau) : null;
    if (!entrada?.camps || typeof entrada.desadaEl !== 'string' || entrada.camps.publishDate) return pintada;
    if (CAMPS_VISIBLES.some((camp) => revisada[camp] !== base[camp])) revisionsVisibles.set(pintada, entrada.desadaEl);
  } catch {
    /* sense revisions llegibles: cap marca */
  }
  return pintada;
}

/**
 * `{ time, date, dateTime }` per a la Barra Taronja d'una pàgina de Sistema:
 * la creació del copy o, si és més recent, l'última modificació real.
 */
export function dataRealPaginaSistema(page = null) {
  return dataHoraDeBarra({
    creat: page?.date || null,
    modificat: [page?.updated_at, page?.updatedAt, page && typeof page === 'object' ? revisionsVisibles.get(page) : null].filter(Boolean)
  });
}
