/**
 * BarraCercaConversa.jsx — Barra de cerca intra-conversa (v1.2.25 · Lot G1).
 *
 *  · Cerca sobre els missatges visibles de la conversa (plegant accents via `plega`,
 *    excloent esborrats, bloquejats i xifrats no verificats).
 *  · Compatible amb el motor pur de Codex (`cercadorExtern` opcional); sense ell,
 *    filtra de forma 100 % operativa els missatges carregats.
 *  · Navegació per fletxes `↑` / `↓`, `Enter` / `Shift+Enter` i `Escape` (tanca
 *    i retorna el focus a la lupa de la capçalera).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CircleX, Search, X } from 'lucide-react';
import { useFullDiferit } from '../../../config/fullDiferit.js';
import { plega } from '../../search/indexCerca.js';
import cssV1225 from '../../../css/diferit-xat-v1225.css?inline';
import { textXatV1225 } from '../i18nVistesXatV1225.js';

const CAP = Object.freeze([]);
const noop = () => {};

/* Gauntlet v1.2.28 · Les paraules de la consulta amb qualsevol lletra, marca, xifra o pictograma (emojis, ciríl·lic,
   àrab, grec…): les fitxes de la llista ([a-z0-9]) les deixaven buides. Sense cap paraula així (una bandera, «?»), la
   consulta plegada sencera, com a subcadena: el que feia la cerca dins de la conversa abans de la v1.2.28. */
const RE_FORA_DE_PARAULA = /[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}]+/u;
function paraulesDeLaConsulta(consulta) {
  const plegada = plega(consulta);
  const paraules = [...new Set(plegada.split(RE_FORA_DE_PARAULA).filter(Boolean))];
  return paraules.length ? paraules : (plegada ? [plegada] : []);
}

/** Cerca pura sobre els missatges d'una conversa; retorna IDs del més recent al més antic.
 * v1.2.28 · C1 · Per paraules i totes alhora, com la cerca de la llista (cercaXat.js · fitxes), i mai en els avisos
 * de sistema (no tenen bombolla on saltar). */
export function cercaMissatgesConversa(missatges, consulta) {
  const llista = paraulesDeLaConsulta(String(consulta ?? ''));
  if (!llista.length) return [];
  const trobats = [];
  for (let i = (missatges?.length || 0) - 1; i >= 0; i -= 1) {
    const m = missatges[i];
    if (!m || m.id == null || m.tipus === 'sistema' || m.esborrat || m.esborratAl || m.bloquejat || m.amagat) continue;
    if (m.seguretat?.xifrat && m.seguretat?.verificat !== true) continue;
    const text = [m.text, m.author, m.autorNom, m.metadades?.adjunt?.nom, m.metadades?.llista?.titol]
      .filter(Boolean)
      .join(' ');
    const plegat = plega(text);
    if (llista.every((f) => plegat.includes(f))) trobats.push(String(m.id));
  }
  return trobats;
}

