/* Onada v1.2.30 (build 33, T2.3) · El magatzem natiu protegit de l'estat OTA (magatzemOtaProtegit.js), sobre un pont
   fals: lectura única i validada, llista blanca, un sol escriptor en cua, confirmació, talls i purga de les claus
   antigues del WebView sense importar-les. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import { CLAUS_MAGATZEM_OTA } from './otaPolitica.js';
import {
  CLAU_FALLADES_PROTEGIDA, CLAUS_PROTEGIDES, CONNECTOR_MAGATZEM, MIDA_MAXIMA_VALOR_PROTEGIT, creaMagatzemOtaProtegit
} from './magatzemOtaProtegit.js';
import { CLAU_FALLADES_BAIXADA_OTA } from './actualitzacioOta.js';

function pont({ disc = {}, resposta = null, desat = true } = {}) {
  const dades = new Map(Object.entries(disc));
  const ordre = [];
  const nativePromise = vi.fn(async (connector, metode, opcions) => {
    expect(connector).toBe(CONNECTOR_MAGATZEM);
    if (metode === 'llig') return resposta ?? { valors: Object.fromEntries(opcions.claus.map((c) => [c, dades.has(c) ? dades.get(c) : null])) };
    ordre.push(`${opcions.clau}=${opcions.valor}`);
    await Promise.resolve();
    if (opcions.valor === null) dades.delete(opcions.clau); else dades.set(opcions.clau, opcions.valor);
    return { desat };
  });
  const antic = new Map(CLAUS_PROTEGIDES.map((clau) => [clau, '{"plantat":"per un script"}']));
  const localStorage = { getItem: vi.fn((c) => antic.get(c) ?? null), setItem: vi.fn(), removeItem: vi.fn((c) => antic.delete(c)) };
  return { dades, ordre, antic, finestra: { Capacitor: { nativePromise }, localStorage }, nativePromise, localStorage };
}

describe('magatzem natiu protegit de l’estat OTA', () => {
  test('les claus protegides són les del client: diari, marca i fallades', () => {
    expect(CLAUS_PROTEGIDES).toEqual([CLAUS_MAGATZEM_OTA.estat, CLAUS_MAGATZEM_OTA.marcaAigua, CLAU_FALLADES_BAIXADA_OTA]);
    expect(CLAU_FALLADES_PROTEGIDA).toBe(CLAU_FALLADES_BAIXADA_OTA);
  });

  test('prepara llig una sola vegada les tres claus del connector, i esborra sense importar-les les antigues del WebView', async () => {
    const p = pont({ disc: { [CLAUS_MAGATZEM_OTA.marcaAigua]: '{"seq":33001,"build":33}' } });
    const m = creaMagatzemOtaProtegit({ finestra: p.finestra });
    await m.prepara();
    await m.prepara();
    expect(p.nativePromise).toHaveBeenCalledTimes(1);
    expect(p.nativePromise).toHaveBeenCalledWith(CONNECTOR_MAGATZEM, 'llig', { claus: [...CLAUS_PROTEGIDES] });
    expect(m.getItem(CLAUS_MAGATZEM_OTA.marcaAigua)).toBe('{"seq":33001,"build":33}');
    expect(m.getItem(CLAUS_MAGATZEM_OTA.estat)).toBe(null);
    expect(p.localStorage.getItem).not.toHaveBeenCalled();
    expect(p.localStorage.removeItem.mock.calls.map(([c]) => c)).toEqual([...CLAUS_PROTEGIDES]);
    expect(m.getItem('qualsevol.altra')).toBe(null);
  });

  test('prepara rebutja sense pont, amb una clau desconeguda, un valor massa gran o de tipus estrany, i el mirall queda buit', async () => {
    await expect(creaMagatzemOtaProtegit({ finestra: {} }).prepara()).rejects.toThrow('magatzem-sense-pont');
    for (const valors of [{ 'sdp.altra': 'x' }, { [CLAUS_MAGATZEM_OTA.estat]: 'x'.repeat(MIDA_MAXIMA_VALOR_PROTEGIT + 1) }, { [CLAUS_MAGATZEM_OTA.estat]: 7 }]) {
      const p = pont({ resposta: { valors } });
      const m = creaMagatzemOtaProtegit({ finestra: p.finestra });
      await expect(m.prepara()).rejects.toThrow('magatzem-resposta');
      expect(m.getItem(CLAUS_MAGATZEM_OTA.estat)).toBe(null);
      expect(p.localStorage.removeItem).not.toHaveBeenCalled();
    }
    await expect(creaMagatzemOtaProtegit({ finestra: pont({ resposta: [] }).finestra }).prepara()).rejects.toThrow('magatzem-resposta');
  });

  test('un connector que no respon mai talla la lectura (gotcha de Capacitor 261026)', async () => {
    vi.useFakeTimers();
    try {
      const finestra = { Capacitor: { nativePromise: () => new Promise(() => {}) } };
      const m = creaMagatzemOtaProtegit({ finestra, tempsMaxim: 50 });
      const lectura = expect(m.prepara()).rejects.toThrow('magatzem-temps');
      await vi.advanceTimersByTimeAsync(60);
      await lectura;
    } finally { vi.useRealTimers(); }
  });

  test('les escriptures van en cua i en ordre (un sol escriptor); confirma espera que siguen al disc', async () => {
    const p = pont();
    const m = creaMagatzemOtaProtegit({ finestra: p.finestra });
    await m.prepara();
    m.setItem(CLAUS_MAGATZEM_OTA.marcaAigua, '{"seq":1,"build":33}');
    m.setItem(CLAUS_MAGATZEM_OTA.estat, 'a');
    m.setItem(CLAUS_MAGATZEM_OTA.estat, 'b');
    m.removeItem(CLAU_FALLADES_PROTEGIDA);
    expect(m.getItem(CLAUS_MAGATZEM_OTA.estat)).toBe('b');
    await m.confirma();
    expect(p.ordre).toEqual([`${CLAUS_MAGATZEM_OTA.marcaAigua}={"seq":1,"build":33}`, `${CLAUS_MAGATZEM_OTA.estat}=a`, `${CLAUS_MAGATZEM_OTA.estat}=b`, `${CLAU_FALLADES_PROTEGIDA}=null`]);
    expect(p.dades.get(CLAUS_MAGATZEM_OTA.estat)).toBe('b');
    expect(p.localStorage.setItem).not.toHaveBeenCalled();
  });

  test('confirma rebutja sempre si el natiu no confirma un desat, i refusa claus i valors fora del contracte', async () => {
    const p = pont({ desat: false });
    const m = creaMagatzemOtaProtegit({ finestra: p.finestra });
    await m.prepara();
    m.setItem(CLAUS_MAGATZEM_OTA.estat, 'x');
    await expect(m.confirma()).rejects.toThrow('magatzem-desa');
    await expect(m.confirma()).rejects.toThrow('magatzem-desa');
    expect(() => m.setItem('sdp.altra', 'x')).toThrow('magatzem-clau');
    expect(() => m.setItem(CLAUS_MAGATZEM_OTA.estat, 'x'.repeat(MIDA_MAXIMA_VALOR_PROTEGIT + 1))).toThrow('magatzem-mida');
  });
});

describe('els connectors natius «MagatzemProtegit» (Android i iOS)', () => {
  const arrel = path.resolve(__dirname, '../..');
  const llig = (rel) => readFileSync(path.join(arrel, rel), 'utf8');
  const clausDe = (codi) => [...codi.matchAll(/"(sdp\.ota\.[a-z0-9.-]+)"/g)].map((m) => m[1]);

  test('Android: les mateixes tres claus, AtomicFile a noBackupFilesDir, 16 KiB i registrat abans del pont', () => {
    const java = llig('android/app/src/main/java/org/socdepoble/app/MagatzemProtegitPlugin.java');
    expect(java).toContain('@CapacitorPlugin(name = "MagatzemProtegit")');
    expect(new Set(clausDe(java))).toEqual(new Set(CLAUS_PROTEGIDES));
    expect(java).toContain('getNoBackupFilesDir()');
    expect(java).toContain('desti.startWrite()');
    expect(java).toContain('desti.finishWrite(eixida)');
    expect(java).toContain(`MIDA_MAXIMA = ${MIDA_MAXIMA_VALOR_PROTEGIT}`);
    expect(java).not.toMatch(/Log\.|SharedPreferences|getExternal/);
    const activitat = llig('android/app/src/main/java/org/socdepoble/app/MainActivity.java');
    const registre = activitat.indexOf('registerPlugin(MagatzemProtegitPlugin.class)');
    expect(registre).toBeGreaterThan(-1);
    expect(registre).toBeLessThan(activitat.indexOf('super.onCreate(savedInstanceState)'));
  });

  test('iOS: les mateixes tres claus, escriptura atòmica protegida i fora de la còpia, registrat al pont', () => {
    const swift = llig('ios/App/App/ControladorSdp.swift');
    const tros = swift.slice(swift.indexOf('public class MagatzemProtegitPlugin'));
    expect(tros).toContain('public let jsName = "MagatzemProtegit"');
    expect(new Set(clausDe(tros))).toEqual(new Set(CLAUS_PROTEGIDES));
    expect(tros).toContain('[.atomic, .completeFileProtectionUntilFirstUserAuthentication]');
    expect(tros).toContain('isExcludedFromBackup = true');
    expect(tros).toContain(`midaMaxima = ${MIDA_MAXIMA_VALOR_PROTEGIT}`);
    expect(tros).not.toMatch(/\bprint\(|NSLog|UserDefaults/);
    expect(swift).toContain('bridge?.registerPluginInstance(MagatzemProtegitPlugin())');
  });
});
