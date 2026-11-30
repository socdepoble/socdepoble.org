/**
 * PanellEdicioTaxonomia.jsx — IDEA-375 (v1.2.26 · Edició Directa de Categories,
 * Etiquetes i Geografia per a `superadmin` amb AAL2, acoblat al port C26-3).
 *
 * Carregat sempre via `lazyRoute` (+0 B al nucli WP d'arrencada).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Boto } from '../../components/PedraSeca/atoms/Boto.jsx';
import { Alerta } from '../../components/PedraSeca/molecules/Alerta.jsx';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { actualitzaTaxonomiaPagina, lligTaxonomiaPagina } from '../../data/backendPort.js';
import {
  CATEGORIES_CANONIQUES,
  ETIQUETES_COMUNES,
  SISTEMA_CATEGORIES_12
} from '../../data/taxonomia/taxonomiaCanonica.js';
import { NOM_TIC_5L } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { CATEGORIES_SISTEMA_INICIALS } from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { capturaTaxonomiaPagina } from '../../data/taxonomia/taxonomiaPagina.js';
import { textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssTaxonomiaV26 from '../../css/diferit-taxonomia-v26.css?inline';
import {
  ambitDeConfig,
  classeTaxonomicaDePindola,
  idPaginaValidTaxonomia,
  lligOverlayTaxonomiaLocal,
  nomCanonicDePindola,
  persisteixOverlayTaxonomiaLocal,
  registraOverlayTaxonomiaLocal,
  triaOverlay,
  useAccionsUITaxonomia,
  useEstatUITaxonomia
} from './useTaxonomiaPaginaOverlay.js';

const parseComes = (text) => [...new Set(
  String(text || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
)];

const juntaComes = (llista) => (Array.isArray(llista) ? llista.join(', ') : '');

/* K19 (Gauntlet cl27_3) · La taxonomia que la capçalera mostra (les píndoles, ja localitzades) tornada als
   valors canònics del panell: Sistema pel seu nom, la temàtica pel seu nom en valencià i l'etiqueta comuna
   pel seu nom; una etiqueta o temàtica lliure es conserva tal qual. Així el formulari naix amb l'estat real
   i desar no esborra res que la persona no haja desmarcat.
   Reesmena del revisor · La classe i el nom canònic són els de la projecció (useTaxonomiaPaginaOverlay.js):
   la pastilla de llançament de /versions no és taxonomia i no entra al payload, i una etiqueta canònica
   que no és comuna («Asociacionismo» en castellà) torna pel seu nom valencià, no com a etiqueta lliure. */
function taxonomiaDeLabels(labels) {
  const sistema = [];
  const tematiques = [];
  const etiquetes = [];
  for (const label of Array.isArray(labels) ? labels : []) {
    const classe = classeTaxonomicaDePindola(label);
    if (!classe) continue;
    (classe === 'sistema' ? sistema : classe === 'tematica' ? tematiques : etiquetes).push(nomCanonicDePindola(classe, label));
  }
  return { sistema: [...new Set(sistema)], tematiques: [...new Set(tematiques)], etiquetes: [...new Set(etiquetes)] };
}
const ambValors = (llista) => Array.isArray(llista) && llista.length > 0;

function calculaValorsInicials({
  categoriesSistemaInicials = CATEGORIES_SISTEMA_INICIALS,
  categoriesTematiquesInicials = [],
  etiquetesInicials = [],
  geografiaInicial = null,
  labelsActuals = null
} = {}) {
  const capcalera = taxonomiaDeLabels(labelsActuals);
  return {
    sistema: capcalera.sistema.length > 0
      ? capcalera.sistema
      : (ambValors(categoriesSistemaInicials) ? [...new Set(categoriesSistemaInicials)] : [...CATEGORIES_SISTEMA_INICIALS]),
    tematiques: ambValors(categoriesTematiquesInicials) ? [...new Set(categoriesTematiquesInicials)] : capcalera.tematiques,
    etiquetes: ambValors(etiquetesInicials) ? [...new Set(etiquetesInicials)] : capcalera.etiquetes,
    xarxa: juntaComes(geografiaInicial?.xarxa),
    demarcacions: juntaComes(geografiaInicial?.demarcacions),
    comarques: juntaComes(geografiaInicial?.comarques),
    pobles: juntaComes(geografiaInicial?.pobles),
    paratges: juntaComes(geografiaInicial?.paratges)
  };
}

