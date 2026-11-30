---
type: document
status: esborrany
description: Inventari verificable del port i requisits d'allotjament Model B
---
# API del port neutral i allotjament Model B

**Contrast inicial:** arbre de l'assalt 261101_1246, 2026-11-01. **Tall històric anterior del recompte**
des de `src/data/contracte.js` i `src/data/conformitat/kit.js` el 2026-11-19 (R32.13, ACK causal CRDT i denúncies diligents; l'anterior, el 2026-11-14, R24, consens del joc «D'on parles?»).

**Actualització R32.19 (2026-11-20):** el cens vigent de les seccions següents incorpora `protocolPublic` i `transportOAuth`: sis mètodes opcionals i sis casos nous. Les cinc consultes de protocol són síncrones; el transport OAuth és separat. Els dos grups continuen absents en l'adaptador local. Esta actualització és d'inventari i no acredita activació ni verificació d'un servidor remot.
**Esborrany. Inventari de codi**; **no acredita cap nou desplegament** ni l'aprovació d'una ADR.
Les **signatures i DTO** són a `src/data/contracte.js` i a les **implementacions**;
la **llista següent** enumera noms.

## 32 operacions obligatòries del Nucli (`CONTRACTE_NUCLI`)

Font: `src/data/contracte.js`. Una implementació vàlida les oferix totes:

- `loadCoreContent`
- `loadMur`
- `loadMultimedia`
- `loadNotes`
- `appendChatMessages`
- `appendSectionSubmissionNetworkOnly`
- `updateNote`
- `loginWithMagicLink`
- `registerWithPassword`
- `loginWithPassword`
- `loginWithGoogle`
- `listMyOrganizations`
- `createOrganization`
- `updateOrganization`
- `updateProfile`
- `updateUserPassword`
- `getProfile`
- `recullTornadaOAuth`
- `logout`
- `getCurrentUser`
- `getBackendConfigurat`
- `getRuntimeDataMode`
- `getDefaultUserId`
- `createNote`
- `loadFils`
- `loadMissatges`
- `enviaMissatge`
- `marcaLlegit`
- `creaFilDirecte`
- `carregaMembres`
- `subscribeToXat`
- `unsubscribeFromXat`

## 71 capacitats atòmiques opcionals (`CAPACITATS`)

**166 mètodes addicionals** i **198 mètodes en total** en `CONTRACTE_BACKEND`. **Recompte obtingut**
amb `Object.keys(CAPACITATS).length`, `CONTRACTE_NUCLI.length` i
`CONTRACTE_BACKEND.length` del **mòdul executable**, no per recompte manual. Una capacitat
està disponible només si el port disposa de **tots els seus mètodes**. **No hi ha**
un camp `capacitats` **obligatori** a l'adaptador ni `capacitatsDisponibles()`. Les 71 són **grups declarats al contracte**. La disponibilitat es verifica per adaptador.

