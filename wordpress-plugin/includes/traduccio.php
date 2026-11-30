<?php
/**
 * Adaptador públic de traducció. Les claus i el pressupost viuen al servidor.
 * Proveïdors (IDEA-31, ordre del Mestre 261029; cicle 2 del Gauntlet, 261030):
 * DeepL si hi ha DEEPL_API_KEY, per a totes les llengües (també GL i EU);
 * sense clau, Apertium (programari lliure) per a ES, EN-GB, FR i GL, i per a
 * DE i EU l'extrem compatible amb LibreTranslate de SDP_TRADUCCIO_URL. Cap Google.
 * El text no es registra; el transient només conserva la traducció 7 dies.
 * @package SocDePobleEnxufe
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/secrets-wp72.php';
require_once __DIR__ . '/http-perimetre.php';

/** La clau de DeepL amb la precedència única de secrets-wp72.php: la constant
 *  de wp-config.php mana si està definida (buida o amb un salt de línia
 *  desactiva DeepL, com sempre), després la variable d'entorn del procés PHP
 *  (getenv protegida: un allotjament la pot posar a disable_functions i en
 *  PHP 8 cridar-la llançaria Error a cada pàgina amb l'App) i, en tercer lloc,
 *  una Secrets API xifrada compatible, si està disponible (IDEA-264). */
function socdepoble_enxufe_deepl_clau() {
	return socdepoble_enxufe_llig_clau( 'deepl' );
}

/** Nom públic del motor actiu per a diagnòstic MCP i Salut, sense cap clau. */
function socdepoble_enxufe_traduccio_proveidor_actiu() {
	$clau = socdepoble_enxufe_deepl_clau();
	$te_deepl = '' !== $clau;
	if ( function_exists( 'wp_secrets_memzero' ) ) {
		wp_secrets_memzero( $clau );
	}
	if ( $te_deepl ) {
		return 'deepl';
	}
	if ( '' !== socdepoble_enxufe_traduccio_url( 'SDP_TRADUCCIO_URL' ) ) {
		return 'motor_propi';
	}
	return 'apertium';
}

function socdepoble_enxufe_traduccio_error( $codi, $estat, $retry_after = 0 ) {
	// Codis estables per a la UI; mai el cos ni les credencials del proveïdor.
	$missatges = array(
		'limit' => __( 'Translation limit reached. Try again later.', 'socdepoble' ),
		'sense_clau' => __( 'Translation is not configured on this server.', 'socdepoble' ),
		'ocupada' => __( 'Translation is busy. Try again shortly.', 'socdepoble' ),
		'proveidor' => __( 'The translation provider is unavailable. Try again later.', 'socdepoble' ),
	);
	$missatge = $missatges[ $codi ] ?? __( 'The translation request could not be accepted.', 'socdepoble' );
	$data = array( 'status' => $estat );
	if ( $retry_after > 0 ) {
		$data['retry_after'] = max( 1, min( 86400, (int) $retry_after ) );
	}
	return new WP_Error( 'sdp_traduccio_' . $codi, $missatge, $data );
}

/** Només la nostra ruta: el WP_Error ja s'ha convertit en resposta REST. */
function socdepoble_enxufe_traduccio_capcaleres_pausa( $resposta, $servidor, $peticio ) {
	if ( '/socdepoble/v1/traduir' !== $peticio->get_route() || ! ( $resposta instanceof WP_REST_Response ) || 503 !== $resposta->get_status() ) {
		return $resposta;
	}
	$data = $resposta->get_data();
	if ( is_array( $data ) && is_string( $data['code'] ?? null ) && 0 === strpos( $data['code'], 'sdp_traduccio_' ) && isset( $data['data']['retry_after'] ) ) {
		$resposta->header( 'Retry-After', (string) max( 1, min( 86400, (int) $data['data']['retry_after'] ) ) );
		$resposta->header( 'Cache-Control', 'no-store' );
	}
	return $resposta;
}
add_filter( 'rest_post_dispatch', 'socdepoble_enxufe_traduccio_capcaleres_pausa', 10, 3 );

function socdepoble_enxufe_traduccio_origen( $url ) {
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}
	$scheme = strtolower( $parts['scheme'] );
	if ( ! in_array( $scheme, array( 'https', 'http' ), true ) ) {
		return '';
	}
	return $scheme . '://' . strtolower( $parts['host'] ) . ':' . ( $parts['port'] ?? ( 'https' === $scheme ? 443 : 80 ) );
}

/** Públic amb nonce de la sessió WordPress; el nonce no substituïx les quotes. */
function socdepoble_enxufe_traduccio_permis( $request ) {
	$origen = $request->get_header( 'origin' );
	$parts = is_string( $origen ) ? wp_parse_url( $origen ) : false;
	if ( ! is_array( $parts ) || isset( $parts['path'] ) || isset( $parts['query'] ) || isset( $parts['fragment'] ) || ! in_array( socdepoble_enxufe_traduccio_origen( $origen ), array( socdepoble_enxufe_traduccio_origen( home_url() ), socdepoble_enxufe_traduccio_origen( rest_url() ) ), true ) ) {
		return socdepoble_enxufe_traduccio_error( 'origen', 403 );
	}
	if ( 'cross-site' === $request->get_header( 'sec-fetch-site' ) ) {
		return socdepoble_enxufe_traduccio_error( 'origen', 403 );
	}
	$capcalera = $request->get_header( 'x-wp-nonce' );
	$consulta = $request->get_param( '_wpnonce' );
	$nonce = null !== $consulta ? $consulta : $capcalera;
	if ( ! is_string( $nonce ) || 1 !== preg_match( '/^[a-zA-Z0-9]{10}$/D', $nonce ) || ( ! empty( $capcalera ) && $capcalera !== $nonce ) || false === wp_verify_nonce( $nonce, 'wp_rest' ) ) {
		return socdepoble_enxufe_traduccio_error( 'nonce', 403 );
	}
	if ( ! $request->is_json_content_type() ) {
		return socdepoble_enxufe_traduccio_error( 'json', 415 );
	}
	if ( strlen( $request->get_body() ) > 32768 ) {
		return socdepoble_enxufe_traduccio_error( 'mida', 413 );
	}
	return true;
}

