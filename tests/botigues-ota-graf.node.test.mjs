import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import {estatOtaNatiu,liniesOtaNatiu} from '../scripts/botigues/ota-natiu.mjs';
const NAME='CapawesomeCapacitorLiveUpdate',ID=':capawesome-capacitor-live-update';
const packageLine=`.package(name: "${NAME}", path: "../../../node_modules/@capawesome/capacitor-live-update")`;
const productLine=`.product(name: "${NAME}", package: "${NAME}")`;
const good={
 spm:`// swift-tools-version: 5.9\nimport PackageDescription\nlet package = Package(\nname: "CapApp-SPM",\ndependencies: [${packageLine}],\ntargets: [.target(name: "CapApp-SPM", dependencies: [${productLine}])]\n)\n`,
 settings:`include '${ID}'\nproject('${ID}').projectDir = new File('../node_modules/@capawesome/capacitor-live-update/android')\n`,
 build:`android { compileOptions {} }\ndependencies {\n implementation project('${ID}')\n}\n`
};
const publicKey=generateKeyPairSync('rsa',{modulusLength:2048}).publicKey.export({type:'spki',format:'pem'});
const cfg={autoUpdateStrategy:'none',readyTimeout:10000,publicKey};
function fixture(t, changes={}){
 const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'sdp-ota-graph-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const value={...good,...changes};const write=(rel,text)=>{fs.mkdirSync(path.dirname(path.join(root,rel)),{recursive:true});fs.writeFileSync(path.join(root,rel),text);};
 write('package.json',JSON.stringify({dependencies:changes.noDependency?{}:{'@capawesome/capacitor-live-update':'8.10.0'}}));
 write('capacitor.config.json',JSON.stringify({plugins:{LiveUpdate:changes.liveUpdate??cfg}}));
 write('ios/App/CapApp-SPM/Package.swift',value.spm);write('android/capacitor.settings.gradle',value.settings);write('android/app/capacitor.build.gradle',value.build);
 return estatOtaNatiu(root);
}
const activeLines=text=>text.split('\n').map(l=>'// '+l).join('\n');
for(const [name,changes]of [
 ['generated profile',{}],
 ['CRLF',{spm:good.spm.replaceAll('\n','\r\n'),settings:good.settings.replaceAll('\n','\r\n'),build:good.build.replaceAll('\n','\r\n')}],
 ['line and block comments plus URL strings',{spm:'/* block .package(fake) */\n'+good.spm+'\nlet url = "https://example.invalid/a//b"\n',settings:"// no declarations here\n"+good.settings+"def url = 'https://example.invalid/a//b'\n",build:'/* implementation project(fake) */\n'+good.build}],
 ['nested Swift comments',{spm:'/* outer /* nested */ outer */\n'+good.spm}]
])test('accept: '+name,t=>{const state=fixture(t,changes);assert.deepEqual(state.natiu,{ios:true,android:true});assert.deepEqual(liniesOtaNatiu(state,{plataformes:['ios','android']}).mal,[]);});
const mutations=[
 ['line comments only',{spm:activeLines(good.spm),settings:activeLines(good.settings),build:activeLines(good.build)},['ios','android']],
 ['block comments only',{spm:'/*'+good.spm+'*/',settings:'/*'+good.settings+'*/',build:'/*'+good.build+'*/'},['ios','android']],
 ['decorative strings only',{spm:'let decoration = '+JSON.stringify(good.spm)+'\n',settings:'def decoration = '+JSON.stringify(good.settings)+'\n',build:'def decoration = '+JSON.stringify(good.build)+'\n'},['ios','android']],
 ['missing Swift package',{spm:good.spm.replace(packageLine,'')},['ios']],
 ['wrong Swift local path',{spm:good.spm.replace('../../../node_modules','../../wrong_modules')},['ios']],
 ['wrong Swift package name',{spm:good.spm.replace(`name: "${NAME}", path`, 'name: "Other", path')},['ios']],
 ['missing Swift product',{spm:good.spm.replace(productLine,'')},['ios']],
 ['wrong Swift product name',{spm:good.spm.replace(`.product(name: "${NAME}"`,'.product(name: "Other"')},['ios']],
 ['wrong Swift product package',{spm:good.spm.replace(`package: "${NAME}"`,'package: "Other"')},['ios']],
 ['wrong Swift target',{spm:good.spm.replace('.target(name: "CapApp-SPM"','.target(name: "Other"')},['ios']],
 ['product outside target dependencies',{spm:good.spm.replace(productLine,'')+'\nlet decoration = '+productLine},['ios']],
 ['package outside root dependencies',{spm:good.spm.replace(packageLine,'')+'\nlet decoration = '+packageLine},['ios']],
 ['duplicate Swift package',{spm:good.spm.replace(packageLine,packageLine+','+packageLine)},['ios']],
 ['duplicate Swift product',{spm:good.spm.replace(productLine,productLine+','+productLine)},['ios']],
 ['Swift conditional compilation unsupported',{spm:'#if false\n'+good.spm+'#endif\n'},['ios']],
 ['Swift multiline strings unsupported',{spm:good.spm+'\nlet x = """raw"""\n'},['ios']],
 ['unterminated Swift block comment',{spm:good.spm+'/*'},['ios']],
 ['unbalanced Swift delimiters',{spm:good.spm+')'},['ios']],
 ['missing include',{settings:good.settings.split('\n').slice(1).join('\n')},['android']],
 ['wrong include project ID',{settings:good.settings.replace(`include '${ID}'`,"include ':other'")},['android']],
 ['wrong projectDir ID',{settings:good.settings.replace(`project('${ID}')`,"project(':other')")},['android']],
 ['wrong projectDir path',{settings:good.settings.replace('../node_modules','../wrong_modules')},['android']],
 ['projectDir decorative string',{settings:`include '${ID}'\ndef decoration = `+JSON.stringify(good.settings.split('\n')[1])+'\n'},['android']],
 ['conditional Gradle declaration',{settings:'if (false) {\n'+good.settings+'}\n'},['android']],
 ['missing implementation',{build:'dependencies {}\n'},['android']],
 ['wrong implementation project ID',{build:good.build.replace(ID,':other')},['android']],
 ['implementation outside dependencies',{build:`implementation project('${ID}')\ndependencies {}\n`},['android']],
 ['duplicate implementation',{build:good.build.replace(`implementation project('${ID}')`,`implementation project('${ID}')\n implementation project('${ID}')`)},['android']],
 ['GString interpolation unsupported',{settings:good.settings+'def unsupported = "${dynamic}"\n'},['android']],
 ['unterminated Gradle comment',{settings:good.settings+'/*'},['android']],
 ['slashy Gradle string unsupported',{settings:good.settings+'def unsupported = /literal/\n'},['android']],
 ['duplicate Swift target',{spm:good.spm.replace('.target(name: "CapApp-SPM", dependencies: ['+productLine+'])','.target(name: "CapApp-SPM", dependencies: ['+productLine+']),.target(name: "CapApp-SPM", dependencies: ['+productLine+'])')},['ios']],
 ['Swift package binding rewrite',{spm:good.spm+'\npackage = other\n'},['ios']],
 ['Swift package dependencies rewrite',{spm:good.spm+'\npackage.dependencies = []\n'},['ios']],
 ['Swift package targets rewrite',{spm:good.spm+'\npackage.targets = []\n'},['ios']],
 ['duplicate Gradle include',{settings:`include '${ID}'\n`+good.settings},['android']],
 ['projectDir later overwrite',{settings:good.settings+`project('${ID}').projectDir = new File('../wrong')\n`},['android']],
 ['projectDir bracket overwrite',{settings:good.settings+`project('${ID}')['projectDir'] = new File('../wrong')\n`},['android']],
 ['second dependencies closure',{build:good.build+'\ndependencies {}\n'},['android']],
 ['bounded lexer input',{spm:' '.repeat(1024*1024+1)},['ios']]
];
for(const[name,changes,platforms]of mutations)test('reject graph: '+name,t=>{const state=fixture(t,changes);for(const platform of platforms){assert.equal(state.natiu[platform],false,platform);assert.ok(liniesOtaNatiu(state,{plataformes:[platform]}).mal.some(x=>x.startsWith(platform+':')),platform);}});
for(const[name,changes]of [['comments',{spm:activeLines(good.spm),settings:activeLines(good.settings),build:activeLines(good.build)}],['strings',{spm:'let text = '+JSON.stringify(good.spm),settings:'def text = '+JSON.stringify(good.settings),build:'def text = '+JSON.stringify(good.build)}]])test('no orphan activation from '+name,t=>{assert.deepEqual(fixture(t,{...changes,noDependency:true}),{actiu:false});});
test('orphan actual declarations activate and fail dependency guard',t=>{const state=fixture(t,{noDependency:true});assert.equal(state.actiu,true);assert.match(liniesOtaNatiu(state,{plataformes:['ios','android']}).mal.join('\n'),/package\.json no/);});
for(const[name,liveUpdate]of [['missing key',{...cfg,publicKey:undefined}],['strategy',{...cfg,autoUpdateStrategy:'background'}],['timeout',{...cfg,readyTimeout:0}]])test('existing release block retained: '+name,t=>{assert.ok(liniesOtaNatiu(fixture(t,{liveUpdate}),{plataformes:['ios','android']}).mal.length>0);});
