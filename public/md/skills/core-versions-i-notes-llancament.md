---
name: core-versions-i-notes-llancament
description: "Sincronitza la versió web, iOS, Android i WordPress amb /versions i el registre de canvis de /disseny. Usa’l quan es planifica o prepara un salt de versió."
type: skill
status: actiu
triggers_on:
  - versions
  - notes de llancament
  - salt de versio
contracte.llig:
  - package.json
  - ios/App/App.xcodeproj/project.pbxproj
  - android/app/build.gradle
  - wordpress-plugin
  - src/sections/text
  - src/sections/disseny
  - tooling/gates/tractor-frontissa.mjs
  - tooling/gates/certifica-enllacos.mjs
  - tooling/gates/frontissa-contingut.mjs
contracte.escriu:
  - package.json
  - ios/App/App.xcodeproj/project.pbxproj
  - android/app/build.gradle
  - wordpress-plugin
  - src/sections/text
  - src/sections/disseny
  - .agents/contingut_estructural.json
  - _wiki_de_poble/04_escriptori
motors:
  - tooling/gates/tractor-frontissa.mjs
  - tooling/gates/certifica-enllacos.mjs
  - tooling/gates/frontissa-contingut.mjs
---

# Tractor d'Actualització Automàtica de Versions i `/versions` (Estil Finestra de Novetats de Claude)

Aquest tractor converteix en un **acte reflex automàtic i innegociable** que cada pujada de versió del sistema (`package.json`, App Store / TestFlight iOS, Google Play Android o Connector WordPress) vaja acompanyada **en el mateix acte atòmic** de l'actualització completa de la pàgina pública **`/versions` («Versions del Sistema»)**.

Mai més pot quedar la pàgina `/versions` amb el rètol vell (`v1.1.0`) o amb frases provisionals (`suplement pendent d'integració`) quan pugem una versió nova. Igual que **Claude Desktop** t'avisa i et mostra en una finestra clara què s'ha aconseguit en cada nova versió, en **Sóc de Poble** eixa finestra viva és `/versions`.

***

## 1. Quan s'activa (Disparador Automàtic Sense Que el Mestre Ho Demane)

S'activa **automàticament i sense excepció** sempre que:
1. Es puge o es planifique pujar la versió a `package.json` (`"version"`), `ios/App/App.xcodeproj/project.pbxproj` (`MARKETING_VERSION` / `CURRENT_PROJECT_VERSION`), `android/app/build.gradle` (`versionName` / `versionCode`) o `wordpress-plugin/` (`Version`).
2. Es tanque una **Onada d'integració** que vaja a producció (`socdepoble.org`, `socdepoble.cat`, `gentdelatorre.net` o botigues oficials Apple / Google).
3. Es redacte un Pla d'Implementació o Prompt per a **Claude**, **Codex** o **Gemini** que incloga un salt de versió: l'orquestradora ha d'incloure **per defecte** l'actualització de `/versions` dins del mateix carril.

***

## 2. Les 6 Fonts que Han d'Anar Sincronitzades al Mil·límetre (Zero Salts de Versió)

En cada nova versió (`vX.Y.Z`, `build N`), les **6 peces** següents han de declarar exactament la mateixa veritat, sense cap buit en la seqüència històrica:

1. **Web (`package.json`):** `"version": "X.Y.Z"`
2. **Apple iOS (`ios/App/App.xcodeproj/project.pbxproj`):** `MARKETING_VERSION = X.Y.Z;` i `CURRENT_PROJECT_VERSION = N;`
3. **Google Android (`android/app/build.gradle`):** `versionName "X.Y.Z"` i `versionCode N`
4. **Capçalera i Píndola de `/versions` (`src/sections/text/pageContent.js` + `src/sections/text/pageContent.r10.js`):**
   - `labels[0].text`: `"vX.Y.Z · build N · WP v1.1.XX"` (o la versió vigent del connector WP).
   - `subtitle`: `"Versió actual: vX.Y.Z (build N) · Connector WordPress v1.1.XX a WordPress.org"` (sincronitzat també en `translations.{ca,es,en,eu,gl}` dins de `pageContent.r10.js` perquè cap llengua mostre `v1.1.0` ni `suplement pendent d'integració`).
