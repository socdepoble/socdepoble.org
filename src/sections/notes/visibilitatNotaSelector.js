/** UI pura del selector de visibilitat: només les vistes ja diferides la necessiten. */
import { omple } from '../../config/moderacio.js';
import { __text as text, __textosVisibilitat as T, __textosRetirada as R, __parellMotiuPoble as PARELL_MOTIU_POBLE, avisDretsReservats } from './visibilitatNotaCore.js';

const parellVisibilitat = (nom, reserva) => Object.freeze([`section.notes.visibilitat.${nom}`, reserva]);

const PRIVADA_NOTA = parellVisibilitat('nota.privada.accio', 'Deixar-la privada');

const PARELLS_NOTA = Object.freeze({
  titol: parellVisibilitat('nota.titol', 'Qui pot vore esta nota?'),
  descripcio: parellVisibilitat('nota.descripcio', 'Mentre no la publiques, la nota és només teua. Publicar-la la porta al Mur de poble.'),
  llegenda: parellVisibilitat('nota.llegenda', 'Visibilitat de la nota'),
  publica: Object.freeze({
    etiqueta: parellVisibilitat('nota.publica.etiqueta', 'Publicada al Mur'),
    /* D1 Opció A (261112) · On ix; qui ho pot llegir ho afig
       ambLecturaPublica, el mateix per a la nota i per a la connexió. */
    explicacio: parellVisibilitat('nota.publica.explicacio', 'Ix al Mur de poble.'),
    accio: parellVisibilitat('nota.publica.accio', 'Publicar al Mur'),
    accioIgual: parellVisibilitat('nota.publica.accioIgual', 'Actualitzar al Mur'),
  }),
  /* T3 (261024_1800, P2-11) · Sense el jargó intern «MAS» (el mateix salfumant de /connectar):
     la persona veu «privada» i a qui, no el nom de la peça. */
  privada: Object.freeze({
    etiqueta: parellVisibilitat('nota.privada.etiqueta', 'Privada (només visible per a tu)'),
    explicacio: parellVisibilitat('nota.privada.explicacio', 'Amb el candau, només la veus tu al teu Bloc: escriu i prova el que vulgues.'),
    accio: PRIVADA_NOTA,
    accioIgual: PRIVADA_NOTA,
  }),
  irreversible: parellVisibilitat('nota.irreversible', 'Una vegada al Mur, encara no es pot retirar: la podràs actualitzar, però no tornar a fer privada.'),
  /* F03-UI · Només amb la retirada disponible (textosDe · retirable), en lloc d'`irreversible`. */
  reversible: parellVisibilitat('nota.reversible', 'Quan vulgues, la podràs retirar i tornarà a ser privada. Si després la tornes a publicar, ixirà com una publicació nova, amb un enllaç nou.'),
});

const PRIVADA_CONNEXIO = parellVisibilitat('connexio.privada.accio', 'Deixar-lo privat');

const PARELLS_CONNEXIO = Object.freeze({
  titol: parellVisibilitat('connexio.titol', 'Qui pot vore este contingut?'),
  /* IDEA-455 (v1.2.29) · Al lector de guardats l'obra original no s'edita; es
     llig, s'ordena per carpeta, se'n pot crear un esborrany propi citant la font
     i es pot compartir al Mur citant-ne l'origen i l'enllaç. */
  descripcio: parellVisibilitat('connexio.descripcioCita', 'És contingut d’altri: al teu lector el llegixes i el canvies de carpeta, o en pots crear un esborrany propi citant la font; compartir-lo el porta al teu Mur citant-ne l’origen i l’enllaç.'),
  llegenda: parellVisibilitat('connexio.llegenda', 'Visibilitat del contingut'),
  publica: Object.freeze({
    etiqueta: parellVisibilitat('connexio.publica.etiqueta', 'Compartit al teu Mur'),
    /* Poliment W3C · cosDeConnexioPerAlMur (connexions.js) sempre cita d'on
       ve i l'element, però l'autor només si l'origen el porta: una pàgina
       connectada no en té cap (objecteDePagina). */
    explicacio: parellVisibilitat('connexio.publica.explicacio', 'Ix al teu Mur citant-ne l’origen.'),
    /* Les mateixes claus que el botó de la tira del lector (ConnexioDetall.jsx). */
    accio: Object.freeze(['section.notes.connexio.mur.comparteix', 'Compartir al Mur']),
    accioIgual: Object.freeze(['section.notes.connexio.mur.actualitza', 'Actualitzar al Mur']),
  }),
  /* T3 (261024_1800, P2-11) · Com la nota, sense «MAS»: el contingut és privat i només el veus tu. */
  privada: Object.freeze({
    etiqueta: parellVisibilitat('connexio.privada.etiqueta', 'Privat (només visible per a tu)'),
    explicacio: parellVisibilitat('connexio.privada.explicacio', 'Amb el candau, només el veus tu, ordenat i etiquetat al teu Bloc.'),
    accio: PRIVADA_CONNEXIO,
    accioIgual: PRIVADA_CONNEXIO,
  }),
  irreversible: parellVisibilitat('connexio.irreversible', 'Una vegada al Mur, encara no es pot retirar: el podràs actualitzar, però no tornar a fer privat.'),
  reversible: parellVisibilitat('connexio.reversible', 'Quan vulgues, el podràs retirar i tornarà a ser privat. Si després el tornes a compartir, ixirà com una publicació nova, amb un enllaç nou.'),
});

