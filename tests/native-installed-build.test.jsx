import React from 'react';
import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
// Model an OTA JS package newer than installed native33; these are synthetic public version constants.
vi.mock('../src/data/contracte.js',()=>({VERSIO_CLIENT_NATIU:99}));
vi.mock('../src/config/versio.js',()=>({VERSIO_SISTEMA:'1.99.0'}));
vi.mock('@capacitor/core',()=>({Capacitor:{getPlatform:()=> 'web',isPluginAvailable:()=>false},registerPlugin:()=>{throw Error('Real SDK registration forbidden');}}));
vi.mock('../src/config/storage.js',()=>{const m=new Map();return {getVal:(k,d=null)=>m.has(k)?m.get(k):d,setVal:(k,v)=>(m.set(k,v),true),delVal:k=>(m.delete(k),true)};});
vi.mock('../src/data/backendPort.js',()=>({teCapacitat:()=>false,versioMinimaClient:async()=>null}));
vi.mock('../src/components/PedraSeca/molecules/Alerta.jsx',()=>({Alerta:({children})=><div>{children}</div>}));
vi.mock('../src/components/PedraSeca/organismes/QuadreDeComandament.jsx',()=>({QuadreDeComandament:({estat,periode,xifres,peu})=><div><p>{estat?.text}</p>{periode}<div data-testid='xifres'>{xifres.map(x=><p key={x.clau}>{x.nom}: {x.valor}</p>)}</div>{peu}</div>}));
vi.mock('../src/sections/onboarding/LogotipsDeMarca.jsx',()=>({LogotipApple:()=>null}));
import {buildDelBinari,fixaBuildDelBinari,fixaVersioDelBinari,versioDelBinari,_reiniciaBuildDelBinari,subscriuBuildDelBinari} from '../src/config/buildDelBinari.js';
import {fixaBuildNatiu,fixaNatiu,llegeixBuildDelBinari} from '../src/natiu/versioBinari.js';
import {estatDeVersio} from '../src/natiu/versioMinima.js';
import {novaVersioDisponible} from '../src/natiu/actualitzacioAppNativa.js';
import Linia from '../src/components/universal/LiniaVersioInstallada.jsx';
import Quadre from '../src/sections/text/QuadreEstatCanalsVersions.jsx';
const bridge=(getVersionCode=async()=>({versionCode:'33'}),{available=true,platform='android'}={})=>({Capacitor:{getPlatform:()=>platform,isPluginAvailable:()=>available},registerPlugin:()=>({getVersionCode})});
const port={teCapacitat:()=>true,versioMinimaClient:async()=>({versioMinima:34,enllac:'https://play.google.com/store/apps/details?id=org.socdepoble.app'})};
afterEach(()=>{cleanup();_reiniciaBuildDelBinari();vi.useRealTimers();});

