<?php
/**
 * El marcatge universal de Sóc de Poble, construït en UN sol lloc.
 *
 * El shortcode, el bloc i la pàgina d'ajustos criden estes funcions, i el que
 * emeten és exactament el que ha d'emetre qualsevol amfitrió (Sollutia, una
 * pàgina estàtica): el global `window.SocDePobleConfig` abans del bundle,
 * l'etiqueta <soc-de-poble> i el bundle. Cap clau de backend. El servei opcional
 * traductor-url té contracte HTTP neutre; la referència copiable no el porta.
 *
 * @package SocDePobleEnxufe
 */

defined( 'ABSPATH' ) || exit;

/**
 * Text visible d'una sola línia. Un valor que no és escalar no és un nom.
 *
 * @param mixed $valor Valor cru.
 * @return string Buit si no val.
 */
function socdepoble_enxufe_etiqueta( $valor ) {
	return is_scalar( $valor ) ? sanitize_text_field( (string) $valor ) : '';
}

/**
 * Id en forma de slug (minúscules, xifres i guions), amb el mateix patró que
 * sanejaIdentificador (src/config/configAmfitrio.js). sanitize_title() deixa
 * passar '_', octets %xx i fins a 200 caràcters: un valor que el nucli
 * descartaria no s'emet, i així no tapa el poble vàlid d'una capa de davall.
 *
 * @param mixed $valor Valor cru.
 * @return string Buit si no val.
 */
function socdepoble_enxufe_identificador( $valor ) {
	if ( ! is_scalar( $valor ) ) {
		return '';
	}
	$id = sanitize_title( (string) $valor );
	return 1 === preg_match( '/^[a-z0-9][a-z0-9-]{0,62}$/D', $id ) ? $id : '';
}

/**
 * Ruta interna de l'app per a `ruta-inicial` (camí i consulta, sense
 * fragment). Mai un origen: ni '//host', ni esquemes, ni barres invertides, ni
 * blancs, ni segments que pugen. És el mateix criteri de sanejaRuta
 * (src/config/configAmfitrio.js), que el nucli torna a aplicar.
 *
 * @param mixed $valor Valor cru.
 * @return string Buit si no val.
 */
function socdepoble_enxufe_ruta( $valor ) {
	if ( ! is_string( $valor ) ) {
		return '';
	}
	$valor = trim( $valor );
	if ( '' === $valor || '/' !== $valor[0] || 0 === strpos( $valor, '//' ) || strlen( $valor ) > 200 ) {
		return '';
	}
	/* El mateix conjunt que PROHIBIT_A_RUTA del nucli: barra invertida, blancs
	   (els de JS són \s ASCII, \p{Z} i U+FEFF) i controls C0 i C1. Amb UTF-8
	   invàlid preg_match torna false, i també es rebutja. */
	if ( 0 !== preg_match( '/[\\\\\s\p{Z}\x{0}-\x{1F}\x{7F}-\x{9F}\x{FEFF}]/u', $valor ) ) {
		return '';
	}
	$sense_fragment = explode( '#', $valor, 2 )[0];
	$cami           = explode( '?', $sense_fragment, 2 )[0];
	foreach ( explode( '/', $cami ) as $segment ) {
		if ( preg_match( '/^(?:\.|%2e){1,2}$/i', $segment ) ) {
			return '';
		}
	}
	return $sense_fragment;
}

/**
 * Identitat pública de l'amfitrió: només nomPoble i poble. El nucli descarta
 * qualsevol altra clau (backend, credencials, tenantId, mode de dades), i ací
 * tampoc no se'n publica cap altra, perquè tot el que passa per este canal és
 * visible al codi font de la pàgina.
 *
 * `poble` és l'id de l'element de la secció Pobles (la ruta /pobles/<id>), NO
 * el tenantId de Supabase.
 *
 * Capes, de menys a més prioritat: els valors de sempre del banc de proves,
 * els Ajustos → Sóc de Poble i el filtre `socdepoble_enxufe_config`:
 *
 *   add_filter( 'socdepoble_enxufe_config', function ( $config ) {
 *       $config['nomPoble'] = 'Nom visible del poble';
 *       $config['poble']    = 'id-de-l-element-a-pobles';
 *       return $config;
 *   } );
 *
 * @return array Com a màxim les claus nomPoble i poble; les buides no hi són.
 */
function socdepoble_enxufe_config() {
	$config = array(
		'nomPoble' => 'Gent de la Torre',
		'poble'    => 'la-torre-de-les-macanes',
	);
	$opcio = get_option( SOCDEPOBLE_ENXUFE_OPCIO, array() );
	if ( is_array( $opcio ) ) {
		foreach ( array( 'nomPoble', 'poble' ) as $clau ) {
			if ( isset( $opcio[ $clau ] ) && '' !== $opcio[ $clau ] ) {
				$config[ $clau ] = $opcio[ $clau ];
			}
		}
	}

	$config = apply_filters( 'socdepoble_enxufe_config', $config );
	if ( ! is_array( $config ) ) {
		$config = array();
	}

	$net       = array();
	$nom_poble = socdepoble_enxufe_etiqueta( $config['nomPoble'] ?? '' );
	$poble     = socdepoble_enxufe_identificador( $config['poble'] ?? '' );
	if ( '' !== $nom_poble ) {
		$net['nomPoble'] = $nom_poble;
	}
	if ( '' !== $poble ) {
		$net['poble'] = $poble;
	}
	return $net;
}

