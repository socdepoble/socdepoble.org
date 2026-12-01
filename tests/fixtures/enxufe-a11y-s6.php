<?php
define('ABSPATH', __DIR__);
function add_action(...$a) {}
function home_url() { return 'https://socdepoble.org'; }
function wp_parse_url($u, $c = -1) { return parse_url($u, $c); }
require dirname(__DIR__, 2) . '/wordpress-plugin/includes/abilities-mcp.php';
$false_negative_cases = ['<img data-alt="fals">', '<img data-role="presentation" alt="">', '<img data-aria-hidden="true" alt="">'];
foreach ($false_negative_cases as $s) {
    $r = socdepoble_enxufe_analitza_html_a11y_privadesa($s);
    if ($r['imatges_sense_alt'] !== 1) { fwrite(STDERR, "S6-WP-ALT fals negatiu: $s\n"); exit(1); }
}
$samples = ['<img alt="hola">', '<img/>', '<imgfoo>', '<IMG alt="">', '<img<img>tail', '<img' . str_repeat('x', 100), 'à<img alt="">ç'];
mt_srand(601201);
$alphabet = ['<img', '<IMG', 'img', '>', '<', 'alt="', '"', ' ', '_', '/', '\n', 'à', '7', '='];
for ($n = 0; $n < 5000; $n++) {
    $s = '';
    for ($i = 0, $k = mt_rand(0, 40); $i < $k; $i++) $s .= $alphabet[mt_rand(0, count($alphabet) - 1)];
    $samples[] = $s;
}
if (!function_exists('socdepoble_enxufe_ability_etiquetes_img')) {
    fwrite(STDERR, "S6-WP-IMG: falta escàner lineal; queda preg_match_all quadràtic\n");
    exit(1);
}
foreach ($samples as $s) {
    preg_match_all('/<img\b[^>]*>/i', $s, $old);
    if ($old[0] !== socdepoble_enxufe_ability_etiquetes_img($s)) {
        fwrite(STDERR, 'Divergència: ' . json_encode($s) . "\n"); exit(2);
    }
}
$start = microtime(true);
$res = socdepoble_enxufe_analitza_html_a11y_privadesa(str_repeat('<img', 40000));
$ms = (microtime(true) - $start) * 1000;
if ($res['imatges_sense_alt'] !== 0 || $ms > 500) { fwrite(STDERR, "Cost hostil excessiu: $ms ms\n"); exit(3); }
$res = socdepoble_enxufe_analitza_html_a11y_privadesa('<img><img alt=""><img alt="bé"><img alt="" role="presentation"><h1>A</h1><h3>B</h3><img src="https://youtube.com/a">');
if ($res['imatges_sense_alt'] !== 3 || $res['salts_encapcalament'] !== 1 || $res['recursos_tercers'] !== 1) { fwrite(STDERR, json_encode($res)); exit(4); }
echo json_encode(['differential_cases' => count($samples), 'hostile_bytes' => 160000, 'hostile_ms' => $ms, 'checks' => 4]), "\n";
