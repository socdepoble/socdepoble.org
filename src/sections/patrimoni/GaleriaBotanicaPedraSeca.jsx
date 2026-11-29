import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { resolveAsset } from '../../config/assetResolver.js';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssFitxaBotanica from '../../css/diferit-fitxa-botanica-pedra-seca.css?inline';
import { netejaAutoriaExterna, normalitzaLlicenciaImatge } from '../../utils/atribucioImatgeSistema.js';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

const ORDRE_VISTES = Object.freeze({
  habit: 0,
  flor_fulla: 1,
  fruit_llavor: 2,
  plantula_llavor: 3,
  lamina: 4,
  altre: 5,
});

function urlSegura(valor) {
  if (typeof valor !== 'string') return '';
  const net = valor.trim();
  if (!net) return '';
  if (net.startsWith('/') && !net.startsWith('//')) return net;
  try {
    const parsed = new URL(net);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/* D3 (integració CL27-3) · Les fotos de la galeria són miniatures: una ruta pròpia (`/…`, la còpia local o una
   làmina del Node 0) o una miniatura de Wikimedia Commons (upload.wikimedia.org/…/thumb/…). L'original de
   diversos MB (`url_original`) no entra mai en cap <img>, i cap altre host no hi entra. Cada candidat es valida
   abans de triar-lo: un `thumb_local` nu (el nom del fitxer, sense ruta) no descarta la miniatura de Commons. */
const HOSTS_MINIATURES_COMMONS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org']);
function urlMiniatura(valor) {
  const segura = urlSegura(valor);
  if (!segura || segura.startsWith('/')) return segura;
  const { hostname, pathname } = new URL(segura);
  return HOSTS_MINIATURES_COMMONS.has(hostname) && pathname.includes('/thumb/') ? segura : '';
}

function esSvg(valor, mime = '') {
  const m = String(mime || '').toLowerCase();
  if (m.includes('svg')) return true;
  const u = String(valor || '').toLowerCase().split('?')[0];
  return u.endsWith('.svg') || u.endsWith('.svgz');
}

function resolVista(valor) {
  const net = String(valor || '').toLowerCase().trim();
  if (net === 'habit' || net === 'flor_fulla' || net === 'fruit_llavor' || net === 'plantula_llavor' || net === 'lamina') return net;
  return 'altre';
}

/**
 * Normalitza en un únic vector net tant les fotografies verificades del Node 0
 * (format `marato_v1227_multiphotos_i_llavors_node0.py`) com les variants de
 * `laminesBotaniquesNode0`. Rebutja qualsevol element no aprovat, SVG, URL insegura o sense miniatura (D3): el zoom
 * mostra la mateixa miniatura, mai l'original.
 */
export function normalitzaFotosBotaniques({ fotos = null, lamina = null, nom = '', binomi = '', tx }) {
  const resultat = [];
  const vistUrls = new Set();

  const llistaFotos = Array.isArray(fotos) ? fotos : [];
  for (let i = 0; i < llistaFotos.length; i += 1) {
    const f = llistaFotos[i];
    if (!f || f.aprovada === false) continue;
    const srcPrincipal = urlMiniatura(f.thumb_local) || urlMiniatura(f.url_thumb_640) || urlMiniatura(f.src);
    const srcZoom = srcPrincipal;
    if (!srcPrincipal || esSvg(srcPrincipal, f.mime)) continue;
    if (vistUrls.has(srcPrincipal)) continue;
    vistUrls.add(srcPrincipal);

    const vista = resolVista(f.verificacio_visio?.vista || f.vista);
    const etiquetaVista = f.revisio_humana_pendent === true && vista === 'altre'
      ? tx.fotoCandidata
      : (vista === 'plantula_llavor' ? tx.vistaPlantulaLlavor : (tx.vistes[vista] || tx.vistes.altre));
    const urlOrigen = urlSegura(f.url_origen || f.url_original);
    const llicenciaUrl = urlSegura(f.llicencia_url);

    resultat.push({
      id: f.thumb_sha256 || f.file_title || `foto-${i}`,
      vista,
      etiquetaVista,
      src: srcPrincipal.startsWith('/') ? resolveAsset(srcPrincipal) : srcPrincipal,
      srcZoom: srcZoom.startsWith('/') ? resolveAsset(srcZoom) : srcZoom,
      width: Number.isFinite(f.width) && f.width > 0 ? f.width : undefined,
      height: Number.isFinite(f.height) && f.height > 0 ? f.height : undefined,
      titol: f.file_title || f.descripcio_commons || `${nom} · ${etiquetaVista}`,
      autoria: netejaAutoriaExterna(f.autoria),
      llicencia: normalitzaLlicenciaImatge(f.llicencia),
      llicenciaUrl,
      urlOrigen,
      esRecreacio: false,
      alt: `${nom}${binomi ? ` (${binomi})` : ''} · ${etiquetaVista}`,
    });
  }

  const variants = Array.isArray(lamina?.variants) ? lamina.variants : [];
  for (let i = 0; i < variants.length; i += 1) {
    const v = variants[i];
    if (!v) continue;
    const srcRaw = urlMiniatura(v.src);
    if (!srcRaw || esSvg(srcRaw)) continue;
    const srcResolt = srcRaw.startsWith('/') ? resolveAsset(srcRaw) : srcRaw;
    if (vistUrls.has(srcResolt)) continue;
    vistUrls.add(srcResolt);

    const etiquetaVista = v.etiqueta || tx.vistes.lamina;
    resultat.push({
      id: v.variant || `lamina-${i}`,
      vista: 'lamina',
      etiquetaVista,
      src: srcResolt,
      srcZoom: srcResolt,
      width: Number.isFinite(v.width) && v.width > 0 ? v.width : undefined,
      height: Number.isFinite(v.height) && v.height > 0 ? v.height : undefined,
      titol: v.titolImatge || etiquetaVista,
      autoria: netejaAutoriaExterna(v.autor),
      llicencia: normalitzaLlicenciaImatge(v.llicencia),
      llicenciaUrl: urlSegura(v.llicenciaUrl),
      urlOrigen: urlSegura(v.urlOrigen),
      esRecreacio: v.tipusImatge === 'recreacio-auditada',
      alt: `${nom}${binomi ? ` (${binomi})` : ''} · ${etiquetaVista}`,
    });
  }

  resultat.sort((a, b) => (ORDRE_VISTES[a.vista] ?? 9) - (ORDRE_VISTES[b.vista] ?? 9));
  return resultat;
}

/**
 * Galeria botànica multi-foto Pedra Seca reutilitzable (Herbari + Banc de Llavors).
 * - Swipe tàctil natiu amb CSS Scroll Snap (375 px) + fletxes i miniatures (>= 44x44 px).
 * - Zoom accessible amb `<dialog>` natiu (`showModal`, `closedby="any"` + fallback backdrop).
 * - Peu de foto amb vista, autoria i llicència CC verificada.
 * Integració CL27-3:
 * - D3 · Cada <img> porta referrerPolicy="no-referrer", loading="lazy" i decoding="async", i la del zoom no es
 *   pinta (ni es baixa) fins que s'obri el diàleg.
 * - K8 · Les diapositives no actives són inert i els seus enllaços i botons, tabIndex=-1: cap focus dins
 *   d'aria-hidden.
 * - K11 · Sense fotos, la regió es diu com el títol visible («Estudi morfològic de X»).
 * - K16 · Els rols del carrusel es tradueixen i el text visible del botó d'ampliar encapçala el seu nom accessible.
 * - K20 · La pista és un grup amb nom propi («Diapositives»); les fletxes no prenen Alt/Ctrl/Cmd i, premudes des
 *   d'un fill, tornen el focus a la pista perquè no quede dins d'una diapositiva inert.
 */
export default function GaleriaBotanicaPedraSeca({
  fotos = null,
  lamina = null,
  nom = '',
  binomi = '',
  llengua = 'ca',
  titolElement: Titol = 'h3',
}) {
  const arrelRef = useRef(null);
  const pistaRef = useRef(null);
  const dialegRef = useRef(null);
  const pointerDownForaRef = useRef(false);
  const zoomId = useId();
  useFullDiferit(arrelRef, 'fitxa-botanica-pedra-seca', cssFitxaBotanica);

  const tx = textosFitxaBotanica(llengua);
  const fotosPendents = Array.isArray(fotos) && fotos.some((foto) => foto?.revisio_humana_pendent === true);
  const imatges = useMemo(
    () => normalitzaFotosBotaniques({ fotos, lamina, nom, binomi, tx }),
    [fotos, lamina, nom, binomi, tx]
  );

  const [indexActiu, setIndexActiu] = useState(0);
  const [anunciViu, setAnunciViu] = useState('');
  const [zoomObert, setZoomObert] = useState(false);

  const indexSegur = imatges.length > 0 ? Math.min(indexActiu, imatges.length - 1) : 0;
  const fotoActiva = imatges[indexSegur] || null;

  useEffect(() => {
    setIndexActiu(0);
    setAnunciViu('');
    setZoomObert(false);
  }, [nom, binomi, imatges.length]);

  useEffect(() => {
    const dialeg = dialegRef.current;
    if (!dialeg) return;
    if (zoomObert) {
      if (!dialeg.open) {
        if (typeof dialeg.showModal === 'function') dialeg.showModal();
        else dialeg.setAttribute('open', '');
      }
    } else if (dialeg.open) {
      if (typeof dialeg.close === 'function') dialeg.close();
      else dialeg.removeAttribute('open');
    }
  }, [zoomObert]);

  if (!imatges.length && !lamina?.morfologiaDoctoralCa) return null;

  const vesA = (nouIndex, anuncia = true) => {
    if (!imatges.length) return;
    const segur = ((nouIndex % imatges.length) + imatges.length) % imatges.length;
    setIndexActiu(segur);
    if (anuncia) {
      setAnunciViu(tx.anunciCanvi(segur + 1, imatges.length, imatges[segur].etiquetaVista));
    }
    const pista = pistaRef.current;
    if (pista) {
      const diapositiva = pista.children[segur];
      if (diapositiva && typeof diapositiva.scrollIntoView === 'function') {
        diapositiva.scrollIntoView({ inline: 'center', block: 'nearest' });
      }
    }
  };

  const enScrollPista = () => {
    const pista = pistaRef.current;
    if (!pista || !pista.clientWidth || imatges.length <= 1) return;
    const calculat = Math.round(pista.scrollLeft / pista.clientWidth);
    if (calculat >= 0 && calculat < imatges.length && calculat !== indexSegur) {
      setIndexActiu(calculat);
    }
  };

  const esForaDelDialeg = (event) => {
    const dialeg = dialegRef.current;
    if (!dialeg) return false;
    const r = dialeg.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  };

  const titolSeccio = imatges.length ? (fotosPendents ? tx.galeriaCandidatesTitol : tx.galeriaTitol) : tx.galeriaMorfologia;
  const nomGaleria = fotosPendents ? `${tx.galeriaCandidatesTitol}: ${nom}` : tx.galeriaRegioAria(nom);

  return (
    <section
      ref={arrelRef}
      className="sdp-galeria-botanica"
      aria-roledescription={imatges.length > 1 ? tx.rolCarrusel : undefined}
      aria-label={imatges.length ? nomGaleria : tx.morfologiaRegioAria(nom)}
    >
      <div className="sdp-galeria-botanica__cap">
        <Titol className="sdp-galeria-botanica__titol">{titolSeccio}</Titol>
        {imatges.length > 0 ? (
          <span className="sdp-galeria-botanica__comptador">
            {tx.diapositivaDe(indexSegur + 1, imatges.length)}
          </span>
        ) : null}
      </div>

      {imatges.length > 0 && fotosPendents ? (
        <p className="sdp-galeria-botanica__morfologia">{tx.galeriaCandidatesNota}</p>
      ) : null}

      {imatges.length > 0 ? (
        <>
          <div className="sdp-galeria-botanica__escenari">
            <div
              ref={pistaRef}
              className="sdp-galeria-botanica__pista"
              onScroll={enScrollPista}
              tabIndex={0}
              role="group"
              aria-label={tx.diapositivesAria}
              onKeyDown={(e) => {
                /* K20-R61-01-02 · Alt, Ctrl i Cmd amb fletxa són del navegador (Alt+← és «Arrere»). */
                if (e.altKey || e.ctrlKey || e.metaKey || imatges.length <= 1) return;
                if (e.key === 'ArrowRight') { e.preventDefault(); vesA(indexSegur + 1); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); vesA(indexSegur - 1); }
                else return;
                /* Des d'un fill (botó «Amplia», enllaços del peu) el focus quedaria dins de la diapositiva que ara
                   es torna aria-hidden i inert: torna a la pista, que mai no ho és. */
                if (e.target !== e.currentTarget) pistaRef.current?.focus({ preventScroll: true });
              }}
            >
              {imatges.map((foto, i) => {
                const amagada = imatges.length > 1 && i !== indexSegur;
                const tabEnllac = amagada ? -1 : undefined;
                return (
                  <figure
                    key={foto.id}
                    className="sdp-galeria-botanica__diapositiva"
                    role="group"
                    aria-roledescription={tx.rolDiapositiva}
                    aria-label={tx.diapositivaDe(i + 1, imatges.length)}
                    aria-hidden={amagada ? 'true' : undefined}
                    inert={amagada ? 'true' : undefined}
                  >
                    <div className="sdp-galeria-botanica__marc">
                      <img
                        className="sdp-galeria-botanica__imatge"
                        src={foto.src}
                        width={foto.width}
                        height={foto.height}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        alt={foto.alt}
                      />
                      <button
                        type="button"
                        className="sdp-galeria-botanica__boto-zoom"
                        aria-label={`${tx.ampliarImatge}: ${foto.etiquetaVista}`}
                        tabIndex={i === indexSegur ? 0 : -1}
                        onClick={() => {
                          setIndexActiu(i);
                          setZoomObert(true);
                        }}
                      >
                        <span aria-hidden="true">🔍</span>
                        <span>{tx.zoomVisible}</span>
                      </button>
                    </div>
                    <figcaption className="sdp-galeria-botanica__peu">
                      <span className="sdp-galeria-botanica__vista-tag">
                        {foto.esRecreacio ? `${tx.recreacioAuditada} · ${foto.etiquetaVista}` : foto.etiquetaVista}
                      </span>
                      <p className="sdp-galeria-botanica__atribucio">
                        {foto.urlOrigen ? (
                          <a href={foto.urlOrigen} target="_blank" rel="noopener noreferrer" tabIndex={tabEnllac}>
                            {foto.titol}
                          </a>
                        ) : (
                          <span>{foto.titol}</span>
                        )}
                        {foto.autoria ? ` · ${tx.autoria}: ${foto.autoria}` : ''}
                        {foto.llicencia ? (
                          <>
                            {' · '}
                            {tx.llicencia}:{' '}
                            {foto.llicenciaUrl ? (
                              <a href={foto.llicenciaUrl} target="_blank" rel="noopener noreferrer" tabIndex={tabEnllac}>
                                {foto.llicencia}
                              </a>
                            ) : (
                              <span>{foto.llicencia}</span>
                            )}
                          </>
                        ) : null}
                      </p>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </div>

          {imatges.length > 1 ? (
            <div className="sdp-galeria-botanica__controls">
              <div className="sdp-galeria-botanica__nav">
                <button
                  type="button"
                  className="sdp-galeria-botanica__boto-nav"
                  aria-label={tx.anterior}
                  onClick={() => vesA(indexSegur - 1)}
                >
                  <span aria-hidden="true">←</span>
                  <span>{tx.anterior}</span>
                </button>
                <button
                  type="button"
                  className="sdp-galeria-botanica__boto-nav"
                  aria-label={tx.seguent}
                  onClick={() => vesA(indexSegur + 1)}
                >
                  <span>{tx.seguent}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <ul role="list" className="sdp-galeria-botanica__miniatures" aria-label={tx.miniaturesAria}>
                {imatges.map((foto, i) => (
                  <li key={`thumb-${foto.id}`}>
                    <button
                      type="button"
                      className="sdp-galeria-botanica__miniatura-boto"
                      aria-label={tx.seleccionaImatge(i + 1, foto.etiquetaVista)}
                      aria-current={i === indexSegur ? 'true' : undefined}
                      onClick={() => vesA(i)}
                    >
                      <img
                        className="sdp-galeria-botanica__miniatura-img"
                        src={foto.src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="sdp-sr-only" role="status" aria-live="polite">
            {anunciViu}
          </p>

          <dialog
            ref={dialegRef}
            className="sdp-galeria-zoom"
            aria-labelledby={zoomId}
            closedby="any"
            onClose={() => setZoomObert(false)}
            /* K13-IPAD-01 · El vel tanca al click dirigit al mateix <dialog>, com el Dialeg canònic: tancar-lo al
               pointerup deixava que el mousedown/click compatible del toc caiguera al control de davall. */
            onPointerDown={(e) => { pointerDownForaRef.current = e.target === dialegRef.current && esForaDelDialeg(e); }}
            onClick={(e) => {
              const fora = pointerDownForaRef.current && e.target === dialegRef.current && esForaDelDialeg(e);
              pointerDownForaRef.current = false;
              if (fora) setZoomObert(false);
            }}
          >
            {fotoActiva && zoomObert ? (
              <>
                <header className="sdp-galeria-zoom__cap">
                  <h3 id={zoomId} className="sdp-galeria-zoom__titol">
                    {tx.zoomTitol(nom, fotoActiva.etiquetaVista)}
                  </h3>
                  <button
                    type="button"
                    className="sdp-galeria-zoom__tancar"
                    aria-label={tx.tancarZoom}
                    onClick={() => setZoomObert(false)}
                  >
                    ✕
                  </button>
                </header>
                <div className="sdp-galeria-zoom__cos">
                  <img
                    className="sdp-galeria-zoom__img"
                    src={fotoActiva.srcZoom}
                    alt={fotoActiva.alt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                  <div className="sdp-galeria-zoom__peu">
                    <strong>{fotoActiva.etiquetaVista}</strong>
                    {fotoActiva.autoria ? ` · ${fotoActiva.autoria}` : ''}
                    {fotoActiva.llicencia ? ` · ${fotoActiva.llicencia}` : ''}
                  </div>
                </div>
              </>
            ) : null}
          </dialog>
        </>
      ) : null}

      {lamina?.morfologiaDoctoralCa ? (
        <p className="sdp-galeria-botanica__morfologia" lang="ca">
          {lamina.morfologiaDoctoralCa}
        </p>
      ) : null}
    </section>
  );
}
