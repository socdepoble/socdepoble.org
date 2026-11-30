// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { normalitzaModeMenuControl, normalitzaEstatModesMenuControl, normalitzaRespostaModesMenu,
  normalitzaCanonicModesMenu, normalitzaPersonalModesMenu, canonicModesMenuInicial,
  estatModesMenuBuit, capturaVersioModesMenu, errorModesMenu } from './modesMenuControl.js';
import { avisaCanviModesMenuControl } from './modesMenuControlLectura.js';
const instances = new Set();
const abort = () => { throw new DOMException('Ha canviat la sessió o el backend.', 'AbortError'); };
const denied = () => { throw errorModesMenu('MODES_MENU_SENSE_PERMIS', 'Cal autorització per canviar este mode.'); };
const conflict = () => { throw errorModesMenu('MODES_MENU_CONFLICTE', 'El menú ha canviat; recarrega abans de desar.'); };
/** Hook per a DESPRES_DE_TANCAR. Esborra només la memòria privada del client;
 * els modes del compte continuen al servidor. També invalida operacions en vol i el store reactiu.
 */
export function oblidaModesMenuEnEixir(userId) {
  if (typeof userId !== 'string' || !userId || userId.length > 256) return;
  for (const instance of instances) instance.purga(userId);
  avisaCanviModesMenuControl();
}
export function creaAdaptadorModesMenuControl({ getContext, capturaSessio, rpc = null,
  autoritzaCanonic = async () => false } = {}) {
  if (typeof getContext !== 'function' || typeof capturaSessio !== 'function') throw new TypeError('Falta un context de sessió.');
  const canonic = new Map(), personal = new Map();
  let closed = false, generation = 0;
  const scopeKey = context => JSON.stringify([context.endpoint, context.mode, context.tenantId]);
  const privateKey = context => JSON.stringify([scopeKey(context), context.userId]);
  function capture(config = {}) {
    const raw = getContext(config), context = Object.freeze({ userId: raw.userId, tenantId: raw.tenantId,
      endpoint: raw.endpoint, mode: raw.mode, config: raw.config ? Object.freeze({ ...raw.config }) : undefined });
    const session = capturaSessio(), epoch = generation, signal = config.signal;
    if (!context.tenantId || typeof context.tenantId !== 'string' || typeof context.endpoint !== 'string'
        || !['local','seed','remote'].includes(context.mode) || (context.userId !== null && typeof context.userId !== 'string'))
      throw errorModesMenu('MODES_MENU_SCOPE', 'Falta un poble o un backend vàlid.');
    const key = scopeKey(context);
    const check = () => {
      session(); signal?.throwIfAborted();
      const now = getContext(config);
      if (closed || scopeKey(now) !== key || now.userId !== context.userId || generation !== epoch) abort();
    };
    check();
    return { context, key, pkey: privateKey(context), check, signal };
  }
  function put(map, key, value) {
    const previous = map.get(key);
    if (previous && (previous.versio > value.versio || (previous.versio === value.versio && JSON.stringify(previous) !== JSON.stringify(value)))) conflict();
    if (!map.has(key) && map.size >= 32) throw errorModesMenu('MODES_MENU_LIMIT', 'Massa espais locals de menú oberts.');
    map.set(key, value); return value;
  }
  const initialPersonal = () => normalitzaPersonalModesMenu({ versio: 0, estat: estatModesMenuBuit() });
  const current = c => normalitzaRespostaModesMenu({ canonic: canonic.get(c.key) ?? canonicModesMenuInicial(),
    personal: c.context.userId ? personal.get(c.pkey) ?? initialPersonal() : null });
  async function transport(c, method, body) {
    c.check();
    if (typeof rpc !== 'function') throw errorModesMenu('MODES_MENU_NO_DISPONIBLE', 'El servidor de modes no està activat.');
    try {
      const result = await rpc(method, body, c.context.config, { signal: c.signal });
      c.check(); return result;
    } catch (cause) {
      c.check();
      if (cause?.code === 'PT409' || cause?.postgrestCode === 'PT409' || cause?.sqlstate === 'PT409') conflict();
      throw cause;
    }
  }
  const api = {
    async lligModesMenuControl(config = {}) {
      const c = capture(config);
      if (c.context.mode !== 'remote') return current(c);
      const result = normalitzaRespostaModesMenu(await transport(c, 'menu_control_read', { p_tenant_id: c.context.tenantId }, config));
      if (Boolean(result.personal) !== Boolean(c.context.userId)) throw errorModesMenu('MODES_MENU_ESQUEMA', 'Resposta personal inconsistent amb la sessió.');
      if (result.canonic.versio < current(c).canonic.versio || (result.personal && result.personal.versio < current(c).personal.versio)) conflict();
      c.check(); put(canonic, c.key, result.canonic);
      if (result.personal) put(personal, c.pkey, result.personal);
      return result;
    },
    async desaModeMenuControl(input, expectedVersion, config = {}) {
      const mode = normalitzaModeMenuControl(input, { canonic: true }), version = capturaVersioModesMenu(expectedVersion), c = capture(config);
      if (!c.context.userId) denied();
      let result;
      if (c.context.mode === 'remote') result = normalitzaCanonicModesMenu(await transport(c, 'menu_control_save_canonical', {
        p_tenant_id: c.context.tenantId, p_mode: mode, p_expected_version: version }, config));
      else {
        if (!await autoritzaCanonic(c.context)) denied(); c.check();
        if (current(c).canonic.versio !== version) conflict();
        result = normalitzaCanonicModesMenu({ versio: version + 1, mode });
      }
      c.check();
      if (result.versio !== version + 1 || JSON.stringify(result.mode) !== JSON.stringify(mode)) throw errorModesMenu('MODES_MENU_ACK', 'Confirmació canònica inconsistent.');
      return put(canonic, c.key, result);
    },
    async desaModesMenuControlUsuari(input, expectedVersion, config = {}) {
      const estat = normalitzaEstatModesMenuControl(input), version = capturaVersioModesMenu(expectedVersion), c = capture(config);
      if (!c.context.userId) denied();
      let result;
      if (c.context.mode === 'remote') result = normalitzaPersonalModesMenu(await transport(c, 'menu_control_save_personal', {
        p_tenant_id: c.context.tenantId, p_state: estat, p_expected_version: version }, config));
      else {
        if (current(c).personal.versio !== version) conflict();
        result = normalitzaPersonalModesMenu({ versio: version + 1, estat });
      }
      c.check();
      if (result.versio !== version + 1 || JSON.stringify(result.estat) !== JSON.stringify(estat)) throw errorModesMenu('MODES_MENU_ACK', 'Confirmació personal inconsistent.');
      return put(personal, c.pkey, result);
    },
    async restauraModeMenuControl(expectedVersion, config = {}) {
      const version = capturaVersioModesMenu(expectedVersion), c = capture(config);
      if (!c.context.userId) denied();
      let result;
      if (c.context.mode === 'remote') result = normalitzaRespostaModesMenu(await transport(c, 'menu_control_reset', {
        p_tenant_id: c.context.tenantId, p_expected_version: version }, config));
      else {
        const row = current(c).personal;
        if (row.versio !== version) conflict();
        result = normalitzaRespostaModesMenu({ canonic: current(c).canonic,
          personal: { versio: version + 1, estat: { modes: row.estat.modes, actiuId: null } } });
      }
      c.check();
      if (!result.personal || result.personal.versio !== version + 1 || result.personal.estat.actiuId !== null) throw errorModesMenu('MODES_MENU_ACK', 'Confirmació de restauració inconsistent.');
      put(canonic, c.key, result.canonic); put(personal, c.pkey, result.personal); return result;
    },
    purga(userId) {
      generation++;
      for (const key of personal.keys()) if (JSON.parse(key)[1] === userId) personal.delete(key);
    },
    destroy() { closed = true; personal.clear(); canonic.clear(); instances.delete(api); }
  };
  instances.add(api);
  return Object.freeze(api);
}
