/** v1.2.28 · C1 (MOD-UGC-02) · La Safata de moderació a Supabase: una sola RPC de només lectura. */
import { capturaSessio } from '../identitat.js';
import { esRpcAbsent, getResolvedConfig, rpc } from './runtime.js';
import { filaDenunciaModeracio, filtreDenunciesModeracio } from '../moderacio/denunciesModeracio.js';

const error = (code, missatge, cause) => Object.assign(new Error(missatge), { code, cause });

export async function llistaDenunciesModeracio(filtre = {}, config = {}) {
  const { estat, limit } = filtreDenunciesModeracio(filtre);
  if (getResolvedConfig(config).runtimeDataMode !== 'remote') {
    throw error('MODERACIO_DENUNCIES_NO_DISPONIBLE', 'La Safata de moderació requerix el servidor.');
  }
  const check = capturaSessio();
  let resposta;
  try {
    resposta = await rpc('llista_denuncies_moderacio', { p_estat: estat, p_limit: limit }, config, { signal: config.signal });
  } catch (causa) {
    if (esRpcAbsent(causa)) throw error('MODERACIO_DENUNCIES_NO_DISPONIBLE', 'Este servidor encara no té la Safata de moderació.', causa);
    if (causa?.sqlstate === '42501' || causa?.status === 403) throw error('MODERACIO_DENUNCIES_SENSE_PERMIS', 'Cal l’administració amb segon factor.', causa);
    throw causa;
  }
  check();
  if (!Array.isArray(resposta) || resposta.length > limit) throw new TypeError('Safata de moderació invàlida.');
  const files = resposta.map(filaDenunciaModeracio);
  if (files.some((f) => f.estat !== estat) || new Set(files.map((f) => f.id)).size !== files.length) throw new TypeError('Safata de moderació incongruent.');
  return files;
}
