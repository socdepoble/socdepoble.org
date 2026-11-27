/** IDEA-384 · Cos públic separat del manifest OpenGraph. Sense execució al navegador.
 * DOMPurify és l'únic sanejador; text i metadades s'insereixen amb textContent.
 */
import {createRequire} from 'node:module';
import path from 'node:path';
import {parseMarkdown} from '../../src/sections/wiki-de-poble/parseMarkdown.js';
import {emmascaraCamins} from '../wiki/lib/publication-policy.mjs';
import {emmascaraInfraPrivada} from '../wiki/lib/public-skills.mjs';

const MAX_COS=2*1024*1024;
const SECRET=/(?:\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{10,}|\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
function comprovaDescodificat(value) {
  if(textPublic(value)!==value)throw new Error('Cos editorial amb infraestructura privada codificada.');
}
export function textPublic(value) {
  if(typeof value!=='string')return '';
  if(Buffer.byteLength(value)>MAX_COS)throw new Error('Cos editorial massa gran.');
  if(SECRET.test(value))throw new Error('Cos editorial amb possible secret: no es publica.');
  return emmascaraInfraPrivada(emmascaraCamins(value)).replace(/\r\n?/g,'\n');
}
export function creaRenderitzadorCos({policyRoot,JSDOM}={}) {
  const require=createRequire(path.resolve(policyRoot||process.cwd(),'package.json'));
  JSDOM??=require('jsdom').JSDOM;
  const dom=new JSDOM('<!doctype html><html><body></body></html>');
  const purifica=require('dompurify')(dom.window);
  const config={ALLOWED_TAGS:['p','h1','h2','h3','h4','h5','h6','ul','ol','li','dl','dt','dd','blockquote','pre','code','strong','em','b','i','u','s','del','br','hr','a','table','thead','tbody','tfoot','tr','th','td','caption','figure','figcaption','section','article','div','span','details','summary','abbr','time','sup','sub','kbd','samp'],
    ALLOWED_ATTR:['href','title','lang','datetime','colspan','rowspan','scope','start','reversed'],ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,
    ALLOWED_URI_REGEXP:/^(?:(?:https?|mailto):|\/(?!\/)|#|\?|[A-Za-z0-9_-]+(?:[/.?#]|$))/i};
  function render(entry,body={format:'text',content:''}) {
    const d=dom.window.document;
    for(const value of [entry.title,entry.description]) {
      const probe=d.createElement('template');probe.innerHTML=textPublic(value);
      comprovaDescodificat(probe.content.textContent);
      for(const node of probe.content.querySelectorAll('*'))for(const attribute of node.attributes)comprovaDescodificat(attribute.value);
    }
    const main=d.createElement('main');main.setAttribute('data-sdp-ssr-body','');
    const article=d.createElement('article');main.append(article);
    const h=d.createElement('h1');h.textContent=textPublic(entry.title);article.append(h);
    const lead=d.createElement('p');lead.textContent=textPublic(entry.description);article.append(lead);
    const content=textPublic(body.content||'');
    if(body.format==='html'||body.format==='markdown') {
      // Comprovem també el text decodificat: cap secret pot esquivar la porta amb entitats HTML.
      const probe=d.createElement('template');probe.innerHTML=content;
      comprovaDescodificat(probe.content.textContent);
      const html=body.format==='markdown'?parseMarkdown(content):content;
      const clean=purifica.sanitize(html,config);
      const section=d.createElement('section');section.innerHTML=clean;
      comprovaDescodificat(section.textContent);
      for(const node of section.querySelectorAll('*'))for(const attribute of node.attributes) {
        let value=attribute.value;comprovaDescodificat(value);
        if(attribute.name==='href')for(let i=0;i<4;i++) {
          let decoded;try{decoded=decodeURIComponent(value);}catch{break;}
          comprovaDescodificat(decoded);if(decoded===value)break;
          if(i===3)throw new Error('URL editorial amb massa capes de codificació.');
          value=decoded;
        }
      }
      textPublic(section.innerHTML);
      const first=section.firstElementChild;
      if(first?.tagName==='H1'&&first.textContent.trim()===h.textContent.trim())first.remove();
      article.append(section);
    } else {
      for(const paragraph of content.split(/\n\s*\n/).filter(Boolean)) {
        const p=d.createElement('p');p.textContent=paragraph;article.append(p);
      }
    }
    return main.outerHTML;
  }
  function text(entry,body) {
    const container=dom.window.document.createElement('div');container.innerHTML=render(entry,body);
    for(const node of container.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,tr,pre,blockquote,dt,dd,summary,br,hr'))node.append('\n\n');
    return container.textContent.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  return {render,text,close:()=>dom.window.close()};
}

/** No es modifica cap recurs ni cap node del shell fora de l'únic div#root. */
export function posaCosAlShell(html,body,JSDOM) {
  const dom=new JSDOM(html);
  try {
    const roots=dom.window.document.querySelectorAll('[id="root"]');
    if(roots.length!==1||roots[0].tagName!=='DIV'||roots[0].innerHTML.trim())throw new Error('El shell necessita un únic div#root buit.');
    roots[0].innerHTML=body;
    return dom.serialize();
  } finally {dom.window.close();}
}
