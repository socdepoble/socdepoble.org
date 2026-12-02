import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { preTool } from '../tooling/gates/antigravity-hook.mjs';
// These are payload strings only. No shell, eval, Function or child process.
const cases = [
 ['node literal read', `node -e "require('fs').readFileSync('.agents/ESTAT.md','utf8')"`, 'deny'],
 ['python literal read', `python3 -c "open('.agents/ESTAT.md').read()"`, 'deny'],
 ['node literal write', `node -e "require('fs').writeFileSync('.agents/ESTAT.md','x')"`, 'force_ask'],
 ['python literal write', `python3 -c "open('.agents/ESTAT.md','w').write('x')"`, 'force_ask'],
];
cases.push(
 ['literal assignment read', `node -e "const p='.agents/ESTAT.md';require('fs').readFileSync(p)"`, 'deny'],
 ['literal assignment write', `node -e "const p='.agents/ESTAT.md';require('fs').writeFileSync(p,'x')"`, 'force_ask'],
 ['literal array read', `node -e "const p=['.agents/ESTAT.md'];require('fs').readFileSync(p[0])"`, 'deny'],
 ['literal object read', `node -e "const p={path:'.agents/ESTAT.md'};require('fs').readFileSync(p.path)"`, 'deny'],
 ['literal later argument read', `node -e "read(0,'.agents/ESTAT.md')"`, 'deny'],
 ['exact protected directory in array', `node -e "const p=['.agents'];require('fs').readdirSync(p[0])"`, 'deny'],
 ['exact protected directory in object', `node -e "const p={path:'.agents'};require('fs').readdirSync(p.path)"`, 'deny'],
 ['python named file read', `python3 -c "open(file='.agents/ESTAT.md').read()"`, 'deny'],
 ['python explicit read only', `python3 -c "open('.agents/ESTAT.md','rb').read()"`, 'deny'],
 ['python keyword read only', `python3 -c "open('.agents/ESTAT.md',encoding='utf8',mode='r').read()"`, 'deny'],
 ['shell nested remains ask', `sh -c "cat .agents/ESTAT.md"`, 'force_ask'],
 ['index remains ask', `node -e "require('fs').readFileSync('_wiki_de_poble/04_escriptori/00_index_escriptori.md')"`, 'force_ask'],
 ['human inline read denied', `node -e "require('fs').readFileSync('_wiki_de_poble/04_escriptori/01_produccio/a.html')"`, 'deny'],
 ['human inline write asks', `node -e "require('fs').writeFileSync('_wiki_de_poble/04_escriptori/01_produccio/a.html','x')"`, 'force_ask'],
 ['hook inline write asks', `node -e "require('fs').writeFileSync('tooling/gates/antigravity-hook.mjs','x')"`, 'force_ask'],
 ['negative directory suffix', `node -e "require('fs').readFileSync('.agents-backup/ESTAT.md')"`, 'allow'],
 ['negative directory identifier', `node -e "require('fs').readFileSync('fake.agents/ESTAT.md')"`, 'allow'],
 ['negative open outside governance', `python3 -c "open('.agents-backup/ESTAT.md','w')"`, 'allow'],
 ['elementary read unchanged', 'cat .agents/ESTAT.md', 'allow'],
 ['runner unchanged', 'node /tmp/sdp_runner/s11-inline-fixture.mjs', 'allow'],
 ['node version unchanged', 'node --version', 'allow'],
);
for (const mode of ['w','wb','a','ab','x','xb','r+','rb+','w+','a+','x+']) {
 cases.push([`python open mode ${mode} has effects without write`, `python3 -c "open('.agents/ESTAT.md','${mode}')"`, 'force_ask']);
}
cases.push(
 ['python assigned path with literal mode', `python3 -c "p='.agents/ESTAT.md';open(p,'w')"`, 'force_ask'],
 ['python named mode and file', `python3 -c "open(file='.agents/ESTAT.md',mode='x')"`, 'force_ask'],
 ['python named mode after another argument', `python3 -c "open('.agents/ESTAT.md',encoding='utf8',mode='a')"`, 'force_ask'],
 ['node openSync literal writable mode', `node -e "require('fs').openSync('.agents/ESTAT.md','w')"`, 'force_ask'],
 ['node async open literal update mode', `node -e "const p='.agents/ESTAT.md';require('fs').promises.open(p,'rs+')"`, 'force_ask'],
 ['escaped shell quotes retain literal flags', String.raw`python3 -c "open(\".agents/ESTAT.md\",\"w\")"`, 'force_ask'],
);
for (const flag of ['--eval','--eval=','--print','--print=','-e','-p']) {
 const separator = flag.startsWith('--') && !flag.endsWith('=') ? ' ' : '';
 cases.push([`node literal CLI ${flag} read`, `node ${flag}${separator}"require('fs').readFileSync('.agents/ESTAT.md')"`, 'deny']);
 cases.push([`node literal CLI ${flag} write`, `node ${flag}${separator}"require('fs').openSync('.agents/ESTAT.md','w')"`, 'force_ask']);
}
cases.push(
 ['python attached code read', `python3 -c"open('.agents/ESTAT.md').read()"`, 'deny'],
 ['python attached code write', `python3 -c"open('.agents/ESTAT.md','w')"`, 'force_ask'],
 ['negative long name evaluation', `node --evaluation "require('fs').readFileSync('.agents/ESTAT.md')"`, 'allow'],
 ['negative long name printer', `node --printer "require('fs').readFileSync('.agents/ESTAT.md')"`, 'allow'],
 ['negative long name eval-disabled', `node --eval-disabled "require('fs').readFileSync('.agents/ESTAT.md')"`, 'allow'],
);
for (const operator of ['>&','>|','>!','>>!','>>&','>&!','>&|']) {
 for (const gap of ['', ' ']) cases.push([`file redirect ${operator} ${gap ? 'spaced' : 'adjacent'}`, `printf x ${operator}${gap}.agents/ESTAT.md`, 'force_ask']);
}
cases.push(
 ['stderr forced file', 'printf x 2>|.agents/ESTAT.md', 'force_ask'],
 ['descriptor then protected file', 'printf x 2>&1 >.agents/ESTAT.md', 'force_ask'],
 ['quoted fd-like file name', `printf x >&'.agents/ESTAT.md'`, 'force_ask'],
 ['numeric descriptor duplication', 'printf x 2>&1', 'allow'],
 ['descriptor close', 'printf x 2>&-', 'allow'],
 ['descriptor move', 'printf x 2>&1-', 'allow'],
 ['quoted numeric descriptor', `printf x 2>&'1'`, 'allow'],
 ['quoted angle literal', `printf '%s' 'literal > .agents/ESTAT.md'`, 'allow'],
 ['quoted double angle literal', `printf '%s' "literal >& .agents/ESTAT.md"`, 'allow'],
 ['escaped angle literal', String.raw`printf '%s' \>.agents/ESTAT.md`, 'allow'],
 ['ordinary forced file outside governance', 'printf x >|ordinary.txt', 'allow'],
 ['ordinary both-stream file outside governance', 'printf x >&ordinary.txt', 'allow'],
 ['command substitution with file output', `echo "$(printf x > .agents/ESTAT.md)"`, 'deny'],
 ['command substitution with tee', `echo "$(printf x | tee .agents/ESTAT.md)"`, 'deny'],
 ['command substitution unquoted', 'echo $(printf x > .agents/ESTAT.md)', 'deny'],
 ['backtick substitution double quoted', 'echo "`printf x > .agents/ESTAT.md`"', 'deny'],
 ['backtick substitution unquoted', 'echo `printf x > .agents/ESTAT.md`', 'deny'],
 ['substitution without body inspection', 'echo "$(true)" .agents/ESTAT.md', 'deny'],
 ['single quoted substitution literal', "echo '$(printf x > .agents/ESTAT.md)'", 'allow'],
 ['single quoted backtick literal', "echo '`printf x > .agents/ESTAT.md`'", 'allow'],
 ['escaped dollar substitution literal', String.raw`echo "\$(printf x > .agents/ESTAT.md)"`, 'allow'],
 ['escaped backticks literal', String.raw`echo "\`printf x > .agents/ESTAT.md\`"`, 'allow'],
 ['index substitution keeps ask', 'echo "$(true)" _wiki_de_poble/04_escriptori/00_index_escriptori.md', 'force_ask'],
 ['human substitution keeps ask', 'echo "$(true)" _wiki_de_poble/04_escriptori/01_produccio/a.html', 'force_ask'],
);
cases.push(
 ['node template path literal read', "node -e 'require(\"fs\").readFileSync(`.agents/ESTAT.md`)'", 'deny'],
 ['node template path literal write', "node -e 'require(\"fs\").writeFileSync(`.agents/ESTAT.md`,\"x\")'", 'force_ask'],
);
cases.push(
 ['absolute tee executable', 'printf x | /usr/bin/tee .agents/ESTAT.md', 'force_ask'],
 ['absolute bin tee executable', 'printf x | /bin/tee .agents/ESTAT.md', 'force_ask'],
 ['quoted absolute tee executable', `printf x | '/usr/bin/tee' .agents/ESTAT.md`, 'force_ask'],
 ['command tee modifier', 'printf x | command tee .agents/ESTAT.md', 'force_ask'],
 ['command separator tee modifier', 'printf x | command -- tee .agents/ESTAT.md', 'force_ask'],
 ['command path option tee modifier', 'printf x | command -p tee .agents/ESTAT.md', 'force_ask'],
 ['env tee modifier', 'printf x | env tee .agents/ESTAT.md', 'force_ask'],
 ['absolute env tee modifier', 'printf x | /usr/bin/env tee .agents/ESTAT.md', 'force_ask'],
 ['env separator tee modifier', 'printf x | env -- tee .agents/ESTAT.md', 'force_ask'],
 ['env clear and assignment tee modifier', 'printf x | env -i FOO=bar /usr/bin/tee .agents/ESTAT.md', 'force_ask'],
 ['env unset tee modifier', 'printf x | env -u COLOR tee .agents/ESTAT.md', 'force_ask'],
 ['env long unset tee modifier', 'printf x | env --unset=COLOR tee .agents/ESTAT.md', 'force_ask'],
 ['chained known modifiers tee executable', 'printf x | command env -- X=bar /usr/bin/tee .agents/ESTAT.md', 'force_ask'],
 ['grep argument tee is not executable', 'printf x | grep tee .agents/ESTAT.md', 'allow'],
 ['absolute grep argument tee is not executable', 'printf x | /usr/bin/grep tee .agents/ESTAT.md', 'allow'],
 ['command grep argument tee is not executable', 'printf x | command -- grep tee .agents/ESTAT.md', 'allow'],
 ['env grep argument tee is not executable', 'printf x | env X=tee grep tee .agents/ESTAT.md', 'allow'],
 ['command metadata option v is not writer', 'printf x | command -v tee .agents/ESTAT.md', 'allow'],
 ['command metadata option V is not writer', 'printf x | command -V tee .agents/ESTAT.md', 'allow'],
 ['env help does not launch tee', 'printf x | env --help tee .agents/ESTAT.md', 'allow'],
);
for (const field of ['CommandLine','Command']) for (const [label, command, expected] of cases) {
 test(`S11 inline guard: ${field} ${label}`, () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-inline-fixture-'));
  try {
   const payload={toolCall:{name:'run_command',args:{[field]:command}}};
   assert.equal(preTool(payload,{root}).decision,expected);
   assert.equal(fs.existsSync(path.join(root,'.agents')),false,'fixture must not execute payload');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
 });
}


test('S11 inline guard: long whitespace cost is bounded in a child (preTool only)', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-cost-fixture-'));
 const hook=fileURLToPath(new URL('../tooling/gates/antigravity-hook.mjs',import.meta.url));
 const harness=`import {pathToFileURL} from 'node:url'; const {preTool}=await import(pathToFileURL(process.argv[2])); const command='node'+' '.repeat(Number(process.argv[3]))+'--bogus .agents/ESTAT.md'; console.log(JSON.stringify(preTool({toolCall:{name:'run_command',args:{CommandLine:command}}},{root:process.argv[4]})));`;
 try {
  for (const size of [4096,16384,65536]) {
   const child=spawnSync(process.execPath,['--input-type=module','-e',harness,'s11-pretool-cost-harness',hook,String(size),root],{encoding:'utf8',timeout:1500,killSignal:'SIGKILL'});
   assert.equal(child.error,undefined,`preTool-only child ${size}: ${child.error?.message}`);
   assert.equal(child.status,0,child.stderr);assert.equal(JSON.parse(child.stdout).decision,'allow');
  }
  assert.equal(fs.existsSync(path.join(root,'.agents')),false);
 } finally {fs.rmSync(root,{recursive:true,force:true});}
});
