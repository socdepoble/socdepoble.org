import fs from 'node:fs';
import path from 'node:path';

/**
 * v1.2.28 · T1 (IDEA-435 / EGM-Design P0-1)
 * Substituïx en temps de `vite build` la `<meta http-equiv="Content-Security-Policy">`
 * de desenvolupament d'`index.html` per la política de producció de `firebase.json`
 * (excloent `frame-ancestors`, que l'especificació W3C CSP prohibix en `<meta>` i
 * provocaria un avís de consola a Chromium).
 *
 * Així `index.html` al repositori conserva HMR i localhost per a `localhost:3340`
 * i la compatibilitat amb `vite.natiu.config.js` (`META_CSP_DEL_WEB`), mentre cap
 * `dist/index.html` publicat inclou `localhost`, `127.0.0.1`, `ws:`, `http:` ni `sdp-media:`.
 */
export function directivesMetaDeCapcalera(cspCapcalera) {
  const parts = String(cspCapcalera || '')
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .filter((d) => !/^frame-ancestors(?:\s|$)/i.test(d));
  if (!parts.length) {
    throw new Error('[sdp-csp-produccio-html] La CSP de firebase.json és buida.');
  }
  const resultat = `${parts.join('; ')};`;
  if (/(?:https?|wss?):\/\/(?:localhost|127\.0\.0\.1|\[::1\])|\bsdp-media:/i.test(resultat)) {
    throw new Error(`[sdp-csp-produccio-html] La CSP de producció conté orígens locals o esquemes interns: ${resultat}`);
  }
  return resultat;
}

export function transformaMetaCspHtml(html, cspCapcalera) {
  const metaProd = directivesMetaDeCapcalera(cspCapcalera);
  const re = /<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*">/g;
  const trobades = [...String(html).matchAll(re)];
  if (trobades.length !== 1) {
    throw new Error(`[sdp-csp-produccio-html] index.html ha de contindre exactament 1 meta CSP (trobades: ${trobades.length}).`);
  }
  return String(html).replace(re, `<meta http-equiv="Content-Security-Policy" content="${metaProd}">`);
}

export default function cspProduccioHtml({ arrel = process.cwd() } = {}) {
  return {
    name: 'sdp-csp-produccio-html',
    apply: 'build',
    transformIndexHtml(html) {
      const fb = JSON.parse(fs.readFileSync(path.join(arrel, 'firebase.json'), 'utf8'));
      const reglaGlobal = fb?.hosting?.headers?.find((r) => r.source === '**');
      const csp = reglaGlobal?.headers?.find((h) => h.key === 'Content-Security-Policy')?.value;
      if (!csp) {
        throw new Error('[sdp-csp-produccio-html] No s’ha trobat Content-Security-Policy a firebase.json (source "**").');
      }
      return transformaMetaCspHtml(html, csp);
    },
  };
}
