/**
 * P5 · Onada 4 (PRD «Control amb targetes il·lustrades de doble acció»,
 * aprovat pel Mestre el 261003) · La taula de les targetes del Panell.
 *
 * ESMENA 261003 22:34 (directrius 261003_2234 i 261003_2245 del Mestre) ·
 *   · Títol, subtítol i entradilla de cada targeta són els literals de 2245 i
 *     es lligen de la seua pàgina (PAGE_COPY), que pinta la UniversalPage a
 *     /page/<clau>: una sola font.
 *   · Cada destí no nul és una ruta estàtica d'App o una d'eixes pàgines.
 *   · Publicar al Mur és /notes (D6); Saber-ne més, la pàgina de la targeta.
 *   · Mapa, Vehicle Compartit i Animalets: sense camí per a publicar i
 *     «EN OBRES» (W4-04).
 *   · La boina és l'entitat socdepoble i porta al seu xat corporatiu.
 *     Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515): la
 *     boina porta a la pàgina del projecte (T6); el xat és el de Comentar.
 *   · Cada clau de les portes té la seua entrada en les cinc llengües i, en
 *     valencià, és la reserva de la taula.
 *
 * W4-08 (261004) · El cens actual: les sis de 2245 i Treball i Habitatge, que
 * MarIA hi ha afegit a les posicions 7 i 8 (els seus textos i la seua data
 * són els de pageContent.js, 261004 01:10). Mapa, Vehicle Compartit i
 * Animalets porten ara la vinyeta del seu plugin; cap targeta fa servir la icona.
 * Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515, T8): cada
 * targeta porta la capçalera de la seua pàgina; Vehicle Compartit i
 * Animalets, la Nano de la pàgina, no la vinyeta.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { SISTEMA_CATEGORIES_12, labelsSistema } from '../../data/taxonomia/taxonomiaPublicacio.js';
import { rutaDePindola } from '../../components/PedraSeca/organismes/rutaDePindola.js';
import { SUPPORTED_LANGUAGES, createTranslator } from '../../config/i18n.js';
import { RUTA_PERFIL_PROJECTE, resolvePageSlugPath } from '../../config/navigation.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';
import { PAGE_COPY } from '../text/pageContent.js';
import { localitzaPagina } from '../text/pageContent.r10.js';
import { sanitizeHtml } from '../../utils/sanitize.js';
import fontApp from '../../app/App.jsx?raw';
import { FONT_DELS_DICCIONARIS as fontI18n } from '../../../tests/helpers/diccionaris.js';
import {
  AUTORIA_SOCDEPOBLE, DESTINS_CONTROL, TEXTOS_PORTES, contingutDe, destiDePagina, enObres, portesDe, rutaDePagina
} from './destinsControl.js';

/* Les rutes estàtiques de la taula d'App: sense paràmetres ni comodins, perquè
   «/:usuari» o «*» no facen passar per bona una ruta que no té secció. */
