import { useId, useMemo, useState } from 'react';
import { Link } from '../../app/contexts/RouterContext';
import { arbreTerritorial, rutaTerritorial } from './territoriDelPoble.js';
import {
  RUTA_XARXA_POBLES,
  dadesCamiTerritorial,
  fillsDirectesDePoble,
  poblesArrelDeComarca,
  rutaFitxaPoble,
  titolVisiblePoble,
} from './territoriDelPobleModel.js';

/* v1.2.28 · C4 · IDEA-404 · La cerca no distingix majúscules ni accents («alcala» troba «la Vall d'Alcalà»). */
const perCercar = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const casaAmb = (poble, consulta) => [titolVisiblePoble(poble), poble?.name, poble?.comarca, poble?.provincia]
  .some((camp) => perCercar(camp).includes(consulta));

/* Reutilitza la llista niada sdp-arbre de l'espècimen ArbreUniversal.
   v1.2.28 · C4 · IDEA-404 (ordre del Mestre, 261127_2236: «cercador àgil i navegació clara per províncies i
   comarques preparada per a escalar a ~80+ pobles») · Ja no és un botonet desplegable propi: el desplega la píndola
   «Xarxa de Pobles» de la barra secundària (SubnavigacioPoblesIGent). Dalt, el cercador (nom, comarca o
   província); sense consulta, l'arbre de sempre: Xarxa de Pobles → demarcació → comarca → poble → pedania, amb les
   demarcacions plegables (oberta d'eixida si només n'hi ha una amb pobles). */
export function ArbreTerritorial({ pobles, t, textos = {}, id }) {
  const [cerca, setCerca] = useState('');
  const idCerca = useId();
  const llista = useMemo(() => (Array.isArray(pobles) ? pobles : []), [pobles]);
  const arbre = useMemo(() => arbreTerritorial(llista), [llista]);
  const consulta = perCercar(cerca);
  const trobats = useMemo(() => (consulta
    ? llista.filter((poble) => casaAmb(poble, consulta))
      .sort((a, b) => String(titolVisiblePoble(a)).localeCompare(String(titolVisiblePoble(b)), 'ca'))
    : []), [llista, consulta]);
  const ambPobles = arbre.filter((provincia) => provincia.comarques.length > 0).length;
  const xarxa = textos.xarxa || t('section.pobles.xarxa', 'Xarxa de Pobles');
  const senseResultats = textos.senseResultats || t('section.pobles.noResults', 'Cap poble trobat.');
  /* v1.2.28 · C4 · Gauntlet (WCAG 4.1.3) · El recompte va a una regió viva que hi és des que s'obri el panell (una
     que naix plena sovint no s'anuncia) i que parla també quan hi ha resultats; sense consulta, callada. */
  const anunci = !consulta ? ''
    : trobats.length === 0 ? senseResultats
      : trobats.length === 1 ? (textos.unTrobat || '1 poble trobat.')
        : (textos.nTrobats || '{n} pobles trobats.').replace('{n}', String(trobats.length));
  return (
    <nav id={id} className="sdp-xarxa-pobles" aria-label={t('section.pobles.territori', 'Territori')}>
      <div className="sdp-xarxa-pobles__arbre">
        <div className="sdp-camp">
          <label className="sdp-camp__etiqueta" htmlFor={idCerca}>{textos.cerca || 'Cerca un poble'}</label>
          <input id={idCerca} className="sdp-control" type="search" autoComplete="off" value={cerca}
            onChange={(event) => setCerca(event.target.value)} />
        </div>
        <p role="status" className="sdp-nomes-lector">{anunci}</p>
        {consulta ? (trobats.length > 0 ? (
          <ul className="sdp-arbre">{trobats.map((poble) => (
            <li key={poble.id}><Link to={rutaFitxaPoble(poble.id)}>{titolVisiblePoble(poble)}</Link>{poble.comarca ? ` · ${poble.comarca}` : ''}</li>
          ))}</ul>
        ) : <p>{senseResultats}</p>) : (
          <ul className="sdp-arbre">
            <li><Link to={RUTA_XARXA_POBLES}>{xarxa}</Link>
              <ul>{arbre.map((provincia) => (
                <li key={provincia.id}><details open={ambPobles === 1 && provincia.comarques.length > 0}>
                  <summary>{t(`section.pobles.demarcacio.${provincia.id}`, provincia.etiqueta)}</summary>
                  <Link to={rutaTerritorial(provincia.id)}>{t('section.pobles.territori.veure', 'Veure els pobles')}</Link>
                  <ul>{provincia.comarques.map((comarca) => (
                    <li key={comarca.id}><Link to={rutaTerritorial(provincia.id, comarca.id)}>{comarca.nom}</Link>
                      <ul>{poblesArrelDeComarca(comarca.pobles).map((poble) => {
                        const fills = fillsDirectesDePoble(comarca.pobles, poble.id);
                        return (
                          <li key={poble.id}><Link to={rutaFitxaPoble(poble.id)}>{titolVisiblePoble(poble)}</Link>
                            {fills.length > 0 ? <ul>
                              {fills.map((fill) => (
                                <li key={fill.id}><Link to={rutaFitxaPoble(fill.id)}>{titolVisiblePoble(fill)}</Link></li>
                              ))}
                            </ul> : null}
                          </li>
                        );
                      })}</ul>
                    </li>
                  ))}</ul>
                </details></li>
              ))}</ul>
            </li>
          </ul>
        )}
      </div>
    </nav>
  );
}

export function CamiTerritorial({ poble, t }) {
  const { provincia, rutaProvincia, rutaComarca, rutaPare, titolActual } = dadesCamiTerritorial(poble);
  return (
    <nav aria-label={t('section.pobles.territori', 'Territori')}>
      <ol className="sdp-arbre">
        <li><Link to={RUTA_XARXA_POBLES}>{t('section.pobles.xarxa', 'Xarxa de Pobles')}</Link></li>
        {provincia ? <li><Link to={rutaProvincia}>{t(`section.pobles.demarcacio.${provincia.id}`, provincia.etiqueta)}</Link></li> : null}
        {poble.comarca ? <li><Link to={rutaComarca}>{poble.comarca}</Link></li> : null}
        {poble.parent_poble_id ? <li><Link to={rutaPare}>{poble.parent_poble_nom}</Link></li> : null}
        <li aria-current="page">{titolActual}</li>
      </ol>
    </nav>
  );
}
