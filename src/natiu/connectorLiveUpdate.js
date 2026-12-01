/* Onada IDEA-474 (r31) · El connector natiu @capawesome/capacitor-live-update, pel pont de Capacitor i
   sense importar el seu JS de npm: cap byte del paquet entra a cap tros. Un connector per nucli (el
   registre de Capacitor és global i un segon registerPlugin del mateix nom avisa a la consola), com
   avisosPushNatius.js. Torna null fora d'Android i iOS o en un binari sense el connector (la build 32). */
import { Capacitor, registerPlugin } from '@capacitor/core';

export const CONNECTOR_LIVE_UPDATE = 'LiveUpdate';
const PLATAFORMES = new Set(['android', 'ios']);
const CONNECTORS = new WeakMap();

export const nucliPerDefecte = () => ({ Capacitor, registerPlugin });

/** El connector (el Proxy del pont), o null. SÍNCRONA. Mai llança. */
export function connectorLiveUpdate(nucli = nucliPerDefecte()) {
  try {
    const pont = nucli && nucli.Capacitor;
    const registra = nucli && nucli.registerPlugin;
    if (!pont || typeof pont.getPlatform !== 'function' || typeof pont.isPluginAvailable !== 'function' || typeof registra !== 'function') return null;
    if (!PLATAFORMES.has(pont.getPlatform())) return null;
    if (!pont.isPluginAvailable(CONNECTOR_LIVE_UPDATE)) return null;
    if (!CONNECTORS.has(registra)) CONNECTORS.set(registra, registra(CONNECTOR_LIVE_UPDATE));
    return CONNECTORS.get(registra) || null;
  } catch {
    return null;
  }
}
