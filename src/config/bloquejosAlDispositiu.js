/**
 * bloquejosAlDispositiu.js — v1.2.28 · C1 (MOD-UGC-01) · El record d'este
 * dispositiu dels bloquejos que el servidor ja ha confirmat a qui mira, perquè
 * la moderació falle TANCADA mentre la llista remota carrega o falla: en fred
 * (arrencar l'App, recarregar) el text de qui has bloquejat no es pinta ni un
 * instant.
 *
 * DECISIÓ DE PRIVACITAT (la més estreta de les possibles; correccions_nucli_cl27_1,
 * grup «moderacio», governanca_pendent b):
 *   · Només en remot i amb sessió: ni la llavor, ni el local, ni el convidat.
 *   · Només les claus `[tipus]:[id]` (persona, entitat o publicació) que la
 *     MATEIXA persona ha bloquejat i el servidor ha confirmat. Cap nom, cap
 *     data, cap motiu, res de cap altra persona.
 *   · Una sola entrada per dispositiu, lligada a l'àmbit (backend + persona):
 *     una altra persona en el mateix aparell no la veu mai (no casa l'àmbit)
 *     i la seua primera llista la sobreescriu.
 *   · Fitada al sostre del servidor (1.000 bloquejos per persona, 2610201500)
 *     i, per damunt de tot, a LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU: BOOTSTRAP mana
 *     no desar mai síncronament més de 10 KB, i 1.000 claus en farien ~47 KB.
 *     Hi caben unes 200 claus de persona; les que no hi caben tornen al
 *     comportament d'abans de la v1.2.28 (s'amaguen quan arriba la llista
 *     remota), i les que hi caben continuen amagant-se des del primer pintat.
 *   · S'esborra en eixir de la sessió (SessionContext · DESPRES_DE_TANCAR) i
 *     quan la llista confirmada queda buida.
 * Es llig i s'escriu amb storage.js (síncrona per contracte, L1/L2 de
 * tractor-persistencia). Una entrada amb una forma que no és la d'ací no val.
 */
import { delVal, getVal, setVal } from './storage.js';

export const CLAU_BLOQUEJOS_AL_DISPOSITIU = 'bloquejos-confirmats';
export const MAXIM_BLOQUEJOS_AL_DISPOSITIU = 1000;
export const LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU = 10000;
const bytes = (valor) => new TextEncoder().encode(JSON.stringify(valor)).length;
/* Els tipus de la llista (TIPUS_BLOQUEJAT i el bloqueig opac per publicació)
   i l'id que accepta public.bloquejos. Un valor que no és text no hi casa. */
const CLAU_VALIDA = /^(persona|entitat|publicacio):[\w.:~-]{1,200}$/;
const valides = (claus) => Array.isArray(claus) && claus.length <= MAXIM_BLOQUEJOS_AL_DISPOSITIU && claus.every((k) => CLAU_VALIDA.test(k));
const llig = () => getVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, null);

/** Les claus confirmades de `ambit` desades en este dispositiu, o una llista buida. */
export function llegeixBloquejosAlDispositiu(ambit) {
  const entrada = llig();
  return entrada?.ambit === ambit && valides(entrada.claus) ? entrada.claus : [];
}

/** Desa les claus confirmades de `ambit` (només si canvien); sense cap clau, oblida l'entrada. */
export function desaBloquejosAlDispositiu(ambit, claus) {
  const netes = [...new Set(claus)].filter((k) => CLAU_VALIDA.test(k)).sort().slice(0, MAXIM_BLOQUEJOS_AL_DISPOSITIU);
  if (!netes.length) return void delVal(CLAU_BLOQUEJOS_AL_DISPOSITIU);
  /* Codex CX-3 · BOOTSTRAP (10 KB síncrons): es retallen les claus que no hi caben, en ordre estable. */
  while (netes.length > 1 && bytes({ ambit, claus: netes }) > LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU) netes.length = Math.floor(netes.length * 0.95);
  const entrada = llig();
  if (entrada?.ambit !== ambit || !valides(entrada.claus) || String(entrada.claus) !== String(netes)) {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit, claus: netes });
  }
}

/** L'oblit de l'eixida: l'entrada de `usuariId` (o qualsevol, si no se sap de qui és). La d'una altra persona es queda. */
export function oblidaBloquejosAlDispositiu(usuariId = null) {
  const entrada = llig();
  let persona = null;
  try { persona = JSON.parse(entrada.ambit)[1]; } catch { /* sense entrada, o d'una forma estranya */ }
  if (entrada && (usuariId == null || persona == null || String(persona) === String(usuariId))) delVal(CLAU_BLOQUEJOS_AL_DISPOSITIU);
}