| Capacitat | Mètodes literals |
| --- | --- |
| `protocolPublic` | `prefixMitjansPublics`, `classificaCamiMitja`, `esReferenciaMitjaPrivada`, `normalitzaVerificacioRecuperacio`, `urlAutoritzacioGoogle` |
| `transportOAuth` | `bescanviaCodiOAuth` |
| `ackCrdtRural` | `confirmaCapturaCrdtRural` |
| `denunciesDiligents` | `registraDenunciaDiligent`, `revisaDenunciaDiligent`, `llistaDenunciesDiligents` |
| `revocacioPublicacions` | `revocaPublicacioMur`, `drenaRevocacionsMur`, `encuaRevocacioNotaMur` |
| `copublicacio` | `lligPublicadorsRegistrats`, `traspassaPublicacio`, `reverteixTraspasPublicacio` |
| `projeccionsCataleg` | `loadProjeccionsCataleg` |
| `administracioSessions` | `adminResumSessionsDispositius`, `adminLlistaSessionsDispositius` |
| `curadoriaCultural` | `estatCuradoriaCultural`, `llistaAportacionsCulturals`, `enviaAportacioCultural`, `revisaAportacioCultural` |
| `iaia` | `consultaIAIA` |
| `xatRitme` | `loadRitmeXat`, `actualitzaPresenciaXat` |
| `xatAccionsMissatge` | `carregaAccionsMissatges`, `alternaReaccio`, `alternaDestacat`, `alternaFixat`, `eliminaPerAMi`, `eliminaPerATothom` |
| `carpetesNotes` | `creaCarpetaNotes` |
| `edicioEditorial` | `adminActualitzaPublicacioEditorial` |
| `revisionsLlavor` | `loadSeedRevisions`, `desaRevisioSeed` |
| `edicioPublicacionsPropies` | `desaPublicacioPropia` |
| `revisionsPagines` | `llistaRevisionsPagina`, `desaRevisioPagina`, `restauraRevisioPagina` |
| `revisionsPatrimoni` | `llistaRevisionsPatrimoni`, `desaRevisioPatrimoni`, `esborraRevisioPatrimoni` |
| `sessioExterna` | `adoptaSessioExterna` |
| `paginacioNotes` | `loadNotesPage` |
| `copiaCompte` | `llegixCopiaCompte` |
| `restauracioCompte` | `restauraCopiaCompte` |
| `paginacioSeccions` | `loadSeccioPage` |
| `admin` | `adminListUsers`, `adminListOrganizations` |
| `administracioUsuaris` | `adminLlistaUsuarisRegistrats`, `adminAssignaMembreOrganitzacio`, `adminConnectaUsuari` |
| `importacioPaquetMunicipal` | `importaMunicipiOpenData` |
| `verificacioCorreu` | `confirmaCorreu`, `reenviaVerificacioCorreu` |
| `recuperacioCorreu` | `demanaRestablimentCorreu`, `restablixContrasenyaAmbCorreu` |
| `sessio` | `refrescaSessio`, `elMeuRol` |
| `mitjans` | `uploadToStorage`, `getPublicUrl`, `resolveAsset`, `promoteToPublic` |
| `mitjansPropis` | `llistaElsMeusMitjans`, `esborraElMeuMitja` |
| `xatMultimedia` | `quotaXat`, `publicaAdjuntXat`, `urlAdjuntXat`, `descartaAdjuntXat` |
| `clausXat` | `publicaIdentitatXat`, `laMevaIdentitatXat`, `desaFraseXat`, `clausDeXat`, `desaLlibretaXat`, `laMevaLlibretaXat`, `estatXifratXat`, `epoquesDelFilXat`, `sobresMeusXat`, `obriEpocaXat`, `enviaXifratXat`, `reembolcallaXat`, `demanaXifratXat` |
| `xatMultimediaXifrat` | `publicaAdjuntXifratXat`, `bytesAdjuntXat` |
| `agenda` | `loadActesAgenda` |
| `compte` | `exportaLesMeuesDades`, `estatBaixa`, `demanaBaixa`, `cancelaBaixa` |
| `consentiment` | `estatConsentiment`, `registraConsentiment`, `revocaConsentiment` |
| `cicleNotes` | `mouNota`, `esborraNota` |
| `directori` | `loadPerfilPublic` |
| `directoriEntitats` | `listPublicOrganizations` |
| `agents` | `listMyAgents`, `updateAgent` |
| `reclamacions` | `reclamaOrganitzacio`, `lesMevesReclamacions` |
| `contacteOrganitzacio` | `llegeixContacteOrganitzacio`, `desaContacteOrganitzacio` |
| `xatDePagina` | `obriFilDePagina` |
| `salut` | `comprovaServidor` |
| `versioClient` | `versioMinimaClient` |
| `recuperacioContrasenya` | `demanaRecuperacioContrasenya`, `definixContrasenyaNova` |
| `entradaAmbToken` | `entraAmbTokenDeProveidor` |
| `membresOrganitzacio` | `llistaMembresOrganitzacio`, `desaMembreOrganitzacio`, `llevaMembreOrganitzacio` |
| `transferenciaPropietat` | `transfereixPropietatOrganitzacio` |
| `segonFactor` | `llistaFactors`, `inscriuFactor`, `reptaFactor`, `verificaFactor`, `retiraFactor` |
| `personalitzacio` | `adminDesaPersonalitzacio`, `adminHistorialPersonalitzacio` |
| `administracioMultipoble` | `adminLlistaPobles`, `adminLligPersonalitzacio` |
| `moderacio` | `denunciaContingut`, `llistaBloquejos`, `bloquejaAutor`, `desbloquejaAutor` |
| `moderacioLssi` | `registraDenunciaPublica`, `adminSafataDenuncies`, `adminRevisaDenuncia` |
| `normesConvivencia` | `estatNormes`, `acceptaNormes` |
| `seguiments` | `segueix`, `deixaDeSeguir`, `estatSeguiment`, `elsMeusSeguiments`, `quiEmSegueix` |
| `titularPublic` | `loadTitularPublic` |
| `consentimentTitular` | `estatTitularPublic`, `marcaTitularPublic` |
| `dadesObertes` | `llegixDadesObertes` |
| `restauracioDadesObertes` | `restauraDadesObertes` |
| `avisosPush` | `desaDispositiuAvisos`, `retiraDispositiuAvisos` |
| `silenciXat` | `silenciaFil` |
| `connexionsPubliques` | `preferenciesConnexions`, `desaVisibilitatConnexions`, `connexionsPubliquesDe`, `membresIEntitatsConnectadesDe`, `inclouPersonaEnEntitat`, `solicitaUnirSeAEntitat` |
| `revisionsEditorialsWp` | `llistaRevisionsEditorialsWp`, `desaRevisioEditorialWp` |
| `consensIsoglosses` | `lligConsensIsoglossesPoble`, `votaVariantIsoglossaPoble`, `desaAportacioVeuPoble` |
| `taxonomiaPagines` | `actualitzaTaxonomiaPagina`, `lligTaxonomiaPagina` |
| `xatCerca` | `cercaMissatgesFil`, `cercaMissatgesFilPaginada`, `carregaMissatgeFilPerId` |
| `perfilsPublics` | `listPublicProfiles` |
| `denunciesModeracio` | `llistaDenunciesModeracio` |
| `modesMenuControl` | `lligModesMenuControl`, `desaModeMenuControl`, `desaModesMenuControlUsuari`, `restauraModeMenuControl` |

