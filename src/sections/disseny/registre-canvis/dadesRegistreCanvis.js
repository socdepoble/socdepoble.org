/**
 * dadesRegistreCanvis.js — Índex lleuger i atòmic de les versions de Sóc de Poble
 * en 5 llengües (ca, es, en, eu, gl) per a /disseny?categoria=registre-de-canvis
 * (Onada v1.2.25 · Lot G3 · IDEA-354).
 *
 * Dissenyat per a viatjar exclusivament en tros diferit (+0 B al nucli WP).
 * L'arxiu històric extens (2013 – anteriors) continua a pageContent.versionsHistoric.js
 * darrere d'import() sota demanda dins ArxiuHistoricVersions.jsx.
 */

export const LLENGUES_REGISTRE_CANVIS = Object.freeze(['ca', 'es', 'en', 'eu', 'gl']);

export function normalitzaLlenguaRc(llengua = 'ca') {
  const codi = String(llengua || 'ca').trim().toLowerCase().slice(0, 2);
  return LLENGUES_REGISTRE_CANVIS.includes(codi) ? codi : 'ca';
}

export const RUTA_REGISTRE_CANVIS = '/disseny?categoria=registre-de-canvis&item=registre-de-canvis-conjunt';

export const TEXTOS_REGISTRE_CANVIS = Object.freeze({
  ca: Object.freeze({
    categoriaNom: 'Registre de canvis',
    vistaConjunt: 'Vista de conjunt',
    subtitolConjunt: 'Historial atòmic d’entregues i estat dels canals oficials',
    expandirTot: 'Expandir tot',
    plegarTot: 'Plegar tot',
    millores: (n) => `Millores (${n})`,
    correccions: (n) => `Correccions (${n})`,
    obert: 'Obert',
    tancat: 'Tancat',
    obriFitxa: 'Obri la versió',
    tornarConjunt: 'Vista de conjunt',
    versioAnterior: 'Versió anterior',
    versioSeguent: 'Versió següent',
    arxiuHistoricIntro: 'L’arxiu històric complet (des del 2013 fins a la v1.2.20) es carrega només quan el demanes, per a mantindre l’aplicació lleugera.',
    abastTitol: 'Estat i abast d’esta entrega',
    peuVersioAria: (v) => `Registre de canvis · v${v}`,
    peuVersioTitle: (v) => `Registre de canvis · v${v}`
  }),
  es: Object.freeze({
    categoriaNom: 'Registro de cambios',
    vistaConjunt: 'Vista general',
    subtitolConjunt: 'Historial atómico de entregas y estado de los canales oficiales',
    expandirTot: 'Expandir todo',
    plegarTot: 'Plegar todo',
    millores: (n) => `Mejoras (${n})`,
    correccions: (n) => `Correcciones (${n})`,
    obert: 'Abierto',
    tancat: 'Cerrado',
    obriFitxa: 'Abrir esta versión',
    tornarConjunt: 'Vista general',
    versioAnterior: 'Versión anterior',
    versioSeguent: 'Versión siguiente',
    arxiuHistoricIntro: 'El archivo histórico completo (desde 2013 hasta la v1.2.20) se carga solo cuando lo pides, para mantener la aplicación ligera.',
    abastTitol: 'Estado y alcance de esta entrega',
    peuVersioAria: (v) => `Registro de cambios · v${v}`,
    peuVersioTitle: (v) => `Registro de cambios · v${v}`
  }),
  en: Object.freeze({
    categoriaNom: 'Changelog',
    vistaConjunt: 'Overview',
    subtitolConjunt: 'Atomic release history and live official channel status',
    expandirTot: 'Expand all',
    plegarTot: 'Collapse all',
    millores: (n) => `Improvements (${n})`,
    correccions: (n) => `Fixes (${n})`,
    obert: 'Open',
    tancat: 'Closed',
    obriFitxa: 'Open release',
    tornarConjunt: 'Overview',
    versioAnterior: 'Previous release',
    versioSeguent: 'Next release',
    arxiuHistoricIntro: 'The full historical archive (from 2013 up to v1.2.20) loads on demand only, keeping the app lightweight.',
    abastTitol: 'Status and scope of this release',
    peuVersioAria: (v) => `Changelog · v${v}`,
    peuVersioTitle: (v) => `Changelog · v${v}`
  }),
  eu: Object.freeze({
    categoriaNom: 'Aldaketen erregistroa',
    vistaConjunt: 'Ikuspegi orokorra',
    subtitolConjunt: 'Bertsioen historia atomikoa eta kanal ofizialen egoera',
    expandirTot: 'Zabaldu guztiak',
    plegarTot: 'Tolestu guztiak',
    millores: (n) => `Hobekuntzak (${n})`,
    correccions: (n) => `Zuzenketak (${n})`,
    obert: 'Irekita',
    tancat: 'Itxita',
    obriFitxa: 'Ireki bertsioa',
    tornarConjunt: 'Ikuspegi orokorra',
    versioAnterior: 'Aurreko bertsioa',
    versioSeguent: 'Hurrengo bertsioa',
    arxiuHistoricIntro: 'Artxibo historiko osoa (2013tik v1.2.20ra arte) eskatzen duzunean bakarrik kargatzen da, aplikazioa arin mantentzeko.',
    abastTitol: 'Entrega honen egoera eta irismena',
    peuVersioAria: (v) => `Aldaketen erregistroa · v${v}`,
    peuVersioTitle: (v) => `Aldaketen erregistroa · v${v}`
  }),
  gl: Object.freeze({
    categoriaNom: 'Rexistro de cambios',
    vistaConjunt: 'Vista de conxunto',
    subtitolConjunt: 'Historial atómico de entregas e estado das canles oficiais',
    expandirTot: 'Expandir todo',
    plegarTot: 'Pregar todo',
    millores: (n) => `Melloras (${n})`,
    correccions: (n) => `Correccións (${n})`,
    obert: 'Aberto',
    tancat: 'Pechado',
    obriFitxa: 'Abrir a versión',
    tornarConjunt: 'Vista de conxunto',
    versioAnterior: 'Versión anterior',
    versioSeguent: 'Versión seguinte',
    arxiuHistoricIntro: 'O arquivo histórico completo (desde 2013 ata a v1.2.20) cárgase só cando o pides, para manter a aplicación lixeira.',
    abastTitol: 'Estado e alcance desta entrega',
    peuVersioAria: (v) => `Rexistro de cambios · v${v}`,
    peuVersioTitle: (v) => `Rexistro de cambios · v${v}`
  })
});

/* IDEA-442 (v1.2.28) · La llista va de la més nova a la més vella, sense cap salt des de la v1.2.20:
   tests/lot-g3-registre-canvis-v1225.test.jsx la contrasta amb la versió de package.json, amb
   CATALOG_ITEMS (manifest.js) i amb CATALOG_DETAIL_LOADERS (detailRegistry.jsx). */
