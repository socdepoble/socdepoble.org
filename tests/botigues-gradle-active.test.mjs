import assert from 'node:assert/strict';
import test from 'node:test';
import { versioDeGradle } from '../scripts/botigues/entorn.mjs';
import { codiGradle, lexicGradle } from '../scripts/botigues/gradle-literals.mjs';

const buit = { build: null, versio: null };
const actiu = { build: '31', versio: '1.2.28' };
const perfil = (cos = 'versionCode 31\nversionName "1.2.28"') => `android {\n defaultConfig {\n${cos}\n }\n}\n`;

test('B3: un bloc comentat 32 no substituïx defaultConfig actiu 31', () => {
  const font = '/*\nversionCode 32\nversionName "1.2.29"\n*/\n' + perfil();
  assert.deepEqual(versioDeGradle(font), actiu);
  assert.notDeepEqual(versioDeGradle(font), { build: '32', versio: '1.2.29' });
});

for (const [nom, font] of [
  ['comentaris de línia', '// versionCode 32\n// versionName "1.2.29"\n' + perfil()],
  ['comentaris entre tokens i després de valors', perfil('versionCode /* exemple 32 */ 31 // 32\nversionName /* exemple */ "1.2.28" /* "1.2.29" */')],
  ['exemples en cadena triple doble', 'def exemple = """\nandroid { defaultConfig {\nversionCode 32\nversionName "1.2.29"\n} }\n"""\n' + perfil()],
  ['exemples en cadena triple simple', "def exemple = '''\nversionCode 32\nversionName '1.2.29'\n'''\n" + perfil()],
  ['comentaris i claus en cadenes ordinàries', 'def mostra = "/* } versionCode 32 */ //"\n' + perfil()],
  ['assignacions literals', perfil('versionCode = 31\nversionName = "1.2.28"')],
  ['quotes simples', perfil("versionCode 31\nversionName '1.2.28'")],
  ['punt i coma', 'android { defaultConfig { versionName "1.2.28"; versionCode 31; } }'],
  ['CRLF', perfil().replaceAll('\n', '\r\n')],
  ['BOM', '\uFEFF' + perfil()],
  ['aaptOptions sense declaracions falses', perfil('versionCode 31\nversionName "1.2.28"\naaptOptions {\nignoreAssetsPattern "versionCode 32; /* } */"\n}')],
  ['dòlar literal en quotes simples', perfil("versionCode 31\nversionName '1.2.28'\naaptOptions {\nignoreAssetsPattern '$literal'\n}")],
]) test(`B3 actiu: ${nom}`, () => assert.deepEqual(versioDeGradle(font), actiu));

