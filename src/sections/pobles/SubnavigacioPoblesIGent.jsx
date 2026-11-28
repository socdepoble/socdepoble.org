/**
 * SubnavigacioPoblesIGent.jsx — La barra de Pobles (/pobles), el directori de persones i organitzacions (/perfil)
 * i Demografia (/poblacio).
 *
 * v1.2.28 · C4 · IDEA-404 (ordre del Mestre, 261127_2236: «utilitzar exactament el mateix component <PillToggle>
 * del Mur perquè qualsevol canvi visual futur s'aplique a tota l'App d'un sol colp») · Deroga les dues files de
 * botons solts amb emojis (R16-X1, R21.5):
 *  - Barra principal: el <PillToggle> del Mur amb les 5 opcions exactes, sense emojis: Pobles · Gent · Grups ·
 *    Empreses · Entitats. Pobles porta a /pobles; les altres quatre filtren el directori (/perfil?tipus=…): a
 *    /perfil, amb onCanviaFiltre (tornar a prémer la premuda torna a «tots»); fora, navegant-hi.
 *  - Barra secundària (a /pobles i a /poblacio): Xarxa de Pobles desplega el cercador i el territori per
 *    províncies i comarques (ArbreTerritorial, que escala als ~80 pobles amb les dades que ja hi ha) i
 *    Demografia porta a /poblacio. Demografia ja no és a la barra principal.
 *  - La purga del directori (IA, personatges històrics) és la de sempre (subnavigacioPoblesIGentModel.js).
 * Les rutes no canvien: /pobles, /perfil, /perfil?tipus=persona i /poblacio continuen obrint el mateix.
 *
 * v1.2.28 · C4 · Gauntlet (P2 · semàntica de navegació) · Les píndoles que canvien de pàgina són enllaços del
 * mateix PillToggle (`href`, aria-current): Pobles, Demografia i, fora de /perfil, Gent, Grups, Empreses i
 * Entitats. A /perfil, les quatre de persones i organitzacions continuen sent commutadors (aria-pressed) del
 * filtre; la Xarxa, un desplegable (aria-expanded). A /poblacio, Pobles és la secció (aria-current="true") i
 * Demografia la pàgina (aria-current="page").
 */
import { useId, useState } from 'react';
import { PillToggle } from '../../components/PedraSeca/molecules/PillToggle.jsx';
import { ArbreTerritorial } from './TerritoriDelPoble.jsx';
import {
  OPCIONS_PRINCIPALS,
  OPCIONS_SECUNDARIES,
  RUTA_DEMOGRAFIA,
  TEXTOS_SUBNAV_POBLES_GENT,
  TIPUS_DE_LA_PINDOLA,
  pindolaPrincipalDe,
  rutaDelDirectori
} from './subnavigacioPoblesIGentModel.js';

const RUTA_POBLES = '/pobles';
const RESERVA = (_clau, reserva) => reserva;
const TEXT_DE_LA_SECUNDARIA = Object.freeze({ xarxa: 'xarxa', demografia: 'poblacio' });

export default function SubnavigacioPoblesIGent({
  actiu = 'pobles',
  filtreActiu = null,
  onCanviaFiltre = null,
  idioma = 'ca',
  pobles = null,
  t = RESERVA
}) {
  const [xarxaOberta, setXarxaOberta] = useState(false);
  const idXarxa = useId();
  const demanada = String(idioma || 'ca').toLowerCase().split('-')[0];
  /* C6-05 (R16b) · Les 5 llengües de la interfície; qualsevol altra, en valencià. */
  const codiIdioma = Object.hasOwn(TEXTOS_SUBNAV_POBLES_GENT, demanada) ? demanada : 'ca';
  const textos = TEXTOS_SUBNAV_POBLES_GENT[codiIdioma];
  const ambTerritori = actiu === 'pobles' || actiu === 'poblacio';
  const ambXarxa = ambTerritori && Array.isArray(pobles);

  const ambFiltre = typeof onCanviaFiltre === 'function';
  /* Només els commutadors criden onCanvi: els enllaços naveguen sols. */
  const triaPrincipal = (pindola) => {
    const tipus = TIPUS_DE_LA_PINDOLA[pindola];
    if (tipus && ambFiltre) onCanviaFiltre(filtreActiu === tipus ? '' : tipus);
  };
  const triaSecundaria = (opcio) => {
    if (opcio === 'xarxa' && ambXarxa) setXarxaOberta((obert) => !obert);
  };
  const opcioPrincipal = (pindola) => {
    const opcio = { valor: pindola, text: textos[pindola] };
    if (pindola === 'pobles') return { ...opcio, href: RUTA_POBLES, actual: actiu === 'pobles' ? 'page' : 'true' };
    return ambFiltre ? opcio : { ...opcio, href: rutaDelDirectori(pindola) };
  };
  const opcioSecundaria = (opcio) => {
    const base = { valor: opcio, text: textos[TEXT_DE_LA_SECUNDARIA[opcio]] };
    if (opcio === 'demografia') return { ...base, href: RUTA_DEMOGRAFIA };
    return ambXarxa ? { ...base, expanded: xarxaOberta, controls: idXarxa } : { ...base, href: RUTA_POBLES };
  };

  return (
    <div className="sdp-subnav-pobles-gent-contenidor">
      {/* v1.2.28 · C4 · Gauntlet · El nom és del landmark: el grup de dins no el repetix (cap etiqueta). */}
      <nav aria-label={textos.ariaNav}>
        <PillToggle
          valor={pindolaPrincipalDe(actiu, filtreActiu)}
          onCanvi={triaPrincipal}
          opcions={OPCIONS_PRINCIPALS.map(opcioPrincipal)}
        />
      </nav>
      {ambTerritori ? (
        /* v1.2.28 · C4 · Gauntlet · «Xarxa de Pobles» és un desplegable (aria-expanded i aria-controls, també a
           /poblacio, on abans deia aria-pressed="false" amb el panell obert); Demografia, un enllaç, és la pàgina actual de
           /poblacio. */
        <PillToggle
          etiqueta={textos.ariaTerritori}
          valor={actiu === 'poblacio' ? 'demografia' : null}
          onCanvi={triaSecundaria}
          opcions={OPCIONS_SECUNDARIES.map(opcioSecundaria)}
        />
      ) : null}
      {ambXarxa && xarxaOberta ? (
        <ArbreTerritorial id={idXarxa} pobles={pobles} t={t} textos={{ cerca: textos.cercaPoble, senseResultats: textos.senseResultats, xarxa: textos.xarxa, unTrobat: textos.unPobleTrobat, nTrobats: textos.poblesTrobats }} />
      ) : null}
    </div>
  );
}
