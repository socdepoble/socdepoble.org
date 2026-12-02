/**
 * BarraTaronja.jsx — La barra taronja d'autoria i data: el component pare.
 *
 * T51 (ordre del Mestre, 260928) · Extreta de PageFrame (fase B1 de T52): la
 * pinten PageFrame (totes les pàgines, lectura i editor) i els espècimens del
 * catàleg, que abans en feien còpies a mà. Graella de tres columnes (com la
 * blava de T37; components.css, @layer components):
 *   autoria · espai central (EmoticonaBarra) · accions i data.
 *
 * CONTRACTE
 *   authorName · authorLocation · authorAvatar (ruta crua: es resol i es
 *     valida ací; si no és segura, el cercle de reserva) · authorHref (amb
 *     ruta segura, avatar i nom enllacen al perfil; T4) · LinkComponent ·
 *   emoticona (camp CRU del document) · onObriEmoticona (amb ell, l'espai
 *     central és el botó d'emoticona; sense, lectura) ·
 *   barActions (node: les accions de la dreta; mana sobre la data per defecte,
 *     i qui el passa hi posa la seua pastilla) ·
 *   time · date · dateTime · onDateTime (la pastilla per defecte,
 *     DateTimeControl; sense cap dada no es pinta: la data de LECTURA la
 *     posa cada pàgina, T51b) · etiquetaData (el nom accessible de la
 *     pastilla; sense, el de DateTimeControl) · etiqueta (nom de la regió)
 *
 * Ordre del Mestre, 261001 (tasca 4) · En LECTURA la UniversalPage hi passa
 * el clic que porta al Calendari en el mes de la pastilla, i `etiquetaData`
 * ho diu en l'ordre en què es llig: «10:30 24/09/26 · Obri el calendari
 * d’eixe mes»
 * (barres/pastillaCalendari.js). La barra no toca el router: el clic li
 * arriba fet, com l'enllaç de l'autoria (LinkComponent).
 *
 * T6 (ordre del Mestre, 261004) · La ruta de l'autoria passa per la mateixa
 * regla que la boina de la targeta (rutaDAutorSegura, W4-07): un camí de
 * l'app enllaça també a l'app nativa (capacitor://localhost), on isSafeUrl
 * el deixava sense enllaç. Una adreça absoluta, per isSafeUrl com sempre.
 *
 * Ordre del Mestre, 261004 (prompt 261004_0515; privacitat) · L'avatar no
 * envia cap Referer (referrerPolicy="no-referrer"): el detall del Lector hi
 * pot passar el logo d'una font de fora sense dir-li qui el llig. Un atribut,
 * cap píxel.
 *
 * Ordre del Mestre, 14-10-2026 (prompt 261014_2015, punt 4; decisió de les
 * 21:20): la referència opaca d'una pujada ('sdp-media://') es resol pel port
 * amb useResolvedAsset abans de passar per fontSegura; mentre es resol, o si
 * no es pot, la silueta honesta, mai la referència crua. Ací el filtre és
 * resolveAsset i isSafeAsset (la barra no usa fontSegura): rep la URL que
 * torna el port, mai la referència. Derogat EN PART el contracte d'authorAvatar
 * («ruta crua: es resol i es valida ací»): una 'sdp-media://…' ja no passa per
 * resolveAsset, que la convertia en '/sdp-media://…', un camí del mateix
 * origen que isSafeAsset deixava passar (una imatge trencada demanada al
 * nostre servidor), sinó pel port. Si el port torna encara la referència o
 * res, o la capacitat 'mitjans' no hi és, el cercle de reserva. La resta de
 * fonts, el camí de sempre (Llei del Píxel).
 * Revisió adversarial, 14-10-2026 · La referència es demana al port amb
 * l'esquema en minúscules i sense espais (refDelPort, el mateix que a
 * PaginaApp i UniversalCard): useResolvedAsset només reconeix 'sdp-media://'
 * escrit així, i un 'SDP-MEDIA://…' tornava '/SDP-MEDIA://…' del resolutor de
 * camins i es pintava.
 *
 * T7 · P1-22 (261101) · Sense `etiqueta`, el nom de la regió és «Autoria i
 * data» en la llengua de la interfície (TEXTOS_BARRA.autoria); fora de l'app,
 * o en valencià, el de sempre. Una `etiqueta` explícita mana, com abans.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Square, UserRound, Volume2 } from 'lucide-react';
import { resolveAsset } from '../../../config/assetResolver';
import { useResolvedAsset } from '../../../hooks/useResolvedAsset.js';
import { esMitjaOpac } from '../../../utils/mitjaOpac.js';
import { DateTimeControl } from '../../PedraSeca/atoms/controls.jsx';
import { tradueix, useTraductorOpcional } from '../../PedraSeca/hooks/useTraductorOpcional.js';
import { isSafeAsset, rutaDAutorSegura } from '../UniversalUtils';
import { EmoticonaBarra } from '../EmoticonaBarra.jsx';
import { emoticonaDeBarra } from '../../../utils/emoji.js';
import { TEXTOS_BARRA } from './textosBarres.js';
import { AvatarCompostPublicadors } from './AvatarCompostPublicadors.jsx';
import { resolPublicadorsRegistrats, resumPoblesPublicadors } from './publicadorsBarraTaronja.js';

/** El text de la pastilla de veu: el nom propi de la IAIA, sense traduir (translate="no"). */
const TEXT_PASTILLA_VEU = 'IAIA';
const AMPLE_COMPACTA_VEU = 367;
const AMPLE_CENTRE_VEU = 1024;

