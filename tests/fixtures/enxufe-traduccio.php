<?php
/** PHP real, SQL SQLite i dobles de les fronteres WordPress/DeepL/Apertium/LibreTranslate. Cap xarxa. */
error_reporting( E_ALL );
set_error_handler( static function ( $nivell, $missatge, $fitxer, $linia ) { throw new ErrorException( $missatge, 0, $nivell, $fitxer, $linia ); } );
define( 'ABSPATH', __DIR__ . '/' );
define( 'DAY_IN_SECONDS', 86400 );
$cas = json_decode( stream_get_contents( STDIN ), true, 512, JSON_THROW_ON_ERROR );
foreach ( $cas['constants'] ?? array() as $k => $v ) { define( $k, $v ); }
putenv( 'DEEPL_API_KEY=' . ( $cas['key'] ?? 'fixture-secret:fx' ) );
$_SERVER['REMOTE_ADDR'] = '192.0.2.1';
$traces = array();
$transients = array();
$routes = array();
$respostes = array();
$ara = array();

class WP_Error {
	public $code; public $message; public $data;
	function __construct( $code, $message, $data = array() ) { $this->code = $code; $this->message = $message; $this->data = $data; }
}
class WP_REST_Response {
	public $data; public $status; public $headers;
	function __construct( $data, $status = 200, $headers = array() ) { $this->data = $data; $this->status = $status; $this->headers = $headers; }
}
class SDP_Request {
	public $body; public $headers; public $params;
	function __construct( $pas ) { $this->body = $pas['raw'] ?? json_encode( $pas['body'] ?? array( 'textos' => array( 'Bon dia' ), 'desti' => 'ES', 'origen' => 'CA', 'format' => 'text' ), JSON_UNESCAPED_UNICODE ); $this->params = $pas['params'] ?? array(); $this->headers = array_merge( array( 'content-type' => 'application/json', 'origin' => 'https://host.example', 'x-wp-nonce' => 'validnonce' ), $pas['headers'] ?? array() ); }
	function get_header( $name ) { return $this->headers[ $name ] ?? null; }
	function get_body() { return $this->body; }
	function get_param( $key ) { return $this->params[ $key ] ?? null; }
	function is_json_content_type() { return (bool) preg_match( '~^application/(?:[a-z0-9.+-]+\+)?json(?:;|$)~i', $this->get_header( 'content-type' ) ); }
	function get_json_params() { return json_decode( $this->body, true ); }
}
class SDP_DB {
	public $options = 'options'; public $db;
	function __construct() { $this->db = new PDO( 'sqlite::memory:' ); $this->db->setAttribute( PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION ); $this->db->exec( 'CREATE TABLE options (option_name TEXT PRIMARY KEY, option_value TEXT, autoload TEXT)' ); }
	function prepare( $sql, ...$args ) { foreach ( $args as $v ) { $sql = preg_replace_callback( '/%s/', fn() => $this->db->quote( (string) $v ), $sql, 1 ); } return $sql; }
	function query( $sql ) {
		if ( ! empty( $GLOBALS['ara']['failSql'] ) && 0 === strpos( $sql, 'UPDATE' ) ) { return false; }
		$sql = str_replace( 'INSERT IGNORE INTO', 'INSERT OR IGNORE INTO', $sql );
		$afectades = $this->db->exec( $sql );
		/* v1.2.29 · Costura final (G5-R1-m1, Mestre 261130_1257) · `concurrent`: just
		   després que esta petició prenga el seu primer pany de text (ja ha passat la
		   fase 'peticio' i encara no té el pany de pressupost), una altra petició de la
		   mateixa IP fa tot el recorregut. És la cursa que tanca 'verifica_caracters'.
		   La resposta de la concurrent ix a `nested`. */
		if ( 1 === $afectades && ! empty( $GLOBALS['ara']['concurrent'] ) && 0 === strpos( $sql, 'INSERT OR IGNORE INTO' ) && false !== strpos( $sql, "'sdp_tr_lock_" ) ) {
			$concurrent = $GLOBALS['ara']['concurrent'];
			$GLOBALS['ara']['concurrent'] = null;
			$GLOBALS['nested'] = socdepoble_enxufe_traduir( new SDP_Request( $concurrent ) );
		}
		return $afectades;
	}
	function get_var( $sql ) { $v = $this->db->query( $sql )->fetchColumn(); return false === $v ? null : $v; }
}
$wpdb = new SDP_DB();
function add_option( $k, $v, $old = '', $autoload = false ) { global $wpdb; return 1 === $wpdb->query( $wpdb->prepare( 'INSERT INTO options (option_name, option_value) VALUES (%s,%s) ON CONFLICT(option_name) DO UPDATE SET option_value=excluded.option_value', $k, $v ) ); }
function wp_cache_delete( $k, $group ) {}
function wp_generate_uuid4() { return bin2hex( random_bytes( 16 ) ); }
function __( $text, $domain ) { return $text; }
function wp_verify_nonce( $nonce, $action ) { return 'validnonce' === $nonce && 'wp_rest' === $action ? 1 : false; }
function get_current_user_id() { return $GLOBALS['ara']['user_id'] ?? 0; }
function wp_salt( $type ) { return 'test-salt-only'; }
function wp_unslash( $text ) { return stripslashes( $text ); }
function wp_json_encode( $v, $flags = 0 ) { return json_encode( $v, $flags ); }
function wp_parse_url( $v ) { return parse_url( $v ); }
function home_url() { return 'https://host.example/subdirectory'; }
function rest_url( $path = '' ) { return 'https://host.example/subdirectory/wp-json/' . $path; }
function is_wp_error( $v ) { return $v instanceof WP_Error; }
function add_action( $hook, $callback ) { if ( 'rest_api_init' === $hook ) { $callback(); } }
function add_filter( $hook, $callback, $priority = 10, $accepted_args = 1 ) { /* El filtre REST es prova amb resposta real en enxufe-tellado-r32-29.php. */ }
function register_rest_route( $namespace, $route, $opts ) { $GLOBALS['routes'][ $namespace . $route ] = $opts; }
function get_transient( $k ) {
	$v = $GLOBALS['transients'][ $k ]['value'] ?? false;
	// WordPress sense cache extern torna escalars de la BD com a cadenes.
	return false === $v || is_array( $v ) ? $v : (string) $v;
}
function set_transient( $k, $v, $ttl ) { if ( ! empty( $GLOBALS['ara']['failTransient'] ) ) return false; $GLOBALS['transients'][ $k ] = array( 'value' => $v, 'ttl' => $ttl ); return true; }
function wp_remote_retrieve_response_code( $r ) { return $r['status']; }
function wp_remote_retrieve_body( $r ) { return $r['body']; }
/* Dobles dels tres proveïdors: DeepL (JSON, clau a la capçalera), Apertium
   (formulari, una crida per text, «spa:text») i l'extrem compatible amb
   LibreTranslate (JSON, clau opcional al cos, «de:text»). Cap traça porta
   cap clau. `fail` falla un extrem concret ('transport' o un estat HTTP) i
   `cost` gasta segons simulats del termini de la petició en cada crida.
   v1.2.19 · Gauntlet R1 (L2-01) · `retryAfter` posa la capçalera Retry-After
   a la resposta d'un extrem concret. */