/**
 * La declaració `window.SocDePobleConfig = Object.freeze({…});`, o '' si no
 * hi ha res a declarar. JSON_HEX_* escapen < > & ' ": cap valor pot tancar el
 * <script>.
 *
 * @return string
 */
function socdepoble_enxufe_declaracio_amfitrio() {
	$config = socdepoble_enxufe_config();
	if ( empty( $config ) ) {
		return '';
	}
	$json = wp_json_encode(
		$config,
		JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE
	);
	return false === $json ? '' : 'window.SocDePobleConfig = Object.freeze(' . $json . ');';
}

/**
 * Registra els actius sense encuar-los: només la pàgina que usa el shortcode o
 * el bloc els demana. La versió de memòria cau ix del manifest del paquet
 * (versió + empremta del bundle), la mateixa que pot usar Sollutia; sense
 * manifest, la data del bundle.
 */
function socdepoble_enxufe_registra_actius() {
	$manifest = socdepoble_enxufe_manifest_local();
	if ( null !== $manifest ) {
		$versio = $manifest['versio'] . '.' . substr( $manifest['entrada']['sha256'], 0, 12 );
	} else {
		$bundle = plugin_dir_path( SOCDEPOBLE_ENXUFE_FITXER ) . SOCDEPOBLE_ENXUFE_BUNDLE;
		$data   = file_exists( $bundle ) ? filemtime( $bundle ) : false;
		$versio = false !== $data ? (string) $data : SOCDEPOBLE_ENXUFE_VERSIO;
	}

	wp_register_script(
		SOCDEPOBLE_ENXUFE_HANDLE,
		plugins_url( SOCDEPOBLE_ENXUFE_BUNDLE, SOCDEPOBLE_ENXUFE_FITXER ),
		'wordpress' === ( $manifest['runtime']['amfitrio'] ?? null ) ? array( 'react', 'react-dom', 'react-jsx-runtime' ) : array(),
		$versio,
		true
	);

	/* Només reserva l'espai de l'element. Cap color ni cap variable: la pell
	   de l'App viu dins del seu shadow root. 100vh va primer per als
	   navegadors de la base canònica que encara no entenen dvh. Sollutia ha
	   de donar la mateixa caixa amb alçada al seu contenidor.
	   Bloc 3.10 (pla 261016_1530) · El mínim de 32rem mai passa del visor:
	   en un mòbil en horitzontal (≈390px d'alt) la caixa sobreïxia, la barra
	   inferior quedava davall del plec i el scroll de la pàgina competia amb
	   el de l'App. Amb 512px d'alt o més, la caixa és la mateixa. */
	wp_register_style( SOCDEPOBLE_ENXUFE_HANDLE, false, array(), SOCDEPOBLE_ENXUFE_VERSIO );
	wp_add_inline_style(
		SOCDEPOBLE_ENXUFE_HANDLE,
		'.socdepoble-enxufe{display:block;height:100vh;height:100dvh;min-height:min(32rem,100vh);min-height:min(32rem,100dvh)}'
	);
}
add_action( 'init', 'socdepoble_enxufe_registra_actius' );

/**
 * K10-CL-R2.3-03 · Encua NOMÉS l'estil de la caixa a la capçalera, i NOMÉS
 * a la pàgina que porta l'App. En un tema clàssic (Divi, Astra, Twenty
 * Twenty) the_content s'executa després de wp_head(): l'encuament del render
 * arribava tard, WordPress imprimia l'estil al peu (print_late_styles) i la
 * caixa no es reservava al primer pintat. El detector és el de seo.php; el
 * render el torna a encuar (idempotent) i continua cobrint l'App d'un giny o
 * de la plantilla del tema, que el detector no veu.
 */
function socdepoble_enxufe_encua_estil_capcalera() {
	if ( function_exists( 'socdepoble_enxufe_seo_pagina_amb_app' ) && socdepoble_enxufe_seo_pagina_amb_app() ) {
		wp_enqueue_style( SOCDEPOBLE_ENXUFE_HANDLE );
	}
}
add_action( 'wp_enqueue_scripts', 'socdepoble_enxufe_encua_estil_capcalera' );

/**
 * Escriu `window.SocDePobleConfig` UNA vegada per pàgina, just abans del
 * bundle. Object.freeze impedix que un altre script en mude les claus; el
 * global sencer encara es pot reassignar, i per això el nucli el tracta com a
 * dada de prioritat mínima i en sanitza cada lectura.
 *
 * Res més: ni ordres a la cua de l'App ni cap crida a configura(). El
 * configura() del nucli es pot cridar una sola vegada i és de l'amfitrió que
 * entrega la sessió; el backend i el tenant són del paquet (Model B, A1).
 */
function socdepoble_enxufe_declara_amfitrio() {
	static $declarat = false;
	if ( $declarat ) {
		return;
	}
	$declarat = true;

	$declaracio = socdepoble_enxufe_declaracio_amfitrio();
	if ( '' !== $declaracio ) {
		wp_add_inline_script( SOCDEPOBLE_ENXUFE_HANDLE, $declaracio, 'before' );
	}
}

