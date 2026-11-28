/**
 * PeuDeLaFitxa.jsx — v1.2.28 · C3 (pla 261128_0115 §BLOC C2; IDEA-412) · El peu de la fitxa pública d'una persona,
 * una empresa, una entitat o un grup, amb les pestanyes del <PillToggle> canònic de Pedra Seca:
 * «Publicat · Gent connectada · Entitats · Pobles».
 *
 * Cap secció nova: reutilitza les dos que ja hi havia al peu.
 *   · Publicat: l'aparador (PublicacionsDeLaFitxa: Mur, Mercat i Agenda), quan la fitxa en porta (useHiHaMur i
 *     teAparador, que pregunta qui munta el peu).
 *   · Gent connectada, Entitats i Pobles: les connexions públiques (ConnexionsPubliques), una sola lectura,
 *     filtrada per tipus de fila (persona, entitat o poble), i només si el node pot tindre connexions (la sonda
 *     de /connectar): sense, cap pestanya buida. Gauntlet v1.2.28 · Tampoc quan la lectura calla (SDP-CONN-001,
 *     401/403, NO-DISPONIBLE): qui munta el peu ho sap amb useConnexionsAlPeu i en lleva les pestanyes; sense
 *     aparador, ni regió del peu.
 * Els panells que no es veuen es queden muntats i amagats (hidden): canviar de pestanya no torna a demanar res i
 * la pestanya interna de l'aparador es conserva. Amb una sola secció, cap píndola: el peu de sempre.
 */
import { useState } from 'react';
import { PillToggle } from '../../components/PedraSeca/molecules/PillToggle.jsx';
import { omple } from '../../config/moderacio.js';
import { ambitDeConnexions, connexionsPotserDisponibles } from '../connectar/sondaConnexions.js';
import { ConnexionsPubliques, useClauDeConnexionsPubliques } from './ConnexionsPubliques.jsx';
import { PublicacionsDeLaFitxa, textosDeLAparador } from './PublicacionsDeLaFitxa.jsx';

export const TEXTOS_PEU_DE_LA_FITXA = Object.freeze({
  ca: Object.freeze({ regio: 'Publicacions i connexions de {nom}', pindola: 'Seccions del peu de la fitxa', publicat: 'Publicat',
    gent: 'Gent connectada', entitats: 'Entitats', pobles: 'Pobles',
    titolGent: 'Gent connectada', titolEntitats: 'Entitats connectades', titolPobles: 'Pobles connectats' }),
  es: Object.freeze({ regio: 'Publicaciones y conexiones de {nom}', pindola: 'Secciones del pie de la ficha', publicat: 'Publicado',
    gent: 'Gente conectada', entitats: 'Entidades', pobles: 'Pueblos',
    titolGent: 'Gente conectada', titolEntitats: 'Entidades conectadas', titolPobles: 'Pueblos conectados' }),
  en: Object.freeze({ regio: '{nom}: posts and connections', pindola: 'Profile footer sections', publicat: 'Published',
    gent: 'Connected people', entitats: 'Entities', pobles: 'Towns',
    titolGent: 'Connected people', titolEntitats: 'Connected entities', titolPobles: 'Connected towns' }),
  eu: Object.freeze({ regio: '{nom}: argitalpenak eta konexioak', pindola: 'Fitxaren oineko atalak', publicat: 'Argitaratua',
    gent: 'Konektatutako jendea', entitats: 'Entitateak', pobles: 'Herriak',
    titolGent: 'Konektatutako jendea', titolEntitats: 'Konektatutako entitateak', titolPobles: 'Konektatutako herriak' }),
  gl: Object.freeze({ regio: 'Publicacións e conexións de {nom}', pindola: 'Seccións do pé da ficha', publicat: 'Publicado',
    gent: 'Xente conectada', entitats: 'Entidades', pobles: 'Vilas',
    titolGent: 'Xente conectada', titolEntitats: 'Entidades conectadas', titolPobles: 'Vilas conectadas' })
});

/** Els textos del peu en la llengua de la interfície; qualsevol altra, en valencià. */
export function textosDelPeuDeLaFitxa(idioma = 'ca') {
  const codi = String(idioma || 'ca').toLowerCase().split('-')[0];
  return TEXTOS_PEU_DE_LA_FITXA[Object.hasOwn(TEXTOS_PEU_DE_LA_FITXA, codi) ? codi : 'ca'];
}

