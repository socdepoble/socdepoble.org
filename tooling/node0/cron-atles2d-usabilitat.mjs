#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * cron-atles2d-usabilitat.mjs — IDEA-451 (v1.2.29 · Cron Autònom d'Estudi d'Usuaris Rurals i Evolució Positiva).
 *
 * Executa periòdicament (o a demanda per les IAs de frontera i el Node 0) un estudi sintètic
 * d'usabilitat comparatiu d'«Assaig a la Plaça · Atles 2D»:
 *   1. Sonda empírica en només lectura (`http` o `cdp` amb Chrome Headless efímer) sobre les
 *      12 rutes canòniques de l'estudi (48 sondes en 4 perfils; mai fa escriptures ni toca el servidor viu).
 *   2. Consulta seqüencial acotada (< 2.400 caràcters de prompt, zero CSS/HTML cru) a les
 *      7 escoles autoritzades del Node 0 encarnant els perfils rurals de l'Atles 2D.
 *      Inclou barrera fail-closed contra models prohibits (`qwen3:8b`, `iaia-maria:latest`, `iaia*`)
 *      i allowlist anti-SSRF d'orígens locals/Node 0 sense seguiment de redireccions.
 *   3. Comparació determinista contra una instantània anterior (`--baseline`) i escriptura confinada
 *      amb `O_NOFOLLOW` exclusivament fora de l'arrel del repositori (`os.tmpdir()` o carpeta d'evidències externa).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as espera } from 'node:timers/promises';
import { arrelSegura, dins, esMain } from '../lib/arrel.mjs';
import { CdpSessionClient, mataChromeEfimer, trobaBinariChrome } from '../gates/cdp-zoom-200-senior.mjs';

export const RUTES_ESTUDI_ATLES2D = Object.freeze([
  '/mur',
  '/xat',
  '/notes',
  '/connectar?item_id=cursos-pedra-en-sec-fageca-alcosser-2026',
  '/disseny',
  '/disseny?categoria=atles-2d&item=atles-2d-presentacio',
  '/pobles/muro-d-alcoi',
  '/comarca/el-comtat',
  '/mercat',
  '/page/banc-de-llavors/cv-17-tomaca-valenciana-masclet',
  '/page/calendari-agricola',
  '/versions',
]);

export const PERFILS_VIEWPORT_ATLES2D = Object.freeze([
  Object.freeze({ id: 'mobil_360_rural', width: 360, height: 800, senior: false, dark: false }),
  Object.freeze({ id: 'senior_200_pepica_640', width: 640, height: 500, senior: true, dark: false }),
  Object.freeze({ id: 'wcag_320_reflow_senior', width: 320, height: 568, senior: true, dark: false }),
  Object.freeze({ id: 'desktop_1280_workspace', width: 1280, height: 800, senior: false, dark: false }),
]);

export const ESCOLES_AUTORITZADES_NODE0 = Object.freeze([
  'gemma3:12b',
  'mistral-nemo:12b',
  'glm4:9b',
  'phi4:14b',
  'hermes3:8b',
  'qwen2.5-coder:14b',
  'deepseek-r1:14b',
]);

