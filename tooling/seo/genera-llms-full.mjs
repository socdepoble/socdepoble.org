#!/usr/bin/env node
/** IDEA-384 · Text públic complet, determinista i separat dels recursos de l'app.
 * Comparteix projecció, frontera Wiki/skills i sanejador amb el prerender.
 * No inclou cap ruta noindex ni el lot veïnal. El snapshot conserva els huit camps:
 * d'una publicació remota només podem publicar l'entradeta autoritzada.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildSocialManifest,llegixSnapshot,normalizedKey} from './build-social-manifest.mjs';
import {creaRenderitzadorCos} from './cos-editorial.mjs';
import {directoriPublicReal,projectaSkills} from '../wiki/lib/public-skills.mjs';
import {parseFrontmatter} from '../wiki/lib/frontmatter.mjs';
import {publicWikiFlags,confinedFile} from '../wiki/lib/publication-policy.mjs';

export const RUTA_LLMS_FULL='public/llms-full.txt';
const sha=text=>createHash('sha256').update(text).digest('hex');
export async function projectaLlmsFull({root=process.cwd(),policyRoot=root,origin='https://socdepoble.org',publicSnapshot=[],imageOrigins=[]}={}) {
  const {manifest,evidence,bodies}=await buildSocialManifest({root,policyRoot,origin,publicSnapshot,imageOrigins,includeBodies:true});
  const entries=Object.entries(manifest.routes).filter(([key,entry])=>entry.index!==false&&evidence.origens[key]!=='veinal');
  // Les skills públiques tenen un canal propi /md/skills, no necessiten existir al wikiManifest.
  // Només títol, descripció i cos de la projecció pública; cap altra clau del frontmatter.
  const skills=projectaSkills(root);
  for(const skill of skills.index.skills) {
    const parsed=parseFrontmatter(skills.fitxers.get(skill.name));
    if(publicWikiFlags(parsed.data).noindex)continue;
    const key=skill.url;
    entries.push([key,{title:skill.title,description:skill.description,canonical:new URL(skill.url,origin).href}]);
    bodies[key]={format:'markdown',content:parsed.body};
  }
  entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
  // També les URL del canal de skills passen per la mateixa porta que les rutes del manifest.
  for(const [,entry] of entries)normalizedKey(entry.canonical,new URL(origin).origin);
  const renderer=creaRenderitzadorCos({policyRoot});
  const lines=['# Sóc de Poble · Contingut públic complet','',
    'Projecció estàtica dels textos editorials i dels documents públics de la Wiki. Els llistats i les fitxes de directori contenen la seua presentació pública; les publicacions remotes contenen només l’entradeta del contracte públic. No inclou esborranys noindex, publicacions veïnals, documents privats, Escriptori ni arxiu.',
    '', '## Índex',''];
  for(const [,entry] of entries)lines.push(`- ${entry.title.replace(/\s+/g,' ')} — ${entry.canonical}`);
  lines.push('');
  try {
    for(const [key,entry] of entries)lines.push('---','',`URL: ${entry.canonical}`,'',renderer.text(entry,bodies[key]),'');
  } finally {renderer.close();}
  const text=lines.join('\n');
  for(const [label,digest] of Object.entries(evidence.sources)) {
    if(label.startsWith('projection:'))continue;
    const base=label.startsWith('policy:')?policyRoot:root;
    const rel=label.startsWith('policy:')?label.slice(7):label;
    const file=confinedFile(base,path.resolve(base,rel));
    if(!file||sha(fs.readFileSync(file))!==digest)throw new Error('Una font ha canviat durant la projecció llms-full.');
  }
  return {text,evidence:{schema:'sdp.llms-full.v1',hash:sha(text),bytes:Buffer.byteLength(text),routes:entries.length,skills:skills.index.skills.filter(s=>!publicWikiFlags(parseFrontmatter(skills.fitxers.get(s.name)).data).noindex).length,hashSrc:evidence.hashSrc,hashBodies:sha(JSON.stringify(entries.map(([key])=>[key,bodies[key]]))),sources:evidence.sources}};
}

/** Abans de cap escriptura, valida totes les eixides: cap symlink ni arbre extern. */
export function escriuLlmsFull(root,projection,{dist=false}={}) {
  root=fs.realpathSync(root);
  const publicDir=directoriPublicReal(root,'public',true);
  const targets=[path.join(publicDir,'llms-full.txt')];
  if(dist) {
    const dir=path.join(root,'dist');
    const st=fs.lstatSync(dir);if(st.isSymbolicLink()||!st.isDirectory())throw new Error('dist ha de ser una carpeta real.');
    targets.push(path.join(dir,'llms-full.txt'));
  }
  for(const file of targets) {
    try {const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw new Error('Eixida llms-full no regular.');}
    catch(error) {if(error.code!=='ENOENT')throw error;}
  }
  for(const file of targets)fs.writeFileSync(file,projection.text,{flag:'w'});
  return projection.evidence;
}
async function main(argv) {
  const args={};
  for(let i=0;i<argv.length;i++) {
    const key=argv[i];
    if(['--escriu','--comprova','--dist'].includes(key)){if(args[key])throw new Error('Argument duplicat.');args[key]=true;}
    else if(['--root','--origin','--snapshot','--policy-root','--evidence'].includes(key)&&argv[i+1]&&!args[key])args[key]=argv[++i];
    else throw new Error('Ús: --root DIR [--snapshot JSON] [--dist] --escriu | --comprova');
  }
  if(Boolean(args['--escriu'])===Boolean(args['--comprova']))throw new Error('Trieu --escriu o --comprova.');
  const root=path.resolve(args['--root']||'.');
  const projection=await projectaLlmsFull({root,policyRoot:args['--policy-root']||root,origin:args['--origin']||'https://socdepoble.org',publicSnapshot:args['--snapshot']?llegixSnapshot(args['--snapshot']):[]});
  if(args['--escriu'])escriuLlmsFull(root,projection,{dist:args['--dist']});
  else {
    const files=[path.join(root,RUTA_LLMS_FULL),...(args['--dist']?[path.join(root,'dist/llms-full.txt')]:[])];
    for(const file of files){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||fs.readFileSync(file,'utf8')!==projection.text)throw new Error('llms-full.txt desactualitzat o no regular.');}
  }
  if(args['--evidence'])fs.writeFileSync(args['--evidence'],JSON.stringify(projection.evidence,null,2)+'\n');
  console.log(JSON.stringify({valid:true,...projection.evidence,sources:undefined}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
