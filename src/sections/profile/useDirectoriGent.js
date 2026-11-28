/**
 * useDirectoriGent.js — v1.2.28 · C3 (IDEA-403, VER-9 §4.3.3) · Les dades vives del directori de /perfil: en
 * paral·lel, les organitzacions públiques (capacitat 'directoriEntitats', listPublicOrganizations) i les persones
 * públiques (capacitat opcional 'perfilsPublics', listPublicProfiles, contracte únic de Codex CX-2), amb la cerca al
 * servidor i la pàgina següent de persones pel cursor opac (`nextCursor`, per username i id) que torna el port. Cap
 * blob congelat (CoreContentContext.agents) ni cap preloadedItem: només el port neutral (Model B).
 *
 * Pont CX-2 (bridge/c3_contract_bridge.patch de Codex, aplicat sobre este fitxer) · consumix `page.elements`,
 * reenvia `nextCursor`, usa `cerca` i valida cada pàgina amb fallesPaginaPerfilsPublics (DIRECTORI_INVALID).
 * Arbitratge de l'integrador (diferència deliberada) · Els errors de persones es propaguen des del port, però no
 * tomben /perfil: les entitats es continuen veient i la part de persones porta el seu propi error (`errorPersones`)
 * amb «Torna-ho a provar». Una fallada de les organitzacions és `estat: 'error'`. Sense 'perfilsPublics', només les
 * entitats; sense cap de les dues capacitats, buit (cap error). Les cancel·lacions no pinten res.
 * Gauntlet v1.2.28 · Una cerca nova o «Torna-ho a provar» del MATEIX abast (backend i capacitats) no buida res: les
 * dades bones d'abans es continuen veient amb `revalidant: true` (com useScopedResource) fins que arriba la lectura
 * nova; sense cursor (la pàgina següent és de la consulta nova) ni l'avís d'abans. 'loading' només la primera vegada
 * o amb un abast nou.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listPublicOrganizations, listPublicProfiles, teCapacitat } from '../../data/backendPort.js';
import { LIMIT_DIRECTORI_ENTITATS } from '../../data/contracte.js';
import { fallesPaginaPerfilsPublics } from '../../data/perfilsPublics.js';
import { abastDe, useConfigDeLApp } from '../pobles/useEntitatsDelPoble.js';

/* La pàgina de persones del contracte CX-2: per defecte 24 (1..50). */
export const LIMIT_DIRECTORI_PERSONES = 24;
const CAP = Object.freeze([]);
const esCancel = (error) => error?.name === 'AbortError';
/* teCapacitat sense llançar, com useEntitatsDelPoble. */
const teLaCapacitat = (capacitat) => {
  try { return teCapacitat(capacitat) === true; } catch { return false; }
};
/* Afig una pàgina de persones sense repetir cap id. */
const ambPagina = (persones, pagina) => {
  const ids = new Set(persones.map((fila) => String(fila.id)));
  return [...persones, ...pagina.filter((fila) => !ids.has(String(fila.id)))];
};
const paginaBuida = () => ({ elements: [], complete: true, nextCursor: null });
/* Gauntlet v1.2.28 (nit) · El contracte CX-2 accepta una cerca de 120 caràcters com a molt (capturaConsultaPerfilsPublics
   · DIRECTORI_INVALID): una cerca enganxada més llarga viaja retallada, sense partir cap parell subrogat, en lloc d'un
   avís fals de servidor amb un reintent que no pot funcionar. El filtre del client continua amb el text sencer. */
const MAXIM_CERCA_PERSONES = 120;
const cercaDePersones = (consulta) => {
  const tall = String(consulta || '').slice(0, MAXIM_CERCA_PERSONES);
  return tall.replace(/[\uD800-\uDBFF]$/, '') || null;
};
const paginaValida = (pagina) => {
  if (fallesPaginaPerfilsPublics(pagina).length) throw Object.assign(new TypeError('Pàgina pública invàlida.'), { code: 'DIRECTORI_INVALID' });
  return pagina;
};