## Validació i conformitat

`src/data/backendPort.js` exporta `validaBackendImplementation`,
`setBackendImplementation`, `getBackendImplementation` i `teCapacitat`.
La validació prepara els mètodes i només després substituïx el port, rebutja
getters i capacitats parcials. No és una prova funcional d'un servidor remot.

`src/data/conformitat/kit.js` **exporta** `CASOS`, `contextDeConformitat`,
`executaCas` i `metodesSenseCas`. **Els casos tornen** `ok`, `falla` o `omés`.
El tall FEDI-17 del 03-11-2026 té **172 casos sobre els 120 mètodes** i
`metodesSenseCas()` torna una llista buida. Els 99 casos originals es conserven;
les cinc passades han registrat una unió de **120 invocacions reals**. **Les omissions**
per capacitat, dades o autorització continuen separades dels casos superats.
Les proves són `src/data/conformitat/kit.test.js` i `qualitat.test.js`, amb corredors
locals i de Supabase seed/remot amb doble de transport explícit. Les sondes i
els mutants independents detecten crides absents, DTO incorrectes i operacions
inoperants. No hi ha les API `verificaContracteBackend` o `executaKitDeConformitat`.
Esta cobertura contractual local **no acredita 120 èxits de servidor remot**,
ni totes les branques possibles de cada mètode.

### Recompte local vigent (v1.2.28 · 2026-11-28) i verificació per correu (R6)

v1.2.28 (C3 i CX-2, IDEA-403, 2026-11-28) afig `perfilsPublics`: **un mètode opcional**, `listPublicProfiles({ limit, cerca, cursor, signal }, config)`, **el directori públic de persones** de `/perfil` (Gent i Entitats), que torna `{ elements, complete, nextCursor }` amb **un cursor opac** per `username` i `id` i, per element, exclusivament `tipus`, `id`, `usuari`, `nom`, `avatar`, `poble`, `lema`, `bio`, `emoticona`, `creat`, `publicat` i `esIA`. Porta **tres casos** al kit (la pàgina sense camps privats ni cursor incoherent, i dos rebuigs abans del transport). L'adaptador Supabase crida la RPC `directori_persones_publiques` (kit SQL CX-1), que **encara no és a Producció**: els errors es propaguen i no es disfressen de llista buida. Per això només l'anuncia amb `VITE_SDP_DIRECTORI_PERSONES=1`; sense la bandera, `/perfil` pinta **només les entitats**, sense cap petició a la RPC ni cap avís. L'adaptador local i els modes seed i local tornen una pàgina buida (cap padró consentit). **No acredita cap directori remot desplegat.**

v1.2.25 (**costures 8 i 9**, 2026-11-25) afig `xatCerca`: **tres mètodes opcionals** per a cercar dins d'una conversa i llegir un **missatge antic per id** (C1, `src/data/supabase/xatCerca.js`), amb **tres casos de rebuig** sense servei remot. L'adaptador Supabase només l'anuncia amb `VITE_SDP_XAT_CERCA=1`, perquè la migració `20261125010000` **encara no és a Producció**; l'adaptador local la declara i la **rebutja sempre** amb `sense-capacitat`. **No acredita cap cerca remota desplegada.**

