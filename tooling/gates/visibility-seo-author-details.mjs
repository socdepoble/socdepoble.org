#!/usr/bin/env node
/**
 * visibility-seo-author-details.mjs
 * Porta d'Autor (Fernando Tellado · "El Schema de autor perfecto no es el que más dice, sino el que puedes demostrar")
 *
 * Verifica dues invariants sobre tot JSON-LD emés pel repositori i pels HTML pre-renderitzats:
 *  1) Sobrietat verificable d'autor: qualsevol objecte d'autoria (`author`, `creator` o entitat amb `@type: "Person"`)
 *     només pot declarar claus verificables de la llista blanca (`@context`, `@type`, `@id`, `name`, `url`, `description`, `image`),
 *     prohibint explícitament atributs d'autoritat inflats o personals (`jobTitle`, `hasCredential`, `knowsAbout`, `award`,
 *     `alumniOf`, `honorificPrefix`, `honorificSuffix`, `email`, `telephone`, `taxID`, `vatID`).
 *  2) Visibilitat real en pantalla: quan s'audita un fitxer HTML amb `<body>` renderitzat, tot `name` (i `description` si
 *     existix) declarat en un autor JSON-LD ha d'aparéixer al text visible del document (fora d'elements `<script>`, `<style>`,
 *     `<template>`, `hidden`, `aria-hidden="true"` o estil inline `display:none`/`visibility:hidden`), i tota `url` d'autor ha
 *     de ser canònica (sense query d'analítica ni fragments).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanHtmlVisibility, HtmlVisibilityError, LIMITS_HTML_VISIBILITY } from '../seo/visibility-html-scanner.mjs';
import { esMain } from '../lib/arrel.mjs';
export const CLAUS_PERMESES_PERSONA_O_AUTOR = new Set(['@context', '@type', '@id', 'name', 'url', 'description', 'image']);
export const CLAUS_PROHIBIDES_AUTORITAT_INFLADA = new Set(['jobTitle', 'hasCredential', 'knowsAbout', 'award', 'alumniOf', 'affiliation', 'honorificPrefix', 'honorificSuffix', 'email', 'telephone', 'sameAs', 'worksFor', 'memberOf']);

/** P-AUT03.atomic.v1: bounded supported HTML/CSS; unknown visibility never certifies. */
export function extreuTextVisibleHtml(html) {
  const result = scanHtmlVisibility(html);
  if (result.visibilityDiagnostics.length) {
    const first = result.visibilityDiagnostics[0];
    throw new HtmlVisibilityError(first.code, first.offset);
  }
  return result.textVisible;
}
export function esUrlCanonicaValida(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password || u.hash) return false;
    // Cap paràmetre d'analítica ni consulta espúria (només s'admet ?item=<slug> canònic de wikidepoble)
    if (u.search) {
      if (u.pathname === '/wikidepoble' && /^\?item=[a-zA-Z0-9_-]{1,180}$/.test(u.search)) return true;
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
export const LIMITS_JSONLD_AUTHOR = Object.freeze({
  nodes: 10000,
  depth: 64,
  authorsPerDocument: 128
});
const ROLS_AUTOR = new Set(['author', 'creator', 'accountablePerson']);
const esPersona = node => [node?.['@type']].flat().some(t => ['Person', 'https://schema.org/Person', 'http://schema.org/Person'].includes(t));
function visitaJsonLd(value, initialRole, visit) {
  const stack = [{
      node: value,
      role: initialRole,
      depth: 0
    }],
    seen = new WeakSet();
  let count = 0;
  while (stack.length) {
    const {
      node,
      role,
      depth
    } = stack.pop();
    if (++count > LIMITS_JSONLD_AUTHOR.nodes || depth > LIMITS_JSONLD_AUTHOR.depth) throw new HtmlVisibilityError('JSONLD_COMPLEXITY_LIMIT');
    if (node === null || node === undefined) continue;
    if (typeof node !== 'object') {
      if (role) visit(node, true);
      continue;
    }
    if (seen.has(node)) throw new HtmlVisibilityError('JSONLD_CYCLE');
    seen.add(node);
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) stack.push({
        node: node[i],
        role,
        depth: depth + 1
      });
      continue;
    }
    if (node['@type'] !== undefined && typeof node['@type'] !== 'string' && !(Array.isArray(node['@type']) && node['@type'].every(value => typeof value === 'string'))) throw new HtmlVisibilityError('JSONLD_TYPE_UNSUPPORTED');
    visit(node, role || esPersona(node));
    for (const [key, child] of Object.entries(node)) {
      if (key === '@context' && ![undefined, 'https://schema.org', 'https://schema.org/', 'http://schema.org', 'http://schema.org/'].includes(child)) {
        throw new HtmlVisibilityError('JSONLD_CONTEXT_UNSUPPORTED');
      }
      if (child !== null && (typeof child === 'object' || ROLS_AUTOR.has(key))) stack.push({
        node: child,
        role: ROLS_AUTOR.has(key),
        depth: depth + 1
      });
    }
  }
}
function hiHaAutoria(node) {
  let count = 0;
  visitaJsonLd(node, false, (_node, role) => {
    if (role && ++count > LIMITS_JSONLD_AUTHOR.authorsPerDocument) throw new HtmlVisibilityError('JSONLD_AUTHORS_LIMIT');
  });
  return count;
}
export function auditaObjecteJsonLd(node, {
  origen = 'jsonld',
  textVisible = null,
  exigirVisibilitat = false
} = {}, infraccions = [], enRolAutor = false) {
  const add = (codi, camp, detall) => infraccions.push({
    codi,
    origen,
    ...(camp ? {
      camp
    } : {}),
    detall
  });
  try {
    visitaJsonLd(node, enRolAutor, (entity, role) => {
      if (!role) return;
      if (typeof entity === 'string') {
        if (!entity.trim()) add('SCHEMA_AUTOR_SENSE_NOM', 'name', 'Autoria sense nom.');else if (exigirVisibilitat && !textVisible.includes(entity.trim())) add('SCHEMA_AUTOR_INVISIBLE_NOM', 'name', 'El nom declarat no apareix al text acreditat.');
        return;
      }
      if (!entity || typeof entity !== 'object') {
        add('SCHEMA_AUTOR_TIPUS_INVALID', null, 'Autoria fora del subconjunt JSON-LD acreditat.');
        return;
      }
      for (const key of Object.keys(entity)) {
        if (CLAUS_PROHIBIDES_AUTORITAT_INFLADA.has(key)) add('SCHEMA_AUTOR_CAMP_PROHIBIT', key, 'Camp d’autoritat inflat o sensible prohibit.');else if (!CLAUS_PERMESES_PERSONA_O_AUTOR.has(key)) add('SCHEMA_AUTOR_CLAU_FORA_LLISTA_BLANCA', key, 'Clau fora de la llista blanca d’autoria.');
      }
      if (typeof entity.name !== 'string' || !entity.name.trim()) add('SCHEMA_AUTOR_SENSE_NOM', null, 'Tot autor necessita un nom no buit.');
      if (entity.url !== undefined && !esUrlCanonicaValida(entity.url)) add('SCHEMA_AUTOR_URL_NO_CANONICA', 'url', 'La URL declarada no és HTTPS canònica.');
      if (exigirVisibilitat && typeof textVisible === 'string') {
        for (const key of ['name', 'description']) {
          if (typeof entity[key] === 'string' && entity[key].trim() && !textVisible.includes(entity[key].trim())) {
            add(key === 'name' ? 'SCHEMA_AUTOR_INVISIBLE_NOM' : 'SCHEMA_AUTOR_INVISIBLE_DESCRIPCIO', key, 'El text declarat no apareix al cos acreditat.');
          }
        }
      }
    });
  } catch (error) {
    add('SCHEMA_JSONLD_NO_ACREDITAT', null, error instanceof HtmlVisibilityError ? error.code : 'JSONLD_EXECUTION_ERROR');
  }
  return infraccions;
}
export function auditaDocumentHtml(html, origen = 'document.html') {
  const infraccions = [];
  let scan;
  try {
    scan = scanHtmlVisibility(html);
  } catch (error) {
    return {
      scriptsAuditats: 0,
      teCosAmbContingut: false,
      autoriaDetectada: false,
      visibilitat: 'no_acreditada',
      infraccions: [{
        codi: 'SCHEMA_HTML_NO_ACREDITAT',
        origen,
        detall: error instanceof HtmlVisibilityError ? error.code : 'HTML_EXECUTION_ERROR'
      }]
    };
  }
  let autoriaDetectada = false,
    authorCount = 0;
  for (let i = 0; i < scan.scripts.length; i++) {
    const origin = `${origen}#ldjson-${i + 1}`;
    let node, author;
    try {
      node = JSON.parse(scan.scripts[i]);
      if (!node || typeof node !== 'object') throw new HtmlVisibilityError('JSONLD_ROOT_UNSUPPORTED');
      author = hiHaAutoria(node);
      authorCount += author;
      if (authorCount > LIMITS_JSONLD_AUTHOR.authorsPerDocument) throw new HtmlVisibilityError('JSONLD_AUTHORS_LIMIT');
    } catch (error) {
      infraccions.push({
        codi: error instanceof SyntaxError ? 'SCHEMA_JSONLD_INVALID' : 'SCHEMA_JSONLD_NO_ACREDITAT',
        origen: origin,
        detall: error instanceof HtmlVisibilityError ? error.code : 'JSONLD_PARSE_ERROR'
      });
      continue;
    }
    autoriaDetectada ||= author > 0;
    const visibilityNeeded = author > 0 && scan.teCosAmbContingut;
    if (visibilityNeeded && scan.visibilityDiagnostics.length) {
      for (const diagnostic of scan.visibilityDiagnostics) infraccions.push({
        codi: 'SCHEMA_VISIBILITAT_NO_ACREDITADA',
        origen: origin,
        detall: diagnostic.code
      });
    }
    auditaObjecteJsonLd(node, {
      origen: origin,
      textVisible: scan.textVisible,
      exigirVisibilitat: visibilityNeeded && scan.visibilityDiagnostics.length === 0
    }, infraccions);
  }
  return {
    scriptsAuditats: scan.scripts.length,
    teCosAmbContingut: scan.teCosAmbContingut,
    autoriaDetectada,
    visibilitat: !autoriaDetectada ? 'no_aplicable_sense_autoria' : !scan.teCosAmbContingut ? 'no_aplicable_sense_cos' : scan.visibilityDiagnostics.length ? 'no_acreditada' : 'acreditada_en_gramatica',
    diagnosticsVisibilitat: scan.visibilityDiagnostics,
    infraccions,
    stats: scan.stats
  };
}
/** Bound before reading HTML bytes, including concurrent growth; never allocate by file size. */
function auditaFitxerHtml(file, origin) {
  let fd;
  try {
    const before = fs.lstatSync(file);
    if (!before.isFile() || before.isSymbolicLink()) throw new HtmlVisibilityError('HTML_FILE_TYPE_UNSUPPORTED');
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    const stat = fs.fstatSync(fd),
      maximum = LIMITS_HTML_VISIBILITY.htmlBytes;
    if (!stat.isFile() || before.ino !== stat.ino || before.dev !== stat.dev) throw new HtmlVisibilityError('HTML_FILE_CHANGED');
    if (stat.size > maximum) throw new HtmlVisibilityError('HTML_SIZE_LIMIT');
    const bytes = Buffer.alloc(maximum + 1);
    let size = 0,
      count;
    while (size < bytes.length && (count = fs.readSync(fd, bytes, size, bytes.length - size, null)) > 0) size += count;
    if (size > maximum) throw new HtmlVisibilityError('HTML_SIZE_LIMIT');
    let html;
    try {
      html = new TextDecoder('utf-8', {
        fatal: true
      }).decode(bytes.subarray(0, size));
    } catch {
      throw new HtmlVisibilityError('HTML_UTF8_INVALID');
    }
    return auditaDocumentHtml(html, origin);
  } catch (error) {
    return {
      scriptsAuditats: 0,
      teCosAmbContingut: false,
      infraccions: [{
        codi: 'SCHEMA_HTML_NO_ACREDITAT',
        origen: origin,
        detall: error instanceof HtmlVisibilityError ? error.code : 'HTML_FILE_READ_ERROR'
      }]
    };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}
export async function auditaRepositori(repoRoot, distDir = null) {
  const infraccions = [];
  let fitxersAuditats = 0;
  let blocsJsonLd = 0;

  // 1. Auditar index.html de l'arrel
  const indexHtmlPath = path.join(repoRoot, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    const r = auditaFitxerHtml(indexHtmlPath, 'index.html');
    fitxersAuditats++;
    blocsJsonLd += r.scriptsAuditats;
    infraccions.push(...r.infraccions);
  }

  // 2. Auditar emissió dinàmica de social-edge.mjs (tots els tipus incloent Person)
  const socialEdgePath = path.join(repoRoot, 'tooling/seo/social-edge.mjs');
  if (fs.existsSync(socialEdgePath)) {
    const mod = await import(pathToFileURL(socialEdgePath).href);
    for (const schema of mod.SCHEMES || ['WebPage', 'Article', 'Person']) {
      const titol = schema === 'Person' ? 'Javi Llinares' : 'Pàgina de prova';
      const desc = 'Descripció pública verificable en pantalla.';
      const headHtml = mod.renderSocialHead({
        title: titol,
        description: desc,
        type: schema === 'Article' ? 'article' : 'website',
        schema,
        index: true,
        canonical: 'https://socdepoble.org/prova',
        image: {
          url: 'https://socdepoble.org/assets/test.png',
          alt: 'Alt'
        }
      }, 'https://socdepoble.org/');
      const docSimulat = `<!doctype html><html><head>${headHtml}</head><body><main><h1>${titol}</h1><p>${desc}</p></main></body></html>`;
      const r = auditaDocumentHtml(docSimulat, `social-edge.mjs:${schema}`);
      fitxersAuditats++;
      blocsJsonLd += r.scriptsAuditats;
      infraccions.push(...r.infraccions);
    }
  }

  // 3. Auditar codi font de src/hooks/useSEO.js i exportaMunicipiOpenData.js contra camps prohibits
  for (const rel of ['src/hooks/useSEO.js', 'src/data/exportaMunicipiOpenData.js', 'wordpress-plugin/includes/seo.php']) {
    const p = path.join(repoRoot, rel);
    if (!fs.existsSync(p)) continue;
    fitxersAuditats++;
    const src = fs.readFileSync(p, 'utf8');
    for (const campProhibit of ['hasCredential', 'knowsAbout', 'honorificPrefix', 'honorificSuffix', 'alumniOf']) {
      if (new RegExp(`['"]?${campProhibit}['"]?\\s*:`).test(src)) {
        infraccions.push({
          codi: 'SCHEMA_CODI_CAMP_PROHIBIT',
          origen: rel,
          camp: campProhibit,
          detall: `El generador ${rel} conté el camp d'autoritat no verificable "${campProhibit}".`
        });
      }
    }
  }

  // 4. Si es passa un directori dist/ pre-renderitzat, auditar tots els seus index.html
  if (distDir && fs.existsSync(distDir)) {
    const walk = dir => {
      for (const ent of fs.readdirSync(dir, {
        withFileTypes: true
      })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full);else if (ent.isFile() && ent.name.endsWith('.html')) {
          const r = auditaFitxerHtml(full, path.relative(distDir, full));
          fitxersAuditats++;
          blocsJsonLd += r.scriptsAuditats;
          infraccions.push(...r.infraccions);
        }
      }
    };
    walk(distDir);
  }
  return {
    ok: infraccions.length === 0,
    fitxersAuditats,
    blocsJsonLd,
    infraccions
  };
}
if (esMain(import.meta.url)) {
  const args = process.argv.slice(2);
  let repoRoot = process.cwd();
  let distDir = null;
  for (let i = 0; i < args.length; i++) {
    if ((args[i] === '--repo' || args[i] === '--root') && args[i + 1]) repoRoot = path.resolve(args[++i]);else if (args[i] === '--dist' && args[i + 1]) distDir = path.resolve(args[++i]);
  }
  auditaRepositori(repoRoot, distDir).then(res => {
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  }).catch(e => {
    console.log(JSON.stringify({
      ok: false,
      infraccions: [{
        codi: 'SCHEMA_AUDITOR_EXEC_ERROR',
        detall: e instanceof HtmlVisibilityError ? e.code : 'AUDIT_EXECUTION_ERROR'
      }]
    }));
    process.exit(1);
  });
}