/** El directori de /perfil per a la `consulta` (ja aplicada, sense rebots) i si cal demanar persones. */
export function useDirectoriGent({ consulta = '', ambPersones = true } = {}) {
  const config = useConfigDeLApp() || {};
  const configRef = useRef(config);
  configRef.current = config;
  const teEntitats = teLaCapacitat('directoriEntitats');
  const tePersones = ambPersones && teLaCapacitat('perfilsPublics');
  const [intent, setIntent] = useState(0);
  const abast = JSON.stringify([abastDe(config), teEntitats, tePersones]);
  const clau = JSON.stringify([consulta, abast, intent]);
  const [estat, setEstat] = useState({ clau: null, estat: 'loading', entitats: CAP, persones: CAP, cursor: null, error: null, errorPersones: null });
  const [carregantMes, setCarregantMes] = useState(false);
  const controlMes = useRef(null);

  useEffect(() => {
    const control = new AbortController();
    const { signal } = control;
    const cerca = cercaDePersones(consulta);
    const entitats = teEntitats
      ? Promise.resolve().then(() => listPublicOrganizations({ consulta, limit: LIMIT_DIRECTORI_ENTITATS, signal }, configRef.current))
      : Promise.resolve(CAP);
    const persones = tePersones
      ? Promise.resolve().then(() => listPublicProfiles({ cerca, limit: LIMIT_DIRECTORI_PERSONES, signal }, configRef.current))
        .then(paginaValida)
      : Promise.resolve(paginaBuida());
    Promise.allSettled([entitats, persones]).then(([deEntitats, dePersones]) => {
      if (signal.aborted) return;
      const pagina = dePersones.status === 'fulfilled' ? dePersones.value : paginaBuida();
      const error = deEntitats.status === 'rejected' && !esCancel(deEntitats.reason) ? deEntitats.reason : null;
      const errorPersones = dePersones.status === 'rejected' && !esCancel(dePersones.reason) ? dePersones.reason : null;
      setEstat({
        clau, abast, estat: error ? 'error' : 'ready', error, errorPersones,
        entitats: deEntitats.status === 'fulfilled' && Array.isArray(deEntitats.value) ? deEntitats.value : CAP,
        persones: pagina.elements, cursor: tePersones ? pagina.nextCursor : null
      });
    });
    return () => { control.abort(); controlMes.current?.abort(); controlMes.current = null; setCarregantMes(false); };
  }, [clau, abast, consulta, teEntitats, tePersones]);

  const actual = estat.clau === clau ? estat : null;
  const anterior = !actual && estat.abast === abast && estat.estat === 'ready' ? estat : null;
  const visible = actual || anterior;
  const cursor = actual?.cursor ?? null;
  /** La pàgina següent de persones (només si el port n'ha tornat el cursor). Un error no talla la llista. */
  const carregaMesPersones = useCallback(() => {
    if (!cursor || controlMes.current) return Promise.resolve();
    const control = new AbortController();
    controlMes.current = control;
    setCarregantMes(true);
    return Promise.resolve()
      .then(() => listPublicProfiles({ cerca: cercaDePersones(consulta), limit: LIMIT_DIRECTORI_PERSONES, cursor, signal: control.signal }, configRef.current))
      .then(paginaValida)
      .then((pagina) => {
        if (control.signal.aborted) return;
        setEstat((previ) => (previ.clau !== clau ? previ
          : { ...previ, persones: ambPagina(previ.persones, pagina.elements), cursor: pagina.nextCursor, errorPersones: null }));
      })
      .catch((error) => {
        if (control.signal.aborted || esCancel(error)) return;
        setEstat((previ) => (previ.clau !== clau ? previ : { ...previ, errorPersones: error }));
      })
      .finally(() => {
        if (controlMes.current === control) { controlMes.current = null; setCarregantMes(false); }
      });
  }, [clau, consulta, cursor]);

  const refresh = useCallback(() => setIntent((valor) => valor + 1), []);
  return useMemo(() => ({
    estat: visible ? visible.estat : 'loading',
    entitats: visible ? visible.entitats : CAP,
    persones: visible ? visible.persones : CAP,
    error: actual ? actual.error : null,
    errorPersones: actual ? actual.errorPersones : null,
    revalidant: Boolean(anterior),
    hiHaMesPersones: Boolean(cursor),
    tePersones,
    carregantMes,
    carregaMesPersones,
    refresh
  }), [actual, anterior, visible, cursor, tePersones, carregantMes, carregaMesPersones, refresh]);
}
