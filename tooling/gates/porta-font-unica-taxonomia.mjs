#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
/** IDEA-455 + Bloc G-N2 (v1.2.29). Inventari AST de catàlegs literals, sense executar src/.
 * Escaneig O(bytes + nodes AST), un AST alhora més l’inventari d’eixida. Detecta arrays literals
 * lligats a noms de categories/etiquetes, AssignmentPattern (defaults), mutadors (.push/.unshift/.concat),
 * identificadors locals passats a JSXAttribute semàntic, freeze, hooks i props JSX.
 * Resol templates estàtics, Array.of/new Array, claus de concatenació literal i split de cadenes literals.
 * Els dominis tècnics o verticals no editorials queden inventariats amb empremta exacta SHA-256 (hash16)
 * i recompte estricte d'ocurrències (qualsevol alteració, duplicació o clau òrfena falla en mode --strict).
 * --inventari informa deute; --strict (per defecte) el rebutja. Els errors d'I/O, TOCTOU,
 * UTF-8, parser, symlink o fitxer especial fallen sempre, també en inventari.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { parse } from '@babel/parser';
import { arrelSegura, dins, esMain } from '../lib/arrel.mjs';

export const FONTS_CANONIQUES = Object.freeze([
  'src/data/taxonomia/vocabulariCanonic.js',
  'src/data/taxonomia/taxonomiaCanonica.js',
  'src/data/taxonomia/taxonomiaPublicacio.js',
  'src/data/taxonomia/taxonomiaPagina.js',
  'src/data/taxonomia/folksonomiaCurada.js',
  'src/data/taxonomia/tesaurusDoctoralSocDePoble.js',
  'src/data/taxonomia/fontUnicaTaxonomia.js',
  'src/data/taxonomia/projeccioTaxonomiaV27.js',
  'src/data/personalitzacio.js',
]);

export function empremtaLiteralsTaxonomia(literals) {
  return createHash('sha256').update(JSON.stringify(literals)).digest('hex').slice(0, 16);
}

export const DOMINIS_NO_EDITORIALS_AUDITATS = Object.freeze({
  "src/apps/bar/nucli/llavor.js::CATEGORIES#aa2c5ded9c2b1fc1": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/apps/bar/nucli/loyverse.js::categoria#2e0e80d21d493ab7": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/apps/comu/esquelet/ColumnaCataleg.jsx::labels#794e0d6f28eea817": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 2 }),
  "src/apps/genealogia/gedcom/comu.js::ETIQUETES_LECTURA#84131b1876a78fe9": Object.freeze({ domain: "domini-genealogia-gedcom", count: 1 }),
  "src/apps/genealogia/gedcom/comu.js::ETIQUETES_VINCLE#118092163ed78af7": Object.freeze({ domain: "domini-genealogia-gedcom", count: 1 }),
  "src/apps/lector/llavor/cataleg.js::CATEGORIES_LLAVOR#bf4d3d11d6743cc6": Object.freeze({ domain: "domini-lector-rss", count: 1 }),
  "src/apps/lector/nucli/html.js::ETIQUETES_EN_LINIA#74021f4a0fbb2627": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/apps/nevera/nucli/cataleg.js::CATEGORIES#0be055f067dbfdd1": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/components/patrimoni/iso/pouNeuTextos.js::fullscreenLabels#7f83bc09cda41bec": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/components/patrimoni/refranysDePobleSeed.js::CATEGORIES_REFRANYER#9cfa621881fe873f": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/components/PedraSeca/organismes/SeccionsCategoria.jsx::OrdenaCategories#97d9922f883fcdce": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/components/PedraSeca/organismes/SeccionsCategoria.jsx::SeccionsCategoria#0298dcbfea583281": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/components/PedraSeca/organismes/SeccionsCategoria.jsx::SelectorCategoria#439083f38956ba51": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/components/PedraSeca/organismes/UniversalCard.jsx::LlistaEtiquetes#e2995a612c1baf4d": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/components/universal/EventCard.jsx::pindolesReservaActe#41b4723b7f895849": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/components/universal/traduccio/TraduccioPagina.jsx::ETIQUETES#643f994ec9b861bd": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/components/universal/veu/lectorPaginaVeu.js::ETIQUETES_TITOL#af45b7e09bf9f4a6": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/components/universal/workspace/UniversalWorkspace.jsx::CategoryColumn#ea74e8bcf45a4b96": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/data/adaptadors/noticies/cataleg.js::CATEGORIES_TERRITORIALS#2649a7401b7fd9c6": Object.freeze({ domain: "domini-lector-rss", count: 1 }),
  "src/data/adaptadors/noticies/client.js::categories#842791650cabba95": Object.freeze({ domain: "domini-lector-rss", count: 1 }),
  "src/data/adaptadors/viquipedia/client.js::etiquetes#7ff5ee2326763beb": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/contingutEditorialPublic.js::LABELS#6e5d745b4abf8f09": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/exportaMunicipiOpenData.js::ETIQUETES#0a89258bc4a0184d": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/exportaMunicipiOpenData.js::etiquetes#9302a329f1d6572b": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/iaiaWhatsappMapaSaberHonest.js::trajectoryTags#776616be1e09205d": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/menjarIBeure/mercadona.generated.js::categories#3669f5d191a43183": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/data/menjarIBeure/parroquia.js::CATEGORIES_HOSTALERIA#ab0584620b0ea6fc": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/data/menjarIBeure/parroquia.js::categories#af3ed44ad6713500": Object.freeze({ domain: "domini-vertical-tpv-nevera", count: 1 }),
  "src/data/salutEmmagatzematgeDispositiu.js::categories#e43c8a49bc6edefb": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/salutEmmagatzematgeDispositiu.js::categories#f16908c02bc50093": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/supabase/xat.js::CATEGORIES_CONEGUDES#d76e3be6821a5d59": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/data/wikiManifest.js::categories#ecb1a05f0e59c60b": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/connectar/abastConnexio.js::categoria#8561f148181883a6": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/consola/consolaPagines.js::etiquetesPagina#956cf800b881b7a8": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/consola/empaquetats.js::etiquetes#956cf800b881b7a8": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/consola/govern/GovernConsola.jsx::etiquetes#00e10428e5cc4ad9": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/consola/govern/GovernConsola.jsx::etiquetes#3ad3a0b9799830d8": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/consola/govern/GovernConsola.jsx::etiquetes#6e4d1e21529ae9b5": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/consola/govern/GovernConsola.jsx::etiquetes#acbf30dca39222f7": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/control/destiSnippet.js::ETIQUETES_DEL_SNIPPET#80acbabe7b715ac1": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/control/GinySalutDispositiuJarvis.jsx::CATEGORIES_BASE#8aa02cdf02ae24d7": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/sections/detail/elementDeSeccio.js::etiquetesAmbElPoble#8f964bf1d3200a29": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/detail/elementDeSeccio.js::etiquetesDelDetall#635adce8b283304e": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/detail/ItemDetailSection.jsx::labels#f8d29c3e1da1f44f": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenArticles.jsx::CATEGORIES#6be6eafe58dac658": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenEsqueletBar.jsx::CATEGORIES#e44f282ec44a3346": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenEsqueletCompra.jsx::CATEGORIES#642d786740e29c6f": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenGraellaTargetes.jsx::CATEGORIES#e02b6472e4ec115f": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenGraellaTargetes.jsx::labels#a8cdeb2b1a8fd7e2": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenImatgeApaisada.jsx::CATEGORIES#2ee1afd11ab83e6b": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenPaginaApp.jsx::labels#a8cdeb2b1a8fd7e2": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenRajola.jsx::CATEGORIES#68830ca90b01d23a": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenSeccionsCategoria.jsx::EspecimenSeccionsCategoria#e1721954f96bcb81": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenTargetaViva.jsx::MOSTRA_PINDOLES#98b03f67bd78b97c": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#11f47c6af0af96f5": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#1c01369f572f9273": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#349e725ddf7de04a": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#497b63b2a6d04a75": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#6a32f4dfdea608d0": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#85c8b8c945fd7f6d": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#93803ff135a341da": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#9ecd4fa022bc6132": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#b00b795564798455": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#b08cc2e835674ede": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalCard.jsx::labels#e4360b52ae8d80ac": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalTPV.jsx::CATEGORIES_BAR#157153647d1c5ef5": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/detalls/EspecimenUniversalTPV.jsx::CATEGORIES_REBOST#b74eb1f1b37c4493": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/manifest.js::CATALOG_CATEGORIES#87f61201b6160afc": Object.freeze({ domain: "domini-especimens-disseny", count: 1 }),
  "src/sections/disseny/cataleg/manifest.js::categoryIds#7295e9ba5d3aa336": Object.freeze({ domain: "domini-especimens-disseny", count: 2 }),
  "src/sections/disseny/DesignSection.jsx::labels#ecf55f8891171e6c": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/gestoria/burocracia/nucli/terminis.js::CATEGORIES#5fa551097c6f219e": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/despeses/nucli/categories.js::CATEGORIES#716a8ca16f0c1540": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/escaner/nucli/escaner.js::CATEGORIES_ESCANER#d83119f9902e4dff": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/finestreta/Finestreta.jsx::ETIQUETES#cee4d030257560b6": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/finestreta/Finestreta.jsx::etiquetesLoc#cee4d030257560b6": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/historic/Historic.jsx::ETIQUETES#89c6443d66c5e87c": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/historic/Historic.jsx::etiquetesLoc#89c6443d66c5e87c": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/historic/nucli/operacions.js::CATEGORIES_AMB_PROVEIDOR#b5a664065bcd238a": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/nucli/receptes.js::ETIQUETES#0bbcaaba564ab447": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/tauler/nucli/targetesTauler.js::etiquetesFont#b0507cc250521920": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/tauler/ShellGestoria.jsx::ETIQUETES_PANELL#397d7e163477a61c": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/gestoria/tauler/ShellGestoria.jsx::etiquetesPagina#41b4723b7f895849": Object.freeze({ domain: "domini-gestoria-interna", count: 1 }),
  "src/sections/mercat/etiquetesMercat.js::ETIQUETES_HTML_REAL#d480667243d501e1": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#1500e98371d68113": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#36392cbb852ac235": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#8c24eae0309b2bfd": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#d75eeae9906c6663": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#e1d216000bc66239": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/motorMultimediaLocal.js::etiquetes#e5e07ac2708a948b": Object.freeze({ domain: "domini-diagnostica-multimedia-local", count: 1 }),
  "src/sections/multimedia/PaginesEspaiMultimedia.jsx::labels#0fd4831e5298bb7a": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/multimedia/suggerimentPobleLocal.js::MOTIUS_CATEGORIA_LOCAL#f68fdaed2bf2323a": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/multimedia/textosEspaiMultimedia.js::categories#bbb4394f2c6b7971": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/multimedia/textosEspaiMultimedia.js::etiquetes#5a7f5d8acc69d516": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/mur/arquetipDeData.js::ETIQUETES_EFIMERES#da69a93e57e131f5": Object.freeze({ domain: "domini-heuristica-arquetip-data", count: 1 }),
  "src/sections/mur/MapaFotografic.jsx::ETIQUETES_DE_L_ESTAT#90554390aceae262": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/mur/TargetaDelMur.jsx::sistemaDeReserva#3f833adc818bb73e": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/mur/TargetaDelMur.jsx::xipsMercatReserva#1ec312736d18f48a": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/notes/ImportacioPaginaWpNotes.jsx::categories#580f3ad7b575493a": Object.freeze({ domain: "domini-importacio-wp-notes", count: 1 }),
  "src/sections/notes/revisorEditorialNode0.js::ETIQUETES_LITERALS#5b9535b33cf0fc28": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/sections/patrimoni/BancLlavorsWorkspaceSection.jsx::labels#5eaac79b4509f11f": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/patrimoni/BlocToxicitatBotanica.jsx::TAGS_TITOL_PERMESOS#13ebda3313649a81": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/sections/patrimoni/HerbariWorkspaceSection.jsx::pindolesPresentacio#0cd9b3860633100e": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/patrimoni/ReceptesQueDinemSection.jsx::labels#c91cc23edf122a8e": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/pobles/PoblesSection.jsx::pindolesPoble#c242d45abf7239ad": Object.freeze({ domain: "domini-i18n-parells-ui", count: 1 }),
  "src/sections/profile/DetallEspai.jsx::labels#49759f816c3bc1ec": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/profile/DetallEspai.jsx::labels#df493ef3ebbd1102": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/profile/DetallEspai.jsx::labels#e67dd7cc5bed9fcf": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/profile/DetallEspai.jsx::labels#f68e18273d9740ee": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/profile/PerfilPublicSection.jsx::etiquetes#0c017615ab2d1e80": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/profile/PerfilPublicSection.jsx::labels#f8d29c3e1da1f44f": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/tractors/sentinelles/detectiuPoble.js::ETIQUETES_PERSONALS#1900b9c379d055a4": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/sections/tractors/sentinelles/enllacTorn.js::ETIQUETES_INCIDENCIA#ce396abee1e008b0": Object.freeze({ domain: "domini-arxiu-bagit-claus", count: 1 }),
  "src/sections/translations/TranslationsSection.jsx::labels#e797d2ff9aaca462": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/wiki-de-poble/WikiDePobleSection.jsx::categories#6db7dea27f961417": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/wiki-de-poble/WikiDePobleSection.jsx::labels#217ff3fe76569ffb": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/wiki-de-poble/WikiDePobleSection.jsx::labels#b5c2a15ee0030c5c": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/wiki-de-poble/WikiDePobleSection.jsx::labels#cd3b97e04e047a48": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/sections/wiki-de-poble/WikiDePobleSection.jsx::labels#dd32ecb21b0bcde7": Object.freeze({ domain: "domini-pindoles-estat-ui", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#062c2d2e83a2b810": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#991a91e5d21ce1b4": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#ac8442b283319452": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#cea7dd101a95d12d": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#d107649d57f41f56": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#d407ca986e178061": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#dd3b36ecf556593d": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/services/veuIaiaService.js::etiquetes#e3357412c76c0486": Object.freeze({ domain: "domini-veu-bcp47", count: 1 }),
  "src/utils/sanitize.js::ALLOWED_TAGS#f03325a5e5148bd0": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
  "src/utils/transformadorEditorialWpBlogger.js::categories#7609409209d9d171": Object.freeze({ domain: "domini-etiquetes-html-dom", count: 1 }),
});

const fonts = new Set(FONTS_CANONIQUES);
const MAX_BYTES = 2 * 1024 * 1024;
const semantic = name => /categor|etiquetes|etiquetas|tags|labels/i.test(name) && !/avis|parell|missatge|message|error|icon|color|classe|className/i.test(name);
const nameCache = new WeakMap(), staticNames = new WeakSet();
function nodeName(node) {
  if (!node) return '';
  if (['Identifier', 'JSXIdentifier'].includes(node.type)) return node.name;
  if (nameCache.has(node)) return nameCache.get(node);
  const pending = [node], parts = [];
  let valid = true;
  while (pending.length) {
    const current = pending.pop();
    if (current.type === 'StringLiteral') parts.push(current.value);
    else if (current.type === 'TemplateLiteral' && current.expressions.length === 0)
      parts.push(current.quasis[0].value.cooked ?? current.quasis[0].value.raw);
    else if (current.type === 'BinaryExpression' && current.operator === '+')
      pending.push(current.right, current.left);
    else { valid = false; break; }
  }
  const value = valid ? parts.join('') : '';
  nameCache.set(node, value);
  if (valid) staticNames.add(node);
  return value;
}
const isTest = name => /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(name) || name.includes('/__tests__/') || name.includes('/fixtures/');
const childEntries = node => Object.entries(node).filter(([key]) => !['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key));
const isFunction = node => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod'].includes(node.type);
const optionsName = name => /suggest|opcion|option|cataleg|catalog|disponibl|base/i.test(name);
const recordName = name => /^(?:carta|card|item|pagina|page|nota|note|perfil|profile|fitxa|entrada|submission)$/i.test(name);
const recordKey = key => /^(?:id|item_id|itemId|title|titol|origen|authorId|autorId|content|contingut)$/i.test(key);
const arrayFactory = node => (node.type === 'CallExpression' && node.callee?.type === 'MemberExpression'
  && node.callee.object?.type === 'Identifier' && node.callee.object.name === 'Array' && nodeName(node.callee.property) === 'of')
  || (node.type === 'NewExpression' && node.callee?.type === 'Identifier' && node.callee.name === 'Array');
function splitLiteral(node) {
  if (node.type !== 'CallExpression' || node.callee?.type !== 'MemberExpression'
      || nodeName(node.callee.property) !== 'split' || node.arguments.length !== 1) return null;
  const source = node.callee.object, separator = node.arguments[0];
  const isStatic = value => value && (value.type === 'StringLiteral'
    || (value.type === 'TemplateLiteral' && value.expressions.length === 0) || value.type === 'BinaryExpression');
  if (!isStatic(source) || !isStatic(separator)) return null;
  const sourceText = nodeName(source), separatorText = nodeName(separator);
  return staticNames.has(source) && staticNames.has(separator) ? sourceText.split(separatorText) : null;
}
const hookCall = node => node.type === 'CallExpression' && /^(?:useMemo|useState)$/u.test(nodeName(node.callee?.property ?? node.callee));
const arrayMutator = node => node.type === 'CallExpression' && node.callee?.type === 'MemberExpression'
  && node.callee.object?.type === 'Identifier' && /^(?:push|unshift|concat)$/u.test(nodeName(node.callee.property));

export function inspeccionaTaxonomia(source, file = 'src/mostra.js') {
  const ast = parse(source, { sourceType: 'unambiguous', plugins: ['jsx', ...(file.endsWith('.ts') || file.endsWith('.tsx') ? ['typescript'] : [])] });

  function collectDirectIds(expr, set) {
    if (!expr || typeof expr !== 'object') return;
    if (expr.type === 'Identifier') set.add(expr.name);
    else if (expr.type === 'LogicalExpression') {
      collectDirectIds(expr.left, set);
      collectDirectIds(expr.right, set);
    } else if (expr.type === 'ConditionalExpression') {
      collectDirectIds(expr.consequent, set);
      collectDirectIds(expr.alternate, set);
    } else if (expr.type === 'ArrayExpression') {
      for (const el of expr.elements || []) {
        if (el?.type === 'SpreadElement') collectDirectIds(el.argument, set);
      }
    }
  }

  const jsxSemanticAliases = new Set();
  const declarators = [];
  const aliasStack = [ast];
  while (aliasStack.length) {
    const cur = aliasStack.pop();
    if (!cur || typeof cur.type !== 'string') continue;
    if (cur.type === 'JSXAttribute' && semantic(nodeName(cur.name)) && cur.value?.type === 'JSXExpressionContainer') {
      collectDirectIds(cur.value.expression, jsxSemanticAliases);
    } else if (cur.type === 'VariableDeclarator' && cur.id?.type === 'Identifier') {
      declarators.push(cur);
      if (semantic(cur.id.name)) collectDirectIds(cur.init, jsxSemanticAliases);
    }
    for (const [, val] of childEntries(cur)) {
      if (Array.isArray(val)) {
        for (let i = val.length - 1; i >= 0; i--) if (val[i]?.type) aliasStack.push(val[i]);
      } else if (val?.type) {
        aliasStack.push(val);
      }
    }
  }
  for (const decl of declarators) {
    if (jsxSemanticAliases.has(decl.id.name)) {
      collectDirectIds(decl.init, jsxSemanticAliases);
    }
  }

  const isTrackedBinding = name => semantic(name) || jsxSemanticAliases.has(name);
  const inventory = [];
  const stack = [{ node: ast, candidate: null, inArray: false, inFunction: false, bindingContext: '', dataRecord: false }];
  while (stack.length) {
    const frame = stack.pop();
    const { node, candidate: inherited, inArray, inFunction, bindingContext } = frame;
    if (!node || typeof node.type !== 'string') continue;
    let candidate = inherited, binding = '', dataRecord = frame.dataRecord;
    if (node.type === 'ObjectExpression') dataRecord = frame.dataRecord || recordName(bindingContext)
      || node.properties.some(property => property.type === 'ObjectProperty' && recordKey(nodeName(property.key)));
    if (node.type === 'FunctionDeclaration') { binding = nodeName(node.id); candidate = null; }
    if (['ObjectMethod', 'ClassMethod'].includes(node.type)) { binding = nodeName(node.key); candidate = null; }
    if (node.type === 'VariableDeclarator') { binding = nodeName(node.id); candidate = null; }
    if (node.type === 'AssignmentExpression') { binding = nodeName(node.left?.property ?? node.left); candidate = null; }
    if (node.type === 'AssignmentPattern') { binding = nodeName(node.left); candidate = null; }
    if (node.type === 'JSXAttribute') binding = nodeName(node.name);
    if (node.type === 'ObjectProperty' && (!dataRecord || optionsName(nodeName(node.key)))) binding = nodeName(node.key);

    const mutator = arrayMutator(node);
    if (mutator) {
      const targetId = node.callee.object.name;
      if (isTrackedBinding(targetId)) {
        binding = targetId;
        candidate = null;
      }
    }

    if (isTrackedBinding(binding)) {
      candidate = {
        file,
        line: node.loc.start.line,
        binding,
        arrays: mutator ? 1 : 0,
        literals: [],
        canonical: fonts.has(file),
        catalogue: !inFunction || /^[A-Z0-9_]+$/.test(binding) || optionsName(binding),
      };
      inventory.push(candidate);
    }
    const factory = arrayFactory(node), split = splitLiteral(node);
    if (split && candidate) {
      candidate.arrays++;
      for (const literal of split) candidate.literals.push(literal);
    }
    if ((node.type === 'ArrayExpression' || factory) && candidate) candidate.arrays++;
    if (node.type === 'StringLiteral' && candidate && inArray) candidate.literals.push(node.value);
    if (node.type === 'TemplateLiteral' && !node.expressions.length && candidate && inArray)
      candidate.literals.push(node.quasis[0].value.cooked ?? node.quasis[0].value.raw);

    const entries = childEntries(node);
    for (let entryIndex = entries.length - 1; entryIndex >= 0; entryIndex--) {
      const [key, value] = entries[entryIndex];
      const children = Array.isArray(value) ? value : [value];
      for (let index = children.length - 1; index >= 0; index--) {
        const child = children[index];
        if (!child?.type) continue;
        const presentation = node.type === 'ObjectProperty' && /^(?:className|class|icon|color|style|href|to)$/i.test(nodeName(node.key));
        const isKey = (node.type === 'ObjectProperty' && key === 'key')
          || (node.type === 'MemberExpression' && key === 'property');
        const dependency = hookCall(node) && key === 'arguments' && index > 0;
        const definition = (node.type === 'VariableDeclarator' && key === 'id')
          || (node.type === 'AssignmentPattern' && key === 'left')
          || (mutator && key === 'callee');
        stack.push({
          node: child,
          candidate: isKey || dependency || definition || presentation || split ? null : candidate,
          inArray: !isKey && !dependency && !presentation && !split
            && (inArray || node.type === 'ArrayExpression' || ((factory || mutator) && key === 'arguments')),
          inFunction: inFunction || isFunction(node),
          bindingContext: binding || bindingContext,
          dataRecord,
        });
      }
    }
  }
  const seenAuditCounts = new Map();
  return inventory.filter(item => item.arrays && item.literals.length).map(item => {
    if (item.canonical) {
      return {
        file: item.file, line: item.line, binding: item.binding, literals: item.literals,
        status: 'font-canonica',
      };
    }
    const auditKey = `${item.file}::${item.binding}#${empremtaLiteralsTaxonomia(item.literals)}`;
    const audited = Object.hasOwn(DOMINIS_NO_EDITORIALS_AUDITATS, auditKey)
      ? DOMINIS_NO_EDITORIALS_AUDITATS[auditKey]
      : null;
    const seen = (seenAuditCounts.get(auditKey) ?? 0) + 1;
    seenAuditCounts.set(auditKey, seen);
    if (audited && seen <= audited.count) {
      return {
        file: item.file, line: item.line, binding: item.binding, literals: item.literals,
        status: 'domini-no-editorial-auditat',
        domain: audited.domain,
      };
    }
    return {
      file: item.file, line: item.line, binding: item.binding, literals: item.literals,
      status: item.catalogue ? 'cataleg-literal-desconnectat' : 'classificacio-local-revisar',
    };
  });
}

export function auditaFontUnica({ rootDir, mode = 'strict', checkOrphanAudits } = {}) {
  if (!['strict', 'inventari'].includes(mode)) throw new Error('mode_invalid');
  if (typeof rootDir !== 'string' || !rootDir) throw new Error('arrel_obligatoria');
  const root = fs.realpathSync(rootDir), pending = ['src'];
  const inventory = [], errors = [];
  let files = 0, bytes = 0, testsSkipped = 0, otherSkipped = 0;
  while (pending.length) {
    const relative = pending.pop(), absolute = path.join(root, relative);
    try {
      const stat = fs.lstatSync(absolute);
      if (stat.isSymbolicLink()) throw new Error('symlink_prohibit');
      if (stat.isDirectory()) {
        for (const name of fs.readdirSync(absolute)) pending.push(`${relative}/${name}`);
        continue;
      }
      if (!stat.isFile()) throw new Error('fitxer_no_regular');
      if (isTest(relative)) { testsSkipped++; continue; }
      if (!/\.[cm]?[jt]sx?$/.test(relative)) { otherSkipped++; continue; }
      if (stat.size > MAX_BYTES) throw new Error('fitxer_massa_gran');
      const fd = fs.openSync(absolute, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      let content;
      try {
        const realParent = fs.realpathSync(path.dirname(absolute));
        if (!dins(root, realParent)) throw new Error('escapament_directori');
        const opened = fs.fstatSync(fd);
        if (!opened.isFile() || opened.ino !== stat.ino || opened.dev !== stat.dev || opened.size !== stat.size) throw new Error('fitxer_canviat');
        content = Buffer.alloc(opened.size);
        let offset = 0;
        while (offset < content.length) {
          const count = fs.readSync(fd, content, offset, content.length - offset, offset);
          if (!count) break;
          offset += count;
        }
        if (offset !== content.length) throw new Error('fitxer_canviat');
        const after = fs.fstatSync(fd);
        if (content.length !== opened.size || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs) throw new Error('fitxer_canviat');
      } finally { fs.closeSync(fd); }
      if (!isUtf8(content) || content.includes(0)) throw new Error('text_invalid');
      files++; bytes += content.length;
      for (const item of inspeccionaTaxonomia(content.toString('utf8'), relative)) inventory.push(item);
    } catch (error) { errors.push({ file: relative, error: error.message }); }
  }
  const canonicalCount = inventory.filter(item => item.status === 'font-canonica').length;
  const nonEditorialAudited = inventory.filter(item => item.status === 'domini-no-editorial-auditat');
  const violations = inventory.filter(
    item => item.status !== 'font-canonica' && item.status !== 'domini-no-editorial-auditat'
  );

  const esRepositoriComplet = checkOrphanAudits ?? fs.existsSync(path.join(root, 'src/data/taxonomia/fontUnicaTaxonomia.js'));
  if (esRepositoriComplet && !errors.length) {
    const observedCounts = new Map();
    for (const item of nonEditorialAudited) {
      const key = `${item.file}::${item.binding}#${empremtaLiteralsTaxonomia(item.literals)}`;
      observedCounts.set(key, (observedCounts.get(key) ?? 0) + 1);
    }
    for (const [key, spec] of Object.entries(DOMINIS_NO_EDITORIALS_AUDITATS)) {
      const seen = observedCounts.get(key) ?? 0;
      if (seen !== spec.count) {
        const [filePart, rest] = key.split('::');
        const [bindingPart] = (rest || '').split('#');
        violations.push({
          file: filePart,
          line: 0,
          binding: bindingPart || key,
          literals: [],
          status: 'domini-auditat-orfe',
          expectedCount: spec.count,
          observedCount: seen,
        });
      }
    }
  }

  return {
    schema: 'sdp.font-unica-taxonomia.v1',
    mode,
    ok: !errors.length && (mode === 'inventari' || !violations.length),
    clean: !errors.length && !violations.length,
    files,
    bytes,
    testsSkipped,
    otherSkipped,
    canonicalCount,
    nonEditorialAuditedCount: nonEditorialAudited.length,
    nonEditorialAudited,
    inventory,
    violations,
    errors,
  };
}

export function main(argv = process.argv.slice(2)) {
  let rootDir = arrelSegura(), mode = 'strict';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--inventari') mode = 'inventari';
    else if (argv[i] === '--strict') mode = 'strict';
    else if (argv[i] === '--json') { /* l'eixida sempre és JSON */ }
    else if (['--root', '--arrel'].includes(argv[i]) && argv[i + 1] && !argv[i + 1].startsWith('--')) rootDir = argv[++i];
    else throw new Error(`argument_invalid:${argv[i]}`);
  }
  const report = auditaFontUnica({ rootDir, mode });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  return report;
}
if (esMain(import.meta.url)) {
  try {
    if (!main().ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