export const PERSONES_RURALS_ATLES2D = Object.freeze([
  Object.freeze({
    id: 'pepa_senior_78',
    nom: 'Pepica (78 anys · Jubilada rural a 200 % zoom i Mode Bancal)',
    model: 'gemma3:12b',
    perfilViewport: 'wcag_320_reflow_senior',
    rutes: ['/xat', '/mur', '/page/banc-de-llavors/cv-17-tomaca-valenciana-masclet', '/versions'],
  }),
  Object.freeze({
    id: 'joan_llaurador_62',
    nom: 'Joan (62 anys · Llaurador i custodi d’horta tradicional)',
    model: 'mistral-nemo:12b',
    perfilViewport: 'senior_200_pepica_640',
    rutes: ['/page/calendari-agricola', '/page/banc-de-llavors/cv-17-tomaca-valenciana-masclet', '/mercat'],
  }),
  Object.freeze({
    id: 'marta_el_rentonar_41',
    nom: 'Marta d’El Rentonar (41 anys · Patrimoni de pedra en sec al Comtat)',
    model: 'glm4:9b',
    perfilViewport: 'mobil_360_rural',
    rutes: ['/connectar?item_id=cursos-pedra-en-sec-fageca-alcosser-2026', '/comarca/el-comtat', '/pobles/muro-d-alcoi', '/mercat'],
  }),
  Object.freeze({
    id: 'rosa_tecnica_comarcal_44',
    nom: 'Rosa (44 anys · Tècnica municipal i ADL mancomunada)',
    model: 'phi4:14b',
    perfilViewport: 'desktop_1280_workspace',
    rutes: ['/comarca/el-comtat', '/pobles/muro-d-alcoi', '/notes', '/mur'],
  }),
  Object.freeze({
    id: 'pau_jove_banda_21',
    nom: 'Pau (21 anys · Músic de la banda amb mòbil Android)',
    model: 'hermes3:8b',
    perfilViewport: 'mobil_360_rural',
    rutes: ['/xat', '/connectar?item_id=cursos-pedra-en-sec-fageca-alcosser-2026', '/mur'],
  }),
  Object.freeze({
    id: 'jordi_neorural_35',
    nom: 'Jordi (35 anys · Teletreballador usuari de Notes i Disseny)',
    model: 'qwen2.5-coder:14b',
    perfilViewport: 'desktop_1280_workspace',
    rutes: ['/notes', '/disseny', '/disseny?categoria=atles-2d&item=atles-2d-presentacio'],
  }),
  Object.freeze({
    id: 'toni_esceptic_49',
    nom: 'Toni (49 anys · Veu crítica d’esmorzar al bar)',
    model: 'deepseek-r1:14b',
    perfilViewport: 'wcag_320_reflow_senior',
    rutes: ['/pobles/muro-d-alcoi', '/versions', '/connectar?item_id=cursos-pedra-en-sec-fageca-alcosser-2026', '/mercat'],
  }),
]);

const RE_MODEL_PROHIBIT = /^(?:qwen3(?::8b|\b)|iaia(?:[-_:]|$))/i;
const RE_ICONA_ALARMA = /⚠️|☠️|🚨/gu;
const MAX_PROMPT_CHARS = 2400;
const MAX_HTML_BYTES = 1024 * 1024;
const MAX_OLLAMA_BYTES = 256 * 1024;
const HOSTS_LOCALS_PERMESOS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const HOST_NODE0_PERMES = '192.168.0.20';

export function validaModelNode0(model) {
  const net = typeof model === 'string' ? model.trim() : '';
  if (!net) throw new Error('model_node0_buit');
  if (RE_MODEL_PROHIBIT.test(net)) {
    throw new Error(`model_node0_prohibit:${net}`);
  }
  if (!ESCOLES_AUTORITZADES_NODE0.includes(net)) {
    throw new Error(`model_node0_no_autoritzat:${net}`);
  }
  return net;
}

export function validaUrlObjectiu(rawUrl, { permetNode0 = false } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || ''));
  } catch {
    throw new Error('url_objectiu_invalida');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('protocol_no_permes');
  }
  if (parsed.username || parsed.password) {
    throw new Error('credencials_url_prohibides');
  }
  const host = parsed.hostname.toLowerCase();
  const permes = HOSTS_LOCALS_PERMESOS.has(host) || (permetNode0 && host === HOST_NODE0_PERMES);
  if (!permes) {
    throw new Error(`host_no_autoritzat:${host}`);
  }
  return parsed.origin;
}

function resolRutaSegura(origin, ruta) {
  if (typeof ruta !== 'string' || !ruta.startsWith('/') || ruta.startsWith('//') || /[\u0000-\u001f\u007f\\]/.test(ruta)) {
    throw new Error('ruta_relativa_invalida');
  }
  const desti = new URL(ruta, origin);
  if (desti.origin !== origin) {
    throw new Error('escapament_origen_detectat');
  }
  return desti.toString();
}

async function lligRespostaAcotada(res, maxBytes) {
  if (res?.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const trossos = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const buf = Buffer.isBuffer(value) ? value : Buffer.from(value);
        total += buf.length;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error('resposta_massa_gran');
        }
        trossos.push(buf);
      }
    } finally {
      reader.releaseLock();
    }
    return Buffer.concat(trossos, total).toString('utf8');
  }
  const text = typeof res?.text === 'function' ? await res.text() : '';
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new Error('resposta_massa_gran');
  }
  return text;
}

function extreuTitolHtml(html) {
  const capcalera = String(html || '').slice(0, 65536);
  const mTitol = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(capcalera);
  return mTitol ? mTitol[1].replace(/\s+/g, ' ').trim().slice(0, 140) : '';
}