/** URL https sense credencials ni blancs d'una constant de wp-config.php, o ''. */
function socdepoble_enxufe_traduccio_url( $nom ) {
	$url = defined( $nom ) ? constant( $nom ) : '';
	if ( ! is_string( $url ) || '' === $url || preg_match( '/[\s\x00-\x1F\x7F]/', $url ) ) {
		return '';
	}
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || 'https' !== strtolower( $parts['scheme'] ?? '' ) || empty( $parts['host'] ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}
	return $url;
}

/**
 * Apertium per destí: el parell i els extrems en ordre. Rèplica de
 * MOTORS_TRADUCCIO (src/data/traductorLliure.js), i una prova de contracte
 * (tooling/vite/traductor-contracte.test.mjs) llig este bloc com a text: els
 * URL hi van literals. Primer la beta i, si cau, l'extrem principal (G10). El
 * gallec només a la beta: l'extrem principal no té cat|glg i torna 400 «That
 * pair is not installed» (provat el 30-10-2026), que no canvia d'extrem.
 */
function socdepoble_enxufe_traduccio_apertium_motors() {
	return array(
		'ES' => array( 'cat|spa', array( 'https://beta.apertium.org/apy/translate', 'https://apertium.org/apy/translate' ) ),
		'EN-GB' => array( 'cat|eng', array( 'https://beta.apertium.org/apy/translate', 'https://apertium.org/apy/translate' ) ),
		'FR' => array( 'cat|fra', array( 'https://beta.apertium.org/apy/translate', 'https://apertium.org/apy/translate' ) ),
		'GL' => array( 'cat|glg', array( 'https://beta.apertium.org/apy/translate' ) ),
	);
}

/**
 * El proveïdor de la petició, o l'error estable si el destí no en té cap.
 * Amb DEEPL_API_KEY, DeepL per a tot i amb l'empremta de sempre: les
 * traduccions ja guardades continuen valent. DeepL admet GL i EU com a
 * target_lang (documentació oficial, d'ús general des del 8-1-2026). Sense
 * clau, Apertium per a ES, EN-GB, FR i GL: SDP_TRADUCCIO_APERTIUM_URL, si és
 * vàlida, és l'únic extrem; si no, els de socdepoble_enxufe_traduccio_apertium_motors().
 * Apertium no té cap parell del català a l'alemany ni al basc: DE i EU van a
 * l'extrem compatible amb LibreTranslate de SDP_TRADUCCIO_URL (clau opcional
 * SDP_TRADUCCIO_URL_CLAU). Sense extrem, sdp_traduccio_sense_clau (503) i cap
 * crida: és el codi que el client ja diu «no disponible»
 * (useTraduccioPagina.js), i el missatge diu la veritat (D-3).
 * L'empremta separa cache i pausa per proveïdor; cap URL ni clau en clar.
 */
function socdepoble_enxufe_traduccio_proveidor( $desti ) {
	try {
		$clau = socdepoble_enxufe_deepl_clau();
		if ( '' !== $clau ) {
			return array( 'nom' => 'deepl', 'clau' => $clau, 'empremta' => hash_hmac( 'sha256', $clau, wp_salt( 'auth' ) ) );
		}
		$motors = socdepoble_enxufe_traduccio_apertium_motors();
		if ( isset( $motors[ $desti ] ) ) {
			$propi = socdepoble_enxufe_traduccio_url( 'SDP_TRADUCCIO_APERTIUM_URL' );
			return array(
				'nom' => 'apertium',
				'parell' => $motors[ $desti ][0],
				'extrems' => '' !== $propi ? array( $propi ) : $motors[ $desti ][1],
				'empremta' => hash_hmac( 'sha256', 'sdp-apertium-v1' . ( '' !== $propi ? '|' . $propi : '' ), wp_salt( 'auth' ) ),
			);
		}
		$url = socdepoble_enxufe_traduccio_url( 'SDP_TRADUCCIO_URL' );
		if ( '' === $url ) {
			return socdepoble_enxufe_traduccio_error( 'sense_clau', 503 );
		}
		$clau_neta = socdepoble_enxufe_llig_clau( 'traduccio_url' );
		return array(
			'nom' => 'lliure',
			'url' => $url,
			'clau' => $clau_neta,
			'empremta' => hash_hmac(
				'sha256',
				'sdp-lliure-v1|' . $url . ( '' !== $clau_neta ? '|' . hash_hmac( 'sha256', $clau_neta, 'sdp-lliure-cred-v1' ) : '' ),
				wp_salt( 'auth' )
			),
		);
	} finally {
		if ( function_exists( 'wp_secrets_memzero' ) ) {
			wp_secrets_memzero( $clau );
			if ( isset( $clau_neta ) ) {
				wp_secrets_memzero( $clau_neta );
			}
		}
	}
}

