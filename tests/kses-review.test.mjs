import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditaCodiPhp, auditaDirectoriPlugin, despullaComentarisPhpPreservantLinies } from '../tooling/gates/kses-review.mjs';
const codes = php => auditaCodiPhp(php, 'fixture.php').infraccions.map(x => x.codi);
test('regressió G2: wp_kses_post sobre atributs de bloc i shortcode', () => {
  const php = `<?php function render_mal_bloc($attributes) {
    echo '<div data-titol="<?php echo wp_kses_post( $attributes["titol"] ); ?>">';
    return wp_kses_post( $attributes['cos'] ); }`;
  assert.ok(codes(php).includes('KSES_POST_EN_ATRIBUT'));
  assert.ok(codes(php).includes('KSES_POST_ENTRADA_NO_CONFIABLE'));
});
test('regressió G2: echo cru, JSON inline i esquema onclick', () => {
  const c = codes(`<?php echo $_GET['sdp'];
    $s = '<script>window.CFG = ' . wp_json_encode($cfg) . ';</script>';
    $permes = array('div' => array('onclick' => true));`);
  for (const code of ['ECHO_CRU_ENTRADA_USUARI','JSON_INLINE_SENSE_HEX_TAG','KSES_ESQUEMA_PERILLOS']) assert.ok(c.includes(code), code);
});
test('regressió G2: còpia privada dels20PHP actuals, zero flags lèxics i style declarat', t => {
  const source = process.env.SDP_KSES_PLUGIN_FIXTURE || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../wordpress-plugin');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-kses-private-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.cpSync(source, root, { recursive: true, filter: name => !['builds', 'dist', 'node_modules'].includes(path.basename(name)) });
  const r = auditaDirectoriPlugin(root);
  assert.equal(r.ok, true, JSON.stringify({infraccions:r.infraccions,unknowns:r.unknowns}));
  assert.equal(r.fitxersPhpAuditats, 20);
  assert.ok(r.avisosHardening.some(a => a.codi === 'HARDENING_KSES_STYLE_ATTR' && a.fitxer.endsWith('marcatge.php')));
});
const raw = 'ECHO_CRU_ENTRADA_USUARI', origin = 'KSES_POST_ENTRADA_NO_CONFIABLE';
for (const [name, php, code] of [
  ['echo newline', "<?php echo\n$_POST['body'];",raw],
  ['print newline', "<?php print\n$attributes['body'];",raw],
  ['block comment named escaper', "<?php echo $_POST['body']; /* esc_html() */",raw],
  ['line comment named escaper', "<?php echo $_POST['body']; // esc_html()",raw],
  ['hash comment named escaper', "<?php echo $_POST['body']; # esc_html()",raw],
  ['safe neighbouring concatenand', "<?php echo esc_html($_GET['safe']) . $_POST['raw'];",raw],
  ['safe neighbouring echo argument', "<?php echo esc_attr($_GET['safe']), $_POST['raw'];",raw],
  ['escaper in plain literal', "<?php echo 'esc_html()' . $_POST['raw'];",raw],
  ['namespaced impostor escaper', "<?php echo Other\\esc_html($_POST['raw']);",raw],
  ['method impostor escaper', "<?php echo $other->esc_html($_POST['raw']);",raw],
  ['static method impostor escaper', "<?php echo Other::esc_html($_POST['raw']);",raw],
  ['raw double quoted interpolation', '<?php echo "hello {$_POST[\'body\']}";',raw],
  ['KSES capability in comment', "<?php /* current_user_can('unfiltered_html') */\necho wp_kses_post($attributes['body']);",origin],
  ['KSES false capability condition', "<?php if (false && current_user_can('unfiltered_html')) {}\necho wp_kses_post($_POST['body']);",origin],
  ['KSES inverted capability condition', "<?php if (!current_user_can('unfiltered_html')) {echo wp_kses_post($_POST['body']);}",origin],
  ['KSES provenance is stored writer, not privileged reader', "<?php if(current_user_can('unfiltered_html')) {echo wp_kses_post(get_option('guest_note'));}",origin],
  ['KSES raw alongside escaped markup', "<?php echo wp_kses_post('<p>'.esc_html($_GET['safe']).$_POST['raw'].'</p>');",origin],
  ['KSES multiline', "<?php echo wp_kses_post(\n$atts['body']\n);",origin],
  ['real HTML attribute', '<div title="<?php echo wp_kses_post($atts[\'body\']); ?>">','KSES_POST_EN_ATRIBUT'],
  ['dangerous whitelist split lines', "<?php $a=['div'=>['onclick'\n=>\ntrue]];",'KSES_ESQUEMA_PERILLOS'],
]) test(`rejects ${name}`, () => assert.ok(codes(php).includes(code), JSON.stringify(codes(php))));
for (const [name, php] of [
  ['escaped raw text', "<?php echo esc_html($_POST['body']);"],
  ['explicit global escaper', "<?php echo \\esc_html($_POST['body']);"],
  ['escaped attribute', '<div title="<?php echo esc_attr($_POST[\'body\']); ?>">'],
  ['escaped plugin markup', "<?php echo wp_kses_post('<p>'.esc_html($_POST['body']).'</p>');"],
  ['explicit short allowlist', "<?php echo wp_kses($_POST['body'], ['p'=>[], 'br'=>[]]);"],
  ['numeric output', "<?php echo absint($_GET['count']);"],
  ['ordinary comment containing dangerous code', "<?php /* echo $_GET['x']; wp_kses_post($atts['x']); */ echo 'ok';"],
  ['single quoted variable is inert', "<?php echo '$_POST[body]';"],
  ['HTTP URL is not line comment', "<?php echo esc_url('https://example.test/?a=1');"],
  ['JSON with explicit hex tags', "<?php $s='<script>x='.wp_json_encode($cfg,JSON_HEX_TAG).'</script>';"],
  ['privileged branch is a review unknown rather than a proven XSS finding', "<?php if(current_user_can('unfiltered_html')) {echo wp_kses_post($_POST['html']);}"],
]) test(`leaves correct ${name} alone`, () => assert.deepEqual(codes(php), []));
test('unclosed comment is unmeasured rather than green', () => assert.ok((auditaCodiPhp('<?php /* unclosed').unknowns || []).length));
test('nesting limit is explicit rather than silently partial', () => assert.ok((auditaCodiPhp('<?php echo '+ 'f('.repeat(80)+'$_GET["x"]'+')'.repeat(80)+';').unknowns || []).length));
test('bounded large comments do not hide later raw echo', () => assert.ok(codes('<?php /*'+ 'x'.repeat(200_000)+'*/ echo\n$_POST["body"];').includes(raw)));
test('PHP attribute syntax is explicit unmeasured input', () => assert.ok((auditaCodiPhp('<?php #[A] function f(){echo $_POST["x"];}').unknowns||[]).length));
test('unqualified escaper in a namespace cannot silently be trusted', () => assert.ok((auditaCodiPhp('<?php namespace Other; echo esc_html($_POST["x"]);').unknowns||[]).length));
test('function imports remain explicit unknowns', () => assert.ok((auditaCodiPhp('<?php use function Other\\esc_html; echo esc_html($_POST["x"]);').unknowns||[]).length));
test('reader capability alone never gives a green writer-provenance certificate', () => assert.ok(auditaCodiPhp("<?php if(current_user_can('unfiltered_html')) {echo wp_kses_post($_GET['html']);}").unknowns.some(x=>x.code==='HTML_WRITER_PROVENANCE_UNPROVED')));