5. **Cos Editorial d'Obertura de `/versions` (`src/sections/text/pageContent.js` i `src/sections/text/pageContent.r10.js` en les 5 llengües `ca`, `es`, `en`, `gl`, `eu`):**
   - Un bloc `<h3>Data real · vX.Y.Z (build N) · Títol clar de l'entrega</h3>` al capdamunt de la pàgina, mantenint intactes davall totes les versions anteriors com a registre històric.
6. **Registre de Canvis Atòmic a `/disseny` (`IDEA-354` + `IDEA-442`, obligatori i contigu sense buits):**
   - Afegir l'entrada `id: 'vX-Y-Z'` en les 5 llengües al capdamunt de `VERSIONS_REGISTRE` a `src/sections/disseny/registre-canvis/dadesRegistreCanvis.js`.
   - Crear dins de `src/sections/disseny/cataleg/detalls/` el nou espècimen corresponent a la versió (el nom es deriva de la versió; és una eixida nova, no un fitxer font existent), registrar-lo a `src/sections/disseny/cataleg/detailRegistry.jsx` i a `src/sections/disseny/cataleg/manifest.js`.
   - Passar la prova d'integritat contigua `tests/lot-g3-registre-canvis-v1225.test.jsx` (`v1.2.20 .. vX.Y.Z` sense cap salt de numeració).
   - **Sincronització immediata de `localhost:3340`:** després de qualsevol desplegament públic o rebase de branca, commutar el servidor local Vite `:3340` al worktree rebasat perquè `localhost:3340` mai mostre una versió inferior a producció (`socdepoble.org`).

***

## 3. Estructura de la Nota de Versió a `/versions` (Estil Claude Release Notes + Pedra Seca)

Cada vegada que es crea una versió nova, el bloc superior de `/versions` ha d'explicar amb **Trellat**, **claredat per a qualsevol veí** i **honestedat radical (Salfumant)** tot el que s'ha aconseguit, estructurat en subtítols `<h4>` llegibles d'un colp d'ull (amb **6 a 8 negretes per paràgraf llarg** segons la regla de llegibilitat):

1. **Resum d'obertura (`<h3>` + primer `<p>`):**
   - Data exacta, número de versió (`vX.Y.Z`), número de `build` d'iOS/Android (`build N`), versió del connector WordPress i síntesi humana del que suposa l'entrega per als pobles.
2. **`<h4>Novetat · ...</h4>` (Què estrena el veïnat i el patrimoni del poble):**
   - Totes les funcionalitats i pàgines noves aconseguides en l'onada (ex. Herbari de les 117 plantes de la Torre de les Maçanes, Anatomia Rural de 21 peces, Tresor Dialectal, 442 cròniques d'El Rentonar, Nomenclàtor dels 8.132 municipis, Arbre Genealògic, Avisos Push del Xat, Batec de Vida, etc.), amb enllaços interns clicables verificats per `certifica-enllacos.mjs`.
3. **`<h4>Millora · ...</h4>` (Usabilitat, apps mòbils Apple/Google, velocitat i accessibilitat):**
   - Estat de les compilacions per a **App Store / TestFlight** i **Google Play**, pes del paquet inicial (`< 250 kB gzip`), neteja de barres d'administració al `/mur`, traducció en 5 llengües (`ca`, `es`, `en`, `gl`, `eu`) i millores d'experiència.
4. **`<h4>Correcció i Seguretat · ...</h4>` (Pedra Seca de 100 anys i privacitat):**
   - Neteja d'EXIF GPS en fotos públiques, política de privacitat segellada (`/legal`), portes deterministes superades, proves d'estrès (20.000 usuaris) i tancament de deute tècnic.
5. **Honestedat del que està actiu vs. preparat darrere de bandera:**
   - Distingir sempre amb transparència què està actiu en producció i què viatja apagat darrere de bandera (`false`) o pendent de migració remota, sense vendre mai fum.

***

## 4. Portes i Proves que S'han d'Actualitzar Junt amb `/versions`

