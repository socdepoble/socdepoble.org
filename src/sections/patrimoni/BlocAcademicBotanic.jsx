import { useRef } from 'react';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssFitxaBotanica from '../../css/diferit-fitxa-botanica-pedra-seca.css?inline';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

function urlOficialSegura(url) {
  if (typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Bloc acadèmic reutilitzable per a fitxes botàniques (Herbari 117 + Banc de Llavors),
 * alineat amb l'esquema canònic `herbari_estudi_v2.schema.json`:
 * - Taxonomia verificada (GBIF/POWO), descripció botànica rigorosa, ecologia i usos documentats.
 * - Transparència de contradiccions i dubtes oberts.
 * - Bibliografia universitària oficial verificada (enllaços https validats).
 * - Segell d'Auditoria Multi-IA quan l'estudi el porta (`segell_auditoria_ia`).
 * D2 (integració CL27-3, K3/K10/K21) · Un estudi o un segell només es pinten quan hi ha estudi de veritat: sense
 * estudi, amb un estudi sense cap bloc que pintar o amb només el segell, el component no pinta res, i el segell
 * no ix mai si l'estudi no el porta. Cap afirmació de verificació sobre una fitxa sense estudi.
 */
export default function BlocAcademicBotanic({
  estudi = null,
  llengua = 'ca',
  titolElement: Titol = 'h3',
  subtitolElement: Subtitol = 'h4',
}) {
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'fitxa-botanica-pedra-seca', cssFitxaBotanica);

  if (!estudi || typeof estudi !== 'object') return null;

  const tx = textosFitxaBotanica(llengua);
  const tax = estudi?.taxonomia_verificada || estudi?.identificacio_botanica || null;
  const desc = estudi?.descripcio_botanica_rigorosa || null;
  const eco = estudi?.ecologia_i_distribucio || null;
  const etno = estudi?.etnobotanica_i_usos_contrastats || estudi?.etnobotanica_i_usos || null;
  const usos = Array.isArray(etno?.usos_tradicionals_documentats)
    ? etno.usos_tradicionals_documentats.filter(Boolean)
    : [];
  const bibliografiaBruta = Array.isArray(estudi?.bibliografia_universitaria)
    ? estudi.bibliografia_universitaria
    : (Array.isArray(estudi?.bibliografia_verificada) ? estudi.bibliografia_verificada : []);
  const bibliografia = bibliografiaBruta.filter((b) => b && (b.cita_apa || b.titol || b.url_oficial || b.url));
  const contradiccions = Array.isArray(estudi?.contradiccions_i_dubtes_oberts)
    ? estudi.contradiccions_i_dubtes_oberts.filter(Boolean)
    : [];

  const gbifKey = Number.isInteger(tax?.gbif_usage_key) ? tax.gbif_usage_key : null;
  const gbifHref = urlOficialSegura(tax?.gbif_url) || (gbifKey ? `https://www.gbif.org/species/${gbifKey}` : '');
  const powoHref = urlOficialSegura(tax?.powo_url);
  const segell = estudi.segell_auditoria_ia || estudi.segell_auditoria || null;
  const estatRevisio = segell?.estat_revisio || segell?.estat || 'pendent_revisio_humana';
  // K25-ARB-BOT-01 · Tancat per defecte: la variant verificada només per als dos estats que descriuen els seus textos
  // (segellEstatRevisio); qualsevol altre, com les revisions parcials de l'Herbari (…_pendent_notebooklm) i del Banc
  // de Llavors (…_pendent_verificacio…), pinta la variant en revisió.
  const revisioEnCurs = estatRevisio !== 'revisat_huma' && estatRevisio !== 'pendent_revisio_humana';
  const titolAcademic = revisioEnCurs ? tx.academicTitolPendent : tx.academicTitol;
  const paragsMorfologia = desc
    ? [desc.port_i_habit, desc.fulles, desc.flors_i_floracio, desc.fruit_i_llavor, desc.identificacio_diferencial].filter(Boolean)
    : (estudi?.descripcio_morfologica?.resum_ca ? [estudi.descripcio_morfologica.resum_ca] : []);
  const paragsEcologia = eco
    ? [eco.ambit_geografic_sdp, eco.habitat || eco.habitat_i_terreny, eco.altitud_i_sol].filter(Boolean)
    : [];

  const teUsos = usos.length > 0 || Boolean(etno?.evidencia_farmacologica_o_alimentaria || etno?.nota_de_prudencia);
  const teContingut = Boolean(tax?.nom_cientific_acceptat) || paragsMorfologia.length > 0 || paragsEcologia.length > 0
    || teUsos || contradiccions.length > 0 || bibliografia.length > 0;
  if (!teContingut) return null;

  return (
    <section ref={arrelRef} className="sdp-botanica-academic" aria-label={titolAcademic}>
      <>
          <Titol className="sdp-botanica-academic__subtitol">{titolAcademic}</Titol>

          {tax?.nom_cientific_acceptat ? (
            <div className="sdp-botanica-academic__bloc">
              <Subtitol className="sdp-botanica-academic__subtitol">{tx.identificacioTitol}</Subtitol>
              <p className="sdp-botanica-academic__text">
                <strong>{tx.nomAcceptat}:</strong>{' '}
                <i lang="la">{tax.nom_cientific_acceptat}</i>
                {tax.autoritat || tax.autoria_taxonomica ? ` ${tax.autoritat || tax.autoria_taxonomica}` : ''}
                {tax.familia ? ` · ${tx.familia}: ${tax.familia}` : ''}
                {gbifHref ? (
                  <>
                    {' · '}
                    <a href={gbifHref} target="_blank" rel="noopener noreferrer">
                      {gbifKey ? `${tx.gbifRegistre} #${gbifKey}` : tx.gbifRegistre}
                    </a>{' '}
                    {tx.finestraNova}
                  </>
                ) : null}
                {powoHref ? (
                  <>
                    {' · '}
                    <a href={powoHref} target="_blank" rel="noopener noreferrer">
                      POWO Kew
                    </a>{' '}
                    {tx.finestraNova}
                  </>
                ) : null}
              </p>
            </div>
          ) : null}

          {paragsMorfologia.length > 0 ? (
            <div className="sdp-botanica-academic__bloc">
              <Subtitol className="sdp-botanica-academic__subtitol">{tx.morfologiaTitol}</Subtitol>
              {paragsMorfologia.map((text, i) => (
                <p key={`morf-${i}`} className="sdp-botanica-academic__text" lang="ca">
                  {text}
                </p>
              ))}
            </div>
          ) : null}

          {paragsEcologia.length > 0 ? (
            <div className="sdp-botanica-academic__bloc">
              <Subtitol className="sdp-botanica-academic__subtitol">{tx.ecologiaTitol}</Subtitol>
              {paragsEcologia.map((text, i) => (
                <p key={`eco-${i}`} className="sdp-botanica-academic__text" lang="ca">
                  {text}
                </p>
              ))}
            </div>
          ) : null}

          {teUsos ? (
            <div className="sdp-botanica-academic__bloc">
              <Subtitol className="sdp-botanica-academic__subtitol">{tx.usosDocumentatsTitol}</Subtitol>
              {usos.length > 0 ? (
                <ul role="list" className="sdp-botanica-academic__llista" lang="ca">
                  {usos.map((us, i) => (
                    <li key={`us-doc-${i}`}>{us}</li>
                  ))}
                </ul>
              ) : null}
              {etno?.evidencia_farmacologica_o_alimentaria ? (
                <p className="sdp-botanica-academic__text" lang="ca">
                  {etno.evidencia_farmacologica_o_alimentaria}
                </p>
              ) : null}
              {etno?.nota_de_prudencia ? (
                <p className="sdp-botanica-academic__text">
                  <strong>{tx.prudenciaTitol}:</strong> <span lang="ca">{etno.nota_de_prudencia}</span>
                </p>
              ) : null}
            </div>
          ) : null}

          {contradiccions.length > 0 ? (
            <div className="sdp-botanica-academic__bloc sdp-botanica-academic__bloc--contradiccions">
              <Subtitol className="sdp-botanica-academic__subtitol">{tx.contradiccionsTitol}</Subtitol>
              <ul role="list" className="sdp-botanica-academic__llista" lang="ca">
                {contradiccions.map((nota, i) => (
                  <li key={`contra-${i}`}>{nota}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {bibliografia.length > 0 ? (
            <div className="sdp-botanica-academic__bloc">
              <Subtitol className="sdp-botanica-academic__subtitol">{revisioEnCurs ? tx.bibliografiaTitolPendent : tx.bibliografiaTitol}</Subtitol>
              <ul role="list" className="sdp-botanica-academic__llista">
                {bibliografia.map((ref, i) => {
                  const href = urlOficialSegura(ref.url_oficial || ref.url);
                  const textRef = ref.cita_apa || ref.titol || href;
                  return (
                    <li key={`bib-${i}`}>
                      {ref.font ? <strong>{ref.font}: </strong> : null}
                      {href ? (
                        <>
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {textRef}
                          </a>{' '}
                          {tx.finestraNova}
                        </>
                      ) : (
                        <span>{textRef}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
      </>

      {segell ? (
        <aside className="sdp-botanica-segell" aria-label={tx.segellTitol}>
          <p className="sdp-botanica-segell__titol">{tx.segellTitol}</p>
          <p className="sdp-botanica-segell__text">{revisioEnCurs ? tx.segellMultiIaPendent : tx.segellMultiIa}</p>
          <p className="sdp-botanica-segell__estat">{revisioEnCurs ? tx.segellPendentFinal : tx.segellEstatRevisio(estatRevisio)}</p>
        </aside>
      ) : null}
    </section>
  );
}