/**
 * Gauntlet 261030 (Fase 3, TC3.1) · Els destins que este servidor servix, en
 * l'ordre del menú del client, amb les MATEIXES branques que
 * socdepoble_enxufe_traduccio_proveidor(): amb DEEPL_API_KEY, els sis; sense,
 * els d'Apertium (ES, GL, EN-GB i FR) i, amb SDP_TRADUCCIO_URL, també EU i DE.
 * marcatge.php els declara a l'atribut traductor-llengues, i el client no
 * demana cap destí que no hi siga (cap 503 sdp_traduccio_sense_clau a la
 * consola). Cap crida de xarxa ni cap clau a l'eixida.
 *
 * @return string[] Codis de destí.
 */
function socdepoble_enxufe_traduccio_destins() {
	$ordre = array( 'ES', 'GL', 'EU', 'EN-GB', 'FR', 'DE' );
	$clau = socdepoble_enxufe_deepl_clau();
	$te_deepl = '' !== $clau;
	if ( function_exists( 'wp_secrets_memzero' ) ) {
		wp_secrets_memzero( $clau );
	}
	if ( $te_deepl ) {
		return $ordre;
	}
	$motors  = socdepoble_enxufe_traduccio_apertium_motors();
	$lliure  = '' !== socdepoble_enxufe_traduccio_url( 'SDP_TRADUCCIO_URL' );
	$destins = array();
	foreach ( $ordre as $desti ) {
		if ( isset( $motors[ $desti ] ) || $lliure ) {
			$destins[] = $desti;
		}
	}
	return $destins;
}

/**
 * Segons que queden dels 30 de la petició per als proveïdors lliures, des de
 * REQUEST_TIME (l'inici de la petició HTTP). Cada crida en té com a molt 12
 * (decisió del Mestre 261030 §2): una sola crida lenta no esgota la petició.
 */
function socdepoble_enxufe_traduccio_queda() {
	$ara = time();
	$inici = isset( $_SERVER['REQUEST_TIME'] ) ? (int) $_SERVER['REQUEST_TIME'] : $ara;
	return ( $inici > 0 && $inici <= $ara ? $inici : $ara ) + 30 - $ara;
}

/** Proveïdors lliures: l'agent honest del Mas, sense redireccions ni respostes grans. */
function socdepoble_enxufe_traduccio_peticio( $queda, $tipus, $cos ) {
	return array(
		'timeout' => $queda < 12 ? $queda : 12,
		'redirection' => 0,
		'limit_response_size' => 131072,
		'user-agent' => 'SocDePoble-Translation/1.1',
		'headers' => array( 'Content-Type' => $tipus ),
		'body' => $cos,
	);
}

/**
 * Null si la resposta és un 200. 403, 429 i 456 (la quota de DeepL) obrin la
 * pausa curta del proveïdor (cap reintent automàtic). Un termini o un error de
 * transport puntual és un 502 sense pausa (decisió del Mestre 261030 §2): la
 * petició següent torna a provar. Qualsevol altre estat, 502.
 */
function socdepoble_enxufe_traduccio_fallada( $resposta, $pausa ) {
	if ( is_wp_error( $resposta ) ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
	}
	$status = wp_remote_retrieve_response_code( $resposta );
	if ( 503 === $status ) {
		$retry = socdepoble_enxufe_retry_after( $resposta['headers']['retry-after'] ?? '' );
		if ( $retry ) {
			set_transient( $pausa, array( 'status' => 503, 'fins' => time() + $retry ), $retry );
			return socdepoble_enxufe_traduccio_error( 'proveidor', 503, $retry );
		}
	}
	if ( 403 === $status || 429 === $status || 456 === $status ) {
		set_transient( $pausa, $status, 60 );
		if ( 403 === $status ) {
			return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
		}
		return socdepoble_enxufe_traduccio_error( 'limit', 429 );
	}
	if ( 200 !== $status ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
	}
	return null;
}

/** DeepL, com sempre: un lot amb la clau a la capçalera i 15 s. */
function socdepoble_enxufe_traduccio_deepl( $clau, $pendents, $desti, $format, $pausa ) {
	$url = substr( $clau, -3 ) === ':fx' ? 'https://api-free.deepl.com/v2/translate' : 'https://api.deepl.com/v2/translate';
	$cos = array( 'text' => array_values( $pendents ), 'source_lang' => 'CA', 'target_lang' => $desti, 'preserve_formatting' => true );
	if ( 'html' === $format ) {
		$cos['tag_handling'] = 'html';
	}
	$peticio = array(
		'timeout' => 15,
		'redirection' => 0,
		'limit_response_size' => 131072,
		'user-agent' => 'SocDePoble-Translation/1.0',
		'headers' => array( 'Authorization' => 'DeepL-Auth-Key ' . $clau, 'Content-Type' => 'application/json' ),
		'body' => wp_json_encode( $cos ),
	);
	try {
		$resposta = wp_remote_post( $url, $peticio );
	} finally {
		if ( function_exists( 'wp_secrets_memzero' ) ) {
			wp_secrets_memzero( $clau );
			wp_secrets_memzero( $peticio['headers']['Authorization'] );
		}
	}
	$fallada = socdepoble_enxufe_traduccio_fallada( $resposta, $pausa );
	if ( $fallada ) {
		return $fallada;
	}
	$cos = json_decode( wp_remote_retrieve_body( $resposta ), true );
	$traduccions = is_array( $cos ) ? ( $cos['translations'] ?? null ) : null;
	if ( ! is_array( $traduccions ) || count( $traduccions ) !== count( $pendents ) || array_keys( $traduccions ) !== range( 0, count( $pendents ) - 1 ) ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
	}
	foreach ( $traduccions as $traduccio ) {
		if ( ! is_array( $traduccio ) || ! isset( $traduccio['text'] ) || ! is_string( $traduccio['text'] ) || '' === $traduccio['text'] ) {
			return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
		}
	}
	$traduits = array();
	foreach ( array_keys( $pendents ) as $i => $id ) {
		$traduits[ $id ] = $traduccions[ $i ]['text'];
		set_transient( $id, $traduits[ $id ], 7 * DAY_IN_SECONDS );
	}
	return $traduits;
}