function planaLiniaSegura(valor, maxLen = 280) {
  return String(valor || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[#<>`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export async function executaSondaHttp({
  baseUrl,
  rutes = RUTES_ESTUDI_ATLES2D,
  fetchImpl = fetch,
  timeoutMs = 10000,
} = {}) {
  const origin = validaUrlObjectiu(baseUrl, { permetNode0: false });
  const mostres = [];
  for (const ruta of rutes) {
    const inici = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const url = resolRutaSegura(origin, ruta);
      const res = await fetchImpl(url, { method: 'GET', redirect: 'manual', signal: ctrl.signal });
      const cos = await lligRespostaAcotada(res, MAX_HTML_BYTES);
      const alarmIcons = (cos.match(RE_ICONA_ALARMA) || []).length;
      mostres.push({
        mode: 'http',
        perfil: 'http_lectura',
        ruta,
        ok: res.status >= 200 && res.status < 300,
        status: res.status,
        duradaMs: Date.now() - inici,
        titol: extreuTitolHtml(cos),
        bytes: Buffer.byteLength(cos, 'utf8'),
        overflowRootPx: 0,
        overflowClippedCount: 0,
        alarmIcons,
        alertBoxes: 0,
        consoleErrors: 0,
        ssrBodyLeftover: false,
      });
    } catch (err) {
      mostres.push({
        mode: 'http',
        perfil: 'http_lectura',
        ruta,
        ok: false,
        status: 0,
        duradaMs: Date.now() - inici,
        error: planaLiniaSegura(err?.message || err, 160),
        overflowRootPx: 0,
        overflowClippedCount: 0,
        alarmIcons: 0,
        alertBoxes: 0,
        consoleErrors: 1,
        ssrBodyLeftover: false,
      });
    } finally {
      clearTimeout(timer);
    }
  }
  return mostres;
}

