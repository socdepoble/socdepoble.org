/**
 * DialegExportacio.jsx — el full per al metge se'n va del dispositiu ACÍ, i
 * només ací, i sempre per mà de la persona:
 *   · diu exactament què inclou (fulles i columnes);
 *   · un nom per a la capçalera del full, opcional: s'escriu en el moment i
 *     NO es desa enlloc (ni al dispositiu ni al nom del fitxer). Sense nom, la
 *     capçalera diu «la persona»: l'àlies desat no ix del dispositiu;
 *   · XLSX (totes les fulles) o CSV (només el diari);
 *   · descarregar, o compartir amb el menú del sistema (Web Share) si el
 *     sistema ho admet. És l'únic fitxer de Salut que pot compartir.
 */
import { useMemo, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import {
  Alerta, Boto, Camp, CampText, Casella, Dialeg, GrupOpcions, Pila
} from '../../../components/PedraSeca/index.js';
import { useApp } from '../../plataforma/index.js';
import { modelFullSalutTraduit } from '../i18nSalut.js';
import { FULLA_CSV, exporta } from '../nucli/exportacio.js';
import { fullDiari } from '../nucli/full.js';
import { sumaDies } from '../nucli/hores.js';
import { useSalut } from '../useSalut.jsx';
import { useTextosSalut } from './comunes.jsx';
import { descarregaFitxer } from './descarrega.js';

function potCompartirFitxers() {
  return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function'
    && typeof File === 'function';
}

export function DialegExportacio({ obert, onTanca, des, dies }) {
  const salut = useSalut();
  const { idioma = 'ca' } = useApp();
  const tx = useTextosSalut();
  const [format, setFormat] = useState('xlsx');
  const [ambNom, setAmbNom] = useState(false);
  const [nom, setNom] = useState('');
  const [missatge, setMissatge] = useState(null);
  const full = useMemo(() => (obert ? fullDiari({
    des, dies, apunts: salut.apunts, jornades: salut.jornades, persona: salut.persona, ofsetDe: salut.ofsetDe, nomPersona: ambNom ? nom : ''
  }) : null), [obert, des, dies, salut.apunts, salut.jornades, salut.persona, salut.ofsetDe, ambNom, nom]);
  const model = useMemo(() => (full ? modelFullSalutTraduit(full.model, {
    des, fins: sumaDies(des, dies - 1), dies, completes: full.periode.completes, nomPersona: ambNom ? nom : '', idioma
  }) : null), [full, des, dies, ambNom, nom, idioma]);

  const tanca = (motiu) => {
    /* El nom no es guarda: en tancar, s'oblida. */
    setNom('');
    setAmbNom(false);
    setMissatge(null);
    onTanca?.(motiu);
  };
  const fitxer = () => exporta({ model, format, des, dies, fullaCsv: model?.fulles?.[1]?.nom || FULLA_CSV });

  const descarrega = async () => {
    if (!model) return;
    /* K6-CL-R1.1-01 · El lliurament és una promesa: dins de l'app nativa pot no arribar. */
    setMissatge((await descarregaFitxer(fitxer())) ? tx.fetBuscaDescarregues : tx.navegadorNoDescarrega);
  };

  const compartix = async () => {
    if (!model) return;
    const { nom: nomFitxer, tipus, dades } = fitxer();
    const arxiu = new File([dades], nomFitxer, { type: tipus });
    if (!navigator.canShare({ files: [arxiu] })) {
      setMissatge(tx.sistemaNoCompartix);
      return;
    }
    try {
      await navigator.share({ files: [arxiu] });
    } catch (error) {
      /* Si la persona tanca el menú (AbortError), no passa res; qualsevol altre error del sistema s'informa. */
      if (error?.name !== 'AbortError') setMissatge(tx.sistemaNoCompartix);
    }
  };

  const fulles = model ? (format === 'xlsx' ? model.fulles : model.fulles.slice(1, 2)) : [];
  return (
    <Dialeg obert={obert} onTanca={tanca} titol={tx.exportarFullTitol} mida="g"
      descripcio={tx.exportarFullDesc}
      accions={(
        <>
          <Boto varietat="secundari" onClick={() => tanca('boto')}>{tx.tanca}</Boto>
          {potCompartirFitxers() ? <Boto varietat="secundari" icona={Share2} onClick={compartix}>{tx.compartix}</Boto> : null}
          <Boto varietat="primari" icona={Download} onClick={descarrega}>{tx.descarrega}</Boto>
        </>
      )}>
      <Pila gap={4}>
        <GrupOpcions llegenda={tx.format} opcions={tx.formatsExportacio} valor={format} onCanvi={setFormat} />
        <Casella etiqueta={tx.afigNomCapcalera} ajuda={tx.ajudaNomCapcalera}
          checked={ambNom} onChange={(event) => setAmbNom(event.target.checked)} />
        {ambNom ? (
          <Camp etiqueta={tx.nomPerACapcalera}>
            <CampText maxLength={60} autoComplete="off" value={nom} onChange={(event) => setNom(event.target.value)} />
          </Camp>
        ) : null}
        <Pila gap={2}>
          <p>{tx.fitxerInclou}</p>
          <ul>
            {fulles.map((fulla) => <li key={fulla.nom}>{`${fulla.nom}: ${fulla.columnes.map((c) => c.titol).join(', ')}.`}</li>)}
          </ul>
        </Pila>
        {missatge ? <Alerta to="info">{missatge}</Alerta> : null}
      </Pila>
    </Dialeg>
  );
}