/**
 * v1.2.19 · Gauntlet R1 (L2-01) · Nom de la pausa d'un sol extrem d'Apertium:
 * l'empremta del proveïdor i l'URL de l'extrem, amb HMAC (cap URL en clar).
 */
function socdepoble_enxufe_traduccio_pausa_extrem( $empremta, $url ) {
	return 'sdp_tr_pause_' . hash_hmac( 'sha256', $empremta . '|' . $url, wp_salt( 'auth' ) );
}

/**
 * v1.2.19 · Gauntlet R1 (L2-01) · Els extrems sense pausa de Retry-After, en
 * ordre, i els segons fins que el primer dels pausats torne a estar lliure.
 *
 * @return array [ string[] extrems lliures, int segons d'espera o 0 ].
 */
function socdepoble_enxufe_traduccio_extrems_lliures( $extrems, $empremta ) {
	$lliures = array();
	$espera = 0;
	foreach ( $extrems as $url ) {
		$estat = get_transient( socdepoble_enxufe_traduccio_pausa_extrem( $empremta, $url ) );
		$queda = is_array( $estat ) ? (int) ( $estat['fins'] ?? 0 ) - time() : 0;
		if ( $queda > 0 ) {
			$espera = $espera > 0 ? min( $espera, $queda ) : $queda;
		} else {
			$lliures[] = $url;
		}
	}
	return array( $lliures, $espera );
}

/**
 * Apertium: una crida per text (l'APy només traduïx l'últim q d'una crida amb
 * diversos), i cada traducció es guarda en arribar: un reintent continua on
 * s'havia quedat. Si un extrem falla per transport o 5xx i n'hi ha un altre,
 * la resta de la petició va al següent. Un 503 amb Retry-After pausa només
 * l'extrem que l'envia (G10: també és un 5xx): si en queda un altre, la resta
 * va al següent; si no, 503 amb l'espera més curta. Passats els 30 s, 502 amb
 * el que ja s'haja guardat. El format sempre és explícit (C6): l'APy, sense
 * format, desformata el text pla com a HTML.
 */
function socdepoble_enxufe_traduccio_apertium( $proveidor, $pendents, $format, $pausa ) {
	// v1.2.19 · Gauntlet R1 (L2-01) · Els extrems en pausa no es criden.
	list( $extrems, $espera ) = socdepoble_enxufe_traduccio_extrems_lliures( $proveidor['extrems'], $proveidor['empremta'] );
	if ( ! $extrems ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 503, $espera );
	}
	$extrem = 0;
	$traduits = array();
	foreach ( $pendents as $id => $text ) {
		$cos = array( 'langpair' => $proveidor['parell'], 'q' => $text, 'markUnknown' => 'no', 'format' => 'html' === $format ? 'html' : 'txt' );
		while ( true ) {
			$queda = socdepoble_enxufe_traduccio_queda();
			if ( $queda < 1 ) {
				return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
			}
			$resposta = wp_remote_post( $extrems[ $extrem ], socdepoble_enxufe_traduccio_peticio( $queda, 'application/x-www-form-urlencoded; charset=UTF-8', $cos ) );
			$retry = ! is_wp_error( $resposta ) && 503 === wp_remote_retrieve_response_code( $resposta ) ? socdepoble_enxufe_retry_after( $resposta['headers']['retry-after'] ?? '' ) : 0;
			if ( $retry ) {
				// v1.2.19 · Gauntlet R1 (L2-01) · La pausa és d'este extrem, mai de tot Apertium (cap pausa compartida).
				set_transient( socdepoble_enxufe_traduccio_pausa_extrem( $proveidor['empremta'], $extrems[ $extrem ] ), array( 'status' => 503, 'fins' => time() + $retry ), $retry );
				if ( ! isset( $extrems[ $extrem + 1 ] ) ) {
					list( , $espera ) = socdepoble_enxufe_traduccio_extrems_lliures( $proveidor['extrems'], $proveidor['empremta'] );
					return socdepoble_enxufe_traduccio_error( 'proveidor', 503, $espera > 0 ? min( $espera, $retry ) : $retry );
				}
				++$extrem;
				continue;
			}
			$caigut = is_wp_error( $resposta ) || wp_remote_retrieve_response_code( $resposta ) >= 500;
			if ( ! $caigut || ! isset( $extrems[ $extrem + 1 ] ) ) {
				break;
			}
			++$extrem;
		}
		$fallada = socdepoble_enxufe_traduccio_fallada( $resposta, $pausa );
		if ( $fallada ) {
			return $fallada;
		}
		$json = json_decode( wp_remote_retrieve_body( $resposta ), true );
		$dades = is_array( $json ) && 200 === ( $json['responseStatus'] ?? null ) && is_array( $json['responseData'] ?? null ) ? $json['responseData'] : array();
		if ( ! isset( $dades['translatedText'] ) || ! is_string( $dades['translatedText'] ) || '' === $dades['translatedText'] ) {
			return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
		}
		$traduits[ $id ] = $dades['translatedText'];
		set_transient( $id, $traduits[ $id ], 7 * DAY_IN_SECONDS );
	}
	return $traduits;
}