function arrencaChromeCdp(chromeBin, tmpDir) {
  const userData = path.join(tmpDir, 'user-data');
  const diskCache = path.join(tmpDir, 'disk-cache');
  const homeDir = path.join(tmpDir, 'home');
  fs.mkdirSync(userData, { recursive: true, mode: 0o700 });
  fs.mkdirSync(diskCache, { recursive: true, mode: 0o700 });
  fs.mkdirSync(homeDir, { recursive: true, mode: 0o700 });
  return new Promise((resolve, reject) => {
    let resolt = false;
    const proc = spawn(
      chromeBin,
      [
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
        `--user-data-dir=${userData}`,
        `--disk-cache-dir=${diskCache}`,
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1',
        '--proxy-server=http://127.0.0.1:9',
        'about:blank',
      ],
      {
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'ignore', 'pipe'],
        env: { ...process.env, HOME: homeDir },
      }
    );
    let buf = '';
    const timer = setTimeout(() => {
      if (resolt) return;
      resolt = true;
      void mataChromeEfimer(proc);
      reject(new Error('timeout_chrome_cdp'));
    }, 15000);
    proc.stderr.on('data', (chunk) => {
      if (resolt) return;
      buf += chunk.toString('utf8');
      const m = /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/[^\s]+)/.exec(buf);
      if (m) {
        resolt = true;
        clearTimeout(timer);
        resolve({ proc, browserWs: m[1] });
      }
    });
    proc.once('exit', (code) => {
      if (resolt) return;
      resolt = true;
      clearTimeout(timer);
      reject(new Error(`chrome_eixida_prematura:${code ?? 'null'}`));
    });
    proc.once('error', (err) => {
      if (resolt) return;
      resolt = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function executaSondaCdp({
  baseUrl,
  rutes = RUTES_ESTUDI_ATLES2D,
  perfils = PERFILS_VIEWPORT_ATLES2D,
  chromeBin = trobaBinariChrome(),
} = {}) {
  const origin = validaUrlObjectiu(baseUrl, { permetNode0: false });
  if (!chromeBin) throw new Error('chrome_no_disponible');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-cron-atles2d-'));
  let proc = null;
  let client = null;
  const netejaSenyal = () => {
    if (proc) void mataChromeEfimer(proc);
  };
  process.on('SIGINT', netejaSenyal);
  process.on('SIGTERM', netejaSenyal);
  try {
    const arrencat = await arrencaChromeCdp(chromeBin, tmpDir);
    proc = arrencat.proc;
    const port = new URL(arrencat.browserWs).port;
    const targetsRes = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(3000),
    });
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error('target_cdp_absent');

    client = new CdpSessionClient(pageTarget.webSocketDebuggerUrl);
    await client.connect(10000);
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    const mostres = [];
    for (const perfil of perfils) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: perfil.width,
        height: perfil.height,
        deviceScaleFactor: 2,
        mobile: perfil.width < 768,
      });
      const storageScript = `
        try {
          localStorage.setItem('sdp_mode_senior', ${perfil.senior ? "'true'" : "'false'"});
          localStorage.setItem('sdp-theme', ${perfil.dark ? "'dark'" : "'light'"});
          if (${Boolean(perfil.senior)}) {
            document.documentElement.setAttribute('data-sdp-senior', 'true');
            document.documentElement.setAttribute('data-contrast', 'bancal');
          } else {
            document.documentElement.removeAttribute('data-sdp-senior');
            document.documentElement.removeAttribute('data-contrast');
          }
        } catch {}
      `;
      const { identifier: preScriptId } = await client.send('Page.addScriptToEvaluateOnNewDocument', {
        source: storageScript,
      });
      try {
        for (const ruta of rutes) {
          const inici = Date.now();
          client.events.length = 0;
          const url = resolRutaSegura(origin, ruta);
          await client.send('Page.navigate', { url });

          const deadline = Date.now() + 5000;
          while (Date.now() < deadline) {
            const probe = await client.send('Runtime.evaluate', {
              returnByValue: true,
              expression: `(() => {
                if (document.readyState !== 'complete') return false;
                if (document.querySelector('[data-sdp-ssr-body]')) return false;
                if (document.querySelector('[role="status"].sdp-buit')) return false;
                return Boolean(document.querySelector('header.bar-black')) || (document.body?.innerText || '').trim().length > 0;
              })()`,
            });
            if (probe?.result?.value === true) break;
            await espera(90);
          }

          const evalRes = await client.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              const vw = window.innerWidth;
              const esOcult = (el) => {
                let cur = el;
                while (cur && cur !== document.body) {
                  if (cur.getAttribute('aria-hidden') === 'true' || cur.hasAttribute('inert') || cur.hasAttribute('hidden')) return true;
                  const st = window.getComputedStyle(cur);
                  if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return true;
                  cur = cur.parentElement;
                }
                return false;
              };
              const enScrollXLegitim = (el, stopAt) => {
                let cur = el.parentElement;
                while (cur && cur !== stopAt && cur !== document.body) {
                  const st = window.getComputedStyle(cur);
                  if ((st.overflowX === 'auto' || st.overflowX === 'scroll') && cur.scrollWidth > cur.clientWidth + 2) return true;
                  cur = cur.parentElement;
                }
                return false;
              };
              const overflowRootPx = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
              const main = document.querySelector('main, .app-main, [role="main"]');
              let overflowClippedCount = 0;
              if (main) {
                const mr = main.getBoundingClientRect();
                for (const el of main.querySelectorAll('h1, h2, h3, h4, p, code, strong, button, a[href]')) {
                  if (esOcult(el) || enScrollXLegitim(el, main)) continue;
                  const r = el.getBoundingClientRect();
                  if (r.width > 4 && r.right > Math.min(vw, mr.right) + 2) overflowClippedCount++;
                }
              }
              const text = document.body ? document.body.innerText || '' : '';
              const alarmIcons = (text.match(/⚠️|☠️|🚨/gu) || []).length;
              const alertBoxes = document.querySelectorAll('.sdp-alerta--error, .sdp-alerta--avis, [role="alert"]').length;
              const h1 = (document.querySelector('h1')?.textContent || '').trim().slice(0, 120);
              const barBlackMounted = Boolean(document.querySelector('header.bar-black'));
              const ssrBodyLeftover = Boolean(document.querySelector('#root > main[data-sdp-ssr-body]'));
              return { overflowRootPx, overflowClippedCount, alarmIcons, alertBoxes, h1, barBlackMounted, ssrBodyLeftover };
            })()`,
          });
          const d = evalRes?.result?.value || {};
          const consoleErrors = client.events.filter((e) => e.method === 'Runtime.exceptionThrown').length;
          mostres.push({
            mode: 'cdp',
            perfil: perfil.id,
            ruta,
            ok: Boolean(d.barBlackMounted) && !d.ssrBodyLeftover && (d.overflowRootPx || 0) <= 2 && consoleErrors === 0,
            duradaMs: Date.now() - inici,
            titol: planaLiniaSegura(d.h1, 120),
            overflowRootPx: d.overflowRootPx || 0,
            overflowClippedCount: d.overflowClippedCount || 0,
            alarmIcons: d.alarmIcons || 0,
            alertBoxes: d.alertBoxes || 0,
            consoleErrors,
            ssrBodyLeftover: Boolean(d.ssrBodyLeftover),
          });
        }
      } finally {
        await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: preScriptId }).catch(() => {});
      }
    }
    return mostres;
  } finally {
    process.off('SIGINT', netejaSenyal);
    process.off('SIGTERM', netejaSenyal);
    client?.close();
    await mataChromeEfimer(proc);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function construeixPromptPersona(persona, mostres) {
  const rellevants = mostres.filter(
    (m) => persona.rutes.includes(m.ruta) && (m.perfil === persona.perfilViewport || m.perfil === 'http_lectura')
  );
  const resumMostres = rellevants
    .map(
      (m) =>
        `- ${m.ruta} [${m.perfil}]: ok=${m.ok}, titol="${planaLiniaSegura(m.titol, 80)}", overflow=${m.overflowRootPx}px, retalls=${m.overflowClippedCount}, alarmes=${m.alarmIcons}`
    )
    .join('\n');

  const prompt = [
    `Ets ${persona.nom} dins l'estudi d'usabilitat rural «Atles 2D» de Sóc de Poble.`,
    'Avalua les mesures reals observades ara mateix i respon NOMÉS en JSON vàlid amb les claus:',
    '{"millores_positives": ["..."], "reptes_oberts": ["..."], "nota_sobre_10": 8.5, "resum_curt": "..."}',
    'Mesures observades:',
    resumMostres || '- Sense mostres per a aquest perfil.',
  ].join('\n');

  return prompt.slice(0, MAX_PROMPT_CHARS);
}

function parsejaJsonModel(text) {
  const brut = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const inici = brut.indexOf('{');
  const fi = brut.lastIndexOf('}');
  if (inici === -1 || fi <= inici) return null;
  try {
    return JSON.parse(brut.slice(inici, fi + 1));
  } catch {
    return null;
  }
}

export async function consultaEscolesNode0({
  node0Url = 'http://192.168.0.20:11434',
  persones = PERSONES_RURALS_ATLES2D,
  mostres = [],
  fetchImpl = fetch,
  timeoutMs = 90000,
} = {}) {
  const origin = validaUrlObjectiu(node0Url, { permetNode0: true });
  for (const p of persones) validaModelNode0(p.model);

  const deliberacions = [];
  for (const persona of persones) {
    const model = validaModelNode0(persona.model);
    const prompt = construeixPromptPersona(persona, mostres);
    const inici = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${origin}/api/generate`, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          format: 'json',
          options: { temperature: 0.2, num_ctx: 4096, num_predict: 380 },
        }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`http_${res.status}`);
      const textPayload = await lligRespostaAcotada(res, MAX_OLLAMA_BYTES);
      const payload = JSON.parse(textPayload);
      const interpretat = parsejaJsonModel(payload?.response);
      deliberacions.push({
        ok: Boolean(interpretat),
        personaId: persona.id,
        nom: persona.nom,
        model,
        duradaMs: Date.now() - inici,
        notaSobre10: Number.isFinite(Number(interpretat?.nota_sobre_10)) ? Number(interpretat.nota_sobre_10) : null,
        milloresPositives: Array.isArray(interpretat?.millores_positives)
          ? interpretat.millores_positives.slice(0, 8).map((x) => planaLiniaSegura(x))
          : [],
        reptesOberts: Array.isArray(interpretat?.reptes_oberts)
          ? interpretat.reptes_oberts.slice(0, 8).map((x) => planaLiniaSegura(x))
          : [],
        resumCurt: typeof interpretat?.resum_curt === 'string' ? planaLiniaSegura(interpretat.resum_curt) : '',
      });
    } catch (err) {
      deliberacions.push({
        ok: false,
        personaId: persona.id,
        nom: persona.nom,
        model,
        duradaMs: Date.now() - inici,
        error: planaLiniaSegura(err?.message || err, 160),
        notaSobre10: null,
        milloresPositives: [],
        reptesOberts: [],
        resumCurt: '',
      });
    } finally {
      clearTimeout(timer);
    }
  }
  return deliberacions;
}