/**
 * Posa `integrity` i `crossorigin="anonymous"` a l'etiqueta del bundle NOMÉS
 * si el filtre `socdepoble_enxufe_integritat` torna true (per defecte, no).
 * Els connectors de CDN que reescriuen l'HTML de la pàgina (per memòria
 * intermèdia d'eixida) canvien l'origen DESPRÉS d'este filtre, i un <script>
 * d'un altre origen amb integrity i sense CORS es bloqueja. Qui l'activa
 * respon que el bundle es servix amb Access-Control-Allow-Origin. L'empremta
 * és al manifest per a qualsevol amfitrió, WordPress inclòs.
 *
 * Decisió 5 del Mestre (261007): en el paquet trossejat, l'empremta i este
 * atribut fixen NOMÉS el carregador. Els trossos de dist/trossos/ es demanen
 * com a mòduls JavaScript (sempre en mode CORS: si canvien d'origen, cal
 * Access-Control-Allow-Origin) i el navegador no en verifica el contingut;
 * l'inventari signat de la release els cobrix en el desplegament.
 *
 * @param string $etiqueta HTML de l'etiqueta (pot portar abans l'script en línia).
 * @param string $handle   Handle de l'script.
 * @param string $src      URL de l'script.
 * @return string
 */
function socdepoble_enxufe_integritat( $etiqueta, $handle, $src ) {
	if ( SOCDEPOBLE_ENXUFE_HANDLE !== $handle || ! apply_filters( 'socdepoble_enxufe_integritat', false, $src ) ) {
		return $etiqueta;
	}
	$manifest = socdepoble_enxufe_manifest_local();
	if ( null === $manifest ) {
		return $etiqueta;
	}
	$atribut = ' integrity="' . esc_attr( $manifest['entrada']['integrity'] ) . '" crossorigin="anonymous"';
	// Només l'etiqueta amb src: la declaració en línia que la precedix no en porta.
	return (string) preg_replace( '/<script(?=[^>]*\ssrc=)/', '<script' . $atribut, $etiqueta, 1 );
}
add_filter( 'script_loader_tag', 'socdepoble_enxufe_integritat', 10, 3 );

/*
 * K8-CL-R2.3-01 · Fora dels optimitzadors de JavaScript. El carregador del
 * paquet trossejat calcula la carpeta dels seus mòduls a partir del seu src
 * (new URL('./', script.src), src/config/carregadorDelPaquet.js): si un
 * connector de rendiment el combina amb altres scripts o en servix una còpia
 * minificada amb un altre nom des de la seua memòria cau, dist/trossos/ ja no
 * es troba i l'App no arrenca. La declaració en línia (SocDePobleConfig) va
 * just abans del bundle i tampoc no es combina. Els noms dels filtres són els
 * de la font pública de cada connector (261127); sense el connector, ningú no
 * els aplica i no fan res.
 *
 * K8b-CL-R2.3-01 · I les seues dependències. La variant del directori de
 * WordPress.org és monolítica i depén de 'react', 'react-dom' i
 * 'react-jsx-runtime' del nucli. Els quatre connectors deixen al seu lloc les
 * etiquetes excloses i injecten el combinat just abans de </body>: si React
 * s'hi combina i el bundle no, el bundle s'executa abans que React i l'App no
 * arrenca. Per això també queden fora, en el seu ordre, totes les dependències
 * registrades del handle (recursivament), calculades quan el connector aplica
 * el filtre (en l'eixida de la pàgina, després d'init). La variant trossejada
 * no en té cap.
 */

/**
 * Les dependències registrades del bundle, recursivament.
 *
 * @return array Handle => src registrat ('' si és un àlies sense fitxer).
 */
function socdepoble_enxufe_dependencies() {
	$registrats = wp_scripts()->registered;
	$trobades   = array();
	$pendents   = array( SOCDEPOBLE_ENXUFE_HANDLE );
	while ( $pendents ) {
		$handle = array_shift( $pendents );
		foreach ( isset( $registrats[ $handle ] ) ? (array) $registrats[ $handle ]->deps : array() as $dep ) {
			if ( is_string( $dep ) && SOCDEPOBLE_ENXUFE_HANDLE !== $dep && ! isset( $trobades[ $dep ] ) ) {
				$trobades[ $dep ] = isset( $registrats[ $dep ] ) && is_string( $registrats[ $dep ]->src ) ? $registrats[ $dep ]->src : '';
				$pendents[]       = $dep;
			}
		}
	}
	return $trobades;
}

/**
 * El camí d'un URL tal com WordPress l'imprimix a l'etiqueta (esc_url_raw
 * canvia els espais per %20), sense consulta.
 *
 * @param string $url URL, absolut o relatiu a l'arrel del lloc.
 * @return string Buit si no en té.
 */
function socdepoble_enxufe_cami( $url ) {
	$cami = '' !== $url ? wp_parse_url( esc_url_raw( $url ), PHP_URL_PATH ) : '';
	return is_string( $cami ) ? $cami : '';
}

/**
 * El camí del fitxer de cada dependència que en té.
 *
 * @return array
 */
function socdepoble_enxufe_camins_dependencies() {
	return array_values( array_filter( array_map( 'socdepoble_enxufe_cami', socdepoble_enxufe_dependencies() ) ) );
}

/**
 * SiteGround Speed Optimizer: handles fora de la minificació i de la
 * combinació, el del bundle i els de les seues dependències.
 *
 * @param mixed $handles Handles exclosos.
 * @return array
 */
function socdepoble_enxufe_exclou_handle( $handles ) {
	$handles   = (array) $handles;
	$handles[] = SOCDEPOBLE_ENXUFE_HANDLE;
	return array_merge( $handles, array_keys( socdepoble_enxufe_dependencies() ) );
}
add_filter( 'sgo_js_minify_exclude', 'socdepoble_enxufe_exclou_handle' );
add_filter( 'sgo_javascript_combine_exclude', 'socdepoble_enxufe_exclou_handle' );