/**
 * DE i EU sense DeepL: l'extrem compatible amb LibreTranslate, un lot, amb el
 * `target` del destí (G3: mai un codi fix). La clau va al cos de la crida i
 * mai a la resposta, a la cache ni a cap registre.
 */
function socdepoble_enxufe_traduccio_lliure( $proveidor, $pendents, $desti, $format, $pausa ) {
	$codis = array( 'ES' => 'es', 'EN-GB' => 'en', 'FR' => 'fr', 'DE' => 'de', 'GL' => 'gl', 'EU' => 'eu' );
	if ( ! isset( $codis[ $desti ] ) ) {
		return socdepoble_enxufe_traduccio_error( 'sense_clau', 503 );
	}
	$queda = socdepoble_enxufe_traduccio_queda();
	if ( $queda < 1 ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
	}
	$cos = array( 'q' => array_values( $pendents ), 'source' => 'ca', 'target' => $codis[ $desti ], 'format' => $format );
	if ( '' !== $proveidor['clau'] ) {
		$cos['api_key'] = $proveidor['clau'];
	}
	$peticio = socdepoble_enxufe_traduccio_peticio( $queda, 'application/json', wp_json_encode( $cos ) );
	try {
		$resposta = wp_remote_post( $proveidor['url'], $peticio );
	} finally {
		if ( function_exists( 'wp_secrets_memzero' ) ) {
			wp_secrets_memzero( $proveidor['clau'] );
			if ( isset( $cos['api_key'] ) ) {
				wp_secrets_memzero( $cos['api_key'] );
			}
			wp_secrets_memzero( $peticio['body'] );
		}
	}
	$fallada = socdepoble_enxufe_traduccio_fallada( $resposta, $pausa );
	if ( $fallada ) {
		return $fallada;
	}
	$json = json_decode( wp_remote_retrieve_body( $resposta ), true );
	$traduccions = is_array( $json ) ? ( $json['translatedText'] ?? null ) : null;
	if ( ! is_array( $traduccions ) || count( $traduccions ) !== count( $pendents ) || array_keys( $traduccions ) !== range( 0, count( $pendents ) - 1 ) ) {
		return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
	}
	foreach ( $traduccions as $traduccio ) {
		if ( ! is_string( $traduccio ) || '' === $traduccio ) {
			return socdepoble_enxufe_traduccio_error( 'proveidor', 502 );
		}
	}
	$traduits = array();
	foreach ( array_keys( $pendents ) as $i => $id ) {
		$traduits[ $id ] = $traduccions[ $i ];
		set_transient( $id, $traduits[ $id ], 7 * DAY_IN_SECONDS );
	}
	return $traduits;
}

/** Els límits 0 desactiven el consum. No s'accepten valors negatius ni no enters. */
function socdepoble_enxufe_traduccio_limit( $nom, $defecte ) {
	$valor = defined( $nom ) ? constant( $nom ) : $defecte;
	return is_int( $valor ) && $valor >= 0 ? $valor : 0;
}

/** Esborra només el nostre lock: un procés antic mai lleva el del següent. */
function socdepoble_enxufe_traduccio_allibera( $valor, $nom = 'sdp_traduccio_lock' ) {
	global $wpdb;
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name = %s AND option_value = %s", $nom, $valor ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- pany atòmic: només s'esborra el valor propi; la memòria cau es buida a la línia següent.
	wp_cache_delete( $nom, 'options' );
}

/** INSERT únic, sense l'upsert d'add_option ni dependència de notoptions. */
function socdepoble_enxufe_traduccio_insereix( $nom, $valor ) {
	global $wpdb;
	return $wpdb->query( $wpdb->prepare( // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- INSERT IGNORE atòmic, que add_option() no garantix.
		"INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'off')",
		$nom, $valor
	) );
}

function socdepoble_enxufe_traduccio_bloqueja( $nom = 'sdp_traduccio_lock' ) {
	global $wpdb;
	$valor = ( time() + 120 ) . ':' . wp_generate_uuid4();
	if ( 1 === socdepoble_enxufe_traduccio_insereix( $nom, $valor ) ) {
		return $valor;
	}
	$anterior = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $nom ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- lectura fresca del pany, sense memòria cau a propòsit.
	if ( is_string( $anterior ) && (int) $anterior < time() ) {
		socdepoble_enxufe_traduccio_allibera( $anterior, $nom );
		if ( 1 === socdepoble_enxufe_traduccio_insereix( $nom, $valor ) ) {
			return $valor;
		}
	}
	return false;
}

/**
 * Reserva durable dia/mes. CAS SQL evita superar el pressupost inclús si un
 * procés suspés reprén després de caducar el lock. Mai es reembossa una crida
 * fallida: un timeout pot haver sigut facturat. Cache eviction no reinicia quota.
 */
