import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=process.env.SDP_S10_TEST_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const javaPath='android/app/src/main/java/org/socdepoble/app/MainActivity.java';
const java=read(javaPath), gradle=read('android/app/build.gradle'), rules=read('android/app/proguard-rules.pro');
const ownPlugins=['CompartirNatiuPlugin','EnrereNatiuPlugin','CiclePushNatiuPlugin','OrigenInstallacioPlugin','EnllacEntrantPlugin','MagatzemProtegitPlugin'];
test('S10: target36 i Activity1.11 es conserven, sense dependència nova',()=>{
 const vars=read('android/variables.gradle');assert.match(vars,/targetSdkVersion\s*=\s*36/);assert.match(vars,/androidxActivityVersion\s*=\s*'1\.11\.0'/);
});
test('S10: EdgeToEdge es configura abans que el super de BridgeActivity infle el WebView',()=>{
 assert.match(java,/import androidx\.activity\.EdgeToEdge;/);assert.match(java,/import androidx\.activity\.SystemBarStyle;/);
 const create=java.slice(java.indexOf('protected void onCreate('));
 assert.equal((create.match(/EdgeToEdge\.enable\(/g)||[]).length,1);
 assert.match(create,/EdgeToEdge\.enable\(this, SystemBarStyle\.dark\(Color\.TRANSPARENT\), SystemBarStyle\.dark\(Color\.BLACK\)\)/);
 assert.ok(create.indexOf('EdgeToEdge.enable(')<create.indexOf('super.onCreate('));
});
test('S10: tots els connectors propis continuen registrats abans del pont',()=>{
 assert.deepEqual([...java.matchAll(/registerPlugin\((\w+)\.class\)/g)].map(x=>x[1]),ownPlugins);
 for(const name of ownPlugins)assert.ok(java.indexOf(`registerPlugin(${name}.class)`)<java.indexOf('super.onCreate(savedInstanceState)'));
});
test('S10: es preserven sanejament d’intents, historial i marques de consum',()=>{
 assert.match(java,/super\.onNewIntent\(senseExtresIllegibles\(intent\)\)/);
 assert.match(java,/setIntent\(senseExtresIllegibles\(getIntent\(\)\)\)/);
 for(const name of ['CompartirNatiuPlugin','EnllacEntrantPlugin'])assert.match(java,new RegExp(name+'\\.MARCA_CONSUMIT, true'));
 assert.match(java,/FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY/);
});
test('S10: API35+ no declara colors de barra obsolets ni opt-out',()=>{
 const xml=read('android/app/src/main/res/values-v35/styles.xml');
 assert.doesNotMatch(xml,/<item name="android:(?:statusBarColor|navigationBarColor|navigationBarDividerColor|windowOptOutEdgeToEdgeEnforcement)"/);
 for(const name of ['AppTheme.NoActionBar','AppTheme.NoActionBarLaunch'])assert.ok(xml.includes(`name="${name}"`));
 assert.match(xml,/<item name="android:windowBackground">@android:color\/black<\/item>/);
});
test('S10: Android clàssic conserva els colors negres d’arrencada',()=>{
 const xml=read('android/app/src/main/res/values/styles.xml');
 assert.match(xml,/<item name="android:statusBarColor">#000000<\/item>/);
 assert.match(xml,/<item name="android:navigationBarColor">#000000<\/item>/);
});
test('S10: el canvi no instala un segon consumidor d’insets',()=>{
 assert.doesNotMatch(java,/setOnApplyWindowInsetsListener|setDecorFitsSystemWindows|setStatusBarColor|setNavigationBarColor/);
 const config=JSON.parse(read('capacitor.config.json'));assert.equal(config.plugins.SystemBars.style,'DARK');assert.equal(config.plugins.SystemBars.insetsHandling,'css');assert.equal(config.plugins.SystemBars.initialViewportFitValueHint,'cover');
});
test('S10: R8 continua desactivat en release i usa el perfil recomanat quan s’aprove',()=>{
 assert.match(gradle,/minifyEnabled false/);assert.doesNotMatch(gradle,/minifyEnabled true/);
 assert.match(gradle,/getDefaultProguardFile\('proguard-android-optimize\.txt'\)/);
});
test('S10: keep cobreix totes les entrades pròpies i els connectors dinàmics crítics',()=>{
 for(const name of ownPlugins)assert.ok(rules.includes(`-keep class org.socdepoble.app.${name} { *; }`),name);
 for(const name of ['io.capawesome.capacitorjs.plugins.liveupdate.LiveUpdatePlugin','ee.forgr.capacitor.social.login.SocialLoginPlugin','com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin','com.capacitorjs.plugins.pushnotifications.MessagingService','com.google.firebase.messaging.FirebaseMessagingRegistrar'])assert.ok(rules.includes(`-keep class ${name} { *; }`),name);
});
test('S10: el pont JS i les anotacions resten visibles; no s’oculten avisos R8',()=>{
 assert.match(rules,/-keepattributes \*Annotation\*,Signature,InnerClasses,EnclosingMethod/);
 assert.match(rules,/@android\.webkit\.JavascriptInterface <methods>/);
 const active=rules.split('\n').filter(x=>!x.trim().startsWith('#')).join('\n');
 assert.doesNotMatch(active,/-dontwarn|-ignorewarnings|-dontobfuscate|-dontoptimize/);
});