export const VERSIONS_REGISTRE = Object.freeze([
  /* v1.2.30 · build 33 · WP 1.1.37 (tall de versió del 02-12-2026, ordre del Mestre 23:15 CET) · Diu el mateix que la crònica
     FITA_V1230 de /versions: el títol, el lliurament coordinat, els enllaços que obrin l’aplicació de proves, les imatges
     pròpies de la web més lleugeres (mesura de laboratori amb 2G simulada, sense millora de l’arrencada del Mur) i la pàgina
     d’error a la primera pantalla. /legal continua en la 2.5 (la 2.7 espera els avisos de l’app). */
  Object.freeze({
    id: 'v1-2-30',
    itemId: 'registre-de-canvis-v1-2-30',
    versio: 'v1.2.30',
    data: Object.freeze({
      ca: '2 de desembre de 2026',
      es: '2 de diciembre de 2026',
      en: '2 December 2026',
      eu: '2026ko abenduaren 2a',
      gl: '2 de decembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Enllaços que obrin l’aplicació de proves, imatges de la web més lleugeres i l’adreça de Multimèdia recuperada',
      es: 'Enlaces que abren la aplicación de pruebas, imágenes de la web más ligeras y la dirección de Multimedia recuperada',
      en: 'Links that open the app in testing, lighter website images and the Media address restored',
      eu: 'Aplikazioa irekitzen duten estekak probetan, webeko irudi arinagoak eta Multimediako helbidea berreskuratuta',
      gl: 'Ligazóns que abren a aplicación de probas, imaxes da web máis lixeiras e o enderezo de Multimedia recuperado'
    }),
    resum: Object.freeze({
      ca: 'Prepara els enllaços que obrin l’aplicació de proves, servix les imatges pròpies de la web en un format més lleuger, mostra la pàgina d’error a la primera pantalla, recupera l’adreça antiga de Multimèdia i fa més lleuger el connector de WordPress.',
      es: 'Prepara los enlaces que abren la aplicación de pruebas, sirve las imágenes propias de la web en un formato más ligero, muestra la página de error en la primera pantalla, recupera la dirección antigua de Multimedia y hace más ligero el conector de WordPress.',
      en: 'Readies links that open the app in testing, serves the website’s own images in a lighter format, shows the error page on the first screen, restores the old Media address and makes the WordPress plugin lighter.',
      eu: 'Proba-aplikazioa irekitzen duten estekak prestatzen ditu, webeko irudi propioak formatu arinagoan zerbitzatzen ditu, errore-orria lehen pantailan erakusten du, Multimediako helbide zaharra berreskuratzen du eta WordPress konektorea arintzen du.',
      gl: 'Prepara as ligazóns que abren a aplicación de probas, serve as imaxes propias da web nun formato máis lixeiro, amosa a páxina de erro na primeira pantalla, recupera o enderezo antigo de Multimedia e fai máis lixeiro o conector de WordPress.'
    }),
    abast: Object.freeze({
      ca: 'Lliurament coordinat: web 1.2.30, connector de WordPress 1.1.37 publicat a WordPress.org i aplicacions en proves tancades 1.2.30 (build 33). L’aplicació encara s’actualitza només per les botigues, i les proves tancades al mòbil continuen amb un grup reduït de provadors.',
      es: 'Entrega coordinada: web 1.2.30, conector de WordPress 1.1.37 publicado en WordPress.org y aplicaciones en pruebas cerradas 1.2.30 (build 33). La aplicación todavía se actualiza solo por las tiendas, y las pruebas cerradas en el móvil siguen con un grupo reducido de probadores.',
      en: 'Coordinated release: website 1.2.30, WordPress plugin 1.1.37 published on WordPress.org and apps in closed testing 1.2.30 (build 33). The app still updates only through the stores, and closed mobile testing continues with a small group of testers.',
      eu: 'Entrega koordinatua: weba 1.2.30, WordPress konektorea 1.1.37 WordPress.org-en argitaratuta eta proba itxietako aplikazioak 1.2.30 (33. builda). Aplikazioa oraindik denden bidez bakarrik eguneratzen da, eta mugikorreko proba itxiek probatzaile talde txiki batekin jarraitzen dute.',
      gl: 'Entrega coordinada: web 1.2.30, conector de WordPress 1.1.37 publicado en WordPress.org e aplicacións en probas pechadas 1.2.30 (build 33). A aplicación aínda se actualiza só polas tendas, e as probas pechadas no móbil seguen cun grupo reducido de probadores.'
    }),
    millores: Object.freeze({
      ca: Object.freeze([
        'Sistema, Mur i Mercat: la barra lateral de Sistema mostra set eines, amb el Mapa del territori al mateix llistat, la targeta de L’Ànima de la IAIA torna al Mur i els textos dels productes del Mercat ja no mostren etiquetes de codi soltes i conserven els símbols de preus i mesures.',
        'Enllaços: amb l’aplicació de proves (build 33), els enllaços a /mur, /notes, /pobles i /mercat que t’arriben per missatge, correu o cercador obrin directament l’aplicació, sense passar pel navegador.',
        'Imatges més lleugeres: les imatges pròpies de la web (portades i il·lustracions) es servixen en un format més lleuger i la consola del Node 0 només es carrega quan t’hi acostes; en una prova de laboratori amb connexió 2G simulada, la imatge principal de la pàgina del Node 0 apareix en uns 6 segons en lloc de 36, i al Mercat i als Pobles, un terç abans. L’arrencada del Mur encara no millora, i les fotos del veïnat i les imatges per a compartir no canvien.'
      ]),
      es: Object.freeze([
        'Sistema, Muro y Mercado: la barra lateral de Sistema muestra siete herramientas, con el Mapa del territorio en el mismo listado, la tarjeta de El Alma de la IAIA vuelve al Muro y los textos de los productos del Mercado ya no muestran etiquetas de código sueltas y conservan los símbolos de precios y medidas.',
        'Enlaces: con la aplicación de pruebas (build 33), los enlaces a /mur, /notes, /pobles y /mercat que te llegan por mensaje, correo o buscador abren directamente la aplicación, sin pasar por el navegador.',
        'Imágenes más ligeras: las imágenes propias de la web (portadas e ilustraciones) se sirven en un formato más ligero y la consola del Node 0 solo se carga cuando te acercas; en una prueba de laboratorio con conexión 2G simulada, la imagen principal de la página del Node 0 aparece en unos 6 segundos en lugar de 36, y en el Mercado y en los Pueblos, un tercio antes. El arranque del Muro todavía no mejora, y las fotos del vecindario y las imágenes para compartir no cambian.'
      ]),
      en: Object.freeze([
        'System, Wall and Market: the System sidebar shows seven tools, with the Territory map in the same list, the card for The Soul of IAIA returns to the Wall and Market product text no longer shows stray code tags and keeps the symbols for prices and measures.',
        'Links: with the test app (build 33), links to /mur, /notes, /pobles and /mercat that reach you by message, email or search open the app directly, without going through the browser.',
        'Lighter images: the website’s own images (covers and illustrations) are served in a lighter format and the Node 0 console only loads when you reach it; in a lab test with a simulated 2G connection, the main image on the Node 0 page appears in about 6 seconds instead of 36, and on the Market and Villages pages a third sooner. The Wall’s cold start does not improve yet, and neighbours’ photos and images for sharing do not change.'
      ]),
      eu: Object.freeze([
        'Sistema, Horma eta Merkatua: Sistemaren alboko barrak zazpi tresna erakusten ditu, Lurralde mapa zerrenda berean dagoela, IAIAren Arima txartela Hormara itzultzen da eta Merkatuko produktuen testuek ez dute jada kode-etiketa solterik erakusten eta prezioen eta neurrien ikurrak gordetzen dituzte.',
        'Estekak: proba-aplikazioarekin (33. builda), mezu, posta edo bilatzaile bidez iristen zaizkizun /mur, /notes, /pobles eta /mercat esteketatik aplikazioa zuzenean irekitzen da, nabigatzailetik igaro gabe.',
        'Irudi arinagoak: webeko irudi propioak (azalak eta ilustrazioak) formatu arinagoan zerbitzatzen dira eta Node 0-ren kontsola hurbiltzen zarenean bakarrik kargatzen da; 2G konexio simulatua duen laborategiko proba batean, Node 0-ren orriko irudi nagusia 6 segundo ingurutan agertzen da 36ren ordez, eta Merkatuan eta Herrietan herena lehenago. Hormaren abiarazte hotzak ez du oraindik hobera egiten, eta herritarren argazkiak eta partekatzeko irudiak ez dira aldatzen.'
      ]),
      gl: Object.freeze([
        'Sistema, Muro e Mercado: a barra lateral de Sistema amosa sete ferramentas, co Mapa do territorio na mesma listaxe, a tarxeta de A Alma da IAIA volve ao Muro e os textos dos produtos do Mercado xa non amosan etiquetas de código soltas e conservan os símbolos de prezos e medidas.',
        'Ligazóns: coa aplicación de probas (build 33), as ligazóns a /mur, /notes, /pobles e /mercat que che chegan por mensaxe, correo ou buscador abren directamente a aplicación, sen pasar polo navegador.',
        'Imaxes máis lixeiras: as imaxes propias da web (portadas e ilustracións) sérvense nun formato máis lixeiro e a consola do Node 0 só se carga cando te achegas; nunha proba de laboratorio con conexión 2G simulada, a imaxe principal da páxina do Node 0 aparece nuns 6 segundos en lugar de 36, e no Mercado e nas Vilas, un terzo antes. O arranque do Muro aínda non mellora, e as fotos da veciñanza e as imaxes para compartir non cambian.'
      ])
    }),
    correccions: Object.freeze({
      ca: Object.freeze([
        'Pàgina d’error: una adreça que no existix mostra la pàgina d’error sencera a la primera pantalla; l’adreça antiga de Multimèdia porta a /multimedia, i el mapa del lloc deixa fora l’àlies del xat i conserva la seua pàgina pública.',
        'Connector de WordPress 1.1.37: el visor porta el codi de la versió 1.2.30 amb un nucli més lleuger, intenta esborrar de la memòria les claus revelades també amb Sodium quan el servidor el té, i l’auditoria d’accessibilitat revisa amb més cura el text alternatiu de les imatges de les publicacions.'
      ]),
      es: Object.freeze([
        'Página de error: una dirección que no existe muestra la página de error entera en la primera pantalla; la dirección antigua de Multimedia lleva a /multimedia, y el mapa del sitio deja fuera el alias del chat y conserva su página pública.',
        'Conector de WordPress 1.1.37: el visor lleva el código de la versión 1.2.30 con un núcleo más ligero, intenta borrar de la memoria las claves reveladas también con Sodium cuando el servidor lo tiene, y la auditoría de accesibilidad revisa con más cuidado el texto alternativo de las imágenes de las publicaciones.'
      ]),
      en: Object.freeze([
        'Error page: an address that does not exist shows the whole error page on the first screen; the old Media address leads to /multimedia, and the site map leaves out the chat alias and keeps its public page.',
        'WordPress plugin 1.1.37: the viewer carries the code of version 1.2.30 with a lighter core, also tries to wipe revealed keys from memory with Sodium when the server has it, and the accessibility audit checks the alternative text of post images more carefully.'
      ]),
      eu: Object.freeze([
        'Errore-orria: existitzen ez den helbide batek errore-orri osoa erakusten du lehen pantailan; Multimediako helbide zaharrak /multimedia orrira eramaten du, eta guneko mapak txataren aliasa kanpoan uzten du eta haren orri publikoa gordetzen du.',
        'WordPress konektorea 1.1.37: ikustaileak 1.2.30 bertsioaren kodea darama nukleo arinago batekin, agerian jarritako gakoak memoriatik ezabatzen saiatzen da Sodium-ekin ere zerbitzariak badu, eta irisgarritasun-auditoriak arreta handiagoz berrikusten du argitalpenetako irudien testu alternatiboa.'
      ]),
      gl: Object.freeze([
        'Páxina de erro: un enderezo que non existe amosa a páxina de erro enteira na primeira pantalla; o enderezo antigo de Multimedia leva a /multimedia, e o mapa do sitio deixa fóra o alias do chat e conserva a súa páxina pública.',
        'Conector de WordPress 1.1.37: o visor leva o código da versión 1.2.30 cun núcleo máis lixeiro, tenta borrar da memoria as chaves reveladas tamén con Sodium cando o servidor o ten, e a auditoría de accesibilidade revisa con máis coidado o texto alternativo das imaxes das publicacións.'
      ])
    })
  }),
  /* v1.2.29 · build 32 · WP 1.1.36 (aprovada pel Mestre al xat el 01-12-2026, Frontissa «versions» 2f07fc04) · Diu el mateix que la crònica
     FITA_V1229 de /versions: el títol, el lliurament coordinat i els modes del menú, que depenen de la migració 144 i d’una
     versió posterior de l’aplicació (la bandera VITE_SDP_MODES_MENU_CONTROL és apagada a la build 32). */
  Object.freeze({
    id: 'v1-2-29',
    itemId: 'registre-de-canvis-v1-2-29',
    versio: 'v1.2.29',
    data: Object.freeze({
      ca: '1 de desembre de 2026',
      es: '1 de diciembre de 2026',
      en: '1 December 2026',
      eu: '2026ko abenduaren 1a',
      gl: '1 de decembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Una portada del Xat que es pot trobar, editar en el mateix lloc i el peu de CONTROL sempre a la vista',
      es: 'Una portada del Chat que se puede encontrar, editar en el mismo sitio y el pie de CONTROL siempre a la vista',
      en: 'A Chat front page you can find, editing in place and the CONTROL footer always in view',
      eu: 'Aurki daitekeen Txataren hasiera-orria, leku berean editatzea eta CONTROL oina beti agerian',
      gl: 'Unha portada do Chat que se pode atopar, editar no mesmo sitio e o pé de CONTROL sempre á vista'
    }),
    resum: Object.freeze({
      ca: 'Fa que la portada del Xat es puga trobar als cercadors i diga qui som, permet editar en el mateix lloc les pàgines de Sistema i les publicacions editorials, deixa el peu de CONTROL sempre a la vista, prepara els modes del menú i fa més just el traductor del connector de WordPress.',
      es: 'Hace que la portada del Chat se pueda encontrar en los buscadores y diga quiénes somos, permite editar en el mismo sitio las páginas de Sistema y las publicaciones editoriales, deja el pie de CONTROL siempre a la vista, prepara los modos del menú y hace más justo el traductor del conector de WordPress.',
      en: 'Makes the Chat front page findable by search engines and has it say who we are, lets you edit System pages and editorial posts in place, keeps the CONTROL footer always in view, prepares menu modes and makes the WordPress plugin’s translator fairer.',
      eu: 'Txataren hasiera-orria bilatzaileetan aurkitzeko moduan jartzen du eta nor garen esanarazten dio, sistemako orriak eta argitalpen editorialak leku berean editatzeko aukera ematen du, CONTROL oina beti agerian uzten du, menu-moduak prestatzen ditu eta WordPress konektorearen itzultzailea zuzenagoa egiten du.',
      gl: 'Fai que a portada do Chat se poida atopar nos buscadores e diga quen somos, permite editar no mesmo sitio as páxinas de Sistema e as publicacións editoriais, deixa o pé de CONTROL sempre á vista, prepara os modos do menú e fai máis xusto o tradutor do conector de WordPress.'
    }),
    abast: Object.freeze({
      ca: 'Lliurament coordinat: web 1.2.29, connector de WordPress 1.1.36 publicat a WordPress.org i aplicacions de les botigues 1.2.29 (build 32). Els modes del menú de CONTROL encara no es poden triar: necessiten una actualització del servidor (migració 144), que esta crònica no dona per feta, i una versió posterior de l’aplicació.',
      es: 'Entrega coordinada: web 1.2.29, conector de WordPress 1.1.36 publicado en WordPress.org y aplicaciones de las tiendas 1.2.29 (build 32). Los modos del menú de CONTROL todavía no se pueden elegir: necesitan una actualización del servidor (migración 144), que esta crónica no da por hecha, y una versión posterior de la aplicación.',
      en: 'Coordinated release: website 1.2.29, WordPress plugin 1.1.36 published on WordPress.org and store apps 1.2.29 (build 32). The CONTROL menu modes cannot be chosen yet: they need a server update (migration 144), which this entry does not take for granted, and a later version of the app.',
      eu: 'Entrega koordinatua: weba 1.2.29, WordPress konektorea 1.1.36 WordPress.org-en argitaratuta eta denden aplikazioak 1.2.29 (32. builda). CONTROL menuko menu-moduak ezin dira oraindik aukeratu: sarrera honek egintzat ematen ez duen zerbitzariko eguneratze bat (144. migrazioa) eta aplikazioaren geroagoko bertsio bat behar dituzte.',
      gl: 'Entrega coordinada: web 1.2.29, conector de WordPress 1.1.36 publicado en WordPress.org e aplicacións das tendas 1.2.29 (build 32). Os modos do menú de CONTROL aínda non se poden escoller: necesitan unha actualización do servidor (migración 144), que esta entrada non dá por feita, e unha versión posterior da aplicación.'
    }),
    millores: Object.freeze({
      ca: Object.freeze([
        'Portada del Xat: /xat sense cap conversa oberta és la portada i els cercadors la poden trobar, amb l’arrel del lloc públic com a adreça principal; el títol «Sóc de Poble · Portal de Pobles Connectats» i una descripció de base arriben a la pàgina d’inici, a la targeta que es veu en compartir l’enllaç i a l’aplicació instal·lable, i les dades per als cercadors presenten Sóc de Poble com una organització no governamental, amb el seu nom legal i els seus perfils propis. La pestanya del navegador diu el mateix títol, amb el comptador de no llegits «(N)» al davant, i cada conversa conserva el seu; la targeta de benvinguda del Foraster porta en les cinc llengües la marca i el lema, «Sóc de Poble. Portal de Pobles Connectats», i cada conversa i les adreces antigues del xat continuen fora dels cercadors.',
        'Editar en el mateix lloc: el llapis ✏️ de la barra blava edita les pàgines de Sistema en la mateixa pàgina, sense anar a /notes, i les publicacions editorials també s’editen en el mateix lloc; dins de l’«Edició avançada», les categories, les etiquetes i el territori de la pàgina també s’editen allí mateix, només per a qui administra el sistema amb el segon pas de seguretat.',
        'CONTROL: la barra inferior del mòbil i de la tauleta són les quatre primeres seccions del menú lateral, i si eixe ordre canvia, la barra el seguix sola; el peu de CONTROL, amb la versió i «Legal i privacitat», queda fix i sempre visible encara que la llista de dalt llisque, i el menú de CONTROL porta preparats els modes del menú, que encara no es poden triar.'
      ]),
      es: Object.freeze([
        'Portada del Chat: /xat sin ninguna conversación abierta es la portada y los buscadores la pueden encontrar, con la raíz del sitio público como dirección principal; el título «Sóc de Poble · Portal de Pobles Connectats» y una descripción de base llegan a la página de inicio, a la tarjeta que se ve al compartir el enlace y a la aplicación instalable, y los datos para los buscadores presentan Sóc de Poble como una organización no gubernamental, con su nombre legal y sus perfiles propios. La pestaña del navegador dice el mismo título, con el contador de no leídos «(N)» delante, y cada conversación conserva el suyo; la tarjeta de bienvenida del Forastero lleva en las cinco lenguas la marca y el lema, «Sóc de Poble. Portal de Pueblos Conectados», y cada conversación y las direcciones antiguas del chat siguen fuera de los buscadores.',
        'Editar en el mismo sitio: el lápiz ✏️ de la barra azul edita las páginas de Sistema en la misma página, sin ir a /notes, y las publicaciones editoriales también se editan en el mismo sitio; dentro de la «Edición avanzada», las categorías, las etiquetas y el territorio de la página también se editan allí mismo, solo para quien administra el sistema con el segundo paso de seguridad.',
        'CONTROL: la barra inferior del móvil y de la tableta son las cuatro primeras secciones del menú lateral, y si ese orden cambia, la barra lo sigue sola; el pie de CONTROL, con la versión y «Legal y privacidad», queda fijo y siempre visible aunque la lista de arriba se desplace, y el menú de CONTROL trae preparados los modos del menú, que todavía no se pueden elegir.'
      ]),
      en: Object.freeze([
        'Chat front page: /xat with no conversation open is the front page and search engines can find it, with the root of the public site as its main address; the title «Sóc de Poble · Portal de Pobles Connectats» and a base description reach the home page, the card shown when the link is shared and the installable app, and the data for search engines present Sóc de Poble as a non-governmental organisation, with its legal name and its own profiles. The browser tab shows the same title, with the unread counter «(N)» in front, and each conversation keeps its own; the Outsider’s welcome card carries the brand and motto in all five languages, «Sóc de Poble. Portal of Connected Villages», and each conversation and the old chat addresses stay out of search engines.',
        'Editing in place: the ✏️ pencil on the blue bar edits System pages on the page itself, without going to /notes, and editorial posts are edited in place too; inside «Advanced editing», the page’s categories, tags and territory are also edited right there, only for whoever manages the system with two-step security.',
        'CONTROL: the bottom bar on phones and tablets shows the first four sections of the side menu, and if that order changes, the bar follows it by itself; the CONTROL footer, with the version and «Legal & privacy», stays fixed and always visible even when the list above scrolls, and the CONTROL menu has menu modes ready, though they cannot be chosen yet.'
      ]),
      eu: Object.freeze([
        'Txataren hasiera-orria: elkarrizketarik irekita ez duen /xat hasiera-orria da eta bilatzaileek aurki dezakete, gune publikoaren erroa helbide nagusitzat hartuta; «Sóc de Poble · Portal de Pobles Connectats» izenburua eta oinarrizko deskribapen bat orri nagusira, esteka partekatzean ikusten den txartelera eta aplikazio instalagarrira iristen dira, eta bilatzaileentzako datuek Sóc de Poble gobernuz kanpoko erakunde gisa aurkezten dute, bere izen legalarekin eta bere profil propioekin. Nabigatzailearen fitxak izenburu bera erakusten du, irakurri gabekoen «(N)» kontagailua aurrean duela, eta elkarrizketa bakoitzak berea gordetzen du; Arrotzaren ongietorri-txartelak marka eta leloa dakartza bost hizkuntzetan, «Sóc de Poble. Konektatutako Herrien Ataria», eta elkarrizketa bakoitza eta txataren helbide zaharrak bilatzaileetatik kanpo geratzen dira.',
        'Leku berean editatzea: barra urdineko ✏️ arkatzak sistemako orriak orri berean editatzen ditu, /notes orrira joan gabe, eta argitalpen editorialak ere leku berean editatzen dira; «Edizio aurreratua» atalaren barruan, orriaren kategoriak, etiketak eta lurraldea ere bertan editatzen dira, bigarren segurtasun-urratsa duen sistema kudeatzen duenarentzat bakarrik.',
        'CONTROL: mugikorreko eta tabletako beheko barra alboko menuaren lehen lau atalak dira, eta ordena hori aldatzen bada, barrak berak jarraitzen dio; CONTROL oina, bertsioarekin eta «Legea eta pribatutasuna» estekarekin, finko eta beti ikusgai geratzen da goiko zerrenda mugitzen denean ere, eta CONTROL menuak menu-moduak prest ditu, baina oraindik ezin dira aukeratu.'
      ]),
      gl: Object.freeze([
        'Portada do Chat: /xat sen ningunha conversa aberta é a portada e os buscadores poden atopala, coa raíz do sitio público como enderezo principal; o título «Sóc de Poble · Portal de Pobles Connectats» e unha descrición de base chegan á páxina de inicio, á tarxeta que se ve ao compartir a ligazón e á aplicación instalable, e os datos para os buscadores presentan Sóc de Poble como unha organización non gobernamental, co seu nome legal e os seus perfís propios. A lapela do navegador di o mesmo título, co contador de non lidas «(N)» diante, e cada conversa conserva o seu; a tarxeta de benvida do Forasteiro leva nas cinco linguas a marca e o lema, «Sóc de Poble. Portal de Vilas Conectadas», e cada conversa e os enderezos antigos do chat seguen fóra dos buscadores.',
        'Editar no mesmo sitio: o lapis ✏️ da barra azul edita as páxinas de Sistema na mesma páxina, sen ir a /notes, e as publicacións editoriais tamén se editan no mesmo sitio; dentro da «Edición avanzada», as categorías, as etiquetas e o territorio da páxina tamén se editan alí mesmo, só para quen administra o sistema co segundo paso de seguridade.',
        'CONTROL: a barra inferior do móbil e da tableta son as catro primeiras seccións do menú lateral, e se esa orde cambia, a barra séguea soa; o pé de CONTROL, coa versión e «Legal e privacidade», queda fixo e sempre visible aínda que a lista de arriba se desprace, e o menú de CONTROL trae preparados os modos do menú, que aínda non se poden escoller.'
      ])
    }),
    correccions: Object.freeze({
      ca: Object.freeze([
        'Connector de WordPress 1.1.36: el traductor té un sostre diari per a cada adreça de connexió (5.000 caràcters de sèrie), una pausa del proveïdor ja no gasta el saldo reservat i els comptadors de cada visitant es guarden fins a la mitjanit UTC.',
        'Qualitat: esta versió consolida les correccions de qualitat de les dues rondes de revisió de la tardor, repartides per moltes pantalles de l’aplicació, i les porta alhora a la web, a les aplicacions de les botigues i al visor del connector de WordPress.'
      ]),
      es: Object.freeze([
        'Conector de WordPress 1.1.36: el traductor tiene un techo diario por cada dirección de conexión (5.000 caracteres de serie), una pausa del proveedor ya no gasta el saldo reservado y los contadores de cada visitante se guardan hasta la medianoche UTC.',
        'Calidad: esta versión consolida las correcciones de calidad de las dos rondas de revisión del otoño, repartidas por muchas pantallas de la aplicación, y las lleva a la vez a la web, a las aplicaciones de las tiendas y al visor del conector de WordPress.'
      ]),
      en: Object.freeze([
        'WordPress plugin 1.1.36: the translator has a daily cap for each connection address (5,000 characters by default), a provider pause no longer spends the reserved balance and the counters for each visitor are kept until midnight UTC.',
        'Quality: this version consolidates the quality fixes from the two rounds of the autumn review, spread across many screens of the app, and brings them at once to the website, the store apps and the viewer of the WordPress plugin.'
      ]),
      eu: Object.freeze([
        'WordPress konektorea 1.1.36: itzultzaileak eguneko muga du konexio-helbide bakoitzeko (berez 5.000 karaktere), hornitzailearen eten batek ez du jada erreserbatutako saldoa gastatzen eta bisitari bakoitzaren kontagailuak UTC gauerdira arte gordetzen dira.',
        'Kalitatea: bertsio honek udazkeneko berrikuspenaren bi txandetako kalitate-zuzenketak finkatzen ditu, aplikazioaren pantaila askotan banatuta, eta aldi berean eramaten ditu webera, denden aplikazioetara eta WordPress konektorearen ikustailera.'
      ]),
      gl: Object.freeze([
        'Conector de WordPress 1.1.36: o tradutor ten un teito diario por cada enderezo de conexión (5.000 caracteres de serie), unha pausa do provedor xa non gasta o saldo reservado e os contadores de cada visitante gárdanse ata a medianoite UTC.',
        'Calidade: esta versión consolida as correccións de calidade das dúas roldas de revisión do outono, repartidas por moitas pantallas da aplicación, e lévaas á vez á web, ás aplicacións das tendas e ao visor do conector de WordPress.'
      ])
    })
  }),
  Object.freeze({
    id: 'v1-2-28',
    itemId: 'registre-de-canvis-v1-2-28',
    versio: 'v1.2.28',
    data: Object.freeze({
      ca: '28 de novembre de 2026',
      es: '28 de noviembre de 2026',
      en: '28 November 2026',
      eu: '2026ko azaroaren 28a',
      gl: '28 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Les 149 receptes del llibre amb escandall, el Calendari en lloc de l’Agenda i un Xat que ja no et fa perdre el lloc',
      es: 'Las 149 recetas del libro con escandallo, el Calendario en lugar de la Agenda y un Chat que ya no te hace perder el sitio',
      en: 'The 149 recipes of the book with costing, the Calendar instead of the Agenda and a Chat that no longer makes you lose your place',
      eu: 'Liburuko 149 errezetak kostu-kalkuluarekin, Egutegia Agendaren ordez eta irakurtzen ari zarena jada mugitzen ez duen Txata',
      gl: 'As 149 receitas do libro con escandallo, o Calendario en lugar da Axenda e un Chat que xa non che fai perder o sitio'
    }),
    resum: Object.freeze({
      ca: 'Maqueta les 149 receptes del llibre amb un escandall automàtic a 4 racions, posa «Calendari» on deia «Agenda» i «Esdeveniments», afig el llapis d’editar a les fitxes, deixa el Xat quiet mentre llegixes i reforça la seguretat del connector de WordPress.',
      es: 'Maqueta las 149 recetas del libro con un escandallo automático a 4 raciones, pone «Calendario» donde decía «Agenda» y «Eventos», añade el lápiz de editar en las fichas, deja el Chat quieto mientras lees y refuerza la seguridad del conector de WordPress.',
      en: 'Lays out the 149 recipes of the book with automatic costing for 4 servings, puts «Calendar» where «Agenda» and «Events» used to be, adds the edit pencil to the records, keeps the Chat still while you read and strengthens the security of the WordPress plugin.',
      eu: 'Liburuko 149 errezetak maketatzen ditu 4 errazioetarako kostu-kalkulu automatikoarekin, «Egutegia» jartzen du «Agenda» eta «Ekitaldiak» zeuden lekuan, editatzeko arkatza gehitzen die fitxei, Txata geldi uzten du irakurtzen duzun bitartean eta WordPress konektorearen segurtasuna indartzen du.',
      gl: 'Maqueta as 149 receitas do libro cun escandallo automático a 4 racións, pon «Calendario» onde dicía «Axenda» e «Eventos», engade o lapis de editar nas fichas, deixa o Chat quedo mentres les e reforza a seguridade do conector de WordPress.'
    }),
    abast: Object.freeze({
      ca: 'Lliurament coordinat: web 1.2.28, connector de WordPress 1.1.35 publicat a WordPress.org i aplicacions de les botigues 1.2.28 (build 31). La pestanya «Missatges i perfils» de la Safata de denúncies depén d’una actualització del servidor (migració 143) que esta crònica no dona per feta.',
      es: 'Entrega coordinada: web 1.2.28, conector de WordPress 1.1.35 publicado en WordPress.org y aplicaciones de las tiendas 1.2.28 (build 31). La pestaña «Mensajes y perfiles» de la Bandeja de denuncias depende de una actualización del servidor (migración 143) que esta crónica no da por hecha.',
      en: 'Coordinated release: website 1.2.28, WordPress plugin 1.1.35 published on WordPress.org and store apps 1.2.28 (build 31). The «Messages and profiles» tab of the Reports tray depends on a server update (migration 143) that this entry does not take for granted.',
      eu: 'Entrega koordinatua: weba 1.2.28, WordPress konektorea 1.1.35 WordPress.org-en argitaratuta eta denden aplikazioak 1.2.28 (31. builda). Salaketen erretiluko «Mezuak eta profilak» fitxa sarrera honek egintzat ematen ez duen zerbitzariko eguneratze baten mende dago (143. migrazioa).',
      gl: 'Entrega coordinada: web 1.2.28, conector de WordPress 1.1.35 publicado en WordPress.org e aplicacións das tendas 1.2.28 (build 31). A lapela «Mensaxes e perfís» da Bandexa de denuncias depende dunha actualización do servidor (migración 143) que esta entrada non dá por feita.'
    }),
    millores: Object.freeze({
      ca: Object.freeze([
        'Receptes: les 149 receptes del llibre amb maquetació editorial i un escandall automàtic a 4 racions, amb un preu propi que es guarda només al teu dispositiu, i el catàleg del rebost ampliat.',
        'Calendari i barres de navegació: «Calendari» substituïx «Agenda» i «Esdeveniments» (les adreces d’abans porten a /calendari) i la pestanya «Agenda» del peu dels perfils passa a dir-se «Calendari»; dins del Calendari, «Agenda» continua sent una de les vistes i «Esdeveniments», el filtre dels actes. La barra de Pobles porta les mateixes píndoles que el Mur (Pobles · Gent · Grups · Empreses · Entitats) i, davall, Xarxa de Pobles · Demografia; el peu dels perfils públics porta el selector Publicat · Gent connectada · Entitats · Pobles.',
        'Fitxes i publicacions: llapis ✏️ per a editar a la barra blava, al costat de CONNECTAR; hora i data reals de l’última publicació a la barra taronja de més pàgines i de /multimedia; el títol de /mur i de /mercat diu quantes publicacions hi ha ara mateix, i la pestanya «Sóc de Poble» del Mur passa a l’adreça /mur?filtre=socdepoble (els enllaços d’abans hi continuen portant).',
        'Herbari: el Banc de Llavors passa a ser un llibre del mateix Espai de Treball que l’Herbari, Rutes de poble passa a ser un catàleg i Arbres Monumentals queda unificat.',
        'Benvinguda, Xats i CONTROL: el botó «Idioma» va just damunt d’«Entrar» i la capçalera del Xat ja no repetix la icona; la fila «💬 Xats» s’alinea amb CONTROL i porta un botó [|<] per a plegar el menú dels xats, i el títol «Xats» té la mateixa fletxa que «Més» i «Comunitats»; la barra CONTROL ja no porta l’enllaç «Idioma» (l’idioma es tria al Xat, a l’accés i a la icona d’usuari) i mostra la versió damunt de «Legal i privacitat».',
        'Moderació i IAIA: la Safata de denúncies té la pestanya «Missatges i perfils»; si has bloquejat algú, el Xat no en mostra els missatges ni en obrir l’aplicació, mentre la llista de bloquejos arriba o si falla, perquè este dispositiu recorda els bloquejos confirmats (només amb la sessió oberta, i els oblida quan ixes); la IAIA diu clarament que parles amb un sistema d’intel·ligència artificial, no amb una persona (llei europea d’intel·ligència artificial, article 50).',
        'Legal i Facturació: /legal incorpora la declaració d’accessibilitat (Llei Europea d’Accessibilitat), amb el compliment parcial, les mesures i com reclamar; Facturació avisa en pantalla que el perfil fiscal i les factures encara no es guarden xifrats.',
        'Registre de canvis de /disseny: torna la v1.2.26, ja no hi ha cap salt de versió i els pics de les llistes queden 3 px més separats del text.'
      ]),
      es: Object.freeze([
        'Recetas: las 149 recetas del libro con maquetación editorial y un escandallo automático a 4 raciones, con un precio propio que se guarda solo en tu dispositivo, y el catálogo de la Despensa ampliado.',
        'Calendario y barras de navegación: «Calendario» sustituye a «Agenda» y «Eventos» (las direcciones de antes llevan a /calendari) y la pestaña «Agenda» del pie de los perfiles pasa a llamarse «Calendario»; dentro del Calendario, «Agenda» sigue siendo una de las vistas y «Eventos», el filtro de los actos. La barra de Pueblos lleva las mismas píldoras que el Muro (Pueblos · Gente · Grupos · Empresas · Entidades) y, debajo, Red de Pueblos · Demografía; el pie de los perfiles públicos lleva el selector Publicado · Gente conectada · Entidades · Pueblos.',
        'Fichas y publicaciones: lápiz ✏️ para editar en la barra azul, junto a CONECTAR; hora y fecha reales de la última publicación en la barra naranja de más páginas y de /multimedia; el título de /mur y de /mercat dice cuántas publicaciones hay ahora mismo, y la pestaña «Sóc de Poble» del Muro pasa a la dirección /mur?filtre=socdepoble (los enlaces de antes siguen llevando a ella).',
        'Herbario: el Banco de Semillas pasa a ser un libro del mismo Espacio de Trabajo que el Herbario, Rutas de pueblo pasa a ser un catálogo y Árboles Monumentales queda unificado.',
        'Bienvenida, Chats y CONTROL: el botón «Idioma» va justo encima de «Entrar» y la cabecera del Chat ya no repite el icono; la fila «💬 Chats» se alinea con CONTROL y lleva un botón [|<] para plegar el menú de los chats, y el título «Chats» tiene la misma flecha que «Más» y «Comunidades»; la barra CONTROL ya no lleva el enlace «Idioma» (el idioma se elige en el Chat, en el acceso y en el icono de usuario) y muestra la versión encima de «Legal y privacidad».',
        'Moderación e IAIA: la Bandeja de denuncias tiene la pestaña «Mensajes y perfiles»; si has bloqueado a alguien, el Chat no muestra sus mensajes ni al abrir la aplicación, mientras la lista de bloqueos llega o si falla, porque este dispositivo recuerda los bloqueos confirmados (solo con la sesión abierta, y los olvida cuando sales); la IAIA dice claramente que hablas con un sistema de inteligencia artificial, no con una persona (ley europea de inteligencia artificial, artículo 50).',
        'Legal y Facturación: /legal incorpora la declaración de accesibilidad (Ley Europea de Accesibilidad), con el cumplimiento parcial, las medidas y cómo reclamar; Facturación avisa en pantalla de que el perfil fiscal y las facturas todavía no se guardan cifrados.',
        'Registro de cambios de /disseny: vuelve la v1.2.26, ya no hay ningún salto de versión y las viñetas de las listas quedan 3 px más separadas del texto.'
      ]),
      en: Object.freeze([
        'Recipes: the 149 recipes of the book with editorial layout and automatic costing for 4 servings, with your own price saved only on your device, and an expanded Pantry catalogue.',
        'Calendar & navigation bars: «Calendar» replaces «Agenda» and «Events» (the old addresses lead to /calendari) and the «Agenda» tab at the foot of profiles is now called «Calendar»; inside the Calendar, «Schedule» is still one of the views and «Events» is the filter for events. The Towns bar carries the same pills as the Wall (Towns · People · Groups · Businesses · Entities) and, below them, Network of Towns · Demographics; the foot of public profiles carries the Published · Connected people · Entities · Towns selector.',
        'Records & posts: ✏️ pencil to edit on the blue bar, next to CONNECT; real time and date of the latest post on the orange bar of more pages and of /multimedia; the title of /mur and /mercat says how many posts there are right now, and the Wall’s «Sóc de Poble» tab moves to the address /mur?filtre=socdepoble (the old links still lead to it).',
        'Herbarium: the Seed Bank becomes a book in the same Workspace as the Herbarium, Village routes becomes a catalogue and Monumental Trees is unified.',
        'Welcome, Chats & CONTROL: the «Language» button sits just above «Sign in» and the Chat header no longer repeats the icon; the «💬 Chats» row lines up with CONTROL, with a [|<] button to fold the chats menu, and the «Chats» title has the same arrow as «More» and «Communities»; the CONTROL bar drops the «Language» link (the language is chosen in Chat, at sign-in and on the user icon) and shows the version above «Legal & privacy».',
        'Moderation & IAIA: the Reports tray has a «Messages and profiles» tab; if you have blocked someone, the Chat does not show their messages, not even when the app opens, while the list of blocks arrives or if it fails, because this device remembers the confirmed blocks (only with your session open, and it forgets them when you sign out); the IAIA clearly says you are talking to an artificial intelligence system, not a person (EU AI Act, article 50).',
        'Legal & Invoicing: /legal includes the accessibility statement (European Accessibility Act), with partial compliance, the measures and how to complain; Invoicing warns on screen that the tax profile and invoices are not yet stored encrypted.',
        '/disseny changelog: v1.2.26 is back, there is no version gap any more and list bullets sit 3 px further from the text.'
      ]),
      eu: Object.freeze([
        'Errezetak: liburuko 149 errezetak maketazio editorialarekin eta 4 errazioetarako kostu-kalkulu automatikoarekin, zure gailuan bakarrik gordetzen den prezio propioarekin, eta Jakitegiko katalogoa zabalduta.',
        'Egutegia eta nabigazio-barrak: «Egutegia»k «Agenda» eta «Ekitaldiak» ordezkatzen ditu (lehengo helbideek /calendari orrira eramaten dute), eta profilen oineko «Agenda» fitxak «Egutegia» du orain izena; Egutegiaren barruan, «Agenda» oraindik ikuspegietako bat da eta «Ekitaldiak», ekitaldien iragazkia. Herrien barrak Hormako pilula berak dakartza (Herriak · Jendea · Taldeak · Enpresak · Entitateak) eta, azpian, Herrien Sarea · Demografia; profil publikoen oinak Argitaratua · Konektatutako jendea · Entitateak · Herriak hautatzailea dakar.',
        'Fitxak eta argitalpenak: ✏️ arkatza editatzeko barra urdinean, KONEKTATU ondoan; azken argitalpenaren benetako ordua eta data orri gehiagoko eta /multimedia orriko barra laranjan; /mur eta /mercat orrien izenburuak orain bertan zenbat argitalpen dauden esaten du, eta Hormako «Sóc de Poble» fitxa /mur?filtre=socdepoble helbidera igarotzen da (lehengo estekek ere hara eramaten dute).',
        'Herbarioa: Hazi Bankua Herbarioaren Lan-eremu bereko liburu bihurtzen da, Herriko ibilbideak katalogo bihurtzen da eta Zuhaitz Monumentalak bateratuta daude.',
        'Ongietorria, Txatak eta CONTROL: «Hizkuntza» botoia «Sartu»ren gainean dago eta Txataren goiburuak ez du ikonoa errepikatzen; «💬 Txatak» errenkada CONTROL barrarekin lerrokatzen da, txaten menua tolesteko [|<] botoiarekin, eta «Txatak» izenburuak «Gehiago» eta «Komunitateak» atalen gezi bera du; CONTROL barrak ez du «Hizkuntza» esteka (hizkuntza Txatean, sarbidean eta erabiltzailearen ikonoan aukeratzen da) eta bertsioa «Legea eta pribatutasuna»ren gainean erakusten du.',
        'Moderazioa eta IAIA: Salaketen erretiluak «Mezuak eta profilak» fitxa du; norbait blokeatu baduzu, Txatak ez ditu haren mezuak erakusten, ezta aplikazioa irekitzean ere, blokeoen zerrenda iristen den bitartean edo huts egiten badu, gailu honek baieztatutako blokeoak gogoratzen dituelako (saioa irekita duzula bakarrik, eta irtetean ahazten ditu); IAIAk argi esaten du adimen artifizialeko sistema batekin ari zarela hizketan, ez pertsona batekin (Europako adimen artifizialaren legea, 50. artikulua).',
        'Legea eta Fakturazioa: /legal orriak irisgarritasun-adierazpena dakar (Irisgarritasunaren Europako Legea), betetze partziala, neurriak eta nola erreklamatu barne; Fakturazioak pantailan ohartarazten du profil fiskala eta fakturak oraindik ez direla zifratuta gordetzen.',
        '/disseny aldaketen erregistroa: v1.2.26 itzuli da, ez dago bertsio-jauzirik eta zerrendetako buletak testutik 3 px urrunago daude.'
      ]),
      gl: Object.freeze([
        'Receitas: as 149 receitas do libro con maquetación editorial e un escandallo automático a 4 racións, cun prezo propio que se garda só no teu dispositivo, e o catálogo da Despensa ampliado.',
        'Calendario e barras de navegación: «Calendario» substitúe «Axenda» e «Eventos» (os enderezos de antes levan a /calendari) e a lapela «Axenda» do pé dos perfís pasa a chamarse «Calendario»; dentro do Calendario, «Axenda» segue sendo unha das vistas e «Eventos», o filtro dos actos. A barra de Vilas leva as mesmas pílulas ca o Muro (Vilas · Xente · Grupos · Empresas · Entidades) e, debaixo, Rede de Vilas · Demografía; o pé dos perfís públicos leva o selector Publicado · Xente conectada · Entidades · Vilas.',
        'Fichas e publicacións: lapis ✏️ para editar na barra azul, xunto a CONECTAR; hora e data reais da última publicación na barra laranxa de máis páxinas e de /multimedia; o título de /mur e de /mercat di cantas publicacións hai agora mesmo, e a lapela «Sóc de Poble» do Muro pasa ao enderezo /mur?filtre=socdepoble (as ligazóns de antes seguen levando a ela).',
        'Herbario: o Banco de Sementes pasa a ser un libro do mesmo Espazo de Traballo ca o Herbario, Rutas de pobo pasa a ser un catálogo e Árbores Monumentais queda unificado.',
        'Benvida, Chats e CONTROL: o botón «Idioma» vai xusto enriba de «Entrar» e a cabeceira do Chat xa non repite a icona; a fila «💬 Chats» alíñase con CONTROL e leva un botón [|<] para pregar o menú dos chats, e o título «Chats» ten a mesma frecha ca «Máis» e «Comunidades»; a barra CONTROL xa non leva a ligazón «Idioma» (o idioma escóllese no Chat, no acceso e na icona de usuario) e mostra a versión enriba de «Legal e privacidade».',
        'Moderación e IAIA: a Bandexa de denuncias ten a lapela «Mensaxes e perfís»; se bloqueaches a alguén, o Chat non mostra as súas mensaxes nin ao abrir a aplicación, mentres a lista de bloqueos chega ou se falla, porque este dispositivo lembra os bloqueos confirmados (só coa sesión aberta, e esquéceos cando saes); a IAIA di claramente que falas cun sistema de intelixencia artificial, non cunha persoa (lei europea de intelixencia artificial, artigo 50).',
        'Legal e Facturación: /legal incorpora a declaración de accesibilidade (Lei Europea de Accesibilidade), co cumprimento parcial, as medidas e como reclamar; Facturación avisa en pantalla de que o perfil fiscal e as facturas aínda non se gardan cifrados.',
        'Rexistro de cambios de /disseny: volve a v1.2.26, xa non hai ningún salto de versión e as viñetas das listas quedan 3 px máis separadas do texto.'
      ])
    }),
    correccions: Object.freeze({
      ca: Object.freeze([
        'Xat: la cerca dins de la conversa ja no salta ni et trau de la casella; les reaccions mostren el que diu el servidor; un missatge teu enviat des d’un altre aparell ja no t’arrossega al final; el que carrega per damunt ja no empeny el que llegixes a l’iPhone, i les marques de la llista ja no tornen enrere.',
        'Traductor: el gallec ix sense marques estranyes, i el basc i l’alemany avisen honestament de les seues limitacions.',
        'Enllaços i informació: 54 enllaços interns que portaven a una pàgina equivocada (al directori en lloc del teu perfil, o a «L’Ànima de la IAIA» en lloc de la fitxa de la IAIA) ara porten al lloc correcte, i la IAIA i el panell d’administració diuen que la candidatura a NLnet està resolta i sense finançament.',
        'Seguretat i connector de WordPress 1.1.35: el traductor del connector només accepta peticions del mateix lloc, amb un testimoni de seguretat i un límit de peticions; hi ha /.well-known/security.txt i SECURITY.md per a avisar de problemes de seguretat; la pàgina publicada ja no porta cap adreça local en la seua política de seguretat de contingut (la que envia el servidor ja no en portava), i l’aplicació guarda fins a 2.400 fitxers per a quan no hi ha connexió.'
      ]),
      es: Object.freeze([
        'Chat: la búsqueda dentro de la conversación ya no salta ni te saca de la casilla; las reacciones muestran lo que dice el servidor; un mensaje tuyo enviado desde otro aparato ya no te arrastra al final; lo que carga por encima ya no empuja lo que lees en el iPhone, y las marcas de la lista ya no vuelven atrás.',
        'Traductor: el gallego sale sin marcas extrañas, y el euskera y el alemán avisan honestamente de sus limitaciones.',
        'Enlaces e información: 54 enlaces internos que llevaban a una página equivocada (al directorio en lugar de tu perfil, o a «El Alma de la IAIA» en lugar de la ficha de la IAIA) ahora llevan al sitio correcto, y la IAIA y el panel de administración dicen que la candidatura a NLnet está resuelta y sin financiación.',
        'Seguridad y conector de WordPress 1.1.35: el traductor del conector solo acepta peticiones del mismo sitio, con un testigo de seguridad y un límite de peticiones; hay /.well-known/security.txt y SECURITY.md para avisar de problemas de seguridad; la página publicada ya no lleva ninguna dirección local en su política de seguridad de contenido (la que envía el servidor ya no llevaba ninguna), y la aplicación guarda hasta 2.400 archivos para cuando no hay conexión.'
      ]),
      en: Object.freeze([
        'Chat: searching within a conversation no longer jumps or kicks you out of the box; reactions show what the server says; a message of yours sent from another device no longer drags you to the bottom; content loading above no longer pushes what you are reading on iPhone, and the marks in the list no longer go backwards.',
        'Translator: Galician comes out without strange marks, and Basque and German honestly warn about their limitations.',
        'Links & information: 54 internal links that led to the wrong page (the directory instead of your profile, or «The Soul of IAIA» instead of the IAIA’s own page) now lead to the right place, and the IAIA and the administration panel say the NLnet application is resolved and without funding.',
        'Security & WordPress plugin 1.1.35: the plugin translator only accepts requests from the same site, with a security token and a request limit; /.well-known/security.txt and SECURITY.md are published for security reports; the published page no longer carries any local address in its content security policy (the one the server sends already had none), and the app keeps up to 2,400 files for when there is no connection.'
      ]),
      eu: Object.freeze([
        'Txata: elkarrizketa barruko bilaketak ez du jauzirik egiten ezta laukitik ateratzen ere; erreakzioek zerbitzariak esaten duena erakusten dute; beste gailu batetik bidalitako zure mezu batek ez zaitu amaierara eramaten; goian kargatzen denak ez du iPhonean irakurtzen ari zarena bultzatzen, eta zerrendako markek ez dute atzera egiten.',
        'Itzultzailea: galegoa marka arrarorik gabe ateratzen da, eta euskarak eta alemanak zintzo ohartarazten dituzte beren mugak.',
        'Estekak eta informazioa: orri okerrera zeramaten 54 barne-estekek (direktoriora zure profilaren ordez, edo «IAIAren Arima» orrira IAIAren fitxaren ordez) orain leku zuzenera eramaten dute, eta IAIAk eta administrazio-panelak diote NLnet-erako hautagaitza ebatzita dagoela eta finantzaketarik gabe.',
        'Segurtasuna eta WordPress konektorea 1.1.35: konektorearen itzultzaileak gune bereko eskaerak bakarrik onartzen ditu, segurtasun-token batekin eta eskaera-muga batekin; /.well-known/security.txt eta SECURITY.md argitaratuta daude segurtasun-arazoen berri emateko; argitaratutako orriak ez du tokiko helbiderik bere eduki-segurtasun politikan (zerbitzariak bidaltzen duenak ez zuen lehendik ere), eta aplikazioak 2.400 fitxategi arte gordetzen ditu konexiorik ez dagoenerako.'
      ]),
      gl: Object.freeze([
        'Chat: a busca dentro da conversa xa non salta nin te saca da caixa; as reaccións mostran o que di o servidor; unha mensaxe túa enviada desde outro aparello xa non te arrastra ao final; o que carga por riba xa non empurra o que les no iPhone, e as marcas da lista xa non volven atrás.',
        'Tradutor: o galego sae sen marcas estrañas, e o éuscaro e o alemán avisan honestamente das súas limitacións.',
        'Ligazóns e información: 54 ligazóns internas que levaban a unha páxina equivocada (ao directorio en lugar do teu perfil, ou a «A Alma da IAIA» en lugar da ficha da IAIA) agora levan ao lugar correcto, e a IAIA e o panel de administración din que a candidatura a NLnet está resolta e sen financiamento.',
        'Seguridade e conector de WordPress 1.1.35: o tradutor do conector só acepta peticións do mesmo sitio, cun testemuño de seguridade e un límite de peticións; hai /.well-known/security.txt e SECURITY.md para avisar de problemas de seguridade; a páxina publicada xa non leva ningún enderezo local na súa política de seguridade de contido (a que envía o servidor xa non levaba ningún), e a aplicación garda ata 2.400 ficheiros para cando non hai conexión.'
      ])
    })
  }),
  Object.freeze({
    id: 'v1-2-27',
    itemId: 'registre-de-canvis-v1-2-27',
    versio: 'v1.2.27',
    data: Object.freeze({
      ca: '28 de novembre de 2026',
      es: '28 de noviembre de 2026',
      en: '28 November 2026',
      eu: '2026ko azaroaren 28a',
      gl: '28 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Herbari 117 contrastat i Banc de Llavors 34 en revisió, guia del segon pas d’administració i lectura inicial sense programes afegits',
      es: 'Herbario 117 contrastado y Banco de Semillas 34 en revisión, guía del segundo paso de administración y lectura inicial sin programas añadidos',
      en: 'Cross-checked Herbarium 117 and Seed Bank 34 under review, two-step administration guide and initial reading without extra programs',
      eu: 'Kontrastatutako 117ko Herbarioa eta berrikuspeneko 34ko Hazi Bankua, administrazioko bigarren urratsaren gida eta hasierako irakurketa',
      gl: 'Herbario 117 contrastado e Banco de Sementes 34 en revisión, guía do segundo paso de administración e lectura inicial sen programas engadidos'
    }),
    resum: Object.freeze({
      ca: 'Integra els 117 estudis contrastats de l’Herbari i obri les 34 espècies (128 varietats) del Banc de Llavors encara en revisió, aclarix el segon pas del tauler d’administració, incorpora lectura inicial llegible i reforça nucli, Xat i connector WordPress.',
      es: 'Integra los 117 estudios contrastados del Herbario y abre las 34 especies (128 variedades) del Banco de Semillas aún en revisión, aclara el segundo paso del tablero de administración, incorpora lectura inicial legible y refuerza núcleo, Chat y conector WordPress.',
      en: 'Integrates the 117 cross-checked Herbarium studies and opens the 34 Seed Bank species (128 varieties) under review, clarifies two-step security for the administration board, adds initial readable text and hardens core, Chat and the WordPress plugin.',
      eu: 'Herbarioaren 117 azterketa kontrastatuak integratzen ditu eta Hazi Bankuaren 34 espezieak (128 barietate) berrikuspenean irekitzen ditu, administrazio-taulako bigarren urratsa argitzen du, hasierako irakurketa gehitzen du eta nukleoa, Txata zein WordPress konektorea sendotzen ditu.',
      gl: 'Integra os 117 estudos contrastados do Herbario e abre as 34 especies (128 variedades) do Banco de Sementes aínda en revisión, aclara o segundo paso do taboleiro de administración, incorpora lectura inicial lexible e reforza núcleo, Chat e conector WordPress.'
    }),
    abast: Object.freeze({
      ca: 'Lliurament coordinat: web 1.2.27, connector WordPress 1.1.34 publicat a WordPress.org i aplicacions de botigues 1.2.27 (build 30). La comprovació al servidor del segon pas i les migracions noves pendents no es donen per aplicades en esta crònica.',
      es: 'Entrega coordinada: web 1.2.27, conector WordPress 1.1.34 publicado en WordPress.org y aplicaciones de tiendas 1.2.27 (build 30). La comprobación en servidor del segundo paso y las nuevas migraciones pendientes no se dan por aplicadas en esta crónica.',
      en: 'Coordinated release: website 1.2.27, WordPress plugin 1.1.34 published on WordPress.org and store apps 1.2.27 (build 30). Server-side second-factor enforcement and pending server updates are not assumed applied in this entry.',
      eu: 'Entrega koordinatua: weba 1.2.27, WordPress konektorea 1.1.34 WordPress.org-en argitaratuta eta denden aplikazioak 1.2.27 (30. builda). Bigarren urratsaren zerbitzariko egiaztapena eta zain dauden eguneratzeak ez dira aplikatutzat ematen sarrera honetan.',
      gl: 'Entrega coordinada: web 1.2.27, conector WordPress 1.1.34 publicado en WordPress.org e aplicacións de tendas 1.2.27 (build 30). A comprobación no servidor do segundo paso e as actualizacións pendentes non se dan por aplicadas nesta entrada.'
    }),
    millores: Object.freeze({
      ca: Object.freeze([
        'Herbari i Banc de Llavors: 117 fitxes contrastades (114 amb carrusel fotogràfic amb autoria i llicència) + 34 espècies (128 varietats) obertes en revisió, amb banda superior en plantes de toxicitat mortal, alta o d’algun òrgan.',
        'Administració a El meu perfil: guia en 3 passos del segon pas en 5 llengües per a qui administra el Mas, botó de còpia amb reserva manual i aïllament en canviar de compte.',
        'Lectura inicial: les pàgines principals del portal, els articles propis del Mur i les 117 fitxes de l’Herbari (amb la transcripció de la font) servixen text llegible dins l’arxiu inicial.',
        'Editor, dates i classificacions: «Entradeta» en valencià, botó «Desfés l’enganxat», data real de l’última publicació vigent, llistes polides a /disseny i un sol control d’edició de classificacions.'
      ]),
      es: Object.freeze([
        'Herbario y Banco de Semillas: 117 fichas contrastadas (114 con carrusel fotográfico con autoría y licencia) + 34 especies (128 variedades) abiertas en revisión, con banda superior en plantas de toxicidad mortal, alta o de algún órgano.',
        'Administración en Mi perfil: guía en 3 pasos del segundo paso en 5 lenguas para quien administra el Mas, botón de copia con respaldo manual y aislamiento al cambiar de cuenta.',
        'Lectura inicial: las páginas principales del portal, los artículos propios del Muro y las 117 fichas del Herbario (con la transcripción de la fuente) sirven texto legible en el archivo inicial.',
        'Editor, fechas y clasificaciones: «Entradilla» conservada en castellano, botón «Deshacer el pegado», fecha real de última publicación vigente, listas pulidas en /disseny y control único de clasificaciones.'
      ]),
      en: Object.freeze([
        'Herbarium & Seed Bank: 117 cross-checked records (114 with credited photo carousel) + 34 species (128 varieties) opened under review, with a top alert banner on plants with deadly, high or organ-specific toxicity.',
        'Administration in My profile: 3-step two-step security guide in 5 languages for whoever manages el Mas, copy button with manual fallback and clean isolation across account switches.',
        'Initial reading: main portal pages, Sóc de Poble Wall articles and all 117 Herbarium records (with source transcription) carry readable text in their initial document.',
        'Editor, dates & classifications: «Standfirst» preserved, «Undo paste» button, real latest-post dates, tidier /disseny lists and a single classification editor control.'
      ]),
      eu: Object.freeze([
        'Herbarioa eta Hazi Bankua: 117 fitxa kontrastatu (114 egiletza eta lizentziadun argazki-karruselarekin) + 34 espezie (128 barietate) berrikuspenean irekita, toxikotasun hilgarri, handi edo organoko landareetan goiko zerrendarekin.',
        'Administrazioa Nire profilan: bigarren urratsaren 3 urratseko gida 5 hizkuntzetan el Mas kudeatzen duenarentzat, eskuzko aukeradun kopiatzeko botoia eta kontu-aldaketako isolamendua.',
        'Hasierako irakurketa: atariko orri nagusiek, Hormako artikulu propioek eta Herbarioko 117 fitxek (iturriaren transkripzioarekin) testu irakurgarria dakarte hasierako fitxategian.',
        'Editorea, datak eta sailkapenak: «Sarrera» gordeta, «Desegin itsatsitakoa» botoia, azken argitalpenaren benetako data, /disseny zerrenda garbiagoak eta sailkapen-kontrol bakarra.'
      ]),
      gl: Object.freeze([
        'Herbario e Banco de Sementes: 117 fichas contrastadas (114 con carrusel fotográfico con autoría e licenza) + 34 especies (128 variedades) abertas en revisión, con banda superior en plantas de toxicidade mortal, alta ou dalgún órgano.',
        'Administración no Meu perfil: guía en 3 pasos do segundo paso en 5 linguas para quen administra el Mas, botón de copia con respaldo manual e illamento ao cambiar de conta.',
        'Lectura inicial: as páxinas principais do portal, os artigos propios do Muro e as 117 fichas do Herbario (coa transcrición da fonte) serven texto lexible no arquivo inicial.',
        'Editor, datas e clasificacións: «Entradiña» conservada en galego, botón «Desfacer o pegado», data real da última publicación vixente, listas pulidas en /disseny e control único de clasificacións.'
      ])
    }),
    correccions: Object.freeze({
      ca: Object.freeze([
        'Nucli i identitats: 18 correccions del Gauntlet (pertinences sense caure a persona, neteja d’eixida, protecció d’esborranys, avís en lliscar per recarregar i «Elimina per a tothom» en fils oberts).',
        'Banc de Llavors i Xat: pestanyes dels tres llibres sempre visibles sense solapament i títol accessible en mòbil estret al Xat.',
        'Connector WordPress i perímetre: paquet d’arrencada alleugerit (-10,9 KB), paquet públic anterior amb comprovació neta (revisió privada pendent), retirada d’adreces locals en producció i 0 avisos de compilació a la Nevera.'
      ]),
      es: Object.freeze([
        'Núcleo e identidades: 18 correcciones del Gauntlet (pertenencias sin caer a persona, limpieza de salida, protección de borradores, aviso al deslizar para recargar y «Eliminar para todos» en hilos abiertos).',
        'Banco de Semillas y Chat: pestañas de los tres libros siempre visibles sin solapamiento y título accesible en móvil estrecho en el Chat.',
        'Conector WordPress y perímetro: paquete de arranque aligerado (-10,9 KB), paquete público anterior con comprobación limpia (revisión privada pendiente), retirada de direcciones locales en producción y 0 avisos de compilación en la Despensa.'
      ]),
      en: Object.freeze([
        'Core & identities: 18 Gauntlet fixes (memberships stay bound to organisation, clean sign-out, safer drafts, pull-to-refresh confirmation and «Delete for everyone» on open threads).',
        'Seed Bank & Chat: three book tabs remain visible without overlap and narrow-screen Chat exposes an accessible top-level heading.',
        'WordPress plugin & perimeter: lighter startup bundle (-10.9 KB), earlier public package checked clean (private review pending), local test hosts removed from production headers and 0 build warnings in Pantry.'
      ]),
      eu: Object.freeze([
        'Nukleoa eta nortasunak: Gauntlet-en 18 zuzenketa (erakundeak ez dira kontu pertsonalera erortzen, irteera garbia, zirriborro babestuak, berritzeko irristatze-abisua eta «Ezabatu guztiontzat» hari irekietan).',
        'Hazi Bankua eta Txata: hiru liburuen fitxak beti bistan gainjarri gabe eta pantaila estuko Txatean goiburu irisgarria.',
        'WordPress konektorea eta perimetroa: abiarazte-pakete arinagoa (-10,9 KB), aurreko pakete publikoa egiaztatuta (berrikuspen pribatua zain), ekoizpeneko goiburuetatik proba-helbideak kenduta eta 0 abisu Jakitegian.'
      ]),
      gl: Object.freeze([
        'Núcleo e identidades: 18 correccións do Gauntlet (pertenzas sen caer a persoa, limpeza de saída, protección de borradores, aviso ao deslizar para recargar e «Eliminar para todos» en fíos abertos).',
        'Banco de Sementes e Chat: lapelas dos tres libros sempre visibles sen solapamento e título accesible en móbil estreito no Chat.',
        'Conector WordPress e perímetro: paquete de arranque alixeirado (-10,9 KB), paquete público anterior comprobado limpo (revisión privada pendente), retirada de enderezos locais en produción e 0 avisos de compilación na Despensa.'
      ])
    })
  }),
  /* IDEA-442 (v1.2.28) · La v1.2.26 torna al registre: els mateixos fets que la crònica FITA_V1226 de
     pageContent.r10.js, en les cinc llengües, amb les novetats i millores a «Millores». L'abast diu el que
     la crònica deia quan es va escriure; no dona per fet cap canvi del servidor. */
  Object.freeze({
    id: 'v1-2-26',
    itemId: 'registre-de-canvis-v1-2-26',
    versio: 'v1.2.26',
    data: Object.freeze({
      ca: '26 de novembre de 2026',
      es: '26 de noviembre de 2026',
      en: '26 November 2026',
      eu: '2026ko azaroaren 26a',
      gl: '26 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Pàgines de categoria i d’etiqueta per a les publicacions, amb el seu territori, i el Bloc de notes ordenat',
      es: 'Páginas de categoría y de etiqueta para las publicaciones, con su territorio, y el Bloc de notas ordenado',
      en: 'Category and tag pages for the posts, with their territory, and a tidier Notebook',
      eu: 'Kategoria eta etiketa orriak argitalpenentzat, haien lurraldearekin, eta Koaderno txukunagoa',
      gl: 'Páxinas de categoría e de etiqueta para as publicacións, co seu territorio, e o Caderno de notas ordenado'
    }),
    resum: Object.freeze({
      ca: 'Dona una pàgina pròpia a les categories i etiquetes de les publicacions, hi posa a la vista el territori de les seues targetes, ordena el Bloc de notes amb una carpeta nova i fa més fàcils de llegir les pàgines legals, l’Índex de la Consola i la Wiki.',
      es: 'Da una página propia a las categorías y etiquetas de las publicaciones, pone a la vista el territorio de sus tarjetas, ordena el Bloc de notas con una carpeta nueva y hace más fáciles de leer las páginas legales, el índice de la Consola y la Wiki.',
      en: 'Gives the categories and tags of the posts their own page, puts the territory of their cards in view, tidies the Notebook with a new folder and makes the legal pages, the Console index and the Wiki easier to read.',
      eu: 'Orri propioa ematen die argitalpenen kategoria eta etiketei, haien txartelen lurraldea agerian jartzen du, Koadernoa karpeta berri batekin antolatzen du eta orri legalak, Kontsolaren aurkibidea eta Wikia irakurtzeko errazago egiten ditu.',
      gl: 'Dá unha páxina propia ás categorías e etiquetas das publicacións, pon á vista o territorio das súas tarxetas, ordena o Caderno de notas cun cartafol novo e fai máis doadas de ler as páxinas legais, o índice da Consola e a Wiki.'
    }),
    abast: Object.freeze({
      ca: 'Web 1.2.26 i connector de WordPress 1.1.33, amb el visor al dia, al repositori (quan es va escriure la crònica, a WordPress.org hi havia la 1.1.32); les aplicacions de les botigues continuen en la 1.2.24 (build 29). Els avisos del xat al mòbil continuen apagats de sèrie, la política de privacitat es manté en la versió 2.5 i l’edició directa de les pàgines de categoria i d’etiqueta, reservada a qui administra el Mas, depén d’un canvi del servidor que esta crònica no dona per fet.',
      es: 'Web 1.2.26 y conector de WordPress 1.1.33, con el visor al día, en el repositorio (cuando se escribió la crónica, en WordPress.org estaba la 1.1.32); las aplicaciones de las tiendas siguen en la 1.2.24 (build 29). Los avisos del chat en el móvil siguen apagados de serie, la política de privacidad se mantiene en la versión 2.5 y la edición directa de las páginas de categoría y de etiqueta, reservada a quien administra el Mas, depende de un cambio del servidor que esta crónica no da por hecho.',
      en: 'Website 1.2.26 and WordPress plugin 1.1.33, with the viewer up to date, in the repository (at the time of writing, WordPress.org had 1.1.32); the store apps stay on 1.2.24 (build 29). Chat notifications in the mobile apps remain off by default, the privacy policy stays at version 2.5 and direct editing of the category and tag pages, reserved for whoever runs el Mas, depends on a server change that this chronicle does not take for granted.',
      eu: 'Weba 1.2.26 eta WordPress konektorea 1.1.33, ikustailea eguneratuta, biltegian (kronika idatzi zenean, WordPress.org-en 1.1.32 zegoen); denden aplikazioek 1.2.24an jarraitzen dute (29. builda). Mugikorreko txataren abisuak berez itzalita daude oraindik, pribatutasun-politika 2.5 bertsioan mantentzen da eta kategoria eta etiketa orrien zuzeneko edizioa, el Mas kudeatzen duenarentzat gordea, kronika honek egintzat ematen ez duen zerbitzariko aldaketa baten mende dago.',
      gl: 'Web 1.2.26 e conector de WordPress 1.1.33, co visor ao día, no repositorio (cando se escribiu a crónica, en WordPress.org estaba a 1.1.32); as aplicacións das tendas seguen na 1.2.24 (build 29). Os avisos do chat no móbil seguen apagados de serie, a política de privacidade mantense na versión 2.5 e a edición directa das páxinas de categoría e de etiqueta, reservada a quen administra el Mas, depende dun cambio do servidor que esta crónica non dá por feito.'
    }),
    millores: Object.freeze({
      ca: Object.freeze([
        'Categories i etiquetes: les píndoles de colors de les targetes porten a la pàgina de la seua classificació (Idees, per exemple), amb títol, subtítol, entradeta i les targetes que la porten; a les que signa Sóc de Poble, la barra de dalt porta el seu avatar i el mateix poble que al Mur.',
        'Bloc de notes: carpeta nova «En producció» per a separar els escrits que estàs fent de la Safata d’Entrada i de la resta de notes; el botó que maqueta la targeta proposa títol, subtítol i entradeta a partir del principi del text i no toca el cos.',
        'Territori: a les pàgines de cada categoria i etiqueta, davall de les píndoles, les targetes que tenen territori el porten en text centrat i clicable (demarcació, comarca, poble i paratges, cada un amb el seu enllaç).',
        'Entradetes netes: les del Mur i de les pàgines es lligen sense asteriscs ni altres marques d’escriptura a la vista i sense negretes, perquè el primer paràgraf es llija d’un colp d’ull.',
        'Legal i privacitat i Consola: cap buit gran ni ratlla separadora entre els apartats legals, i l’Índex de la Consola, al peu del tauler, es llig en una sola columna, de dalt a baix, també en pantalla gran.',
        'Wiki de Poble: cada habilitat de treball de les IA del Mas s’obri sencera, amb el seu quadre tècnic, un enllaç a l’explorador de la Consola i un botó per a baixar-la; la pàgina es carrega només quan l’obris.'
      ]),
      es: Object.freeze([
        'Categorías y etiquetas: las píldoras de colores de las tarjetas llevan a la página de su clasificación (Idees, por ejemplo), con título, subtítulo, entradilla y las tarjetas que la llevan; en las que firma Sóc de Poble, la barra de arriba lleva su avatar y el mismo pueblo que en el Muro.',
        'Bloc de notas: carpeta nueva «En producción» para separar los escritos que estás haciendo de la Safata d’Entrada y del resto de notas; el botón que maqueta la tarjeta propone título, subtítulo y entradilla a partir del principio del texto y no toca el cuerpo.',
        'Territorio: en las páginas de cada categoría y etiqueta, debajo de las píldoras, las tarjetas que tienen territorio lo llevan en texto centrado y clicable (demarcación, comarca, pueblo y parajes, cada uno con su enlace).',
        'Entradillas limpias: las del Muro y de las páginas se leen sin asteriscos ni otras marcas de escritura a la vista y sin negritas, para que el primer párrafo se lea de un vistazo.',
        'Legal y privacidad y Consola: ningún hueco grande ni raya separadora entre los apartados legales, y el índice de la Consola, al pie del tablero, se lee en una sola columna, de arriba abajo, también en pantalla grande.',
        'Wiki de Poble: cada habilidad de trabajo de las IA del Mas se abre entera, con su cuadro técnico, un enlace al explorador de la Consola y un botón para descargarla; la página se carga solo cuando la abres.'
      ]),
      en: Object.freeze([
        'Categories & tags: the coloured pills on the cards lead to the page of their classification (Idees, for example), with a title, subtitle, lead and the cards that carry it; on those signed by Sóc de Poble, the top bar shows its avatar and the same village as on the Wall.',
        'Notebook: new «In production» folder to keep the pieces you are writing apart from the Safata d’Entrada and the rest of your notes; the button that lays out the card suggests title, subtitle and lead from the start of the text and leaves the body untouched.',
        'Territory: on the category and tag pages, below the pills, the cards that have a territory show it as centred, clickable text (province, county, village and natural sites, each with its own link).',
        'Clean leads: those on the Wall and on the pages read with no asterisks or other writing marks in sight and no bold, so that the first paragraph can be read at a glance.',
        'Legal and privacy & Console: no large gap or separator bar between the legal sections, and the index at the foot of the Console reads in a single column, from top to bottom, also on a large screen.',
        'Wiki de Poble: each working skill of the AIs of el Mas opens in full, with its technical panel, a link to the Console explorer and a button to download it; the page loads only when you open it.'
      ]),
      eu: Object.freeze([
        'Kategoriak eta etiketak: txarteletako koloretako pilulek beren sailkapenaren orrira eramaten dute (Idees, adibidez), izenburu, azpititulu eta sarrerarekin eta hura daramaten txartelekin; Sóc de Poble proiektuak sinatzen dituenetan, goiko barrak haren avatarra eta Horman bezala haren herria erakusten ditu.',
        'Koadernoa: «Produkzioan» karpeta berria, idazten ari zaren testuak Safata d’Entrada karpetatik eta gainerako oharretatik bereizteko; txartela maketatzen duen botoiak testuaren hasieratik izenburua, azpititulua eta sarrera proposatzen ditu, eta gorputza ez du ukitzen.',
        'Lurraldea: kategoria eta etiketa orrietan, pilulen azpian, lurraldea duten txartelek testu erdiratu eta klikagarrian erakusten dute (probintzia, eskualdea, herria eta naturguneak, bakoitza bere estekarekin).',
        'Sarrera garbiak: Hormako eta orrietako sarrerak agerian izartxorik eta beste idazketa-markarik gabe eta letra lodirik gabe irakurtzen dira, lehen paragrafoa begi-kolpe batean irakurri ahal izateko.',
        'Legea eta pribatutasuna eta Kontsola: hutsune handirik eta marra bereizlerik ez atal legalen artean, eta Kontsolaren beheko aurkibidea zutabe bakarrean irakurtzen da, goitik behera, pantaila handian ere bai.',
        'Wiki de Poble: el Mas etxeko adimen artifizialen lan-trebetasun bakoitza osorik irekitzen da, bere koadro teknikoarekin, Kontsolaren arakatzailerako esteka batekin eta deskargatzeko botoi batekin; orria irekitzen duzunean bakarrik kargatzen da.'
      ]),
      gl: Object.freeze([
        'Categorías e etiquetas: as pílulas de cores das tarxetas levan á páxina da súa clasificación (Idees, por exemplo), con título, subtítulo, entradiña e as tarxetas que a levan; nas que asina Sóc de Poble, a barra de arriba leva o seu avatar e a mesma vila ca no Muro.',
        'Caderno de notas: cartafol novo «En produción» para separar os escritos que estás a facer da Safata d’Entrada e do resto de notas; o botón que maqueta a tarxeta propón título, subtítulo e entradiña a partir do comezo do texto e non toca o corpo.',
        'Territorio: nas páxinas de cada categoría e etiqueta, debaixo das pílulas, as tarxetas que teñen territorio lévano en texto centrado e clicable (demarcación, comarca, vila e paraxes, cada elemento coa súa ligazón).',
        'Entradiñas limpas: as do Muro e das páxinas lense sen asteriscos nin outras marcas de escritura á vista e sen negriñas, para que o primeiro parágrafo se lea dunha ollada.',
        'Legal e privacidade e Consola: ningún oco grande nin liña separadora entre os apartados legais, e o índice ao pé da Consola lese nunha soa columna, de arriba abaixo, tamén en pantalla grande.',
        'Wiki de Poble: cada habilidade de traballo coa que traballan as IA de el Mas ábrese enteira, co seu cadro técnico, unha ligazón ao explorador da Consola e un botón para descargala; a páxina cárgase só cando a abres.'
      ])
    }),
    correccions: Object.freeze({
      ca: Object.freeze([
        'Xat: si elimines un missatge que encara s’està enviant, s’anul·la l’enviament; si ja havia eixit, s’esborra per a tothom quan apareix, i si no es pot, el text torna a la conversa amb un avís (abans desapareixia de la pantalla però acabava arribant igualment).',
        'Mur: quan una foto d’una nota no es pot fer pública, la nota no es publica i t’ho diu amb el motiu, en la teua llengua (abans eixia sense la imatge i et deia que s’havia publicat bé).'
      ]),
      es: Object.freeze([
        'Chat: si eliminas un mensaje que aún se está enviando, se anula el envío; si ya había salido, se borra para todos cuando aparece, y si no se puede, el texto vuelve a la conversación con un aviso (antes desaparecía de la pantalla pero acababa llegando igualmente).',
        'Muro: cuando una foto de una nota no se puede hacer pública, la nota no se publica y te lo dice con el motivo, en tu lengua (antes salía sin la imagen y te decía que se había publicado bien).'
      ]),
      en: Object.freeze([
        'Chat: if you delete a message that is still being sent, the sending is now cancelled; if it had already gone out, it is deleted for everyone when it appears, and if that fails, the text returns to the conversation with a warning (before, it vanished from the screen but arrived all the same).',
        'Wall: when a photo in a note cannot be made public, the note is not published and you are told the reason, in your language (before, it went out without the image and told you it had been published correctly).'
      ]),
      eu: Object.freeze([
        'Txata: oraindik bidaltzen ari den mezu bat ezabatzen baduzu, bidalketa bertan behera geratzen da; dagoeneko irten bazen, guztiontzat ezabatzen da agertzen denean, eta ezin bada, testua elkarrizketara itzultzen da abisu batekin (lehen pantailatik desagertzen zen baina berdin iristen zen).',
        'Horma: ohar bateko argazki bat ezin denean publiko egin, oharra ez da argitaratzen eta arrazoia esaten dizu, zure hizkuntzan (lehen irudirik gabe argitaratzen zen eta ondo argitaratu zela esaten zizun).'
      ]),
      gl: Object.freeze([
        'Chat: se eliminas unha mensaxe que aínda se está a enviar, anúlase o envío; se xa saíra, bórrase para todos cando aparece, e se non se pode, o texto volve á conversa cun aviso (antes desaparecía da pantalla pero acababa chegando igualmente).',
        'Muro: cando unha foto dunha nota non se pode facer pública, a nota non se publica e amósache o motivo, na túa lingua (antes saía sen a imaxe e dicíache que se publicara ben).'
      ])
    })
  }),
  Object.freeze({
    id: 'v1-2-25',
    itemId: 'registre-de-canvis-v1-2-25',
    versio: 'v1.2.25',
    data: Object.freeze({
      ca: '25 de novembre de 2026',
      es: '25 de noviembre de 2026',
      en: '25 November 2026',
      eu: '2026ko azaroaren 25a',
      gl: '25 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Integrada en la v1.2.26 · onada v1.2.25 (Registre de canvis a /disseny i navegació per teclat)',
      es: 'Integrada en la v1.2.26 · oleada v1.2.25 (Registro de cambios en /disseny y navegación por teclado)',
      en: 'Integrated into v1.2.26 · wave v1.2.25 (Changelog in /disseny and keyboard navigation)',
      eu: 'v1.2.26an integratua · v1.2.25 olatua (Aldaketen erregistroa /disseny atalean eta teklatu-nabigazioa)',
      gl: 'Integrada na v1.2.26 · onda v1.2.25 (Rexistro de cambios en /disseny e navegación por teclado)'
    }),
    resum: Object.freeze({
      ca: 'Esta onada no es va publicar a soles: arriba a la web i al connector amb la v1.2.26 (26 de novembre de 2026), i la crònica completa és la de la v1.2.26 a /versions.',
      es: 'Esta oleada no se publicó sola: llega a la web y al conector con la v1.2.26 (26 de noviembre de 2026), y la crónica completa es la de la v1.2.26 en /versions.',
      en: 'This wave was not released on its own: it reaches the website and the plugin with v1.2.26 (26 November 2026), and the full chronicle is the v1.2.26 one in /versions.',
      eu: 'Olatu hau ez zen bakarrik argitaratu: v1.2.26rekin iristen da webera eta konektorera (2026ko azaroaren 26a), eta kronika osoa /versions orriko v1.2.26koa da.',
      gl: 'Esta onda non se publicou soa: chega á web e ao conector coa v1.2.26 (26 de novembro de 2026), e a crónica completa é a da v1.2.26 en /versions.'
    }),
    abast: Object.freeze({
      ca: 'No publicada a soles: integrada en la v1.2.26 (web 1.2.26; connector 1.1.33 al repositori i 1.1.32 a WordPress.org). Les aplicacions de les botigues continuen en la 1.2.24 (build 29).',
      es: 'No publicada sola: integrada en la v1.2.26 (web 1.2.26; conector 1.1.33 en el repositorio y 1.1.32 en WordPress.org). Las aplicaciones de las tiendas siguen en la 1.2.24 (build 29).',
      en: 'Not released on its own: integrated into v1.2.26 (website 1.2.26; plugin 1.1.33 in the repository and 1.1.32 on WordPress.org). The store apps stay on 1.2.24 (build 29).',
      eu: 'Ez zen bakarrik argitaratu: v1.2.26an integratua (weba 1.2.26; konektorea 1.1.33 biltegian eta 1.1.32 WordPress.org-en). Denden aplikazioak 1.2.24an jarraitzen dute (29. builda).',
      gl: 'Non publicada soa: integrada na v1.2.26 (web 1.2.26; conector 1.1.33 no repositorio e 1.1.32 en WordPress.org). As aplicacións das tendas seguen na 1.2.24 (build 29).'
    }),
    millores: Object.freeze({
      ca: [
        'Disseny (IDEA-354): Registre de canvis atòmic en tres columnes amb blocs desplegables accessibles i versió clicable al peu del menú lateral.',
        'Teclat (IDEA-355): navegació fluida amb fletxes entre columnes i elements respectant els editors de text i els formularis.'
      ],
      es: [
        'Diseño (IDEA-354): Registro de cambios atómico en tres columnas con bloques desplegables accesibles y versión clicable al pie del menú lateral.',
        'Teclado (IDEA-355): navegación fluida con flechas entre columnas y elementos respetando los editores de texto y formularios.'
      ],
      en: [
        'Design (IDEA-354): atomic 3-column Changelog with accessible collapsible sections and clickable version footer in the sidebar.',
        'Keyboard (IDEA-355): smooth arrow-key navigation across columns and items while keeping text editors and forms intact.'
      ],
      eu: [
        'Diseinua (IDEA-354): 3 zutabeko aldaketen erregistro atomikoa bloke tolesgarri irisgarriekin eta alboko menuaren oinean klik egiteko bertsioarekin.',
        'Teklatua (IDEA-355): zutabeen eta elementuen arteko gezi-nabigazio arina testu-editoreak eta formularioak errespetatuz.'
      ],
      gl: [
        'Deseño (IDEA-354): Rexistro de cambios atómico en tres columnas con bloques despregables accesibles e versión clicable ao pé do menú lateral.',
        'Teclado (IDEA-355): navegación fluída con frechas entre columnas e elementos respectando os editores de texto e formularios.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Registre de canvis en tros diferit sense carregar l’arxiu històric a l’arrencada.',
        'Criteris d’accessibilitat i contrast AAA aplicats als blocs desplegables i a la navegació per teclat.'
      ],
      es: [
        'Registro de cambios en bloque diferido sin cargar el archivo histórico en el arranque.',
        'Criterios de accesibilidad y contraste AAA aplicados a los bloques desplegables y a la navegación por teclado.'
      ],
      en: [
        'Lazy-loaded changelog view without pulling the historical archive into initial startup.',
        'AAA accessibility and contrast applied to collapsible sections and keyboard navigation.'
      ],
      eu: [
        'Aldaketen erregistroa karga geroratuan, artxibo historikoa abiaraztean kargatu gabe.',
        'AAA irisgarritasun- eta kontraste-irizpideak bloke tolesgarrietan eta teklatu-nabigazioan aplikatuta.'
      ],
      gl: [
        'Rexistro de cambios en bloque diferido sen cargar o arquivo histórico no arranque.',
        'Criterios de accesibilidade e contraste AAA aplicados aos bloques despregables e á navegación por teclado.'
      ]
    })
  }),
  Object.freeze({
    id: 'v1-2-24',
    itemId: 'registre-de-canvis-v1-2-24',
    versio: 'v1.2.24',
    data: Object.freeze({
      ca: '24 de novembre de 2026',
      es: '24 de noviembre de 2026',
      en: '24 November 2026',
      eu: '2026ko azaroaren 24a',
      gl: '24 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Reconeixements en cinc llengües, «Elimina per a tothom» al Xat i compartir que sempre respon',
      es: 'Reconocimientos en cinco lenguas, «Eliminar para todos» en el Chat y compartir que siempre responde',
      en: 'Acknowledgements in five languages, «Delete for everyone» in Chat and reliable sharing',
      eu: 'Esker onak bost hizkuntzetan, «Ezabatu guztiontzat» Txatean eta beti erantzuten duen partekatzea',
      gl: 'Recoñecementos en cinco linguas, «Eliminar para todos» no Chat e compartir que sempre responde'
    }),
    resum: Object.freeze({
      ca: 'Obri la pàgina pública de reconeixements i fonts d’inspiració en les 5 llengües, incorpora «Elimina per a tothom» als missatges propis del Xat i garantix resposta del botó Compartir en qualsevol dispositiu.',
      es: 'Abre la página pública de reconocimientos y fuentes de inspiración en las 5 lenguas, incorpora «Eliminar para todos» en mensajes propios del Chat y garantiza respuesta del botón Compartir en cualquier dispositivo.',
      en: 'Opens the public acknowledgements page in all 5 languages, adds «Delete for everyone» on own Chat messages and guarantees a working fallback on the Share button.',
      eu: 'Esker onen orri publikoa 5 hizkuntzetan irekitzen du, Txateko zure mezuetan «Ezabatu guztiontzat» gehitzen du eta Partekatu botoiak edozein gailutan erantzutea bermatzen du.',
      gl: 'Abre a páxina pública de recoñecementos nas 5 linguas, engade «Eliminar para todos» nas mensaxes propias do Chat e garante resposta do botón Compartir en calquera dispositivo.'
    }),
    abast: Object.freeze({
      ca: 'Versió 1.2.24 (build 29) al repositori; connector WordPress 1.1.32 preparat sobre la 1.1.31 publicada.',
      es: 'Versión 1.2.24 (build 29) en el repositorio; conector WordPress 1.1.32 preparado sobre la 1.1.31 publicada.',
      en: 'Version 1.2.24 (build 29) in repository; WordPress plugin 1.1.32 prepared over published 1.1.31.',
      eu: '1.2.24 bertsioa (29. builda) biltegian; WordPress 1.1.32 konektorea prestatuta argitaratutako 1.1.31 gainean.',
      gl: 'Versión 1.2.24 (build 29) no repositorio; conector WordPress 1.1.32 preparado sobre a 1.1.31 publicada.'
    }),
    millores: Object.freeze({
      ca: [
        'Nova pàgina pública Reconeixements i fonts d’inspiració en 5 llengües.',
        '«Elimina per a tothom» sense límit temporal als missatges propis i d’entitats autoritzades al Xat.',
        'El botó «Compartir» copia l’enllaç o mostra l’adreça 15 s si el menú del dispositiu no s’obri.',
        'Al·lèrgens clars i prudents al Bar i al Rebost, i preus sense equívocs en factures de la Gestoria.'
      ],
      es: [
        'Nueva página pública Reconocimientos y fuentes de inspiración en 5 lenguas.',
        '«Eliminar para todos» sin límite de tiempo en mensajes propios y de entidades autorizadas en el Chat.',
        'El botón «Compartir» copia el enlace o muestra la dirección 15 s si el menú del dispositivo no se abre.',
        'Alérgenos claros y prudentes en el Bar y la Despensa, y precios sin equívocos en facturas de Gestoría.'
      ],
      en: [
        'New public Acknowledgements & sources of inspiration page in all 5 languages.',
        '«Delete for everyone» without time limits on your own and authorised organisation Chat messages.',
        'The «Share» button copies the link or displays the URL for 15 s when native sharing is unavailable.',
        'Cautious allergen labels in Bar and Pantry, plus unambiguous pricing in Management invoices.'
      ],
      eu: [
        'Esker onak eta inspirazio-iturriak orri publiko berria 5 hizkuntzetan.',
        '«Ezabatu guztiontzat» denbora-mugarik gabe zure eta baimendutako erakundeen Txat mezuetan.',
        '«Partekatu» botoiak esteka kopiatzen du edo helbidea 15 s erakusten du jatorrizko menua ireki ezin bada.',
        'Alergeno argiak Tabernan eta Jakitegian, eta zalantzarik gabeko prezioak Gestoriako fakturetan.'
      ],
      gl: [
        'Nova páxina pública Recoñecementos e fontes de inspiración nas 5 linguas.',
        '«Eliminar para todos» sen límite de tempo nas mensaxes propias e de entidades autorizadas no Chat.',
        'O botón «Compartir» copia a ligazón ou amosa o enderezo 15 s se o menú nativo non abre.',
        'Alérxenos claros e prudentes no Bar e na Despensa, e prezos sen equívocos nas facturas da Xestoría.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Els enllaços externs s’obrin sempre en pestanya nova i les portades compartides viatgen lleugeres.',
        'Pujada resistent de fotografies grans en dispositius modestos sense congelar la pantalla ni perdre esborranys.'
      ],
      es: [
        'Los enlaces externos se abren siempre en pestaña nueva y las portadas compartidas viajan ligeras.',
        'Subida resistente de fotografías grandes en dispositivos modestos sin congelar la pantalla ni perder borradores.'
      ],
      en: [
        'External links always open in a new tab and shared cover images stay lightweight.',
        'Resilient large photo uploads on modest devices without freezing the screen or losing drafts.'
      ],
      eu: [
        'Kanpoko estekak beti fitxa berrian irekitzen dira eta partekatutako azalak arinak dira.',
        'Argazki handien igoera sendoa gailu xumeetan pantaila izoztu eta zirriborroa galdu gabe.'
      ],
      gl: [
        'As ligazóns externas ábrense sempre en lapela nova e as portadas compartidas son lixeiras.',
        'Subida resistente de fotografías grandes en aparellos modestos sen conxelar a pantalla nin perder borradores.'
      ]
    })
  }),
  Object.freeze({
    id: 'v1-2-23',
    itemId: 'registre-de-canvis-v1-2-23',
    versio: 'v1.2.23',
    data: Object.freeze({
      ca: '23 de novembre de 2026',
      es: '23 de noviembre de 2026',
      en: '23 November 2026',
      eu: '2026ko azaroaren 23a',
      gl: '23 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'El lloc de les fotos a la vista, «Editar» des de la pàgina i menú del Xat simplificat',
      es: 'El lugar de las fotos a la vista, «Editar» desde la página y menú del Chat simplificado',
      en: 'Photo location control, «Edit» from the page and streamlined Chat menu',
      eu: 'Argazkien lekua agerian, «Editatu» orritik bertatik eta Txataren menu sinplifikatua',
      gl: 'O lugar das fotos á vista, «Editar» desde a páxina e menú do Chat simplificado'
    }),
    resum: Object.freeze({
      ca: 'Introdueix l’interruptor «Amaga el lloc» en 1 toc al Xat, al Bloc de notes i al Perfil, afig el botó «Editar» a les teues publicacions i unifica el menú esquerre del Xat.',
      es: 'Introduce el interruptor «Ocultar el lugar» en 1 toque en Chat, Bloc de notas y Perfil, añade el botón «Editar» en tus publicaciones y unifica el menú izquierdo del Chat.',
      en: 'Introduces the one-tap «Hide the location» switch in Chat, Notebook and Profile, adds «Edit» to your own posts, and simplifies the Chat left menu.',
      eu: '«Ezkutatu kokapena» etengailua ekartzen du ukitu batean Txatera, Koadernora eta Profilera, «Editatu» gehitzen du zure argitalpenetan eta Txataren ezkerreko menua sinplifikatzen du.',
      gl: 'Introduce o interruptor «Agochar o lugar» nun toque no Chat, Caderno e Perfil, engade «Editar» nas túas publicacións e simplifica o menú esquerdo do Chat.'
    }),
    abast: Object.freeze({
      ca: 'Versió 1.2.23 (build 28); les cinc migracions de servidor associades es van aplicar i verificar la nit del 23 al 24 de novembre de 2026.',
      es: 'Versión 1.2.23 (build 28); las cinco migraciones de servidor asociadas se aplicaron y verificaron la noche del 23 al 24 de noviembre de 2026.',
      en: 'Version 1.2.23 (build 28); its five server migrations were applied and verified overnight on 23–24 November 2026.',
      eu: '1.2.23 bertsioa (28. builda); lotutako zerbitzariko bost migrazioak 2026ko azaroaren 23-24ko gauean aplikatu eta egiaztatu ziren.',
      gl: 'Versión 1.2.23 (build 28); as cinco migracións de servidor asociadas aplicáronse e verificáronse na noite do 23 ao 24 de novembro de 2026.'
    }),
    millores: Object.freeze({
      ca: [
        'Interruptor «Amaga el lloc» en un sol toc al Xat, Bloc de notes i Perfil.',
        'Botó «Editar» a la barra blava per a publicacions pròpies i d’entitats autoritzades.',
        'Menú del Xat simplificat, fitxes de notes sense línies tallades i Mode Bancal amb contrast AAA documentat.'
      ],
      es: [
        'Interruptor «Ocultar el lugar» en un toque en Chat, Bloc de notas y Perfil.',
        'Botón «Editar» en la barra azul para publicaciones propias y de entidades autorizadas.',
        'Menú del Chat simplificado, fichas de notas sin líneas cortadas y Modo Bancal con contraste AAA documentado.'
      ],
      en: [
        'One-tap «Hide the location» switch in Chat, Notebook and Profile.',
        '«Edit» button on the blue bar for your own and authorised organisation posts.',
        'Simpler Chat menu, uncut note cards and verified AAA contrast description in Bancal Mode.'
      ],
      eu: [
        '«Ezkutatu kokapena» etengailua ukitu bakarrean Txatean, Koadernoan eta Profilean.',
        '«Editatu» botoia barra urdinean zure eta baimendutako erakundeen argitalpenetan.',
        'Txataren menu sinpleagoa, lerro moztu gabeko ohar-fitxak eta Bankal Moduko AAA kontraste egiaztatua.'
      ],
      gl: [
        'Interruptor «Agochar o lugar» nun toque no Chat, Caderno de notas e Perfil.',
        'Botón «Editar» na barra azul para publicacións propias e de entidades autorizadas.',
        'Menú do Chat simplificado, fichas de notas sen liñas cortadas e Modo Bancal con contraste AAA documentado.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Si una gravació de veu falla o es talla, l’àudio recollit es conserva al Xat per a escoltar-lo.',
        'Els preus amb coma decimal i variants coincidixen al Mercat, a la cerca i a la lectura sense cobertura.'
      ],
      es: [
        'Si una grabación de voz falla o se corta, el audio capturado se conserva en el Chat para escucharlo.',
        'Los precios con coma decimal y variantes coinciden en el Mercado, en la búsqueda y en lectura sin cobertura.'
      ],
      en: [
        'If a voice recording fails or is interrupted, captured audio remains in Chat ready to review.',
        'Decimal-comma prices and variant pricing match across Market, Search and offline reading copies.'
      ],
      eu: [
        'Ahots-grabazioak huts egiten badu edo mozten bada, jasotako audioa Txatean gordetzen da entzuteko.',
        'Koma hamartardun prezioak eta aldaerak bat datoz Merkatuan, bilaketan eta estaldurarik gabeko irakurketan.'
      ],
      gl: [
        'Se unha gravación de voz falla ou se corta, o audio recollido consérvase no Chat para escoitalo.',
        'Os prezos con coma decimal e variantes coinciden no Mercado, na busca e na lectura sen cobertura.'
      ]
    })
  }),
  Object.freeze({
    id: 'v1-2-22',
    itemId: 'registre-de-canvis-v1-2-22',
    versio: 'v1.2.22',
    data: Object.freeze({
      ca: '22 de novembre de 2026',
      es: '22 de noviembre de 2026',
      en: '22 November 2026',
      eu: '2026ko azaroaren 22a',
      gl: '22 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Un Xat obert a tots els pobles, un sol Mode Bancal i tres oliveres al Banc de Llavors',
      es: 'Un Chat abierto a todos los pueblos, un solo Modo Bancal y tres olivos en el Banco de Semillas',
      en: 'An open Chat for every village, a single Bancal Mode and three olive varieties in the Seed Bank',
      eu: 'Herri guztietara irekitako Txata, Bankal Modu bakarra eta hiru olibondo Hazi Bankuan',
      gl: 'Un Chat aberto a todas as vilas, un só Modo Bancal e tres oliveiras no Banco de Sementes'
    }),
    resum: Object.freeze({
      ca: 'Unifica Lletra Gran i Contrast Alt en un sol «Mode Bancal · Sol i Lletra Gran», suma tres varietats d’olivera al Banc de Llavors i millora la barra negra i el calaix mòbil.',
      es: 'Unifica Letra Grande y Contraste Alto en un solo «Modo Bancal · Sol y Letra Grande», suma tres variedades de olivo al Banco de Semillas y mejora la barra negra y el cajón móvil.',
      en: 'Unifies Large Text and High Contrast into one «Bancal Mode · Sun & Large Text», adds three olive varieties to the Seed Bank, and refines the top bar and mobile drawer.',
      eu: 'Letra Handia eta Kontraste Altua «Bankal Modua» bakarrean bateratzen ditu, hiru olibondo-barietate gehitzen ditu Hazi Bankura eta goiko barra zein mugikorreko tiradera hobetzen ditu.',
      gl: 'Unifica Letra Grande e Contraste Alto nun só «Modo Bancal · Sol e Letra Grande», suma tres variedades de oliveira ao Banco de Sementes e mellora a barra negra e o caixón móbil.'
    }),
    abast: Object.freeze({
      ca: 'Onades R32.42 i R32.43 (versió 1.2.22, build 27).',
      es: 'Oleadas R32.42 y R32.43 (versión 1.2.22, build 27).',
      en: 'Waves R32.42 and R32.43 (version 1.2.22, build 27).',
      eu: 'R32.42 eta R32.43 olatuak (1.2.22 bertsioa, 27. builda).',
      gl: 'Ondas R32.42 e R32.43 (versión 1.2.22, build 27).'
    }),
    millores: Object.freeze({
      ca: [
        'Quarta font al Banc de Llavors: Alfafara (Alfafarenca), Blanqueta i Villalonga (estudi GVA/IVIA).',
        'Un sol interruptor «Mode Bancal · Sol i Lletra Gran» al Xat, Perfil i Ajustos.',
        'Logotip més gran al mòbil, barra negra més clara i un sol logotip visible dins el calaix lateral.'
      ],
      es: [
        'Cuarta fuente en el Banco de Semillas: Alfafara (Alfafarenca), Blanqueta y Villalonga (estudio GVA/IVIA).',
        'Un solo interruptor «Modo Bancal · Sol y Letra Grande» en Chat, Perfil y Ajustes.',
        'Logotipo más grande en móvil, barra negra más clara y un solo logotipo visible en el cajón lateral.'
      ],
      en: [
        'Fourth Seed Bank source: Alfafara (Alfafarenca), Blanqueta and Villalonga olive varieties (GVA/IVIA).',
        'Single «Bancal Mode · Sun & Large Text» toggle in Chat, Profile and Settings.',
        'Larger mobile logo, cleaner top bar and a single visible logo inside the side drawer.'
      ],
      eu: [
        'Laugarren iturria Hazi Bankuan: Alfafara, Blanqueta eta Villalonga olibondo-barietateak (GVA/IVIA).',
        '«Bankal Modua» etengailu bakarra Txatean, Profilean eta Ezarpenetan.',
        'Mugikorreko logotipo handiagoa, barra beltz garbiagoa eta logotipo bakar bat alboko tiraderan.'
      ],
      gl: [
        'Cuarta fonte no Banco de Sementes: Alfafara, Blanqueta e Villalonga (estudo GVA/IVIA).',
        'Un só interruptor «Modo Bancal · Sol e Letra Grande» no Chat, Perfil e Axustes.',
        'Logotipo máis grande no móbil, barra negra máis limpa e un só logotipo visible no caixón lateral.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Una sola benvinguda a l’accés del Xat sense repetir textos.',
        'Sanejament d’ubicació en vídeos del telèfon i filtre coherent de visibilitat al Mur per a membres.'
      ],
      es: [
        'Una sola bienvenida en el acceso del Chat sin repetir textos.',
        'Saneamiento de ubicación en vídeos del teléfono y filtro coherente de visibilidad en el Muro para miembros.'
      ],
      en: [
        'Single welcome message at the Chat entrance with no duplicate heading.',
        'Location sanitisation on phone videos and consistent Wall visibility filtering for members.'
      ],
      eu: [
        'Ongietorri bakarra Txateko sarbidean testuak errepikatu gabe.',
        'Mugikorreko bideoetan kokapen-garbiketa eta Hormako ikusgarritasun-iragazki koherentea kideentzat.'
      ],
      gl: [
        'Unha soa benvida no acceso do Chat sen repetir textos.',
        'Saneamento de localización en vídeos do teléfono e filtro coherente de visibilidade no Muro para membros.'
      ]
    })
  }),
  Object.freeze({
    id: 'v1-2-21',
    itemId: 'registre-de-canvis-v1-2-21',
    versio: 'v1.2.21',
    data: Object.freeze({
      ca: '22 de novembre de 2026',
      es: '22 de noviembre de 2026',
      en: '22 November 2026',
      eu: '2026ko azaroaren 22a',
      gl: '22 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Les pàgines de l’Atles a tota l’amplada, un accés al Xat que cap en pantalles estretes i el mateix preu al Mur i al Mercat',
      es: 'Las páginas del Atles a todo lo ancho, un acceso al Chat que cabe en pantallas estrechas y el mismo precio en el Muro y en el Mercado',
      en: 'Atles pages at full width, a Chat entrance that fits narrow screens and the same price on the Wall and in the Market',
      eu: 'Atleseko orriak zabalera osoan, pantaila estuetan kabitzen den Txaterako sarbidea eta prezio bera Horman eta Merkatuan',
      gl: 'As páxinas do Atles a todo o ancho, un acceso ao Chat que cabe en pantallas estreitas e o mesmo prezo no Muro e no Mercado'
    }),
    resum: Object.freeze({
      ca: 'Les cinc pàgines de l’Atles 2D es lligen de punta a punta, el Mode Bancal guanya contrast al sol, l’accés al Xat i el Bar caben en mòbils estrets i un producte mostra el mateix preu al Mur i al Mercat.',
      es: 'Las cinco páginas del Atles 2D se leen de punta a punta, el modo Bancal gana contraste al sol, el acceso al Chat y el Bar caben en móviles estrechos y un producto muestra el mismo precio en el Muro y en el Mercado.',
      en: 'All five Atles 2D pages read edge-to-edge, Bancal mode increases sun contrast, Chat entrance and Bar fit narrow phones, and Market products display the same price on the Wall and in the list.',
      eu: 'Atles 2Dren bost orriak ertz batetik bestera irakurtzen dira, Bancal moduak kontrastea irabazten du eguzkitan, Txata eta Taberna mugikor estuetan kabitzen dira eta produktuak prezio bera du Horman eta Merkatuan.',
      gl: 'As cinco páxinas do Atles 2D lense de punta a punta, o modo Bancal gaña contraste ao sol, o acceso ao Chat e o Bar caben en móbiles estreitos e un produto mostra o mesmo prezo no Muro e no Mercado.'
    }),
    abast: Object.freeze({
      ca: 'Onada R32.41 (versió 1.2.21, build 26) al repositori; connector WordPress 1.1.28 publicat i 1.1.29 preparat.',
      es: 'Oleada R32.41 (versión 1.2.21, build 26) en el repositorio; conector WordPress 1.1.28 publicado y 1.1.29 preparado.',
      en: 'Wave R32.41 (version 1.2.21, build 26) in repository; WordPress plugin 1.1.28 published and 1.1.29 prepared.',
      eu: 'R32.41 olatua (1.2.21 bertsioa, 26. builda) biltegian; WordPress 1.1.28 konektorea argitaratuta eta 1.1.29 prestatuta.',
      gl: 'Onda R32.41 (versión 1.2.21, build 26) no repositorio; conector WordPress 1.1.28 publicado e 1.1.29 preparado.'
    }),
    millores: Object.freeze({
      ca: [
        'Atles 2D: les cinc pàgines es lligen a tota l’amplada sense deixar mitja pàgina buida.',
        'Mode Bancal amb contrast reforçat en tema clar i fosc per a llegir a ple sol.',
        'Benvinguda més clara a Connectar i en comunitats del Xat per a qui encara no té compte.'
      ],
      es: [
        'Atles 2D: las cinco páginas se leen a todo lo ancho sin dejar media página vacía.',
        'Modo Bancal con contraste reforzado en tema claro y oscuro para leer a pleno sol.',
        'Bienvenida más clara en Conectar y en comunidades del Chat para quien todavía no tiene cuenta.'
      ],
      en: [
        'Atles 2D: all five pages read full-width without leaving half the page empty.',
        'Bancal mode with stronger contrast in light and dark themes for outdoor sunlight.',
        'Clearer welcome in Connect and Chat communities for visitors without an account.'
      ],
      eu: [
        'Atles 2D: bost orriak zabalera osoan irakurtzen dira orri erdi hutsik utzi gabe.',
        'Bancal modua kontraste indartuarekin gai argi eta ilunean eguzkitan irakurtzeko.',
        'Harrera argiagoa Konektatu atalean eta Txateko komunitateetan konturik ez dutenentzat.'
      ],
      gl: [
        'Atles 2D: as cinco páxinas lense a todo o ancho sen deixar media páxina baleira.',
        'Modo Bancal con contraste reforzado en tema claro e escuro para ler ao sol.',
        'Benvida máis clara en Conectar e en comunidades do Chat para quen aínda non ten conta.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Entrar i Registrar-se al Xat i els botons principals del Bar ja no queden tapats en pantalles estretes.',
        'L’adreça del Calendari Agrícola porta al Banc de Llavors amb rètols en cinc llengües.',
        'El mateix preu del Mercat al Mur, la llista i la fitxa, i tancament segur del micròfon en gravacions de veu tallades.'
      ],
      es: [
        'Entrar y Registrarse en el Chat y los botones principales del Bar ya no quedan tapados en pantallas estrechas.',
        'La dirección del Calendario Agrícola lleva al Banco de Semillas con rótulos en cinco lenguas.',
        'El mismo precio del Mercado en el Muro, la lista y la ficha, y cierre seguro del micrófono en grabaciones de voz cortadas.'
      ],
      en: [
        'Chat sign-in/sign-up and main Bar buttons are no longer covered on narrow screens.',
        'Agricultural Calendar route leads to Seed Bank with five-language labels.',
        'Consistent Market pricing across Wall, list and detail, plus clean microphone release on interrupted voice recordings.'
      ],
      eu: [
        'Txateko Sartu/Erregistratu eta Tabernako botoi nagusiak ez dira gehiago estaltzen pantaila estuetan.',
        'Nekazaritza Egutegiaren helbideak Hazi Bankura darama bost hizkuntzatako errotuluekin.',
        'Merkatuko prezio bera Horman, zerrendan eta fitxan, eta mikrofonoa seguru ixtea etendako ahots-grabazioetan.'
      ],
      gl: [
        'Entrar e Rexistrarse no Chat e os botóns principais do Bar xa non quedan tapados en pantallas estreitas.',
        'O enderezo do Calendario Agrícola leva ao Banco de Sementes con rótulos en cinco linguas.',
        'O mesmo prezo do Mercado no Muro, na lista e na ficha, e peche seguro do micrófono en gravacións de voz cortadas.'
      ]
    })
  }),
  Object.freeze({
    id: 'v1-2-20',
    itemId: 'registre-de-canvis-v1-2-20',
    versio: 'v1.2.20',
    data: Object.freeze({
      ca: '22 de novembre de 2026',
      es: '22 de noviembre de 2026',
      en: '22 November 2026',
      eu: '2026ko azaroaren 22a',
      gl: '22 de novembro de 2026'
    }),
    titol: Object.freeze({
      ca: 'Lectura sense cobertura, fotos netes i Bloc de notes transparent',
      es: 'Lectura sin cobertura, fotos limpias y Bloc de notas transparente',
      en: 'Offline public reading, cleaner photos and transparent Notebook status',
      eu: 'Estaldurarik gabeko irakurketa, argazki garbiak eta Koaderno gardena',
      gl: 'Lectura sen cobertura, fotos limpas e Caderno de notas transparente'
    }),
    resum: Object.freeze({
      ca: 'Conserva durant 7 dies còpies de lectura de pàgines públiques obertes sense sessió i mostra clarament si cada nota és còpia local, esborrany privat o peça publicada.',
      es: 'Conserva durante 7 días copias de lectura de páginas públicas abiertas sin sesión y muestra claramente si cada nota es copia local, borrador privado o pieza publicada.',
      en: 'Keeps 7-day reading copies of public pages opened without signing in and clearly labels local copies, private drafts and published posts.',
      eu: 'Saioa hasi gabe irekitako orri publikoen irakurketa-kopiak 7 egunez gordetzen ditu eta ohar bakoitza tokikoa, zirriborro pribatua edo argitaratua den argi erakusten du.',
      gl: 'Conserva durante 7 días copias de lectura de páxinas públicas abertas sen sesión e mostra claramente se cada nota é copia local, borrador privado ou peza publicada.'
    }),
    abast: Object.freeze({
      ca: 'Onada R32.34 (versió 1.2.20, build 25).',
      es: 'Oleada R32.34 (versión 1.2.20, build 25).',
      en: 'Wave R32.34 (version 1.2.20, build 25).',
      eu: 'R32.34 olatua (1.2.20 bertsioa, 25. builda).',
      gl: 'Onda R32.34 (versión 1.2.20, build 25).'
    }),
    millores: Object.freeze({
      ca: [
        'Còpia de lectura pública sense cobertura durant 7 dies (mai guarda contingut privat).',
        'El Bloc de notes indica l’estat real de cada text i no publica res sense confirmació explícita.'
      ],
      es: [
        'Copia de lectura pública sin cobertura durante 7 días (nunca guarda contenido privado).',
        'El Bloc de notas indica el estado real de cada texto y no publica nada sin confirmación explícita.'
      ],
      en: [
        '7-day offline reading cache for public pages (never stores private content).',
        'Notebook shows the real status of every note and never publishes without confirmation.'
      ],
      eu: [
        'Orri publikoen 7 eguneko estaldurarik gabeko irakurketa-kopia (inoiz ez du eduki pribaturik gordetzen).',
        'Koadernoak testu bakoitzaren benetako egoera erakusten du eta ez du ezer argitaratzen berrespenik gabe.'
      ],
      gl: [
        'Copia de lectura pública sen cobertura durante 7 días (nunca garda contido privado).',
        'O Caderno de notas indica o estado real de cada texto e non publica nada sen confirmación explícita.'
      ]
    }),
    correccions: Object.freeze({
      ca: [
        'Repeticions del Calendari precises fins i tot de matinada o en canvis d’hora.',
        'Preus del Mercat formatats amb coma decimal en les cinc llengües.'
      ],
      es: [
        'Repeticiones del Calendario precisas incluso de madrugada o en cambios de hora.',
        'Precios del Mercado formateados con coma decimal en las cinco lenguas.'
      ],
      en: [
        'Repeating Calendar events end on the exact day even across midnight or DST changes.',
        'Market prices formatted with decimal commas across all five languages.'
      ],
      eu: [
        'Egutegiko errepikapen zehatzak baita goizaldean edo ordu-aldaketetan ere.',
        'Merkatuko prezioak koma hamartarrarekin bost hizkuntzetan.'
      ],
      gl: [
        'Repeticións do Calendario precisas incluso de madrugada ou en cambios de hora.',
        'Prezos do Mercado formatados con coma decimal nas cinco linguas.'
      ]
    })
  })
]);