function socdepoble_enxufe_traduccio_reserva( $caracters ) {
	global $wpdb;
	if ( false === socdepoble_enxufe_traduccio_insereix( 'sdp_traduccio_pressupost', '{}' ) ) {
		return socdepoble_enxufe_traduccio_error( 'pressupost', 503 );
	}
	$abans = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", 'sdp_traduccio_pressupost' ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- lectura fresca per al CAS del pressupost.
	$estat = is_string( $abans ) ? json_decode( $abans, true ) : null;
	if ( ! is_array( $estat ) ) {
		return socdepoble_enxufe_traduccio_error( 'pressupost', 503 );
	}
	$dia = gmdate( 'Y-m-d' );
	$mes = gmdate( 'Y-m' );
	$diari = ( $estat['dia'] ?? '' ) === $dia ? (int) ( $estat['diari'] ?? 0 ) : 0;
	$mensual = ( $estat['mes'] ?? '' ) === $mes ? (int) ( $estat['mensual'] ?? 0 ) : 0;
	if ( $diari + $caracters > socdepoble_enxufe_traduccio_limit( 'SDP_TRADUCCIO_LIMIT_DIARI', 10000 ) || $mensual + $caracters > socdepoble_enxufe_traduccio_limit( 'SDP_TRADUCCIO_LIMIT_MENSUAL', 100000 ) ) {
		return socdepoble_enxufe_traduccio_error( 'limit', 429 );
	}
	$nou = wp_json_encode( array( 'dia' => $dia, 'mes' => $mes, 'diari' => $diari + $caracters, 'mensual' => $mensual + $caracters ) );
	$resultat = $wpdb->query( $wpdb->prepare( "UPDATE {$wpdb->options} SET option_value = %s WHERE option_name = %s AND option_value = %s", $nou, 'sdp_traduccio_pressupost', $abans ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- CAS atòmic del pressupost; la memòria cau es buida a la línia següent.
	wp_cache_delete( 'sdp_traduccio_pressupost', 'options' );
	return 1 === $resultat ? true : socdepoble_enxufe_traduccio_error( 'ocupada', 503 );
}

/** IP i usuari acumulen límits independents, sota el pany curt de pressupost.
 * La IP ve del socket, mai de capçaleres del client. Els transients només
 * desen comptadors sota HMAC; ni IP, id, text ni credencials en clar.
 * v1.2.29 · Costura final (Q4, Mestre 261130_1257) · Sostre diari per IP dins
 * del mateix transient sdp_tr_ip_<hex64>, que dura fins a mitjanit UTC. Fase
 * 'peticio': compta la petició i només precomprova caràcters. Les fases
 * 'verifica_caracters' i 'compromet_caracters' van sota el pany de pressupost,
 * al voltant de la reserva: una pausa 503 o un 429 global no cremen el saldo.
 */
function socdepoble_enxufe_traduccio_ritme( $facturables, $fase = 'peticio' ) {
	$adreca = isset( $_SERVER['REMOTE_ADDR'] ) && is_string( $_SERVER['REMOTE_ADDR'] )
		? filter_var( wp_unslash( $_SERVER['REMOTE_ADDR'] ), FILTER_VALIDATE_IP ) : false;
	$identitats = array( false === $adreca ? 'unknown' : $adreca );
	$usuari = get_current_user_id();
	if ( $usuari > 0 ) {
		$identitats[] = 'user:' . $usuari;
	}
	$ara = time();
	$dia = gmdate( 'Y-m-d', $ara );
	$limit_diari = socdepoble_enxufe_traduccio_limit( 'SDP_TRADUCCIO_LIMIT_DIARI', 10000 );
	$limit_ip_finestra = socdepoble_enxufe_traduccio_limit( 'SDP_TRADUCCIO_LIMIT_IP_CARACTERS', 10000 );
	$limit_ip_diari = socdepoble_enxufe_traduccio_limit(
		'SDP_TRADUCCIO_LIMIT_IP_DIARI',
		max( min( $limit_diari, 5000 ), intdiv( $limit_diari, 2 ) )
	);
	$comptadors = array();
	foreach ( $identitats as $identitat ) {
		$client = 'sdp_tr_ip_' . hash_hmac( 'sha256', $identitat, wp_salt( 'auth' ) );
		$guardat = get_transient( $client );
		$diari_usat = is_array( $guardat ) && ( $guardat['dia'] ?? '' ) === $dia ? (int) ( $guardat['diari'] ?? 0 ) : 0;
		if ( ! is_array( $guardat ) || (int) ( $guardat['fins'] ?? 0 ) <= $ara ) {
			$ritme = array( 'fins' => $ara + 600, 'peticions' => 0, 'caracters' => 0 );
		} else {
			$ritme = array(
				'fins' => (int) $guardat['fins'],
				'peticions' => (int) ( $guardat['peticions'] ?? 0 ),
				'caracters' => (int) ( $guardat['caracters'] ?? 0 ),
			);
		}
		if ( 'peticio' === $fase && $ritme['peticions'] >= 30 ) {
			return socdepoble_enxufe_traduccio_error( 'limit', 429 );
		}
		if ( 'compromet_caracters' !== $fase && $facturables > 0 && ( $ritme['caracters'] + $facturables > $limit_ip_finestra || $diari_usat + $facturables > $limit_ip_diari ) ) {
			return socdepoble_enxufe_traduccio_error( 'limit', 429 );
		}
		if ( 'verifica_caracters' === $fase ) {
			continue;
		}
		if ( 'peticio' === $fase ) {
			$ritme['peticions'] += 1;
			$ritme['dia'] = $dia;
			$ritme['diari'] = $diari_usat;
		} else {
			$ritme['caracters'] += $facturables;
			$ritme['dia'] = $dia;
			$ritme['diari'] = $diari_usat + $facturables;
		}
		$comptadors[ $client ] = $ritme;
	}
	if ( 'verifica_caracters' === $fase ) {
		return true;
	}
	$segons_fins_mitjanit_utc = DAY_IN_SECONDS - ( $ara % DAY_IN_SECONDS );
	foreach ( $comptadors as $client => $ritme ) {
		$ttl = min( DAY_IN_SECONDS, max( 1, $ritme['fins'] - $ara, $segons_fins_mitjanit_utc ) );
		if ( ! set_transient( $client, $ritme, $ttl ) ) {
			return socdepoble_enxufe_traduccio_error( 'pressupost', 503 );
		}
	}
	return true;
}

/** Cache per text i configuració; originals i clau no apareixen al nom. */
function socdepoble_enxufe_traduccio_cache( $text, $desti, $format, $empremta ) {
	return 'sdp_tr_' . hash_hmac( 'sha256', wp_json_encode( array( 2, 'CA', $desti, $format, $text, $empremta ) ), wp_salt( 'auth' ) );
}

function socdepoble_enxufe_traduccio_lot( $textos, $destinacio, $format, $empremta ) {
	$resultats = array();
	$pendents = array();
	foreach ( $textos as $text ) {
		$id = socdepoble_enxufe_traduccio_cache( $text, $destinacio, $format, $empremta );
		$guardat = get_transient( $id );
		if ( '' === trim( $text ) ) {
			$resultats[ $id ] = $text;
		} elseif ( is_string( $guardat ) && '' !== $guardat ) {
			$resultats[ $id ] = $guardat;
		} else {
			$pendents[ $id ] = $text;
		}
	}
	return array( $resultats, $pendents );
}

function socdepoble_enxufe_traduccio_resposta( $textos, $desti, $format, $empremta, $resultats, $cache ) {
	$traduccions = array();
	foreach ( $textos as $text ) {
		$traduccions[] = $resultats[ socdepoble_enxufe_traduccio_cache( $text, $desti, $format, $empremta ) ];
	}
	return new WP_REST_Response( array( 'traduccions' => $traduccions, 'origen' => 'CA', 'desti' => $desti, 'cache' => $cache ), 200, array( 'Cache-Control' => 'no-store' ) );
}

function socdepoble_enxufe_traduir( $request ) {
	try {
		$permis = socdepoble_enxufe_traduccio_permis( $request );
		if ( is_wp_error( $permis ) ) {
			return $permis;
		}
		$dades = $request->get_json_params();
		$cru = json_decode( $request->get_body() );
		if ( is_wp_error( $dades ) || ! is_array( $dades ) || ! is_object( $cru ) || ! isset( $cru->textos ) || ! is_array( $cru->textos ) || array_diff( array_keys( $dades ), array( 'textos', 'desti', 'origen', 'format' ) ) ) {
			return socdepoble_enxufe_traduccio_error( 'invalida', 400 );
		}
		$textos = $dades['textos'];
		$desti = $dades['desti'] ?? null;
		$format = $dades['format'] ?? null;
		if ( count( $textos ) < 1 || count( $textos ) > 50 || ! in_array( $desti, array( 'ES', 'EN-GB', 'FR', 'DE', 'GL', 'EU' ), true ) || 'CA' !== ( $dades['origen'] ?? null ) || ! in_array( $format, array( 'text', 'html' ), true ) ) {
			return socdepoble_enxufe_traduccio_error( 'invalida', 400 );
		}
		$caracters = 0;
		$bytes = 0;
		$te_text = false;
		foreach ( $textos as $text ) {
			if ( ! is_string( $text ) || 1 !== preg_match( '//u', $text ) ) {
				return socdepoble_enxufe_traduccio_error( 'invalida', 400 );
			}
			$caracters += preg_match_all( '/./us', $text );
			$bytes += strlen( $text );
			$te_text = $te_text || '' !== trim( $text );
		}
		if ( $bytes > 20000 || $caracters > 5000 ) {
			return socdepoble_enxufe_traduccio_error( 'mida', 413 );
		}
		if ( ! $te_text ) {
			return socdepoble_enxufe_traduccio_error( 'invalida', 400 );
		}
		$proveidor = socdepoble_enxufe_traduccio_proveidor( $desti );
		if ( is_wp_error( $proveidor ) ) {
			return $proveidor;
		}
		$empremta = $proveidor['empremta'];
		list( $resultats, $pendents ) = socdepoble_enxufe_traduccio_lot( $textos, $desti, $format, $empremta );
		// Comptem també els encerts de memòria cau. Només els textos nous
		// sumen caràcters facturables. El pany acaba abans de qualsevol I/O.
		$facturables = 0;
		foreach ( $pendents as $text ) {
			$facturables += preg_match_all( '/./us', $text );
		}
		$pany_ritme = socdepoble_enxufe_traduccio_bloqueja();
		if ( false === $pany_ritme ) {
			return socdepoble_enxufe_traduccio_error( 'ocupada', 503 );
		}
		try {
			$ritme = socdepoble_enxufe_traduccio_ritme( $facturables );
		} finally {
			socdepoble_enxufe_traduccio_allibera( $pany_ritme );
		}
		if ( is_wp_error( $ritme ) ) {
			return $ritme;
		}
		if ( ! $pendents ) {
			return socdepoble_enxufe_traduccio_resposta( $textos, $desti, $format, $empremta, $resultats, true );
		}
		$pausa = 'sdp_tr_pause_' . $empremta;
		$estat_pausa = get_transient( $pausa );
		if ( $estat_pausa ) {
			if ( is_array( $estat_pausa ) && 503 === ( $estat_pausa['status'] ?? null ) ) {
				return socdepoble_enxufe_traduccio_error( 'proveidor', 503, max( 1, (int) $estat_pausa['fins'] - time() ) );
			}
			return in_array( (int) $estat_pausa, array( 403, 502 ), true ) ? socdepoble_enxufe_traduccio_error( 'proveidor', 502 ) : socdepoble_enxufe_traduccio_error( 'limit', 429 );
		}
		if ( 'apertium' === $proveidor['nom'] ) {
			// v1.2.19 · Gauntlet R1 (L2-01) · Amb tots els extrems d'esta llengua en pausa, 503 sense crida, ritme ni pressupost.
			list( $lliures, $espera ) = socdepoble_enxufe_traduccio_extrems_lliures( $proveidor['extrems'], $empremta );
			if ( ! $lliures ) {
				return socdepoble_enxufe_traduccio_error( 'proveidor', 503, $espera );
			}
		}
		$locks = array();
		$pressupost = false;
		try {
			// Pany per text (sdp_tr_lock_<hash>): lots diferents poden traduir en
			// paral·lel mentre els textos encavalcats no es facturen dues vegades;
			// el pany global de pressupost ($pressupost) s'allibera abans de les
			// crides HTTP al proveïdor. Mai esperem amb panys presos.
			ksort( $pendents );
			foreach ( array_keys( $pendents ) as $id ) {
				$nom = 'sdp_tr_lock_' . substr( $id, 7 );
				$valor = socdepoble_enxufe_traduccio_bloqueja( $nom );
				if ( false === $valor ) {
					return socdepoble_enxufe_traduccio_error( 'ocupada', 503 );
				}
				$locks[ $nom ] = $valor;
			}
			// Relectura després d'adquirir el lock: un altre procés pot haver traduït.
			list( $resultats, $pendents ) = socdepoble_enxufe_traduccio_lot( $textos, $desti, $format, $empremta );
			if ( ! $pendents ) {
				return socdepoble_enxufe_traduccio_resposta( $textos, $desti, $format, $empremta, $resultats, true );
			}
			$pressupost = socdepoble_enxufe_traduccio_bloqueja();
			if ( false === $pressupost ) {
				return socdepoble_enxufe_traduccio_error( 'ocupada', 503 );
			}
			$facturables = 0;
			foreach ( $pendents as $text ) {
				$facturables += preg_match_all( '/./us', $text );
			}
			$ritme_caracters = socdepoble_enxufe_traduccio_ritme( $facturables, 'verifica_caracters' );
			if ( is_wp_error( $ritme_caracters ) ) {
				socdepoble_enxufe_traduccio_allibera( $pressupost );
				$pressupost = false;
				return $ritme_caracters;
			}
			$reserva = socdepoble_enxufe_traduccio_reserva( $facturables );
			if ( ! is_wp_error( $reserva ) ) {
				$reserva = socdepoble_enxufe_traduccio_ritme( $facturables, 'compromet_caracters' );
			}
			socdepoble_enxufe_traduccio_allibera( $pressupost );
			$pressupost = false;
			if ( is_wp_error( $reserva ) ) {
				return $reserva;
			}
			if ( 'apertium' === $proveidor['nom'] ) {
				$traduits = socdepoble_enxufe_traduccio_apertium( $proveidor, $pendents, $format, $pausa );
			} elseif ( 'lliure' === $proveidor['nom'] ) {
				$traduits = socdepoble_enxufe_traduccio_lliure( $proveidor, $pendents, $desti, $format, $pausa );
			} else {
				$traduits = socdepoble_enxufe_traduccio_deepl( $proveidor['clau'], $pendents, $desti, $format, $pausa );
			}
			if ( is_wp_error( $traduits ) ) {
				return $traduits;
			}
			foreach ( $traduits as $id => $traduccio ) {
				$resultats[ $id ] = $traduccio;
			}
			return socdepoble_enxufe_traduccio_resposta( $textos, $desti, $format, $empremta, $resultats, false );
		} finally {
			if ( false !== $pressupost ) {
				socdepoble_enxufe_traduccio_allibera( $pressupost );
			}
			foreach ( $locks as $nom => $valor ) {
				socdepoble_enxufe_traduccio_allibera( $valor, $nom );
			}
		}
	} finally {
		if ( function_exists( 'wp_secrets_memzero' ) && isset( $proveidor ) && is_array( $proveidor ) && isset( $proveidor['clau'] ) ) {
			wp_secrets_memzero( $proveidor['clau'] );
		}
	}
}

function socdepoble_enxufe_registra_traduccio() {
	register_rest_route( 'socdepoble/v1', '/traduir', array(
		'methods' => 'POST',
		'callback' => 'socdepoble_enxufe_traduir',
		'permission_callback' => 'socdepoble_enxufe_traduccio_permis',
	) );

}
add_action( 'rest_api_init', 'socdepoble_enxufe_registra_traduccio' );
