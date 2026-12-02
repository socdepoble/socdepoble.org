/**
 * i18nSegonFactor.js — IDEA-388 (Onada Nocturna v1.2.27 · G27-7 + esmenes R3 G275-F02)
 *
 * Guia pas a pas humanitzada del «Segon factor» (2FA / TOTP) i cossos d'error
 * per codi en les 5 llengües oficials (ca, es, en, eu, gl). Viu dins del tros
 * diferit d'Administració/Perfil (`+0 B` a `ca.js` i `+0 B` a `pesDelNucli`).
 *
 * En valencià (ca) conserva byte a byte totes les cadenes verificades per
 * `SegonFactor.test.jsx` (incloent `MISSATGE_SEGON_FACTOR` i servidor inabastable).
 * Mai exposa missatges crus del proveïdor.
 */
import { codiLlenguaAdmin } from './i18nAdminA11y.js';
import { CODI_SEGON_FACTOR, MISSATGE_SEGON_FACTOR, esBackendInabastable } from '../../data/errorsBackend.js';
import { TEXT_SERVIDOR_INABASTABLE } from './segonFactorModel.js';

export const APPS_SEGON_FACTOR = Object.freeze([
  Object.freeze({
    id: 'iphone',
    url: 'https://support.apple.com/guide/iphone/automatically-fill-in-verification-codes-ipha6173c19f/ios',
  }),
  Object.freeze({
    id: 'google',
    url: 'https://support.google.com/accounts/answer/1066447',
  }),
  Object.freeze({
    id: 'aegis',
    url: 'https://getaegis.app/',
  }),
]);