export function resumeixEstudi(mostres = [], deliberacions = []) {
  const totalMostres = mostres.length;
  const mostresSanes = mostres.filter((m) => m.ok).length;
  const desbordamentsArrel = mostres.filter((m) => (m.overflowRootPx || 0) > 2).length;
  const retallsInterns = mostres.reduce((acc, m) => acc + (m.overflowClippedCount || 0), 0);
  const totalIconesAlarma = mostres.reduce((acc, m) => acc + (m.alarmIcons || 0), 0);
  const errorsConsola = mostres.reduce((acc, m) => acc + (m.consoleErrors || 0), 0);
  const notesValides = deliberacions.map((d) => d.notaSobre10).filter((n) => Number.isFinite(n));
  const notaMitjanaNode0 = notesValides.length
    ? Number((notesValides.reduce((a, b) => a + b, 0) / notesValides.length).toFixed(2))
    : null;

  return {
    totalMostres,
    mostresSanes,
    desbordamentsArrel,
    retallsInterns,
    totalIconesAlarma,
    errorsConsola,
    escolesTotals: deliberacions.length,
    escolesCompletes: deliberacions.filter((d) => d.ok).length,
    notaMitjanaNode0,
  };
}

export function comparaAmbBaseline(resumActual, resumAnterior = null) {
  if (!resumAnterior || typeof resumAnterior !== 'object') {
    return {
      teBaseline: false,
      milloresConfirmades: [],
      regressionsDetectades: [],
      deltas: null,
    };
  }
  const deltas = {
    desbordamentsArrel: resumActual.desbordamentsArrel - (resumAnterior.desbordamentsArrel || 0),
    retallsInterns: resumActual.retallsInterns - (resumAnterior.retallsInterns || 0),
    totalIconesAlarma: resumActual.totalIconesAlarma - (resumAnterior.totalIconesAlarma || 0),
    errorsConsola: resumActual.errorsConsola - (resumAnterior.errorsConsola || 0),
    notaMitjanaNode0:
      resumActual.notaMitjanaNode0 != null && resumAnterior.notaMitjanaNode0 != null
        ? Number((resumActual.notaMitjanaNode0 - resumAnterior.notaMitjanaNode0).toFixed(2))
        : null,
  };

  const milloresConfirmades = [];
  const regressionsDetectades = [];

  if (deltas.desbordamentsArrel < 0) milloresConfirmades.push(`Reducció de desbordaments d’arrel (${deltas.desbordamentsArrel})`);
  if (deltas.desbordamentsArrel > 0) regressionsDetectades.push(`Augment de desbordaments d’arrel (+${deltas.desbordamentsArrel})`);

  if (deltas.retallsInterns < 0) milloresConfirmades.push(`Reducció d’elements retallats (${deltas.retallsInterns})`);
  if (deltas.retallsInterns > 0) regressionsDetectades.push(`Augment d’elements retallats (+${deltas.retallsInterns})`);

  if (deltas.totalIconesAlarma < 0) milloresConfirmades.push(`Reducció d’icones d’alarma (${deltas.totalIconesAlarma})`);
  if (deltas.totalIconesAlarma > 0) regressionsDetectades.push(`Noves icones d’alarma detectades (+${deltas.totalIconesAlarma})`);

  if (deltas.errorsConsola < 0) milloresConfirmades.push(`Reducció d’errors de consola (${deltas.errorsConsola})`);
  if (deltas.errorsConsola > 0) regressionsDetectades.push(`Nous errors de consola (+${deltas.errorsConsola})`);

  if (deltas.notaMitjanaNode0 != null && deltas.notaMitjanaNode0 > 0) {
    milloresConfirmades.push(`Millora de valoració mitjana al Node 0 (+${deltas.notaMitjanaNode0})`);
  }
  if (deltas.notaMitjanaNode0 != null && deltas.notaMitjanaNode0 < -0.5) {
    regressionsDetectades.push(`Caiguda de valoració mitjana al Node 0 (${deltas.notaMitjanaNode0})`);
  }

  return {
    teBaseline: true,
    milloresConfirmades,
    regressionsDetectades,
    deltas,
  };
}

