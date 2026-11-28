import { useId, useRef, useState } from 'react';
import { Accions, Alerta, Boto, Camp, CampText, Fila, Interruptor, Pila, Selector, Superficie } from '../../components/PedraSeca/index.js';
import { PREU_MAXIM_CENTIMS, preuDeProducte, quantitatEscalada } from '../../data/menjarIBeure/escandallAutomatic.js';
import { formataAltArbreA11y, textosPatrimoniA11y } from './i18nPatrimoniA11y.js';

/* v1.2.28 · C6 (IDEA-410/411, paquet VER-10) · La capçalera instantània de l'escandall d'una recepta de «Què dinem?»
   (les racions, 4 per defecte, les porta el control de MotorHoritzontalRecepta): cost total i per ració, i una fila per ingredient amb la quantitat escalada,
   el preu aplicat i d'on ve. Cap camp obligatori. El preu propi s'edita en línia i es desa al dispositiu
   (preusPropisRebost.js); l'aigua d'aixeta i els estris no sumen. Es pinta dins del motor (tros diferit de la Nevera)
   i només amb les dades que li passa MotorHoritzontalRecepta: ni llig la xarxa ni escriu res pel seu compte. */

const euros = (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
const eurosAmbMilers = (c) => euros(c).replace(/\B(?=(\d{3})+,)/g, '.');
const nombre = (n) => String(n).replace('.', ',');
const UNITATS_DE = Object.freeze({ kg: ['g', 'kg'], l: ['ml', 'cl', 'l'], u: ['u'] });
const ETIQUETA_ORIGEN = Object.freeze({
  usuari: '✏️ El teu preu', comunitat: '👥 Mitjana del poble', ia_node0: '🤖 Referència del Node 0', cataleg_base: '📋 Orientatiu'
});
const lligImport = (text) => {
  const net = String(text).trim().replace(',', '.');
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(net)) return null;
  return Math.round(Number(net) * 100);
};
const lligQuantitat = (text) => {
  const net = String(text).trim().replace(',', '.');
  if (!/^\d{1,7}(?:\.\d{1,3})?$/.test(net)) return null;
  const n = Number(net);
  return n > 0 && n <= 1000000 ? n : null;
};

function preuAplicat(component) {
  const { preu, producte } = component;
  if (preu.origen === 'usuari') return `${euros(preu.preuCents)} per ${nombre(preu.quantitatCompra)} ${preu.unitatCompra}`;
  return `${euros(preu.preuCents)}/${producte.unitatPreuUnitari}`;
}

function PreuPropi({ component, preuActual, onDesa, onOblida, onTanca }) {
  const id = useId();
  const unitats = UNITATS_DE[component.producte.unitatPreuUnitari] || [component.producte.unitatPreuUnitari];
  const [importText, setImportText] = useState(preuActual ? nombre(preuActual.importCentims / 100) : '');
  const [quantitatText, setQuantitatText] = useState(preuActual ? nombre(preuActual.quantitat) : '1');
  const [unitat, setUnitat] = useState(preuActual?.unitat && unitats.includes(preuActual.unitat) ? preuActual.unitat : component.producte.unitatPreuUnitari);
  const [error, setError] = useState('');
  const nom = component.producte.nom;
  const desa = () => {
    const importCentims = lligImport(importText), quantitat = lligQuantitat(quantitatText);
    if (importCentims == null || quantitat == null) { setError('Escriu l’import en euros (p. ex. 1,45) i la quantitat que vas comprar.'); return; }
    /* Gauntlet v1.2.28 · El camp admet 4 xifres senceres; el límit del preu és de 5.000 €, i es diu com a tal. */
    if (importCentims > PREU_MAXIM_CENTIMS) { setError(`L’import màxim és de ${eurosAmbMilers(PREU_MAXIM_CENTIMS)}.`); return; }
    /* Codex CX-3 (P2) · El dispositiu desa com a molt 10 KB de preus propis: quan n'hi ha massa, es diu així. */
    const desat = onDesa(component.producteId, { importCentims, quantitat, unitat });
    if (desat === 'capacitat') { setError('Este dispositiu ja guarda tots els preus propis que hi caben. Oblida’n algun per a desar-ne un altre.'); return; }
    if (desat !== true) { setError('No s’ha pogut desar el preu en este dispositiu.'); return; }
    onTanca();
  };
  return (
    <Superficie eleva={0} role="group" aria-labelledby={`${id}-titol`}>
      <Pila gap={3}>
        <p id={`${id}-titol`}><strong>El teu preu de {nom}</strong></p>
        <p>Escriu el que has pagat i per quina quantitat: s’aplica a esta i a totes les receptes on aparega {nom}. Es queda només en este dispositiu.</p>
        <Camp etiqueta={`Import pagat per ${nom} (€)`}><CampText inputMode="decimal" value={importText} onChange={(e) => setImportText(e.target.value)} /></Camp>
        <Camp etiqueta={`Quantitat comprada de ${nom}`}><CampText inputMode="decimal" value={quantitatText} onChange={(e) => setQuantitatText(e.target.value)} /></Camp>
        <Camp etiqueta={`Unitat de la quantitat comprada de ${nom}`}><Selector value={unitat} opcions={unitats.map((u) => ({ valor: u, etiqueta: u }))} onChange={(e) => setUnitat(e.target.value)} /></Camp>
        {error && <Alerta to="error">{error}</Alerta>}
        <Accions>
          <Boto varietat="primari" onClick={desa}>Guarda el meu preu</Boto>
          {preuActual && <Boto onClick={() => { onOblida(component.producteId); onTanca(); }}>Torna al preu orientatiu</Boto>}
          <Boto varietat="fantasma" onClick={onTanca}>Cancel·la</Boto>
        </Accions>
      </Pila>
    </Superficie>
  );
}