function rutesEstatiques() {
  const rutes = new Set();
  for (const m of fontApp.matchAll(/<Route\s+path="([^"]+)"/g)) {
    const ruta = m[1].replace(/^\//, '');
    if (!ruta.includes(':') && !ruta.includes('*')) rutes.add(ruta);
  }
  return rutes;
}
const camiDe = (ruta) => ruta.split('?')[0].replace(/^\//, '');
/* Una pàgina de /page/:slug que pinta PageDetailSection: una clau pròpia de
   PAGE_COPY sense ruta canònica (si en tinguera, redirigiria). */
const esPaginaServida = (ruta) => {
  const trobat = /^\/page\/([^/?#]+)$/.exec(ruta);
  if (!trobat || !fontApp.includes('<Route path="/page/:slug"')) return false;
  const clau = decodeURIComponent(trobat[1]);
  return Object.hasOwn(PAGE_COPY, clau) && resolvePageSlugPath(clau) === null;
};
const perId = Object.fromEntries(DESTINS_CONTROL.map((desti) => [desti.id, desti]));

/* Els textos de les targetes, literals del document 261003_2245. */
const TEXTOS_2245 = {
  mur: [
    'Publicar al Mur',
    'Comparteix pensaments, notícies o fotografies amb tot el veïnat.',
    'Tot el que escrigues al mur principal serà el cor de la plaça digital. Recorda que la teua opinió serà llegida per tota la comunitat; fes servir el sentit comú i respecta sempre la resta de persones que conviuen en aquesta xarxa.'
  ],
  mercat: [
    'Publicar al Mercat',
    'Dona una segona vida a les coses que ja no uses.',
    'Totes les transaccions i acords es fan de manera privada i directa entre els veïns. La plataforma no intervé en els pagaments ni es fa responsable dels intercanvis, funcionant únicament com un tauler d\'anuncis de proximitat.'
  ],
  calendari: [
    'Publicar al Calendari',
    'Anuncia esdeveniments, festes i reunions comunitàries.',
    'Tot esdeveniment publicat passarà a formar part de l\'agenda global del poble i podrà ser exportat a altres calendaris. Assegura\'t de tindre els permisos necessaris per a convocar o promocionar l\'activitat abans de penjar-la.'
  ],
  /* Derogat per l'ordre del Mestre del Gauntlet 261016 (pla 261016_0015, §0.1.3:
     EXIF íntegre per defecte, amb opt-out): l'entradilla del Mapa ja no és la de
     2245, sinó la de pageContent.js. Títol, subtítol i data no canvien.
     v1.2.23 · IDEA-331 (ordre del Mestre 261123) · REAPUNTADA A POSTA: el control
     ja no és la casella «Conserva la ubicació i la data de la foto», sinó
     l'interruptor d'un toc «Amaga el lloc» (CasellaExif, DialegEnquadrament.jsx).
     v1.2.23 · L2-05 (Gauntlet R1) · REAPUNTADA A POSTA: una foto que només porta la data, o amb un lloc que no es
     pot conservar, encara ensenya la casella d'abans (CasellaExif · teInterruptorDeLloc), i l'entradilla ho diu. */
  mapa: [
    'Publicar al Mapa',
    'Si tens coses que vols geolocalitzar, este és el lloc.',
    'Per defecte, les fotos que puges conserven la ubicació i la data en què es van fer, per a situar el patrimoni del poble al mapa; abans de publicar-les, les pots llevar d\'un sol toc amb «Amaga el lloc» (si la foto només porta la data, o el lloc no es pot conservar, desmarcant «Conserva la ubicació i la data de la foto»). Les imatges que enganxes dins del text es netegen sempre. Publicar al mapa vol dir acceptar que la teua foto es podrà localitzar públicament des d\'altres pàgines i pobles.'
  ],
  vehicle: [
    'Vehicle Compartit',
    'Aprofita els seients buits i estalvia en els trajectes.',
    'La publicació de trajectes implica compartir horaris i rutes habituals de manera pública. Els acords de despeses es faran fora de l\'aplicació, sota la responsabilitat exclusiva de conductor i passatgers.'
  ],
  animalets: [
    'Animalets',
    'Troba, adopta o avisa sobre els animals del poble.',
    'Les dades de contacte que faces públiques per a trobar un animal perdut seran visibles per a tothom. Utilitza la xarxa amb responsabilitat per a garantir el benestar dels animals i respectar la privacitat del veïnat.'
  ]
};

/* W4-08 · Les dues targetes que MarIA ha afegit (pageContent.js, 261004
   01:10). Van a part: no són literals del document 2245. */
const TEXTOS_261004 = {
  treball: [
    'Treball',
    'Ofertes de feina i recerca de professionals al poble.',
    'Un espai per a connectar qui busca faena amb qui en té per a oferir. Recorda que l\'acord laboral s\'ha de tancar en persona.'
  ],
  habitatge: [
    'Habitatge',
    'Lloguer i compravenda de cases i pisos al poble.',
    'Facilitem la informació d\'habitatges disponibles per a atraure nova gent o ajudar a qui ja hi viu.'
  ]
};
const TEXTOS = { ...TEXTOS_2245, ...TEXTOS_261004 };

/* La data de cada targeta i de la seua pàgina: [hora, dia, dateTime]. */
const DATA_2245 = ['22:45', '03/10/26', '2026-10-03T22:45:00+02:00'];
const DATA_261004 = ['01:10', '04/10/26', '2026-10-04T01:10:00+02:00'];
const dataDe = (id) => (Object.hasOwn(TEXTOS_261004, id) ? DATA_261004 : DATA_2245);

/* El cos de cada pàgina: els H5 i les negretes, en ordre. */
/* Onada 6 (261103, prompt 261102_1532; ordre del Mestre de les negretes
   d'escaneig) · Cada paràgraf porta les negretes del contracte de densitat
   (6–8 si té 40 paraules o més), en sintagmes curts. Només canvia la llista
   de negretes de cada pàgina; els H5, els paràgrafs i el text, tal com eren. */
const COS_2245 = {
  mur: [
    ['La plaça major en obert', 'Com publicar pas a pas, sense por', 'Exigència de respecte', 'Contingut persistent'],
    [
      'Mur principal',
      'plaça del poble',
      'collita',
      'fotografia de la nevada',
      'donar els bons dies',
      'conversa oberta i propera',
      'connectats cada dia',
      'cap por',
      '«Publicar al Mur»',
      'estudi d\'escriptura',
      'lletra gran',
      'afegir fotos',
      'desa l\'esborrany tot sol',
      'quan ho confirmes',
      'nom i cognoms',
      'to constructiu i respectuós',
      'baralles tòxiques',
      'xarxes socials corporatives',
      'cara a cara',
      'porta del forn',
      'fora del mur',
      'Pensa amb estima',
      'l\'arxiu històric',
      'memòria viva',
      'contingut de valor',
      'receptes de les iaies',
      'ajuda mútua',
      'històries xicotetes'
    ]
  ],
  mercat: [
    ['Molt més que vendre', 'Com posar un anunci i parlar pel Xat', 'Acords entre persones', 'Responsabilitat comunitària'],
    [
      'Mercat del poble',
      'donar una segona vida',
      'intercanviar eines',
      'fruita i verdura',
      'mobles de segona mà',
      'economia circular',
      'suport mutu entre veïns',
      'fotografia ben clara',
      'títol senzill',
      'quin estat',
      'vens, el canvies o el regales',
      'escriure\'t directament pel Xat',
      'cap número de targeta',
      'dada bancària',
      'no trobaràs passarel·les',
      'cap comissió ni intermediari',
      'tauler d\'anuncis digital',
      'proximitat',
      'café al bar',
      'porta del Mas',
      'donant-vos la mà',
      'descripcions honestes',
      'tractes justos',
      'no fa d\'intermediària',
      'cobraments',
      'trellat',
      'paraula donada',
      'bona fe'
    ]
  ],
  calendari: [
    ['L\'agenda que ens unix', 'Visibilitat i difusió', 'Convocatòries legítimes'],
    [
      'festa major',
      'comunitat de regants',
      'calendari comunitari',
      'pols del poble',
      'lletra clara',
      'ningú',
      'gent gran',
      'es quede fora',
      'dia, hora i lloc',
      'pública',
      'tota la xarxa',
      'apuntar-s\'hi',
      'guardar-se la cita',
      'sense dependre',
      'cartells de paper',
      'T\'agafem la paraula',
      'informació és real',
      'tens l\'autoritat',
      'avisaràs si canvia l\'hora',
      'neta d\'anuncis enganyosos',
      'fiar-se de les dates'
    ]
  ],
  /* Gauntlet 261016 (§0.1.3) · La negreta del segon paràgraf diu ara que la foto
     conserva l'EXIF; els tres H5 i els tres paràgrafs continuen sent els de 2245.
     v1.2.23 · IDEA-331 (ordre del Mestre 261123) · La negreta del control és ara
     «Amaga el lloc», l'interruptor d'un toc.
     v1.2.23 · L2-05 (Gauntlet R1) · I, darrere, la de la casella que encara es veu amb una foto que només porta
     la data o amb un lloc que no es pot conservar. */
  mapa: [
    ['Un espai per a situar-nos al territori', 'La privacitat sempre per davant', 'Visibilitat oberta'],
    [
      'mapa de la comarca',
      'camins, fonts, assuts',
      'llocs d\'interès',
      'camí tallat',
      'troballa patrimonial',
      'punt de trobada',
      'petjada digital',
      'informació sensible',
      't\'ho diu',
      'les conserva dins de la foto',
      'mapa del patrimoni',
      'llevar d\'un sol toc',
      '«Amaga el lloc»',
      '«Conserva la ubicació i la data de la foto»',
      'dins del text es netegen sempre',
      'fixar un punt',
      'visible i geolocalitzable',
      'altres pàgines connectades',
      'prudència i estima',
      'evitant',
      'domicilis privats',
      'cuidar el nostre terme'
    ]
  ],
  vehicle: [
    ['Moviment eficient i solidari', 'Privacitat en les rutes', 'Sense intermediaris'],
    [
      'metge, a l\'hospital',
      'no té cotxe',
      'oferir els seients buits',
      'veí de confiança',
      'més companyia',
      'més estalvi',
      'menys fum',
      'mostrar públicament',
      'rutina de desplaçaments',
      'només el poble d\'eixida',
      'destí',
      'hora aproximada',
      'punt exacte de recollida',
      'missatge privat',
      'no cobrem cap taxa ni comissió',
      'Repartir les despeses',
      'convidar a un café',
      'acord privat',
      'fer comboi',
      'enfortir els llaços'
    ]
  ],
  animalets: [
    ['Una xarxa de rescat i adopció', 'Avisos d\'emergència', 'Compromís amb la fauna'],
    [
      'benestar animal',
      'ajuda ràpida',
      'perdut el teu gos',
      'animalet desorientat',
      'ventrada en adopció',
      'punt de trobada',
      'mobilitzar tota la comunitat',
      'el temps és or',
      'crear una alerta',
      'foto clara',
      'últim lloc',
      'de manera immediata',
      'telèfon o contacte',
      'visible públicament',
      'Xat de Sóc de Poble',
      'convivència respectuosa',
      'éssers vius',
      'adopcions responsables',
      'sense cap ànim de lucre',
      'cura ètica',
      'respecte als animals',
      'qualitat humana'
    ]
  ]
};
/* W4-08 · El cos de les dues pàgines de MarIA: un H5, negretes estratègiques i un paràgraf. */
const COS_261004 = {
  treball: [
    ['Connectem talent local'],
    [
      'feina digna',
      'professionals d\'ofici',
      'campanya agrícola',
      'obrer, electricista, fontaner o cuidadora',
      'sense eixir del poble',
      'sense intermediaris',
      'acord directe'
    ]
  ],
  habitatge: [
    ['Obrir portes tancades'],
    [
      'poble viu',
      'propietaris',
      'cases o pisos tancats',
      'lloguer o compra directa',
      'confiança veïnal',
      'sense comissions'
    ]
  ]
};
const COS = { ...COS_2245, ...COS_261004 };
const PARAGRAFS = (id) => {
  if (Object.hasOwn(COS_261004, id)) return 1;
  if (id === 'mur' || id === 'mercat') return 4;
  return 3;
};

describe('destinsControl · les targetes i on porta cada porta', () => {
  test('huit destins, en l’ordre de la graella, sense cap repetit, cadascun amb la seua pàgina', () => {
    expect(DESTINS_CONTROL.map((desti) => desti.id)).toEqual(['mur', 'mercat', 'calendari', 'mapa', 'vehicle', 'animalets', 'treball', 'habitatge']);
    expect(DESTINS_CONTROL.map((desti) => desti.pagina)).toEqual([
      'publicar_mur', 'publicar_mercat', 'publicar_calendari', 'publicar_mapa', 'vehicle_compartit', 'animalets', 'treball', 'habitatge'
    ]);
    expect(new Set(DESTINS_CONTROL.map((desti) => desti.id)).size).toBe(DESTINS_CONTROL.length);
    expect(Object.isFrozen(DESTINS_CONTROL)).toBe(true);
  });

  /* PRD §2 corregit · De les 16 accions, 9 tenien destí: Publicar al Mur i
     els huit Saber-ne més.
     IDEA-61 (T0, prompt 261102_1532) · Ara en són 13: Publicar al Mercat,
     Vehicle Compartit, Treball i Habitatge porten a l'editor amb l'àmbit
     (/notes?ambit=…, una ruta estàtica d'App amb consulta). Les 3 Publicar
     restants (Calendari, Mapa, Animalets) esperen el seu editor. */
  test('cada destí no nul és una ruta estàtica d’App o una pàgina que pinta /page/:slug; 16 de 16', () => {
    const rutes = rutesEstatiques();
    const destins = DESTINS_CONTROL.flatMap((desti) => [desti.publicar, desti.saberMes]).filter(Boolean);
    expect(destins.length).toBe(16);
    for (const cami of destins) {
      expect(cami.startsWith('/'), cami).toBe(true);
      expect(rutes.has(camiDe(cami)) || esPaginaServida(cami), cami).toBe(true);
    }
    for (const desti of DESTINS_CONTROL) {
      if (desti.seccio) expect(rutes.has(camiDe(desti.seccio)), desti.seccio).toBe(true);
    }
  });

  test('Mur: Publicar → /notes?ambit=mur (el Bloc amb àmbit mur, AH-04) i Saber-ne més → la seua pàgina', () => {
    expect(perId.mur.publicar).toBe('/notes?ambit=mur');
    expect(perId.mur.seccio).toBe('/mur');
    expect(perId.mur.saberMes).toBe('/page/publicar_mur');
    expect(rutaDePagina('vehicle_compartit')).toBe('/page/vehicle_compartit');
  });

  /* IDEA-61 i AH-04 · Mercat i Calendari tenen secció i Publicar cap a l'editor amb l'àmbit. */
  test('Mercat i Calendari: la secció i Publicar cap a l’editor amb l’àmbit', () => {
    expect([perId.mercat.publicar, perId.mercat.seccio, perId.mercat.saberMes]).toEqual(['/notes?ambit=mercat', '/mercat', '/page/publicar_mercat']);
    expect([perId.calendari.publicar, perId.calendari.seccio, perId.calendari.saberMes]).toEqual(['/notes?ambit=calendari', '/calendari', '/page/publicar_calendari']);
  });

  /* IDEA-61 i AH-04 · Mapa, Vehicle Compartit i Animalets tenen secció i Publicar cap a l'editor amb l'àmbit. */
  test('W4-04 i AH-04 · Mapa, Vehicle Compartit i Animalets: la seua secció i Publicar cap a l’editor amb l’àmbit; cap destí està «EN OBRES»', () => {
    for (const id of ['mapa', 'vehicle', 'animalets']) {
      expect([perId[id].publicar, perId[id].seccio], id).toEqual([`/notes?ambit=${id}`, `/${id}`]);
      expect(enObres(perId[id]), id).toBe(false);
      expect(rutesEstatiques().has(id), id).toBe(true);
    }
    for (const desti of DESTINS_CONTROL) expect(enObres(desti), desti.id).toBe(false);
  });

  /* W4-08 · Treball i Habitatge, darrere d'Animalets, amb Saber-ne més cap a
     la seua pàgina. IDEA-61 (T0, prompt 261102_1532) · Ja no són «en obres»:
     secció pròpia (/treball, /habitatge) i Publicar cap a l'editor amb
     l'àmbit. */
  test('W4-08 · Treball i Habitatge: posicions 7 i 8, la seua secció, Publicar amb l’àmbit (IDEA-61) i la seua pàgina', () => {
    expect(DESTINS_CONTROL.slice(6).map((desti) => desti.id)).toEqual(['treball', 'habitatge']);
    for (const id of ['treball', 'habitatge']) {
      expect([perId[id].publicar, perId[id].seccio, perId[id].saberMes], id).toEqual([`/notes?ambit=${id}`, `/${id}`, `/page/${id}`]);
      expect(enObres(perId[id]), id).toBe(false);
      expect(rutesEstatiques().has(id), id).toBe(true);
    }
  });

  /* W4-04 · Els títols literals de les tres targetes. La directriu 2245 del
     Mestre els fixa ara com «Publicar al Mapa», «Vehicle Compartit» i
     «Animalets» (abans «Compartir vehicle» i «Animalets i mascotes»):
     l'invariant és el mateix, presents a les posicions 4, 5 i 6 amb el títol
     literal del Mestre, i el literal és el definitiu. */
  test('W4-04 · els títols i els subtítols literals de les tres targetes, els de 2245', () => {
    expect(['mapa', 'vehicle', 'animalets'].map((id) => [contingutDe(perId[id]).titol, contingutDe(perId[id]).subtitol])).toEqual([
      ['Publicar al Mapa', 'Si tens coses que vols geolocalitzar, este és el lloc.'],
      ['Vehicle Compartit', 'Aprofita els seients buits i estalvia en els trajectes.'],
      ['Animalets', 'Troba, adopta o avisa sobre els animals del poble.']
    ]);
  });

  test('el contingut de cada targeta és el literal de la seua pàgina (2245 o 261004) i la data, la de la pàgina', () => {
    expect(Object.keys(TEXTOS)).toEqual(DESTINS_CONTROL.map((desti) => desti.id));
    for (const desti of DESTINS_CONTROL) {
      const contingut = contingutDe(desti);
      if (['treball','habitatge'].includes(desti.id)) {
        expect(contingut.titol).toBe(desti.id === 'treball' ? 'Treball' : 'Habitatge');
        expect(contingut.subtitol).toContain(desti.id === 'treball' ? 'Faena digna' : 'tot l’any');
        expect(contingut.entradilla).toContain(desti.id === 'treball' ? 'no vacants confirmades' : 'no anuncis');
      } else expect([desti.id, contingut.titol, contingut.subtitol, contingut.entradilla]).toEqual([desti.id, ...TEXTOS[desti.id]]);
      /* La mateixa pastilla a la boina i a la barra taronja de la pàgina. */
      expect([desti.id, contingut.time, contingut.date, contingut.dateTime]).toEqual([desti.id, ...dataDe(desti.id)]);
    }
    expect(contingutDe({ pagina: 'no-hi-es' })).toBeNull();
    expect(contingutDe({ pagina: 'constructor' })).toBeNull();
  });

  /* W4-08 · Totes les targetes porten il·lustració. Cap targeta fa servir la icona
     de la insígnia lateral.
     Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515, T8,
     «imatges fantasma»): DIVERGENCIES_DE_PORTADA (['vehicle', 'animalets'])
     passa a []. La imatge ja no és de la taula: contingutDe la llig de la
     capçalera de la pàgina (PAGE_COPY image i imageAlt), i la targeta és el
     hero de la seua pàgina per a TOTS els destins. Vehicle Compartit porta
     el SEAT 600 de la pàgina (vehicle_nano_card.jpg), no «El Titi». */
  const DIVERGENCIES_DE_PORTADA = [];
  test('T8 · la imatge de cada targeta és la capçalera de la seua pàgina, amb el mateix text alternatiu; cap divergència', () => {
    for (const desti of DESTINS_CONTROL) {
      const { image, imageAlt } = PAGE_COPY[desti.pagina];
      const contingut = contingutDe(desti);
      /* Cap segona font: la taula ja no porta imatge. */
      expect([desti.id, Object.hasOwn(desti, 'imatge'), desti.icona]).toEqual([desti.id, false, null]);
      expect([desti.id, contingut.imatge, contingut.imatgeAlt]).toEqual([desti.id, image, imageAlt]);
      expect([desti.id, typeof image, imageAlt.length > 0]).toEqual([desti.id, 'string', true]);
      expect(existsSync(resolve(process.cwd(), 'public', image.replace(/^\//, ''))), image).toBe(true);
    }
    const divergents = DESTINS_CONTROL.filter((desti) => contingutDe(desti).imatge !== PAGE_COPY[desti.pagina].image).map((desti) => desti.id);
    expect(divergents).toEqual(DIVERGENCIES_DE_PORTADA);
  });

  /* El cas que va vore el Mestre: la targeta de Vehicle Compartit pintava «El
     Titi» (la vinyeta del plugin) i la seua pàgina, el SEAT 600. */
  test('T8 · Vehicle Compartit i Animalets: la Nano de la pàgina, mai la vinyeta del plugin', () => {
    expect(contingutDe(perId.vehicle).imatge).toBe('/assets/nano_cards/vehicle_nano_card.jpg');
    expect(contingutDe(perId.animalets).imatge).toBe('/assets/nano_cards/animalets_nano_card.jpg');
    for (const desti of DESTINS_CONTROL) {
      expect([desti.id, JSON.stringify(desti).includes('_vinyeta')]).toEqual([desti.id, false]);
    }
  });

  test('T8 · una pàgina sense imatge dona una targeta sense imatge (la icona, si n’hi ha), no una inventada', () => {
    PAGE_COPY.__prova_sense_imatge = { title: 'Sense imatge', date: '2026-10-04T01:10:00+02:00' };
    try {
      expect(contingutDe({ pagina: '__prova_sense_imatge' })).toMatchObject({ titol: 'Sense imatge', imatge: null, imatgeAlt: '' });
    } finally {
      delete PAGE_COPY.__prova_sense_imatge;
    }
  });

  /* W4-09 · L'autoria ja no porta l'enllaç del xat: el de la llavor té una
     sola font (XAT_SOCDEPOBLE_DE_LLAVOR, provada a xatCorporatiu.test.jsx). En
     remot, l'enllaç el resol el proveïdor (xatCorporatiu.js).
     Derogat per l'ordre del Mestre del 261004 (prompt 261004_0515, T6): la
     boina porta SEMPRE a la pàgina de l'autor; per a l'entitat pilot, la del
     projecte (RUTA_PROJECTE, resolta per l'id de l'entitat). El xat
     corporatiu és el de Comentar (ControlSection). */
  /* Onada 8 (261009) · La boina porta al perfil de l'entitat
     (RUTA_PERFIL_PROJECTE, la ruta empresa/:agentId d'App), ja no a /projecte.
     Només canvien les assercions de la ruta de la boina. */
  test('la boina és l’entitat socdepoble, no la IAIA, i porta al seu perfil, mai al xat', () => {
    expect(AUTORIA_SOCDEPOBLE).toEqual({
      author: 'Sóc de Poble',
      location: 'La Torre de les Maçanes',
      // Onada 8 (261009, front 8C) · El logo de la llavor és el PNG (abans, l'SVG).
      avatarUrl: '/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png',
      authorHref: '/socdepoble' // v1.2.28 · VER-9
    });
    expect(AUTORIA_SOCDEPOBLE.authorHref).toBe(RUTA_PERFIL_PROJECTE);
    expect(AUTORIA_SOCDEPOBLE.authorHref).not.toContain('/xat');
    expect(AUTORIA_SOCDEPOBLE.authorHref).not.toContain(encodeURIComponent(IAIA_ID));
    /* v1.2.28 · VER-9 (Onada 2) · La ruta neta del pilot, una de RUTES_CANONIQUES que App.jsx munta. */
    expect(camiDe(AUTORIA_SOCDEPOBLE.authorHref)).toBe('socdepoble');
    expect(fontApp.includes('Object.entries(RUTES_CANONIQUES).map(')).toBe(true);
    expect(Object.isFrozen(AUTORIA_SOCDEPOBLE)).toBe(true);
  });

  /* P6 · El gran botó de cada pàgina ix d'esta taula: cap segona font. */
  test('destiDePagina: el destí de cadascuna de les sis pàgines; cap altra clau', () => {
    for (const desti of DESTINS_CONTROL) expect(destiDePagina(desti.pagina), desti.pagina).toBe(desti);
    for (const clau of ['disseny', 'constructor', '', null, undefined, 42, 'PUBLICAR_MUR']) {
      expect([clau, destiDePagina(clau)]).toEqual([clau, null]);
    }
  });
});

describe('destinsControl · les pàgines de les targetes (PAGE_COPY)', () => {
  test('cos: els H5 i les negretes de cada pàgina (2245 o 261004), i el sanejador els conserva', () => {
    expect(Object.keys(COS)).toEqual(DESTINS_CONTROL.map((desti) => desti.id));
    for (const desti of DESTINS_CONTROL) {
      const pagina = PAGE_COPY[desti.pagina];
      const sanejat = new DOMParser().parseFromString(sanitizeHtml(pagina.html), 'text/html').body;
      if (['treball','habitatge'].includes(desti.id)) {
        expect(sanejat.querySelectorAll('h5')).toHaveLength(3);
        expect(sanejat.querySelectorAll('a[href^="https://"]').length).toBeGreaterThanOrEqual(2);
        expect(sanejat.querySelector('img')).toBeNull();
        continue; // AH-22: casos documentats nous, verificats també en cinc llengües.
      }
      const [titols, negretes] = COS[desti.id];
      expect([desti.id, [...sanejat.querySelectorAll('h5')].map((h) => h.textContent)]).toEqual([desti.id, titols]);
      expect([desti.id, [...sanejat.querySelectorAll('strong')].map((s) => s.textContent)]).toEqual([desti.id, negretes]);
      expect([desti.id, sanejat.querySelectorAll('p').length]).toEqual([desti.id, PARAGRAFS(desti.id)]);
      /* Cap altre nivell de títol: la pàgina fa servir H5, com el document. */
      expect([desti.id, sanejat.querySelectorAll('h1, h2, h3, h4, h6').length]).toEqual([desti.id, desti.id === 'mapa' ? 1 : 0]);
    }
  });

  /* P6 (directriu 2325, confirmació 4) · Pàgines d'acció: cap etiqueta. Un
     `labels: []` explícit, perquè propsDePaginaDeText no hi pose les de sèrie
     (la clau en majúscules i «Pàgina»). */
  test('cap clau té ruta canònica (PageDetailSection les pinta); totes conserven data i Sistema + destí (P6 derogada)', () => {
    for (const desti of DESTINS_CONTROL) {
      const pagina = PAGE_COPY[desti.pagina];
      expect(resolvePageSlugPath(desti.pagina), desti.pagina).toBeNull();
      expect(pagina.date, desti.pagina).toBe(dataDe(desti.id)[2]);
      const noms={mur:'Mur',mercat:'Mercat',calendari:'Calendari',mapa:'Mapa',vehicle:'Transport',animalets:'Animalets',treball:'Treball',habitatge:'Habitatge'};
      expect(pagina.labels.filter(l=>l.className==='sdp-badge-system').map(l=>l.text)).toEqual(['Sistema',noms[desti.id]]);
    }
  });

  /* v1.2.23 · IDEA-331 · Carril T (ordre del Mestre 261123) · Verificador de la ronda 2 (P2): en es, en, eu
     i gl, «Publicar al Mapa» deia que el lloc es lleva desmarcant «Conserva la ubicación y la fecha de la
     foto» (o el seu equivalent), i en valencià ho deia la pàgina de pageContent.js. La pàgina de cada
     llengua (localitzaPagina, pageContent.r10.js) nomena ara el control viu: l'interruptor «Amaga el lloc»,
     amb el rètol del seu diccionari (section.xat.adjunts.amagaLloc) en negreta. Cap casella per desmarcar. */
  /* v1.2.23 · L2-05 (Gauntlet R1) · REAPUNTADA A POSTA: «cap casella per desmarcar» no era cert. Una foto que només
     porta la data, o amb un lloc que no es pot conservar, encara ensenya la casella d'abans (CasellaExif ·
     teInterruptorDeLloc; DialegEnquadrament.exif.test.jsx la fixa). L'invariant viu: la pàgina nomena l'interruptor en
     negreta amb el rètol del diccionari i, si parla de desmarcar, ho fa amb el rètol viu de la casella
     (editor.enquadrament.exifEtiqueta) en negreta, mai amb un d'antic. En valencià (pageContent.js), a més, diu en quins
     casos es veu la casella. */
  test.each(SUPPORTED_LANGUAGES.map(({ code }) => code))('%s · IDEA-331 · L2-05 · «Publicar al Mapa» nomena l’interruptor «Amaga el lloc» i, si parla d’una casella, la viva', (llengua) => {
    const pagina = localitzaPagina(PAGE_COPY.publicar_mapa, llengua);
    expect(pagina.contentLanguage).toBe(llengua);
    const cos = new DOMParser().parseFromString(sanitizeHtml(pagina.html), 'text/html').body;
    const tr = createTranslator(llengua);
    const rotul = tr('section.xat.adjunts.amagaLloc');
    expect(rotul).not.toBe('section.xat.adjunts.amagaLloc');
    const negretes = [...cos.querySelectorAll('strong')].map((negreta) => negreta.textContent);
    expect(negretes.some((negreta) => negreta.includes(rotul)), llengua).toBe(true);
    const text = `${pagina.lead} ${cos.textContent}`;
    expect(text).not.toMatch(/Keep photo location and date/i);
    if (/desmarc|untick|unchecking|desmarkatu|kendu marka|marka kendu/i.test(text)) {
      const casella = tr('editor.enquadrament.exifEtiqueta');
      expect(casella).not.toBe('editor.enquadrament.exifEtiqueta');
      expect(negretes.some((negreta) => negreta.includes(casella)), llengua).toBe(true);
    }
    if (llengua === 'ca') {
      expect(pagina.lead).toContain('(si la foto només porta la data, o el lloc no es pot conservar, desmarcant «Conserva la ubicació i la data de la foto»)');
      expect(cos.textContent).toContain('(si només porta la data, o el lloc no es pot conservar, desmarcant «Conserva la ubicació i la data de la foto»)');
    }
  });
});

describe('destinsControl · les portes', () => {
  const reserva = (_, text) => text;

  test('Publicar primer, en primari; Saber-ne més, en secundari (D4), amb els noms del PRD §5.2 i els títols nous', () => {
    expect(portesDe(perId.mur, reserva)).toEqual([
      { id: 'publicar', verb: 'Publicar', nom: 'Publicar al Mur', desti: '/notes?ambit=mur', varietat: 'primari', enObres: '(en obres)', avis: '“Publicar al Mur” encara està en obres.' },
      { id: 'saber', verb: 'Saber-ne més', nom: 'Saber-ne més sobre el Mur', desti: '/page/publicar_mur', varietat: 'secundari', enObres: '(en obres)', avis: '“Saber-ne més sobre el Mur” encara està en obres.' }
    ]);
    /* IDEA-61 (T0, prompt 261102_1532) · Vehicle Compartit publica a l'editor amb l'àmbit. */
    expect(portesDe(perId.vehicle, reserva).map((porta) => [porta.nom, porta.desti])).toEqual([
      ['Publicar: Vehicle Compartit', '/notes?ambit=vehicle'], ['Saber-ne més: Vehicle Compartit', '/page/vehicle_compartit']
    ]);
    expect(portesDe(perId.animalets, reserva).map((porta) => [porta.nom, porta.desti])).toEqual([
      ['Publicar: Animalets', '/notes?ambit=animalets'], ['Saber-ne més: Animalets', '/page/animalets']
    ]);
  });

  test('cada nom conté el verb visible (WCAG 2.5.3) i el títol de la targeta', () => {
    for (const desti of DESTINS_CONTROL) {
      const titol = contingutDe(desti).titol.replace(/^Publicar a(l)? /, '');
      for (const porta of portesDe(desti, reserva)) {
        expect(porta.nom.startsWith(porta.verb), porta.nom).toBe(true);
        expect(porta.nom.includes(titol), porta.nom).toBe(true);
      }
    }
  });

  test('amb el traductor anglés, les portes i l’avís es tradueixen; els destins no canvien', () => {
    const [publicar, saber] = portesDe(perId.mapa, createTranslator('en'));
    expect([publicar.verb, publicar.nom, publicar.enObres, publicar.avis]).toEqual([
      'Publish', 'Publish on the Map', '(under construction)', '“Publish on the Map” is still under construction.'
    ]);
    expect([saber.verb, saber.nom, saber.desti]).toEqual(['Learn more', 'Learn more about the Map', '/page/publicar_mapa']);
    expect(portesDe(perId.mur, createTranslator('en')).map((porta) => porta.desti)).toEqual(['/notes?ambit=mur', '/page/publicar_mur']);
  });
});

describe('destinsControl · claus i18n', () => {
  const parells = [
    ...Object.values(TEXTOS_PORTES),
    ...DESTINS_CONTROL.flatMap((desti) => [desti.noms.publicar, desti.noms.saberMes])
  ];
  const LLENGUES = SUPPORTED_LANGUAGES.map(({ code }) => code);

  /* 5 comunes i 2 per cada un dels huit destins (W4-08: Treball i Habitatge). */
  test('21 claus, sense cap repetida', () => {
    expect(parells).toHaveLength(21);
    expect(new Set(parells.map(([clau]) => clau)).size).toBe(21);
  });

  test('en valencià, cada clau diu el mateix que la reserva de la taula', () => {
    const ca = createTranslator('ca');
    for (const [clau, text] of parells) expect([clau, ca(clau)]).toEqual([clau, text]);
  });

  /* El traductor cau al valencià si una llengua no té la clau: es compten les
     aparicions al diccionari, una per llengua (LLEI_07, paritat). */
  test('cada clau té entrada pròpia en les cinc llengües, una sola vegada', () => {
    for (const [clau] of parells) {
      expect([clau, fontI18n.split(`'${clau}':`).length - 1]).toEqual([clau, LLENGUES.length]);
    }
    expect(createTranslator('en')('section.control.vehicle.publicar')).toBe('Publish: Shared Vehicle');
    expect(createTranslator('es')('section.control.porta.saberMes')).toBe('Saber más');
    expect(createTranslator('eu')('section.control.porta.publicar')).toBe('Argitaratu');
    expect(createTranslator('gl')('section.control.porta.saberMes')).toBe('Saber máis');
    expect(createTranslator('en')('section.control.habitatge.saberMes')).toBe('Learn more: Housing');
    expect(createTranslator('es')('section.control.treball.publicar')).toBe('Publicar: Trabajo');
  });

  /* Mort el codi que la targeta estàndard ja no necessita: el títol i el
     subtítol de cada targeta ixen de PAGE_COPY, no del diccionari. */
  test('les claus de títol i subtítol de la versió compacta ja no existixen en cap llengua', () => {
    for (const desti of DESTINS_CONTROL) {
      for (const camp of ['titol', 'subtitol']) {
        const clau = `section.control.${desti.id}.${camp}`;
        expect([clau, fontI18n.includes(`'${clau}':`)]).toEqual([clau, false]);
      }
    }
  });
});

/* C26-1 #8 (Gauntlet c13, lent c26-1) · IDEA-365 (21:58, punt 1): paritat absoluta Card ↔ UniversalPage. Les
   píndoles de cada porta són les del motor (labelsSistema: text, classe i ruta), i la categoria de cada porta és
   la mateixa que posa publicacioSistema.js · DESTINS en publicar des d'eixa porta. Només es llig publicacioSistema.js.
   v1.2.26 · R2-2 (D1) · Llibre Mestre, IDEA-365 (21:37, punts 6 i 7; línies 3816-3817 i 3820): Transport i
   Animalets porten a /categoria/<slug>, no a la seua secció. Deroga l'expectativa «href === seccio» de C26-1 #8. */
describe('destinsControl · C26-1 #8 · paritat de les portes amb el motor de taxonomia', () => {
  test('les píndoles de cada porta són les de labelsSistema i porten a la mateixa ruta', () => {
    for (const desti of DESTINS_CONTROL) {
      expect(desti.categoriesSistema[0], desti.id).toBe('Sistema');
      expect(desti.labels.map(l => ({ ...l })), desti.id).toEqual(labelsSistema(desti.categoriesSistema));
      expect(desti.categoriesSistema.every(nom => SISTEMA_CATEGORIES_12.some(c => c.nom === nom)), desti.id).toBe(true);
    }
  });

  /* v1.2.26 · R2-2 (D1) · La targeta i la UniversalPage pinten les mateixes píndoles amb la mateixa funció
     (rutaDePindola: UniversalCard.jsx · Etiqueta i PageFrame.jsx). Si una pàgina no té una píndola de la card, o
     al revés, la prova ho diu amb el nom de la porta i de la píndola. */
  test('D1 · cada píndola de la card porta on porta la mateixa píndola de PAGE_COPY[desti.pagina] (rutaDePindola)', () => {
    for (const desti of DESTINS_CONTROL) {
      const deLaPagina = PAGE_COPY[desti.pagina]?.labels ?? [];
      const deLaCard = contingutDe(desti)?.labels ?? [];
      expect(deLaCard.length, `${desti.id}: la card no porta cap píndola`).toBeGreaterThan(0);
      for (const label of deLaCard) {
        const igual = deLaPagina.find(l => l?.text === label.text && l?.className === label.className);
        expect(igual, `${desti.id}: /page/${desti.pagina} no té la píndola «${label.text}» (${label.className}) de la card`).toBeDefined();
        expect(rutaDePindola(label), `${desti.id} · «${label.text}»: la card i la pàgina porten a llocs diferents`).toBe(rutaDePindola(igual));
      }
      for (const label of deLaPagina) {
        expect(deLaCard.some(l => l.text === label?.text && l.className === label?.className),
          `${desti.id}: la card no té la píndola «${label?.text}» de /page/${desti.pagina}`).toBe(true);
      }
    }
  });

  test('D1 · Transport i Animalets porten a la pàgina automàtica de categoria; la secció queda per a Publicar i Saber-ne més', () => {
    const pindola = (id, text) => perId[id].labels.find(l => l.text === text)?.href;
    expect(pindola('vehicle', 'Transport')).toBe('/categoria/transport');
    expect(pindola('animalets', 'Animalets')).toBe('/categoria/animalets');
    expect(Object.fromEntries(DESTINS_CONTROL.map(d => [d.id, d.labels.map(l => l.href)]))).toEqual({
      mur: ['/categoria/sistema', '/mur'], mercat: ['/categoria/sistema', '/mercat'], calendari: ['/categoria/sistema', '/calendari'],
      mapa: ['/categoria/sistema', '/mapa'], vehicle: ['/categoria/sistema', '/categoria/transport'],
      animalets: ['/categoria/sistema', '/categoria/animalets'], treball: ['/categoria/sistema', '/treball'],
      habitatge: ['/categoria/sistema', '/habitatge']
    });
    for (const [id, seccio, pagina] of [['vehicle', '/vehicle', 'vehicle_compartit'], ['animalets', '/animalets', 'animalets']]) {
      expect(perId[id].seccio, id).toBe(seccio);
      expect(perId[id].labels.some(l => l.href === seccio), id).toBe(false);
      expect(portesDe(perId[id], (_clau, reserva) => reserva).map(p => p.desti), id).toEqual([`/notes?ambit=${id}`, `/page/${pagina}`]);
    }
  });

  test('la categoria de cada porta és la de publicacioSistema.js · DESTINS per al mateix àmbit', () => {
    const font = readFileSync(resolve(process.cwd(), 'src/utils/publicacioSistema.js'), 'utf8');
    const taula = font.match(/const DESTINS = \{([^}]+)\}/);
    expect(taula).not.toBeNull();
    const destins = Object.fromEntries([...taula[1].matchAll(/(\w+):\s*'([^']+)'/g)].map(m => [m[1], m[2]]));
    expect(Object.fromEntries(DESTINS_CONTROL.map(d => [d.id, d.categoriesSistema[1]]))).toEqual(destins);
  });
});
