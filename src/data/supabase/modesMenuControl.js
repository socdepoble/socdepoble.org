// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { getCurrentUser, getResolvedConfig, rpc } from './runtime.js';
import { capturaSessio, esBackendDeSessio } from '../identitat.js';
import { creaAdaptadorModesMenuControl } from '../modesMenuControlAdaptador.js';
const manager = creaAdaptadorModesMenuControl({ capturaSessio, rpc, getContext(config) {
  const resolved = getResolvedConfig(config);
  if (!esBackendDeSessio(resolved)) throw new DOMException('Ha canviat el backend.', 'AbortError');
  return { userId: getCurrentUser()?.id ?? null, tenantId: resolved.tenantId,
    endpoint: resolved.supabaseUrl, mode: resolved.runtimeDataMode, config: resolved };
} });
export const lligModesMenuControl = config => manager.lligModesMenuControl(config);
export const desaModeMenuControl = (mode, version, config) => manager.desaModeMenuControl(mode, version, config);
export const desaModesMenuControlUsuari = (state, version, config) => manager.desaModesMenuControlUsuari(state, version, config);
export const restauraModeMenuControl = (version, config) => manager.restauraModeMenuControl(version, config);
