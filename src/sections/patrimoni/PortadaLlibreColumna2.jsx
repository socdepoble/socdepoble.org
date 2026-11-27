import { useRef } from 'react';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssFitxaBotanica from '../../css/diferit-fitxa-botanica-pedra-seca.css?inline';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

/**
 * IDEA-378 (Onada Nocturna v1.2.27 · G27-2) · La portada del llibre sempre
 * ocupa la 1a fila de la Columna 2 a tots els Catàlegs (Herbari, Banc de
 * Llavors, «Què dinem?»). No altera el recompte de fitxes de la llista ni
 * inserix cap encapçalament h3 dins `#app-grid-list`.
 * D3 (integració CL27-3, rejected[5]) · `lang="ca"` només embolica contingut en valencià: el títol del llibre
 * (llevat que `llenguaTitol` diga una altra cosa, com quan el títol és una reserva de la interfície). El subtítol
 * hereta la llengua de la interfície; qui el compon embolica en `<span lang="ca">` la part en valencià.
 */
export default function PortadaLlibreColumna2({
  titol,
  subtitol = '',
  imatge = null,
  imatgeAlt = '',
  glif = '📖',
  activa = false,
  llengua = 'ca',
  llenguaTitol = 'ca',
  onObrePortada,
}) {
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'fitxa-botanica-pedra-seca', cssFitxaBotanica);
  const tx = textosFitxaBotanica(llengua);

  if (!titol) return null;

  return (
    <div
      ref={arrelRef}
      className="sdp-portada-columna2"
      data-testid="portada-llibre-columna2"
    >
      <button
        type="button"
        className="sdp-portada-columna2__boto"
        aria-label={tx.portadaAria(titol)}
        aria-current={activa ? 'page' : undefined}
        title={tx.portadaObrir}
        onClick={onObrePortada}
      >
        <span className="sdp-portada-columna2__miniatura" aria-hidden={imatge ? undefined : 'true'}>
          {imatge ? (
            <img
              className="sdp-portada-columna2__img"
              src={imatge}
              alt={imatgeAlt || ''}
              loading="lazy"
            />
          ) : (
            <span aria-hidden="true">{glif}</span>
          )}
        </span>
        <span className="sdp-portada-columna2__text">
          <span className="sdp-portada-columna2__etiqueta">{tx.portadaEtiqueta}</span>
          <span className="sdp-portada-columna2__titol" lang={llenguaTitol || undefined}>{titol}</span>
          {subtitol ? (
            <span className="sdp-portada-columna2__subtitol">{subtitol}</span>
          ) : null}
        </span>
      </button>
    </div>
  );
}
