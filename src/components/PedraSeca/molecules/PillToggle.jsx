import { Link } from '../../../app/contexts/RouterContext';

/**
 * PillToggle.jsx — selector de píndola canònic de Pedra Seca (260911).
 *
 * Patró blindat pel Mestre: una píndola amb N opcions, una sola activa.
 * Substituïx les còpies soltes de `.pill` + `.pill--active` (Mur, Multimedia,
 * Onboarding) i serà el selector [Universal Cards] [Vista Comprimida].
 *
 * Decisions que no s'han de desfer:
 *  · L'estat actiu es pinta des de `[aria-pressed="true"]`, no des d'una
 *    classe. Si algú lleva l'ARIA, l'opció deixa de semblar activa: la
 *    versió inaccessible no pot tindre bon aspecte. (`.pill--active` no tenia
 *    cap regla CSS: l'estat era invisible.)
 *  · Botons natius dins d'un `role="group"`: Tab + Espai/Retorn sense JS de
 *    teclat. No és `tablist` perquè no hi ha `tabpanel`.
 *  · `onCanvi` es crida sempre, també sobre l'opció ja activa: el consumidor
 *    decidix (el Mapa del Mur es plega tornant a polsar-lo).
 *  · Actiu = blau (--sdp-accio) amb text blanc (--sdp-sobre-accio). (El taronja
 *    passa a ser secundari, per petició del Mestre)
 *  · v1.2.28 · C4 · Gauntlet · Una opció pot ser un desplegable (`expanded`,
 *    booleà, i `controls`, l'id del que desplega): porta aria-expanded (i
 *    aria-controls quan és obert) en lloc d'aria-pressed, i l'estat obert es
 *    pinta igual, des de [aria-expanded="true"]. Sense `expanded`, el DOM de sempre.
 *  · v1.2.28 · C4 · Gauntlet · Una opció que porta a una altra pàgina (`href`)
 *    és un enllaç del mateix grup (<Link>, com la Botonera): es pot obrir en
 *    una pestanya nova i, si és l'activa, porta aria-current (`actual`, 'page'
 *    per defecte; 'true' per a la secció d'una subpàgina), que es pinta com el
 *    premut. onCanvi no es crida: navega l'enllaç. Sense `href`, el DOM de sempre.
 */
export function gestionaTeclaPindoles(e, vertical = false) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const { key, currentTarget, target } = e;
  const d = key === (vertical ? 'ArrowDown' : 'ArrowRight') ? 1 : key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
  if (!d && key !== 'Home' && key !== 'End') return;
  const items = [...currentTarget.querySelectorAll('a[href],button:not(:disabled)')];
  const i = items.indexOf(target);
  if (i < 0 || items.length < 2) return;
  e.preventDefault();
  const dest = items[key === 'Home' ? 0 : key === 'End' ? items.length - 1 : (i + d + items.length) % items.length];
  dest.focus();
  dest.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

export function PillToggle({
  opcions = [],
  valor,
  onCanvi,
  etiqueta,
  disabled = false,
  className = '',
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={['sdp-pindola', className].filter(Boolean).join(' ')}
      onKeyDown={gestionaTeclaPindoles}
    >
      {opcions.map((opcio) => {
        const contingut = (
          <>
            {opcio.icona ? <span className="sdp-pindola__icona" aria-hidden="true">{opcio.icona}</span> : null}
            {opcio.text}
          </>
        );
        if (typeof opcio.href === 'string' && opcio.href && !disabled) {
          return (
            <Link key={opcio.valor} to={opcio.href} className="sdp-pindola__opcio" aria-current={opcio.valor === valor ? (opcio.actual || 'page') : undefined}>
              {contingut}
            </Link>
          );
        }
        return (
          <button
            key={opcio.valor}
            type="button"
            disabled={disabled}
            className="sdp-pindola__opcio"
            {...(typeof opcio.expanded === 'boolean'
              ? { 'aria-expanded': opcio.expanded ? 'true' : 'false', 'aria-controls': opcio.expanded ? opcio.controls : undefined }
              : { 'aria-pressed': opcio.valor === valor ? 'true' : 'false' })}
            onClick={() => onCanvi?.(opcio.valor)}
          >
            {contingut}
          </button>
        );
      })}
    </div>
  );
}