export const METADADES_REGISTRE_ITEMS = Object.freeze({
  'registre-de-canvis-conjunt': Object.freeze({
    ca: { title: 'Vista de conjunt', subtitle: 'Estat dels canals i últimes versions', lead: 'Consulta en una sola pantalla l’estat en viu dels quatre canals oficials i les últimes entregues atòmiques amb blocs desplegables de millores i correccions.' },
    es: { title: 'Vista general', subtitle: 'Estado de canales y últimas versiones', lead: 'Consulta en una sola pantalla el estado en vivo de los cuatro canales oficiales y las últimas entregas atómicas con bloques desplegables de mejoras y correcciones.' },
    en: { title: 'Overview', subtitle: 'Official channels and recent releases', lead: 'Check live status across the four official channels and browse recent atomic releases with collapsible Improvements and Fixes sections.' },
    eu: { title: 'Ikuspegi orokorra', subtitle: 'Kanal ofizialak eta azken bertsioak', lead: 'Ikusi pantaila bakarrean lau kanal ofizialen egoera eta azken entrega atomikoak hobekuntza eta zuzenketa tolesgarriekin.' },
    gl: { title: 'Vista de conxunto', subtitle: 'Estado das canles e últimas versións', lead: 'Consulta nunha soa pantalla o estado en vivo das catro canles oficiais e as últimas entregas atómicas con bloques despregables de melloras e correccións.' }
  }),
  'registre-de-canvis-historic': Object.freeze({
    ca: { title: 'Arxiu històric (2013 – anteriors)', subtitle: 'Càrrega diferida sota demanda', lead: 'Accedix a la memòria completa d’entregues anteriors a la v1.2.20 sense carregar-la a l’arrencada.' },
    es: { title: 'Archivo histórico (2013 – anteriores)', subtitle: 'Carga diferida bajo demanda', lead: 'Accede a la memoria completa de entregas anteriores a la v1.2.20 sin cargarla en el arranque.' },
    en: { title: 'Historical archive (2013 – earlier)', subtitle: 'On-demand lazy archive', lead: 'Read the full chronicle of releases prior to v1.2.20 without loading it at startup.' },
    eu: { title: 'Artxibo historikoa (2013 – aurrekoak)', subtitle: 'Eskariaren araberako karga', lead: 'Sartu v1.2.20 aurreko bertsioen memoria osoan abiaraztean kargatu gabe.' },
    gl: { title: 'Arquivo histórico (2013 – anteriores)', subtitle: 'Carga diferida baixo demanda', lead: 'Accede á memoria completa das entregas anteriores á v1.2.20 sen cargala no arranque.' }
  })
});

export function localitzaItemRegistreCanvis(item, llengua = 'ca') {
  if (!item || item.categoryIds?.[0] !== 'registre-de-canvis') return null;
  const codi = normalitzaLlenguaRc(llengua);
  const tx = TEXTOS_REGISTRE_CANVIS[codi];
  const directe = METADADES_REGISTRE_ITEMS[item.id]?.[codi];
  if (directe) {
    return {
      ...item,
      title: directe.title,
      subtitle: directe.subtitle,
      lead: directe.lead,
      categoriaLabel: tx.categoriaNom,
      contentLanguage: codi
    };
  }
  const v = VERSIONS_REGISTRE.find((entrada) => entrada.itemId === item.id);
  if (!v) return null;
  return {
    ...item,
    title: v.versio,
    subtitle: `${v.data[codi]} · ${v.titol[codi]}`,
    lead: v.resum[codi],
    categoriaLabel: tx.categoriaNom,
    contentLanguage: codi
  };
}
