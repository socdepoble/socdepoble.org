---
name: core-certificacio-enllacos
description: "Tractor cognitiu obligatori per verificar dues vegades (router SPA canònic + resposta HTTP/contingut en viu) qualsevol enllaç o URL abans d'entregar-lo a l'usuari, publicar-lo o incloure'l en correus externs."
type: skill
status: actiu
triggers_on:
  - certificar enllacos
  - verificar url
  - anti-404 SPA
contracte.llig:
  - AGENTS.md
  - src/config/navigation.js
  - src/sections/text/pageContent.js
  - public/opendata/manifest.json
  - firebase.json
  - vercel.json
  - tooling/gates/certifica-enllacos.mjs
  - tooling/seo
contracte.escriu:
  - _wiki_de_poble/04_escriptori
motors:
  - tooling/gates/certifica-enllacos.mjs
---

# Certificació d'Enllaços (Doble Verificació Anti-404 SPA)

## Regla d'Or (Innegociable)

Mai escrigues ni entregues una URL de memòria ni et fies d'un simple `curl -I` sobre una ruta d'una Single Page Application (SPA). En una SPA, el servidor retorna `HTTP 200` (`/index.html`) per a rutes inexistents i és el router de React qui mostra `Error 404 — Ací no hi ha res`.

- **Slugs d'URL 100% ASCII (Zero Tildes, Accents ni `%C3%B3`):** Està terminantment prohibit incloure tildes, accents, diacrítics o codificacions percentuals (`%C3%B3`, `ó`, `à`, `ç`) dins de l'slug de qualsevol URL interna o externa. Per exemple, la URL canònica d'Apple App Store és **sempre** `https://apps.apple.com/es/app/soc-de-poble/id6826441844` (mai `sóc-de-poble` ni `s%C3%B3c-de-poble`).
- **Revisió Adversarial Obligatòria amb el Node 0:** Cap enllaç ni versió es pot publicar o desplegar sense passar abans per una auditoria adversarial dels models del Node 0 (`http://adreça de la xarxa local`, ex. `qwen2.5-coder:7b` i `deepseek-r1:8b`) que verifique l'absència de diacrítics a l'slug, la resposta HTTP real i la identitat de l'aplicació o pàgina de destinació.

## Procediment de Doble Comprovació (`certifica-enllacos.mjs` + Node 0)

Sempre que redactes un correu, un dossier, una pàgina de contingut o una resposta amb enllaços:

1. **Verificació 1 · Contracte del Router i Arbre Físic:**
   - Rutes `/page/:slug`: comprova que `:slug` és clau pròpia de `PAGE_COPY` (`src/sections/text/pageContent.js`) o de `PAGE_ROUTE_MAP` (`src/config/navigation.js`). Per exemple, la pàgina de Fediversity és `/page/fediversity` (o `/fediversity`), mai `/page/projecte-fediversity`.
   - Rutes `/opendata/*`: comprova que el fitxer existeix a `public/opendata/` i figura a `public/opendata/manifest.json`.
   - Rutes `/.well-known/*`, `/nodeinfo/*`, `/ap/*`: comprova que les emet `tooling/seo/genera-federacio.mjs` i que `firebase.json` / `vercel.json` no les reescriuen a `/index.html`.
2. **Verificació 2 · Comprovació en Viu (`--remot`):**
   - Executa `node tooling/gates/certifica-enllacos.mjs --remot <fitxer_o_url>` per corroborar que cada URL respon `HTTP 200`, amb el `Content-Type` semàntic esperat i sense caure en cap fallback d'error.
3. **Certificació:** Inclou sempre el segell de verificació de `certifica-enllacos.mjs` quan lliures un text amb enllaços crítics per a tercers (com NLnet Fediversity, Apple, Google o WordPress.org).

## Vincles
- [[00_INDEX_SKILLS]]
