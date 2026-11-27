<?php
/**
 * K8-CL-R2.3-01 · Què decidixen els optimitzadors de JavaScript davant de les
 * dues etiquetes que WordPress imprimix per a Sóc de Poble: la declaració en
 * línia (window.SocDePobleConfig) i el carregador del paquet trossejat.
 *
 * No carrega cap connector de tercers: reproduïx, amb els valors per defecte
 * de cada un, la comprovació de la seua font pública (261127):
 *  · SiteGround Speed Optimizer (sg-cachepress): Minifier::minify_scripts()
 *    (in_array del handle), Js_Combinator::prepare_excluded_scripts() (handles)
 *    i l'strpos del contingut en línia exclòs;
 *  · Autoptimize: autoptimizeScripts::read() (cadena separada per comes, o les
 *    claus si és un array), ismergeable() (strpos sobre l'etiqueta sencera) i
 *    la minificació individual dels exclosos (autoptimize_filter_js_consider_minified);
 *  · WP Rocket: AbstractJSOptimization::get_excluded_files() (patró de regex
 *    contra el camí de l'URL) i Combine (strpos del contingut en línia);
 *  · LiteSpeed Cache: Optimize::_parse_js() amb Utility::str_hit_array()
 *    (strpos sobre el src i sobre el contingut en línia).
 *
 * K8b-CL-R2.3-01 · L'ordre. Els quatre deixen al seu lloc les etiquetes
 * excloses i injecten el combinat just abans de </body> (Js_Combinator::
 * get_new_html(), autoptimizeScripts::minify() sense «forcehead», Combine::
 * optimize() de WP Rocket i el html_foot de LiteSpeed): «ordre» és la seqüència
 * d'execució que en resulta. La variant del directori de WordPress.org depén de
 * 'react', 'react-dom' i 'react-jsx-runtime' del nucli, registrats com els
 * registra wp_default_packages_vendor() (WP 6.6 i 7.1); amb SCRIPT_DEBUG,
 * wp_register_development_scripts() hi afig wp-react-refresh-entry, que depén
 * de wp-react-refresh-runtime (dependències de dependències, a la capçalera).
 * WordPress imprimix el src amb esc_url_raw(), que canvia els espais per %20
 * (esc_url() de formatting.php): ací només se n'emula eixe pas.
 *
 * $argv[1]: includes/marcatge.php. Amb $argv[2] === 'sense' no es carrega, i la
 * prova comprova que l'emulació sí que combinaria o minificaria el carregador.
 * $argv[3]: 'trossejat' (per defecte, cap dependència), 'directori' o
 * 'directori-debug'. $argv[4]: la carpeta del connector (per defecte, socdepoble).
 */

error_reporting( E_ALL );
set_error_handler( static function ( $nivell, $missatge, $fitxer, $linia ) {
	throw new ErrorException( $missatge, 0, $nivell, $fitxer, $linia );
} );

define( 'ABSPATH', __DIR__ . '/' );
const SOCDEPOBLE_ENXUFE_VERSIO   = '1.1.33';
define( 'SOCDEPOBLE_ENXUFE_FITXER', '/srv/wp/wp-content/plugins/' . ( $argv[4] ?? 'socdepoble' ) . '/socdepoble-enxufe.php' );
const SOCDEPOBLE_ENXUFE_HANDLE   = 'socdepoble';
const SOCDEPOBLE_ENXUFE_BUNDLE   = 'dist/soc-de-poble.standalone.js';
const SOCDEPOBLE_ENXUFE_MANIFEST = 'dist/sdp-release.json';
const SOCDEPOBLE_ENXUFE_FONTS    = 'dist/fonts/noto-sans.css';

