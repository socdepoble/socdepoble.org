/**
 * src/natiu/magatzemOtaProtegit.js — Onada v1.2.30 (build 33, Carril 1, T2.3) · El magatzem natiu protegit de
 * l'estat de l'OTA.
 *
 * El contracte (tooling/ota/contract.capawesome.v2.json, «restoration») demana que el diari, la marca d'aigua i el
 * comptador de fallades visquen en un emmagatzematge natiu durable i protegit, amb un sol escriptor: no al
 * localStorage del WebView, que qualsevol script de l'origen pot llegir i reescriure i que el WebView escriu a disc
 * amb retard. El connector propi «MagatzemProtegit» (MagatzemProtegitPlugin.java i ControladorSdp.swift, sense npm)
 * guarda cada clau en un fitxer de l'App, fora de la còpia de seguretat, amb escriptura atòmica i sincronitzada:
 * AtomicFile a noBackupFilesDir a Android; Application Support amb .atomic, protecció de fitxer i exclòs de
 * la còpia a iOS. Només admet les tres claus de CLAUS_PROTEGIDES (també el natiu en té la llista).
 *
 * La forma que veu actualitzacioOta.js és la d'un Storage síncron (getItem/setItem/removeItem) sobre un mirall en
 * memòria, més dues passes asíncrones: `prepara()` llig les tres claus del natiu una sola vegada abans de restaurar
 * el diari, i `confirma()` espera que totes les escriptures pendents siguen al disc (la cua serialitza: un sol
 * escriptor) i rebutja si alguna ha fallat. Sense pont o sense connector, prepara() rebutja i l'OTA queda sense
 * magatzem (fail-closed: cap baixada es programa). Les claus antigues del localStorage no s'importen mai (un valor
 * que qualsevol script pot escriure no és un estat de confiança): s'esborren després d'una lectura nativa bona.
 * Cada crida al pont porta un tall (gotcha de Capacitor 261026: una promesa d'un connector pot no tornar mai).
 * Mai escriu a la consola.
 */
import { CLAUS_MAGATZEM_OTA } from './otaPolitica.js';

export const CONNECTOR_MAGATZEM = 'MagatzemProtegit';
/** La clau del comptador de fallades de baixada (la mateixa que CLAU_FALLADES_BAIXADA_OTA d'actualitzacioOta.js). */
export const CLAU_FALLADES_PROTEGIDA = 'sdp.ota.fallades-baixada.v1';
/** Les úniques claus que el magatzem admet, en el mateix ordre que les llistes natives. */
export const CLAUS_PROTEGIDES = Object.freeze([CLAUS_MAGATZEM_OTA.estat, CLAUS_MAGATZEM_OTA.marcaAigua, CLAU_FALLADES_PROTEGIDA]);
/** Sostre d'un valor (els mateixos 16 KiB que el natiu). El diari i la marca en fan uns pocs centenars. */
export const MIDA_MAXIMA_VALOR_PROTEGIT = 16_384;
export const TEMPS_MAXIM_MAGATZEM_MS = 4000;

const esClau = (clau) => CLAUS_PROTEGIDES.includes(clau);
const valorAdmes = (valor) => typeof valor === 'string' && valor.length <= MIDA_MAXIMA_VALOR_PROTEGIT
  && new TextEncoder().encode(valor).byteLength <= MIDA_MAXIMA_VALOR_PROTEGIT;

/**
 * Crea el magatzem protegit d'un procés. `finestra` i `rellotge` només els canvien les proves.
 * @returns {{ prepara(): Promise<void>, getItem(clau: string): string|null, setItem(clau: string, valor: string): void,
 *   removeItem(clau: string): void, confirma(): Promise<void> }}
 */
export function creaMagatzemOtaProtegit({ finestra = globalThis, rellotge = globalThis, tempsMaxim = TEMPS_MAXIM_MAGATZEM_MS } = {}) {
  const mirall = new Map();
  let lectura = null;
  let cua = Promise.resolve();
  let escripturaFallida = false;

  const crida = (metode, opcions) => {
    let pont = null;
    try { pont = finestra?.Capacitor ?? null; } catch { pont = null; }
    if (typeof pont?.nativePromise !== 'function') return Promise.reject(new Error('magatzem-sense-pont'));
    let temporitzador = null;
    const tall = new Promise((_, reject) => {
      try { temporitzador = rellotge.setTimeout(() => reject(new Error('magatzem-temps')), tempsMaxim); } catch { reject(new Error('magatzem-temps')); }
    });
    /* El resultat es desempaqueta dins de la promesa: mai es resol una promesa amb el connector (gotcha 261026). */
    const pregunta = Promise.resolve().then(() => pont.nativePromise(CONNECTOR_MAGATZEM, metode, opcions)).then((resposta) => ({ resposta }));
    return Promise.race([pregunta, tall]).finally(() => { try { rellotge.clearTimeout(temporitzador); } catch { /* cap */ } })
      .then(({ resposta }) => resposta);
  };

  const purgaAntigues = () => {
    let lloc = null;
    try { lloc = finestra?.localStorage ?? null; } catch { lloc = null; }
    for (const clau of CLAUS_PROTEGIDES) {
      try { lloc?.removeItem?.(clau); } catch { /* el localStorage pot no existir o estar tancat */ }
    }
  };

  const llig = async () => {
    const resposta = await crida('llig', { claus: [...CLAUS_PROTEGIDES] });
    const valors = resposta && typeof resposta === 'object' && !Array.isArray(resposta) ? resposta.valors : null;
    if (!valors || typeof valors !== 'object' || Array.isArray(valors)) throw new Error('magatzem-resposta');
    const claus = Object.keys(valors);
    if (claus.some((clau) => !esClau(clau))) throw new Error('magatzem-resposta');
    for (const clau of CLAUS_PROTEGIDES) {
      const valor = Object.hasOwn(valors, clau) ? valors[clau] : null;
      if (valor === null) continue;
      if (!valorAdmes(valor)) throw new Error('magatzem-resposta');
      mirall.set(clau, valor);
    }
    purgaAntigues();
  };

  const escriu = (clau, valor) => {
    cua = cua.then(() => crida('desa', { clau, valor })).then((resposta) => {
      if (!resposta || resposta.desat !== true) throw new Error('magatzem-desa');
    }).catch(() => { escripturaFallida = true; });
  };

  return Object.freeze({
    /** Llig les tres claus del natiu una sola vegada; rebutja si el natiu no les pot donar. */
    prepara() {
      lectura ??= llig().catch((error) => { mirall.clear(); throw error; });
      return lectura;
    },
    getItem(clau) {
      return esClau(clau) && mirall.has(clau) ? mirall.get(clau) : null;
    },
    setItem(clau, valor) {
      if (!esClau(clau)) throw new Error('magatzem-clau');
      const text = String(valor);
      if (!valorAdmes(text)) throw new Error('magatzem-mida');
      mirall.set(clau, text);
      escriu(clau, text);
    },
    removeItem(clau) {
      if (!esClau(clau)) return;
      mirall.delete(clau);
      escriu(clau, null);
    },
    /** Espera totes les escriptures; una fallada rebutja qualsevol confirmació fins a reconstruir el magatzem. */
    async confirma() {
      await cua;
      if (escripturaFallida) {
        throw new Error('magatzem-desa');
      }
    }
  });
}