/**
 * SiteGround Speed Optimizer, WP Rocket i LiteSpeed Cache: el contingut en
 * línia que no es combina (strpos sobre el codi de l'script).
 *
 * @param mixed $continguts Fragments exclosos.
 * @return array
 */
function socdepoble_enxufe_exclou_declaracio( $continguts ) {
	$continguts   = (array) $continguts;
	$continguts[] = 'SocDePobleConfig';
	return $continguts;
}
add_filter( 'sgo_javascript_combine_excluded_inline_content', 'socdepoble_enxufe_exclou_declaracio' );
add_filter( 'rocket_excluded_inline_js_content', 'socdepoble_enxufe_exclou_declaracio' );
add_filter( 'litespeed_optimize_js_excludes', 'socdepoble_enxufe_exclou_declaracio' );

/**
 * Autoptimize: la cadena d'exclusions separades per comes o, si un altre
 * filtre l'ha feta array, les seues claus (autoptimizeScripts::read()). Hi
 * van el nom del bundle, la declaració i el nom de fitxer de cada dependència.
 *
 * @param mixed $exclou Exclusions.
 * @return string|array
 */
function socdepoble_enxufe_exclou_autoptimize( $exclou ) {
	$noms = array_merge(
		array( basename( SOCDEPOBLE_ENXUFE_BUNDLE ), 'SocDePobleConfig' ),
		array_map( 'basename', socdepoble_enxufe_camins_dependencies() )
	);
	if ( is_array( $exclou ) ) {
		foreach ( $noms as $nom ) {
			$exclou[ $nom ] = '';
		}
		return $exclou;
	}
	return (string) $exclou . ', ' . implode( ', ', $noms );
}
add_filter( 'autoptimize_filter_js_exclude', 'socdepoble_enxufe_exclou_autoptimize' );

/**
 * Autoptimize (que, per defecte, minifica a part els exclosos i els servix
 * des de la seua memòria cau) i LiteSpeed Cache: el nom del bundle.
 *
 * @param mixed $fitxers Fitxers exclosos (Autoptimize hi passa false).
 * @return array
 */
function socdepoble_enxufe_exclou_bundle( $fitxers ) {
	$fitxers   = false === $fitxers ? array() : (array) $fitxers;
	$fitxers[] = basename( SOCDEPOBLE_ENXUFE_BUNDLE );
	return $fitxers;
}
add_filter( 'autoptimize_filter_js_consider_minified', 'socdepoble_enxufe_exclou_bundle' );
add_filter( 'litespeed_optimize_js_excludes', 'socdepoble_enxufe_exclou_bundle' );

/**
 * LiteSpeed Cache: el camí de cada dependència (strpos sobre el src; una
 * sola llista per a minificar i per a combinar).
 *
 * @param mixed $fitxers Fitxers exclosos.
 * @return array
 */
function socdepoble_enxufe_exclou_dependencies( $fitxers ) {
	return array_merge( (array) $fitxers, socdepoble_enxufe_camins_dependencies() );
}
add_filter( 'litespeed_optimize_js_excludes', 'socdepoble_enxufe_exclou_dependencies' );

/**
 * WP Rocket: el camí de dist/ (el bundle i els trossos) i el de cada
 * dependència, que compara com a patró de regex amb el camí de l'URL de cada
 * script. preg_quote sense delimitador: WP Rocket ja escapa '#', que no pot
 * aparéixer en el camí d'un URL.
 *
 * @param mixed $fitxers Patrons exclosos.
 * @return array
 */
function socdepoble_enxufe_exclou_rocket( $fitxers ) {
	$fitxers = (array) $fitxers;
	$camins  = array_merge( array( socdepoble_enxufe_cami( plugins_url( 'dist/', SOCDEPOBLE_ENXUFE_FITXER ) ) ), socdepoble_enxufe_camins_dependencies() );
	foreach ( array_filter( $camins ) as $cami ) {
		$fitxers[] = preg_quote( $cami );
	}
	return $fitxers;
}
add_filter( 'rocket_exclude_js', 'socdepoble_enxufe_exclou_rocket' );

/**
 * L'etiqueta <soc-de-poble> amb els atributs del contracte i, a dins,
 * l'esquelet de càrrega. Una instància pot trepitjar nomPoble, poble i
 * rutaInicial; els buits no s'emeten.
 *
 * Només la instància pròpia de WordPress porta el servei de traducció,
 * l'opt-in ruta-a-url (atributsOptIn de sdp.amfitrio.v1) i, si el filtre
 * socdepoble_enxufe_idioma la fixa, la llengua (atribut config). El marcatge
 * de referència per a altres amfitrions es queda en el marcatge universal.
 *
 * @param array $instancia   Claus opcionals nomPoble, poble i rutaInicial.
 * @param bool  $amb_serveis Cert per a la pàgina de WordPress; fals per a la referència copiable.
 * @return string HTML escapat.
 */
