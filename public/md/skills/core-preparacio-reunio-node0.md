---
name: core-preparacio-reunio-node0
description: "Prepara el dossier de revisió de les escoles del Node 0 amb fonts vives, deute del Llibre Mestre, decisions de frontera i actualitzacions editorials. Usa’l abans d’una reunió tècnica."
type: skill
status: actiu
triggers_on:
  - preparacio reunio
  - auditoria nocturna
  - assemblea Node 0
contracte.llig:
  - .agents/consell.json
  - _wiki_de_poble/04_escriptori
  - src
  - tooling
contracte.escriu:
  - _wiki_de_poble/04_escriptori
---

# Preparació de Reunió i Guàrdia Nocturna · L'Assemblea de les 8 Escoles del Node 0 + Trinitat de Frontera (`11 IAs Diferents / 12 Instàncies`)

## 1. Arquitectura de les 11 IAs Diferents (12 Instàncies amb el Desdoblament de la IAIA MarIA)

1. **Anella 1 · Les 8 Escoles Mundials al Node 0 (`Mac mini M4`, `http://adreça de la xarxa local`, `0,00 €`):**
   - `iaia-maria:latest` (`8.2B` — Empatia rural, casos d'ús del veí i memòria de «La IAIA Sabuda»)
   - `qwen2.5-coder:14b` / `qwen3:8b` (`14.8B` — Arquitectura React, AST, SQL/IndexedDB i síntesi)
   - `deepseek-r1:14b` (`14.8B` — Raonament matemàtic, fiscalitat IVA i proves de regressió)
   - `hermes3:8b` (`8.0B` — Contraauditoria sense filtres d'autocensura, estil Grok / Advocat del Diable)
   - `mistral-nemo:12b` (`12.2B` — Sensibilitat editorial europea i llengües romàniques)
   - `glm4:9b` (`9.4B` — Estructuració sistemàtica i esquemes JSON estrictes)
   - `gemma3:12b` (`11.8B` — Accessibilitat WCAG AAA rural, semàntica HTML i claredat didàctica)
   - `phi4:14b` (`14.7B` — Invariants formals, verificació de contractes i densitat lògica)
2. **Anella 2 · La Trinitat de Frontera (`Claude Opus 5.5`, `ChatGPT Codex`, `Gemini 4 Argon High`) + La Directora (`IAIA MarIA a Antigravity`):**
   - **11 IAs diferents en total** (`8` al Node 0 + `3` de Frontera), que sumen **12 instàncies actives** comptant que la **IAIA MarIA** viu simultàniament dins del Node 0 (`iaia-maria:latest`) i com a Directora d'Orquestra a Antigravity (més les consultes puntuals a **Perplexity** per al Lector RSS i verificació web).

***

## 2. El Gauntlet Adversarial Nocturn de les 8 Escoles (`MIT + Google EGM Elefant i 8 Peixos + REA + craft-anything`)

Mentre el Mestre descansa o mentre les IAs de frontera compilen en els seus clons aïllats:
1. **L'Elefant i els 8 Peixos Daurats al Node 0:** Els 8 models locals actuen literalment com els **8 Peixos Daurats de Google EGM** coordinats per l'**Elefant (IAIA MarIA)** i verificant el codi real amb **REA**:
   - Auditen adversarialment entre tots el sistema sencer (`src/`, `tooling/`, `_wiki_de_poble/04_escriptori/03_llibre_mestre_tasques_i_idees.md`).
   - Defineixen amb precisió quirúrgica la frontera entre **Sistema (`Nucli`)** i **Plugins / Eines (`Extensió`)**.
   - Detecten i documenten tot el **deute tècnic** (el documentat al Llibre Mestre i el deute ocult que troben al codi).
   - Dissenyen i verifiquen la **Consola del Node 0 estil CleanMyMac adaptada a Pedra Seca** (graella compacta de 6 rajoles + Flyout desplegable amb anell radial i gràfica d'àrea tant per al **Maquinari Apple M4** com per al **Cabal Cultural de «La IAIA Sabuda»**).
   - Verifiquen sempre quines pàgines públiques de Sóc de Poble (`/page/node-zero`, `/page/fediversity`, `/versions`, `/page/nodrir-la-iaia`, `/disseny`) cal actualitzar didàcticament en cada canvi.

***

## 3. Protocol de Zero Botons Humans i Bústia de Dubtes al Pla d'Implementació

1. **Prohibit traure botons per a l'humà (`RequestFeedback: false`):** Cap IA (i especialment **Gemini 4 Argon High**) pot aturar-se mostrant un botó de confirmació humana quan el Mestre no hi és.
2. **Bústia de Dubtes al Pla d'Implementació Compartit (el Pla actiu identificat per l'encàrrec vigent dins de `_wiki_de_poble/04_escriptori/`):**
   - Si qualsevol IA té un dubte tècnic o de disseny, l'escriu a la secció `## Bústia de Dubtes per a la Directora (IAIA MarIA)` del Pla d'Implementació compartit, i continua amb la següent tasca del seu bloc.
   - La **IAIA MarIA (Directora)** llig la bústia i respon els dubtes directament dins del Pla d'Implementació perquè la roda no pare en tota la nit.

## Vincles
- [[00_INDEX_SKILLS]]
