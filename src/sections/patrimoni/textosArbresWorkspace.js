const TEXTOS = {
  ca: ['Catàlegs', 'Arbres', 'Presentació general', 'Portada del llibre',
    'Cerca per nom, espècie o paratge', 'Tria un llibre de la llibreria.', 'Cap exemplar coincidix amb la cerca.',
    'Carregant la portada del llibre…', 'La portada no s’ha pogut carregar.', 'Reintentar', 'Torna a la portada del llibre',
    'Herbari', 'Rutes i camins'],
  es: ['Catálogos', 'Árboles', 'Presentación general', 'Portada del libro',
    'Busca por nombre, especie o paraje', 'Elige un libro de la biblioteca.', 'Ningún ejemplar coincide con la búsqueda.',
    'Cargando la portada del libro…', 'No se ha podido cargar la portada.', 'Reintentar', 'Vuelve a la portada del libro',
    'Herbario', 'Rutas y caminos'],
  en: ['Catalogues', 'Trees', 'General introduction', 'Book cover',
    'Search by name, species or location', 'Choose a book from the library.', 'No specimen matches the search.',
    'Loading the book cover…', 'The book cover could not be loaded.', 'Retry', 'Back to the book cover',
    'Herbarium', 'Routes and paths'],
  gl: ['Catálogos', 'Árbores', 'Presentación xeral', 'Portada do libro',
    'Busca por nome, especie ou paraxe', 'Escolle un libro da biblioteca.', 'Ningún exemplar coincide coa busca.',
    'Cargando a portada do libro…', 'Non se puido cargar a portada.', 'Reintentar', 'Volve á portada do libro',
    'Herbario', 'Rutas e camiños'],
  eu: ['Katalogoak', 'Zuhaitzak', 'Aurkezpen orokorra', 'Liburuaren azala',
    'Bilatu izenez, espeziez edo lekuz', 'Hautatu liburu bat liburutegian.', 'Ez dago bilaketarekin bat datorren alerik.',
    'Liburuaren azala kargatzen…', 'Ezin izan da liburuaren azala kargatu.', 'Saiatu berriro', 'Itzuli liburuaren azalera',
    'Herbarioa', 'Ibilbideak eta bideak']
};

const MULTIPOBLE = {
  ca: ['Catàlegs municipals disponibles', 'Cada poble conserva la seua font documental, autoria i drets propis dins de la mateixa llibreria compartida.', 'Obri el catàleg', '{n} arbres inventariats'],
  es: ['Catálogos municipales disponibles', 'Cada pueblo conserva su fuente documental, autoría y derechos propios dentro de la misma biblioteca compartida.', 'Abrir el catálogo', '{n} árboles inventariados'],
  en: ['Available municipal catalogues', 'Each town preserves its own documentary source, authorship and rights within the shared library.', 'Open catalogue', '{n} inventoried trees'],
  gl: ['Catálogos municipais dispoñibles', 'Cada vila conserva a súa fonte documental, autoría e dereitos propios dentro da mesma biblioteca compartida.', 'Abrir o catálogo', '{n} árbores inventariadas'],
  eu: ['Udal katalogo erabilgarriak', 'Herri bakoitzak bere iturri dokumentala, egiletza eta eskubide propioak gordetzen ditu liburutegi partekatuan.', 'Ireki katalogoa', '{n} zuhaitz inbentariatuta']
};

/* v1.2.28 · C5 · La portada unificada: l'enllaç creuat a l'Herbari i l'opció «compartible» del ⚙️. El perquè de
   «Compartible» desactivat és el text de la IDEA-406 aprovat pel Mestre (Gauntlet v1.2.28), i l'estat de l'interruptor
   es diu en cada llengua (els mateixos mots que section.comu.si/no). */
const V1228 = {
  ca: ['Esta espècie a l’Herbari de La Torre', 'Compartir el catàleg', 'Compartible',
    'Desactivat: cada arbre monumental o emblemàtic és un exemplar físic únic vinculat al seu terme municipal i no es pot compartir entre dos pobles.',
    'Sí', 'No'],
  es: ['Esta especie en el Herbario de La Torre', 'Compartir el catálogo', 'Compartible',
    'Desactivado: cada árbol monumental o emblemático es un ejemplar físico único vinculado a su término municipal y no se puede compartir entre dos pueblos.',
    'Sí', 'No'],
  en: ['This species in the La Torre Herbarium', 'Share the catalogue', 'Shareable',
    'Off: each monumental or emblematic tree is a unique physical specimen tied to its municipality and cannot be shared between two towns.',
    'Yes', 'No'],
  gl: ['Esta especie no Herbario de La Torre', 'Compartir o catálogo', 'Compartible',
    'Desactivado: cada árbore monumental ou emblemática é un exemplar físico único vinculado ao seu termo municipal e non se pode compartir entre dúas vilas.',
    'Si', 'Non'],
  eu: ['Espezie hau La Torreko Herbarioan', 'Katalogoa partekatu', 'Partekagarria',
    'Desaktibatuta: zuhaitz monumental edo enblematiko bakoitza bere udal-mugarteari lotutako ale fisiko bakarra da, eta ezin da bi herriren artean partekatu.',
    'Bai', 'Ez']
};

export function textosArbresWorkspace(language = 'ca') {
  const [llibreria, exemplars, general, portada, cerca, buit, senseResultats, carregant, errorPortada, reintenta,
    tornaLlibre, herbari, rutes] = TEXTOS[language] || TEXTOS.ca;
  const [tots, monumentals, emblematics, acces, seguiment] = ({
    ca: ['Tots els arbres', 'Monumentals (Llei 4/2006)', 'Emblemàtics d’Interés Local', 'Accés lliure públic', 'Seguiment fotogràfic 2020'],
    es: ['Todos los árboles', 'Monumentales (Ley 4/2006)', 'Emblemáticos de Interés Local', 'Acceso libre público', 'Seguimiento fotográfico 2020'],
    en: ['All trees', 'Monumental (Law 4/2006)', 'Emblematic of Local Interest', 'Free public access', 'Photographic monitoring 2020'],
    gl: ['Todas as árbores', 'Monumentais (Lei 4/2006)', 'Emblemáticas de Interese Local', 'Acceso libre público', 'Seguimento fotográfico 2020'],
    eu: ['Zuhaitz guztiak', 'Monumentalak (4/2006 Legea)', 'Tokiko intereseko enblematikoak', 'Sarbide publiko librea', 'Argazki-jarraipena 2020']
  })[language] || ['Tots els arbres', 'Monumentals (Llei 4/2006)', 'Emblemàtics d’Interés Local', 'Accés lliure públic', 'Seguiment fotogràfic 2020'];
  const [catalegsMunicipals, introMultipoble, obriCataleg, recompteArbres] = MULTIPOBLE[language] || MULTIPOBLE.ca;
  const [especieALHerbari, compartirCataleg, compartible, compartibleNo, estatSi, estatNo] = V1228[language] || V1228.ca;
  return { especieALHerbari, compartirCataleg, compartible, compartibleNo, estatInterruptor: { si: estatSi, no: estatNo }, tots, monumentals, emblematics, acces, seguiment, language: Object.hasOwn(TEXTOS, language) ? language : 'ca',
    llibreria, exemplars, general, portada, cerca, buit, senseResultats, carregant, errorPortada, reintenta,
    tornaLlibre, herbari, rutes, catalegsMunicipals, introMultipoble, obriCataleg, recompteArbres };
}
