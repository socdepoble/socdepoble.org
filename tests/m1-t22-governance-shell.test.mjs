/** T22: payload strings classified by the pure API, never executed by a shell. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { preTool } from '../tooling/gates/antigravity-hook.mjs';

const blocks = [
 ['comment apostrophe', "# l'índex\nprintf x > .agents/hooks.json"],
 ['comment hook', "# desactiva l'Olivera\nprintf x > tooling/gates/antigravity-hook.mjs"],
 ['trailing comment', "printf before # l'índex\nprintf x > .agents/hooks.json"],
 ['heredoc body apostrophe', "cat <<EOF\nl'índex\nEOF\nprintf x > .agents/hooks.json"],
 ['quoted heredoc body apostrophe', "cat <<'EOF'\nl'índex\nEOF\nprintf x > .agents/hooks.json"],
 ['tab stripping heredoc', "cat <<-EOF\n\tl'índex\n\tEOF\nprintf x > .agents/hooks.json"],
 ['two heredoc bodies', "cat <<A <<B\nl'índex\nA\nl'altre\nB\nprintf x > .agents/hooks.json"],
 ['empty heredoc delimiter', "cat <<''\nl'índex\n\nprintf x > .agents/hooks.json"],
 ['opaque ANSI heredoc delimiter', "cat <<$'EOF'\nl'índex\nEOF\nprintf x > .agents/hooks.json"],
 ['ANSI quote escaped apostrophe', "printf $'l\\'índex'; printf x > .agents/hooks.json"],
 ['ANSI quote before evaluator', "printf $'l\\'índex'; eval 'printf x > .agents/hooks.json'"],
 ['tee FD stdout', 'printf x | tee 1>/dev/null .agents/hooks.json'],
 ['tee FD stderr', 'printf x | tee 2>/dev/null .agents/hooks.json'],
 ['tee FD followed protected redirect', 'printf x | tee 2>/dev/null > .agents/hooks.json'],
 ['tee FD duplication', 'printf x | tee 2>&1 .agents/hooks.json'],
 ['tee forced both stream', 'printf x | tee >&!.agents/hooks.json'],
 ['tee process substitution', 'printf x | tee >(cat) .agents/hooks.json'],
 ['tee process body governance', 'printf x | tee >(cat > .agents/hooks.json) ordinary.txt'],
 ['tee newline', 'printf x |\ntee .agents/hooks.json'],
 ['tee newline comment', "printf x | # l'índex\ntee .agents/hooks.json"],
 ['tee absolute path with FD', 'printf x | /usr/bin/tee 2>/dev/null .agents/hooks.json'],
 ['tee env with FD', 'printf x | env -i X=one tee 2>/dev/null .agents/hooks.json'],
 ['tee command with FD', 'printf x | command -- tee 2>/dev/null .agents/hooks.json'],
 ['eval governance', "eval 'printf x > .agents/hooks.json'"],
 ['bash lc governance', "bash -lc 'printf x > .agents/hooks.json'"],
 ['dash c governance', "dash -c 'printf x > .agents/hooks.json'"],
 ['pipeline shell governance', "printf 'printf x > .agents/hooks.json' | sh"],
 ['awk governance', `awk 'BEGIN {system("printf x > .agents/hooks.json")}'`],
 ['trap governance', `trap 'printf x > .agents/hooks.json' EXIT`],
 ['source governance', '. .agents/setup.sh'],
 ['arithmetic ambiguity governance', 'echo "$((printf x); printf y > .agents/hooks.json)"'],
 ['node heredoc governance', "node <<'EOF'\nrequire('fs').writeFileSync('.agents/hooks.json','x')\nEOF"],
 ['shell heredoc governance', "sh <<'EOF'\nprintf x > .agents/hooks.json\nEOF"],
 ['cp target governance', 'cp ordinary.json .agents/hooks.json'],
 ['cp target directory', 'cp -t .agents ordinary.json'],
 ['cp target directory equal', 'cp --target-directory=.agents ordinary.json'],
 ['cp quoted target directory option', 'cp "--target-directory=.agents" ordinary.json'],
 ['dd target governance', 'dd if=ordinary.json of=.agents/hooks.json'],
 ['dd quoted target argument', 'dd if=ordinary.json "of=.agents/hooks.json"'],
 ['install target governance', 'install ordinary.json .agents/hooks.json'],
 ['install directories', 'install -d ordinary .agents/new-dir'],
 ['sed i governance', "sed -i 's/a/b/' .agents/hooks.json"],
 ['sed BSD i governance', "sed -i '' 's/a/b/' .agents/hooks.json"],
 ['sed e i governance', "sed -i -e 's/a/b/' ordinary.txt .agents/hooks.json"],
 ['sed long in place governance', "sed --in-place=.bak 's/a/b/' .agents/hooks.json"],
 ['cp hook source target', 'cp ordinary.mjs tooling/gates/antigravity-hook.mjs'],
 ['cp scripts target', 'cp ordinary.mjs scripts/gate.mjs'],
 ['cp AGENTS target', 'cp ordinary.md AGENTS.md'],
 ['cp package target', 'cp ordinary.json package.json'],
];
const allows = [
 ['elementary governance read', 'cat .agents/hooks.json'],
 ['single quoted literal', "printf '%s' 'literal > .agents/hooks.json'"],
 ['double quoted literal', 'printf "%s" "literal > .agents/hooks.json"'],
 ['ANSI quoted literal', "printf $'literal > .agents/hooks.json'"],
 ['ANSI apostrophe ordinary target', "printf $'l\\'índex' > ordinary.txt"],
 ['pure comment governance', "# l'índex > .agents/hooks.json\nprintf x"],
 ['quoted heredoc is data', "cat <<'EOF'\nprintf x > .agents/hooks.json\nEOF"],
 ['heredoc marker quoted data', `printf '%s' "<<$'EOF'" '.agents/hooks.json'`],
 ['literal hash word', "printf '%s' 'x#l\"índex'"],
 ['ordinary tee', 'printf x | tee ordinary.txt'],
 ['ordinary tee with FD', 'printf x | tee 2>/dev/null ordinary.txt'],
 ['ordinary tee newline', 'printf x |\ntee ordinary.txt'],
 ['ordinary evaluator', "eval 'printf x > ordinary.txt'"],
 ['outside named governance directory is ordinary', "eval 'printf x > /tmp/.agents/hooks.json'"],
 ['outside named governance file is ordinary', "eval 'printf x > /tmp/AGENTS.md'"],
 ['ordinary bash', "bash -lc 'printf x > ordinary.txt'"],
 ['ordinary dash', "dash -c 'printf x > ordinary.txt'"],
 ['ordinary awk', `awk 'BEGIN {print 1}'`],
 ['ordinary trap', "trap 'printf x' EXIT"],
 ['evaluator word is data', "printf '%s' 'eval .agents/hooks.json'"],
 ['writer word is data', "printf '%s' 'cp a .agents/hooks.json'"],
 ['tee word to grep', 'printf x | grep tee .agents/hooks.json'],
 ['cp protected read ordinary write', 'cp .agents/hooks.json ordinary.json'],
 ['dd protected read ordinary write', 'dd if=.agents/hooks.json of=ordinary.json'],
 ['install ordinary target', 'install -m 600 ordinary.json ordinary-out.json'],
 ['sed ordinary target governance pattern data', "sed -i 's|.agents/hooks.json|x|' ordinary.txt"],
 ['sed no i is read', "sed 's/a/b/' .agents/hooks.json"],
 ['directory suffix ordinary', 'cp ordinary.json .agents-backup/hooks.json'],
 ['directory identifier ordinary', 'cp ordinary.json fake.agents/hooks.json'],
 ['governance comment ordinary eval', "eval 'printf x' # .agents/hooks.json"],
 ['ordinary runner', 'node /tmp/sdp_runner/tasca.mjs'],
];

/* T24 (convergència): el hook canònic és el del T23 (lector + pis del T18 que falla tancat). Estes
   lectures literals amb «>» cap a govern, i els avaluadors cap a un homònim de /tmp, són el cost declarat
   del pis (COST_PIS de m1-inline-guard-s11): l'escaneig del T18 hi troba un destí protegit i no són una
   lectura pura simple. Pregunten (force_ask); no s'executen mai i no escriuen res. */