export function formataInformeMarkdown(informe) {
  const { generatedAt, baseUrl, probeMode, resum, comparativa, deliberacions } = informe;
  const linies = [
    '# Informe Cron d’Usabilitat Rural · Atles 2D',
    '',
    `- **Data d’execució:** \`${planaLiniaSegura(generatedAt, 64)}\``,
    `- **Origen avaluat:** \`${planaLiniaSegura(baseUrl, 128)}\` (mode \`${planaLiniaSegura(probeMode, 16)}\`)`,
    `- **Mostres sanes:** **${resum.mostresSanes} / ${resum.totalMostres}**`,
    `- **Desbordaments d’arrel (> 2 px):** **${resum.desbordamentsArrel}**`,
    `- **Retalls interns detectats:** **${resum.retallsInterns}**`,
    `- **Icones d’alarma comptades:** **${resum.totalIconesAlarma}**`,
    `- **Escoles del Node 0 completes:** **${resum.escolesCompletes} / ${resum.escolesTotals}**`,
  ];
  if (resum.notaMitjanaNode0 != null) {
    linies.push(`- **Valoració mitjana dels perfils simulats:** **${resum.notaMitjanaNode0} / 10**`);
  }
  if (comparativa?.teBaseline) {
    linies.push('', '## Evolució respecte a la passada anterior', '');
    if (comparativa.milloresConfirmades.length) {
      for (const m of comparativa.milloresConfirmades) linies.push(`- Millora: ${planaLiniaSegura(m)}`);
    } else {
      linies.push('- Sense canvis positius nous respecte a la base comparada.');
    }
    if (comparativa.regressionsDetectades.length) {
      for (const r of comparativa.regressionsDetectades) linies.push(`- Regressió a revisar: ${planaLiniaSegura(r)}`);
    }
  }
  if (deliberacions.length) {
    linies.push('', '## Síntesi per perfil rural simulat (Node 0)', '');
    for (const d of deliberacions) {
      linies.push(`### ${planaLiniaSegura(d.nom, 120)} (\`${planaLiniaSegura(d.model, 48)}\`)`);
      if (!d.ok) {
        linies.push(`- Consulta no completada: \`${planaLiniaSegura(d.error || 'resposta_no_json', 120)}\``);
        continue;
      }
      if (d.resumCurt) linies.push(`- **Veredicte:** ${planaLiniaSegura(d.resumCurt)}`);
      for (const mp of d.milloresPositives) linies.push(`- Millora observada: ${planaLiniaSegura(mp)}`);
      for (const ro of d.reptesOberts) linies.push(`- Repte obert: ${planaLiniaSegura(ro)}`);
      linies.push('');
    }
  }
  return `${linies.join('\n').trim()}\n`;
}