function calculaModeVeu(ample) {
  if (!(ample > 0)) return 'centre';
  if (ample <= AMPLE_COMPACTA_VEU) return 'compacta-accions';
  if (ample < AMPLE_CENTRE_VEU) return 'pastilla-accions';
  return 'centre';
}

/* Ordre del Mestre, 14-10-2026 (prompt 261014_2015, punt 4) · El que es
   demana al port: només una referència opaca, sense espais i amb l'esquema
   en minúscules (vegeu la capçalera). Qualsevol altra font, '': el ganxo no
   fa res. */
const refDelPort = (src) => (esMitjaOpac(src) ? src.trim().replace(/^sdp-media:/i, 'sdp-media:') : '');

/* Gauntlet v1.2.30 KUI-05 · El focus s'ha perdut: ningú no el té (<body> o res). Dins de l'arrel d'ombra de
   l'encastat WP, activeElement és null també quan el focus és en un control de la pàgina amfitriona: llavors mana
   el del document, i un control d'allà no es toca. */
function focusPerdut(node) {
  const doc = node.ownerDocument;
  const actiu = node.getRootNode().activeElement || doc.activeElement;
  return !actiu || actiu === doc.body;
}

export function BarraTaronja({
  authorName, authorLocation, authorAvatar, authorHref = null, LinkComponent = 'a',
  publicadorsRegistrats = null,
  emoticona = '', onObriEmoticona = null,
  barActions = null,
  time, date, dateTime, onDateTime, etiquetaData,
  etiqueta,
  /* Fase D (261020, tasca 2) · El ⋮ «Més opcions» (Moderacio.jsx), dins de
     .bar-actions i darrere del que ja hi havia. Null, el DOM de sempre. */
  accioModeracio = null,
  /* Ronda 2 KIT_G3 · Pastilla universal «Escolta la IAIA» integrada a la barra
     taronja (centrada en >367px, icona compacta dins .bar-actions en <=367px). */
  accioVeu = null,
}) {
  const publicadors = resolPublicadorsRegistrats(publicadorsRegistrats);
  const esComposta = Array.isArray(publicadors) && publicadors.length >= 2;
  const actorUnic = Array.isArray(publicadors) && publicadors.length === 1 ? publicadors[0] : null;

  const nomEfectiu = actorUnic ? actorUnic.name : authorName;
  const pobleEfectiu = actorUnic ? (actorUnic.town || authorLocation) : authorLocation;
  const avatarCru = actorUnic ? actorUnic.avatarUrl : authorAvatar;
  const hrefCru = actorUnic ? actorUnic.href : authorHref;

  /* El ganxo es crida sempre, el primer: sense referència opaca rep '' i no fa res. */
  const avatarDelPort = useResolvedAsset(refDelPort(avatarCru));
  const fontAvatar = esMitjaOpac(avatarCru) ? avatarDelPort : avatarCru;
  const resolt = typeof fontAvatar === 'string' && fontAvatar && !esMitjaOpac(fontAvatar) ? resolveAsset(fontAvatar) : null;
  const avatar = isSafeAsset(resolt) ? resolt : null;
  const href = rutaDAutorSegura(hrefCru);
  const Autor = href ? (LinkComponent === 'a' ? 'a' : LinkComponent) : 'div';
  const propsAutor = href ? (LinkComponent === 'a' ? { href } : { to: href }) : {};

  const barraRef = useRef(null);
  const [modeVeu, setModeVeu] = useState('centre');
  const mostraVeu = Boolean(accioVeu) && typeof onObriEmoticona !== 'function';
  /* Gauntlet v1.2.30 KUI-05 · En creuar 1024 px la pastilla canvia de pare (centre ↔ .bar-actions) i es remunta.
     Cada avís apunta el botó que tenia el focus i el mode de destí; el commit que el porta buida l'apunt i, si el
     botó vell ja no hi és i el focus s'ha perdut, el botó nou el reprén abans de pintar (WCAG 2.4.3). */
  const focusVeuEnCreuar = useRef(null);

  useLayoutEffect(() => {
    const node = barraRef.current;
    if (!mostraVeu || !node) return;
    const ample = node.getBoundingClientRect?.().width || node.offsetWidth || 0;
    if (ample > 0) setModeVeu(calculaModeVeu(ample));
  }, [mostraVeu]);

  useEffect(() => {
    const node = barraRef.current;
    if (!mostraVeu || !node || typeof ResizeObserver !== 'function') return undefined;
    const obs = new ResizeObserver((entrades) => {
      /* Costura v1.2.30 · Un observador pot avisar sense entrades (proves i alguns polyfills): es mesura el node. */
      const entry = Array.isArray(entrades) ? entrades[0] : undefined;
      const ample = entry?.borderBoxSize?.[0]?.inlineSize
        || node.offsetWidth
        || node.getBoundingClientRect?.().width
        || entry?.contentRect?.width
        || 0;
      if (!(ample > 0)) return;
      const nouMode = calculaModeVeu(ample);
      const boto = node.querySelector('.sdp-boto-veu-barra');
      focusVeuEnCreuar.current = boto && boto === node.getRootNode().activeElement ? { boto, mode: nouMode } : null;
      setModeVeu(nouMode);
    });
    obs.observe(node);
    return () => obs.disconnect();
  }, [mostraVeu]);

  const veuEnAccions = mostraVeu && modeVeu !== 'centre';
  const veuCompacta = modeVeu === 'compacta-accions';
  const veuAlCentre = mostraVeu && modeVeu === 'centre';

  useLayoutEffect(() => {
    const apunt = focusVeuEnCreuar.current;
    if (!apunt || apunt.mode !== modeVeu) return;
    focusVeuEnCreuar.current = null;
    // El botó no s'ha remuntat (1100 → 340 → 1100 o 768 ↔ 340 en .bar-actions): no hi ha res a tornar.
    if (apunt.boto.isConnected) return;
    const node = barraRef.current;
    const nou = node?.querySelector('.sdp-boto-veu-barra');
    // Només si el focus s'ha perdut amb el botó vell: mai no es pren a un altre control.
    if (nou && focusPerdut(node)) nou.focus({ preventScroll: true });
  });

  /* Correcció de l'Onada 6 (QA visual, 375px: «Gent de la Torre» i «La
     Torre de les Maçanes» es tallaven a 100px amb 100px lliures fins a la
     data) · En lectura sense emoticona l'espai central és buit i no hi ha
     res a centrar: la barra ho diu amb data-centre="buit" i l'autoria pot
     ocupar l'ample que deixa la data (components.css). Amb emoticona, edició
     o veu centrada (>= 1024px), la graella de T51 de sempre. */
  const { mostra } = emoticonaDeBarra({ mode: typeof onObriEmoticona === 'function' ? 'edicio' : 'lectura', icon: emoticona });
  const centreBuit = mostra !== 'boto' && mostra !== 'glif' && !veuAlCentre;
  /* T7 · P1-22 · El nom de la regió: l'explícit, o el de la interfície. */
  const t = useTraductorOpcional();
  const nomRegio = etiqueta === undefined ? tradueix(t, TEXTOS_BARRA.autoria) : etiqueta;

  const EnllacIntern = LinkComponent === 'a' ? 'a' : LinkComponent;
  const propsEnllac = (desti) => (LinkComponent === 'a' ? { href: desti } : { to: desti });
  const poblesCompostos = esComposta ? resumPoblesPublicadors(publicadors, authorLocation) : [];
  const etiquetaGrupCopub = esComposta ? tradueix(t, TEXTOS_BARRA.copublicadors) : '';
  const etiquetaAvatarPrincipal = esComposta
    ? tradueix(t, TEXTOS_BARRA.avatarCompost).replace('{nom}', publicadors[0].name)
    : '';

  /* Costura v1.2.30 (WCAG 2.5.3, nom en l'etiqueta) · Amb la pastilla visible, el nom accessible comença pel text
     que es veu («IAIA») i després diu l'acció; en la icona compacta (<= 367px), només l'acció. */
  const IconaVeu = accioVeu?.parlant ? Square : Volume2;
  const botoVeu = mostraVeu ? (
    <button
      ref={accioVeu.ref}
      type="button"
      className={veuCompacta ? 'sdp-boto-veu-barra sdp-boto-veu-barra--compacta' : 'sdp-boto-veu-barra'}
      aria-label={veuCompacta ? accioVeu.etiqueta : `${TEXT_PASTILLA_VEU} · ${accioVeu.etiqueta}`}
      aria-pressed={Boolean(accioVeu.oberta)}
      data-parlant={accioVeu.parlant ? 'true' : 'false'}
      translate="no"
      data-sdp-no-locutar=""
      onClick={accioVeu.onPrem}
    >
      <IconaVeu size={accioVeu.parlant ? 18 : 20} className="icon" aria-hidden="true" focusable="false" />
      <span className="sdp-boto-veu-barra__text">{TEXT_PASTILLA_VEU}</span>
    </button>
  ) : null;

  return (
    <section
      ref={barraRef}
      className="bar-orange"
      aria-label={nomRegio}
      data-centre={centreBuit ? 'buit' : undefined}
      data-copublicacio={esComposta ? 'composta' : undefined}
      data-veu={mostraVeu ? (veuEnAccions ? 'accions' : 'centre') : undefined}
    >
      {esComposta ? (
        <div className="sp-card-author sp-card-author--compost" data-publicadors-count={publicadors.length}>
          <EnllacIntern
            className="sdp-avatar-compost-link"
            aria-label={etiquetaAvatarPrincipal}
            {...propsEnllac(publicadors[0].href)}
          >
            <AvatarCompostPublicadors publicadors={publicadors} />
          </EnllacIntern>
          <div className="sp-card-author-info sp-card-author-info--compost">
            <div className="sdp-copublicadors-llista" role="group" aria-label={etiquetaGrupCopub}>
              {publicadors.map((actor, index) => (
                <span key={actor.id || `${actor.href}-${index}`} className="sdp-copublicador-item">
                  {index > 0 ? (
                    <span className="sdp-copublicador-sep" aria-hidden="true">·</span>
                  ) : null}
                  <EnllacIntern
                    className="sp-card-author-name sp-card-author-link sdp-copublicador-link"
                    {...propsEnllac(actor.href)}
                  >
                    {actor.name}
                  </EnllacIntern>
                </span>
              ))}
            </div>
            {poblesCompostos.length > 0 ? (
              <div className="sp-card-author-location sdp-copublicadors-pobles">
                {poblesCompostos.join(' · ')}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <Autor className={href ? 'sp-card-author sp-card-author-link' : 'sp-card-author'} {...propsAutor}>
          {avatar ? (
            <img
              className="sp-card-avatar"
              src={avatar}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              width="48"
              height="48"
              onError={(e) => {
                e.currentTarget.classList.add('sp-card-avatar--amagat');
                e.currentTarget.nextSibling?.classList.remove('sp-card-avatar--amagat');
              }}
            />
          ) : null}
          <div
            className={['sp-card-avatar', 'sp-card-avatar--fallback', avatar && 'sp-card-avatar--amagat'].filter(Boolean).join(' ')}
            aria-hidden="true"
          >
            <UserRound size={24} aria-hidden="true" focusable="false" />
          </div>
          <div className="sp-card-author-info">
            <div className="sp-card-author-name">{nomEfectiu}</div>
            <div className="sp-card-author-location">{pobleEfectiu}</div>
          </div>
        </Autor>
      )}
      {veuAlCentre ? (
        <div className="sdp-barra-taronja__centre" data-mixt={mostra === 'glif' ? 'si' : undefined}>
          {mostra === 'glif' ? <EmoticonaBarra emoticona={emoticona} onObri={null} /> : null}
          {botoVeu}
        </div>
      ) : (
        <EmoticonaBarra emoticona={emoticona} onObri={onObriEmoticona} />
      )}
      <div className="bar-actions">
        {veuEnAccions ? botoVeu : null}
        {barActions ? barActions : ((time || date || dateTime)
          ? <DateTimeControl time={time} date={date} dateTime={dateTime} label={etiquetaData} onClick={onDateTime} />
          : null)}
        {accioModeracio}
      </div>
    </section>
  );
}

export default BarraTaronja;