test('real provider reads native numeric33, distinct from package JS99 and semantic1.99.0',async()=>{expect(await fixaBuildNatiu({nucli:bridge()})).toBe(true);expect(buildDelBinari()).toBe(33);expect((await estatDeVersio({plataforma:'android',port})).estat).toBe('bloquejada');});
test('one-time native fixation cannot be overwritten by later response',()=>{expect(fixaBuildDelBinari(33)).toBe(true);expect(fixaBuildDelBinari(88)).toBe(false);expect(buildDelBinari()).toBe(33);});
for(const text of ['1.2.3','33a','0','-1','1e2','0x21','1.5','2147483648'])test('rejects non-native integer versionCode '+text,async()=>expect(await llegeixBuildDelBinari({nucli:bridge(async()=>({versionCode:text}))})).toBeNull());
test('trimmed native versionCode and maximum31-bit integer accepted',async()=>{expect(await llegeixBuildDelBinari({nucli:bridge(async()=>({versionCode:' 33 '}))})).toBe(33);expect(await llegeixBuildDelBinari({nucli:bridge(async()=>({versionCode:'2147483647'}))})).toBe(2147483647);});
test('unknown native build after absent plugin never inherits JS99',async()=>{const getter=vi.fn();expect(await fixaBuildNatiu({nucli:bridge(getter,{available:false})})).toBe(false);expect(getter).not.toHaveBeenCalled();expect(buildDelBinari('android')).toBeNull();expect(await estatDeVersio({plataforma:'android',port})).toBeNull();});
test('unknown native build after bridge failure never inherits JS99',async()=>{expect(await fixaBuildNatiu({nucli:bridge(async()=>{throw Error('bridge unavailable');})})).toBe(false);expect(buildDelBinari('android')).toBeNull();expect(await estatDeVersio({plataforma:'android',port})).toBeNull();});
test('timeout clears clock and late native response never fixes provider afterward',async()=>{vi.useFakeTimers();let resolve;const pending=fixaBuildNatiu({nucli:bridge(()=>new Promise(r=>{resolve=r;})),topallMs:50});await vi.advanceTimersByTimeAsync(60);expect(await pending).toBe(false);resolve({versionCode:'33'});await Promise.resolve();expect(buildDelBinari('android')).toBeNull();expect(vi.getTimerCount()).toBe(0);});
test('web bridge never asks plugin versionCode',async()=>{const getter=vi.fn();expect(await llegeixBuildDelBinari({nucli:bridge(getter,{platform:'web'})})).toBeNull();expect(getter).not.toHaveBeenCalled();});
test('native updater uses fixed build33 at same semantic version',()=>{fixaBuildDelBinari(33);expect(novaVersioDisponible({versio:'1.99.0',build:34},{plataforma:'android',versioLocal:'1.99.0'}).versioRecomanada).toBe(34);});
/* Onada 261201 (build 33, OTA-A10) · El límit observat del kit K1 (un paquet OTA 1.99.0 amagava la build de botiga 34
   amb 1.2.30) queda tancat: el veto semver és la versionName del binari, fixada pel pont com la build. La funció pura
   continua vetant amb la versió que rep; el que canvia és la que li arriba. */
test('[OTA-A10] the installed native versionName, not the newer OTA JS semver, vetoes the store notice',()=>{fixaBuildDelBinari(33);expect(novaVersioDisponible({versio:'1.2.30',build:34},{plataforma:'android',versioLocal:'1.99.0'})).toBeNull();expect(versioDelBinari('android')).toBeNull();expect(novaVersioDisponible({versio:'1.2.30',build:34},{plataforma:'android',versioLocal:versioDelBinari('android')})).toBeNull();expect(fixaVersioDelBinari('1.2.29')).toBe(true);expect(novaVersioDisponible({versio:'1.2.30',build:34},{plataforma:'android',versioLocal:versioDelBinari('android')}).versioRecomanada).toBe(34);});
test('[OTA-A10] native reader fixes versionName with the build, never the OTA JS1.99.0',async()=>{const n={Capacitor:{getPlatform:()=> 'android',isPluginAvailable:()=>true},registerPlugin:()=>({getVersionCode:async()=>({versionCode:'33'}),getVersionName:async()=>({versionName:'1.2.29'})})};expect(await fixaNatiu({nucli:n})).toEqual({build:true,versio:true});expect(buildDelBinari('android')).toBe(33);expect(versioDelBinari('android')).toBe('1.2.29');});
test('both mounted UI consumers repaint unknown→native33 from observable provider',async()=>{
 render(<><Linia plataforma="android" fetchImpl={null}/><Quadre plataforma="android" nativa={true} fetchImpl={null} canals={[]}/></>);await act(async()=>Promise.resolve());
 const before=screen.getAllByTestId('linia-versio-installada').map(n=>n.textContent);expect(before).toHaveLength(2);for(const text of before)expect(text).toContain('(build desconeguda)');expect(screen.getByTestId('xifres').textContent).toContain('build desconeguda');
 await act(async()=>{expect(await fixaBuildNatiu({nucli:bridge()})).toBe(true);});expect(buildDelBinari()).toBe(33);for(const line of screen.getAllByTestId('linia-versio-installada'))expect(line.textContent).toContain('(build 33)');expect(screen.getByTestId('xifres').textContent).toContain('#33');
});
test('existing and new route instances agree after native evidence arrives',async()=>{
 const old=render(<Linia plataforma="android" fetchImpl={null}/>);await act(async()=>Promise.resolve());await act(async()=>{fixaBuildDelBinari(33);});const fresh=render(<Linia plataforma="android" fetchImpl={null}/>);await act(async()=>Promise.resolve());expect(old.container.querySelector('[data-testid="linia-versio-installada"]').textContent).toContain('(build 33)');expect(fresh.container.querySelector('[data-testid="linia-versio-installada"]').textContent).toContain('(build 33)');
});
test('route/platform switch ignores late old manifest response',async()=>{
 fixaBuildDelBinari(33);let resolve;const oldFetch=()=>new Promise(r=>{resolve=r;}),response=value=>({ok:true,text:async()=>JSON.stringify(value)});const freshFetch=async()=>response({version:'1.99.0',iosBuild:35,androidBuild:36});const view=render(<Linia plataforma="android" fetchImpl={oldFetch}/>);await act(async()=>Promise.resolve());view.rerender(<Linia plataforma="ios" fetchImpl={freshFetch}/>);await act(async()=>Promise.resolve());await act(async()=>{resolve(response({version:'1.99.0',androidBuild:999}));});expect(screen.getByTestId('linia-versio-installada').textContent).toContain('build 35');expect(screen.getByTestId('linia-versio-installada').textContent).not.toContain('build 999');
});