export default function PanellEdicioTaxonomia({
  idPagina: idPaginaCru,
  categoriesSistemaInicials = CATEGORIES_SISTEMA_INICIALS,
  categoriesTematiquesInicials = [],
  etiquetesInicials = [],
  geografiaInicial = null,
  labelsActuals = null,
  onDesat = null,
  onTanca = null,
  /* v1.2.29 · Tall 3 (revisió adversarial, P2-1) · Qui munta el panell dins d'un editor (PublicacioEditable) sap si hi
     ha canvis sense desar: cert des del primer canvi, fals en desar-los, en tornar a llegir-los o en tancar el panell. */
  onBrut = null
}) {
  const sessio = useSessioOpcional();
  const uiActions = useAccionsUITaxonomia();
  const uiState = useEstatUITaxonomia();
  const idioma = uiActions?.language || uiState?.language || 'ca';
  const externalConfig = uiState?.externalConfig ?? null;
  const tx = textosTaxonomiaV26(idioma);
  const arrelRef = useRef(null);
  const baseId = useId();
  useFullDiferit(arrelRef, 'taxonomia-v26', cssTaxonomiaV26);

  const autoritzat = sessio?.esSuperadmin === true && sessio?.nivell === 'aal2';
  const idPagina = idPaginaValidTaxonomia(idPaginaCru);
  const ambitConfig = ambitDeConfig(externalConfig);

  const configRef = useRef(externalConfig);
  const onBrutRef = useRef(onBrut);
  const propsInicialsRef = useRef(null);
  /* La pàgina que pinta el DOM compromés, per a la guarda de desa(): s'actualitza en layout, en el
     mateix commit que canvia idPagina. ultimIdRef (efecte passiu) governa només el reinici del formulari;
     una resposta de desa() de la pàgina vella que arribe entre el commit i l'efecte ja no passa. */
  const idPaginaVigentRef = useRef(idPagina);
  useLayoutEffect(() => {
    idPaginaVigentRef.current = idPagina;
    configRef.current = externalConfig;
    onBrutRef.current = onBrut;
    propsInicialsRef.current = {
      categoriesSistemaInicials,
      categoriesTematiquesInicials,
      etiquetesInicials,
      geografiaInicial,
      labelsActuals
    };
  });

  const [versio, setVersio] = useState(0);
  const versioServidorRef = useRef(0);
  const fixaVersioServidor = (v) => {
    const neta = Number.isSafeInteger(v) && v >= 0 ? v : 0;
    versioServidorRef.current = neta;
    setVersio(neta);
  };
  const [inicials] = useState(() => calculaValorsInicials({
    categoriesSistemaInicials,
    categoriesTematiquesInicials,
    etiquetesInicials,
    geografiaInicial,
    labelsActuals
  }));
  const [categoriesSistema, setCategoriesSistema] = useState(inicials.sistema);
  const [categoriesTematiques, setCategoriesTematiques] = useState(inicials.tematiques);
  const [etiquetes, setEtiquetes] = useState(inicials.etiquetes);
  const [novaEtiqueta, setNovaEtiqueta] = useState('');
  const [xarxa, setXarxa] = useState(inicials.xarxa);
  const [demarcacions, setDemarcacions] = useState(inicials.demarcacions);
  const [comarques, setComarques] = useState(inicials.comarques);
  const [pobles, setPobles] = useState(inicials.pobles);
  const [paratges, setParatges] = useState(inicials.paratges);
  const [desant, setDesant] = useState(false);
  const [error, setError] = useState(null);
  const [missatgeOk, setMissatgeOk] = useState(null);
  const [brut, setBrut] = useState(false);
  const brutRef = useRef(false);
  const montatRef = useRef(true);
  const ultimIdRef = useRef(idPagina);
  const marcaBrut = (seguent) => {
    brutRef.current = seguent;
    setBrut(seguent);
  };
  useEffect(() => { onBrutRef.current?.(brut); }, [brut]);
  useEffect(() => {
    montatRef.current = true;
    return () => {
      montatRef.current = false;
      onBrutRef.current?.(false);
    };
  }, []);
  const canvia = (setter) => (event) => {
    setError(null);
    setMissatgeOk(null);
    marcaBrut(true);
    setter(event.target.value);
  };

  useEffect(() => {
    const configActual = configRef.current;
    if (ultimIdRef.current !== idPagina) {
      ultimIdRef.current = idPagina;
      const baseNova = calculaValorsInicials(propsInicialsRef.current || {});
      marcaBrut(false);
      setDesant(false);
      fixaVersioServidor(0);
      setError(null);
      setMissatgeOk(null);
      setNovaEtiqueta('');
      setCategoriesSistema(baseNova.sistema);
      setCategoriesTematiques(baseNova.tematiques);
      setEtiquetes(baseNova.etiquetes);
      setXarxa(baseNova.xarxa);
      setDemarcacions(baseNova.demarcacions);
      setComarques(baseNova.comarques);
      setPobles(baseNova.pobles);
      setParatges(baseNova.paratges);
    }
    if (!autoritzat || !idPagina) return undefined;
    const ctrl = new AbortController();
    const aplicaCampsFila = (fila) => {
      if (ctrl.signal.aborted || brutRef.current || !fila || typeof fila !== 'object') return false;
      if (Array.isArray(fila.categoriesSistema) && fila.categoriesSistema.length > 0) {
        setCategoriesSistema(fila.categoriesSistema);
      }
      if (Array.isArray(fila.categoriesTematiques)) setCategoriesTematiques(fila.categoriesTematiques);
      if (Array.isArray(fila.etiquetes)) setEtiquetes(fila.etiquetes);
      if (fila.geografia && typeof fila.geografia === 'object') {
        setXarxa(juntaComes(fila.geografia.xarxa));
        setDemarcacions(juntaComes(fila.geografia.demarcacions));
        setComarques(juntaComes(fila.geografia.comarques));
        setPobles(juntaComes(fila.geografia.pobles));
        setParatges(juntaComes(fila.geografia.paratges));
      } else {
        setXarxa('');
        setDemarcacions('');
        setComarques('');
        setPobles('');
        setParatges('');
      }
      return true;
    };
    const hidrataReservaLocalSenseServidor = () => {
      if (ctrl.signal.aborted || brutRef.current) return;
      const local = lligOverlayTaxonomiaLocal(idPagina, configActual);
      if (local && aplicaCampsFila(local)) {
        marcaBrut(false);
      }
    };
    if (typeof lligTaxonomiaPagina !== 'function') {
      hidrataReservaLocalSenseServidor();
      return () => { ctrl.abort(); };
    }
    /* v1.2.29 · Tall 3 + Passada 2 (v3) · `versio` i `versioServidorRef` reflectixen sempre la versió d'autoritat
       del servidor (`0` quan resol `null`), mentre que els camps mostrats s'arbitren amb la mateixa `triaOverlay`
       de la capçalera: zero bucle `409`, zero `onBrut(true)` espuri en muntar i coherència 1:1 amb `TextSection`. */
    let lectura;
    try {
      const opcionsLectura = configActual ? { ...configActual, signal: ctrl.signal } : { signal: ctrl.signal };
      lectura = Promise.resolve(lligTaxonomiaPagina(idPagina, opcionsLectura));
    } catch {
      hidrataReservaLocalSenseServidor();
      return () => { ctrl.abort(); };
    }
    lectura
      .then((res) => {
        if (ctrl.signal.aborted) return;
        const fila = res?.overlay ?? res ?? null;
        const filaServidor = fila && typeof fila === 'object' && !Array.isArray(fila) && Array.isArray(fila.categoriesSistema)
          ? fila
          : null;
        /* La versió s'adopta també si la persona ja ha editat: sense ella, el Desa enviaria 0 i el CAS
           respondria 40001 per sempre. La guarda brutRef només salta l'aplicació dels camps.
           v1.2.29 · Gauntlet r30 (lot M) · La versió del servidor només creix: una lectura inicial lenta que
           resol després d'un desat ja confirmat no la pot fer baixar (null → 0 desfaria la v1 del desat). */
        const versioLlegida = filaServidor && Number.isSafeInteger(filaServidor.versio) ? filaServidor.versio : 0;
        fixaVersioServidor(Math.max(versioServidorRef.current, versioLlegida));
        if (brutRef.current) return;
        const local = lligOverlayTaxonomiaLocal(idPagina, configActual);
        const vigent = triaOverlay(filaServidor, local);
        if (vigent && aplicaCampsFila(vigent)) {
          marcaBrut(false);
        }
      })
      .catch(() => {
        hidrataReservaLocalSenseServidor();
      });
    return () => { ctrl.abort(); };
  }, [autoritzat, idPagina, ambitConfig]);

  if (!autoritzat || !idPagina) return null;

  const commuta = (llista, valor, setter) => {
    setError(null);
    setMissatgeOk(null);
    marcaBrut(true);
    setter(llista.includes(valor) ? llista.filter((x) => x !== valor) : [...llista, valor]);
  };

  const afigEtiquetaLliure = () => {
    const noves = parseComes(novaEtiqueta);
    if (!noves.length) return;
    setError(null);
    setMissatgeOk(null);
    marcaBrut(true);
    setEtiquetes((actual) => [...new Set([...actual, ...noves])]);
    setNovaEtiqueta('');
  };

  const desa = async (event) => {
    event.preventDefault();
    setError(null);
    setMissatgeOk(null);
    if (categoriesSistema.length === 0) {
      setError(tx.taxonomiaV26EditorErrorMinimSistema);
      return;
    }
    const geografia = {
      ...(parseComes(xarxa).length ? { xarxa: parseComes(xarxa) } : {}),
      ...(parseComes(demarcacions).length ? { demarcacions: parseComes(demarcacions) } : {}),
      ...(parseComes(comarques).length ? { comarques: parseComes(comarques) } : {}),
      ...(parseComes(pobles).length ? { pobles: parseComes(pobles) } : {}),
      ...(parseComes(paratges).length ? { paratges: parseComes(paratges) } : {})
    };
    let payloadValid;
    const versioAutoritat = Number.isSafeInteger(versioServidorRef.current) ? versioServidorRef.current : versio;
    try {
      payloadValid = capturaTaxonomiaPagina(idPagina, {
        idPagina,
        categoriesSistema,
        categoriesTematiques,
        etiquetes,
        geografia,
        mencions: [],
        versio: versioAutoritat
      });
    } catch {
      setError(tx.taxonomiaV26EditorErrorDesat);
      return;
    }

    const idDesat = idPagina;
    const configDesat = configRef.current;
    setDesant(true);
    try {
      const resposta = await actualitzaTaxonomiaPagina(idDesat, {
        categoriesSistema: payloadValid.categoriesSistema,
        categoriesTematiques: payloadValid.categoriesTematiques,
        etiquetes: payloadValid.etiquetes,
        geografia: payloadValid.geografia,
        mencions: payloadValid.mencions,
        versio: payloadValid.versio
      }, configDesat);
      const desada = resposta?.overlay ?? resposta ?? { ...payloadValid, versio: versioAutoritat + 1 };
      registraOverlayTaxonomiaLocal(idDesat, desada, configDesat);
      if (!montatRef.current || idPaginaVigentRef.current !== idDesat) return;
      if (Number.isSafeInteger(desada.versio)) fixaVersioServidor(desada.versio);
      setMissatgeOk(tx.taxonomiaV26EditorDesatOk);
      marcaBrut(false);
      onDesat?.(desada);
    } catch (err) {
      const codi = String(err?.code || err?.codi || '').toLowerCase();
      const missatge = String(err?.message || '').toLowerCase();
      if (codi === 'no-disponible') {
        const versioLocalPrevia = lligOverlayTaxonomiaLocal(idDesat, configDesat)?.versio ?? 0;
        const versioLocal = Math.max(versioAutoritat, versioLocalPrevia) + 1;
        const localDesada = { ...payloadValid, versio: versioLocal, _desti: 'navegador' };
        persisteixOverlayTaxonomiaLocal(idDesat, localDesada, configDesat);
        if (!montatRef.current || idPaginaVigentRef.current !== idDesat) return;
        setMissatgeOk(tx.taxonomiaV26EditorDesatLocal);
        marcaBrut(false);
        onDesat?.(localDesada);
      } else {
        if (!montatRef.current || idPaginaVigentRef.current !== idDesat) return;
        setError(codi.includes('conflicte') || codi.includes('versio') || missatge.includes('conflicte') || missatge.includes('409')
          ? tx.taxonomiaV26EditorErrorConflicte
          : tx.taxonomiaV26EditorErrorDesat);
      }
    } finally {
      if (montatRef.current && idPaginaVigentRef.current === idDesat) {
        setDesant(false);
      }
    }
  };

  return (
    <section
      ref={arrelRef}
      className="sdp-taxonomia-editor"
      aria-labelledby={`${baseId}-titol`}
      data-testid="panell-edicio-taxonomia"
    >
      <h3 id={`${baseId}-titol`}>{tx.taxonomiaV26EditorTitol}</h3>
      <p>{tx.taxonomiaV26EditorSubtitol}</p>

      {error ? <Alerta to="error">{error}</Alerta> : null}
      {missatgeOk ? <Alerta to="exit">{missatgeOk}</Alerta> : null}

      <form onSubmit={desa} className="sdp-taxonomia-editor__camps-geo">
        <fieldset className="sdp-taxonomia-editor__fieldset">
          <legend>{tx.taxonomiaV26EditorCategoriesSistema}</legend>
          <div className="sdp-taxonomia-editor__caselles">
            {SISTEMA_CATEGORIES_12.map((cat) => (
              <label key={cat.id} className="sdp-taxonomia-editor__casella">
                <input
                  type="checkbox"
                  checked={categoriesSistema.includes(cat.nom)}
                  onChange={() => commuta(categoriesSistema, cat.nom, setCategoriesSistema)}
                />
                <span>{cat.labels[idioma] ?? cat.nom}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="sdp-taxonomia-editor__fieldset">
          <legend>{tx.taxonomiaV26EditorCategoriesTematiques}</legend>
          <div className="sdp-taxonomia-editor__caselles">
            {CATEGORIES_CANONIQUES.map((cat) => {
              const nomCa = cat.labels.ca;
              const etiquetaVisible = cat.id === 'tecnologia-lliure'
                ? (NOM_TIC_5L[idioma] ?? NOM_TIC_5L.ca)
                : (cat.labels[idioma] ?? nomCa);
              return (
                <label key={cat.id} className="sdp-taxonomia-editor__casella">
                  <input
                    type="checkbox"
                    checked={categoriesTematiques.includes(nomCa)}
                    onChange={() => commuta(categoriesTematiques, nomCa, setCategoriesTematiques)}
                  />
                  <span>{etiquetaVisible}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="sdp-taxonomia-editor__fieldset">
          <legend>{tx.taxonomiaV26EditorEtiquetes}</legend>
          <div className="sdp-taxonomia-editor__caselles">
            {ETIQUETES_COMUNES.map((et) => (
              <label key={et.slug} className="sdp-taxonomia-editor__casella">
                <input
                  type="checkbox"
                  checked={etiquetes.includes(et.nom)}
                  onChange={() => commuta(etiquetes, et.nom, setEtiquetes)}
                />
                <span>{et.labels[idioma] ?? et.nom}</span>
              </label>
            ))}
          </div>
          <div className="sdp-taxonomia-editor__accions">
            <label htmlFor={`${baseId}-etiqueta-nova`} className="sdp-sr-only">
              {tx.taxonomiaV26EditorEtiquetaNova}
            </label>
            <input
              id={`${baseId}-etiqueta-nova`}
              type="text"
              value={novaEtiqueta}
              placeholder={tx.taxonomiaV26EditorEtiquetaNova}
              onChange={canvia(setNovaEtiqueta)}
            />
            <Boto varietat="secundari" type="button" onClick={afigEtiquetaLliure}>
              {tx.taxonomiaV26EditorAfegirEtiqueta}
            </Boto>
          </div>
        </fieldset>

        <fieldset className="sdp-taxonomia-editor__fieldset">
          <legend>{tx.taxonomiaV26EditorGeografia}</legend>
          <div className="sdp-taxonomia-editor__camps-geo">
            <label htmlFor={`${baseId}-xarxa`}>
              {tx.taxonomiaV26EditorXarxa}
              <input id={`${baseId}-xarxa`} type="text" value={xarxa} onChange={canvia(setXarxa)} />
            </label>
            <label htmlFor={`${baseId}-demarcacions`}>
              {tx.taxonomiaV26EditorDemarcacions}
              <input id={`${baseId}-demarcacions`} type="text" value={demarcacions} onChange={canvia(setDemarcacions)} />
            </label>
            <label htmlFor={`${baseId}-comarques`}>
              {tx.taxonomiaV26EditorComarques}
              <input id={`${baseId}-comarques`} type="text" value={comarques} onChange={canvia(setComarques)} />
            </label>
            <label htmlFor={`${baseId}-pobles`}>
              {tx.taxonomiaV26EditorPobles}
              <input id={`${baseId}-pobles`} type="text" value={pobles} onChange={canvia(setPobles)} />
            </label>
            <label htmlFor={`${baseId}-paratges`}>
              {tx.taxonomiaV26EditorParatges}
              <input id={`${baseId}-paratges`} type="text" value={paratges} onChange={canvia(setParatges)} />
            </label>
          </div>
        </fieldset>

        <div className="sdp-taxonomia-editor__accions">
          <Boto varietat="primari" type="submit" carregant={desant}>
            {desant ? tx.taxonomiaV26EditorDesant : tx.taxonomiaV26EditorDesar}
          </Boto>
          {typeof onTanca === 'function' ? (
            <Boto varietat="secundari" type="button" onClick={onTanca}>
              {tx.taxonomiaV26EditorBotoTancar}
            </Boto>
          ) : null}
        </div>
      </form>
    </section>
  );
}