$hooks = array();
function add_filter( $nom, $callback, $prioritat = 10, $arguments = 1 ) {
	$GLOBALS['hooks'][ $nom ][ $prioritat ][] = array( $callback, $arguments );
}
function add_action( $nom, $callback, $prioritat = 10, $arguments = 1 ) {
	add_filter( $nom, $callback, $prioritat, $arguments );
}
function apply_filters( $nom, $valor, ...$arguments ) {
	$callbacks = $GLOBALS['hooks'][ $nom ] ?? array();
	ksort( $callbacks );
	foreach ( $callbacks as $grup ) {
		foreach ( $grup as list( $callback, $quants ) ) {
			$valor = $callback( ...array_slice( array_merge( array( $valor ), $arguments ), 0, $quants ) );
		}
	}
	return $valor;
}
function plugins_url( $rel, $fitxer ) {
	return 'https://exemple.test/wp-content/plugins/' . basename( dirname( $fitxer ) ) . '/' . ltrim( $rel, '/' );
}
function wp_parse_url( $url, $component = -1 ) {
	return parse_url( $url, $component );
}
function esc_url_raw( $url ) {
	return str_replace( ' ', '%20', ltrim( $url ) );
}

/* El registre de WP_Scripts, amb el src i les dependències de cada handle. */
$variant  = $argv[3] ?? 'trossejat';
$registre = (object) array( 'registered' => array() );
function wp_scripts() {
	return $GLOBALS['registre'];
}
$registra = static function ( $handle, $src, $deps = array() ) use ( $registre ) {
	$registre->registered[ $handle ] = (object) array( 'handle' => $handle, 'src' => $src, 'deps' => $deps );
};
$min = 'directori-debug' === $variant ? '' : '.min';
$registra( 'tema', 'https://exemple.test/wp-content/themes/tema/app.js' );
$registra( 'react', "/wp-includes/js/dist/vendor/react$min.js", 'directori-debug' === $variant ? array( 'wp-react-refresh-entry' ) : array() );
$registra( 'react-dom', "/wp-includes/js/dist/vendor/react-dom$min.js", array( 'react' ) );
$registra( 'react-jsx-runtime', "/wp-includes/js/dist/vendor/react-jsx-runtime$min.js", array( 'react' ) );
if ( 'directori-debug' === $variant ) {
	$registra( 'wp-react-refresh-runtime', '/wp-includes/js/dist/development/react-refresh-runtime.js' );
	$registra( 'wp-react-refresh-entry', '/wp-includes/js/dist/development/react-refresh-entry.js', array( 'wp-react-refresh-runtime' ) );
}
$registra(
	SOCDEPOBLE_ENXUFE_HANDLE,
	plugins_url( SOCDEPOBLE_ENXUFE_BUNDLE, SOCDEPOBLE_ENXUFE_FITXER ),
	'trossejat' === $variant ? array() : array( 'react', 'react-dom', 'react-jsx-runtime' )
);

if ( 'sense' !== ( $argv[2] ?? '' ) ) {
	require $argv[1];
}

$src        = esc_url_raw( plugins_url( SOCDEPOBLE_ENXUFE_BUNDLE, SOCDEPOBLE_ENXUFE_FITXER ) ) . '?ver=1.1.33.abcdef012345';
$etiqueta   = '<script src="' . $src . '" id="socdepoble-js"></script>';
$en_linia   = 'window.SocDePobleConfig = Object.freeze({"nomPoble":"Gent de la Torre","poble":"la-torre-de-les-macanes"});';
$etiqueta_l = "<script id=\"socdepoble-js-before\">\n" . $en_linia . "\n</script>";
$disc       = dirname( SOCDEPOBLE_ENXUFE_FITXER ) . '/' . SOCDEPOBLE_ENXUFE_BUNDLE;
$tros       = wp_parse_url( esc_url_raw( plugins_url( 'dist/trossos/soc-de-poble-0123abcd.js', SOCDEPOBLE_ENXUFE_FITXER ) ), PHP_URL_PATH );
$alie       = '/wp-content/plugins/un-altre/dist/soc-de-poble.js';