test("current G2 comment-stripper export preserves literals and line count", () => {
  const input = "<?php\n// esc_html()\necho 'https://example.test/#a'; /* ignored */\n";
  const clean = despullaComentarisPhpPreservantLinies(input);
  assert.equal(clean.split("\n").length, input.split("\n").length);
  assert.ok(clean.includes("https://example.test/#a"));
  assert.equal(clean.includes("ignored"), false);
  assert.equal(clean.includes("esc_html()"), false);
});
for (const [name,php] of [
  ['literal HTML script PHP island','<script>const cfg = <?php echo wp_json_encode($cfg); ?>;</script>'],
  ['multiline HTML script PHP island','<script>\nconst cfg = <?php\necho wp_json_encode($cfg);\n?>;\n</script>'],
  ['flag disabled by bitwise zero',"<?php $s = '<script>x=' . wp_json_encode($cfg, JSON_HEX_TAG & 0) . ';</script>';"],
  ['flag token only in data',"<?php $s = '<script>x=' . wp_json_encode(['marker'=>JSON_HEX_TAG,'data'=>$cfg],0) . ';</script>';"],
  ['flag token only in depth',"<?php $s = '<script>x=' . wp_json_encode($cfg,0,JSON_HEX_TAG) . ';</script>';"],
  ['plain json_encode script',"<?php $s = '<script>x=' . json_encode($cfg) . ';</script>';"],
]) test(`root independent negative: ${name}`,()=>{
  const r=auditaCodiPhp(php);assert.ok(r.infraccions.some(x=>x.codi==='JSON_INLINE_SENSE_HEX_TAG')||r.unknowns.length,JSON.stringify(r));
});
test('root positive: explicit OR HEX flags in literal script',()=>{
  const r=auditaCodiPhp('<script>const cfg=<?php echo wp_json_encode($cfg,JSON_HEX_TAG | JSON_HEX_AMP); ?>;</script>');
  assert.deepEqual(r.infraccions,[]);assert.deepEqual(r.unknowns,[]);
});
test('complex flags are unmeasured rather than assumed safe',()=>{
  const r=auditaCodiPhp("<?php $s='<script>x='.wp_json_encode($cfg,select_flags(JSON_HEX_TAG)).'</script>';");assert.ok(r.unknowns.length);
});