function socdepoble_enxufe_element( $instancia = array(), $amb_serveis = true ) {
	$atributs = sprintf(
		' fonts-href="%1$s" plugin-url="%2$s"',
		esc_url( plugins_url( SOCDEPOBLE_ENXUFE_FONTS, SOCDEPOBLE_ENXUFE_FITXER ) ),
		esc_url( plugins_url( 'dist/', SOCDEPOBLE_ENXUFE_FITXER ) )
	);

	/* Servei públic de traducció (IDEA-31, QA-R2-13): sempre en la instància
	   pròpia, perquè sense clau de DeepL hi ha el proveïdor lliure (Apertium).
	   rest_url conserva subdirectoris i permalinks simples. */
	if ( $amb_serveis ) {
		$atributs .= ' traductor-url="' . esc_url( add_query_arg( '_wpnonce', wp_create_nonce( 'wp_rest' ), rest_url( 'socdepoble/v1/traduir' ) ) ) . '"';
		/* Gauntlet 261030 (Fase 3, TC3.1) · Els destins que este servidor
		   servix (traduccio.php, socdepoble_enxufe_traduccio_destins: la regla
		   dels proveïdors). L'opt-in traductor-llengues de sdp.amfitrio.v1: el
		   client no demana cap altre destí, i no ix cap 503 a la consola. */
		$atributs .= ' traductor-llengues="' . esc_attr( implode( ' ', socdepoble_enxufe_traduccio_destins() ) ) . '"';
	}

	$nom_poble = socdepoble_enxufe_etiqueta( $instancia['nomPoble'] ?? '' );
	if ( '' !== $nom_poble ) {
		$atributs .= ' nom-poble="' . esc_attr( $nom_poble ) . '"';
	}
	$poble = socdepoble_enxufe_identificador( $instancia['poble'] ?? '' );
	if ( '' !== $poble ) {
		$atributs .= ' poble="' . esc_attr( $poble ) . '"';
	}
	$ruta = socdepoble_enxufe_ruta( $instancia['rutaInicial'] ?? '' );
	if ( '' !== $ruta ) {
		$atributs .= ' ruta-inicial="' . esc_attr( $ruta ) . '"';
	}

	/* Clàusula dels slugs (ordre del Mestre, Onada 5, 261009): la ruta de
	   l'app viu al fragment de la pàgina (#sdp=/xat), i un enllaç copiat o una
	   recàrrega hi tornen. El fragment no arriba al servidor ni a les memòries
	   cau. El filtre socdepoble_enxufe_ruta_a_url pot triar 'parametre' (?sdp=,
	   que sí que arriba al servidor) o apagar-la amb qualsevol altre valor. */
	if ( $amb_serveis ) {
		$ruta_a_url = apply_filters( 'socdepoble_enxufe_ruta_a_url', 'fragment' );
		if ( in_array( $ruta_a_url, array( 'fragment', 'parametre' ), true ) ) {
			$atributs .= ' ruta-a-url="' . esc_attr( $ruta_a_url ) . '"';
		}

		/* Pla 261028_1526 (P1-22, TE-05) · La llengua de l'app, només si el
		   lloc la tria: per defecte cap, i el locale de WordPress no la força
		   (T1, 260930). El filtre socdepoble_enxufe_idioma la pot fixar a un
		   dels cinc codis exactes del selector. Va pel JSON de l'atribut config
		   (atributsDeConfig de sdp.amfitrio.v1), l'únic canal de l'element que
		   porta `language`: el global SocDePobleConfig només admet nomPoble i
		   poble. */
		$idioma = apply_filters( 'socdepoble_enxufe_idioma', '' );
		if ( in_array( $idioma, array( 'ca', 'es', 'en', 'eu', 'gl' ), true ) ) {
			$atributs .= ' config="' . esc_attr( wp_json_encode( array( 'language' => $idioma ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) ) . '"';
		}
	}

	/* Esquelet de càrrega (ordre del Mestre, 261016): el text del DOM clar es
	   pinta de seguida, i el mòbil té primer pintat mentre baixa el paquet. En
	   arrencar, l'element obri un shadow root tancat sense <slot> i el text
	   deixa de pintar-se sol; si l'arrencada falla, el nucli el substituïx pel
	   motiu. Literal, sense traducció i amb tres punts ASCII, que wptexturize
	   no toca (socdepoble_enxufe_sense_texturitzar). */
	return '<soc-de-poble' . $atributs . '>Carregant el mur...</soc-de-poble>';
}

/**
 * Cert si el paquet és sencer: el bundle i, si el manifest declara el paquet
 * trossejat (decisió 5 del Mestre, 261007), també el seu mòdul d'entrada ESM.
 * Ara el bundle és el carregador clàssic, i sense el mòdul que demana l'App
 * no arrenca: un paquet sense els seus trossos dona el mateix avís d'edició
 * i la mateixa Salut crítica que un paquet sense bundle.
 *
 * @return bool
 */
function socdepoble_enxufe_te_bundle() {
	$arrel = plugin_dir_path( SOCDEPOBLE_ENXUFE_FITXER );
	if ( ! file_exists( $arrel . SOCDEPOBLE_ENXUFE_BUNDLE ) ) {
		return false;
	}
	$manifest = socdepoble_enxufe_manifest_local();
	if ( ! isset( $manifest['formatDelPaquet']['modul'] ) ) {
		return true;
	}
	return file_exists( $arrel . dirname( SOCDEPOBLE_ENXUFE_BUNDLE ) . '/' . $manifest['formatDelPaquet']['modul'] );
}

/**
 * El marcatge complet d'una instància: encua els actius, declara l'amfitrió i
 * torna l'element dins d'una caixa amb alçada.
 *
 * Sense bundle l'element no s'actualitza mai i quedaria un forat buit de
 * pantalla sencera: qui edita veu per què; la resta no veu res.
 *
 * @param array  $instancia    Claus opcionals nomPoble, poble i rutaInicial.
 * @param string $embolcall    Atributs ja escapats del <div> que conté l'element.
 * @return string HTML escapat. Mai fa echo.
 */
function socdepoble_enxufe_marcatge( $instancia = array(), $embolcall = 'class="socdepoble-enxufe"' ) {
	if ( ! socdepoble_enxufe_te_bundle() ) {
		if ( current_user_can( 'edit_posts' ) ) {
			return '<p>' . esc_html__( 'Sóc de Poble: dist/soc-de-poble.standalone.js is missing. Build it with npm run build:wp.', 'socdepoble' ) . '</p>';
		}
		return '';
	}

	wp_enqueue_style( SOCDEPOBLE_ENXUFE_HANDLE );
	wp_enqueue_script( SOCDEPOBLE_ENXUFE_HANDLE );
	socdepoble_enxufe_declara_amfitrio();

	return '<div ' . $embolcall . '>' . socdepoble_enxufe_element( $instancia ) . '</div>';
}

/**
 * Les etiquetes i els atributs que pot portar el marcatge: la llista per a
 * wp_kses quan el bloc l'imprimix.
 *
 * @return array
 */
function socdepoble_enxufe_html_permes() {
	return array(
		'div'          => array(
			'class' => true,
			'id'    => true,
			'style' => true,
		),
		'p'            => array(),
		'soc-de-poble' => array(
			'fonts-href'   => true,
			'plugin-url'   => true,
			'nom-poble'    => true,
			'poble'        => true,
			'ruta-inicial' => true,
			'ruta-a-url'   => true,
			'traductor-url' => true,
			'traductor-llengues' => true,
			'config'       => true,
		),
	);
}

/**
 * [socdepoble_app] — pinta l'element. Atributs opcionals per instància, que
 * al nucli trepitgen el global:
 *   nom_poble    → nom-poble
 *   poble        → poble
 *   ruta_inicial → ruta-inicial
 *
 * @param array|string $atts Atributs del shortcode ('' si no n'hi ha).
 * @return string HTML escapat. Mai fa echo.
 */
function socdepoble_enxufe_shortcode( $atts = array() ) {
	$atts = shortcode_atts(
		array(
			'nom_poble'    => '',
			'poble'        => '',
			'ruta_inicial' => '',
		),
		$atts,
		'socdepoble_app'
	);
	return socdepoble_enxufe_marcatge(
		array(
			'nomPoble'    => $atts['nom_poble'],
			'poble'       => $atts['poble'],
			'rutaInicial' => $atts['ruta_inicial'],
		)
	);
}

/**
 * Render del bloc «Sóc de Poble» (socdepoble/app): el mateix marcatge
 * universal que el shortcode, amb els atributs del bloc com a instància.
 *
 * Va com a render_callback de register_block_type, perquè WordPress no llig el
 * camp "render" de block.json fins a la 6.1: de la 5.8 a la 6.0 el bloc eixia
 * buit a la pàgina publicada. Des de la 6.1 els arguments de
 * register_block_type trepitgen el de block.json, i render.php crida esta
 * mateixa funció: el marcatge del bloc viu en un sol lloc.
 *
 * @param array $attributes Atributs del bloc.
 * @return string HTML filtrat per wp_kses(). Mai fa echo.
 */
function socdepoble_enxufe_render_bloc( $attributes = array() ) {
	$attributes = is_array( $attributes ) ? $attributes : array();
	return wp_kses(
		socdepoble_enxufe_marcatge(
			array(
				'nomPoble'    => $attributes['nomPoble'] ?? '',
				'poble'       => $attributes['poble'] ?? '',
				'rutaInicial' => $attributes['rutaInicial'] ?? '',
			),
			get_block_wrapper_attributes( array( 'class' => 'socdepoble-enxufe' ) )
		),
		socdepoble_enxufe_html_permes()
	);
}

/**
 * Registra el shortcode i el bloc. El bloc només és una altra manera de
 * triar la mateixa instància: el seu render crida socdepoble_enxufe_marcatge().
 * La ruta de block.json com a primer paràmetre és de WordPress 5.8.
 */
function socdepoble_enxufe_registra_entrades() {
	add_shortcode( 'socdepoble_app', 'socdepoble_enxufe_shortcode' );
	register_block_type(
		dirname( SOCDEPOBLE_ENXUFE_FITXER ) . '/includes/bloc',
		array( 'render_callback' => 'socdepoble_enxufe_render_bloc' )
	);
	/* Traduccions de l'editor del bloc des de languages/: WordPress busca
	   socdepoble-{locale}-socdepoble-app-editor-script.json. */
	wp_set_script_translations( 'socdepoble-app-editor-script', 'socdepoble', plugin_dir_path( SOCDEPOBLE_ENXUFE_FITXER ) . 'languages' );
}
add_action( 'init', 'socdepoble_enxufe_registra_entrades' );

/**
 * El contingut de <soc-de-poble> no es texturitza: l'esquelet de càrrega
 * arriba amb els seus tres punts ASCII. wptexturize els convertix en &#8230;
 * allà on passa després del marcatge: el render del bloc (do_blocks va a la
 * prioritat 9 de the_content i wptexturize a la 10) i les plantilles de
 * blocs, que tornen a passar la plantilla sencera, shortcode inclòs
 * (get_the_block_template_html). Fins ara l'element anava buit: fora d'ell
 * no canvia res.
 *
 * @param string[] $etiquetes Elements HTML que wptexturize no toca.
 * @return string[]
 */
function socdepoble_enxufe_sense_texturitzar( $etiquetes ) {
	$etiquetes[] = 'soc-de-poble';
	return $etiquetes;
}
add_filter( 'no_texturize_tags', 'socdepoble_enxufe_sense_texturitzar' );

/**
 * El marcatge de referència per a qualsevol altre amfitrió, amb la
 * configuració actual: les tres peces que este plugin fa arribar a la pàgina
 * (WordPress hi afig ?ver=). La pàgina d'ajustos el mostra per a copiar-lo
 * (Sollutia, pàgina estàtica). Sense integrity ni crossorigin: l'etiqueta del
 * paquet monolític es pot servir des d'un altre origen sense CORS; l'empremta
 * és a la diagnosi i al manifest. Decisió 5 del Mestre (261007): el paquet
 * trossejat demana dist/trossos/ com a mòduls, i un altre origen sí que
 * necessita CORS; ho diu una sola línia de comentari HTML, en anglés com la
 * de WordPress. Les tres peces del marcatge no canvien. Relleu 261007 · la
 * mateixa línia demana servir dist/ sense redireccions: si el mòdul d'entrada
 * es redirigix, els trossos el tornen a avaluar i la pàgina acaba amb dues Apps
 * (comprovaUrlDelModul, src/config/provisionalDelPaquet.js, ho diu a la consola).
 *
 * @return string Text pla (s'ha d'escapar en imprimir-lo).
 */
function socdepoble_enxufe_marcatge_de_referencia() {
	$manifest = socdepoble_enxufe_manifest_local();
	if ( 'wordpress' === ( $manifest['runtime']['amfitrio'] ?? null ) ) {
		return '<!-- WordPress runtime: React, ReactDOM, ReactJSXRuntime. For other hosts, use the autonomous distribution for version ' . $manifest['versio'] . ' and its release manifest. -->';
	}
	$linies = array();
	if ( 'trossos' === ( $manifest['formatDelPaquet']['format'] ?? null ) ) {
		$linies[] = '<!-- dist/trossos/ loads as JavaScript modules: serve dist/ without redirects, from the page origin or with Access-Control-Allow-Origin. -->';
	}
	$declaracio = socdepoble_enxufe_declaracio_amfitrio();
	if ( '' !== $declaracio ) {
		$linies[] = '<script>' . $declaracio . '</script>';
	}
	$linies[] = '<div class="socdepoble-enxufe">' . socdepoble_enxufe_element( array(), false ) . '</div>';
	$linies[] = '<script src="' . esc_url( plugins_url( SOCDEPOBLE_ENXUFE_BUNDLE, SOCDEPOBLE_ENXUFE_FITXER ) ) . '"></script>'; // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedScript -- text per a copiar: ajustos.php l'imprimix amb esc_html() dins de <pre>, mai com a HTML.
	return implode( "\n", $linies );
}

/**
 * Ofereix la plantilla «Sóc de Poble · pantalla completa» al selector de
 * plantilles de les pàgines.
 *
 * @param array $plantilles Plantilles de pàgina del tema.
 * @return array
 */
function socdepoble_enxufe_afig_plantilla( $plantilles ) {
	$plantilles[ SOCDEPOBLE_ENXUFE_PLANTILLA ] = __( 'Sóc de Poble · full screen', 'socdepoble' );
	return $plantilles;
}
add_filter( 'theme_page_templates', 'socdepoble_enxufe_afig_plantilla' );

/**
 * Contingut de la plantilla de blocs: només el contingut de la pàgina (on viu
 * el bloc o el shortcode) dins d'un <main> d'amplada completa, sense la
 * capçalera ni el peu del tema. És l'equivalent de templates/pantalla-completa.php.
 *
 * @return string Marcatge de blocs.
 */
function socdepoble_enxufe_contingut_plantilla_blocs() {
	return '<!-- wp:group {"tagName":"main","align":"full","layout":{"type":"default"}} -->'
		. '<main class="wp-block-group alignfull"><!-- wp:post-content {"layout":{"type":"default"}} /--></main>'
		. '<!-- /wp:group -->';
}

/**
 * «Sóc de Poble · pantalla completa» per als temes de blocs (WordPress 6.7+).
 * Amb un tema de blocs, el selector de plantilles de l'editor només llista
 * plantilles de blocs (REST /wp/v2/templates): theme_page_templates només
 * arriba al panell clàssic i a l'Edició ràpida. El nom porta el MATEIX slug
 * que l'opció clàssica: la pàgina desa el mateix _wp_page_template i cap
 * llista no la mostra dues vegades. En 6.5 i 6.6 no hi ha registre: es tria a
 * l'Edició ràpida i la pinta la plantilla PHP.
 */
function socdepoble_enxufe_registra_plantilla_blocs() {
	if ( ! function_exists( 'register_block_template' ) ) {
		return;
	}
	register_block_template(
		SOCDEPOBLE_ENXUFE_SLUG . '//' . SOCDEPOBLE_ENXUFE_PLANTILLA,
		array(
			'title'       => __( 'Sóc de Poble · full screen', 'socdepoble' ),
			'description' => __( 'Only the page content, without the theme header or footer, so the Sóc de Poble app fills the window.', 'socdepoble' ),
			'content'     => socdepoble_enxufe_contingut_plantilla_blocs(),
			'post_types'  => array( 'page' ),
		)
	);
}
add_action( 'init', 'socdepoble_enxufe_registra_plantilla_blocs' );

/**
 * CSS de la pantalla completa, compartit per la plantilla PHP i la de blocs.
 *
 * BARRA D'ADMINISTRACIÓ. WordPress ja empeny <html> 32px (46px a ≤782px) amb
 * !important. No es lluita contra eixe marge: es resta de l'alçada de
 * l'element perquè l'App no quede tallada per baix.
 *
 * CSS mínim, sense colors ni variables: el fons i la pell de l'App viuen dins
 * del seu shadow root, i l'amfitrió no depén de tokens que no controla. S'ha
 * de cridar abans de wp_head() perquè isca a la capçalera.
 *
 * ARREL (K9-CL-R2.3-02a). La tipografia de l'App va en rem, i rem es resol
 * contra l'arrel del document amfitrió (:host{all:initial} no hi arriba): un
 * tema amb html{font-size:62.5%} baixaria el sòl de 14 px a 8,75 px. Esta
 * pàgina és del connector, i l'arrel torna al 100 % (la mida triada per la
 * persona) amb html:root, (0,1,1), per damunt d'un :root{} o html{} del tema.
 * Les insercions dins d'un tema no la reben: allí l'arrel és del tema.
 */
function socdepoble_enxufe_estils_pantalla() {
	wp_add_inline_style( SOCDEPOBLE_ENXUFE_HANDLE, 'html:root{font-size:100%}' );
	wp_add_inline_style(
		SOCDEPOBLE_ENXUFE_HANDLE,
		'.socdepoble-enxufe-pantalla{margin:0;padding:0}'
		. '.socdepoble-enxufe-pantalla .socdepoble-enxufe{min-height:0;margin:0}'
		. '.admin-bar .socdepoble-enxufe{height:calc(100vh - 32px);height:calc(100dvh - 32px)}'
		. '@media screen and (max-width:782px){.admin-bar .socdepoble-enxufe{height:calc(100vh - 46px);height:calc(100dvh - 46px)}}'
	);
	wp_enqueue_style( SOCDEPOBLE_ENXUFE_HANDLE );

	/* P0-16 · Fora els preloads de fonts de fonts.gstatic.com que el tema pare o
	   un plugin de rendiment demanen per l'API de WordPress (6.1+): la pantalla
	   completa no les pinta i Chrome avisa als 3 s. No és 'wp_resource_hints',
	   que només porta dns-prefetch, preconnect, prefetch i prerender (amb
	   'preload' no s'hi entrava mai). Val també per a la plantilla de blocs
	   (template-canvas.php), que no passa pel buffer de pantalla-completa.php. */
	add_filter(
		'wp_preload_resources',
		static function ( $recursos ) {
			if ( ! is_array( $recursos ) ) {
				return $recursos;
			}
			return array_values(
				array_filter(
					$recursos,
					static function ( $recurs ) {
						$href = is_array( $recurs ) ? (string) ( $recurs['href'] ?? '' ) : '';
						return false === strpos( $href, 'fonts.gstatic.com' );
					}
				)
			);
		},
		999
	);
}

/**
 * Classe de body de la pantalla completa quan la pinta template-canvas.php
 * (la plantilla PHP la passa directament a body_class()).
 *
 * @param string[] $classes Classes del body.
 * @return string[]
 */
function socdepoble_enxufe_classe_pantalla( $classes ) {
	$classes[] = 'socdepoble-enxufe-pantalla';
	return $classes;
}

/**
 * Carrega la plantilla pròpia NOMÉS si la pàgina l'ha triada. El shortcode
 * sol no la imposa: el tema de l'amfitrió és seu.
 *
 * Tema de blocs: WordPress ja ha resolt la plantilla de blocs d'este slug (la
 * registrada pel plugin, la del tema o l'editada a l'Editor del lloc), n'ha
 * desat l'id a $_wp_current_template_id i pinta template-canvas.php. Es
 * respecta i només s'hi afig la pell; .wp-site-blocks només existix ací, i el
 * seu padding vertical ve dels estils globals del tema. Si n'ha resolt una
 * altra (WordPress 6.5 i 6.6, sense registre: la page.html del tema), la
 * plantilla PHP de sempre.
 *
 * @param string $plantilla Ruta que WordPress anava a carregar.
 * @return string
 */
function socdepoble_enxufe_tria_plantilla( $plantilla ) {
	global $_wp_current_template_id;
	if ( ! is_page() ) {
		return $plantilla;
	}
	$id = get_queried_object_id();
	if ( ! $id || SOCDEPOBLE_ENXUFE_PLANTILLA !== get_page_template_slug( $id ) ) {
		return $plantilla;
	}
	$sufix = '//' . SOCDEPOBLE_ENXUFE_PLANTILLA;
	if ( 'template-canvas.php' === basename( (string) $plantilla )
		&& is_string( $_wp_current_template_id )
		&& substr( $_wp_current_template_id, -strlen( $sufix ) ) === $sufix ) {
		add_filter( 'body_class', 'socdepoble_enxufe_classe_pantalla' );
		socdepoble_enxufe_estils_pantalla();
		wp_add_inline_style( SOCDEPOBLE_ENXUFE_HANDLE, '.socdepoble-enxufe-pantalla .wp-site-blocks{padding:0}' );
		return $plantilla;
	}
	$propia = plugin_dir_path( SOCDEPOBLE_ENXUFE_FITXER ) . 'templates/pantalla-completa.php';
	return file_exists( $propia ) ? $propia : $plantilla;
}
add_filter( 'template_include', 'socdepoble_enxufe_tria_plantilla' );