R32.5 (2026-11-17) afig `moderacioLssi`: tres mètodes opcionals de denúncia pública i revisió humana, amb tres casos de rebuig previ; el grup no està disponible a l’adaptador local.

R32.7 (2026-11-17) afig `xatAccionsMissatge`: cinc mètodes opcionals de reaccions, destacats, fixats i esborrat per a mi, amb cinc casos de rebuig previ; el grup tampoc no està disponible a l’adaptador local.

R32.13 (2026-11-19) afig `ackCrdtRural` i `denunciesDiligents`: quatre mètodes opcionals i quatre casos comuns de rebuig primitiu abans del transport. Els dos grups són absents en local; les proves de captura durable i moderació sobre PostgreSQL són locals i no acrediten activació remota.

v1.2.26 (C26-1 #12, IDEA-365) afig un cas al nucli: `appendSectionSubmissionNetworkOnly` rebutja amb `SDP-TAXONOMIA-DESTI` una publicació amb `categoriesSistema` buida, sense publicar-la. No afig cap mètode ni capacitat. C26-3 hi havia sumat els dos casos de `taxonomiaPagines` (IDEA-375).

v1.2.28 (carril C1, MOD-UGC-02) afig `denunciesModeracio`: **un mètode opcional** **de només lectura**, `llistaDenunciesModeracio`, **la Safata de moderació** de les denúncies de **missatges, perfils i peces no públiques**, amb **un cas de rebuig** del filtre abans del transport. És **absent en local**; la migració 143 que la servix **no està aplicada**.

v1.2.29 (Codex CX-2, IDEA-396; costura de Claude) afig `modesMenuControl`: **quatre mètodes opcionals** (`lligModesMenuControl`, `desaModeMenuControl`, `desaModesMenuControlUsuari` i `restauraModeMenuControl`) per als **modes del menú CONTROL**: el **canònic del poble**, que governa el superadmin amb AAL2, i els **personals de cada persona**, amb quatre casos de rebuig d’entrada malformada abans del transport. L’adaptador local l’oferix **en memòria**; Supabase només l’anuncia amb `VITE_SDP_MODES_MENU_CONTROL=1`, i la migració 144 que la servix **no està aplicada**.

El recompte actual és de **264 casos sobre 198 mètodes** i `metodesSenseCas()` buit. Les dues **capacitats opcionals** `verificacioCorreu` i `recuperacioCorreu` afigen **quatre mètodes** i **quatre casos de rebuig** d’entrada malformada al **tall històric** de **178 casos**. Els dos grups `administracioUsuaris` i `importacioPaquetMunicipal` afigen quatre mètodes i quatre casos de rebuig al tall R6 de 184 casos sobre 132 mètodes. Un cas catalogat és cobertura del nom i del seu escenari; **no acredita un èxit funcional ni un servei de correu desplegat**. Els resultats `ok`, `falla` i `omés` continuen separats.

L’adaptador local oferix **54 dels 71 grups declarats**. `CAPACITATS_NO_DECLARADES` conté exactament `protocolPublic`, `transportOAuth`, `ackCrdtRural`, `denunciesDiligents`, `revocacioPublicacions`, `administracioSessions`, `curadoriaCultural`, `iaia`, `xatRitme`, `xatAccionsMissatge`, `edicioPublicacionsPropies`, `revisionsPagines`, `importacioPaquetMunicipal`, `verificacioCorreu`, `recuperacioCorreu`, `moderacioLssi` i `denunciesModeracio`. El kit omet **els 49 casos** d’estos grups per **capacitat absent**.

Les omissions per dades o autorització dels altres casos continuen sent **explícites**. L’assaig certifica el contracte local. La verificació de les 198 operacions en un servidor remot continua pendent.

R32.56 (C6) afig `copiaCompte` i `restauracioCompte`: **còpia del subconjunt de negoci implementat** —perfil, notes, carpetes, organitzacions i patrimoni— i restauració en **candidat inactiu en RAM**, restringit i lligat a l’actor. **No és una restauració completa ni durable del compte** ni una capacitat de restauració remota. R32.64 (C10) afig el sisé mètode d’`xatAccionsMissatge`, `eliminaPerATothom`, i un cas comú de rebuig. La RPC preparada **elimina sense caducitat**, requerix **autoritat del servidor i rebut confirmat**; esta operació no confirma localment davant absència SQL o denegació. Les proves locals **no acrediten desplegament remot**.

### Consens del joc «D'on parles?» (R24)

La **capacitat opcional** `consensIsoglosses` (CODEX-R24-03) connecta la targeta del joc amb el port: `lligConsensIsoglossesPoble` llig el **resum agregat** de vots, sense cap identificador personal; `votaVariantIsoglossaPoble` desa **un vot per persona, pregunta i variant** (el repetit torna `nou: false`); `desaAportacioVeuPoble` desa una **variant escrita** pendent de moderació, amb el **consentiment explícit** `cc-by-sa-4.0-v1`. L'**autoria** surt de la **sessió** de l'adaptador; una clau d'autoria, de moderació o desconeguda és un `TypeError` **abans de cap efecte**. La validació i el mapatge viuen a `src/data/consensIsoglosses.js`.

L'**adaptador Supabase** (`src/data/supabase/consensIsoglosses.js`) utilitza la RPC `resum_consens_isoglosses_poble` i les taules `joc_isoglosses_vots_consens` i `aportacions_veu_poble` de les migracions R23, **encara no aplicades**: només l'anuncia amb `VITE_SDP_CONSENS_ISOGLOSSES=1`. L'adaptador local la servix des del **magatzem en memòria** de la instància. El Node 0 **no la declara**. Els tres casos nous del kit comproven el **rebuig previ**; les proves funcionals dels adaptadors i `tests/r24-consens-isoglosses-postgres.test.mjs` cobrixen el mapatge, **sense acreditar aplicació remota**.

### Co-publicació registrada (R19)

`lligPublicadorsRegistrats` llig l’ordre, el publicador efectiu i la versió d’un recurs identificat pel seu tipus i id. La versió 0 indica la reserva editorial inicial. El catàleg local conserva la lectura de reserva i denega els traspassos administratius.

`traspassaPublicacio` i `reverteixTraspasPublicacio` requerixen superadministració amb AAL2 en el node remot. La migració `2611111735` valida el padró, la versió i el tipus de recurs.

El client conserva l’UUID de l’operació durant els reintents. La reversió referencia el traspàs registrat i crea una operació pròpia. Els crèdits i la llicència provenen de la font editorial.

### Campanyes de patrimoni viu (R17.2B)

`llistaRevisionsPatrimoni` **llig les campanyes públiques** per tipus i peça, de la més recent a la més antiga. Admet `abansAny` i un `limit` de fins a 100. `desaRevisioPatrimoni` **crea una campanya** amb `versio: 0`. Les edicions i les baixes **requerixen l’`id` i la `versio` llegits**. Hi ha **una campanya per any, peça i poble**. Les mesures són un **mapa acotat** amb claus de text i valors primitius. La migració 2611110110 **manté privada l'autoria** i exigix **sessió i pertinença al poble** per editar, amb permís de curadoria o d’administració i **AAL2 per a edicions sobre autoria aliena**. Superadmin amb AAL2 té abast global.

El mode local **guarda les campanyes en memòria** i **permet editar a l'autor** de la campanya. A l'adaptador Supabase, el **mode `seed`** (el del connector de WordPress) **torna `no-disponible` en desar o esborrar**: **cap desament en memòria es presenta com a èxit**. En mode remot, **una migració absent** torna `no-disponible`, i una sessió que encara no ha acceptat les **normes de convivència** (`SDP-MOD-428`) torna `normes-pendents`.

### Referències transversals de catàleg (R15.2)

`projeccionsCataleg` només afig el lector paginat `loadProjeccionsCataleg`. Les escriptures reutilitzen `appendSectionSubmissionNetworkOnly`: una referència pública a `mur` i una privada a `notes`, amb UUID estables i les polítiques RLS existents. La font original no es trasllada.

La tria va primer a IndexedDB i només es confirma després dels ACK necessaris; sense el lector opcional es conserva pendent i no es publica.

Els tres casos neutrals comproven entrada invàlida, pàgina pública i denegació privada sense sessió; les proves funcionals separades cobrixen persistència, revocació, permisos i curses. Açò no acredita execució en Supabase de producció.

### Carpetes privades del Bloc de Notes (R12)

La **capacitat opcional** `carpetesNotes` oferix `creaCarpetaNotes({ nom }, config)`: **desa la carpeta privada** abans de poder assignar-li notes i retorna `{ id, nom, parentId }`. El servidor **deduïx propietari** de `auth.uid()` i **valida pertinença al tenant**; `loadNotes` carrega els noms reals de `note_folders` filtrats pel mateix propietari. La migració76 instal·la **RLS i la RPC**; el Node0 actual deixa esta **capacitat absent**. El nou cas neutral comprova el rebuig d'un nom buit abans de qualsevol escriptura; les proves funcionals de la migració acrediten permisos i persistència en un PostgreSQL descartable, **sense afirmar aplicació remota**.

### Edició editorial de documents publicats (R12)

`adminActualitzaPublicacioEditorial({ seccio, id, canvis, versio }, config)` modifica un **element existent** de `app_content`: `mur` → `feedPosts`, `events`, `mercat` → `marketItems` o `pagines` → `pages`. Retorna `{ item, versio }`; `_editorialClau` i `_editorialVersio` **provenen del backend**. La versió de tota la col·lecció es compara sota **bloqueig de fila**; un **desament antic** falla amb `conflicte-versio`. La **llista blanca** admet text, imatges i classificació editorial; l'autoria, el tenant, les rutes i els pobles originals **es conserven**. Les metadades del payload d'una publicació veïnal **no poden fabricar** esta font.

La migració **2611051930**, número **76** del catàleg candidat, requerix **superadmin amb AAL2** abans de consultar les dades. El local requerix una política `administracioLocal` **injectada explícitament**; cap rol declarat pel client la substituïx. La composició Node0 només anuncia la capacitat amb `SDP_NODE0_EDITORIAL=1` i la RPC instal·lada; les sessions Node0 actuals amb **AAL1** continuen denegades i **no s'eleven**. S'han provat permisos, CAS i preservació en PostgreSQL descartable; això **no acredita desplegament ni una sessió AAL2 de producció**.

Les **pàgines de sistema** continuen llegint la **llavor vigent** fins al **primer desament explícit** amb `editorial_format: html-r6`, conservant els textos d'IDEA-92. Després **preval la pàgina desada**, inclòs un cos buit. Un canvi del text **invalida traduccions estàtiques** antigues. El backfill de Manifest/Aplec només substituïx **el resum o l'absència coneguts de R5** i **conserva edicions divergents**.

### Revisions de llavor i exportació pròpia (R33)

La **capacitat opcional** `revisionsLlavor` afig `loadSeedRevisions({ seccio, ids }, config)` i `desaRevisioSeed({ seccio, id, camps, versio, fontVersio }, config)`. La consulta retorna **només revisions públiques vigents**. El CAS comprova la **revisió de la peça** i la **versió llegida de la font** d’`app_content`; **un canvi de font invalida** l’overlay anterior. La migració80 valida **autoria de servidor o superadmin amb AAL2**, sense DML directe del client. Local i Supabase tenen implementació i proves; el receptor privat Node0 **no anuncia el transport nou**.

La RPC única `exporta_les_meues_dades()` incorpora les **aportacions pròpies** sense copiar el cos de l’exportador canònic. `author_payload` separa els **camps aportats per qui edita** del cos públic fusionat amb edicions anteriors. L’exportació **exclou dades d’altres autors** i actors nuls, i la **resposta pendent es bloqueja** després d’un canvi de compte. Un servidor antic marca el recurs no disponible; **no equival a una exportació completa**. La migració del storage antic és **explícita, amb selecció i doble versió**; no buida ni publica automàticament revisions sense atribució. SQL80 està preparat i provat localment, **sense aplicació remota acreditada**.

### Connexions i pertinença (FEDI-23)

El tall FEDI-23 de la **capacitat opcional** `connexionsPubliques` ampliava el contracte a **126 mètodes**, amb **178 casos** al kit i `metodesSenseCas()` buit. Els 172 casos previs es conserven en ordre; els **sis casos nous** comproven rebuig estructural abans d’efectes. Els camins positius, la privacitat, els permisos i les carreres es proven separadament amb els **adaptadors reals** locals, els wrappers remots i PostgreSQL. Esta combinació **no acredita** 126 èxits en un servidor remot.

La preferència `visibilitatConnexions` és **privada per defecte**. El perfil pot habilitar la **lectura pública** i ocultar vincles individuals. Una **excepció privada** a qualsevol extrem domina; els **perfils privats**, els bloquejos i el representant bloquejat d’una entitat no es projecten. La **consulta pública** és la mateixa per a visitants i propietàries. Les preferències amb vincles editables són una **lectura autoritzada** separada, també a empresa, entitat i poble. El poble es resol explícitament per **id o slug**, sense reservar al tenant actiu.

`inclouPersonaEnEntitat({orgId,personaId,rol})` requerix **autoritat de l’entitat**; només qui ja podia **nomenar administradores** pot assignar `administrador`. `treballador` i `usuari` són **papers funcionals** separats dels permisos de propietat. `solicitaUnirSeAEntitat({orgId,rol})` només registra una **petició pendent**: no crea pertinença ni concedix cap permís. Les comprovacions de servidor utilitzen la **identitat autenticada** i els rols persistits. La **política injectada** del magatzem local només és autoritat local.

La Frontissa Sollutia conserva el seu límit GET i el mateix port neutral. La migració de connexions es prepara i assaja localment; la seua disponibilitat remota s’ha de comprovar separadament.
### Administració multipoble (FEDI-04)

La capacitat nova és **opcional** i separada del **llistat públic de pobles**.
`adminLlistaPobles(config)` crida `admin_llista_pobles` i torna només
**`[{ id, slug, nom }]`** de `public.towns`. `adminLligPersonalitzacio(config)`
exigix el **`tenantId` explícit** i crida `admin_llegix_personalitzacio` per a
eixe tenant: torna `taxonomia` i `estil`, amb payload i versió o null. **Les dues
RPC** requerixen `private.es_superadmin()`, que exigix rol **superadmin** i JWT
**`aal2`**; ser administrador a `town_memberships` no hi atorga accés.

Les **facetes existents del Tauler** fan lectures, desats i historial amb la
**config del poble triat**. **No canvien la sessió**, el tenant global ni el contingut
global. La selecció torna a validar-se quan canvia la sessió i les **lectures
velles** **s'avorten i s'ignoren**. La **previsualització de l'estil** es limita a la
faceta. Les mutacions reutilitzen `adminDesaPersonalitzacio` i
`adminHistorialPersonalitzacio`, amb la **mateixa autoritat de servidor**.

**Límit de desplegament:** `2611031700_administracio_multipoble.sql` és additiva
i la seua aplicació remota **no queda acreditada** per les proves locals.
L'adaptador remot oferix el contracte al codi; la disponibilitat efectiva del
servidor es comprova separadament. Els errors **no es convertixen en llistes
buides** ni en pobles de mostra. `tests/administracio-multipoble-postgres.test.mjs`
ha aplicat **74 migracions reals** a PostgreSQL17.5 WASM (PGlite0.3.16), en l'ordre
canònic de desplegament: **40/40 proves** i mutants d'autoritat/historial refutats,
més un mutant independent de filtre tenant. Auth/Storage/Realtime tenen
infraestructura de fixture; no és un desplegament ni una prova de GoTrue o PostgREST.
El registre de dependències és `supabase/migrations/README.md` i el catàleg
complet, `supabase/README.md`; l'**ordre executable** és `supabase/ordre_desplegament.json`.

Els dos mètodes tenen **quatre casos** al kit neutral: dos comproven el **rebuig**
`abast-invalid` d'un tenant malformat **abans del transport**, i dos validen la
forma de les **lectures autoritzades**. Els positius **s'ometen per defecte**:
requerixen `adminMultipobleAutoritzat: true` i, per a la lectura, un
`tenantAdministrat` explícit al context de prova. Eixa opció del corredor
**no atorga permisos** al servidor. Les proves passen també amb l'adaptador remot
real i un **doble de RPC**; **no acrediten una sessió privilegiada en PostgreSQL**.

L'adaptador local oferix **54 dels 71 grups declarats**; `CAPACITATS_NO_DECLARADES`
conté `protocolPublic`, `transportOAuth`, `ackCrdtRural`, `denunciesDiligents`, `revocacioPublicacions`, `administracioSessions`, `curadoriaCultural`, `iaia`, `xatRitme`, `xatAccionsMissatge`, `edicioPublicacionsPropies`, `revisionsPagines`, `importacioPaquetMunicipal`, `verificacioCorreu`, `recuperacioCorreu`, `moderacioLssi` i `denunciesModeracio`. `versioMinimaClient` torna honestament `null`, sense transport.
L'administració multipoble està **denegada per defecte**: requerix el catàleg i
la política `administracioLocal` injectats en construir la instància. La política
només autoritza amb `true`, i **no deriva permisos** de rols o MFA del client.
Lectura, escriptura i historial administratius utilitzen el **tenant explícit**; dades,
versions i historial se separen per tenant i clau. La lectura general continua
en el poble propi. Les entrades i l'actor es capturen abans d'esperar, i canvis
de sessió, avortament o destrucció **impedixen mutacions no iniciades**.
Esta autoritat és **només del magatzem local**: no concedix permisos a Supabase
ni protegix davant scripts amb accés al mateix origen. El contracte de composició
i els límits figuren a `src/data/local/README.md`.

## Frontissa de lectura i sessió

`src/data/adaptadors/sollutia/client.js`: `CONFIGURACIO` té `apiOrigin: null`,
`allowedOrigins: []` i `resources: {}`. `ESCRIPTURES_PERMESES` és buit.
`llig` no té recursos activats sense una captura versionada.

`src/data/adaptadors/sollutia/creaFrontissa.js` **exporta** `creaFrontissa` i
`ErrorDades`. **Valida HTTPS**, **origen admés**, **rutes, paràmetres i captures**;
utilitza GET, credentials omit, redirect error i Accept application/json.
Cada recurs aporta `timeoutMs`, `maxBytes` i `decode`, que **valida el DTO**.
Els **codis literals** inclouen `INVALID_ORIGIN`, `INVALID_RESOURCE`,
`UNKNOWN_RESOURCE`, `INVALID_QUERY`, `CANCELLED`, `TIMEOUT`,
`PAYLOAD_TOO_LARGE`, `INVALID_PAYLOAD`, `UNAUTHENTICATED`, `FORBIDDEN`
i `UNAVAILABLE`. No són codis FRONTISSA_*.

La sessió externa és una capacitat separada; el seu issuer no és un origen
de dades. Les dades del poble continuen darrere del port de Sóc de Poble.

## Allotjament verificable

- WordPress: `wordpress-plugin/socdepoble-enxufe.php` carrega
  `dist/soc-de-poble.standalone.js` i `dist/sdp-release.json` relatius al plugin.
  El codi curt `[socdepoble_app]` (`includes/marcatge.php`) i el bloc `socdepoble/app`
  (`includes/bloc/block.json`) allotgen el component.
  L'aprovació de l'slug `socdepoble` ja consta en Ronda 1; no prova una versió
  publicada ni un nou desplegament d'este lot.
- Web estàtica: `firebase.json` servix `dist` i declara Content-Security-Policy,
  X-Content-Type-Options, Referrer-Policy i Permissions-Policy. No declara
  HSTS ni X-Frame-Options; la política de marcs és dins de CSP. Les projeccions
  de federació i el seu desplegament són una verificació separada.
- Node municipal: `flake.nix` i `tooling/instalador/flake.nix` són peces diferents.
  `tooling/instalador/inicia-node-germa.mjs` prepara fitxers locals. Les proves
  Node no substituïxen executar Nix ni acrediten infraestructura desplegada.

Cal configurar **domini HTTPS**, **origen del backend**, **clau pública del navegador**
i **municipi** abans de construir/servir la web. **Cap clau service_role o secret**
entra al frontend. No es fixen costos, RAM, proveïdors alternatius ni recursos
mínims **sense mesurar-los**. Qualsevol canvi de backend requerix adaptador,
conformitat, **cobertura declarada** i la decisió documentada del projecte.

## Vincles

- [[00_index]]
- [[ADR-2026-09-SOLLUTIA-MODEL-B]]

## R32.7 · Accions de missatge opcionals

Els **cinc mètodes** d’`xatAccionsMissatge` tenen **cinc casos de rebuig** abans de transport. Les reaccions són **agregats sense UUID** d’altres persones. Les mutacions expressen l’**estat final desitjat** per resistir ACK perduts. La sessió i el fil es **verifiquen al backend**; el fallback local identificat només s’activa davant absència SQL estructurada, sense convertir 401, 403 o xarxa en èxit. El reenviament i la resposta privada s’orquestren al servei del xat, amb nous adjunts per destí i **sense exposar operadors** d’entitats. El kit preparat **no acredita desplegament remot**.

### IDEA-375 · Taxonomia editable

`taxonomiaPagines` és **opcional**. `actualitzaTaxonomiaPagina(idPagina, {categoriesSistema, categoriesTematiques, etiquetes, geografia, mencions, versio})` desa amb **CAS** (0 crea), serialitzat per pàgina, i `lligTaxonomiaPagina(idPagina)` torna la **versió vigent**. El servidor exigix el rol de plataforma `superadmin`, representació tècnica de l’administració editorial de Sóc de Poble, i el comprova amb `private.es_superadmin()` i amb l’**AAL2 en línia** a les dues RPC, perquè la migració 2610061448 no està aplicada a Producció; cap nom de perfil conferix autoritat. La lectura pública deriva la visibilitat de la font viva, i una entrada del Mur passa la **frontera canònica del Mur** (visibilitat, moderació, esborrat tou i revocació): les metadades de peces retirades, moderades o privades **no es projecten**. El servidor normalitza com el client i no desa cap fila que el client no puga projectar. El magatzem local **denega per defecte** i només accepta la política `administracioLocal` injectada. La migració 140 està preparada per a assaig i no acredita desplegament.