const ERRORS_PER_CODI = Object.freeze({
  ca: Object.freeze({
    ...MISSATGE_SEGON_FACTOR,
    servidorInabastable: TEXT_SERVIDOR_INABASTABLE,
  }),
  es: Object.freeze({
    [CODI_SEGON_FACTOR.CODI_INVALID]: 'El código no es correcto. Mira la aplicación de autenticación y vuelve a intentarlo.',
    [CODI_SEGON_FACTOR.REPTE_CADUCAT]: 'El reto ha caducado. Pide otro y escribe el código nuevo.',
    [CODI_SEGON_FACTOR.FACTOR_NO_TROBAT]: 'Este segundo factor ya no existe. Recarga y vuelve a intentarlo.',
    [CODI_SEGON_FACTOR.NOM_REPETIT]: 'Ya tienes un segundo factor con este nombre. Elige otro.',
    [CODI_SEGON_FACTOR.MASSA_FACTORS]: 'Ya tienes el máximo de segundos factores inscritos. Retira uno antes de añadir otro.',
    [CODI_SEGON_FACTOR.NO_HABILITAT]: 'Este nodo no tiene habilitado el segundo factor. Hay que activarlo en el servidor.',
    [CODI_SEGON_FACTOR.SENSE_SESSIO]: 'Hay que iniciar sesión para gestionar el segundo factor.',
    [CODI_SEGON_FACTOR.NO_DISPONIBLE]: 'El segundo factor no está disponible en este modo: se necesita un servidor de autenticación.',
    [CODI_SEGON_FACTOR.DESCONEGUT]: 'No se ha podido completar la operación del segundo factor. Vuelve a intentarlo.',
    servidorInabastable: 'No se ha podido contactar con el servidor. Comprueba la conexión y vuelve a intentarlo.',
  }),
  en: Object.freeze({
    [CODI_SEGON_FACTOR.CODI_INVALID]: 'The code is not correct. Check your authenticator app and try again.',
    [CODI_SEGON_FACTOR.REPTE_CADUCAT]: 'The challenge has expired. Request a new one and enter the new code.',
    [CODI_SEGON_FACTOR.FACTOR_NO_TROBAT]: 'This second factor no longer exists. Reload and try again.',
    [CODI_SEGON_FACTOR.NOM_REPETIT]: 'You already have a second factor with this name. Choose another one.',
    [CODI_SEGON_FACTOR.MASSA_FACTORS]: 'You have reached the maximum number of enrolled second factors. Remove one before adding another.',
    [CODI_SEGON_FACTOR.NO_HABILITAT]: 'Two-factor authentication is not enabled on this node. It must be enabled on the server.',
    [CODI_SEGON_FACTOR.SENSE_SESSIO]: 'You need to sign in to manage two-factor authentication.',
    [CODI_SEGON_FACTOR.NO_DISPONIBLE]: 'Two-factor authentication is unavailable in this mode: an authentication server is required.',
    [CODI_SEGON_FACTOR.DESCONEGUT]: 'Could not complete the two-factor operation. Please try again.',
    servidorInabastable: 'Could not reach the server. Check your connection and try again.',
  }),
  eu: Object.freeze({
    [CODI_SEGON_FACTOR.CODI_INVALID]: 'Kodea ez da zuzena. Begiratu autentifikazio-aplikazioa eta saiatu berriro.',
    [CODI_SEGON_FACTOR.REPTE_CADUCAT]: 'Erronka iraungi da. Eskatu beste bat eta idatzi kode berria.',
    [CODI_SEGON_FACTOR.FACTOR_NO_TROBAT]: 'Bigarren faktore hau ez da jada existitzen. Birkargatu eta saiatu berriro.',
    [CODI_SEGON_FACTOR.NOM_REPETIT]: 'Baduzu izen hori duen bigarren faktore bat. Aukeratu beste bat.',
    [CODI_SEGON_FACTOR.MASSA_FACTORS]: 'Izena emandako bigarren faktoreen gehienekora iritsi zara. Kendu bat beste bat gehitu aurretik.',
    [CODI_SEGON_FACTOR.NO_HABILITAT]: 'Nodo honek ez du bigarren faktorea gaituta. Zerbitzarian aktibatu behar da.',
    [CODI_SEGON_FACTOR.SENSE_SESSIO]: 'Saioa hasi behar duzu bigarren faktorea kudeatzeko.',
    [CODI_SEGON_FACTOR.NO_DISPONIBLE]: 'Bigarren faktorea ez dago erabilgarri modu honetan: autentifikazio-zerbitzaria behar da.',
    [CODI_SEGON_FACTOR.DESCONEGUT]: 'Ezin izan da bigarren faktorearen eragiketa osatu. Saiatu berriro.',
    servidorInabastable: 'Ezin izan da zerbitzariarekin harremanetan jarri. Egiaztatu konexioa eta saiatu berriro.',
  }),
  gl: Object.freeze({
    [CODI_SEGON_FACTOR.CODI_INVALID]: 'O código non é correcto. Mira a aplicación de autenticación e téntao de novo.',
    [CODI_SEGON_FACTOR.REPTE_CADUCAT]: 'O reto caducou. Pide outro e escribe o código novo.',
    [CODI_SEGON_FACTOR.FACTOR_NO_TROBAT]: 'Este segundo factor xa non existe. Recarga e téntao de novo.',
    [CODI_SEGON_FACTOR.NOM_REPETIT]: 'Xa tes un segundo factor con este nome. Escolle outro.',
    [CODI_SEGON_FACTOR.MASSA_FACTORS]: 'Xa tes o máximo de segundos factores inscritos. Retira un antes de engadir outro.',
    [CODI_SEGON_FACTOR.NO_HABILITAT]: 'Este nodo non ten habilitado o segundo factor. Cómpre activalo no servidor.',
    [CODI_SEGON_FACTOR.SENSE_SESSIO]: 'Cómpre iniciar sesión para xestionar o segundo factor.',
    [CODI_SEGON_FACTOR.NO_DISPONIBLE]: 'O segundo factor non está dispoñible neste modo: precísase un servidor de autenticación.',
    [CODI_SEGON_FACTOR.DESCONEGUT]: 'Non se puido completar a operación do segundo factor. Téntao de novo.',
    servidorInabastable: 'Non se puido contactar co servidor. Comproba a conexión e téntao de novo.',
  }),
});

