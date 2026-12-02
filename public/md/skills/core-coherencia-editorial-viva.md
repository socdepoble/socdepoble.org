---
name: core-coherencia-editorial-viva
description: "Mantín sincronitzades les pàgines públiques i la Wiki quan canvien l’arquitectura, les aplicacions, el Node 0 o l’equip d’IAs, amb propagació editorial i comprovacions del cens."
type: skill
status: actiu
triggers_on:
  - coherencia editorial
  - actualitzacio tecnica
  - pagines publiques
contracte.llig:
  - .agents/consell.json
  - _wiki_de_poble/01_ser
  - _wiki_de_poble/02_saber/architecture
  - src/sections/text
  - src/sections/profile/aplicacions.js
  - src/sections/control
  - tooling/gates/tractor-cens.mjs
contracte.escriu:
  - _wiki_de_poble/01_ser
  - _wiki_de_poble/02_saber/architecture
  - src/sections/text
  - src/sections/control
  - src/sections/profile/aplicacions.js
  - src/data/wikiManifest.js
motors:
  - tooling/gates/tractor-cens.mjs
---

# Tractor de Coherència Editorial i Didàctica Viva (`core-coherencia-editorial-viva`)

## 1. Llei Fonamental (Ordre Directa del Mestre Javi)
**Està terminantment prohibit fer actualitzacions de codi, de disseny, d'aplicacions, de maquinari (Node 0) o de l'equip d'IAs i deixar desactualitzat el text explicatiu de les pàgines de Sóc de Poble que en parlen.**

Sempre que canvie la realitat tècnica o operativa del projecte, el mateix lot de treball (o el mateix torn d'implementació) **HA D'ACTUALITZAR OBLIGATÒRIAMENT** totes les pàgines de `socdepoble.org` i de `_wiki_de_poble/` que facen referència a eixa peça.

## 2. Mapa de Propagació Obligatòria (Què cal actualitzar quan canvia cada peça)

Abans de tancar qualsevol tasca, les IAs de Frontera (Claude, Codex, Gemini/MarIA) i la Quadrilla del Node 0 han d'executar aquest rastreig de coherència:

1. **Si canvia l'equip d'IAs, els models instal·lats al Node 0 o la forma de treballar del Consell:**
   - `_wiki_de_poble/01_ser/agents_equip_ia.md` + `_wiki_de_poble/01_ser/03_equip_ia.md` + `_wiki_de_poble/01_ser/04_taula_potencia_models.md` (+ sincronització a `src/data/wikiManifest.js`).
   - `src/sections/text/pageContent.js` → clau `"node-zero"` (`/page/node-zero`, on s'explica el Mac mini M4 com a servidor i com hi viuen i treballen les IAs del Node 0).
   - `src/sections/text/pageContent.js` → clau `"fediversity"` (`/page/fediversity`, on s'explica el pilot comunitari del Node 0 i la sobirania tecnològica).
   - `src/sections/text/pageContent.js` → claus `"projecte"` (`/projecte`) i `"anima"` (`/anima`), si canvia el rol de les IAs.
   - **Regla de portes:** Verificar sempre que es respecta `node tooling/gates/tractor-cens.mjs` (conservar citades les 12 membres oficials de `.agents/consell.json` i no posar xifres diferents de `12` davant dels substantius reservats pel tractor) i actualitzar les empremtes corresponents de `pageContent`.

2. **Si s'obri, s'activa o avança una Aplicació interna (`Gestoria`, `TPV del Bar`, `Rebost`, `Salut`, `Lector RSS`, `Arbre Genealògic`, `Snippet`, `Laboratori HTML`):**
   - `src/sections/profile/aplicacions.js` (columna `APLICACIONS` del perfil).
   - `src/sections/control/` (fitxes de Control com `FitxaSnippet.jsx`).
   - `src/sections/text/pageContent.js` → clau `"versions"` (`/versions` en les 5 llengües, enllaçada amb `core-versions-i-notes-llancament`).
   - `src/sections/text/pageContent.js` → clau `"projecte"` («Del projecte a les eines»).

3. **Si canvia el maquinari, l'emmagatzematge o els serveis del Node 0 (`Mac mini M4` / `MacBook`):**
   - `src/sections/text/pageContent.js` → clau `"node-zero"` (`/page/node-zero`) i clau `"fediversity"` (`/page/fediversity`).
   - `_wiki_de_poble/02_saber/architecture/perfil_minim_allotjament_node_municipal.md`.

## 3. Regla d'Estil: Didàctica Radical («En paraules de poble»)
Quan s'actualitze qualsevol d'aquestes pàgines:
- **Zero argot críptic sense explicar:** Si es nomena una tecnologia o un model d'IA, s'ha d'explicar **amb paraules planes i didàctiques** què és, d'on ve, per a què serveix dins del poble i per què el fem servir, de manera que tant el Mestre com qualsevol veí o avaluador ho entenguen a la primera lectura.
- **Escaneig visual (`core-llegibilitat-text`):** Usar subtítols clars (`H3`, `H4`, `H5`) i **negretes estratègiques** (6–8 per paràgraf llarg) perquè es puga entendre tot el text llegint-lo d'un colp d'ull.
- **Honestedat verificable (`core-salfumant-radical`):** Distingir sempre amb transparència total què corre dins del nostre Mac mini M4 en local a cost zero, què corre al núvol amb subscripció o capa gratuïta, i què està en fase de «Mostra oberta en proves».
- **Empatia humana radical i zero ofenses gratuïtes (`iaia-maria-core §28`):** Revisar sempre cada refrany, exemple local, acudit o crònica amb moltíssim tacte humà; descartar d'arrel qualsevol frase o tòpic folklòric que puga ofendre o estigmatitzar qualsevol col·lectiu, ètnia, gènere o poble sense cap motiu.

## Vincles
- [[00_INDEX_SKILLS]]
