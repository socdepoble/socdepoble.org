import { lazyRoute } from '../../../apps/plataforma/lazyRoute.js';

export const CATALOG_DETAIL_LOADERS = {
  'fonaments/respiracio-botons': lazyRoute(() => import('./detalls/EspecimenRespiracioBotons.jsx')),
  'formularis/selector-opcions-desplegable': lazyRoute(() => import('./detalls/EspecimenSelectorOpcionsDesplegable.jsx')),
  'estructura/botigues-sistema': lazyRoute(() => import('./detalls/EspecimenBotiguesSistema.jsx')),
  'estructura/pou-neu-3d': lazyRoute(() => import('./detalls/EspecimenPouNeu3D.jsx')),
  'emoticones/xl': lazyRoute(() => import('./detalls/EspecimenEmojisXL.jsx')),
  'fonaments/panell': lazyRoute(() => import('./detalls/EspecimenPanell.jsx')),
  'fonaments/contracte': lazyRoute(() => import('./detalls/EspecimenContracte.jsx')),
  'fonaments/color': lazyRoute(() => import('./detalls/EspecimenColor.jsx')),
  'fonaments/tipografia': lazyRoute(() => import('./detalls/EspecimenTipografia.jsx')),
  'fonaments/espaiat': lazyRoute(() => import('./detalls/EspecimenEspaiat.jsx')),
  'fonaments/universalcard': lazyRoute(() => import('./detalls/EspecimenUniversalCard.jsx')),
  /* T50 (decisió del Mestre, 260928) · la targeta del document que s'escriu. */
  'fonaments/targeta-viva': lazyRoute(() => import('./detalls/EspecimenTargetaViva.jsx')),
  'fonaments/controls-barra': lazyRoute(() => import('./detalls/EspecimenControlsBarra.jsx')),
  /* T51 (ordre del Mestre, 260928) · l'espai central de la barra taronja. */
  'fonaments/emoticona-barra': lazyRoute(() => import('./detalls/EspecimenEmoticonaBarra.jsx')),
  'fonaments/avatar': lazyRoute(() => import('./detalls/EspecimenAvatar.jsx')),
  'fonaments/botonera': lazyRoute(() => import('./detalls/EspecimenBotonera.jsx')),
  'fonaments/taula': lazyRoute(() => import('./detalls/EspecimenTaula.jsx')),
  'fonaments/indicador': lazyRoute(() => import('./detalls/EspecimenIndicador.jsx')),
  'fonaments/xat': lazyRoute(() => import('./detalls/EspecimenXat.jsx')),
  /* Onada 3B (Pedra Seca §9) · les peces noves del Xat. */
  'fonaments/xat-llista': lazyRoute(() => import('./detalls/EspecimenXatLlista.jsx')),
  'fonaments/xat-cerca': lazyRoute(() => import('./detalls/EspecimenXatCerca.jsx')),
  'fonaments/xat-comunitats': lazyRoute(() => import('./detalls/EspecimenXatComunitats.jsx')),
  'superposicions/xat-nova-conversa': lazyRoute(() => import('./detalls/EspecimenXatNovaConversa.jsx')),
  /* Torn 260930 (T1) · el full «Ajustos» del Xat. */
  'superposicions/xat-ajustos': lazyRoute(() => import('./detalls/EspecimenXatAjustos.jsx')),
  /* Pla 261101_1246 (T7 · S7) · el xifratge per conversa i «Persones de confiança» (maqueta). */
  'superposicions/xat-seguretat': lazyRoute(() => import('./detalls/EspecimenXatSeguretat.jsx')),
  /* Onada R28 (pla 261115_0135, Lot C3) · la còpia de seguretat del Xat, amb un motor de mostra. */
  'superposicions/xat-copia-seguretat': lazyRoute(() => import('./detalls/EspecimenCopiaSeguretatXat.jsx')),
  'navegacio/xat-rail': lazyRoute(() => import('./detalls/EspecimenXatRail.jsx')),
  'fonaments/cerca-filtres': lazyRoute(() => import('./detalls/EspecimenCercaFiltres.jsx')),
  'fonaments/tasques-fitxers': lazyRoute(() => import('./detalls/EspecimenTasquesFitxers.jsx')),
  'fonaments/media-externa': lazyRoute(() => import('./detalls/EspecimenMediaExterna.jsx')),
  'fonaments/utilitats': lazyRoute(() => import('./detalls/EspecimenUtilitats.jsx')),
  'inventari/global': lazyRoute(() => import('./detalls/EspecimenInventariGlobal.jsx')),
  /* T52 (ordre del Mestre, 260928) · l'arbre universal va primer: diu qui és el pare de qui. */
  'estructura/arbre': lazyRoute(() => import('./detalls/EspecimenArbreUniversal.jsx')),
  'estructura/shell': lazyRoute(() => import('./detalls/EspecimenShell.jsx')),
  'estructura/page': lazyRoute(() => import('./detalls/EspecimenPage.jsx')),
  'estructura/gestor': lazyRoute(() => import('./detalls/EspecimenGestor.jsx')),
  'estructura/universalworkspace': lazyRoute(() => import('./detalls/EspecimenUniversalWorkspace.jsx')),
  'estructura/columnes': lazyRoute(() => import('./detalls/EspecimenColumnes.jsx')),
  'estructura/divisor': lazyRoute(() => import('./detalls/EspecimenDivisor.jsx')),
  'estructura/composicio': lazyRoute(() => import('./detalls/EspecimenComposicio.jsx')),
  'estructura/barra-eines': lazyRoute(() => import('./detalls/EspecimenBarraEines.jsx')),
  'formularis/boto': lazyRoute(() => import('./detalls/EspecimenBoto.jsx')),
  'formularis/camp': lazyRoute(() => import('./detalls/EspecimenCamp.jsx')),
  'formularis/opcions': lazyRoute(() => import('./detalls/EspecimenOpcions.jsx')),
  'formularis/pindola': lazyRoute(() => import('./detalls/EspecimenPindola.jsx')),
  'formularis/cerca': lazyRoute(() => import('./detalls/EspecimenCerca.jsx')),
  'formularis/formulari-complex': lazyRoute(() => import('./detalls/EspecimenFormulariComplex.jsx')),
  /* T40 (ordre del Mestre, 260928) · el mes compartit Consola–editor i la pastilla de data. */
  'formularis/calendari': lazyRoute(() => import('./detalls/EspecimenCalendari.jsx')),
  /* T39 (ordre del Mestre, 260928) · drets d'autor a pantalla completa dins de l'editor. */
  'formularis/drets-autor': lazyRoute(() => import('./detalls/EspecimenDretsAutor.jsx')),
  /* T52 (ordre del Mestre, 260928) · la botonera de davall del títol i els seus diàlegs. */
  'formularis/classificacio': lazyRoute(() => import('./detalls/EspecimenClassificacio.jsx')),
  /* O4-CLAUDE-1 (ordre del Mestre, captura 261102_2121) · «On es publica?» en línia, dins de l'«Edició avançada». */
  'formularis/ambit': lazyRoute(() => import('./detalls/EspecimenBlocAmbit.jsx')),
  'navegacio/pestanyes': lazyRoute(() => import('./detalls/EspecimenPestanyes.jsx')),
  'navegacio/molla': lazyRoute(() => import('./detalls/EspecimenMolla.jsx')),
  'navegacio/paginacio': lazyRoute(() => import('./detalls/EspecimenPaginacio.jsx')),
  'navegacio/acordio': lazyRoute(() => import('./detalls/EspecimenAcordio.jsx')),
  'navegacio/nav-mobil': lazyRoute(() => import('./detalls/EspecimenNavMobil.jsx')),
  /* Ordre del Mestre (261012, vespre) · el botó «Tornar a dalt», damunt de «Pobles». */
  'navegacio/tornar-dalt': lazyRoute(() => import('./detalls/EspecimenTornarADalt.jsx')),
  'retroalimentacio/alerta': lazyRoute(() => import('./detalls/EspecimenAlerta.jsx')),
  'retroalimentacio/insignia': lazyRoute(() => import('./detalls/EspecimenInsignia.jsx')),
  'retroalimentacio/buit': lazyRoute(() => import('./detalls/EspecimenBuit.jsx')),
  'retroalimentacio/carrega': lazyRoute(() => import('./detalls/EspecimenCarrega.jsx')),
  'retroalimentacio/progres': lazyRoute(() => import('./detalls/EspecimenProgres.jsx')),
  'retroalimentacio/estat-desament': lazyRoute(() => import('./detalls/EspecimenEstatDesament.jsx')),
  'retroalimentacio/resum-connexio': lazyRoute(() => import('./detalls/EspecimenResumConnexio.jsx')),
  /* T7-T9 (ordre del Mestre, 261001) · el pilot de connexió i la llista de nodes. */
  'retroalimentacio/connexio': lazyRoute(() => import('./detalls/EspecimenConnexio.jsx')),
  /* Onada R22 · T2 · Bàner superior no bloquejant d'actualització viva a les apps natives. */
  'retroalimentacio/barra-actualitzacio-app': lazyRoute(() => import('./detalls/EspecimenBarraActualitzacioApp.jsx')),
  /* Onada R32.5 · P0-112 / T3-UI-03 · Banda superior serena de fase beta i avís No Verifactu en 5 llengües. */
  'retroalimentacio/banda-beta-micro-app': lazyRoute(() => import('./detalls/EspecimenBandaBetaMicroApp.jsx')),
  /* v1.2.17 · Gauntlet R1 (L1-09) · IDEA-313 · La benvinguda del Foraster dins de /xat: el literal del Mestre en 5 llengües, la ✕ i un sol «Entrar». */
  'retroalimentacio/acollida-foraster-xat': lazyRoute(() => import('./detalls/EspecimenAcollidaForasterXat.jsx')),
  /* T43 (ordre del Mestre, 260928) · identitat activa i administrar organitzacions. */
  'fonaments/identitat': lazyRoute(() => import('./detalls/EspecimenIdentitat.jsx')),
  'superposicions/dialeg': lazyRoute(() => import('./detalls/EspecimenDialeg.jsx')),
  'superposicions/confirmacio': lazyRoute(() => import('./detalls/EspecimenConfirmacio.jsx')),
  'superposicions/calaix': lazyRoute(() => import('./detalls/EspecimenCalaix.jsx')),
  /* Ordre del Mestre, 261001 · el Calendari a pantalla completa. */
  'superposicions/pantalla-completa': lazyRoute(() => import('./detalls/EspecimenPantallaCompleta.jsx')),
  /* Onada 0.3 (Gauntlet 261016) · el visor de fotos de l'Arxiu visual. */
  'superposicions/visor-imatges': lazyRoute(() => import('./detalls/EspecimenVisorImatges.jsx')),
  'superposicions/pista': lazyRoute(() => import('./detalls/EspecimenPista.jsx')),
  'superposicions/menu': lazyRoute(() => import('./detalls/EspecimenMenu.jsx')),
  /* T41 (ordre del Mestre, 260928) · pública o privada, amb avís. */
  'superposicions/visibilitat': lazyRoute(() => import('./detalls/EspecimenSelectorVisibilitat.jsx')),
  'superposicions/toast': lazyRoute(() => import('./detalls/EspecimenToast.jsx')),
  /* T46 (ordre del Mestre, 260928) · re-enquadrar la capçalera, quadrat de sèrie. */
  'superposicions/enquadrament': lazyRoute(() => import('./detalls/EspecimenEnquadrament.jsx')),
  /* T52 (ordre del Mestre, 260928) · la vista A4 de l'editor. */
  'superposicions/impressio': lazyRoute(() => import('./detalls/EspecimenImpressio.jsx')),
  /* Fase 0 de les apps El Bar i Salut (Pedra Seca §9) · les peces genèriques noves. */
  'formularis/rajola': lazyRoute(() => import('./detalls/EspecimenRajola.jsx')),
  'formularis/teclat-numeric': lazyRoute(() => import('./detalls/EspecimenTeclatNumeric.jsx')),
  'fonaments/linia-del-temps': lazyRoute(() => import('./detalls/EspecimenLiniaDelTemps.jsx')),
  'fonaments/histograma': lazyRoute(() => import('./detalls/EspecimenHistograma.jsx')),
  /* Ordre del Mestre (31-10-2026, prompt 2208, T3.1) · el Quadre de Comandament compacte. */
  'fonaments/quadre-comandament': lazyRoute(() => import('./detalls/EspecimenQuadreDeComandament.jsx')),
  /* Ordre del Mestre (261002, sinergies T4/T8) · l'esquelet comú de catàleg i col·lecció. */
  'fonaments/articles': lazyRoute(() => import('./detalls/EspecimenArticles.jsx')),
  'navegacio/seccions-categoria': lazyRoute(() => import('./detalls/EspecimenSeccionsCategoria.jsx')),
  'fonaments/colleccio': lazyRoute(() => import('./detalls/EspecimenColleccio.jsx')),
  'formularis/afegit-rapid': lazyRoute(() => import('./detalls/EspecimenAfegitRapid.jsx')),
  'superposicions/detall-article': lazyRoute(() => import('./detalls/EspecimenDetallArticle.jsx')),
  'estructura/marc-columna': lazyRoute(() => import('./detalls/EspecimenMarcColumna.jsx')),
  'estructura/esquelet-bar': lazyRoute(() => import('./detalls/EspecimenEsqueletBar.jsx')),
  'estructura/esquelet-compra': lazyRoute(() => import('./detalls/EspecimenEsqueletCompra.jsx')),
  /* Ordre del Mestre (261003, tancament del Lector RSS) · l'excepció 16:9, només per al Lector. */
  'fonaments/imatge-apaisada': lazyRoute(() => import('./detalls/EspecimenImatgeApaisada.jsx')),
  /* Ordre del Mestre, 261004 (prompt 261004_0515; D-A) · la graella de targetes i la pàgina de les apps. */
  'fonaments/graella-targetes': lazyRoute(() => import('./detalls/EspecimenGraellaTargetes.jsx')),
  'estructura/pagina-app': lazyRoute(() => import('./detalls/EspecimenPaginaApp.jsx')),
  /* Ordre del Mestre, 261006 (prompt 261006_1215) · el TPV universal, Mode Bar i Mode Rebost. */
  'estructura/universal-tpv': lazyRoute(() => import('./detalls/EspecimenUniversalTPV.jsx')),
  /* Fase E (261020, tasca 2; pla 261020_2045) · la llista viva d'«El Comú», els sis modes. */
  'estructura/llista-comu': lazyRoute(() => import('./detalls/EspecimenUniversalListCard.jsx')),
  /* Ordre del Mestre, 261006 · les icones dels 14 al·lèrgens, per al TPV i la Carta Digital. */
  'fonaments/icones-alergens': lazyRoute(() => import('./detalls/EspecimenIconesAlergens.jsx')),
  /* IDEA-108 (onada R7) · el botó «Escolta la IAIA». */
  'fonaments/boto-veu-iaia': lazyRoute(() => import('./detalls/EspecimenBotoVeuIaia.jsx')),
  /* Ordre del Mestre, 261007 · el carrusel de la portada dels productes amb més d'una foto. */
  'fonaments/carrusel-imatges': lazyRoute(() => import('./detalls/EspecimenCarruselImatges.jsx')),
  /* Esmena 2 del pla 261007_1645 · el que l'actor ja té publicat (al peu de l'editor de Notes). */
  'fonaments/publicacions-actor': lazyRoute(() => import('./detalls/EspecimenPublicacionsDeLActor.jsx')),
  /* Onada R19 · Co-publicació multi-entitat registrada i traspàs inline d'1 clic. */
  'formularis/traspas-copublicacio': lazyRoute(() => import('./detalls/EspecimenTraspasCopublicacio.jsx')),
  /* IDEA-255 (Onada R23 · 14-11-2026) · Reproductor flotant universal de veu de PageFrame. */
  'superposicions/barra-reproductor-veu': lazyRoute(() => import('./detalls/EspecimenBarraReproductorVeu.jsx')),
  /* Atles 2D (ordre del Mestre del 21-11-2026; pla 261121_2335, Carril 1, Tram 1, punt b) · les cinc pàgines
     i les seues dades (dades/atles2dDades.js) viatgen només en trossos diferits: +0 B a l'arrencada. */
  'atles-2d/presentacio': lazyRoute(() => import('./detalls/EspecimenAtles2dPresentacio.jsx')),
  'atles-2d/poble-virtual': lazyRoute(() => import('./detalls/EspecimenAtles2dPobleVirtual.jsx')),
  'atles-2d/xarxes-mon': lazyRoute(() => import('./detalls/EspecimenAtles2dXarxesMon.jsx')),
  'atles-2d/mapa-entitats': lazyRoute(() => import('./detalls/EspecimenAtles2dMapaEntitats.jsx')),
  'atles-2d/motor-estudis': lazyRoute(() => import('./detalls/EspecimenAtles2dMotorEstudis.jsx')),
  /* IDEA-354 (Onada v1.2.25 · Lot G3) · Registre de canvis atòmic en 3 columnes (+0 B a l'arrencada). */
  'registre-de-canvis/conjunt': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisConjunt.jsx')),
  /* IDEA-442 (v1.2.28) · Una entrada per versió, de la més nova a la més vella i sense cap salt des de la v1.2.20. */
  'registre-de-canvis/v1-2-30': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1230.jsx')),
  'registre-de-canvis/v1-2-29': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1229.jsx')),
  'registre-de-canvis/v1-2-28': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1228.jsx')),
  'registre-de-canvis/v1-2-27': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1227.jsx')),
  'registre-de-canvis/v1-2-26': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1226.jsx')),
  'registre-de-canvis/v1-2-25': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1225.jsx')),
  'registre-de-canvis/v1-2-24': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1224.jsx')),
  'registre-de-canvis/v1-2-23': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1223.jsx')),
  'registre-de-canvis/v1-2-22': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1222.jsx')),
  'registre-de-canvis/v1-2-21': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1221.jsx')),
  'registre-de-canvis/v1-2-20': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisV1220.jsx')),
  'registre-de-canvis/historic': lazyRoute(() => import('./detalls/EspecimenRegistreCanvisHistoric.jsx')),
};
