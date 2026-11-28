import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '../../app/contexts/RouterContext';
import { useUIStateOpcional } from '../../app/contexts/UIContext.jsx';
import { Accions, Alerta, AreaText, Boto, Camp, CampText, Fila, Pila, Selector } from '../../components/PedraSeca/index.js';
import { textosPatrimoniA11y } from './i18nPatrimoniA11y.js';
import { useAppAvaluada } from '../../apps/plataforma/PlataformaContext.jsx';
import { textDelMotiu } from '../../apps/plataforma/PortalApps.jsx';
import { carregaMercadona } from '../../data/menjarIBeure/mercadona.js';
import { candidatsCulturals, carregaConnexionsCulturals, creaEsborranyTrasllat, escandallRecepta, mesuraIngredient } from '../../data/menjarIBeure/horitzontal.js';
import { NOMS_ALERGENS } from '../../data/menjarIBeure/allergens.js';
import { carregaCatalegParroquia, catalegParroquiaDisponible } from '../../data/menjarIBeure/parroquia.js';
import { tarifesCompraParroquia } from '../../data/menjarIBeure/compresParroquia.js';
import { adaptaReceptaEditorial } from '../../data/menjarIBeure/receptaEditorial.js';
import { carregaReferenciaRebost, resolucioDeRecepta } from '../../data/menjarIBeure/rebostReferencia.js';
import { AIGUA_AIXETA, RACIONS_BASE_QUE_DINEM, escandallAutomatic } from '../../data/menjarIBeure/escandallAutomatic.js';
import { desaPreuPropi, llegeixPreusPropis, motiuSiNoEsPotDesarPreuPropi, oblidaPreuPropi } from '../../data/menjarIBeure/preusPropisRebost.js';
import EscandallAutomaticRecepta from './EscandallAutomaticRecepta.jsx';

const racionsValides = valor => Number.isSafeInteger(valor) && valor >= 1 && valor <= 10000;
const lligRacions = valor => valor === '' ? null : Number(valor);
const euros = (c) => c == null ? 'Pendent' : `${(c / 100).toFixed(2).replace('.', ',')} €`;
const unitats = ['g', 'kg', 'ml', 'cl', 'l', 'u'].map((valor) => ({ valor, etiqueta: valor }));
const MARQUES_GRAN_SUPERFICIE = new Set(['mercadona', 'hacendado', 'bosque verde', 'deliplus', 'compy']);
const PATRO_MARCA_GRAN_SUPERFICIE = /\b(?:Mercadona|Hacendado|Bosque Verde|Deliplus|Compy)\b/gi;
const marcaVisible = (marca) => {
  const neta = typeof marca === 'string' ? marca.trim() : '';
  return neta && !MARQUES_GRAN_SUPERFICIE.has(neta.toLocaleLowerCase('ca')) ? neta : '';
};
const nomProducteVisible = (nom) => (
  typeof nom === 'string'
    ? nom.replace(PATRO_MARCA_GRAN_SUPERFICIE, '').replace(/\s{2,}/g, ' ').trim()
    : ''
);

/** v1.2.28 · C6 · Els productes nous del Rebost (rebostReferencia.generated.js) amb la forma dels de botiga. */
function productesNousDelRebost(referencia) {
  return (referencia?.productes || []).filter((p) => p.nou && p.tipus !== 'estri').map((p) => ({
    id: p.id, nom: p.nom, marca: '', preuUnitari: p.preuUnitariCentims / 100, preuUnitariCentims: p.preuUnitariCentims,
    unitatPreuUnitari: p.unitatPreuUnitari, font: 'reb', tall: p.tall
  }));
}

/** v1.2.28 · C6 · L'aigua d'aixeta i els estris del llibre no van a la llista de la compra (les seleccions es
 * reindexen amb les línies que queden). Sense escandall automàtic, es trasllada la llista sencera com fins ara. */