const TEXTOS = Object.freeze({
  ca: Object.freeze({
    queEsTitol: 'Què és el segon factor i qui el necessita?',
    queEsText: 'És un pany extra gratuït al teu mòbil que genera un codi temporal de 6 xifres cada 30 segons. És totalment opcional per a veïns; només és obligatori per a administrar el poble.',
    guiaTitol: 'Com activar-lo en 3 passos senzills',
    pas1Titol: '1. Instal·la o obri una app de codis',
    pas1Text: 'Pots utilitzar l’app Contrasenyes que ja porta l’iPhone, o instal·lar una app gratuïta de codis:',
    appIphone: 'Contrasenyes d’iPhone (ja inclosa)',
    appGoogle: 'Google Authenticator (iPhone i Android)',
    appAegis: 'Aegis Authenticator (lliure per a Android)',
    obreFinestraNova: 's’obri en una pestanya nova',
    pas2Titol: '2. Escaneja el codi QR o copia la clau',
    pas2Text: 'Si estàs a l’ordinador, obri l’app al mòbil i escaneja este codi QR des de dins de l’app (a l’iPhone també val la càmera). Si estàs navegant des del propi mòbil i no pots escanejar la pantalla, toca el botó per copiar la clau i enganxa-la dins l’app:',
    ajudaMobilPas2: 'Consell si estàs amb el mòbil: toca el botó gran «Copia la clau secreta», obri l’app de codis i enganxa-la dins.',
    etiquetaClauManual: 'Clau secreta per a copiar o escriure a mà',
    copiaClau: 'Copia la clau secreta',
    clauCopiada: 'Clau secreta copiada al porta-retalls. Enganxa-la dins la teua app de codis.',
    clauNoCopiada: 'No s’ha pogut copiar automàticament: selecciona la clau de dalt i copia-la a mà.',
    pas3Titol: '3. Escriu el codi de 6 xifres i confirma',
    pas3Text: 'L’app et mostrarà un número de 6 xifres que canvia cada 30 segons. Escriu-lo ací davall i prem «Confirma» per a deixar-lo guardat.',
    recuperacioTitol: 'Important sobre la recuperació',
    etiquetaCodi: 'Codi de l’aplicació d’autenticació',
    ajudaCodi: '6 xifres; l’aplicació en mostra un de nou cada 30 segons.',
    botoConfirma: 'Confirma',
    botoConfirmaSessio: 'Confirma amb l’autenticador',
    botoCancella: 'Cancel·la',
    botoActiva: 'Activa el segon factor',
    botoRetira: 'Retira el segon factor',
    botoReintenta: 'Torna-ho a provar',
    titolSenseFactor: 'Sense segon factor',
    titolNoDisponible: 'Segon factor no disponible',
    carregant: 'Comprovant el segon factor…',
    titolErrorLlista: 'No s’ha pogut comprovar el segon factor',
    titolConfirmaSessio: 'Confirma el segon factor en esta sessió',
    badgeActiu: 'Segon factor actiu',
    dialegRetiraTitol: 'Retirar el segon factor?',
    dialegRetiraDesc: 'Sense ell, esta sessió i les següents no podran administrar fins que n’actives un altre. Si ja no tens l’autenticador, retira’l ara que encara pots.',
    dialegRetiraBoto: 'Retira',
    errorXifres: (n) => `Escriu les ${n} xifres que mostra l’aplicació d’autenticació.`,
    exitConfirmat: 'Segon factor confirmat: esta sessió ja pot administrar.',
    exitRetirat: 'Segon factor retirat. Per a tornar a administrar caldrà activar-ne un altre.',
    senseQr: 'El servidor no ha tornat cap codi QR: copia o escriu la clau de baix a mà.',
    explicacioSenseFactor: (n) => `El servidor només deixa administrar amb un segon factor confirmat: una aplicació d’autenticació al mòbil que dona un codi de ${n} xifres.`,
    textPista: 'Val qualsevol aplicació gratuïta de codis (Google Authenticator, Aegis, FreeOTP…).',
    textRecuperacio: 'Important: este client no té codis de recuperació. Si perds el mòbil, necessitaràs que algú amb accés a administració del servidor retire el factor des del servidor.',
    textConfirmaSessio: (nom) => `Ja tens l’autenticador «${nom}». Escriu el codi que mostra ara per a poder administrar des d’esta sessió.`,
    textActiu: (nom, date) => `${nom}${date ? `, actiu des del ${date}` : ''}. Esta sessió ja pot administrar.`,
    errors: ERRORS_PER_CODI.ca,
  }),
  es: Object.freeze({
    queEsTitol: '¿Qué es el segundo factor y quién lo necesita?',
    queEsText: 'Es un cierre extra gratuito en tu móvil que genera un código temporal de 6 cifras cada 30 segundos. Es totalmente opcional para vecinos; solo es obligatorio para administrar el pueblo.',
    guiaTitol: 'Cómo activarlo en 3 pasos sencillos',
    pas1Titol: '1. Instala o abre una app de códigos',
    pas1Text: 'Puedes utilizar la app Contraseñas que ya trae el iPhone, o instalar una app gratuita de códigos:',
    appIphone: 'Contraseñas de iPhone (ya incluida)',
    appGoogle: 'Google Authenticator (iPhone y Android)',
    appAegis: 'Aegis Authenticator (libre para Android)',
    obreFinestraNova: 'se abre en una pestaña nueva',
    pas2Titol: '2. Escanea el código QR o copia la clave',
    pas2Text: 'Si estás en el ordenador, abre la app en el móvil y escanea este código QR desde dentro de la app (en iPhone también sirve la cámara). Si navegas desde el propio móvil y no puedes escanear tu pantalla, pulsa el botón para copiar la clave y pégala en la app:',
    ajudaMobilPas2: 'Consejo si estás con el móvil: pulsa el botón grande «Copia la clave secreta», abre la app de códigos y pégala dentro.',
    etiquetaClauManual: 'Clave secreta para copiar o escribir a mano',
    copiaClau: 'Copia la clave secreta',
    clauCopiada: 'Clave secreta copiada al portapapeles. Pégala dentro de tu app de códigos.',
    clauNoCopiada: 'No se ha podido copiar automáticamente: selecciona la clave de arriba y cópiala a mano.',
    pas3Titol: '3. Escribe el código de 6 cifras y confirma',
    pas3Text: 'La app te mostrará un número de 6 cifras que cambia cada 30 segundos. Escríbelo aquí abajo y pulsa «Confirmar» para dejarlo guardado.',
    recuperacioTitol: 'Importante sobre la recuperación',
    etiquetaCodi: 'Código de la aplicación de autenticación',
    ajudaCodi: '6 cifras; la aplicación muestra uno nuevo cada 30 segundos.',
    botoConfirma: 'Confirmar',
    botoConfirmaSessio: 'Confirmar con el autenticador',
    botoCancella: 'Cancelar',
    botoActiva: 'Activar el segundo factor',
    botoRetira: 'Retirar el segundo factor',
    botoReintenta: 'Volver a intentarlo',
    titolSenseFactor: 'Sin segundo factor',
    titolNoDisponible: 'Segundo factor no disponible',
    carregant: 'Comprobando el segundo factor…',
    titolErrorLlista: 'No se ha podido comprobar el segundo factor',
    titolConfirmaSessio: 'Confirma el segundo factor en esta sesión',
    badgeActiu: 'Segundo factor activo',
    dialegRetiraTitol: '¿Retirar el segundo factor?',
    dialegRetiraDesc: 'Sin él, esta sesión y las siguientes no podrán administrar hasta que actives otro. Si ya no tienes el autenticador, retíralo ahora que todavía puedes.',
    dialegRetiraBoto: 'Retirar',
    errorXifres: (n) => `Escribe las ${n} cifras que muestra la aplicación de autenticación.`,
    exitConfirmat: 'Segundo factor confirmado: esta sesión ya puede administrar.',
    exitRetirat: 'Segundo factor retirado. Para volver a administrar habrá que activar otro.',
    senseQr: 'El servidor no ha devuelto ningún código QR: copia o escribe la clave de abajo a mano.',
    explicacioSenseFactor: (n) => `El servidor solo deja administrar con un segundo factor confirmado: una aplicación de autenticación en el móvil que da un código de ${n} cifras.`,
    textPista: 'Sirve cualquier aplicación gratuita de códigos (Google Authenticator, Aegis, FreeOTP…).',
    textRecuperacio: 'Importante: este cliente no tiene códigos de recuperación. Si pierdes el móvil, necesitarás que alguien con acceso de administración del servidor retire el factor desde el servidor.',
    textConfirmaSessio: (nom) => `Ya tienes el autenticador «${nom}». Escribe el código que muestra ahora para poder administrar desde esta sesión.`,
    textActiu: (nom, date) => `${nom}${date ? `, activo desde el ${date}` : ''}. Esta sesión ya puede administrar.`,
    errors: ERRORS_PER_CODI.es,
  }),
  en: Object.freeze({
    queEsTitol: 'What is two-factor authentication and who needs it?',
    queEsText: 'It is a free extra lock on your phone that creates a temporary 6-digit code every 30 seconds. It is completely optional for neighbours and only required to administer the town.',
    guiaTitol: 'How to turn it on in 3 simple steps',
    pas1Titol: '1. Install or open a code app',
    pas1Text: 'You can use the built-in iPhone Passwords app, or install a free authenticator app:',
    appIphone: 'iPhone Passwords (built-in)',
    appGoogle: 'Google Authenticator (iPhone & Android)',
    appAegis: 'Aegis Authenticator (free open-source for Android)',
    obreFinestraNova: 'opens in a new tab',
    pas2Titol: '2. Scan the QR code or copy the key',
    pas2Text: 'On a computer, open the app on your phone and scan this QR code from inside the app (on iPhone the regular camera works too). If you are on your phone and cannot scan your own screen, tap the button below to copy the key and paste it into your app:',
    ajudaMobilPas2: 'Phone tip: tap the large “Copy secret key” button, open your code app, and paste it in.',
    etiquetaClauManual: 'Secret key to copy or type by hand',
    copiaClau: 'Copy secret key',
    clauCopiada: 'Secret key copied to clipboard. Paste it into your authenticator app.',
    clauNoCopiada: 'Could not copy automatically: select the key above and copy it manually.',
    pas3Titol: '3. Enter the 6-digit code and confirm',
    pas3Text: 'The app will show a 6-digit number that refreshes every 30 seconds. Type it below and press “Confirm” to save it.',
    recuperacioTitol: 'Important about account recovery',
    etiquetaCodi: 'Authenticator app code',
    ajudaCodi: '6 digits; the app shows a new one every 30 seconds.',
    botoConfirma: 'Confirm',
    botoConfirmaSessio: 'Confirm with authenticator',
    botoCancella: 'Cancel',
    botoActiva: 'Enable two-factor',
    botoRetira: 'Remove two-factor',
    botoReintenta: 'Try again',
    titolSenseFactor: 'No two-factor enabled',
    titolNoDisponible: 'Two-factor unavailable',
    carregant: 'Checking two-factor…',
    titolErrorLlista: 'Could not check two-factor',
    titolConfirmaSessio: 'Confirm two-factor for this session',
    badgeActiu: 'Two-factor active',
    dialegRetiraTitol: 'Remove two-factor authentication?',
    dialegRetiraDesc: 'Without it, this session and future ones cannot administer until you enable another one. If you no longer have the authenticator, remove it while you still can.',
    dialegRetiraBoto: 'Remove',
    errorXifres: (n) => `Enter the ${n} digits shown by your authenticator app.`,
    exitConfirmat: 'Two-factor confirmed: this session can now administer.',
    exitRetirat: 'Two-factor removed. You will need to set up a new one to administer again.',
    senseQr: 'The server returned no QR code: copy or type the key below manually.',
    explicacioSenseFactor: (n) => `The server only allows administration with a confirmed second factor: an authenticator app on your phone that provides a ${n}-digit code.`,
    textPista: 'Any free code app works (Google Authenticator, Aegis, FreeOTP…).',
    textRecuperacio: 'Important: this client has no recovery codes. If you lose your phone, someone with server administration access will need to remove the factor on the server.',
    textConfirmaSessio: (nom) => `You already have the authenticator “${nom}”. Enter the current code it shows to administer from this session.`,
    textActiu: (nom, date) => `${nom}${date ? `, active since ${date}` : ''}. This session can now administer.`,
    errors: ERRORS_PER_CODI.en,
  }),
  eu: Object.freeze({
    queEsTitol: 'Zer da bigarren faktorea eta nork behar du?',
    queEsText: 'Zure mugikorrean 30 segundoro 6 zifrako kode bat sortzen duen doako sarraila gehigarria da. Auzokideentzat guztiz aukerakoa da; herria administratzeko soilik da derrigorrezkoa.',
    guiaTitol: 'Nola aktibatu 3 urrats errazetan',
    pas1Titol: '1. Instalatu edo ireki kode-aplikazio bat',
    pas1Text: 'iPhoneak dakarren Pasahitzak aplikazioa erabil dezakezu, edo doako kode-aplikazio bat instalatu:',
    appIphone: 'iPhone Pasahitzak (barnean dakar)',
    appGoogle: 'Google Authenticator (iPhone eta Android)',
    appAegis: 'Aegis Authenticator (Android-erako librea)',
    obreFinestraNova: 'fitxa berri batean irekitzen da',
    pas2Titol: '2. Eskaneatu QR kodea edo kopiatu gakoa',
    pas2Text: 'Ordenagailuan bazaude, ireki aplikazioa mugikorrean eta eskaneatu QR kode hau aplikazio barrutik (iPhonean kamerak ere balio du). Mugikorrean bertan bazaude eta pantaila eskaneatu ezin baduzu, sakatu botoia gakoa kopiatzeko eta itsatsi aplikazioan:',
    ajudaMobilPas2: 'Mugikorreko aholkua: sakatu «Kopiatu gako sekretua» botoi handia, ireki kode-aplikazioa eta itsatsi barruan.',
    etiquetaClauManual: 'Eskuz kopiatzeko edo idazteko gako sekretua',
    copiaClau: 'Kopiatu gako sekretua',
    clauCopiada: 'Gako sekretua arbelean kopiatu da. Itsatsi zure kode-aplikazioan.',
    clauNoCopiada: 'Ezin izan da automatikoki kopiatu: hautatu goiko gakoa eta kopiatu eskuz.',
    pas3Titol: '3. Idatzi 6 zifrako kodea eta berretsi',
    pas3Text: 'Aplikazioak 30 segundoro aldatzen den 6 zifrako zenbakia erakutsiko dizu. Idatzi behean eta sakatu «Berretsi» gordetzeko.',
    recuperacioTitol: 'Garrantzitsua berreskuratzeari buruz',
    etiquetaCodi: 'Autentifikazio-aplikazioaren kodea',
    ajudaCodi: '6 zifra; aplikazioak berri bat erakusten du 30 segundoro.',
    botoConfirma: 'Berretsi',
    botoConfirmaSessio: 'Berretsi autentifikatzailearekin',
    botoCancella: 'Utzi',
    botoActiva: 'Aktibatu bigarren faktorea',
    botoRetira: 'Kendu bigarren faktorea',
    botoReintenta: 'Saiatu berriro',
    titolSenseFactor: 'Bigarren faktorerik gabe',
    titolNoDisponible: 'Bigarren faktorea ez dago erabilgarri',
    carregant: 'Bigarren faktorea egiaztatzen…',
    titolErrorLlista: 'Ezin izan da bigarren faktorea egiaztatu',
    titolConfirmaSessio: 'Berretsi bigarren faktorea saio honetan',
    badgeActiu: 'Bigarren faktorea aktibo',
    dialegRetiraTitol: 'Kendu bigarren faktorea?',
    dialegRetiraDesc: 'Hori gabe, saio honek eta hurrengoek ezingo dute administratu beste bat aktibatu arte. Autentifikatzailea galdu baduzu, kendu orain oraindik ahal duzula.',
    dialegRetiraBoto: 'Kendu',
    errorXifres: (n) => `Idatzi autentifikazio-aplikazioak erakusten dituen ${n} zifrak.`,
    exitConfirmat: 'Bigarren faktorea berretsita: saio honek administratu dezake jada.',
    exitRetirat: 'Bigarren faktorea kenduta. Berriro administratzeko beste bat aktibatu beharko da.',
    senseQr: 'Zerbitzariak ez du QR koderik itzuli: kopiatu edo idatzi beheko gakoa eskuz.',
    explicacioSenseFactor: (n) => `Zerbitzariak bigarren faktore berretsiarekin soilik uzten du administratzen: mugikorrean ${n} zifrako kodea ematen duen autentifikazio-aplikazio bat.`,
    textPista: 'Edozein doako kode-aplikaziok balio du (Google Authenticator, Aegis, FreeOTP…).',
    textRecuperacio: 'Garrantzitsua: bezero honek ez du berreskuratze-koderik. Mugikorra galtzen baduzu, zerbitzaria administratzeko sarbidea duen norbaitek faktorea kendu beharko du zerbitzaritik.',
    textConfirmaSessio: (nom) => `Baduzu «${nom}» autentifikatzailea. Idatzi orain erakusten duen kodea saio honetatik administratzeko.`,
    textActiu: (nom, date) => `${nom}${date ? `, aktibo ${date} ezkero` : ''}. Saio honek administratu dezake jada.`,
    errors: ERRORS_PER_CODI.eu,
  }),
  gl: Object.freeze({
    queEsTitol: 'Que é o segundo factor e quen o precisa?',
    queEsText: 'É un peche extra gratuíto no teu móbil que xera un código temporal de 6 cifras cada 30 segundos. É totalmente opcional para a veciñanza; só é obrigatorio para administrar a vila.',
    guiaTitol: 'Como activalo en 3 pasos sinxelos',
    pas1Titol: '1. Instala ou abre unha app de códigos',
    pas1Text: 'Podes empregar a app Contrasinais que xa trae o iPhone, ou instalar unha app gratuíta de códigos:',
    appIphone: 'Contrasinais de iPhone (xa incluída)',
    appGoogle: 'Google Authenticator (iPhone e Android)',
    appAegis: 'Aegis Authenticator (libre para Android)',
    obreFinestraNova: 'ábrese nunha lapela nova',
    pas2Titol: '2. Escanea o código QR ou copia a chave',
    pas2Text: 'Se estás no ordenador, abre a app no móbil e escanea este código QR desde dentro da app (no iPhone tamén serve a cámara). Se estás no propio móbil e non podes escanear a pantalla, preme o botón para copiar a chave e pégaa dentro da app:',
    ajudaMobilPas2: 'Consello se estás co móbil: preme o botón grande «Copia a chave secreta», abre a app de códigos e pégaa dentro.',
    etiquetaClauManual: 'Chave secreta para copiar ou escribir a man',
    copiaClau: 'Copia a chave secreta',
    clauCopiada: 'Chave secreta copiada ao portapapeis. Pégaa dentro da túa app de códigos.',
    clauNoCopiada: 'Non se puido copiar automaticamente: selecciona a chave de arriba e cópiaa a man.',
    pas3Titol: '3. Escribe o código de 6 cifras e confirma',
    pas3Text: 'A app amosarache un número de 6 cifras que muda cada 30 segundos. Escríbeo aquí embaixo e preme «Confirmar» para deixalo gardado.',
    recuperacioTitol: 'Importante sobre a recuperación',
    etiquetaCodi: 'Código da aplicación de autenticación',
    ajudaCodi: '6 cifras; a aplicación amosa un novo cada 30 segundos.',
    botoConfirma: 'Confirmar',
    botoConfirmaSessio: 'Confirmar co autenticador',
    botoCancella: 'Cancelar',
    botoActiva: 'Activar o segundo factor',
    botoRetira: 'Retirar o segundo factor',
    botoReintenta: 'Tentar de novo',
    titolSenseFactor: 'Sen segundo factor',
    titolNoDisponible: 'Segundo factor non dispoñible',
    carregant: 'Comprobando o segundo factor…',
    titolErrorLlista: 'Non se puido comprobar o segundo factor',
    titolConfirmaSessio: 'Confirma o segundo factor nesta sesión',
    badgeActiu: 'Segundo factor activo',
    dialegRetiraTitol: 'Retirar o segundo factor?',
    dialegRetiraDesc: 'Sen el, esta sesión e as seguintes non poderán administrar ata que actives outro. Se xa non tes o autenticador, retírao agora que aínda podes.',
    dialegRetiraBoto: 'Retirar',
    errorXifres: (n) => `Escribe as ${n} cifras que amosa a aplicación de autenticación.`,
    exitConfirmat: 'Segundo factor confirmado: esta sesión xa pode administrar.',
    exitRetirat: 'Segundo factor retirado. Para volver administrar haberá que activar outro.',
    senseQr: 'O servidor non devolveu ningún código QR: copia ou escribe a chave de embaixo a man.',
    explicacioSenseFactor: (n) => `O servidor só permite administrar cun segundo factor confirmado: unha aplicación de autenticación no móbil que dá un código de ${n} cifras.`,
    textPista: 'Serve calquera aplicación gratuíta de códigos (Google Authenticator, Aegis, FreeOTP…).',
    textRecuperacio: 'Importante: este cliente non ten códigos de recuperación. Se perdes o móbil, necesitarás que alguén con acceso de administración do servidor retire o factor desde o servidor.',
    textConfirmaSessio: (nom) => `Xa tes o autenticador «${nom}». Escribe o código que amosa agora para poder administrar desde esta sesión.`,
    textActiu: (nom, date) => `${nom}${date ? `, activo desde o ${date}` : ''}. Esta sesión xa pode administrar.`,
    errors: ERRORS_PER_CODI.gl,
  }),
});

