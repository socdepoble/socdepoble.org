/** Connexions privades i comparticions públiques. El lector privat conserva
 * l’origen; la publicació conserva l’enllaç i el text escrit, i elimina el
 * paràgraf de sistema que podia citar automàticament una identitat privada.
 * L’origen desat no acredita que el seu autor tinga un perfil públic. */
import { esRutaInterna, TIPUS_OBJECTE, tipusDeSeccio } from '../../config/objecteConnectable.js';
import { llevaEtiquetes } from '../../config/contentHelpers.js';

/** «des del Mur», «des de l'agenda»… Una secció desconeguda: «des de Sóc de Poble».
 * No es traduïx: va al cos persistent de la nota. Abans vivia a
 * connectar/abastConnexio.js, que el reexporta (Onada R22 · BOOT3: este mòdul
 * és a l'arrencada i aquell no hi ha de ser). */
const DES_DE = Object.freeze({
  mur: 'des del Mur',
  mercat: 'des del Mercat',
  events: 'des de l’agenda',
  pobles: 'des dels Pobles',
  multimedia: 'des de Multimèdia',
  notes: 'des del Bloc',
  perfil: 'des del directori',
  /* IDEA-61 (T0, prompt 261102_1532; L3-A3) · Les tres verticals del flux universal. */
  vehicle: 'des de Compartir cotxe',
  treball: 'des de Treball',
  habitatge: 'des d’Habitatge'
});
export const desDe = (seccio) => DES_DE[seccio] || 'des de Sóc de Poble';

/* Text pla → HTML que la closca pinta tal qual (el sanejador ho torna a passar).
   T71 · també el fa servir el contingut de fora (connectar/contingutExtern.js). */