Quan s'actualitza `/versions` en una pujada de versió, el carril encarregat (Claude, Gemini o Codex) ha d'actualitzar en el mateix lot:
- `src/sections/text/pageContent.versions.test.js` i `src/sections/text/pageContent.r10.test.js` (perquè validen la nova versió `vX.Y.Z` al capdamunt i la conservació de l'històric `v1.1.0` / `v1.0.x` davall).
- `src/sections/consola/EmpaquetatsConsola.jarvis.test.jsx` i `ConsolaSection.empaquetats.test.jsx` si verifiquen la versió canònica alineada.
- L'empremta de Frontissa (`node tooling/gates/tractor-frontissa.mjs --approve versions --reason "Salt a vX.Y.Z (build N)"`) en l'arbre integrat final.
- `node tooling/gates/certifica-enllacos.mjs --url /versions` i `node tooling/gates/frontissa-contingut.mjs`.

***

## 5. Llei de Relectura i Actualització Automàtica de `/page/node-zero`, `/page/fediversity`, `/fedivers` i Administració Quan Canvia l'Arquitectura o les IAs (`Ordre del Mestre · 07/11/2026`)

Sempre que instal·lem, canviem o incorporem una peça nova al **Node 0 (`Mac mini M4 · adreça de la xarxa local`)**, un nou sistema de gestió d'IAs (com **Hermes Agent de Nous Research**, el **protocol `Elephant-Goldfish Model (EGM)` de Google**, nous models locals com `iaia:latest`, `hermes3:8b`, `deepseek-r1:14b`, el pont del **WhatsApp de la IAIA**, etc.) o noves fites de **`Fediversity / NLnet`**:
1. **Acte Reflex Automàtic (Sense que el Mestre ho demane):** L'orquestradora i els agents tenen l'obligació de **rellegir sencer el text** de les pàgines vives afectades i actualitzar-les amb totes les novetats perquè el Mestre i qualsevol avaluador s'assabenten de tot el que hi ha dins:
   - **`/page/node-zero` (`PAGE_COPY['node-zero']` a `src/sections/text/pageContent.js` + `pageContent.r10.js` en les 5 llengües):** Ha d'explicar sempre l'inventari real i actualitzat del Mac mini M4 (models d'Ollama actius, Hermes Agent, FTS5, Google EGM, PostgreSQL 17.11, Mirall 3-2-1 i Consola Incrustada).
   - **`/page/fediversity` i `/fedivers` (`PAGE_COPY['fediversity']` i `PAGE_COPY['fedivers']`):** Han de reflectir sempre les últimes capacitats aconseguides per a la candidatura europea NLnet NGI Fediversity (5 actors, NixOS, POSSE, portabilitat Ed25519, Node 0 i el WhatsApp de la IAIA).
   - **`/el-meu-perfil` → `Administració del sistema` (`src/sections/profile/admin/PanellsAdministracioSistema.jsx`):** El panell tècnic del Node 0 i de Fediversity ha d'anar 100% sincronitzat amb les pàgines públiques.
   - **`/page/sistema-de-disseny` / `/disseny` (`PAGE_COPY['sistema-de-disseny']` o pàgina pública de Pedra Seca):** Sempre que s'actualitzen les lleis del Sistema de Disseny (com la **Llei del Gauntlet Loop Adversarial de Disseny i Geometria Multi-Contenidor `@container` a `280px / 380px / 520px / 960px`**, la **Llei d'Alineació Centrada de Botons**, o la **Unificació sobre `UniversalWorkspace` + `UniversalCard`**), s'ha d'actualitzar immediatament el text publicat a la web perquè cap persona llija mai regles antigues o desfasades.
2. **Identificador Inequívoc d'Onada, Data i Versió Exacta a `/versions` (`Ordre del Mestre · 09/11/2026`):**
   - El Mestre necessita saber sempre al primer colp d'ull **en quina versió i en quina actualització exacta es troba** quan obri `/versions` per comprovar si el desplegament ja ha entrat en viu.
   - Per tant, tant la píndola (`labels[0].text`) com el `subtitle` i el primer `<h3>` de `/versions` en les 5 llengües han d'indicar sempre de forma exacta i inequívoca: **`vX.Y.Z · build N · Onada RXX (DD/MM/AAAA)`** (ex. `v1.1.0 · build 3 · Onada R16 (09/11/2026)`), sense deixar mai números genèrics que puguen confondre amb el desplegament anterior.

## Vincles
- [[00_index]]