function wp_remote_post( $url, $args ) {
	$body = is_array( $args['body'] ) ? $args['body'] : json_decode( $args['body'], true );
	$trace = $args;
	if ( isset( $args['headers']['Authorization'] ) ) {
		$trace['headers']['Authorization'] = explode( ' ', $args['headers']['Authorization'], 2 )[0] . ' <redactada>';
	}
	$trace['url'] = $url;
	$trace['body'] = $body;
	if ( isset( $body['api_key'] ) ) $trace['body']['api_key'] = '<redactada>';
	$GLOBALS['traces'][] = $trace;
	$pas = $GLOBALS['ara'];
	$_SERVER['REQUEST_TIME'] -= $pas['cost'] ?? 0;
	if ( ! empty( $pas['reentry'] ) ) {
		$GLOBALS['ara']['reentry'] = false;
		$GLOBALS['nested'] = socdepoble_enxufe_traduir( new SDP_Request( is_array( $pas['reentry'] ) ? $pas['reentry'] : array() ) );
	}
	$falla = $pas['fail'][ $url ] ?? null;
	if ( ! empty( $pas['transport'] ) || 'transport' === $falla ) return new WP_Error( 'transport', 'secret diagnostic fixture-secret:fx' );
	if ( isset( $body['langpair'] ) ) {
		$bona = array( 'responseData' => array( 'translatedText' => explode( '|', $body['langpair'] )[1] . ':' . $body['q'] ), 'responseDetails' => null, 'responseStatus' => 200 );
	} elseif ( isset( $body['target'] ) ) {
		$bona = array( 'translatedText' => array_map( fn( $t ) => $body['target'] . ':' . $t, $body['q'] ) );
	} else {
		$bona = array( 'translations' => array_map( fn( $t ) => array( 'text' => $body['target_lang'] . ':' . $t, 'detected_source_language' => 'CA' ), $body['text'] ) );
	}
	$capcaleres = isset( $pas['retryAfter'][ $url ] ) ? array( 'retry-after' => $pas['retryAfter'][ $url ] ) : array();
	return array( 'status' => is_int( $falla ) ? $falla : ( $pas['status'] ?? 200 ), 'headers' => $capcaleres, 'body' => $pas['upstreamRaw'] ?? json_encode( $pas['upstream'] ?? $bona ) );
}
require $argv[1];
foreach ( $cas['steps'] ?? array( array() ) as $ara ) {
	if ( array_key_exists( 'remote_addr', $ara ) && null === $ara['remote_addr'] ) {
		unset( $_SERVER['REMOTE_ADDR'] );
	} else {
		$_SERVER['REMOTE_ADDR'] = $ara['remote_addr'] ?? '192.0.2.1';
	}
	if ( isset( $ara['key'] ) ) putenv( 'DEEPL_API_KEY=' . $ara['key'] );
	// Cada pas és una petició HTTP nova; `elapsed` simula el temps ja gastat.
	$_SERVER['REQUEST_TIME'] = time() - ( $ara['elapsed'] ?? 0 );
	if ( ! empty( $ara['evict'] ) ) $transients = array();
	if ( ! empty( $ara['clearPauses'] ) ) {
		foreach ( array_keys( $transients ) as $tk ) {
			if ( 0 === strpos( $tk, 'sdp_tr_pause_' ) ) unset( $transients[ $tk ] );
		}
	}
	if ( ! empty( $ara['expireIpWindow'] ) ) {
		foreach ( $transients as $tk => &$tv ) {
			if ( 0 === strpos( $tk, 'sdp_tr_ip_' ) && is_array( $tv['value'] ) ) $tv['value']['fins'] = time() - 1;
		}
		unset( $tv );
	}
	if ( isset( $ara['seedIpDiari'] ) ) {
		$ck = 'sdp_tr_ip_' . hash_hmac( 'sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown', wp_salt( 'auth' ) );
		// v1.2.29 · Costura final (G5-R1-m1, Mestre 261130_1257) · `seedIpFinsTrasMitjanit`: la
		// finestra sembrada acaba N s després de la pròxima mitjanit UTC. En producció només ho
		// deixa una petició dels últims 10 minuts del dia; així la branca es prova a qualsevol hora.
		$t = time();
		$fins = isset( $ara['seedIpFinsTrasMitjanit'] ) ? $t - $t % DAY_IN_SECONDS + DAY_IN_SECONDS + (int) $ara['seedIpFinsTrasMitjanit'] : $t + 600;
		$transients[ $ck ] = array( 'value' => array( 'fins' => $fins, 'peticions' => 1, 'caracters' => 0, 'dia' => gmdate( 'Y-m-d', $t ), 'diari' => (int) $ara['seedIpDiari'] ), 'ttl' => 600 );
	}
	if ( isset( $ara['budget'] ) ) {
		$wpdb->query( 'DELETE FROM options WHERE option_name = \'sdp_traduccio_pressupost\'' );
		add_option( 'sdp_traduccio_pressupost', json_encode( $ara['budget'] ) );
	}
	if ( isset( $ara['lock'] ) ) add_option( 'sdp_traduccio_lock', $ara['lock'] );
	$respostes[] = socdepoble_enxufe_traduir( new SDP_Request( $ara ) );
}
$budget = $wpdb->get_var( "SELECT option_value FROM options WHERE option_name = 'sdp_traduccio_pressupost'" );
$lock = $wpdb->get_var( "SELECT option_value FROM options WHERE option_name = 'sdp_traduccio_lock'" );
// TC3.1 (261030) · Els destins que el servidor declara (traductor-llengues de marcatge.php), amb la configuració final.
$destins = function_exists( 'socdepoble_enxufe_traduccio_destins' ) ? socdepoble_enxufe_traduccio_destins() : null;
echo json_encode( array( 'responses' => $respostes, 'calls' => $traces, 'cache' => $transients, 'routes' => $routes, 'budget' => json_decode( $budget ?? 'null', true ), 'lock' => $lock, 'nested' => $GLOBALS['nested'] ?? null, 'destins' => $destins ), JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR );
