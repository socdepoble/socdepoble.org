/**
 * SafataDenunciesModeracio.jsx — v1.2.28 · C1 (MOD-UGC-02) · La pestanya «Missatges i perfils» de la Safata de
 * denúncies: les denúncies de missatges, de perfils de persones i d'entitats i de peces no públiques, que la Safata
 * LSSI no veu. Només llig (capacitat opcional `denunciesModeracio` del port neutral) i, sense ella o sense la
 * migració 143, ho diu sense cridar res més. Fitxes verticals Pedra Seca amb les classes de la Safata LSSI (cap full
 * nou) i 5 llengües. Una denúncia pendent de fa més de 24 h porta l'avís: és el termini que promet la interfície.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alerta, Boto, Insignia } from '../../../components/PedraSeca/index.js';
import { adoptaFullDiferit, useFullDiferit } from '../../../config/fullDiferit.js';
import cssAdminTaxonomia from '../../../css/diferit-admin-taxonomia.css?inline';
import cssDenunciesLssi from '../../../css/diferit-denuncies-lssi.css?inline';
import { llistaDenunciesModeracio as portLlista, teCapacitat as portTeCapacitat } from '../../../data/backendPort.js';
import { ESTATS_DENUNCIA_MODERACIO } from '../../../data/moderacio/denunciesModeracio.js';
import { normalizeBackendConfig } from '../../../config/backendConfig.js';
import { etiquetaMotiuDenuncia, textosSafataLssi } from './i18nSafataDenunciesDiligents.js';
import { etiquetaFiltreModeracio, etiquetaTipusDenuncia, textosSafataModeracio } from './i18nSafataDenunciesModeracio.js';

const adoptaEstilsAdminTaxonomia = (node) => { if (node) adoptaFullDiferit(node, 'admin-taxonomia', cssAdminTaxonomia); };
const DIA_MS = 24 * 60 * 60 * 1000;

function esRemot(config) {
  try { return normalizeBackendConfig(config || {}).dataMode === 'remote'; } catch { return false; }
}

/** El que es pinta: { estat: 'llest' | 'sense-capacitat' | 'no-disponible' | 'sense-permis' | 'error', files }. Mai llança. */
export async function carregaSafataModeracio({ estat = 'pendent', limit = 50, config = null } = {}, port = null) {
  const api = port || { teCapacitat: portTeCapacitat, llistaDenunciesModeracio: portLlista };
  let teCap = false;
  try { teCap = api.teCapacitat('denunciesModeracio') === true; } catch { teCap = false; }
  if (!esRemot(config) || !teCap) return { estat: 'sense-capacitat', files: [] };
  try {
    const files = await api.llistaDenunciesModeracio({ estat, limit }, config || {});
    return { estat: 'llest', files: Array.isArray(files) ? files : [] };
  } catch (error) {
    if (error?.code === 'MODERACIO_DENUNCIES_NO_DISPONIBLE') return { estat: 'no-disponible', files: [] };
    if (error?.code === 'MODERACIO_DENUNCIES_SENSE_PERMIS') return { estat: 'sense-permis', files: [] };
    return { estat: 'error', files: [] };
  }
}

const AVISOS = Object.freeze({ 'sense-capacitat': ['info', 'senseCapacitat'], 'no-disponible': ['info', 'noDisponible'], 'sense-permis': ['avis', 'sensePermis'], error: ['error', 'error'] });

