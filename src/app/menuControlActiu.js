/**
 * menuControlActiu.js — v1.2.29 · IDEA-396 + IDEA-397 · Costura final (REV3-CI-01): la fulla estàtica del menú de
 * CONTROL. És l'única peça dels modes del menú que viatja al nucli d'arrencada (sostre fn009), i per això és mínima.
 *
 *   · Un magatzem (`subscriuMenuControlActiu` / `menuControlActiu`) amb `null` (la reserva de sèrie) o les llistes
 *     d'identificadors `{ principals, sistema }` que publica el tros diferit (`publicaMenuControlActiu`).
 *   · `useSeccionsDelMenuActiu(reserva)` → `[principals, sistema]`: SidebarContent i MobileNav llegixen el MATEIX
 *     magatzem amb useSyncExternalStore (cap tearing entre les dues barres). La reserva és el parell de la v1.2.28
 *     d'App.jsx (NAV_SECTIONS, SYSTEM_SECTIONS). Amb `null` la tornen tal qual (les mateixes llistes: el mateix DOM);
 *     amb identificadors, els mapegen, en el seu ordre, sobre les seccions navegables (les dues llistes de la reserva
 *     juntes: totes les de la barra llevat del peu fix), i un identificador que no és navegable no es pinta.
 *   · `sincronitzaMenuControl(usuariId, externalConfig)`: el crida un efecte d'AppShell (després del primer pintat) cada
 *     vegada que canvien. Carrega amb import() el tros diferit (menuDelMode.js: capacitat, arrencada en fred, lectura
 *     compartida, clau per àmbit i persona, invalidació en eixir) i li passa `(usuariId, externalConfig)` (arguments
 *     posicionals, que pesen menys al nucli que un objecte). El tros fa manar l'última crida que rep. Una fallada de
 *     càrrega deixa la reserva, sense soroll.
 *   · `oblidaMenuControlEnEixir(usuariId)` (poliment REV3B-CI-MARGE): SessionContext la posa a DESPRES_DE_TANCAR.
 *     Carrega el mateix tros, també si encara no s'havia carregat, i n'espera `oblida`, que purga els modes de qui ix
 *     (el gestor invalida les lectures i els desats en vol). Un sol import() al nucli per a les dues coses. A diferència
 *     de la sincronització, una fallada rebutja: l'eixida l'avisa a la consola i continua (segur / oblitLocalSegur).
 *
 * Límits declarats (poliment de la costura v1.2.29):
 *   · REV3B-NUCLI-ORDRE-IMPORT · La fulla no porta torn propi: compta que les promeses d'import() d'un mateix mòdul es
 *     resolen en l'ordre en què s'han demanat, i el tros fa manar l'última crida que rep. Al build WP (fn009) l'import()
 *     és nu i això es complix. Al build web, Vite l'embolcalla amb __vitePreload, que espera les dependències CSS del
 *     tros: si el tros, o un mòdul que importa, portara CSS, una crida vella (en arrencar, sense persona) es podria
 *     resoldre després de la nova i manar ella. Per això el tros NO ha de portar CSS; ho comprova menuControlActiu.test.jsx.
 *   · NUC-REV-03 · El segon argument de then() només cobrix el rebuig de l'import() (un tros que no arriba). Una excepció
 *     dins del callback no la captura: que no hi haja ni soroll ni cap rebuig sense gestionar depén que `sincronitza`, al
 *     tros, no llance mai, tampoc en síncron (el seu try/catch; ho prova useSeccionsDelMenuControl.idea396.test.jsx).
 */
import { useSyncExternalStore } from 'react';

const oients = new Set();
let actiu = null;

export const subscriuMenuControlActiu = (oient) => {
  oients.add(oient);
  return () => oients.delete(oient);
};

export const menuControlActiu = () => actiu;

/** Només el tros diferit (i les proves): `null` torna a la reserva de sèrie. useSyncExternalStore ignora el repetit. */
export function publicaMenuControlActiu(ids) {
  actiu = ids;
  oients.forEach((oient) => oient());
}

const tros = () => import('./menuDelMode.js');

export function sincronitzaMenuControl(usuariId, externalConfig) {
  tros().then((diferit) => diferit.sincronitza(usuariId, externalConfig), () => {});
}

export const oblidaMenuControlEnEixir = (usuariId) => tros().then((diferit) => diferit.oblida(usuariId));

export function useSeccionsDelMenuActiu(reserva) {
  const ids = useSyncExternalStore(subscriuMenuControlActiu, menuControlActiu, menuControlActiu);
  const pren = (llista) => llista.flatMap((id) => reserva.flat().filter((seccio) => seccio.id === id));
  return ids ? [pren(ids.principals), pren(ids.sistema)] : reserva;
}