function resolOutDirSegur(outDir) {
  const abs = path.resolve(String(outDir));
  let arrelRepoReal = null;
  try {
    arrelRepoReal = fs.realpathSync(arrelSegura());
  } catch {
    arrelRepoReal = null;
  }

  // Troba l'antecessor existent més proper i resol tots els symlinks.
  let cur = abs;
  const pendents = [];
  while (!fs.existsSync(cur)) {
    const pare = path.dirname(cur);
    if (pare === cur) break;
    pendents.unshift(path.basename(cur));
    cur = pare;
  }
  const stCur = fs.lstatSync(cur);
  if (stCur.isSymbolicLink()) {
    throw new Error('symlink_prohibit_en_out_dir');
  }
  const realBase = fs.realpathSync(cur);
  const realTarget = pendents.length ? path.join(realBase, ...pendents) : realBase;

  // Cap escriptura dins de l'arrel del repositori (ni Escriptori, ni src, ni public, ni .git).
  if (arrelRepoReal && dins(arrelRepoReal, realTarget)) {
    throw new Error('escriptura_dins_repositori_prohibida');
  }

  // Allowlist estricta: os.tmpdir() o un contenidor germà d'_investigacio_ia_de_poble fora del repo.
  const tmpReal = fs.realpathSync(os.tmpdir());
  const arrelsPermeses = [tmpReal];
  if (arrelRepoReal) {
    const pareContenidor = path.dirname(arrelRepoReal);
    const invDir = path.join(pareContenidor, '_investigacio_ia_de_poble');
    if (fs.existsSync(invDir) && !fs.lstatSync(invDir).isSymbolicLink()) {
      arrelsPermeses.push(fs.realpathSync(invDir));
    }
  }
  if (!arrelsPermeses.some((base) => dins(base, realTarget))) {
    throw new Error('out_dir_fora_allowlist');
  }

  fs.mkdirSync(realTarget, { recursive: true, mode: 0o700 });
  const stFinal = fs.lstatSync(realTarget);
  if (!stFinal.isDirectory() || stFinal.isSymbolicLink()) {
    throw new Error('out_dir_no_regular');
  }
  return realTarget;
}

