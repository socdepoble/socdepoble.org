/** Actual entrada.jsx transformed in memory, explicit leaf/bridge/document callbacks. No DOM paint/native runtime. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {transformSync} from 'esbuild';
export async function entryHarness({autoPaint=false,hostReject=false,bridgeReject=false,importReject=false}={}){
 const trace=[],errors=[];let build=null,resolveBridge,paintCallback,rootCalls=0,gateCalls=0,updates=0;
 const waitBridge=new Promise(resolve=>{resolveBridge=resolve;});
 const rootNode={innerHTML:'',hasChildNodes:()=>rootCalls>0};
 const fixa=async()=>{trace.push('bridge.start');await waitBridge;if(bridgeReject)throw Error('synthetic bridge failure');build=33;trace.push('bridge.fixed33');return true;};
 const document={readyState:'complete',createElement:()=>({}),head:{appendChild(){}},getElementById:()=>rootNode,addEventListener(){}};
 const jsx=(type,props)=>({type,props});
 const namespace={
  'react/jsx-runtime':{jsx,jsxs:jsx},
  '../css/index.css?inline':{default:''},
  'react-dom/client':{createRoot:()=>({render:node=>{rootCalls++;trace.push(node.type==='APP'?'render.App':'render.Cal');}})},
  '../PedraSecaEmbed.jsx':{default:'APP'},
  '../host.js':{configura:()=>trace.push('host.configure'),arrenca:()=>{trace.push('host.start');return hostReject?Promise.reject(Error('synthetic host failure')):Promise.resolve();}},
  '../config/capaDelPaquet.js':{fixaCapaDelPaquet(){},capaDelPaquet:()=>({fixture:true})},
  /* Gauntlet v1.2.30 DIETA-01 · L'origen dels mitjans sota demanda que segella el build natiu, i el registre al
     sanejador, sintètic: només deixa rastre de l'origen registrat, per a comprovar que va abans de render.App. */
  '../config/assetResolver.js':{origenDeMitjansExterns:()=> 'https://socdepoble.org'},
  '../utils/sanitize.js':{permetOrigenMitjans:o=>{trace.push('media.origin.'+o);}},
  '../config/entradaNativa.js':{registraEntradaNativa(){}},
  './entradaSocial.js':{creaEntradaSocial:()=>({}),entradaSenseProveidors:()=>({}),plataformaDelDispositiu:()=> 'android'},
  '../config/i18n.js':{createTranslator:()=>()=>'',llegeixIdiomaTriat:()=>null,llenguaDelDispositiu:()=>null,resolIdioma:()=> 'ca',pintaAmbDiccionari:fn=>{if(!paintCallback){trace.push('dictionary.AppQueued');paintCallback=fn;if(autoPaint)fn();}else{trace.push('dictionary.Cal');fn();}}},
  '../config/compartirNatiu.js':{lliuraCompartit(){},registraAlliberadorCompartit(){},registraTalladorCompartit(){},sessioCompartit(){}},
  '../config/avisosNatius.js':{registraAvisosNatius(){}},
  '../config/avisosPushXat.js':{AVISOS_PUSH_XAT_ACTIUS:false,registraAvisosPush(){}},
  './compartirNatiu.js':{creaReceptorCompartit:()=>null},
  '../data/recuperacioPendent.js':{avisaEnllacDAccesInservible(){},ofereixAdrecaDeRecuperacio(){}},
  '../config/origenPublic.js':{ORIGEN_PUBLIC_PER_DEFECTE:'https://socdepoble.org',origenPublic:()=> 'https://socdepoble.org'},
  './avisosNatius.js':{creaAvisosNatius:()=>({})},
  './enrereNatiu.js':{connectaEnrereNatiu(){}},
  './enllacEntrant.js':{connectaEnllacEntrant(){}},
  '../config/actualitzacioRecomanada.js':{publicaActualitzacioRecomanada:()=>trace.push('publish.recommendation')},
  './versioMinima.js':{estatDeVersio:async()=>{gateCalls++;trace.push('gate.query.build'+build);return Number.isSafeInteger(build)&&build<34?{estat:'bloquejada',enllac:'https://play.google.com/store/apps/details?id=org.socdepoble.app'}:null;}},
  './actualitzacioAppNativa.js':{iniciaActualitzacioAppNativa:()=>{updates++;trace.push('updater.start.build'+build);}},
  './CalActualitzar.jsx':{default:'CAL'},
  './versioBinari.js':{fixaBuildNatiu:fixa,fixaNatiu:fixa},
  /* Onada 261201 (build 33) · El client OTA, sintètic: només deixa rastre de l'inici i de la comprovació. */
  './actualitzacioOta.js':{iniciaOta:o=>{trace.push('ota.start.'+o.plataforma+(typeof o.primerPintat?.then==='function'&&o.arrel===rootNode&&typeof o.binari?.then==='function'?'.wired':''));return {arrencada:Promise.resolve({estat:'inert',motiu:'sense-politica'}),comprova:()=>{trace.push('ota.check');},atura(){}};}}
 };
 const context=vm.createContext({document,navigator:{languages:['ca'],language:'ca'},console:{error:(...args)=>errors.push(args.map(x=>String(x)).join(' '))}}),modules=new Map();
 function synthetic(specifier){if(modules.has(specifier))return modules.get(specifier);if(!namespace[specifier])throw Error('Unplanned module '+specifier);const values=namespace[specifier];const mod=new vm.SyntheticModule(Object.keys(values),function(){for(const [k,v]of Object.entries(values))this.setExport(k,v);},{context,identifier:specifier});modules.set(specifier,mod);return mod;}
 const source=fs.readFileSync(path.resolve('src/natiu/entrada.jsx'),'utf8'),code=transformSync(source,{loader:'jsx',format:'esm',jsx:'automatic',target:'esnext'}).code;
 const entry=new vm.SourceTextModule(code,{context,identifier:'actual-copied-entrada.jsx',initializeImportMeta:meta=>{meta.env={};},importModuleDynamically:async specifier=>{if(importReject)throw Error('synthetic chunk failure');const mod=synthetic(specifier);if(mod.status==='unlinked')await mod.link(()=>{throw Error('No nested imports');});if(mod.status==='linked')await mod.evaluate();return mod;}});
 await entry.link(specifier=>synthetic(specifier));await entry.evaluate();
 const flush=async()=>{for(let n=0;n<40;n++)await Promise.resolve();};await flush();
 return {trace,errors,flush,paint(){trace.push('driver.firstRenderCallback');paintCallback();},bridge(){resolveBridge();},snapshot:()=>({build,rootCalls,gateCalls,updates,trace:[...trace],errors:[...errors],physical_dom_paint_certified:false,native_runtime_executed:false})};
}