for (const [nom, font] of [
  ['absent', undefined], ['null', null], ['buit', ''],
  ['només comentaris', '/*\nversionCode 32\nversionName "1.2.29"\n*/'],
  ['fragment sense android', 'defaultConfig {\nversionCode 31\nversionName "1.2.28"\n}'],
  ['android duplicat', perfil() + perfil()],
  ['defaultConfig duplicat', 'android {\n defaultConfig {}\n defaultConfig {\nversionCode 31\nversionName "1.2.28"\n}\n}'],
  ['codi repetit encara que igual', perfil('versionCode 31\nversionCode 31\nversionName "1.2.28"')],
  ['nom repetit', perfil('versionCode 31\nversionName "1.2.28"\nversionName "1.2.28"')],
  ['nom absent', perfil('versionCode 31')],
  ['codi absent', perfil('versionName "1.2.28"')],
  ['declaració fora de defaultConfig', perfil() + '\nversionCode 32\n'],
  ['sobreassignació', perfil() + '\nandroid.defaultConfig.versionCode = 32\n'],
  ['setter', perfil() + '\nandroid.defaultConfig.setVersionCode(32)\n'],
  ['flavor', perfil().replace(/}\s*}\s*$/, '}\nproductFlavors { demo {} }\n}')],
  ['hook', perfil() + '\nafterEvaluate { }\n'],
  ['suffix', perfil() + '\nversionNameSuffix ".demo"\n'],
  ['condicional amb claus', perfil('if (true) {\nversionCode 31\n}\nversionName "1.2.28"')],
  ['condicional sense claus', perfil('if (true)\nversionCode 31\nversionName "1.2.28"')],
  ['defaultConfig condicional', 'android {\nif (true)\ndefaultConfig {\nversionCode 31\nversionName "1.2.28"\n}\n}'],
  ['expressió de codi', perfil('versionCode 30 + 1\nversionName "1.2.28"')],
  ['codi dinàmic', perfil('versionCode nextBuild()\nversionName "1.2.28"')],
  ['crida amb parèntesis fora del subset', perfil('versionCode(31)\nversionName "1.2.28"')],
  ['zero inicial potencialment octal', perfil('versionCode 031\nversionName "1.2.28"')],
  ['enter no segur', perfil('versionCode 9007199254740993\nversionName "1.2.28"')],
  ['interpolació GString', perfil('versionCode 31\nversionName "${release}"')],
  ['nom concatenat', perfil('versionCode 31\nversionName "1.2." + "28"')],
  ['escape en nom', perfil('versionCode 31\nversionName "1.2.\\u0032\\u0038"')],
  ['nom triple fora del subset', perfil('versionCode 31\nversionName """1.2.28"""')],
  ['comentari sense tancar', perfil() + '\n/*'],
  ['cadena sense tancar', perfil() + '\ndef mostra = "no acaba'],
  ['slashy', perfil() + '\ndef mostra = /versionCode 32/'],
  ['dollar slashy', perfil() + '\ndef mostra = $/versionCode 32/$'],
  ['claus desequilibrades', perfil() + '}'],
  ['delegate setProperty dinàmic', perfil('delegate.setProperty(\'versionCode\',31)\nversionCode 32\nversionName "1.2.29"')],
  ['delegate subscript dinàmic', perfil('delegate[\'versionCode\']=31\nversionCode 32\nversionName "1.2.29"')],
  ['call desconeguda', perfil('changeVersion()\nversionCode 32\nversionName "1.2.29"')],
  ['escape Unicode fora de string', perfil('\\u0072eturn\nversionCode 32\nversionName "1.2.29"')],
  ['instrucció desconeguda', perfil('noop\nversionCode 32\nversionName "1.2.29"')],
  ['call en aaptOptions', perfil('versionCode 31\nversionName "1.2.28"\naaptOptions { changeVersion() }')],
  ['applicationId GString executable', perfil('applicationId "${ changeVersion() }"\nversionCode 31\nversionName "1.2.28"')],
  ['ignoreAssetsPattern GString executable', perfil('versionCode 31\nversionName "1.2.28"\naaptOptions {\nignoreAssetsPattern "${ changeVersion() }"\n}')],
]) test(`B3 refusa: ${nom}`, () => assert.deepEqual(versioDeGradle(font), buit));

test('el mode targetSdk continua tolerant de finals incomplets; el mode de versió refusa', () => {
  assert.equal(codiGradle('targetSdkVersion 36\n/*'), 'targetSdkVersion 36\n  ');
  assert.equal(lexicGradle('targetSdkVersion 36\n/*', { estricte: true }), null);
});

test('el lexer conserva offsets i salts de línia i no tracta // dins de literals com a comentari', () => {
  const font = 'def a = "http://exemple/*literal*/"\n// exemple\nversionCode 31';
  const lexic = lexicGradle(font, { estricte: true });
  assert.equal(lexic.codi.length, font.length);
  assert.equal(lexic.codi.split('\n').length, font.split('\n').length);
  assert.equal(lexic.cadenes[0].text, 'http://exemple/*literal*/');
  assert.equal(font.slice(lexic.cadenes[0].inici, lexic.cadenes[0].fi), '"http://exemple/*literal*/"');
});
