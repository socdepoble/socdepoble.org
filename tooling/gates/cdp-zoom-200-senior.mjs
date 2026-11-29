#!/usr/bin/env node
/**
 * cdp-zoom-200-senior.mjs
 * P-AUT-08 (Craft Anything · Zoom 200 % + Mode Sènior/Bancal + EAA Reflow)
 *
 * Auditoria automàtica via Chrome Headless CDP sense dependències externes:
 *   - Alça un servidor HTTP local sobre --dist reutilitzant resolDeHosting/capcaleresEfectives/tipusMime
 *     de consola-zero-nucli.mjs (MAI toca :3340) o llig un --url explícit en només lectura.
 *   - Chrome Headless en grup de processos dedicat amb 1 sol directori temporal pare,
 *     tancament ordenat SIGTERM -> SIGKILL + espera d'eixida abans de netejar disc, i traps SIGINT/SIGTERM.
 *   - Client CDP amb timeouts per operació, guardes de socket obert i rebuig immediat de promeses pendents.
 *   - Verifica les 9 rutes crítiques reals ('/', '/pobles', '/xat', '/mercat', '/versions', '/mur', '/control', '/legal', '/projecte') en:
 *       1) desktop_200pct_reflow_senior: viewport 640 × 500 (WCAG 1.4.10 Reflow 200 % de 1280 × 1000) + Mode Bancal/Sènior
 *       2) desktop_1280_root32px_senior: viewport 1280 × 800 amb arrel `font-size: 32px` (200 % tipografia rem) + Mode Bancal/Sènior (DOL-31)
 *       3) mobile_390_senior_bancal_fosc: viewport mòbil 390 × 844 + Mode Bancal fosc (`sdp-theme=dark`)
 *   - Assert: 0 pantalles en blanc o 404 interns, 0 desbordaments horitzontals (arrel i contenidors clipats <= 2 px),
 *     0 controls retallats fora de finestra, 0 solapaments interactius destructius (mateix pla i barres fixes a dalt/fons d'scroll)
 *     i 0 excepcions o errors crítics de consola del mateix origen.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as espera } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { esMain } from '../lib/arrel.mjs';
import {
  capcaleresEfectives,
  classificaEsdeveniment,
  esMateixOrigen,
  esPeticioPermesa,
  resolDeHosting,
  tipusMime,
} from './consola-zero-nucli.mjs';

const ARREL_REPO = fileURLToPath(new URL('../..', import.meta.url));

export const RUTES_CRITIQUES_ZOOM200 = Object.freeze([
  '/',
  '/pobles',
  '/xat',
  '/mercat',
  '/versions',
  '/mur',
  '/control',
  '/legal',
  '/projecte',
  '/disseny',
  '/page/banc-de-llavors',
]);

/* DOL-31 (src/config/theme.js:306): senior === true implica sempre contrast 'bancal'. */
export const PERFILS_ZOOM200 = Object.freeze([
  Object.freeze({
    id: 'desktop_200pct_reflow_senior',
    width: 640,
    height: 500,
    deviceScaleFactor: 2,
    senior: true,
    bancal: true,
    dark: false,
    rootFontSizePx: null,
  }),
  Object.freeze({
    id: 'desktop_1280_root32px_senior',
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    senior: true,
    bancal: true,
    dark: false,
    rootFontSizePx: 32,
  }),
  Object.freeze({
    id: 'mobile_390_senior_bancal_fosc',
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    senior: true,
    bancal: true,
    dark: true,
    rootFontSizePx: null,
  }),
  Object.freeze({
    id: 'wcag_1410_320px_reflow_senior',
    width: 320,
    height: 568,
    deviceScaleFactor: 2,
    senior: true,
    bancal: true,
    dark: false,
    rootFontSizePx: null,
  }),
]);