/* La pàgina, en l'ordre en què WordPress imprimix les etiquetes: les
   dependències abans de qui en depén i la declaració just abans del bundle. */
$imprimix = static function ( $handle ) {
	$src = wp_scripts()->registered[ $handle ]->src;
	$url = esc_url_raw( ( '/' === $src[0] ? 'https://exemple.test' : '' ) . $src ) . '?ver=1';
	return array( 'id' => $handle, 'src' => $url, 'etiqueta' => '<script src="' . $url . '" id="' . $handle . '-js"></script>' );
};
$pagina = array();
foreach ( array( 'wp-react-refresh-runtime', 'wp-react-refresh-entry', 'tema', 'react', 'react-dom', 'react-jsx-runtime' ) as $handle ) {
	if ( isset( wp_scripts()->registered[ $handle ] ) && ( 'trossejat' !== $variant || 'tema' === $handle ) ) {
		$pagina[] = $imprimix( $handle );
	}
}
$pagina[] = array( 'id' => 'socdepoble-before', 'codi' => $en_linia, 'etiqueta' => $etiqueta_l );
$pagina[] = array( 'id' => SOCDEPOBLE_ENXUFE_HANDLE, 'src' => $src, 'etiqueta' => $etiqueta );

/* Les excloses es queden al seu lloc; la resta va al combinat, al final. */
$ordre = static function ( $exclou ) use ( $pagina ) {
	$ordre    = array();
	$combinat = array();
	foreach ( $pagina as $item ) {
		if ( $exclou( $item ) ) {
			$ordre[] = $item['id'];
		} else {
			$combinat[] = $item['id'];
		}
	}
	if ( $combinat ) {
		$ordre[] = 'combinat:' . implode( '+', $combinat );
	}
	return $ordre;
};

$conte = static function ( $text, $patrons ) {
	foreach ( (array) $patrons as $patro ) {
		if ( is_string( $patro ) && '' !== $patro && false !== strpos( $text, $patro ) ) {
			return true;
		}
	}
	return false;
};

/* SiteGround Speed Optimizer. */
$sgo_min  = apply_filters( 'sgo_js_minify_exclude', array( 'jquery-core' ) );
$sgo_comb = apply_filters( 'sgo_javascript_combine_exclude', array( 'jquery' ) );
$sgo_inl  = apply_filters( 'sgo_javascript_combine_excluded_inline_content', array( 'document.write' ) );

/* Autoptimize, en les dues formes que accepta read(). */
$ao_dontmove = static function ( $exclou ) {
	if ( is_array( $exclou ) ) {
		foreach ( array_keys( $exclou, 'remove' ) as $clau ) {
			unset( $exclou[ $clau ] );
		}
		return array_keys( $exclou );
	}
	return array_filter( array_map( 'trim', explode( ',', $exclou ) ) );
};
$ao_cadena = $ao_dontmove( apply_filters( 'autoptimize_filter_js_exclude', 'wp-includes/js/dist/, wp-includes/js/tinymce/, js/jquery/jquery.js, js/jquery/jquery.min.js', '' ) );
$ao_array  = $ao_dontmove( apply_filters( 'autoptimize_filter_js_exclude', array( 'js/jquery/jquery.js' => '', 'adeu.js' => 'remove' ), '' ) );
$ao_minif  = apply_filters( 'autoptimize_filter_js_consider_minified', false );

/* WP Rocket. */
$rocket = (array) apply_filters( 'rocket_exclude_js', array( '/wp-includes/js/dist/i18n.min.js' ) );
foreach ( $rocket as $i => $fitxer ) {
	$rocket[ $i ] = str_replace( '#', '\#', $fitxer );
}
$rocket_patro = '#(' . implode( '|', $rocket ) . ')#';
$rocket_inl   = apply_filters( 'rocket_excluded_inline_js_content', array() );

