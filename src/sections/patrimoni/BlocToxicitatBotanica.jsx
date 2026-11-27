import { useRef } from 'react';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssFitxaBotanica from '../../css/diferit-fitxa-botanica-pedra-seca.css?inline';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

const NIVELLS_ALERTA = new Set(['mortal', 'alta', 'moderada_per_organ']);

/**
 * Banner superior d'alt contrast WCAG AAA impossible de no vore en mòbil (375 px)
 * per a espècies amb toxicitat documentada (`mortal`, `alta`, `moderada_per_organ`
 * o indicador `esToxica === true`). Compatible 100 % amb l'esquema canònic
 * `herbari_estudi_v2.schema.json` (`seguretat_i_toxicitat`) i reutilitzable
 * tant a l'Herbari 117 com al Banc de Llavors.
 * Integració CL27-3:
 * - K7 · Contingut estàtic: un <aside> amb nom, sense role="alert" (la convenció viva={false} de l'Alerta de
 *   seguretat de la mateixa fitxa). El nivell només ix de l'estudi; amb `esToxica` sol, el nivell és `advertida`
 *   (la font advertix toxicitat), mai una «toxicitat alta» inventada.
 * - D3 · lang="ca" només embolica els valors de l'estudi, mai les etiquetes localitzades.
 */
export default function BlocToxicitatBotanica({
  estudi = null,
  esToxica = false,
  llengua = 'ca',
}) {
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'fitxa-botanica-pedra-seca', cssFitxaBotanica);

  const tx = textosFitxaBotanica(llengua);
  const tox = estudi?.seguretat_i_toxicitat || estudi?.toxicitat_i_seguretat || null;
  const nivellOriginal = typeof tox?.nivell === 'string' ? tox.nivell : null;
  // Els estudis Llavors v3 anomenen «moderada» el mateix avís per òrgan/preparat; no es reclassifica la font.
  const nivellEstudi = nivellOriginal === 'moderada' ? 'moderada_per_organ' : nivellOriginal;
  const nivellActiu = NIVELLS_ALERTA.has(nivellEstudi)
    ? nivellEstudi
    : (esToxica === true ? 'advertida' : null);

  if (!nivellActiu) return null;

  const esMortal = nivellActiu === 'mortal';
  const esModerada = nivellActiu === 'moderada_per_organ';
  const classe = [
    'sdp-botanica-toxicitat',
    esMortal && 'sdp-botanica-toxicitat--mortal',
    esModerada && 'sdp-botanica-toxicitat--moderada',
  ].filter(Boolean).join(' ');

  const alertaDestacada = typeof tox?.alerta_destacada_val === 'string' && tox.alerta_destacada_val.trim()
    ? tox.alerta_destacada_val.trim()
    : null;
  const llistaOrgans = Array.isArray(tox?.organs_toxics)
    ? tox.organs_toxics
    : (Array.isArray(tox?.parts_toxiques) ? tox.parts_toxiques : []);
  const parts = llistaOrgans.length > 0 ? llistaOrgans.join(', ') : null;
  const llistaPrincipis = Array.isArray(tox?.principis_actius)
    ? tox.principis_actius
    : (Array.isArray(tox?.principis_actius_toxics) ? tox.principis_actius_toxics : []);
  const principis = llistaPrincipis.length > 0 ? llistaPrincipis.join(', ') : null;
  const primersAuxilis = tox?.contrindicacions_i_primers_auxilis || tox?.contraindicacions_i_primers_auxilis || null;
  const confusio = tox?.risc_confusio || null;

  return (
    <aside
      ref={arrelRef}
      className={classe}
      aria-label={tx.toxicitatRegioAria}
      data-nivell-toxicitat={nivellActiu}
    >
      <div className="sdp-botanica-toxicitat__cap">
        <span className="sdp-botanica-toxicitat__icona" aria-hidden="true">
          {esMortal ? '☠️' : '⚠️'}
        </span>
        <p className="sdp-botanica-toxicitat__titol">
          {tx.toxicitatNivell[nivellActiu]}
        </p>
      </div>

      <div className="sdp-botanica-toxicitat__detalls">
        {alertaDestacada ? (
          <p className="sdp-botanica-toxicitat__linia">
            <strong lang="ca">{alertaDestacada}</strong>
          </p>
        ) : null}
        {parts ? (
          <p className="sdp-botanica-toxicitat__linia">
            <strong>{tx.toxicitatParts}:</strong> <span lang="ca">{parts}</span>.
          </p>
        ) : null}
        {principis ? (
          <p className="sdp-botanica-toxicitat__linia">
            <strong>{tx.toxicitatPrincipis}:</strong> <span lang="ca">{principis}</span>.
          </p>
        ) : null}
        {primersAuxilis ? (
          <p className="sdp-botanica-toxicitat__linia">
            <strong>{tx.toxicitatPrimersAuxilis}:</strong> <span lang="ca">{primersAuxilis}</span>
          </p>
        ) : (!alertaDestacada ? (
          <p className="sdp-botanica-toxicitat__linia">{tx.toxicitatAdvertidaGeneral}</p>
        ) : null)}
        {confusio ? (
          <p className="sdp-botanica-toxicitat__linia">
            <strong>{tx.toxicitatConfusio}:</strong> <span lang="ca">{confusio}</span>
          </p>
        ) : null}
      </div>
    </aside>
  );
}
