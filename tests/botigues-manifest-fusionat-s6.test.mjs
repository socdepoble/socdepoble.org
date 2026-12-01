import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { verificaManifestFusionat: verify } = await import(pathToFileURL(path.join(root, 'scripts/botigues/preflight.mjs')));
const data = ['/mur', '/notes', '/pobles', '/mercat'].map(p => `<data android:path="${p}"/><data android:pathPrefix="${p}/"/>`).join('');
const alias = `<activity-alias android:name="org.socdepoble.app.EnllacWeb" android:targetActivity="org.socdepoble.app.MainActivity" android:enabled="true" android:exported="true"><intent-filter android:autoVerify="true"><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="https"/><data android:host="socdepoble.org"/>${data}</intent-filter></activity-alias>`;
const xml = a => `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="org.socdepoble.app" android:versionCode="33"><application android:usesCleartextTraffic="false"><meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false"/><meta-data android:name="firebase_analytics_collection_enabled" android:value="false"/><activity android:name="org.socdepoble.app.MainActivity" android:exported="true"/>${a}</application></manifest>`;
const check = a => verify(xml(a), { build: 33, appLinksActius: true });
test('S6-MF-00: manifest vàlid amb els quatre eixos passa', () => assert.deepEqual(check(alias).mal, []));
for (const [name, mutate] of [
 ['targetActivity alié', a => a.replace('targetActivity="org.socdepoble.app.MainActivity"', 'targetActivity="com.evil.OtherActivity"')],
 ['targetActivity absent', a => a.replace('android:targetActivity="org.socdepoble.app.MainActivity"', '')],
 ['http', a => a.replace('scheme="https"', 'scheme="http"')],
 ['host alié', a => a.replace('host="socdepoble.org"', 'host="evil.example"')],
 ['path autenticació', a => a.replace('path="/mur"', 'path="/auth"')],
 ['pathPrefix arrel', a => a.replace('pathPrefix="/mur/"', 'pathPrefix="/"')],
 ['pathPattern comodí', a => a.replace('path="/mur"', 'pathPattern=".*"')],
 ['port extra', a => a.replace('host="socdepoble.org"', 'host="socdepoble.org" android:port="8443"')],
 ['acció SEND', a => a.replace('action.VIEW', 'action.SEND')],
 ['category BROWSABLE absent', a => a.replace('<category android:name="android.intent.category.BROWSABLE"/>', '')],
 ['segon intent-filter', a => a.replace('</activity-alias>', '<intent-filter><action android:name="android.intent.action.SEND"/></intent-filter></activity-alias>')],
 ['cap camí', a => a.replace(data, '')]
]) test(`S6-MF: rebutja ${name}`, () => {
 const evil = mutate(alias);
 assert.notEqual(evil, alias);
 const r = check(evil);
 assert.ok(r.mal.length > 0, `manifest insegur acceptat: ${name}`);
 assert.ok(!r.linies.some(s => s.startsWith('  ✓')));
});