/* LiteSpeed Cache. */
$litespeed = apply_filters( 'litespeed_optimize_js_excludes', array( 'jquery.js' ) );

echo json_encode(
	array(
		'siteground' => array(
			'minifica_bundle'   => ! in_array( SOCDEPOBLE_ENXUFE_HANDLE, $sgo_min, true ),
			'combina_bundle'    => ! in_array( SOCDEPOBLE_ENXUFE_HANDLE, $sgo_comb, true ),
			'combina_en_linia'  => ! $conte( $en_linia, $sgo_inl ),
			'conserva_els_seus' => in_array( 'jquery-core', $sgo_min, true ) && in_array( 'jquery', $sgo_comb, true ) && in_array( 'document.write', $sgo_inl, true ),
		),
		'autoptimize' => array(
			'combina_bundle'    => ! $conte( $etiqueta, $ao_cadena ) || ! $conte( $etiqueta, $ao_array ),
			'combina_en_linia'  => ! $conte( $etiqueta_l, $ao_cadena ) || ! $conte( $etiqueta_l, $ao_array ),
			'minifica_bundle'   => false === $ao_minif || str_replace( $ao_minif, '', $disc ) === $disc,
			'conserva_els_seus' => in_array( 'js/jquery/jquery.js', $ao_cadena, true ) && in_array( 'js/jquery/jquery.js', $ao_array, true ) && ! in_array( 'adeu.js', $ao_array, true ),
		),
		'rocket' => array(
			'combina_bundle'    => 1 !== preg_match( $rocket_patro, wp_parse_url( $src, PHP_URL_PATH ) ),
			'combina_trossos'   => 1 !== preg_match( $rocket_patro, $tros ),
			'exclou_un_altre'   => 1 === preg_match( $rocket_patro, $alie ),
			'combina_en_linia'  => ! $conte( $en_linia, $rocket_inl ),
			'conserva_els_seus' => in_array( '/wp-includes/js/dist/i18n.min.js', $rocket, true ),
		),
		'litespeed' => array(
			'combina_bundle'    => ! $conte( $src, $litespeed ),
			'combina_en_linia'  => ! $conte( $en_linia, $litespeed ),
			'conserva_els_seus' => in_array( 'jquery.js', $litespeed, true ),
		),
		'ordre' => array(
			'siteground'         => $ordre( static function ( $item ) use ( $sgo_comb, $sgo_inl, $conte ) {
				return isset( $item['src'] ) ? in_array( $item['id'], $sgo_comb, true ) : $conte( $item['codi'], $sgo_inl );
			} ),
			'autoptimize_cadena' => $ordre( static function ( $item ) use ( $ao_cadena, $conte ) {
				return $conte( $item['etiqueta'], $ao_cadena );
			} ),
			'autoptimize_array'  => $ordre( static function ( $item ) use ( $ao_array, $conte ) {
				return $conte( $item['etiqueta'], $ao_array );
			} ),
			'rocket'             => $ordre( static function ( $item ) use ( $rocket_patro, $rocket_inl, $conte ) {
				return isset( $item['src'] ) ? 1 === preg_match( $rocket_patro, wp_parse_url( $item['src'], PHP_URL_PATH ) ) : $conte( $item['codi'], $rocket_inl );
			} ),
			'litespeed'          => $ordre( static function ( $item ) use ( $litespeed, $conte ) {
				return $conte( $item['src'] ?? $item['codi'], $litespeed );
			} ),
		),
		/* SiteGround minifica a part (i reanomena) tot el que no és .min.js ni és a la llista. */
		'sgo_minifica' => array_values( array_filter( array_keys( wp_scripts()->registered ), static function ( $handle ) use ( $sgo_min ) {
			return 'tema' !== $handle && false === stripos( wp_scripts()->registered[ $handle ]->src, '.min.js' ) && ! in_array( $handle, $sgo_min, true );
		} ) ),
	)
);