const grupDe = (parells, t) => Object.freeze(Object.fromEntries(Object.entries(parells).map(([camp, parell]) => [camp, text(t, parell)])));

export const MUR_PUBLIC_FILTRAT = true;

export function textLecturaPublica(t = null, filtrat = MUR_PUBLIC_FILTRAT) {
  return text(t, filtrat ? T.versioPublica : T.lecturaPublica);
}

const ambLecturaPublica = (explicacio, t) => `${explicacio} ${textLecturaPublica(t)}`;

function textosDe(parells, t, retirable = false) {
  return Object.freeze({
    titol: text(t, parells.titol),
    descripcio: text(t, parells.descripcio),
    llegenda: text(t, parells.llegenda),
    publica: Object.freeze({ ...grupDe(parells.publica, t), explicacio: ambLecturaPublica(text(t, parells.publica.explicacio), t) }),
    privada: grupDe(parells.privada, t),
    reversible: retirable ? text(t, parells.reversible) : null,
    irreversible: retirable ? null : text(t, parells.irreversible),
    avisPublica: null,
  });
}

const NOTA = textosDe(PARELLS_NOTA, null);

const CONNEXIO = textosDe(PARELLS_CONNEXIO, null);

const NOTA_RETIRABLE = textosDe(PARELLS_NOTA, null, true);

const CONNEXIO_RETIRABLE = textosDe(PARELLS_CONNEXIO, null, true);

const ambDescripcioExterna = (textos, t) => Object.freeze({ ...textos, descripcio: text(t, T.externDescripcio) });

const EXTERN = ambDescripcioExterna(CONNEXIO, null);

const EXTERN_RETIRABLE = ambDescripcioExterna(CONNEXIO_RETIRABLE, null);

export function textosDeNota({ connexio = false, t = null, retirable = false } = {}) {
  if (typeof t !== 'function') {
    if (retirable) return connexio ? CONNEXIO_RETIRABLE : NOTA_RETIRABLE;
    return connexio ? CONNEXIO : NOTA;
  }
  return textosDe(connexio ? PARELLS_CONNEXIO : PARELLS_NOTA, t, Boolean(retirable));
}

export function textosExtern(t = null, { retirable = false } = {}) {
  if (typeof t === 'function') return ambDescripcioExterna(textosDeNota({ connexio: true, t, retirable }), t);
  return retirable ? EXTERN_RETIRABLE : EXTERN;
}

export function textosAmbDrets(textos, dretsReservats = false, t = null) {
  if (!dretsReservats || !textos) return textos;
  return Object.freeze({ ...textos, descripcio: `${textos.descripcio} ${avisDretsReservats(t)}` });
}

const PARELLS_EN_LINIA = Object.freeze({
  llegenda: parellVisibilitat('enLinia.llegenda', 'Visibilitat i publicació de la nota'),
  privadaEtiqueta: parellVisibilitat('enLinia.privada.etiqueta', '🔒 Esborrany privat (només per a tu)'),
  privadaExplicacio: parellVisibilitat('enLinia.privada.explicacio', 'Es desa automàticament al teu Bloc de notes i ningú més la pot vore.'),
  publicaEtiqueta: parellVisibilitat('enLinia.publica.etiqueta', '📣 Públic al Mur de poble'),
  publicaEtiquetaMercat: parellVisibilitat('enLinia.publica.etiquetaMercat', '📣 Públic al Mercat de poble'),
  publicaEtiquetaConnexio: parellVisibilitat('enLinia.publica.etiquetaConnexio', '📣 Compartit al Mur de poble'),
  publicaExplicacio: parellVisibilitat('enLinia.publica.explicacio', 'Es publica amb la teua signatura i ix al Mur de poble.'),
  /* honestedat_textos-10 (R21) · Una publicació del Mercat ix al Mercat, no al
     Mur: l'explicació i l'avís de no poder-la retirar ho diuen. */
  publicaExplicacioMercat: parellVisibilitat('enLinia.publica.explicacioMercat', 'Es publica amb la teua signatura i ix al Mercat de poble.'),
  irreversibleMercat: parellVisibilitat('enLinia.irreversibleMercat', 'Una vegada al Mercat, encara no es pot retirar: la podràs actualitzar, però no tornar a fer privada.'),
  publicaExplicacioConnexio: parellVisibilitat('enLinia.publica.explicacioConnexioCita', 'Es compartix al Mur citant-ne l’origen i l’enllaç.'),
  publicaAccioMercat: parellVisibilitat('enLinia.publica.accioMercat', 'Publicar al Mercat'),
  publicaAccioIgualMercat: parellVisibilitat('enLinia.publica.accioIgualMercat', 'Actualitzar al Mercat'),
  pobleEtiqueta: parellVisibilitat('enLinia.poble.etiqueta', 'Poble on es publica'),
  pobleAjuda: parellVisibilitat('enLinia.poble.ajuda', 'Tens més d’un poble vinculat al teu perfil. Tria a quin poble ix esta publicació.'),
  pobleTria: parellVisibilitat('enLinia.poble.tria', '— Tria el poble de la publicació —'),
  pobleIndeterminat: parellVisibilitat('enLinia.poble.indeterminat', 'No s’ha pogut verificar en quin poble es va publicar esta nota perquè la publicació queda fora de la finestra carregada. Tria explícitament el poble abans d’actualitzar-la.'),
  motiuPobleNoDeterminat: PARELL_MOTIU_POBLE,
  signatura: parellVisibilitat('enLinia.signatura', 'Publicaràs com a {nom}.'),
  estatPublicat: parellVisibilitat('enLinia.estatPublicat', 'Publicat'),
  veureAlMur: parellVisibilitat('enLinia.veureAlMur', 'Veure al Mur'),
  veureAlMercat: parellVisibilitat('enLinia.veureAlMercat', 'Veure al Mercat'),
  treballant: parellVisibilitat('enLinia.treballant', 'Publicant…'),
  recordatoriEsborrany: parellVisibilitat('enLinia.recordatoriEsborrany', 'Esta nota està en 🔒 Esborrany privat. Tria «{opcio}» abans de publicar-la.'),
});