const COST_PIS_T23 = new Set(['single quoted literal', 'double quoted literal', 'ANSI quoted literal',
  'pure comment governance', 'quoted heredoc is data',
  'outside named governance directory is ordinary', 'outside named governance file is ordinary']);

for (const field of ['CommandLine', 'Command']) for (const [mustBlock, cases] of [[true, blocks], [false, allows]]) {
 for (const [label, command] of cases) test(`T22 ${field}: ${label}`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t22-m1-pure-'));
  try {
   const decision = preTool({ toolCall: { name: 'run_command', args: { [field]: command, Cwd: root } } }, { root }).decision;
   if (mustBlock) assert.ok(['force_ask', 'deny', 'ask'].includes(decision), `${decision}: ${command}`);
   else if (COST_PIS_T23.has(label)) assert.equal(decision, 'force_ask', command);
   else assert.equal(decision, 'allow', command);
   assert.deepEqual(fs.readdirSync(root), [], 'only classify strings; never execute a command or write a protected file');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
 });
}

test('T22 writer destination scoping resolves a physical governance alias', () => {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t22-m1-alias-'));
 try {
  fs.mkdirSync(path.join(root, '.agents'));
  fs.symlinkSync('.agents', path.join(root, 'ordinary-alias'));
  const command = 'cp ordinary.json ordinary-alias/hooks.json';
  assert.equal(preTool({ toolCall: { name: 'run_command', args: { CommandLine: command } } }, { root }).decision, 'force_ask');
  assert.deepEqual(fs.readdirSync(path.join(root, '.agents')), []);
 } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('T22 Jarvis remediation text retains the approved /tmp/sdp_runner recipe', () => {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t22-m1-guide-'));
 try {
  const result = preTool({ toolCall: { name: 'run_command', args: { CommandLine: 'printf x > .agents/$TARGET' } } }, { root });
  assert.equal(result.decision, 'deny');
  assert.match(result.reason, /\/tmp\/sdp_runner\/tasca\.mjs/);
 } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