export function SafataDenunciesModeracio({ idioma = 'ca', config = null, port = null, ara = Date.now }) {
  const tx = textosSafataModeracio(idioma);
  const txLssi = textosSafataLssi(idioma);
  const [estat, setEstat] = useState('pendent');
  const [carregant, setCarregant] = useState(true);
  const [resultat, setResultat] = useState({ estat: 'llest', files: [] });
  const torn = useRef(0);
  /* Les fitxes porten les classes de la Safata LSSI: el mateix full diferit, adoptat també ací (pot viure sola). */
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'denuncies-lssi', cssDenunciesLssi);

  const refresca = useCallback(async () => {
    const meu = ++torn.current;
    setCarregant(true);
    const nou = await carregaSafataModeracio({ estat, config }, port);
    if (meu !== torn.current) return;
    setResultat(nou);
    setCarregant(false);
  }, [estat, config, port]);
  useEffect(() => {
    refresca();
    /* Desmuntar (o canviar de filtre) descarta la resposta que encara vola. */
    return () => { torn.current += 1; };
  }, [refresca]);

  const avis = AVISOS[resultat.estat];
  const instant = ara();
  return (
    <div ref={arrelRef} data-testid="safata-denuncies-moderacio">
      <header ref={adoptaEstilsAdminTaxonomia} className="sdp-admin-taxonomia__header">
        <h3>{tx.titolPanell}</h3>
        <p>{tx.resumPanell}</p>
      </header>
      <section ref={adoptaEstilsAdminTaxonomia} className="sdp-admin-taxonomia__panel">
        <div className="sdp-safata-lssi__barra">
          <div className="sdp-safata-lssi__filtres" role="group" aria-label={tx.grupFiltresAria}>
            {ESTATS_DENUNCIA_MODERACIO.map((f) => (
              <Boto key={f} varietat={estat === f ? 'primari' : 'secundari'} className="sdp-safata-lssi__boto"
                aria-pressed={estat === f} onClick={() => setEstat(f)}>
                {etiquetaFiltreModeracio(f, tx)}
              </Boto>
            ))}
          </div>
          <Boto varietat="secundari" className="sdp-safata-lssi__boto" disabled={carregant} onClick={() => refresca()}>
            {carregant ? tx.carregant : tx.botoRefresca}
          </Boto>
        </div>
        {avis ? <Alerta to={avis[0]}><p data-testid={`avis-safata-moderacio-${resultat.estat}`}>{tx[avis[1]]}</p></Alerta> : null}
        <div aria-live="polite">
          {resultat.estat === 'llest' && !carregant && resultat.files.length === 0 ? <p role="status">{tx.buit}</p> : null}
          {resultat.files.length > 0 ? (
            <ul className="sdp-safata-lssi__llista" aria-label={tx.titolPanell}>
              {resultat.files.map((f) => {
                const tard = f.estat === 'pendent' && instant - Date.parse(f.creatAl) > DIA_MS;
                return (
                  <li key={f.id} className="sdp-safata-lssi__fitxa" data-testid={`fitxa-denuncia-moderacio-${f.id}`}>
                    <div className="sdp-safata-lssi__fitxa-cap">
                      <h4 className="sdp-safata-lssi__fitxa-titol">
                        {etiquetaTipusDenuncia(f.objecteTipus, tx)} · {etiquetaMotiuDenuncia(f.motiu, null, txLssi)}
                      </h4>
                      {tard ? <Insignia to="avis">{tx.mesDe24h}</Insignia> : null}
                    </div>
                    <div className="sdp-safata-lssi__metadades">
                      <p className="sdp-safata-lssi__dada"><strong>{tx.campObjecte}:</strong> <code>{f.objecteId}</code></p>
                      {f.autorId ? <p className="sdp-safata-lssi__dada"><strong>{tx.campAutoria}:</strong> <code>{`${f.autorTipus}:${f.autorId}`}</code></p> : null}
                      {f.filId ? <p className="sdp-safata-lssi__dada"><strong>{tx.campConversa}:</strong> <code>{f.filId}</code></p> : null}
                      <p className="sdp-safata-lssi__dada"><strong>{tx.campData}:</strong> <time dateTime={f.creatAl}>{f.creatAl}</time></p>
                    </div>
                    <p className="sdp-safata-lssi__detall"><strong>{tx.campDetall}:</strong> {f.detall || tx.senseDetall}</p>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export default SafataDenunciesModeracio;