export function trobaBinariChrome() {
  const directes = [
    process.env.CHROME_BIN,
    ['/Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'].join('/'),
    ['/Applications', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'].join('/'),
    ['/usr', 'bin', 'google-chrome'].join('/'),
    ['/usr', 'bin', 'chromium'].join('/'),
    ['/usr', 'bin', 'chromium-browser'].join('/'),
  ].filter(Boolean);
  for (const c of directes) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function carregaHostingPerDefecte() {
  try {
    const fbPath = path.join(ARREL_REPO, 'firebase.json');
    if (fs.existsSync(fbPath)) {
      return JSON.parse(fs.readFileSync(fbPath, 'utf8')).hosting ?? null;
    }
  } catch {
    /* fallback mínim si s'invoca fora de l'arbre */
  }
  return {
    trailingSlash: false,
    rewrites: [{ source: '!/@(assets|fonts|ap|opendata|nodeinfo|.well-known|md)/**', destination: '/index.html' }],
    headers: [],
  };
}

function camiConfinatDins(arrelReal, rel) {
  const abs = path.resolve(arrelReal, rel);
  const relCheck = path.relative(arrelReal, abs);
  if (relCheck === '..' || relCheck.startsWith(`..${path.sep}`) || path.isAbsolute(relCheck)) {
    return null;
  }
  return abs;
}

export function iniciaServidorEstaticSpa(distDir, hosting = carregaHostingPerDefecte()) {
  const distReal = fs.realpathSync(path.resolve(distDir));
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      let cami;
      try {
        const rawPath = String(req.url || '/').split('?')[0].split('#')[0];
        const rawDecoded = decodeURIComponent(rawPath);
        if (
          rawDecoded.includes('\0') ||
          rawDecoded.includes('\\') ||
          rawDecoded.split('/').some((seg) => seg === '..' || seg === '.')
        ) {
          res.writeHead(400).end('Bad request');
          return;
        }
        cami = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname);
      } catch {
        res.writeHead(400).end('Bad request');
        return;
      }
      const tipusDe = (rel) => {
        const abs = camiConfinatDins(distReal, rel);
        if (!abs) return null;
        const st = fs.lstatSync(abs, { throwIfNoEntry: false });
        if (!st || st.isSymbolicLink()) return null;
        return st.isDirectory() ? 'carpeta' : st.isFile() ? 'fitxer' : null;
      };

      const r = resolDeHosting(hosting, cami, tipusDe);
      const capcaleres = {};
      for (const { clau, valor } of Object.values(capcaleresEfectives(hosting, cami))) {
        capcaleres[clau] = valor;
      }

      if (r.estat === 301) {
        const cerca = new URL(req.url || '/', 'http://127.0.0.1').search;
        res.writeHead(301, { ...capcaleres, Location: `${r.desti}${cerca}` }).end();
        return;
      }
      if (r.estat !== 200) {
        const cos = '<!doctype html><html><head><title>404</title></head><body><h1>404</h1></body></html>';
        res.writeHead(r.estat, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Length': Buffer.byteLength(cos),
        });
        res.end(req.method === 'HEAD' ? undefined : cos);
        return;
      }

      const fitxer = camiConfinatDins(distReal, r.rel);
      if (!fitxer) {
        res.writeHead(400).end('Bad request');
        return;
      }
      let size = 0;
      try {
        size = fs.statSync(fitxer).size;
      } catch {
        res.writeHead(404).end();
        return;
      }
      const teTipus = Object.keys(capcaleres).some((k) => k.toLowerCase() === 'content-type');
      res.writeHead(200, {
        ...(teTipus ? {} : { 'Content-Type': tipusMime(r.rel) }),
        ...capcaleres,
        'Cache-Control': 'no-store',
        'Content-Length': size,
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(fitxer);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.destroy();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    });

    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        origin: `http://127.0.0.1:${addr.port}`,
        tanca: () => new Promise((ok) => {
          server.closeAllConnections?.();
          server.close(() => ok());
        }),
      });
    });
  });
}

function senyalitzaGrupOProces(proc, signal) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  if (process.platform !== 'win32' && proc.pid) {
    try {
      process.kill(-proc.pid, signal);
      return;
    } catch {
      /* fallback al procés directe */
    }
  }
  try {
    proc.kill(signal);
  } catch {
    /* ja finalitzat */
  }
}

export async function mataChromeEfimer(proc) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const esperaEixida = (ms) => new Promise((resolve) => {
    if (proc.exitCode !== null || proc.signalCode !== null) {
      resolve(true);
      return;
    }
    const t = setTimeout(() => {
      proc.removeListener('exit', onExit);
      resolve(false);
    }, ms);
    function onExit() {
      clearTimeout(t);
      resolve(true);
    }
    proc.once('exit', onExit);
  });

  senyalitzaGrupOProces(proc, 'SIGTERM');
  const tancat = await esperaEixida(1500);
  if (!tancat) {
    senyalitzaGrupOProces(proc, 'SIGKILL');
    await esperaEixida(1000);
  }
}