test('web fallback remains package99 and unknown native is never invented as zero',()=>{expect(buildDelBinari('web')).toBe(99);expect(buildDelBinari('android')).toBeNull();expect(buildDelBinari('ios')).toBeNull();});
test('unknown native minimum gate stays documented fail-open without fabricated build comparison',async()=>{const read=vi.fn(async()=>({versioMinima:34}));expect(await estatDeVersio({plataforma:'android',port:{teCapacitat:()=>true,versioMinimaClient:read}})).toBeNull();expect(read).not.toHaveBeenCalled();});
test('late native evidence recomputes stale publication classification without another fetch',async()=>{const fetchImpl=vi.fn(async()=>({ok:true,text:async()=>JSON.stringify({version:'1.99.0',androidBuild:34})}));render(<Linia plataforma='android' fetchImpl={fetchImpl}/>);await act(async()=>Promise.resolve());expect(screen.getByTestId('linia-versio-installada').textContent).toContain('Última publicada: 1.99.0 (build 34)');await act(async()=>{fixaBuildDelBinari(35);});expect(screen.getByTestId('linia-versio-installada').textContent).toContain('(build 35)');expect(screen.getByTestId('linia-versio-installada').textContent).not.toContain('build 34');expect(fetchImpl).toHaveBeenCalledTimes(1);});

test('provider notifications isolate a broken listener and unsubscribe idempotently',()=>{let calls=0;const a=subscriuBuildDelBinari(()=>{throw Error('listener');}),b=subscriuBuildDelBinari(()=>{calls++;});try{expect(fixaBuildDelBinari(33)).toBe(true);expect(calls).toBe(1);b();b();_reiniciaBuildDelBinari();expect(calls).toBe(1);}finally{a();b();}});
test('default getter uses the actually registered native platform before any bridge result',async()=>{const {registraEntradaNativa}=await import('../src/config/entradaNativa.js');registraEntradaNativa({plataforma:'android',proveidors:[],demana:async()=>null});expect(buildDelBinari()).toBeNull();expect(buildDelBinari('web')).toBe(99);});

test('native app flag without recognized OS never labels JS99 as installed binary build',async()=>{render(<Quadre plataforma='web' nativa={true} fetchImpl={null} canals={[]}/>);await act(async()=>Promise.resolve());expect(screen.getByTestId('xifres').textContent).not.toContain('#99');expect(screen.getByTestId('linia-versio-installada').textContent).toContain('build desconeguda');});