function FilaComponent({ txPat, clau, component, racions, preusPropis, editant, setEditant, onDesa, onOblida }) {
  /* Gauntlet v1.2.28 (WCAG 2.4.3) · El panell es desmunta amb el botó que té el focus: abans, el focus torna al ✏️
     de la mateixa fila (Boto no passa ref; el ✏️ és l'únic botó de la fila amb aria-expanded). */
  const filaRef = useRef(null);
  const tanca = () => { setEditant(null); filaRef.current?.querySelector('button[aria-expanded]')?.focus(); };
  /* Gauntlet v1.2.28 · Cada component porta la seua base: la del llibre o, si la quantitat és estimada, 4 racions. */
  const quantitat = `${component.origenQuantitat === 'estimada' ? '~ ' : ''}${nombre(quantitatEscalada(component.quantitat, racions, component.racionsBase))} ${component.unitat}`;
  if (component.estri) return <li>{component.producte.nom} · <strong>0,00 €</strong> · Estri (no suma al cost)</li>;
  if (component.aigua) return <li>{quantitat} · {component.producte.nom} · <strong>0,00 €</strong> · 💧 Aigua d’aixeta</li>;
  const obert = editant === clau;
  const propi = preusPropis && Object.hasOwn(preusPropis, component.producteId) ? preusPropis[component.producteId] : null;
  return (
    <li ref={filaRef}>
      <Fila gap={2}>
        <span>{quantitat} · {component.producte.nom} · {preuAplicat(component)} · {ETIQUETA_ORIGEN[component.preu.origen]} · <strong>{component.costCents == null ? 'Pendent' : euros(component.costCents)}</strong></span>
        <Boto varietat="fantasma" aria-expanded={obert} aria-label={formataAltArbreA11y(txPat.canviaPreuPropiAriaPlantilla, { nom: component.producte.nom })} onClick={() => setEditant(obert ? null : clau)}>✏️</Boto>
      </Fila>
      {obert && <PreuPropi component={component} preuActual={propi} onDesa={onDesa} onOblida={onOblida} onTanca={tanca} />}
    </li>
  );
}

export default function EscandallAutomaticRecepta({ txPat = textosPatrimoniA11y('ca'), ingredients, resultat, aiguaEmbotellada, onAiguaEmbotellada, producteEmbotellat = null, preusPropis, onDesaPreu, onOblidaPreu }) {
  const [editant, setEditant] = useState(null);
  /* Gauntlet v1.2.28 · El preu de l'aigua embotellada ix del producte del catàleg de referència (o del preu propi), no d'un literal. */
  const preuEmbotellat = producteEmbotellat ? preuAplicat({ producte: producteEmbotellat, preu: preuDeProducte(producteEmbotellat, { preusPropis }) }) : null;
  const { racions } = resultat;
  const r = resultat.recomptes;
  return (
    <section aria-label={txPat.escandallAutomaticAria}>
      <Pila gap={4}>
        <h4>Cost aproximat de la recepta</h4>
        <Superficie eleva={1}>
          <Pila gap={2}>
            <p aria-live="polite">
              {resultat.estat === 'complet'
                ? <>Cost aproximat total: <strong>{euros(resultat.costTotalCents)}</strong> · Cost per ració: <strong>{euros(resultat.costRacioCents)} / ració</strong></>
                : <>Subtotal conegut: <strong>{euros(resultat.costParcialCents)}</strong>; hi ha ingredients sense preu.</>}
            </p>
            <p>
              {r.calculades} de {r.linies} ingredients calculats
              {r.gratuites > 0 && ` · ${r.gratuites} sense cost (aigua d’aixeta o estri)`}
              {r.estimades > 0 && ` · ${r.estimades} amb quantitat estimada (~)`}
              {r.ambPreuPropi > 0 && ` · ${r.ambPreuPropi} amb el teu preu`}
            </p>
          </Pila>
        </Superficie>
        <p>Preus orientatius de referència (catàleg de botiga del 3-10-2026 o estimació de mercat 2026), amb impostos i sense minva: no són preus vigents. Toca ✏️ per a posar el preu que tu pagues.</p>
        {r.ambAigua && <Interruptor etiqueta={preuEmbotellat ? `Compta l’aigua embotellada (${preuEmbotellat})` : 'Compta l’aigua embotellada'} actiu={aiguaEmbotellada} onCanvi={onAiguaEmbotellada} />}
        <ul>
          {resultat.linies.map((linia) => (
            <li key={linia.index}>
              <span lang="ca">{ingredients[linia.index]}</span>
              {' · '}<strong>{linia.costCents == null ? 'Pendent' : euros(linia.costCents)}</strong>
              <ul>
                {linia.components.map((component, k) => (
                  <FilaComponent key={`${linia.index}-${k}`} txPat={txPat} clau={`${linia.index}-${k}`} component={component} racions={racions} preusPropis={preusPropis}
                    editant={editant} setEditant={setEditant} onDesa={onDesaPreu} onOblida={onOblidaPreu} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Pila>
    </section>
  );
}