export function signaturaEnLiniaDeNota(nom = '', t = null) {
  const net = String(nom ?? '').trim();
  return net ? omple(text(t, PARELLS_EN_LINIA.signatura), { nom: net }) : '';
}

export function textosEnLiniaDeNota({ connexio = false, extern = false, dretsReservats = false, seccio = 'mur', retirable = false, t = null } = {}) {
  const esCita = Boolean(connexio || extern);
  const esMercat = !esCita && seccio === 'mercat';
  const base = textosAmbDrets(extern ? textosExtern(t, { retirable }) : textosDeNota({ connexio: esCita, t, retirable }), dretsReservats, t);
  const etiquetaPublica = esCita
    ? text(t, PARELLS_EN_LINIA.publicaEtiquetaConnexio)
    : esMercat
      ? text(t, PARELLS_EN_LINIA.publicaEtiquetaMercat)
      : text(t, PARELLS_EN_LINIA.publicaEtiqueta);
  /* D1 Opció A (261112) · El panell de /notes diu també qui ho pot llegir. */
  const explicacioPublica = ambLecturaPublica(esCita
    ? text(t, PARELLS_EN_LINIA.publicaExplicacioConnexio)
    : text(t, esMercat ? PARELLS_EN_LINIA.publicaExplicacioMercat : PARELLS_EN_LINIA.publicaExplicacio), t);
  const accioPublica = esMercat ? text(t, PARELLS_EN_LINIA.publicaAccioMercat) : base.publica.accio;
  const accioIgualPublica = esMercat ? text(t, PARELLS_EN_LINIA.publicaAccioIgualMercat) : base.publica.accioIgual;
  return Object.freeze({
    llegenda: text(t, PARELLS_EN_LINIA.llegenda),
    privada: Object.freeze({
      etiqueta: text(t, PARELLS_EN_LINIA.privadaEtiqueta),
      explicacio: text(t, PARELLS_EN_LINIA.privadaExplicacio),
    }),
    publica: Object.freeze({
      etiqueta: etiquetaPublica,
      explicacio: explicacioPublica,
      accio: accioPublica,
      accioIgual: accioIgualPublica,
    }),
    poble: Object.freeze({
      etiqueta: text(t, PARELLS_EN_LINIA.pobleEtiqueta),
      ajuda: text(t, PARELLS_EN_LINIA.pobleAjuda),
      tria: text(t, PARELLS_EN_LINIA.pobleTria),
      indeterminat: text(t, PARELLS_EN_LINIA.pobleIndeterminat),
    }),
    irreversible: retirable ? null : (esMercat ? text(t, PARELLS_EN_LINIA.irreversibleMercat) : base.irreversible),
    reversible: base.reversible,
    retirada: retirable ? Object.freeze({ avis: text(t, esCita ? R.avisConnexio : (esMercat ? R.avisMercat : R.avis)), accio: text(t, esMercat ? R.accioMercat : R.accio), treballant: text(t, R.treballant), feta: text(t, R.feta) }) : null,
    avisDrets: dretsReservats ? avisDretsReservats(t) : null,
    estatPublicat: text(t, PARELLS_EN_LINIA.estatPublicat),
    veurePublicacio: text(t, esMercat ? PARELLS_EN_LINIA.veureAlMercat : PARELLS_EN_LINIA.veureAlMur),
    treballant: text(t, PARELLS_EN_LINIA.treballant),
    recordatoriEsborrany: omple(text(t, PARELLS_EN_LINIA.recordatoriEsborrany), { opcio: etiquetaPublica }),
  });
}