export const aHtml = (text) => String(text ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

/** L'origen ve de dades desades: la ruta es torna a mirar abans d'enllaçar-la
 * (ací i al lector, ConnexioDetall). La ruta interna i segura, o ''. */
export const rutaSegura = (origen) => (esRutaInterna(origen?.ruta) ? origen.ruta : '');

/* Els objectes que són un perfil: qui el signa és el mateix perfil. */
const OBJECTES_PERFIL = new Set(['persona', 'entitat', 'grup', 'ia']);

/** T71 · Qui signa una connexió quan l'original no es resol: { nom, ruta } o
 * null. Un perfil (persona, entitat, grup, IA) el signa ell mateix, amb la
 * ruta de l'origen; si no, el nom que l'origen recorda. Sense cap dels dos,
 * ningú: mai «Sóc de Poble» ni el Foraster per defecte. `ruta` és la del
 * perfil quan se sap ací; si no, ''. */
export function signaturaDeCaiguda(origen) {
  const titol = String(origen?.titol ?? '').trim();
  if (OBJECTES_PERFIL.has(origen?.objecte) && titol) return { nom: titol, ruta: rutaSegura(origen) };
  const autor = String(origen?.autorNom ?? '').trim();
  return autor ? { nom: autor, ruta: '' } : null;
}

/**
 * T63.2 (doctrina del Mestre, 260928) · El descriptor de l'ORIGINAL d'una
 * connexió ({ tipus, id, titol, seccio, ruta, autor: null }), o null. És el
 * que el lector del MAS passa a Comentar: el xat comú de l'original, o el
 * directe si és una persona o una IA; mai res de la nota, que és privada. El
 * tipus és el que l'origen recorda (T43); en una connexió d'abans de T43, el
 * de la secció, amb la mateixa regla que ConnectarSection (origenDeLaConnexio).
 * Un contingut de fora (T71) no té Pàgina Universal: null.
 */
export function objecteDeConnexio(origen) {
  if (origen?.tipus !== 'connexio') return null;
  const seccio = String(origen.sectionId ?? '');
  const tipus = TIPUS_OBJECTE.includes(origen.objecte) ? origen.objecte
    : tipusDeSeccio(seccio) || (seccio === 'perfil' && OBJECTES_PERFIL.has(origen.autorTipus) ? origen.autorTipus : 'pagina');
  return {
    tipus,
    id: String(origen.itemId ?? ''),
    titol: String(origen.titol ?? ''),
    seccio,
    ruta: rutaSegura(origen),
    autor: null
  };
}

/* «des del Mercat de Sóc de Poble: <a>Samarreta</a>»: d'on ve, de qui és i
   l'element (enllaçat només si té ruta interna i segura). */
function presentacio(dades, publica = false) {
  const origen = dades || {};
  const qui = !publica && origen.autorNom ? ` de ${aHtml(origen.autorNom)}` : '';
  const titol = aHtml(publica && OBJECTES_PERFIL.has(origen.objecte) ? 'un perfil' : (origen.titol || origen.itemId || 'un element'));
  const ruta = rutaSegura(origen);
  const enllac = ruta ? `<a href="${aHtml(ruta)}">${titol}</a>` : `<strong>${titol}</strong>`;
  return `${desDe(origen.sectionId)}${qui}: ${enllac}`;
}

/** El cos de la nota: una presentació curta que enllaça l'element de veres.
 * El cos no parla a «el teu MAS» (si mai arribara a altres ulls, seria fals).
 * D1 (ordre del Mestre, 260930) · el verb és connectar, no guardar. */
export function contingutDeLaConnexio(origen) {
  return `<p>Element connectat ${presentacio(origen)}.</p><p>Connectat per a llegir-lo més tard.</p>`;
}

/* Les connexions d'abans de T54 porten al cos un segon paràgraf fix que
   prometia etiquetar-les i compartir-les des de l'editor. És una dada heretada
   (ConnectarSection el va escriure així) i no diu el que es pot fer al lector.
   La resta del cos (qui l'ha escrit, l'enllaç) es queda. */
const PARAGRAF_HERETAT = /<p>\s*Ordena(?:['’]|&#39;|&#x27;|&apos;)l a les teues carpetes[^<]*<\/p>/gi;
export const senseParagrafHeretat = (html) => String(html ?? '').replace(PARAGRAF_HERETAT, '');

/* D4 · Els paràgrafs fixos que el sistema escriu (o va escriure) al cos d'una
   connexió i que parlen a qui la té: al Mur no diuen res de veres. La resta
   del cos, siga del sistema o de la persona, es queda. */
const PARAGRAFS_PRIVATS = Object.freeze([
  PARAGRAF_HERETAT,
  /<p>\s*(?:Guardat|Connectat) per a llegir-lo més tard\.?\s*<\/p>/gi,
  /<p>\s*Guardat al teu MAS per a llegir-lo quan vulgues\.?\s*<\/p>/gi
]);
const senseParagrafsPrivats = (html) => PARAGRAFS_PRIVATS
  .reduce((cos, patro) => cos.replace(patro, ''), String(html ?? ''));

/* Els href d'un HTML: entre cometes dobles, simples o sense. L'editor pot
   reordenar atributs i afegir-ne (rel, target): es mira l'adreça, no el text. */
const HREF = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
/* Les entitats que un serialitzador posa dins d'un atribut. Una sola passada:
   «&amp;quot;» torna «&quot;», no «"». */
const ENTITATS = Object.freeze({
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>',
  '#38': '&', '#x26': '&', '#34': '"', '#x22': '"', '#39': "'", '#x27': "'"
});
const desentitza = (valor) => valor.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (sencera, nom) => ENTITATS[nom.toLowerCase()] ?? sencera);

/** Les adreces dels enllaços d'un HTML, amb les entitats desfetes una vegada. */
export function hrefsDe(html) {
  return [...String(html ?? '').matchAll(HREF)].map(([, doble, simple, nua]) => desentitza(doble ?? simple ?? nua ?? ''));
}

/** La presentació de l'original per al Mur: d'on ve, de qui és i l'enllaç.
 * Sense ruta de l'original, ho diu. */
export function cosDeConnexioPerAlMur(origen) {
  const avis = rutaSegura(origen) ? '' : '<p>Esta publicació no porta l’enllaç de l’original.</p>';
  return `<p>Compartit ${presentacio(origen, true)}.</p>${avis}`;
}

/* Converteix encapçalaments HTML h1..h6 d'anotacions privades a paràgrafs en negreta
   en temps lineal O(N), evitant que subtítols privats entren a l'Índex lateral
   (TableOfContentsDrawer) o dupliquen el títol principal de la pàgina. */
function degradaEncapcalamentsAnotacio(html) {
  let resultat = '';
  let cursor = 0;
  const text = String(html ?? '');
  const minuscules = text.toLowerCase();
  while (cursor < text.length) {
    const inici = minuscules.indexOf('<h', cursor);
    if (inici < 0) {
      resultat += text.slice(cursor);
      break;
    }
    const nivell = minuscules[inici + 2];
    const seguent = minuscules[inici + 3] ?? '';
    if (nivell >= '1' && nivell <= '6' && (seguent === '>' || /\s/.test(seguent))) {
      const fiObertura = text.indexOf('>', inici + 3);
      const tancament = `</h${nivell}>`;
      const posTancament = fiObertura >= 0 ? minuscules.indexOf(tancament, fiObertura + 1) : -1;
      if (fiObertura >= 0 && posTancament >= 0) {
        resultat += text.slice(cursor, inici);
        resultat += `<p><strong>${text.slice(fiObertura + 1, posTancament)}</strong></p>`;
        cursor = posTancament + tancament.length;
        continue;
      }
    }
    resultat += text.slice(cursor, inici + 2);
    cursor = inici + 2;
  }
  return resultat;
}

/** Extreu les anotacions pròpies escrites per l'usuari dins d'una connexió
 * d'abans d'IDEA-455 (sense els paràgrafs fixos de sistema ni la línia
 * inicial «Element connectat …»); torna '' si no n'hi ha cap. */
export function anotacionsPropiesDeConnexio(html) {
  let cos = senseParagrafsPrivats(html);
  const first = /^\s*<p(?:\s[^>]*)?>/i.exec(cos);
  if (first) {
    const end = cos.toLowerCase().indexOf('</p>', first[0].length);
    if (end >= 0 && /^Element connectat\s/i.test(llevaEtiquetes(cos.slice(first[0].length, end)).trim())) {
      cos = cos.slice(end + 4);
    }
  }
  const net = cos.trim();
  if (!net) return '';
  if (llevaEtiquetes(net).trim() || /<(?:img|hr|figure|video|audio|table)\b/i.test(net)) {
    return degradaEncapcalamentsAnotacio(net);
  }
  return '';
}

/** Cos públic d’una connexió: conserva la prosa escrita i l’enllaç a
 * l’original. Cap nom desat a origen.autorNom es torna a afegir d’ofici. */
export function cosDeConnexioEditadaPerAlMur(html, origen) {
  // El sanejador pot haver afegit atributs als enllaços antics. Reconeguem
  // el primer paràgraf de sistema pel prefix reservat; cap cerca de noms.
  let cos = senseParagrafsPrivats(html);
  const first = /^\s*<p(?:\s[^>]*)?>/i.exec(cos);
  if (first) {
    const end = cos.toLowerCase().indexOf('</p>', first[0].length);
    if (end >= 0 && /^Element connectat\s/i.test(llevaEtiquetes(cos.slice(first[0].length, end)).trim())) {
      cos = cos.slice(end + 4);
    }
  }
  const ruta = rutaSegura(origen);
  if (ruta && hrefsDe(cos).includes(ruta) && !OBJECTES_PERFIL.has(origen?.objecte)) return cos;
  return `${cos}${cosDeConnexioPerAlMur(origen)}`;
}
