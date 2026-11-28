/**
 * normalitzacioDeLaFitxa.js — v1.2.28 · VER-9 (Onada 2.2; informe
 * informe_ver9_caca_fantasmes_v1228.md §4.2.2) · On porta la barra
 * d'adreces una fitxa pública ja resolta que s'ha obert per un àlies.
 *
 * Llei d'Enllaços Eterna: cap URL compartida es trenca. La fitxa s'obri per
 * on s'obriga (App.jsx munta sis famílies prefixades i quatre rutes netes) i,
 * resolta, la SPA reescriu l'adreça amb replace (cap entrada nova a
 * l'historial) cap a:
 *   · la ruta neta, si la identitat en té (rutaPublicaDePerfil d'un sol tram:
 *     /socdepoble, /javillinares, /rentonar, /iaia): /empresa/socdepoble,
 *     /empresa/soc-de-poble, /gent/0001, /gent/javillinares, /grup/rentonar,
 *     /grup/el-rentonar, /perfil/iaia-maria, /perfil/<id de la IAIA>…;
 *     Gauntlet v1.2.28 · però mai una organització (entitat o grup) oberta per
 *     UUID: /socdepoble i /rentonar la busquen pel slug dins del poble actiu, i
 *     l'UUID pot ser d'un altre poble (la regla de baix). /javillinares i /iaia
 *     sí, perquè es resolen per id;
 *   · des d'una família que només és àlies (/entitats/, i /perfil/ d'una
 *     fitxa que no és IA), la família pròpia amb la MATEIXA clau: la clau és
 *     la que ja s'ha resolt, i un slug només és únic dins d'un poble (canviar
 *     un UUID per un slug podria obrir una altra fitxa en un altre poble);
 *   · Gauntlet v1.2.28 · un grup obert per /empresa/ (Connexions i Seguidors
 *     no saben si una organització és un grup: el DTO només diu 'entitat'),
 *     cap a /grup/ amb la MATEIXA clau, per la mateixa raó.
 * Qualsevol altra ruta es queda com és: la canònica ja la declara el <head>.
 * Pur: cap React ni xarxa.
 */
import { rutaDePerfil } from '../../config/navigation.js';
import { FORMA_UUID, rutaPublicaDePerfil } from '../../config/metadadesDePerfil.js';

/* Les famílies que App.jsx accepta però que cap emissor no ha d'escriure. */
const FAMILIES_ALIES = new Set(['entitats', 'perfil']);
/* Una família real però d'un altre tipus: /empresa/ d'un grup. /empresa/ ↔ /ajuntament/ no (conflicte previ, pendent del Mestre). */
const esFamiliaDAlies = (familia, perfil) => (FAMILIES_ALIES.has(familia) && !(familia === 'perfil' && perfil.tipus === 'ia'))
  || (familia === 'empresa' && perfil.tipus === 'grup');

const descodifica = (tros) => {
  try { return decodeURIComponent(tros); } catch { return null; }
};

/**
 * La ruta cap on s'ha de normalitzar `pathname` (sense consulta ni fragment)
 * per a la fitxa `perfil`, o null si ja és bona o no es pot saber.
 * `rutaPublica` és la de la fitxa (rutaPublicaDePerfil), si ja es té.
 */
export function rutaDeNormalitzacio(pathname, perfil, rutaPublica = rutaPublicaDePerfil(perfil)) {
  const trossos = /^\/([^/?#]+)\/([^/?#]+)\/?$/.exec(typeof pathname === 'string' ? pathname : '');
  if (!trossos || !perfil || typeof rutaPublica !== 'string' || !rutaPublica.startsWith('/')) return null;
  const [, familia, clauCodificada] = trossos;
  const clau = descodifica(clauCodificada);
  const organitzacioPerUuid = (perfil.tipus === 'entitat' || perfil.tipus === 'grup') && FORMA_UUID.test(clau ?? '');
  let desti = null;
  if (!rutaPublica.slice(1).includes('/') && !organitzacioPerUuid) desti = rutaPublica;
  else if (esFamiliaDAlies(familia, perfil)) {
    desti = clau ? rutaDePerfil(perfil.kind === 'city_hall' ? 'ajuntament' : perfil.tipus, clau) : null;
  }
  return desti && desti !== pathname ? desti : null;
}