function perALaCompra(recepta, opcions, automatic) {
  const fora = new Set((automatic?.linies || []).filter((l) => l.gratuita).map((l) => l.index));
  if (!fora.size || fora.size >= recepta.ingredients.length) return [recepta, opcions];
  const queden = recepta.ingredients.map((_, i) => i).filter((i) => !fora.has(i));
  const seleccions = Object.fromEntries(queden.map((i, j) => [j, opcions.seleccions[i]]).filter(([, s]) => s));
  return [{ ...recepta, ingredients: queden.map((i) => recepta.ingredients[i]) }, { ...opcions, seleccions }];
}

/** Onada R15 (P1-02) · L'entrada des de /receptes/:slug: la fitxa del llibre i la seua obra. L'adaptació per al
 * càlcul viatja amb el motor, en el tros diferit, i no al de la pàgina pública. */
export function MotorDeReceptaEditorial({ recepta, obra }) {
  const receptaDeTreball = useMemo(() => adaptaReceptaEditorial(recepta, obra), [recepta, obra]);
  return <MotorHoritzontalRecepta recepta={receptaDeTreball} />;
}

/** Optional working layer; the book record is never edited or persisted here. */
export default function MotorHoritzontalRecepta({ recepta }) {
  const navigate = useNavigate();
  const txPat = textosPatrimoniA11y(useUIStateOpcional()?.language || 'ca');
  const nevera = useAppAvaluada('nevera'), bar = useAppAvaluada('bar');
  const neveraDisponible = nevera?.estat === 'available', barDisponible = bar?.estat === 'available';
  const [ingredients, setIngredients] = useState(recepta.ingredients);
  const [textIngredients, setTextIngredients] = useState(recepta.ingredients.join('\n'));
  const receptaDeTreball = useMemo(() => ({ ...recepta, ingredients }), [recepta, ingredients]);
  const [productesBotiga, setProductesBotiga] = useState([]);
  const [cultura, setCultura] = useState(null);
  const [error, setError] = useState('');
  /* v1.2.28 · C6 (IDEA-410/411) · Cap camp obligatori: 4 racions per defecte (el llibre no les fixa) i escandall
     automàtic amb preus de referència des del primer moment. Les racions es poden canviar en un toc. */
  const [racions, setRacions] = useState(RACIONS_BASE_QUE_DINEM);
  const [racionsBase, setRacionsBase] = useState(RACIONS_BASE_QUE_DINEM);
  const [seleccions, setSeleccions] = useState({});
  const [cerca, setCerca] = useState('');
  const [compresParroquia, setCompresParroquia] = useState(null);
  const [referencia, setReferencia] = useState(null);
  const [sensereferencia, setSenseReferencia] = useState(false);
  const [preusPropis, setPreusPropis] = useState(() => llegeixPreusPropis());
  const [aiguaEmbotellada, setAiguaEmbotellada] = useState(false);
  useEffect(() => {
    let actiu = true;
    Promise.all([carregaMercadona(), carregaConnexionsCulturals()]).then(([cat, cult]) => {
      if (actiu) { setProductesBotiga(cat.productes); setCultura(cult); }
    }).catch(() => { if (actiu) setError('No s’han pogut carregar les fonts. Torna a obrir la recepta.'); });
    carregaReferenciaRebost().then((ref) => { if (actiu) setReferencia(ref); }).catch(() => { if (actiu) setSenseReferencia(true); });
    return () => { actiu = false; };
  }, []);
  /* v1.2.28 · C6 · El catàleg de rebost del selector: els productes de botiga i els productes nous del Rebost (oli,
     sal, conill, sèpia, botifarres…), sense els estris; tots amb el seu preu de referència orientatiu. */
  const productes = useMemo(() => [...productesBotiga, ...productesNousDelRebost(referencia)], [productesBotiga, referencia]);
  const racionsConfirmades = racionsValides(racions) && racionsValides(racionsBase);
  /* L'escandall automàtic només val per a la llista del llibre: si la persona la reescriu, queda el detallat. */
  const resolucio = ingredients === recepta.ingredients ? resolucioDeRecepta(referencia, recepta) : null;
  const automatic = useMemo(() => (resolucio && racionsConfirmades
    ? escandallAutomatic({ resolucio, productes: referencia.perId, racions, racionsBase, preusPropis, aiguaEmbotellada })
    : null), [resolucio, referencia, racions, racionsBase, preusPropis, aiguaEmbotellada, racionsConfirmades]);
  /* Gauntlet v1.2.28 · Mentre arriba el catàleg de referència, la llista del llibre encara no sap quines línies són
     aigua d'aixeta o estris: la compra espera (un instant) per a no traslladar-la sencera o filtrada segons quan es prem. */
  const esperantReferencia = Boolean(recepta.editorial) && ingredients === recepta.ingredients && !referencia && !sensereferencia;
  const canviaRacions = (valor) => { if (racionsValides(valor)) setRacions(valor); };
  const resultat = useMemo(() => racionsConfirmades ? escandallRecepta(receptaDeTreball, { racions, racionsBase, seleccions, productes, compresParroquia }) : null, [receptaDeTreball, racions, racionsBase, seleccions, productes, compresParroquia, racionsConfirmades]);
  const tarifes = useMemo(() => tarifesCompraParroquia(compresParroquia), [compresParroquia]);
  const connexions = useMemo(() => candidatsCulturals(ingredients, cultura || {}), [ingredients, cultura]);
  const actualitza = (index, camp, valor) => setSeleccions((prev) => ({ ...prev, [index]: { ...prev[index], [camp]: valor } }));
  const actualitzaOferta = (index, camp, valor) => setSeleccions((prev) => ({ ...prev, [index]: { ...prev[index], oferta: { ...prev[index]?.oferta, [camp]: valor } } }));
  const actualitzaCompra = (index, camp, valor) => setSeleccions((prev) => ({ ...prev, [index]: { ...prev[index], compraParroquia: { ...prev[index]?.compraParroquia, [camp]: valor } } }));
  const opcionsProductes = [{ valor: '', etiqueta: 'Tria el producte que utilitzaràs' }, { valor: 'oferta-local', etiqueta: 'Pressupost de La Torre, cooperativa o altre proveïdor' }, ...(catalegParroquiaDisponible() ? [{ valor: 'compra-parroquia', etiqueta: 'Compra històrica de La Parròquia' }] : []), ...productes.filter((p) => `${nomProducteVisible(p.nom)} ${marcaVisible(p.marca)}`.toLocaleLowerCase('ca').includes(cerca.toLocaleLowerCase('ca'))).map((p) => ({ valor: p.id, etiqueta: [nomProducteVisible(p.nom), marcaVisible(p.marca), `${p.preuUnitari} €/ ${p.unitatPreuUnitari}`].filter(Boolean).join(' · ') }))];
  return <section aria-label={txPat.escandallConnexionsReceptaAria}>
    <Pila gap={4}>
      <h3>Escandall de la recepta</h3>
      <p>Cost de compra domèstica amb impostos inclosos.{barDisponible && ' Per al marge empresarial utilitza els escandalls del Bar i confirma la base fiscal de la compra.'}</p>
      <Fila gap={2} align="end">
        <Boto aria-label={txPat.racioMenysAria} disabled={!racionsValides(racions - 1)} onClick={() => canviaRacions(racions - 1)}>−</Boto>
        <Camp etiqueta="Racions que vols preparar"><CampText tipus="number" min="1" max="10000" inputMode="numeric" value={racions ?? ''} onChange={(e) => setRacions(lligRacions(e.target.value))} /></Camp>
        <Boto aria-label={txPat.racioMesAria} disabled={!racionsValides((racions ?? 0) + 1)} onClick={() => canviaRacions((racions ?? 0) + 1)}>+</Boto>
      </Fila>
      {/* Gauntlet v1.2.28 · Amb una base no vàlida no es diu «Calculem sobre les 0 racions»: l'avís de davall nomena el camp. */}
      {racionsValides(racionsBase) && <p>{racionsBase === RACIONS_BASE_QUE_DINEM ? 'El llibre no fixa les racions: calculem sobre 4 racions per defecte.' : `Calculem sobre les ${racionsBase} racions que has indicat per a la recepta original; les quantitats estimades (~) són per a 4 racions.`}</p>}
      {error && <Alerta to="error">{error}</Alerta>}
      {automatic
        ? <EscandallAutomaticRecepta txPat={txPat} ingredients={ingredients} resultat={automatic} aiguaEmbotellada={aiguaEmbotellada} onAiguaEmbotellada={setAiguaEmbotellada}
            producteEmbotellat={referencia.perId.get(referencia.perId.get(AIGUA_AIXETA)?.alternativaEmbotelladaId) ?? null}
            preusPropis={preusPropis} onDesaPreu={(id, preu) => { const motiu = motiuSiNoEsPotDesarPreuPropi(id, preu); const nous = motiu ? null : desaPreuPropi(id, preu); if (nous) setPreusPropis(nous); return nous ? true : (motiu || false); }}
            onOblidaPreu={(id) => setPreusPropis(oblidaPreuPropi(id))} />
        : <p>{ingredients !== recepta.ingredients ? 'Has canviat la llista d’ingredients: el càlcul automàtic només val per a la del llibre; tria els productes a l’escandall detallat.'
          : sensereferencia ? 'Els preus de referència no estan disponibles ací: tria els productes a l’escandall detallat.'
            : !racionsValides(racions) ? 'Indica un nombre de racions d’1 a 10.000.'
              : !racionsValides(racionsBase) ? 'Revisa les racions de la recepta original a l’escandall detallat, davall: han de ser d’1 a 10.000.'
                : referencia ? 'Esta recepta no té càlcul automàtic: tria els productes a l’escandall detallat.' : 'Preparant els preus de referència…'}</p>}
      <details><summary>Escandall detallat: productes de botiga, pressupostos i minves</summary><Pila gap={4}>
      <p>Tria un producte per a cada ingredient, confirma la quantitat i indica la minva. Els preus del catàleg base són orientatius i servixen per a estimar la cistella a la botiga del teu poble.</p>
      <details><summary>Revisa o desglossa els ingredients</summary><Pila gap={3}>
        <p>Una línia per ingredient. Si el text original n’ajunta diversos, separa’ls i conserva les quantitats de la font. Canviar la llista descarta les seleccions de producte anteriors.</p>
        <Camp etiqueta="Ingredients de treball, un per línia"><AreaText value={textIngredients} maxLength={6000} onChange={(e) => setTextIngredients(e.target.value)} /></Camp>
        <Accions><Boto disabled={!textIngredients.trim()} onClick={() => { setIngredients(textIngredients.split('\n').map((x) => x.trim()).filter(Boolean)); setSeleccions({}); }}>Actualitza els ingredients</Boto></Accions>
      </Pila></details>
      <Camp etiqueta="Racions de la recepta original"><CampText tipus="number" min="1" max="10000" value={racionsBase ?? ''} onChange={(e) => setRacionsBase(lligRacions(e.target.value))} /></Camp>
      <Camp etiqueta="Busca productes al catàleg de rebost"><CampText value={cerca} onChange={(e) => setCerca(e.target.value)} /></Camp>
      {ingredients.map((text, index) => {
        const mesura = mesuraIngredient(text), choice = seleccions[index] || {};
        const selected = productes.find((p) => p.id === choice.producteId);
        const opts = selected && !opcionsProductes.some((o) => o.valor === selected.id) ? [...opcionsProductes, { valor: selected.id, etiqueta: nomProducteVisible(selected.nom) }] : opcionsProductes;
        return <details key={index}><summary>{text} · {euros(resultat?.linies[index]?.costCents)}</summary><Pila gap={3}>
          <Camp etiqueta={`Producte per a ${text}`}><Selector value={choice.producteId || ''} opcions={opts} onChange={(e) => actualitza(index, 'producteId', e.target.value)} /></Camp>
          {mesura.compost && <p>Esta línia ajunta diversos ingredients. Desglossa-la abans de calcular el total.</p>}
          {choice.producteId === 'compra-parroquia' && <>
            <p>Confirma el producte, el contingut real de cada unitat i l’IVA de compra. Ací es calcula el cost final amb impostos, sense deduccions; els PVP de la carta no es tracten com a costos d’ingredients.</p>
            {!compresParroquia ? <Accions><Boto onClick={() => carregaCatalegParroquia().then(setCompresParroquia).catch((e) => setError(e.message))}>Carrega les compres de La Parròquia</Boto></Accions> : null}
            <Camp etiqueta={`Tarifa de compra per a ${text}`}><Selector value={choice.compraParroquia?.tarifaId || ''} opcions={[{ valor: '', etiqueta: 'Tria el full i el producte de compra' }, ...tarifes.map((t) => ({ valor: t.id, etiqueta: `${t.nom} · ${t.full} · fila ${t.fila}` }))]} onChange={(e) => actualitzaCompra(index, 'tarifaId', e.target.value)} /></Camp>
            <Camp etiqueta={`Contingut per unitat del pack de ${text}`}><CampText tipus="number" min="0.000001" step="any" value={choice.compraParroquia?.quantitatPerUnitat ?? ''} onChange={(e) => actualitzaCompra(index, 'quantitatPerUnitat', e.target.value === '' ? null : Number(e.target.value))} /></Camp>
            <Camp etiqueta={`Unitat del contingut del pack de ${text}`}><Selector value={choice.compraParroquia?.unitat || ''} opcions={[{ valor: '', etiqueta: 'Indica la unitat real' }, ...unitats]} onChange={(e) => actualitzaCompra(index, 'unitat', e.target.value)} /></Camp>
            <Camp etiqueta={`IVA de compra del pack de ${text}`}><Selector value={choice.compraParroquia?.ivaPercent ?? ''} opcions={[{ valor: '', etiqueta: 'Confirma l’IVA de compra' }, ...[4, 10, 21].map((v) => ({ valor: v, etiqueta: `${v} %` }))]} onChange={(e) => actualitzaCompra(index, 'ivaPercent', e.target.value === '' ? null : Number(e.target.value))} /></Camp>
            <Camp etiqueta={`Recàrrec d’equivalència del pack de ${text}`}><Selector value={choice.compraParroquia?.recarrecEquivalencia == null ? '' : String(choice.compraParroquia.recarrecEquivalencia)} opcions={[{ valor: '', etiqueta: 'Confirma el règim de compra' }, { valor: 'false', etiqueta: 'Sense recàrrec' }, { valor: 'true', etiqueta: 'Amb recàrrec d’equivalència' }]} onChange={(e) => actualitzaCompra(index, 'recarrecEquivalencia', e.target.value === '' ? null : e.target.value === 'true')} /></Camp>
          </>}
          {choice.producteId === 'oferta-local' && <>
            <Camp etiqueta={`Proveïdor de ${text}`}><CampText value={choice.oferta?.proveidor || ''} onChange={(e) => actualitzaOferta(index, 'proveidor', e.target.value)} /></Camp>
            <Camp etiqueta={`Referència del pressupost de ${text}`}><CampText value={choice.oferta?.referencia || ''} onChange={(e) => actualitzaOferta(index, 'referencia', e.target.value)} /></Camp>
            <Camp etiqueta={`Data del pressupost de ${text}`}><CampText tipus="date" value={choice.oferta?.data || ''} onChange={(e) => actualitzaOferta(index, 'data', e.target.value)} /></Camp>
            <Camp etiqueta={`Preu amb impostos per kg, litre o unitat de ${text} (€)`}><CampText tipus="number" min="0" step="0.01" value={choice.oferta?.preuUnitariCentims == null ? '' : choice.oferta.preuUnitariCentims / 100} onChange={(e) => actualitzaOferta(index, 'preuUnitariCentims', e.target.value === '' ? null : Math.round(Number(e.target.value) * 100))} /></Camp>
            <Camp etiqueta={`Unitat del preu de ${text}`}><Selector value={choice.oferta?.unitatPreuUnitari || ''} opcions={[{ valor: '', etiqueta: 'Tria kg, litre o unitat' }, ...unitats.filter((u) => ['kg', 'l', 'u'].includes(u.valor))]} onChange={(e) => actualitzaOferta(index, 'unitatPreuUnitari', e.target.value)} /></Camp>
            <Camp etiqueta={`Base fiscal del pressupost de ${text}`}><Selector value={choice.oferta?.baseFiscal || ''} opcions={[{ valor: '', etiqueta: 'Confirma el tractament del preu' }, { valor: 'cost-final-no-deduible', etiqueta: 'Cost final amb impostos, sense deduccions' }]} onChange={(e) => actualitzaOferta(index, 'baseFiscal', e.target.value)} /></Camp>
          </>}
          <Camp etiqueta={`Quantitat original de ${text}`}><CampText tipus="number" min="0" max="1000000" step="any" value={(Object.hasOwn(choice, 'quantitat') ? choice.quantitat : mesura.quantitat) ?? ''} onChange={(e) => actualitza(index, 'quantitat', e.target.value === '' ? null : Number(e.target.value))} /></Camp>
          <Camp etiqueta={`Unitat de ${text}`}><Selector value={choice.unitat ?? mesura.unitat ?? ''} opcions={[{ valor: '', etiqueta: 'Indica la unitat' }, ...unitats]} onChange={(e) => actualitza(index, 'unitat', e.target.value)} /></Camp>
          <Camp etiqueta={`Minva en percentatge de ${text}`}><CampText tipus="number" min="0" max="99.999999" step="any" value={choice.minvaPercent ?? ''} onChange={(e) => actualitza(index, 'minvaPercent', e.target.value === '' ? null : Number(e.target.value))} /></Camp>
          {resultat?.linies[index]?.motiu && <p>{resultat?.linies[index].motiu}</p>}
        </Pila></details>;
      })}
      <p role="status">{!racionsConfirmades ? 'Confirma les racions originals i les que vols preparar; el cost encara no està calculat.' : !ingredients.length ? 'La transcripció dels ingredients està pendent; encara no es pot calcular cap cost total.' : resultat.estat === 'complet' ? `Cost total: ${euros(resultat.costTotalCents)}. Cost per ració: ${euros(resultat.costRacioCents)}.` : `Subtotal conegut: ${euros(resultat.costParcialCents)}. ${resultat.pendents} ingredients pendents; el cost total encara no es pot calcular.`}</p>
      </Pila></details>
      <h4>Al·lèrgens</h4>
      {!resultat && <p>Sense revisar: les seleccions de producte encara no formen una revisió de la recepta.</p>}
      <p>• Ingredient · T Traça · ? Sense revisar. Cal revisar les etiquetes dels productes i la preparació del plat.</p>
      <ul>{Object.entries(resultat?.alergens || {}).map(([id, cell]) => <li key={id}>{cell.simbol} {NOMS_ALERGENS[id]}: {({ ingredient: 'ingredient declarat', traca: 'traça declarada', absent: 'absència revisada', desconegut: 'sense revisar' })[cell.estat]}</li>)}</ul>
      <Accions><Boto disabled={!neveraDisponible || !racionsConfirmades || !ingredients.length || esperantReferencia} onClick={() => { if (!neveraDisponible || esperantReferencia) return; try { const draft = creaEsborranyTrasllat(...perALaCompra(receptaDeTreball, { racions, racionsBase, seleccions }, automatic)); navigate(`/app/nevera/llista/casa?recepta=${encodeURIComponent(recepta.slug)}&racions=${racions}`, { state: { trasllatRecepta: draft } }); } catch (e) { setError(e.message); } }}>Prepara la compra al Rebost</Boto>{barDisponible && <Link className="sdp-boto sdp-boto--secundari" to="/app/bar/escandalls">Obri els escandalls d’El Bar</Link>}</Accions>
      {!neveraDisponible && <p>La compra al Rebost no està disponible ací. {textDelMotiu(nevera?.motiu || 'no-compilada')} Pots continuar calculant el cost de la recepta.</p>}
      <h4>Llavors i herbari</h4>
      <p>Les coincidències de noms són pistes per a consultar les fonts. No acrediten identitat botànica ni comestibilitat.</p>
      <p>{connexions.llavors.length} varietats i {connexions.plantes.length} plantes per revisar.</p>
      <ul>{[...connexions.llavors, ...connexions.plantes].map((x) => <li key={x.id}>{x.nom} · {x.id} · {x.motiu}</li>)}</ul>
      <Accions><Link className="sdp-boto sdp-boto--secundari" to="/page/banc-de-llavors">Consulta el Banc de Llavors</Link><Link className="sdp-boto sdp-boto--secundari" to="/page/herbari">Consulta l’Herbari</Link></Accions>
    </Pila>
  </section>;
}