export function textosSegonFactor({ language, t } = {}) {
  const codi = codiLlenguaAdmin({ language, t });
  return TEXTOS[codi] || TEXTOS.ca;
}

/**
 * Localitza un error del port pel seu codi en la llengua activa (G275-F02),
 * sense exposar mai missatges crus del proveïdor.
 */
function propietatDeDadesSegura(obj, clau, permetPrototip = false) {
  let actual = obj;
  while (actual && typeof actual === 'object') {
    const desc = Object.getOwnPropertyDescriptor(actual, clau);
    if (desc) return Object.hasOwn(desc, 'value') ? desc.value : undefined;
    if (!permetPrototip) return undefined;
    actual = Object.getPrototypeOf(actual);
  }
  return undefined;
}

/* Cap accessor de l'error d'entrada es crida per a distingir cancel·lacions.
   El getter natiu de DOMException comprova la marca interna i conserva els
   AbortError reals del navegador sense consultar cap propietat de l'entrada. */
export function esCancelSegonFactor(error) {
  const nom = propietatDeDadesSegura(error, 'name', true);
  if (nom !== undefined) return nom === 'AbortError';
  if (typeof DOMException !== 'function') return false;
  const getterNatiu = Object.getOwnPropertyDescriptor(DOMException.prototype, 'name')?.get;
  if (typeof getterNatiu !== 'function') return false;
  try { return getterNatiu.call(error) === 'AbortError'; }
  catch { return false; }
}

export function textDErrorSegonFactorTraduit(error, tx) {
  const taula = tx?.errors || ERRORS_PER_CODI.ca;
  const code = propietatDeDadesSegura(error, 'code', false);
  if (typeof code === 'string' && Object.hasOwn(taula, code)) return taula[code];
  if (error && typeof error === 'object') {
    const errorPla = {
      codi: propietatDeDadesSegura(error, 'codi', false),
      code,
      status: propietatDeDadesSegura(error, 'status', false),
      name: propietatDeDadesSegura(error, 'name', true),
      message: propietatDeDadesSegura(error, 'message', false),
    };
    if (esBackendInabastable(errorPla)) return taula.servidorInabastable;
  }
  return taula[CODI_SEGON_FACTOR.DESCONEGUT];
}