export default function BarraCercaConversa({
  id,
  missatges = CAP,
  cercadorExtern = null,
  resultatsExterns = null,
  onCanviaConsulta = null,
  carregantExtern = false,
  errorExtern = null,
  onVesAlMissatge = noop,
  onTanca = noop,
  idioma = 'ca'
}) {
  const arrelRef = useRef(null);
  const inputRef = useRef(null);
  useFullDiferit(arrelRef, 'xat-v1225', cssV1225);

  const [consulta, setConsulta] = useState('');
  /* v1.2.28 · C1 · El cursor és l'id del resultat triat, no la posició: un missatge nou, un ✓✓ o una reacció fan una
     llista nova i, per posició, tornaven a saltar (i a moure la conversa) o canviaven de missatge. null: el més recent. */
  const [idActiu, setIdActiu] = useState(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  /* Costura C1+G1 (Codex C6b): notifica canvis de consulta fora del render per a cerques RPC asíncrones. */
  useEffect(() => {
    if (typeof onCanviaConsulta !== 'function') return undefined;
    onCanviaConsulta(consulta.trim());
    return undefined;
  }, [consulta, onCanviaConsulta]);

  const coincidencies = useMemo(() => {
    const net = consulta.trim();
    if (!net) return CAP;
    if (Array.isArray(resultatsExterns)) {
      return resultatsExterns.map((x) => String(typeof x === 'object' ? x?.id : x)).filter(Boolean);
    }
    if (typeof cercadorExtern === 'function') {
      const externs = cercadorExtern(missatges, net);
      /* Nunca consumir Promises en render (contracte C6b). */
      if (Array.isArray(externs)) return externs.map((x) => String(typeof x === 'object' ? x?.id : x)).filter(Boolean);
    }
    return cercaMissatgesConversa(missatges, net);
  }, [missatges, consulta, cercadorExtern, resultatsExterns]);

  const total = coincidencies.length;
  const posicio = idActiu == null ? -1 : coincidencies.indexOf(idActiu);
  const indexActiu = posicio >= 0 ? posicio : 0;
  const objectiu = total > 0 ? coincidencies[indexActiu] : null;
  const enfocaSaltRef = useRef(false);
  const ultimSaltRef = useRef(null);

  /* Només salta quan canvia el missatge triat; el primer queda fixat com a cursor. Gauntlet v1.2.28 · També quan una
     tecla nova deixa el mateix primer resultat (el cursor tornava a null i la primera coincidència nova feia saltar). */
  useEffect(() => {
    if (objectiu == null) { ultimSaltRef.current = null; return; }
    if (ultimSaltRef.current === objectiu) {
      if (idActiu == null) setIdActiu(objectiu);
      return;
    }
    ultimSaltRef.current = objectiu;
    const enfoca = enfocaSaltRef.current;
    enfocaSaltRef.current = false;
    onVesAlMissatge(objectiu, { enfoca });
    setIdActiu(objectiu);
  }, [objectiu, idActiu, onVesAlMissatge]);

  /* Els botons ↑/↓ porten el focus a la bombolla; Enter des del camp el deixa al camp (enfoca: false). */
  const ves = (pas, enfoca) => {
    if (!total) return;
    const desti = coincidencies[(indexActiu + pas + total) % total];
    if (desti === objectiu) { onVesAlMissatge(desti, { enfoca }); return; }
    enfocaSaltRef.current = enfoca;
    setIdActiu(desti);
  };
  const vesAnterior = (enfoca = true) => ves(1, enfoca);
  const vesSeguent = (enfoca = true) => ves(-1, enfoca);

  const estat = consulta.trim()
    ? (errorExtern
      ? String(errorExtern)
      : carregantExtern
        ? textXatV1225(idioma, 'cercaConversa.carregant')
        : total > 0
          ? textXatV1225(idioma, 'cercaConversa.comptador', { actual: indexActiu + 1, total })
          : textXatV1225(idioma, 'cercaConversa.capResultat'))
    : '';

  return (
    <div
      ref={arrelRef}
      id={id}
      className="sdp-xat-cerca-conversa"
      role="search"
      aria-label={textXatV1225(idioma, 'cercaConversa.regio')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onTanca();
        }
      }}
    >
      <div className="sdp-xat-cerca-conversa__camp">
        <Search size={18} aria-hidden="true" focusable="false" />
        <label className="sdp-nomes-lector" htmlFor={`${id}-input`}>
          {textXatV1225(idioma, 'cercaConversa.etiqueta')}
        </label>
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="search"
          className="sdp-xat-cerca-conversa__input"
          autoComplete="off"
          value={consulta}
          placeholder={textXatV1225(idioma, 'cercaConversa.placeholder')}
          onChange={(e) => { setConsulta(e.target.value); setIdActiu(null); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) vesSeguent(false);
              else vesAnterior(false);
            }
          }}
        />
        {consulta ? (
          <button
            type="button"
            className="sdp-xat-icona"
            aria-label={textXatV1225(idioma, 'cercaConversa.neteja')}
            title={textXatV1225(idioma, 'cercaConversa.neteja')}
            onClick={() => { setConsulta(''); setIdActiu(null); inputRef.current?.focus(); }}
          >
            <CircleX size={18} aria-hidden="true" focusable="false" />
          </button>
        ) : null}
      </div>
      <span className="sdp-xat-cerca-conversa__estat" role="status" aria-live="polite">
        {estat}
      </span>
      <div className="sdp-xat-cerca-conversa__accions">
        <button
          type="button"
          className="sdp-xat-icona"
          aria-label={textXatV1225(idioma, 'cercaConversa.anterior')}
          title={textXatV1225(idioma, 'cercaConversa.anterior')}
          disabled={total === 0}
          onClick={() => vesAnterior(true)}
        >
          <ChevronUp size={20} aria-hidden="true" focusable="false" />
        </button>
        <button
          type="button"
          className="sdp-xat-icona"
          aria-label={textXatV1225(idioma, 'cercaConversa.seguent')}
          title={textXatV1225(idioma, 'cercaConversa.seguent')}
          disabled={total === 0}
          onClick={() => vesSeguent(true)}
        >
          <ChevronDown size={20} aria-hidden="true" focusable="false" />
        </button>
        <button
          type="button"
          className="sdp-xat-icona"
          aria-label={textXatV1225(idioma, 'cercaConversa.tanca')}
          title={textXatV1225(idioma, 'cercaConversa.tanca')}
          onClick={onTanca}
        >
          <X size={20} aria-hidden="true" focusable="false" />
        </button>
      </div>
    </div>
  );
}
