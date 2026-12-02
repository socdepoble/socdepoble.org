---
name: core-craft-anything-pedra-seca
description: "Reconstruïx i contrasta pàgines amb captures autoritzades, mesures CDP, sala neta i verificació multi-amplària de Pedra Seca. Usa’l per a paritat visual i fluxos tàctils."
type: skill
status: actiu
triggers_on:
  - craft anything
  - clean-room
  - paritat visual
contracte.llig:
  - AGENTS.md
  - .agents/skills/sdp-pedra-seca/SKILL.md
  - .agents/skills/sdp-clon-whatsapp/SKILL.md
  - .agents/skills/sdp-clon-loiverse/SKILL.md
  - _wiki_de_poble/04_escriptori/01_produccio
  - src
  - tooling/gates/tractor-craft-paritat-visual.mjs
contracte.escriu:
  - src
  - _wiki_de_poble/04_escriptori
motors:
  - tooling/gates/tractor-craft-paritat-visual.mjs
---

# Tractor Craft Anything x Pedra Seca (Creació de Pàgines, Paritat Visual i Disseny Humanitzat)

Aquest procediment integra l'enginyeria de reconstrucció verificada de **Craft Anything** (`storytold/craft-anything`, divulgat per **Alejavi Rivera**) dins de l'arquitectura **Pedra Seca** de Sóc de Poble. Transforma l'acte de crear o revisar qualsevol pàgina (`/xat`, `/app/bar`, `/app/rebost`, `/mercat`, fitxes i pàgines institucionals) en un bucle mecànic determinista de **4 fases (`Estudi -> Llibre d'Obligacions -> Construcció Clean-Room -> Check Multi-Amplària i Refinament`)** que apropa la IAIA MarIA i l'eixam al **Mode Jarvis** i a la humanització pel disseny.

## 1. Regla de Sala Neta (Clean-Room i Zona Sagrada)

1. **Zero Còpia de Codi Alié ni Scraping Prohibit:** S'estudia exclusivament el comportament observable i les captures de referència autoritzades pel Mestre en `_wiki_de_poble/04_escriptori/01_produccio/` (`WhatsApp-Clon-01/`, `WhatsApp-Clon-02/`, `loyverse_clon/`, `loyverse_clon_ipad/`, `loyverse_clon_mobil/`). Està prohibit modificar o esborrar res de `01_produccio/` (`AGENTS.md §12`) i prohibit importar manuals externs o polítiques de tercers (`sdp-clon-whatsapp §3`).
2. ** Separació Carcassa Visual vs Fons Propi:** De les captures de referència se'n calca l'ergonomia cognitiva de corba d'aprenentatge zero (disposició de barres, llistats, estats buits, fulls inferiors i fluxos), però tota la lògica de dades, criptografia (`sdp-xat-v1`), cèntims enters i seguretat RLS passa pels contractes propis de Sóc de Poble (`src/data/backendPort.js`).

## 2. Fase 1 · Estudi i Mesura Multi-Amplària (`Study` -> registre de captura generat)

Abans d'escriure o auditar una vista, s'executa el tractor operatiu (`tractor-craft-paritat-visual.mjs`) sobre les **5 amplàries canòniques de Pedra Seca** (`320 px`, `359 px`, `360 px`, `768 px`, `1280 px`):

1. **Fotografia i Geometria DOM (`layouts`):** Per cada amplària es desa `screenshot-<width>.png` i es mesura al navegador real (`Chrome Headless CDP`):
   - `page_w` vs `width` (detecció estricta de scroll horitzontal: `page_w <= width + 1`).
   - Escala tipogràfica efectiva (`h1`, `h2`, `body`) i espaiats (`pad`, `per_row`, `column.max_w`).
   - **Detector de Franges Fantasma Buides:** Qualsevol columna o contenidor germà amb amplària `>= 80 px` i alçària `>= 240 px` sense contingut ni controls visibles es marca com a defecte estructural (ex. columna morta entre el menú lateral i l'àrea de tiquets).
   - **Detector de Targetes Fantasma Duplicades:** Detecció de targetes consecutives idèntiques amb estat buit (`0 línies · 0,00 €`) que embruten la interfície.
2. **Estats Interactius Oberts (`states` i `states-360`):** Els menús, pestanyes, filtres i fulls inferiors s'obrin un per un tant en escriptori (`1280 px`) com en mòbil (`360 px`), registrant els estats en l'evidència d'eixida de l'assaig perquè cap botó o pestanya quede mort o decoratiu. Esta fase requerix una sonda interactiva pròpia; el tractor canònic no la genera.
3. **Esquelet Semàntic (`outline`) i Salut (`health` + `a11y`):**
   - Seqüència ordenada de regions (`header`, `nav`, `main`, `aside`, `form`, `list`, `button`, `form field`) per calcular la semblança estructural (`StructureLikeness` via LCS).
   - Zero errors de consola, zero avisos d'HMR per imports circulars, zero peticions fallides (`>= 400` o `503`), zero imatges trencades (`naturalWidth === 0`), zero controls sense etiqueta accessible (`unnamed_controls = 0`) i `lang` declarat.

## 3. Fase 2 · Disseny Tàctil Humanitzat i Llibre d'Incògnites (`Claims + Unknowns`)

Tota pàgina nova o fortificada ha de complir la **Gramàtica d'Humanització pel Disseny**:

1. **Jerarquia Tàctil de 3 Superfícies (`canvas -> card -> field`):**
   - `canvas`: el llenç de repòs de la pàgina (Pedra Seca).
   - `card`: la superfície agrupadora un graó per damunt del llenç.
   - `field`: tot camp editable o cercador és un graó més lluminós i acollidor que la targeta on viu, convidant la persona a escriure sense necessitat de vores negres agressives en repòs, i mostrant un halo suau (`focus_ring` de `3 px`) en rebre el focus.
2. **Una Sola Acció `Hero` per Pantalla i Diana Sènior AAA:**
   - Cada vista declara **una única acció primària evident** amb mida `Hero` (`>= 48 px` estandarditzat i **`>= 56 px` en Mode Sènior AAA** `P1-80`), amb icona + verb clar.
   - Cap taula de `>= 3` columnes (`P0-128`): fitxes apilades amb jerarquia H1–H6 i **negretes d'escaneig ràpid**.
3. **Copy Humà Sense Argot (5 Llengües `va/es/en/fr/gl`):**
   - Els estats de càrrega, buit o error parlen com una veïna amb trellat (3–5 frases curtes com a màxim, ex. *«Revisant els missatges del xat…»*), mai mostrant rutes de fitxers, noms de taules SQL ni codis HTTP crus a l'usuari final.
   - Zero ús dels mots prohibits per la `Llei 32` (*«sobirà/sobirana»*, *«el servidor del poble»* -> sempre **«el servidor de Sóc de Poble»**).
4. **Llibre d'Incògnites (`Unknowns`) i Afirmacions (`Page Claims`):**
   - Si falta evidència d'un estat (ex. com reacciona un flux quan no hi ha connexió o quina captura de `01_produccio/` correspon a una subvista), es registra a `unknowns[]` amb severitat i pla de sonda. **Mai s'inventa un comportament en silenci.**

## 4. Fase 3 · Construcció amb Brief Dual (IAs amb Visió + Node 0 Textual)

El tractor emet un **Brief Dual** perquè els 4 carrils treballen coordinats:

1. **Carrils amb Visió (`MarIA`, `Claude`, `Codex`, `Gemini` i `gemma3:12b` al Node 0):** Ingerixen tant les captures `screenshot-<width>.png` en parell amb les captures de `01_produccio/` com el JSON de captura generat per la mateixa execució (per a `/xat`, `/tmp/sdp_craft_paritat/captures/xat/capture.json`, segons l’ordre de la secció 6).
2. **Escoles Textuals del Node 0 (`qwen2.5-coder:14b`, `deepseek-r1:14b`, `hermes3:8b`, `iaia-maria:latest`):** Ingerixen les mesures CSS exactes del mateix JSON de captura generat (`layouts`, `design_notes`, `health_notes`) i el graf d'imports de `src/` per caçar desquadraments numèrics i cicles d'imports sense necessitat de veure píxels.
3. ** Fortificació Estructural Obligatòria (`Tarjan SCC = 0`):** Cap pàgina es dóna per bona si introdueix o manté **imports circulars** entre mòduls JS/JSX de `src/` que trenquen el *Hot Module Replacement* de Vite o l'ordre d'inicialització dels chunks.

## 5. Fase 4 · Verificació `KeptChecks` i Fusible de 2 Rondes (`Check & Refine`)

1. **Memòria `KeptChecks` per Empremta SHA-256:** S'emmagatzema el hash SHA-256 dels fitxers vigilats de cada mòdul. Els checks en verd es mantenen vigents mentre cap fitxer del seu subgraf no canvie; els checks fallits es re-executen sempre en cada ronda.
2. **Fusible Anti-Bucle (`AGENTS.md §10`):** Si després de **2 rondes de refinament** el hash dels fitxers o la puntuació de `claims` no millora, el tractor atura el bucle automàticament i eleva l'incògnita documentada al Llibre Mestre o al Pla d'Implementació.

## 6. Invocació Operativa del Tractor

L'ordre següent crea els artefactes d'eixida davall de `/tmp/sdp_craft_paritat/`; per exemple, la captura de `/xat` es genera a `/tmp/sdp_craft_paritat/captures/xat/capture.json`. No són fonts prèvies del repositori.

Per auditar tot el graf d'imports circulars de `src/`, inventariar els clons de referència i capturar en viu les rutes començant per `/xat`:

```bash
node tooling/gates/tractor-craft-paritat-visual.mjs --arrel . --base-url http://localhost:3340 --rutes /xat,/app/bar/taules,/app/rebost --out /tmp/sdp_craft_paritat
```

## Vincles
- [[sdp-clon-whatsapp/SKILL|sdp-clon-whatsapp]]
- [[sdp-clon-loiverse/SKILL|sdp-clon-loiverse]]
- [[sdp-pedra-seca/SKILL|sdp-pedra-seca]]
- [[core-tecniques-investigacio/SKILL|core-tecniques-investigacio]]
- [[iaia-maria-core/SKILL|iaia-maria-core]]