/* La pestanya de connexions i el tipus de fila que mostra (ConnexionsPubliques · rutaDeConnexio). */
const CONNEXIONS = Object.freeze({ gent: 'persona', entitats: 'entitat', pobles: 'poble' });

/** Si la fitxa porta les pestanyes de connexions: una persona, una entitat o un grup, amb un node que en pot tindre. */
export function peuAmbConnexions(perfil, config) {
  return ['persona', 'entitat', 'grup'].includes(perfil?.tipus) && connexionsPotserDisponibles(ambitDeConnexions(config || {}));
}

/* El subjecte de la lectura de connexions: una persona, o una entitat (també el grup). */
const tipusDeLesConnexions = (perfil) => (perfil?.tipus === 'persona' ? 'persona' : 'entitat');

/**
 * Gauntlet v1.2.28 · Per a qui munta el peu (FitxaPublica): `ambConnexions` és peuAmbConnexions MENYS una lectura que
 * ja ha callat per a la clau d'ara (la mateixa que fa servir ConnexionsPubliques: subjecte, backend, sessió i visor);
 * `onCallat` va a PeuDeLaFitxa (onConnexionsCallades). Una sessió, un visor o un subjecte nous tornen a preguntar.
 */
export function useConnexionsAlPeu({ perfil, config = {}, visor = null, revisio = 0 }) {
  const clau = useClauDeConnexionsPubliques({ tipus: tipusDeLesConnexions(perfil), id: perfil?.id, config, visor, revisio });
  const [callada, setCallada] = useState(null);
  return { ambConnexions: peuAmbConnexions(perfil, config) && clau != null && callada !== clau, onCallat: setCallada };
}

/** El nom accessible de la regió del peu (section.sdp-pagina-peu): el de l'aparador si només n'hi ha l'aparador. */
export function etiquetaDelPeuDeLaFitxa({ perfil, ambAparador, ambConnexions, idioma, t }) {
  if (ambAparador && !ambConnexions) return textosDeLAparador(perfil?.nom || '', t).regio;
  return ambAparador || ambConnexions ? omple(textosDelPeuDeLaFitxa(idioma).regio, { nom: perfil?.nom || '' }) : undefined;
}

export function PeuDeLaFitxa({ perfil, t, idioma = 'ca', ambAparador = false, ambConnexions = false, config = {}, visor = null, revisioConnexions = 0, onConnexionsCallades = null }) {
  const textos = textosDelPeuDeLaFitxa(idioma);
  const [triada, setTriada] = useState(null);
  const opcions = [
    ambAparador ? { valor: 'publicat', text: textos.publicat } : null,
    ...(ambConnexions ? [{ valor: 'gent', text: textos.gent }, { valor: 'entitats', text: textos.entitats }, { valor: 'pobles', text: textos.pobles }] : [])
  ].filter(Boolean);
  if (!opcions.length) return null;
  const activa = opcions.some((opcio) => opcio.valor === triada) ? triada : opcions[0].valor;
  const tipusDeFila = CONNEXIONS[activa] ?? null;
  const titolDeLaLlista = { persona: textos.titolGent, entitat: textos.titolEntitats, poble: textos.titolPobles }[tipusDeFila];
  return (
    <>
      {opcions.length > 1 ? (
        <PillToggle opcions={opcions} valor={activa} onCanvi={setTriada} etiqueta={textos.pindola} />
      ) : null}
      {ambAparador ? (
        <div hidden={activa !== 'publicat'}>
          <PublicacionsDeLaFitxa perfil={perfil} t={t} />
        </div>
      ) : null}
      {ambConnexions ? (
        <div hidden={!tipusDeFila}>
          <ConnexionsPubliques
            revisio={revisioConnexions}
            tipus={tipusDeLesConnexions(perfil)}
            id={perfil.id}
            config={config}
            t={t}
            visor={visor}
            nomesTipus={tipusDeFila || 'persona'}
            titol={titolDeLaLlista || textos.titolGent}
            onCallat={onConnexionsCallades}
          />
        </div>
      ) : null}
    </>
  );
}

export default PeuDeLaFitxa;
