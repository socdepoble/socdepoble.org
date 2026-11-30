/**
 * acollidaForasterXatModel.js · v1.2.17 (IDEA-313, literal del Mestre 261121 16:03)
 *
 * La benvinguda del Foraster a /xat: un títol, dues línies i un sol «Entrar», amb una ✕ que la
 * tanca i ho recorda en aquest dispositiu. Substituïx les dues propostes de R32.26 (la cinta i la
 * targeta d'hostaleria amb tres passos plegables): zero insígnia, zero frase defensiva, zero
 * desplegable i cap pastilla després de tancar.
 *
 * Textos en les 5 llengües (ca, es, en, eu, gl), literals d'IDEA-313. `emfasi` és la paraula que la
 * segona línia destaca (CONNECTAR i les seues traduccions); `entrar` és el mateix verb de B9
 * (`section.login.loginButton` de config/idiomes), i una prova en vigila la coincidència.
 * v1.2.17 · Gauntlet R1 (L1-09) · `tanca`, el nom de la ✕, pren la forma de `section.xat.tancaCerca`
 * de cada diccionari («Tanca la cerca», «Cerrar la búsqueda», «Close search», «Itxi bilaketa»,
 * «Pechar a busca»); una prova en vigila el verb.
 * Llei de Poble: cap poble cablejat.
 * v1.2.28 · C8-b (IDEA-420, ordre del Mestre 261128_0238) · `idioma`, el rètol del botó «🌐 Idioma» de
 * la targeta (just damunt d'«Entrar»): el mateix de `nav.idioma`, el rètol de la porta /traduccions (Xat,
 * accés, icona d'usuari i peu editorial), en cada diccionari; una prova en vigila la coincidència.
 * v1.2.29 · Marca i lema (ordre del Mestre 261130_1257, Guió e_33f9d7b8) · El `titol` és la marca i el lema,
 * «Sóc de Poble. Portal de Pobles Connectats», en lloc de «Benvinguda al Projecte Sóc de Poble»: els literals de
 * les cinc llengües són els del Mestre (bloc SDP:MARIA_FORASTER_SIMPLIFICACIO_2LINIES_IDEA313_261121 del Llibre
 * Mestre). Les dues línies, l'èmfasi i els botons no canvien.
 */
import { delVal, getVal, setVal } from '../../../config/storage.js';

const CLAU_BENVINGUDA_TANCADA = 'acollida_foraster_xat_tancada_v1';

/* v1.2.17 · Gauntlet R1 (L1-05) · La reserva de la sessió: amb l'emmagatzematge bloquejat (setVal torna
   false), la ✕ es recorda igualment fins que es recarrega la pàgina. */
let tancadaEnMemoria = false;

export const LLENGUES_BENVINGUDA_FORASTER = Object.freeze(['ca', 'es', 'en', 'eu', 'gl']);

export const TEXTOS_BENVINGUDA_FORASTER = Object.freeze({
  ca: Object.freeze({
    titol: 'Sóc de Poble. Portal de Pobles Connectats',
    linia1: 'Passeja al teu ritme, com a foraster pots veure qualsevol informació pública.',
    linia2: 'Entra quan vulgues CONNECTAR amb la teua gent, o treballar en privat.',
    emfasi: 'CONNECTAR',
    idioma: 'Idioma',
    entrar: 'Entrar',
    tanca: 'Tanca la benvinguda',
  }),
  es: Object.freeze({
    titol: 'Sóc de Poble. Portal de Pueblos Conectados',
    linia1: 'Pasea a tu ritmo, como forastero puedes ver cualquier información pública.',
    linia2: 'Entra cuando quieras CONECTAR con tu gente, o trabajar en privado.',
    emfasi: 'CONECTAR',
    idioma: 'Idioma',
    entrar: 'Entrar',
    tanca: 'Cerrar la bienvenida',
  }),
  en: Object.freeze({
    titol: 'Sóc de Poble. Portal of Connected Villages',
    linia1: 'Stroll at your own pace, as a guest you can view any public information.',
    linia2: 'Sign in whenever you want to CONNECT with your people, or work in private.',
    emfasi: 'CONNECT',
    idioma: 'Language',
    entrar: 'Sign in',
    tanca: 'Close welcome',
  }),
  eu: Object.freeze({
    titol: 'Sóc de Poble. Konektatutako Herrien Ataria',
    linia1: 'Ibili zure erritmoan, kanpotar gisa edozein informazio publiko ikus dezakezu.',
    linia2: 'Sartu zure jendearekin KONEKTATU nahi duzunean, edo pribatuan lan egiteko.',
    emfasi: 'KONEKTATU',
    idioma: 'Hizkuntza',
    entrar: 'Sartu',
    tanca: 'Itxi ongietorria',
  }),
  gl: Object.freeze({
    titol: 'Sóc de Poble. Portal de Vilas Conectadas',
    linia1: 'Pasea ao teu ritmo, como forasteiro podes ver calquera información pública.',
    linia2: 'Entra cando queiras CONECTAR coa túa xente, ou traballar en privado.',
    emfasi: 'CONECTAR',
    idioma: 'Idioma',
    entrar: 'Entrar',
    tanca: 'Pechar a benvida',
  }),
});

/** v1.2.17 · Gauntlet R1 (L1-02) · El codi dels textos que es pinten (el lang de la targeta): la llengua
    demanada (els dos primers caràcters) si en té, o 'ca'. */
export function llenguaBenvingudaForaster(idioma = 'ca') {
  const codi = String(idioma || 'ca').toLowerCase().slice(0, 2);
  return Object.hasOwn(TEXTOS_BENVINGUDA_FORASTER, codi) ? codi : 'ca';
}

/** Els textos de la llengua demanada (els dos primers caràcters), o els valencians. */
export function textosBenvingudaForaster(idioma = 'ca') {
  return TEXTOS_BENVINGUDA_FORASTER[llenguaBenvingudaForaster(idioma)];
}

/**
 * La línia partida al voltant de la paraula destacada: { abans, paraula, despres }. Sense la
 * paraula, tota la línia va a `abans` i `paraula` és buida (cap èmfasi inventat).
 */
export function partsDeLinia(linia, emfasi) {
  const text = String(linia ?? '');
  const i = emfasi ? text.indexOf(emfasi) : -1;
  if (i < 0) return { abans: text, paraula: '', despres: '' };
  return { abans: text.slice(0, i), paraula: emfasi, despres: text.slice(i + emfasi.length) };
}

/** Cert si el Foraster ja l'ha tancada en aquest dispositiu (o en aquesta sessió, si no es pot desar). */
export function benvingudaForasterTancada() {
  return tancadaEnMemoria || getVal(CLAU_BENVINGUDA_TANCADA, false) === true;
}

/** Recorda (o oblida, amb `tancada = false`) que el Foraster l'ha tancada. Torna si ha quedat desat. */
export function desaBenvingudaForasterTancada(tancada = true) {
  tancadaEnMemoria = Boolean(tancada);
  return tancada ? setVal(CLAU_BENVINGUDA_TANCADA, true) : delVal(CLAU_BENVINGUDA_TANCADA);
}