function llancaChromeEfimer(chromeBin, tmpRoot, { aillaXarxa = false } = {}) {
  const userDataDir = path.join(tmpRoot, 'user-data');
  const diskCacheDir = path.join(tmpRoot, 'disk-cache');
  const homeDir = path.join(tmpRoot, 'home');
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.mkdirSync(diskCacheDir, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });

  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--disable-default-apps',
      '--use-mock-keychain',
      '--password-store=basic',
      '--hide-scrollbars',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      `--disk-cache-dir=${diskCacheDir}`,
      ...(aillaXarxa
        ? [
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
            '--proxy-server=http://127.0.0.1:9',
          ]
        : []),
      'about:blank',
    ];
    const proc = spawn(chromeBin, args, {
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, HOME: homeDir },
    });
    let stderrBuf = '';
    let settled = false;
    const finish = (val, err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      proc.removeListener('exit', onEarlyExit);
      proc.removeListener('error', onError);
      if (err) reject(err);
      else resolve(val);
    };

    const timer = setTimeout(() => {
      senyalitzaGrupOProces(proc, 'SIGKILL');
      finish(null, new Error(`Timeout esperant DevTools WS de Chrome: ${stderrBuf.slice(-400)}`));
    }, 15000);

    const onEarlyExit = (code, signal) => {
      finish(null, new Error(`Chrome ha eixit abans d’obrir DevTools (code=${code}, signal=${signal}): ${stderrBuf.slice(-400)}`));
    };
    const onError = (err) => {
      finish(null, err);
    };

    proc.once('exit', onEarlyExit);
    proc.once('error', onError);
    proc.stderr.on('data', (chunk) => {
      if (settled) return;
      stderrBuf += chunk.toString('utf8');
      const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\/[^\s]+/.exec(stderrBuf);
      if (m) {
        const cdpPort = Number(m[1]);
        if (Number.isInteger(cdpPort) && cdpPort > 0) {
          finish({ proc, cdpPort }, null);
        }
      }
    });
  });
}

export class CdpSessionClient {
  constructor(wsUrl, { WebSocketImpl = WebSocket } = {}) {
    this.wsUrl = wsUrl;
    this.WebSocketImpl = WebSocketImpl;
    this.ws = null;
    this.seq = 0;
    this.pending = new Map();
    this.events = [];
  }