function escriuFitxerNoFollow(dirSegur, nomFitxer, contingut) {
  const desti = path.join(dirSegur, nomFitxer);
  const existent = fs.lstatSync(desti, { throwIfNoEntry: false });
  if (existent && existent.isSymbolicLink()) {
    throw new Error('symlink_desti_prohibit');
  }
  const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW;
  const fd = fs.openSync(desti, flags, 0o600);
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile()) throw new Error('desti_no_regular');
    fs.writeFileSync(fd, contingut, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

export async function executaCronAtles2d({
  baseUrl = 'http://localhost:3340',
  probeMode = 'http',
  skipNode0 = false,
  node0Url = 'http://192.168.0.20:11434',
  rutes = RUTES_ESTUDI_ATLES2D,
  persones = PERSONES_RURALS_ATLES2D,
  baselinePath = null,
  outDir = null,
  fetchImpl = fetch,
} = {}) {
  if (!['http', 'cdp'].includes(probeMode)) throw new Error(`probe_mode_invalid:${probeMode}`);
  for (const p of persones) validaModelNode0(p.model);

  const dirSegur = outDir ? resolOutDirSegur(outDir) : null;

  const mostres =
    probeMode === 'cdp'
      ? await executaSondaCdp({ baseUrl, rutes })
      : await executaSondaHttp({ baseUrl, rutes, fetchImpl });

  const deliberacions = skipNode0
    ? []
    : await consultaEscolesNode0({ node0Url, persones, mostres, fetchImpl });

  const resum = resumeixEstudi(mostres, deliberacions);

  let resumAnterior = null;
  if (baselinePath && fs.existsSync(baselinePath)) {
    const previ = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    resumAnterior = previ?.resum || previ;
  }
  const comparativa = comparaAmbBaseline(resum, resumAnterior);

  const informe = {
    schema: 'sdp.atles2d.cron_usabilitat.v1',
    generatedAt: new Date().toISOString(),
    baseUrl: validaUrlObjectiu(baseUrl, { permetNode0: false }),
    probeMode,
    forbiddenModelsGuard: ['qwen3:8b', 'iaia-maria:latest'],
    resum,
    comparativa,
    mostres,
    deliberacions,
  };

  if (dirSegur) {
    escriuFitxerNoFollow(dirSegur, 'informe_usabilitat_atles2d.json', `${JSON.stringify(informe, null, 2)}\n`);
    escriuFitxerNoFollow(dirSegur, 'INFORME_CRON_ATLES2D_USABILITAT.md', formataInformeMarkdown(informe));
  }

  return informe;
}

function lligValorFlag(argv, i, flag) {
  const val = argv[i + 1];
  if (!val || val.startsWith('--')) {
    throw new Error(`valor_absent:${flag}`);
  }
  return val;
}

export async function main(argv = process.argv.slice(2)) {
  let baseUrl = 'http://localhost:3340';
  let probeMode = 'http';
  let skipNode0 = false;
  let node0Url = 'http://192.168.0.20:11434';
  let baselinePath = null;
  let outDir = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--skip-node0') skipNode0 = true;
    else if (arg === '--url') { baseUrl = lligValorFlag(argv, i, arg); i++; }
    else if (arg === '--probe') { probeMode = lligValorFlag(argv, i, arg); i++; }
    else if (arg === '--node0') { node0Url = lligValorFlag(argv, i, arg); i++; }
    else if (arg === '--baseline') { baselinePath = lligValorFlag(argv, i, arg); i++; }
    else if (arg === '--out-dir') { outDir = lligValorFlag(argv, i, arg); i++; }
    else throw new Error(`argument_invalid:${arg}`);
  }

  const informe = await executaCronAtles2d({
    baseUrl,
    probeMode,
    skipNode0,
    node0Url,
    baselinePath,
    outDir,
  });
  process.stdout.write(`${JSON.stringify(informe.resum, null, 2)}\n`);
  return informe;
}

if (esMain(import.meta.url)) {
  main().catch((err) => {
    process.stderr.write(`${err.message}\n`);
    process.exitCode = 1;
  });
}
