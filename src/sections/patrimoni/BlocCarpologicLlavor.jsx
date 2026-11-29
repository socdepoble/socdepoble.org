import { useRef } from 'react';
import { Insignia } from '../../components/PedraSeca/atoms/Insignia.jsx';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssBancLlavorsFitxa from '../../css/diferit-banc-llavors-fitxa.css?inline';
import { netejaAutoriaExterna, normalitzaLlicenciaImatge } from '../../utils/atribucioImatgeSistema.js';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

function urlHttpsSegura(url, hostsPermesos = '') {
  if (typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    const llista = Array.isArray(hostsPermesos) ? hostsPermesos : (hostsPermesos ? [hostsPermesos] : []);
    if (
      llista.length > 0
      && !llista.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`))
    ) {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * BlocCarpologicLlavor.jsx — IDEA-418 Fase 2 + IDEA-456 (v1.2.29).
 *
 * Renderitza amb noblesa Pedra Seca 2.0 la fitxa carpològica verificada d'una
 * espècie del Banc de Llavors: naturalesa de la unitat de sembra, biometria,
 * superfície diagnòstica, conservació i aïllament reproductiu, fotografia de
 * referència verificada de Wikimedia Commons (o nota honesta si l'espècie és una
 * de les 4 amb captura monoespecífica pendent) i nota serena d'ús culinari.
 *
 * Complix al 100 % IDEA-456: zero icones d'alarma (⚠️, ☠️, 🚨) i zero quadres
 * vermells/grocs d'alerta agressiva. Adopta el full diferit 'banc-llavors-fitxa'
 * (Llei Dura V4 de tractor-vocabulari) també en muntatges autònoms o Shadow DOM.
 */
export default function BlocCarpologicLlavor({ carpologia, nom = '', llengua = 'ca', txBib }) {
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'banc-llavors-fitxa', cssBancLlavorsFitxa);

  if (!carpologia || typeof carpologia !== 'object') return null;

  const tx = textosFitxaBotanica(llengua);
  const nat = carpologia.naturalesa_propagul || {};
  const morf = carpologia.morfologia_carpologica || {};
  const cons = carpologia.conservacio_i_reproduccio || {};
  const seg = carpologia.seguretat_alimentaria || {};
  const fotos = Array.isArray(carpologia.fotos_llavor) ? carpologia.fotos_llavor : [];
  const fotoCrua = fotos[0] || null;
  const imgSegura = fotoCrua ? urlHttpsSegura(fotoCrua.url_imatge, ['upload.wikimedia.org', 'thumb.wikimedia.org']) : '';
  const llicenciaSegura = fotoCrua ? urlHttpsSegura(fotoCrua.llicencia_url, 'creativecommons.org') : '';
  const commonsSegura = fotoCrua ? urlHttpsSegura(fotoCrua.url_pagina_commons, 'commons.wikimedia.org') : '';
  const fotoPrincipal = fotoCrua && imgSegura && llicenciaSegura && commonsSegura
    ? (() => {
        const llicenciaNorm = normalitzaLlicenciaImatge(fotoCrua.llicencia);
        const llicenciaVisible = (llicenciaNorm === 'Domini públic' || /^public\s+domain$/i.test(llicenciaNorm))
          ? (tx.dominiPublic || llicenciaNorm)
          : llicenciaNorm;
        return {
          ...fotoCrua,
          autoria: netejaAutoriaExterna(fotoCrua.autoria),
          llicencia: llicenciaVisible,
          url_imatge: imgSegura,
          llicencia_url: llicenciaSegura,
          url_pagina_commons: commonsSegura,
        };
      })()
    : null;

  const trossosDimensions = [
    morf.llarg_mostrar ? { clau: 'llarg', etiqueta: tx.carpologiaLlarg, valor: morf.llarg_mostrar } : null,
    morf.ample_mostrar ? { clau: 'ample', etiqueta: tx.carpologiaAmple, valor: morf.ample_mostrar } : null,
    morf.gruix_mostrar ? { clau: 'gruix', etiqueta: tx.carpologiaGruix, valor: morf.gruix_mostrar } : null,
  ].filter(Boolean);
  const dimensions = trossosDimensions.map((d) => d.valor).join(' × ');
  const trossosPes = [
    morf.unitats_per_gram_mostrar ? { clau: 'densitat', etiqueta: tx.carpologiaDensitatCurt, valor: morf.unitats_per_gram_mostrar } : null,
    morf.pes_mil_unitats_mostrar ? { clau: 'pes1000', etiqueta: tx.carpologiaPesMilCurt, valor: morf.pes_mil_unitats_mostrar } : null,
  ].filter(Boolean);
  const pesIDensitat = [morf.pes_mil_unitats_mostrar, morf.unitats_per_gram_mostrar]
    .filter(Boolean)
    .join(' · ');
  const resumUsPlaner = seg.nivell_risc === 'baixa'
    ? tx.carpologiaUsRiscBaix
    : seg.nivell_risc === 'moderada_per_organ'
      ? tx.carpologiaUsRiscOrgan
      : (seg.nivell_llegible || '');
  const superficie = [morf.forma_geometrica, morf.color_superficie, morf.textura_i_superficie]
    .filter(Boolean)
    .join(' · ');
  const conservacio = [cons.comportament_llegible, cons.viabilitat_orientativa]
    .filter(Boolean)
    .join(' · ');
  const aillament = [cons.biologia_floral_llegible, cons.distancia_aillament_m]
    .filter(Boolean)
    .join(' · ');

  const ariaRegio = tx.carpologiaRegioAria(nom || carpologia.nom_valencia || carpologia.nom_cientific);
  const colCamp = txBib?.campCol || 'Camp';
  const colValor = txBib?.valorCol || 'Valor';

  return (
    <section
      ref={arrelRef}
      className="sdp-fitxa-didactica__bloc sdp-carpologia-llavor"
      aria-label={ariaRegio}
      data-codi-carpologia={carpologia.codi}
    >
      <h4>{tx.carpologiaTitol}</h4>

      {nat.nota_botanica_clara ? (
        <p className="sdp-carpologia-llavor__intro" lang="ca">{nat.nota_botanica_clara}</p>
      ) : null}

      {trossosDimensions.length > 0 || trossosPes.length > 0 || cons.viabilitat_orientativa ? (
        <div className="sdp-carpologia-llavor__cotes" role="group" aria-label={tx.carpologiaResumAria}>
          {trossosDimensions.length > 0 ? (
            <div className="sdp-carpologia-llavor__cota">
              <span className="sdp-carpologia-llavor__cota-titol">{tx.carpologiaCotaMida}</span>
              <div className="sdp-carpologia-llavor__cota-valors">
                {trossosDimensions.map((d) => (
                  <span key={d.clau} className="sdp-carpologia-llavor__xip-dada">
                    <strong>{d.etiqueta}:</strong> <span lang="ca">{d.valor}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {trossosPes.length > 0 ? (
            <div className="sdp-carpologia-llavor__cota">
              <span className="sdp-carpologia-llavor__cota-titol">{tx.carpologiaCotaPes}</span>
              <div className="sdp-carpologia-llavor__cota-valors">
                {trossosPes.map((p) => (
                  <span key={p.clau} className="sdp-carpologia-llavor__xip-dada">
                    <strong>{p.etiqueta}:</strong> <span lang="ca">{p.valor}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {cons.viabilitat_orientativa ? (
            <div className="sdp-carpologia-llavor__cota">
              <span className="sdp-carpologia-llavor__cota-titol">{tx.carpologiaCotaViabilitat}</span>
              <strong className="sdp-carpologia-llavor__cota-destacat" lang="ca">{cons.viabilitat_orientativa}</strong>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="sdp-taula-prosa" tabIndex={0}>
        <table>
          <caption className="sdp-sr-only">{ariaRegio}</caption>
          <thead>
            <tr>
              <th scope="col">{colCamp}</th>
              <th scope="col">{colValor}</th>
            </tr>
          </thead>
          <tbody>
            {nat.etiqueta_llegible ? (
              <tr>
                <th scope="row">{tx.carpologiaNaturalesa}</th>
                <td lang="ca">{nat.etiqueta_llegible}</td>
              </tr>
            ) : null}
            {morf.tipus_propagul ? (
              <tr>
                <th scope="row">{tx.carpologiaTipus}</th>
                <td lang="ca">{morf.tipus_propagul}</td>
              </tr>
            ) : null}
            {dimensions ? (
              <tr>
                <th scope="row">{tx.carpologiaDimensions}</th>
                <td>
                  {trossosDimensions.map((d, idx) => (
                    <span key={d.clau}>
                      {idx > 0 ? ' · ' : ''}
                      <strong>{d.etiqueta}:</strong> <span lang="ca">{d.valor}</span>
                    </span>
                  ))}
                </td>
              </tr>
            ) : null}
            {pesIDensitat ? (
              <tr>
                <th scope="row">{tx.carpologiaPesMil}</th>
                <td>
                  {trossosPes.map((p, idx) => (
                    <span key={p.clau}>
                      {idx > 0 ? ' · ' : ''}
                      <strong>{p.etiqueta}:</strong> <span lang="ca">{p.valor}</span>
                    </span>
                  ))}
                </td>
              </tr>
            ) : null}
            {superficie ? (
              <tr>
                <th scope="row">{tx.carpologiaSuperficie}</th>
                <td lang="ca">{superficie}</td>
              </tr>
            ) : null}
            {morf.hil_i_trets_diagnostics ? (
              <tr>
                <th scope="row">{tx.carpologiaTretsDiagnostics}</th>
                <td lang="ca">{morf.hil_i_trets_diagnostics}</td>
              </tr>
            ) : null}
            {conservacio ? (
              <tr>
                <th scope="row">{tx.carpologiaConservacio}</th>
                <td lang="ca">{conservacio}</td>
              </tr>
            ) : null}
            {aillament ? (
              <tr>
                <th scope="row">{tx.carpologiaBiologiaAillament}</th>
                <td lang="ca">{aillament}</td>
              </tr>
            ) : null}
            {cons.protocol_extraccio_i_assecat ? (
              <tr>
                <th scope="row">{tx.carpologiaExtraccio}</th>
                <td lang="ca">{cons.protocol_extraccio_i_assecat}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="sdp-carpologia-llavor__visual">
        <h5>{tx.carpologiaFotoTitol}</h5>
        {fotoPrincipal ? (
          <figure className="sdp-carpologia-llavor__figura">
            <img
              className="sdp-carpologia-llavor__img"
              src={fotoPrincipal.url_imatge}
              alt={`${nom || carpologia.nom_valencia} (${carpologia.nom_cientific})`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
            />
            <figcaption className="sdp-carpologia-llavor__peu">
              {fotoPrincipal.descripcio_visual_breu ? (
                <span lang="ca">{fotoPrincipal.descripcio_visual_breu} </span>
              ) : null}
              <span>
                {tx.autoria}: {fotoPrincipal.autoria} ·{' '}
                <a href={fotoPrincipal.llicencia_url} target="_blank" rel="noopener noreferrer">
                  {fotoPrincipal.llicencia}
                </a>{' '}
                {tx.finestraNova} ·{' '}
                <a href={fotoPrincipal.url_pagina_commons} target="_blank" rel="noopener noreferrer">
                  {tx.fontOriginal}
                </a>{' '}
                {tx.finestraNova}
              </span>
            </figcaption>
          </figure>
        ) : (
          <p className="sdp-carpologia-llavor__pendent">{tx.carpologiaFotoPendent}</p>
        )}
      </div>

      {seg.nota_us_culinari ? (
        <div className="sdp-carpologia-llavor__us-segur">
          <h5>{tx.carpologiaUsSegurTitol}</h5>
          <div className="sdp-carpologia-llavor__us-card">
            {resumUsPlaner ? (
              <div className="sdp-carpologia-llavor__us-resum">
                <Insignia to="neutre">{resumUsPlaner}</Insignia>
              </div>
            ) : null}
            <p className="sdp-carpologia-llavor__us-guia">{tx.carpologiaUsGuiaPlanera}</p>
            <p className="sdp-carpologia-llavor__us-detall" lang="ca">{seg.nota_us_culinari}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