  _rebujaPendents(motiu) {
    const err = motiu instanceof Error ? motiu : new Error(String(motiu));
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(err);
    }
    this.pending.clear();
  }

  async connect(timeoutMs = 10000) {
    this.ws = new this.WebSocketImpl(this.wsUrl);
    await new Promise((resolve, reject) => {
      let settled = false;
      const done = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
        this.ws.removeEventListener('close', onClose);
        if (err) reject(err);
        else resolve();
      };
      const onOpen = () => done(null);
      const onError = () => done(new Error(`Error obrint WebSocket CDP (${this.wsUrl})`));
      const onClose = () => done(new Error(`WebSocket CDP tancat durant la connexió (${this.wsUrl})`));
      const timer = setTimeout(() => {
        try { this.ws?.close(); } catch { /* ignore */ }
        done(new Error(`Timeout (${timeoutMs} ms) connectant al WebSocket CDP`));
      }, timeoutMs);
      this.ws.addEventListener('open', onOpen, { once: true });
      this.ws.addEventListener('error', onError, { once: true });
      this.ws.addEventListener('close', onClose, { once: true });
    });

    this.ws.addEventListener('close', () => {
      this._rebujaPendents('WebSocket CDP tancat inesperadament');
    });
    this.ws.addEventListener('error', () => {
      this._rebujaPendents('Error en el WebSocket CDP actiu');
    });
    this.ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(`${entry.method}: ${msg.error.message || JSON.stringify(msg.error)}`));
        else entry.resolve(msg.result);
      } else if (msg.method) {
        if (this.events.length < 2000) this.events.push(msg);
      }
    });
  }

  send(method, params = {}, timeoutMs = 15000) {
    if (!this.ws || this.ws.readyState !== 1) {
      return Promise.reject(new Error(`CDP send(${method}) sense connexió oberta`));
    }
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) {
          reject(new Error(`Timeout (${timeoutMs} ms) esperant resposta CDP per a ${method}`));
        }
      }, timeoutMs);
      this.pending.set(id, { method, resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  close() {
    this._rebujaPendents('Sessió CDP tancada pel client');
    try {
      this.ws?.close();
    } catch {
      /* best-effort websocket close */
    }
  }
}

const SCRIPT_AUDITORIA_DOM = `(async () => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rootStyle = window.getComputedStyle(document.documentElement);
  const rootFontSizePx = parseFloat(rootStyle.fontSize) || 16;

  const enContenidorDesplacableX = (el, stopAt = null) => {
    let cur = el.parentElement;
    while (cur && cur !== stopAt && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      if ((st.overflowX === 'auto' || st.overflowX === 'scroll') && cur.scrollWidth > cur.clientWidth + 2) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  };

  const teAncestreClipatX = (el, stopAt = null) => {
    let cur = el.parentElement;
    while (cur && cur !== stopAt && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      if (st.overflowX === 'hidden' || st.overflowX === 'clip' || st.overflowX === 'auto' || st.overflowX === 'scroll') {
        const cr = cur.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        if (er.left >= cr.left - 2 && er.right <= cr.right + 2) return true;
      }
      cur = cur.parentElement;
    }
    return false;
  };

  const esOcultAriaODecoratiu = (el) => {
    let cur = el;
    while (cur && cur !== document.body) {
      if (cur.getAttribute('aria-hidden') === 'true' || cur.hasAttribute('inert') || cur.hasAttribute('hidden')) return true;
      const st = window.getComputedStyle(cur);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return true;
      cur = cur.parentElement;
    }
    return false;
  };

  /* 1. Overflow horitzontal: tant a documentElement com dins contenidors principals i de bloc amb overflow-x: hidden/clip. */
  let maxOverflowPx = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
  const contenidors = Array.from(
    document.querySelectorAll('main, .app-main, .app-main__content, [role="main"], .content-wrapper, .sdp-fitxa-didactica, article, section')
  );
  for (const cont of contenidors) {
    if (esOcultAriaODecoratiu(cont) || enContenidorDesplacableX(cont, document.body)) continue;
    const st = window.getComputedStyle(cont);
    if (st.overflowX === 'auto' || st.overflowX === 'scroll') continue;
    if (st.textOverflow === 'ellipsis' && st.whiteSpace === 'nowrap') continue;
    const cr = cont.getBoundingClientRect();
    if (cr.width <= 0 || cr.height <= 0) continue;
    const diffCont = Math.round(cont.scrollWidth - cont.clientWidth);
    if (diffCont > 2 && cr.right <= vw + 2) {
      /* Comprova que el desbordament prové d'un element interactiu o de text real, no d'una ombra decorativa ni d'un ellipsis intencional. */
      const fills = cont.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, td, dd, code, strong, span, button, a[href], input, select, textarea, [role="button"]');
      for (const fill of fills) {
        if (esOcultAriaODecoratiu(fill) || enContenidorDesplacableX(fill, cont)) continue;
        const fst = window.getComputedStyle(fill);
        if (fst.textOverflow === 'ellipsis' && fst.whiteSpace === 'nowrap') continue;
        const fr = fill.getBoundingClientRect();
        if (fr.width < 4 || fr.height < 4) continue;
        const exc = Math.round(fr.right - Math.min(vw, cr.right));
        if (exc > maxOverflowPx) maxOverflowPx = exc;
      }
    }
  }

  const rectVisible = (el) => {
    const base = el.getBoundingClientRect();
    let left = base.left;
    let top = base.top;
    let right = base.right;
    let bottom = base.bottom;
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      const clipX = st.overflowX === 'hidden' || st.overflowX === 'clip' || st.overflowX === 'auto' || st.overflowX === 'scroll';
      const clipY = st.overflowY === 'hidden' || st.overflowY === 'clip' || st.overflowY === 'auto' || st.overflowY === 'scroll';
      if (clipX || clipY) {
        const cr = cur.getBoundingClientRect();
        if (clipX) {
          left = Math.max(left, cr.left);
          right = Math.min(right, cr.right);
        }
        if (clipY) {
          top = Math.max(top, cr.top);
          bottom = Math.min(bottom, cr.bottom);
        }
      }
      cur = cur.parentElement;
    }
    return {
      left,
      top,
      right,
      bottom,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
      raw: base,
    };
  };

  const esVisible = (el) => {
    if (esOcultAriaODecoratiu(el)) return false;
    const st = window.getComputedStyle(el);
    if (st.pointerEvents === 'none') return false;
    const r = rectVisible(el);
    if (r.width < 8 || r.height < 8) return false;
    if (r.bottom <= 0 || r.top >= vh) return false;
    return true;
  };

  const infoApilament = (el) => {
    let cur = el;
    while (cur && cur !== document.body) {
      const st = window.getComputedStyle(cur);
      if (st.position === 'fixed' || st.position === 'sticky' || cur.tagName === 'DIALOG') {
        return { ctx: cur, esFix: true, rect: cur.getBoundingClientRect() };
      }
      cur = cur.parentElement;
    }
    return { ctx: document.body, esFix: false, rect: null };
  };

  const ancestreDesplacableY = (el) => {
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 2) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return document.querySelector('.app-main__content') || document.scrollingElement || document.documentElement;
  };

  const scrollersVerticals = () => {
    const llista = [];
    const vist = new Set();
    const candidatsScroll = [
      document.querySelector('.app-main__content'),
      ...document.querySelectorAll('.sdp-workspace-column__body, main, [role="main"]'),
      document.scrollingElement || document.documentElement,
    ];
    for (const sc of candidatsScroll) {
      if (!sc || vist.has(sc) || esOcultAriaODecoratiu(sc)) continue;
      if (sc.scrollHeight > sc.clientHeight + 2) {
        const r = sc.getBoundingClientRect();
        if (r.width > 8 && r.height > 8 && r.right > 0 && r.left < vw) {
          vist.add(sc);
          llista.push(sc);
        }
      }
    }
    return llista;
  };

  const controlsForaViewport = [];
  const vistFora = new Set();
  const solapaments = [];
  const vistSolapament = new Set();

  const inspeccionaPosicioScroll = (posicio) => {
    const visibles = Array.from(
      document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="tab"]')
    ).filter(esVisible);

    const candidats = [];
    for (const el of visibles) {
      const rv = rectVisible(el);
      const rRaw = rv.raw;
      const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || '')
        .trim()
        .replace(/\\s+/g, ' ')
        .slice(0, 50);
      const tag = el.tagName.toLowerCase();
      const idControl = tag + ':' + label;
      const enCarrusel = enContenidorDesplacableX(el);
      if (!enCarrusel && (rRaw.left < -2 || rRaw.right > vw + 2) && !teAncestreClipatX(el)) {
        if (!vistFora.has(idControl)) {
          vistFora.add(idControl);
          controlsForaViewport.push({
            control: idControl,
            left: Math.round(rRaw.left),
            right: Math.round(rRaw.right),
            vw,
          });
        }
      }
      if (rv.right > 0 && rv.left < vw + 4) {
        const ap = infoApilament(el);
        candidats.push({ el, ...ap, rect: rv, tag, label, idControl });
      }
    }

    for (let i = 0; i < candidats.length; i++) {
      for (let j = i + 1; j < candidats.length; j++) {
        const a = candidats[i];
        const b = candidats[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        /* Dos enllaços inline dins del mateix paràgraf amb salt de línia poden tindre bounding boxes que es toquen. */
        if (a.tag === 'a' && b.tag === 'a' && a.el.closest('p, li') && a.el.closest('p, li') === b.el.closest('p, li')) continue;

        /* Patró W3C Stretched-Link Card Overlay (.sp-card-link-overlay dins la mateixa .sp-card/article):
           només és defecte si l'overlay intercepta el clic al centre del control secundari (z-index trencat). */
        const aEsOverlay = a.el.classList.contains('sp-card-link-overlay');
        const bEsOverlay = b.el.classList.contains('sp-card-link-overlay');
        if (aEsOverlay !== bEsOverlay) {
          const cardA = a.el.closest('.sp-card, article');
          const cardB = b.el.closest('.sp-card, article');
          if (cardA && cardA === cardB) {
            const overlay = aEsOverlay ? a : b;
            const secundari = aEsOverlay ? b : a;
            const sx = (secundari.rect.left + secundari.rect.right) / 2;
            const sy = (secundari.rect.top + secundari.rect.bottom) / 2;
            if (sx >= 0 && sx < vw && sy >= 0 && sy < vh) {
              const hitSec = document.elementFromPoint(sx, sy);
              if (hitSec && !overlay.el.contains(hitSec)) continue;
            }
          }
        }

        const ix = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const iy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (ix <= 6 || iy <= 6) continue;

        if (a.ctx !== b.ctx) {
          /* Entre barra fixa i cos desplacable: només és bloqueig real quan el contenidor d'scroll propi del control
             ja és al límit (scrollTop <= 2 per a barra superior o restantAvall <= 2 per a barra inferior)
             i l'usuari NO pot destapar el control fent scroll! */
          const fix = a.esFix && !b.esFix ? a : b.esFix && !a.esFix ? b : null;
          const noFix = a.esFix && !b.esFix ? b : b.esFix && !a.esFix ? a : null;
          if (!fix || !fix.rect || !noFix) continue;
          const esBarraSuperior = fix.rect.top <= 8 && fix.rect.bottom < vh * 0.45;
          const esBarraInferior = fix.rect.bottom >= vh - 8 && fix.rect.top > vh * 0.55;
          if (!esBarraSuperior && !esBarraInferior) continue;
          const sc = ancestreDesplacableY(noFix.el);
          const scrollTopActual = sc ? sc.scrollTop : 0;
          const restantAvall = sc ? Math.max(0, sc.scrollHeight - sc.clientHeight - sc.scrollTop) : 0;
          if (esBarraSuperior && scrollTopActual > 2) continue;
          if (esBarraInferior && restantAvall > 2) continue;
        }

        const cx = (Math.max(a.rect.left, b.rect.left) + Math.min(a.rect.right, b.rect.right)) / 2;
        const cy = (Math.max(a.rect.top, b.rect.top) + Math.min(a.rect.bottom, b.rect.bottom)) / 2;
        if (cx >= 0 && cx < vw && cy >= 0 && cy < vh) {
          const hit = document.elementFromPoint(cx, cy);
          const tocaUn = hit && (a.el.contains(hit) || b.el.contains(hit) || (a.esFix && a.ctx.contains(hit)) || (b.esFix && b.ctx.contains(hit)));
          if (tocaUn) {
            const clau = [a.idControl, b.idControl].sort().join('||') + '@' + posicio;
            if (!vistSolapament.has(clau)) {
              vistSolapament.add(clau);
              solapaments.push({
                a: a.idControl,
                b: b.idControl,
                posicio,
                interseccioPx: [Math.round(ix), Math.round(iy)],
              });
            }
          }
        }
      }
    }
    return candidats.length;
  };

  const scrollers = scrollersVerticals();
  for (const sc of scrollers) sc.scrollTop = 0;
  await new Promise((r) => requestAnimationFrame(() => r()));
  const controlsDalt = inspeccionaPosicioScroll('dalt');

  if (scrollers.length > 0) {
    /* Fins a 3 passades ràpides perquè l'IntersectionObserver d'infinite-scroll arribe al fons si és curt o estabilitze el tram actual */
    for (let pas = 0; pas < 3; pas++) {
      for (const sc of scrollers) {
        sc.scrollTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    inspeccionaPosicioScroll('fons');
    for (const sc of scrollers) sc.scrollTop = 0;
  }

  const titolH1 = (document.querySelector('h1')?.textContent || '').trim();
  const cosText = (document.body?.innerText || '').trim();
  const esNotFound = Boolean(
    document.querySelector('[data-sdp-not-found="true"]') ||
    /^(?:404|Pàgina no trobada|Element no trobat)$/i.test(titolH1)
  );

  return {
    origin: window.location.origin,
    pathname: window.location.pathname,
    viewport: [vw, vh],
    rootFontSizePx: Math.round(rootFontSizePx * 10) / 10,
    scrollWidth: document.documentElement.scrollWidth,
    overflowHorizontalPx: maxOverflowPx,
    controlsVisibles: controlsDalt,
    controlsForaViewportCount: controlsForaViewport.length,
    controlsForaViewport: controlsForaViewport.slice(0, 10),
    solapamentsCount: solapaments.length,
    solapaments: solapaments.slice(0, 10),
    seniorAtribut: document.documentElement.getAttribute('data-sdp-senior') || '',
    contrastAtribut: document.documentElement.getAttribute('data-contrast') || '',
    themeAtribut: document.documentElement.getAttribute('data-theme') || '',
    teContingut: cosText.length > 0 || controlsDalt > 0,
    esNotFound,
    /* v1.2.28 · IDEA-446 · Una ruta prerenderitzada ha de muntar l'SPA: ni rastre del cos de lectura
       (cos-editorial.mjs) i la barra negra de l'App (App.jsx, header.bar-black) al DOM. */
    cosDeLecturaRestant: document.querySelectorAll('[data-sdp-ssr-body]').length,
    barraNegraMuntada: Boolean(document.querySelector('header.bar-black')),
  };
})()`;

export async function executaAuditoriaZoom200({
  distDir = null,
  baseUrl = null,
  rutes = [...RUTES_CRITIQUES_ZOOM200],
  temes = PERFILS_ZOOM200,
} = {}) {
  const chromeBin = trobaBinariChrome();
  if (!chromeBin) throw new Error('No s’ha trobat cap binari de Chrome/Chromium instal·lat.');
  let origen = baseUrl ? String(baseUrl).replace(/\/+$/, '') : null;
  const usaDistLocal = !origen;
  if (usaDistLocal) {
    if (!distDir || !fs.existsSync(path.join(distDir, 'index.html'))) {
      throw new Error(`No existix index.html dins de ${distDir}`);
    }
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-cdp-zoom200-'));
  let srv = null;
  let chrome = null;
  let cdp = null;

  const netejaEmergencia = () => {
    senyalitzaGrupOProces(chrome?.proc, 'SIGKILL');
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  process.once('SIGINT', netejaEmergencia);
  process.once('SIGTERM', netejaEmergencia);

  try {
    if (usaDistLocal) {
      srv = await iniciaServidorEstaticSpa(distDir);
      origen = srv.origin;
    }
    chrome = await llancaChromeEfimer(chromeBin, tmpRoot, { aillaXarxa: usaDistLocal });

    const listRes = await fetch(`http://127.0.0.1:${chrome.cdpPort}/json/list`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!listRes.ok) {
      throw new Error(`DevTools /json/list ha respost HTTP ${listRes.status}`);
    }
    const targets = await listRes.json();
    const pageTarget = Array.isArray(targets)
      ? targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl) || targets.find((t) => t.webSocketDebuggerUrl)
      : null;
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('DevTools /json/list no ha retornat cap target de pàgina amb webSocketDebuggerUrl');
    }

    cdp = new CdpSessionClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    if (usaDistLocal) {
      await cdp.send('Network.enable');
      await cdp.send('Network.setBlockedURLs', {
        urls: [
          '*://*.supabase.co/*',
          '*://*.supabase.in/*',
          '*://*.supabase.co:*/*',
          '*://backend.example.org/*',
        ],
      });
    }

    const resultats = [];
    const infraccions = [];

    for (const perfil of temes) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: perfil.width,
        height: perfil.height,
        deviceScaleFactor: perfil.deviceScaleFactor,
        mobile: perfil.width < 500,
      });

      const rootFontScript = perfil.rootFontSizePx
        ? `document.documentElement.style.fontSize = '${Number(perfil.rootFontSizePx)}px';`
        : `document.documentElement.style.removeProperty('font-size');`;

      const storageScript = `
        try {
          localStorage.clear();
          sessionStorage.clear();
          localStorage.setItem('sdp_embed_sdp-senior', ${JSON.stringify(JSON.stringify(Boolean(perfil.senior)))});
          localStorage.setItem('sdp_embed_sdp-contrast', ${JSON.stringify(JSON.stringify(perfil.bancal ? 'bancal' : 'normal'))});
          localStorage.setItem('sdp_embed_sdp-theme', ${JSON.stringify(JSON.stringify(perfil.dark ? 'dark' : 'light'))});
          if (${Boolean(perfil.senior)}) document.documentElement.setAttribute('data-sdp-senior', 'true');
          else document.documentElement.removeAttribute('data-sdp-senior');
          if (${Boolean(perfil.bancal)}) document.documentElement.setAttribute('data-contrast', 'bancal');
          else document.documentElement.removeAttribute('data-contrast');
          document.documentElement.setAttribute('data-theme', ${perfil.dark ? "'dark'" : "'light'"});
          ${rootFontScript}
        } catch {
          /* ignore storage unavailable */
        }
      `;

      const { identifier: preScriptId } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: storageScript,
      });

      try {
        for (const ruta of rutes) {
          cdp.events.length = 0;
          const targetUrl = `${origen}${ruta}`;
          await cdp.send('Page.navigate', { url: targetUrl });

          const deadline = Date.now() + 6000;
          while (Date.now() < deadline) {
            const probe = await cdp.send('Runtime.evaluate', {
              expression: `(() => {
                if (document.readyState !== 'complete') return false;
                if (!window.location.href.startsWith(${JSON.stringify(origen)})) return false;
                /* Espera que desaparega el RouteFallback de Suspense si estem dins l'SPA */
                if (document.querySelector('[role="status"].sdp-buit')) return false;
                /* IDEA-446 · El text de lectura prerenderitzat no és l'SPA: s'espera fins que munte. */
                if (document.querySelector('[data-sdp-ssr-body]')) return false;
                const esAppSdp = Boolean(document.querySelector('#root') && document.body?.classList.contains('sdp-root'));
                if (esAppSdp && ${Boolean(perfil.senior)}) {
                  const seniorOk = document.documentElement.getAttribute('data-sdp-senior') === 'true';
                  const fullSeniorAdoptat = Boolean(
                    document.querySelector('style[data-sdp-full-diferit="mode-senior"]') ||
                    (document.adoptedStyleSheets && document.adoptedStyleSheets.length > 0)
                  );
                  if (!seniorOk || !fullSeniorAdoptat) return false;
                }
                return ((document.body?.innerText || '').trim().length > 0) ||
                  document.querySelectorAll('button,a[href],input').length > 0;
              })()`,
              returnByValue: true,
            });
            if (probe?.result?.value === true) break;
            await espera(90);
          }

          if (perfil.rootFontSizePx) {
            await cdp.send('Runtime.evaluate', {
              expression: rootFontScript,
              returnByValue: true,
            });
          }
          await cdp.send('Runtime.evaluate', {
            expression: 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))',
            awaitPromise: true,
            returnByValue: true,
          });

          const evalRes = await cdp.send('Runtime.evaluate', {
            expression: SCRIPT_AUDITORIA_DOM,
            awaitPromise: true,
            returnByValue: true,
          });
          if (evalRes?.exceptionDetails) {
            throw new Error(
              `Error avaluant SCRIPT_AUDITORIA_DOM a ${ruta}: ${evalRes.exceptionDetails.text || 'exception'}`
            );
          }
          const metriques = evalRes?.result?.value || {};
          if (metriques.origin !== origen) {
            infraccions.push({
              codi: 'ZOOM200_NAVEGACIO_FALLIDA',
              perfil: perfil.id,
              ruta,
              detall: `La navegació a ${targetUrl} ha acabat en origen inesperat (${metriques.origin || 'buit'})`,
            });
          }

          const runtimeExceptions = [];
          const consoleErrors = [];
          for (const ev of cdp.events) {
            const c = classificaEsdeveniment(ev, { estricte: false });
            if (!c || c.nivell !== 'error' || !c.falla) continue;
            /* Ignorem errors de xarxa sobre orígens externs tallats pel mode aïllat o dev (ex. backend sintètic/remot). */
            if (c.url && !esMateixOrigen(c.url, origen) && !esPeticioPermesa(c.url, origen)) continue;
            if (/ERR_NAME_NOT_RESOLVED|ERR_PROXY_CONNECTION_FAILED|ERR_UNSAFE_PORT|Failed to fetch/i.test(c.text) && (!c.url || !esMateixOrigen(c.url, origen))) continue;
            if (c.categoria === 'excepcio') runtimeExceptions.push(c.text.slice(0, 180));
            else consoleErrors.push(`${c.categoria}: ${c.text.slice(0, 180)}`);
          }

          const fila = {
            perfil: perfil.id,
            ruta,
            ...metriques,
            runtimeExceptions,
            consoleErrors,
          };
          resultats.push(fila);

          if (!metriques.teContingut) {
            infraccions.push({
              codi: 'ZOOM200_PANTALLA_EN_BLANC',
              perfil: perfil.id,
              ruta,
              detall: `Pantalla sense contingut visible a ${perfil.id} (${ruta})`,
            });
          }
          /* v1.2.28 · IDEA-446 (P0 de producció) · Fail-closed: el text de lectura conté text i la porta
             el donava per bo; ara l'SPA ha d'haver muntat de veres. */
          if ((metriques.cosDeLecturaRestant || 0) > 0 || metriques.barraNegraMuntada !== true) {
            infraccions.push({
              codi: 'ZOOM200_SPA_NO_MUNTADA',
              perfil: perfil.id,
              ruta,
              detall: `L'SPA no ha muntat a ${perfil.id} (${ruta}): ${metriques.cosDeLecturaRestant || 0} cos de lectura al DOM i barra negra ${metriques.barraNegraMuntada ? 'present' : 'absent'}`,
            });
          }
          if (metriques.esNotFound) {
            infraccions.push({
              codi: 'ZOOM200_RUTA_404',
              perfil: perfil.id,
              ruta,
              detall: `La ruta crítica ${ruta} ha caigut en pantalla 404 (${metriques.pathname})`,
            });
          }
          if ((metriques.overflowHorizontalPx || 0) > 2) {
            infraccions.push({
              codi: 'ZOOM200_OVERFLOW_HORIZONTAL',
              perfil: perfil.id,
              ruta,
              detall: `Overflow horitzontal de ${metriques.overflowHorizontalPx}px a ${perfil.id} (${ruta})`,
            });
          }
          if ((metriques.controlsForaViewportCount || 0) > 0) {
            infraccions.push({
              codi: 'ZOOM200_CONTROL_RETALLAT',
              perfil: perfil.id,
              ruta,
              detall: `Controls fora del viewport: ${JSON.stringify(metriques.controlsForaViewport)}`,
            });
          }
          if ((metriques.solapamentsCount || 0) > 0) {
            infraccions.push({
              codi: 'ZOOM200_SOLAPAMENT_INTERACTIU',
              perfil: perfil.id,
              ruta,
              detall: `Solapament entre controls: ${JSON.stringify(metriques.solapaments)}`,
            });
          }
          if (runtimeExceptions.length > 0) {
            infraccions.push({
              codi: 'ZOOM200_RUNTIME_EXCEPTION',
              perfil: perfil.id,
              ruta,
              detall: `Excepcions JS: ${runtimeExceptions.join('; ')}`,
            });
          }
          if (consoleErrors.length > 0) {
            infraccions.push({
              codi: 'ZOOM200_CONSOLE_ERROR',
              perfil: perfil.id,
              ruta,
              detall: `Errors de consola/Log del mateix origen: ${consoleErrors.join('; ')}`,
            });
          }
        }
      } finally {
        try {
          await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: preScriptId });
        } catch {
          /* best-effort script teardown */
        }
      }
    }

    return {
      ok: infraccions.length === 0,
      verificatEl: new Date().toISOString(),
      origen,
      totalComprovacions: resultats.length,
      infraccions,
      resultats,
    };
  } finally {
    process.removeListener('SIGINT', netejaEmergencia);
    process.removeListener('SIGTERM', netejaEmergencia);
    try {
      cdp?.close();
    } catch {
      /* best-effort cdp close */
    }
    await mataChromeEfimer(chrome?.proc);
    if (srv) {
      await srv.tanca();
    }
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      /* best-effort temp cleanup */
    }
  }
}

export async function main(argv = process.argv.slice(2)) {
  let distDir = path.resolve(process.cwd(), 'dist');
  let baseUrl = null;
  let outJson = null;
  let rutes = [...RUTES_CRITIQUES_ZOOM200];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dist' && argv[i + 1]) distDir = path.resolve(argv[++i]);
    else if (argv[i] === '--url' && argv[i + 1]) baseUrl = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) outJson = path.resolve(argv[++i]);
    else if (argv[i] === '--rutes' && argv[i + 1]) {
      rutes = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  const res = await executaAuditoriaZoom200({ distDir: baseUrl ? null : distDir, baseUrl, rutes });
  if (outJson) fs.writeFileSync(outJson, JSON.stringify(res, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    ok: res.ok,
    origen: res.origen,
    totalComprovacions: res.totalComprovacions,
    infraccionsCount: res.infraccions.length,
    infraccions: res.infraccions,
  }, null, 2));
  return res.ok ? 0 : 1;
}

if (esMain(import.meta.url)) {
  main().then((code) => { process.exit(code); }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
