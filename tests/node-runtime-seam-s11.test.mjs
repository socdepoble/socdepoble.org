import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=process.env.SDP_T4_AUDIT_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const gates=['frontissa-contingut.mjs','porta-taxonomia.mjs','porta-plantilla-viva.mjs','git-staged.mjs'];
function fixture(t,{failure=-1,pin=true}={}){
 const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'sdp-t4-node-seam-')));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(const name of ['tooling/hooks/node-runtime.mjs','.node-version','.husky/pre-commit']){
  const target=path.join(dir,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,name),target);
 }
 // Gauntlet v1.2.30 S8-HOOK-01 · El fixture fixa el Node que l'executa: la CI declarada (22.20.0) no és la .node-version del repositori.
 fs.writeFileSync(path.join(dir,'.node-version'),process.versions.node+'\n');
 fs.writeFileSync(path.join(dir,'package.json'),'{}');
 fs.mkdirSync(path.join(dir,'tooling/gates'),{recursive:true});
 for(const [i,name]of gates.entries())fs.writeFileSync(path.join(dir,'tooling/gates',name),`import fs from 'node:fs';fs.appendFileSync(process.env.SDP_GATE_LOG,${JSON.stringify(name+'\n')});process.exit(${i===failure?7:0});\n`);
 const init=spawnSync('/usr/bin/git',['init','--quiet'],{cwd:dir});assert.equal(init.status,0);
 if(pin){const p=spawnSync(process.execPath,['tooling/hooks/node-runtime.mjs','pin'],{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);}
 const bin=path.join(dir,'shim');fs.mkdirSync(bin);fs.writeFileSync(path.join(bin,'node'),`#!/bin/sh
case "$1" in
 tooling/hooks/node-runtime.mjs) exec "$SDP_REAL_NODE" "$@" ;;
 *) echo "BYPASS:$*" >> "$SDP_GATE_LOG"; exit 0 ;;
esac
`,{mode:0o700});
 const log=path.join(dir,'gates.log');
 const result=spawnSync('/bin/sh',['.husky/pre-commit'],{cwd:dir,encoding:'utf8',timeout:10000,env:{PATH:bin+':/usr/bin:/bin',SDP_REAL_NODE:process.execPath,SDP_GATE_LOG:log}});
 return {result,lines:fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n'):[]};
}
test('T4: el shim només arranca la guarda; les quatre portes usen el Node absolut validat',t=>{
 const f=fixture(t);assert.equal(f.result.status,0,f.result.stderr);assert.deepEqual(f.lines,gates);
});
test('T4: una porta que falla para la cadena i propaga el seu codi malgrat el shim PATH',t=>{
 const f=fixture(t,{failure:1});assert.equal(f.result.status,7,f.result.stderr);assert.deepEqual(f.lines,gates.slice(0,2));
});
test('T4: sense pin no s’executa cap porta',t=>{
 const f=fixture(t,{pin:false});assert.notEqual(f.result.status,0);assert.deepEqual(f.lines,[]);assert.match(f.result.stderr,/NODE_RUNTIME_DRIFT/);
});
