/* CX-2 · Només RPC consentida: mai select sobre public.profiles. */
import { getResolvedConfig, rpc } from './runtime.js';
import { capturaConsultaPerfilsPublics, paginaPerfilsBuida, paginaPerfilsDeFiles } from '../perfilsPublics.js';
async function lectura(consulta, config) {
  const signals = [...new Set([consulta.signal, config.signal].filter(v => v !== undefined))];
  for (const s of signals) {
    if (!s || typeof s.addEventListener !== 'function' || typeof s.removeEventListener !== 'function') throw new TypeError('AbortSignal invàlid.');
    if (s.aborted) throw new DOMException('Operació cancel·lada.', 'AbortError');
  }
  const control = new AbortController();
  const cancel = () => control.abort(new DOMException('Operació cancel·lada.', 'AbortError'));
  const timeoutMs = config.terminiMs === undefined ? 3000 : config.terminiMs;
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) throw new TypeError('Termini de lectura invàlid.');
  let rejectAbort;
  const aborted = new Promise((_resolve, reject) => { rejectAbort = reject; });
  const stop = () => rejectAbort(control.signal.reason);
  control.signal.addEventListener('abort', stop, { once: true });
  const registered = [];
  let timer;
  try {
    for (const s of signals) { s.addEventListener('abort', cancel, { once: true }); registered.push(s); }
    timer = setTimeout(() => control.abort(Object.assign(new Error('El directori no ha respost a temps.'), { name: 'TimeoutError', codi: 'backend-inabastable' })), timeoutMs);
    const work = Promise.resolve().then(() => {
      if (control.signal.aborted) throw control.signal.reason;
      return rpc('directori_persones_publiques', { p_limit: consulta.limit + 1,
        p_after_username: consulta.despres?.username ?? null, p_after_id: consulta.despres?.id ?? null,
        p_cerca: consulta.cerca }, config, { signal: control.signal });
    }).then(files => {
      if (control.signal.aborted) throw control.signal.reason;
      return paginaPerfilsDeFiles(files, consulta);
    });
    return await Promise.race([work, aborted]);
  } finally {
    clearTimeout(timer);
    for (const s of registered) s.removeEventListener('abort', cancel);
    control.signal.removeEventListener('abort', stop);
  }
}
export async function listPublicProfiles(opcions = {}, config = {}) {
  const consulta = capturaConsultaPerfilsPublics(opcions);
  if (config.signal?.aborted) throw new DOMException('Operació cancel·lada.', 'AbortError');
  const resolved = getResolvedConfig(config);
  if (['seed', 'local'].includes(resolved.runtimeDataMode)) return paginaPerfilsBuida();
  if (!resolved.hasSupabaseConfig) throw Object.assign(new Error('El directori públic no està disponible.'), { code: 'sense-capacitat' });
  return lectura(consulta, config);
}
