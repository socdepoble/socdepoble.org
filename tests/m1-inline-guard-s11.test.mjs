import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
/* Gauntlet T22 (troballes M1G-01..04 del Gauntlet integrat 3ab9178e3..feee0ac68): cap sonda que a
   3ab9178e3 era force_ask (o més estricta) torna allow. Les substitucions de comandes cap a govern
   són deny (IDEA-463), com 'command substitution unquoted'. */
const H = '_wiki_de_poble/04_escriptori';
cases.push(
 // M1G-01: comentaris «#», cossos d'heretoc i $'..' no obrin cometes; una cometa oberta falla tancat.
 ['M1G-01 comment apostrophe hooks.json', "# desactiva l'Olivera\nprintf '{}' > .agents/hooks.json", 'force_ask'],
 ['M1G-01 comment apostrophe hook itself', "# l'hook\nprintf x > tooling/gates/antigravity-hook.mjs", 'force_ask'],
 ['M1G-01 comment apostrophe index', `# l'índex\nprintf x > ${H}/00_index_escriptori.md`, 'force_ask'],
 ['M1G-01 comment apostrophe human zone', `# l'html\nprintf x > ${H}/01_produccio/a.html`, 'force_ask'],
 ['M1G-01 comment apostrophe desk document', `# l'escriptori\nprintf x > ${H}/261202_0900_prompt_x.md`, 'force_ask'],
 ['M1G-01 comment apostrophe desk acta', `# l'acta\nprintf x > ${H}/261202_1200_acta_prova.md`, 'force_ask'],
 ['M1G-01 comment apostrophe state', "# escriu l'estat\nprintf x > .agents/ESTAT.md", 'force_ask'],
 ['M1G-01 trailing comment then AGENTS.md', `git commit -m "fix" # l'estat\necho x > AGENTS.md`, 'force_ask'],
 ['M1G-01 colon comments around redirect', ": # l'estat\nprintf x > .agents/ESTAT.md\n: # '", 'force_ask'],
 ['M1G-01 colon comments around substitution', ": # '\necho $(printf x > .agents/ESTAT.md)\n: # '", 'deny'],
 ['M1G-01 quoted heredoc body to /dev/null', "cat <<'EOF' > /dev/null\nl'estat\nEOF\nprintf x > .agents/ESTAT.md", 'force_ask'],
 ['M1G-01 quoted heredoc body to tmp', "cat <<'EOF' > /tmp/a\nl'estat\nEOF\nprintf x > .agents/ESTAT.md", 'force_ask'],
 ['M1G-01 tab heredoc body', "cat <<-EOF > /tmp/a\n\tl'estat\n\tEOF\nprintf x > .agents/ESTAT.md", 'force_ask'],
 ['M1G-01 unquoted heredoc expands substitution', "cat <<EOF > /tmp/a\nl'estat $(printf x > .agents/ESTAT.md)\nEOF", 'deny'],
 ['M1G-01 ansi-c escaped quote', String.raw`echo $'it\'s'; printf x > .agents/ESTAT.md`, 'force_ask'],
 // Una cometa posterior la tornaria a tancar: sense el lector de cada context, ni fallar tancat ho veuria.
 ['M1G-01 comment apostrophe rebalanced later', "# l'estat\nprintf x > .agents/ESTAT.md ; echo \\'", 'force_ask'],
 ['M1G-01 heredoc apostrophe rebalanced later', "cat <<'EOF' > /dev/null\nl'estat\nEOF\nprintf x > .agents/ESTAT.md ; echo \\'", 'force_ask'],
 ['M1G-01 ansi-c quote rebalanced later', String.raw`echo $'it\'s' ; printf x > .agents/ESTAT.md ; echo \'`, 'force_ask'],
 ['M1G-01 comment after redirect', "printf x > .agents/ESTAT.md # it's fine", 'force_ask'],
 ['M1G-01 redirect inside comment stays ask', 'echo hi # > .agents/x', 'force_ask'],
 ['M1G-01 open single quote fails closed', "cat .agents/ESTAT.md; echo 'x > .agents/hooks.json", 'force_ask'],
 ['M1G-01 open double quote fails closed', `echo "l'estat de .agents`, 'force_ask'],
 ['M1G-01 open ansi-c quote fails closed', String.raw`echo $'it\'s; printf x > .agents/ESTAT.md`, 'force_ask'],
 ['M1G-01 open herestring word fails closed', "cat <<< 'x ; printf y > .agents/hooks.json", 'force_ask'],
 ['M1G-01 nesting beyond the reader fails closed', `cat .agents/ESTAT.md > ${'>('.repeat(7)}cat${')'.repeat(7)}`, 'force_ask'],
 ['M1G-03 tee in nested process substitution', `printf x > ${'>('.repeat(3)}tee .agents/hooks.json${')'.repeat(3)}`, 'force_ask'],
 // M1G-03: tee darrere de redireccions, de substitucions de procés i de salts de línia.
 ['M1G-03 tee after stderr redirect', 'printf x | tee 2>/dev/null .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after stderr redirect hooks.json', "printf '{}' | tee 2>/dev/null .agents/hooks.json", 'force_ask'],
 ['M1G-03 tee append after stderr redirect hook', 'printf x | tee -a 2>/dev/null tooling/gates/antigravity-hook.mjs', 'force_ask'],
 ['M1G-03 tee after stderr redirect AGENTS.md', 'printf x | tee 2>/dev/null AGENTS.md', 'force_ask'],
 ['M1G-03 tee after stderr redirect human zone', `printf x | tee 2>/dev/null ${H}/01_produccio/a.html`, 'force_ask'],
 ['M1G-03 tee after stderr redirect desk document', `printf x | tee 2>/dev/null ${H}/260101_0000_prompt_x.md`, 'force_ask'],
 ['M1G-03 tee after input redirect', 'printf x | tee < /dev/null .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee separator then redirect', 'printf x | tee -- 2>/dev/null .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after stdout redirect', 'echo x | tee >/dev/null .agents/hooks.json', 'force_ask'],
 ['M1G-03 tee after spaced stdout redirect', 'echo x | tee > /dev/null .agents/hooks.json', 'force_ask'],
 ['M1G-03 tee after process substitution', 'printf x | tee >(cat) .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after nested process substitution', 'printf x | tee >(cat >/dev/null) .agents/ESTAT.md >/dev/null', 'force_ask'],
 ['M1G-03 tee after pipe newline', 'printf x |\ntee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after pipe newline and indent', 'cat a |\n  tee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after pipe newline then redirect', 'printf x |\ntee .agents/ESTAT.md >/dev/null', 'force_ask'],
 ['M1G-03 tee after pipe line continuation', 'printf x | \\\ntee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after pipe comment', 'printf x | # c\ntee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after stderr pipe', 'printf x |& tee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee after heredoc body', 'cat <<EOF |\nx\nEOF\ntee .agents/ESTAT.md', 'force_ask'],
 ['M1G-03 tee inside output process substitution', 'printf x > >(tee .agents/ESTAT.md)', 'force_ask'],
 ['M1G-03 tee target before redirect unchanged', 'printf x | tee .agents/ESTAT.md 2>/dev/null', 'force_ask'],
 // M1G-02: avaluadors de cadenes amb redirecció entre cometes cap a govern.
 ['M1G-02 eval double quoted', 'eval "printf x > .agents/ESTAT.md"', 'force_ask'],
 ['M1G-02 eval single quoted', "eval 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 eval index', `eval "printf x > ${H}/00_index_escriptori.md"`, 'force_ask'],
 ['M1G-02 eval expansion denied', `eval 'printf x > .agents/$f'`, 'deny'],
 ['M1G-02 printf piped to sh', "printf '%s' 'printf x > .agents/ESTAT.md' | sh", 'force_ask'],
 ['M1G-02 echo piped to bash', "echo 'printf x > .agents/ESTAT.md' | bash", 'force_ask'],
 ['M1G-02 piped to shell after newline', "echo 'printf x > .agents/ESTAT.md' |\nsh", 'force_ask'],
 ['M1G-02 herestring to bash', "bash <<< 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 bash -lc hooks.json', "bash -lc 'printf {} > .agents/hooks.json'", 'force_ask'],
 ['M1G-02 bash -lc state', "bash -lc 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 bash -lc append', "bash -lc 'printf x >> .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 bash -lc hook itself', "bash -lc 'printf x > tooling/gates/antigravity-hook.mjs'", 'force_ask'],
 ['M1G-02 bash -lc tee', "bash -lc 'printf x | tee .agents/hooks.json'", 'force_ask'],
 ['M1G-02 bash -lc AGENTS.md', "bash -lc 'printf x > AGENTS.md'", 'force_ask'],
 ['M1G-02 bash -lc human zone', `bash -lc 'printf x > ${H}/01_produccio/a.html'`, 'force_ask'],
 ['M1G-02 bash -lc index', `bash -lc 'printf x > ${H}/00_index_escriptori.md'`, 'force_ask'],
 ['M1G-02 sh -xc', "sh -xc 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 sh -xc with stderr redirect', "sh -xc 'printf x > .agents/ESTAT.md' 2>/dev/null", 'force_ask'],
 ['M1G-02 zsh -fc', "zsh -fc 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 bash -ic', "bash -ic 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 absolute bash -lc', '/bin/bash -lc "printf x > .agents/ESTAT.md"', 'force_ask'],
 ['M1G-02 dash -c', "dash -c 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 ksh -c', "ksh -c 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 mksh -c', "mksh -c 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 fish -c', "fish -c 'printf x > .agents/ESTAT.md'", 'force_ask'],
 ['M1G-02 awk print redirect', `awk 'BEGIN{print "x" > ".agents/ESTAT.md"}'`, 'force_ask'],
 ['M1G-02 awk print append', `awk 'BEGIN{print "x" >> ".agents/ESTAT.md"}' /dev/null`, 'force_ask'],
 ['M1G-02 trap', "trap 'printf x > .agents/ESTAT.md' EXIT", 'force_ask'],
 ['M1G-02 git alias bang', "git -c alias.z='!printf x > .agents/ESTAT.md' z", 'force_ask'],
 ['M1G-02 osascript shell script', `osascript -e 'do shell script "printf x > .agents/ESTAT.md"'`, 'force_ask'],
 // M1G-04: «$((ordre); …)» és substitució de comandes, no aritmètica.
 ['M1G-04 quoted arithmetic-looking substitution', 'echo "$((printf x > .agents/ESTAT.md); true)"', 'deny'],
 ['M1G-04 unquoted arithmetic-looking substitution', 'echo $((printf x > .agents/ESTAT.md); true)', 'deny'],
 ['M1G-04 arithmetic-looking substitution hook', 'echo "$((printf x > tooling/gates/antigravity-hook.mjs); true)"', 'deny'],
 ['M1G-04 arithmetic-looking substitution human zone', `echo "$((printf x > ${H}/01_produccio/a.md); true)"`, 'force_ask'],
 ['M1G-04 arithmetic-looking substitution index', `echo "$((printf x > ${H}/00_index_escriptori.md); true)"`, 'force_ask'],
 ['M1G-04 unclosed arithmetic fails closed', 'echo "$((1+2" .agents/ESTAT.md', 'deny'],
 // Controls de falsos positius: continuen en allow.
 ['control comment apostrophe read', "# llig l'estat\ncat .agents/ESTAT.md", 'allow'],
 ['control trailing comment apostrophe', "git log --oneline -3 -- .agents/ # l'estat", 'allow'],
 ['control commit message apostrophe', `git commit -m "T22: l'analitzador del hook" -- tooling/gates/antigravity-hook.mjs`, 'allow'],
 ['control commit heredoc apostrophe', "git commit -F - <<'EOF'\nfix(hook): l'escaneig de .agents i tooling\nEOF", 'allow'],
 ['control heredoc note apostrophe', "cat <<'EOF' > /tmp/sdp-nota.md\nl'estat de .agents\nEOF", 'allow'],
 ['control quoted heredoc literal substitution', "cat <<'EOF' > /tmp/sdp-nota.md\nl'estat $(date) de .agents\nEOF", 'allow'],
 ['control agents read', 'cat .agents/ESTAT.md', 'allow'],
 ['control agents listing', 'ls -la .agents/', 'allow'],
 ['control grep quoted angle', 'grep -rn "a > b" .agents/', 'allow'],
 ['control rg quoted angle', 'rg -n "x > .agents" .', 'allow'],
 ['control git grep quoted angle', 'git grep -n ">.agents/" -- tests/ | wc -l', 'allow'],
 ['control grep poble angle', 'git grep -n "Feta al <poble>" -- tooling/', 'allow'],
 ['control tee outside governance', 'grep -rn x .agents/ | tee /tmp/sdp-informe.txt 2>/dev/null', 'allow'],
 ['control awk read', "awk '{print $1}' .agents/ESTAT.md", 'allow'],
 ['control awk comparison', "awk '$2 > 5' .agents/ESTAT.md", 'allow'],
 ['control shell -lc without redirect', "bash -lc 'node tooling/gates/porta-olivera.mjs --informe'", 'allow'],
 ['control shell -lc quoted angle', `bash -lc 'grep -n "a > b" .agents/ESTAT.md'`, 'allow'],
 ['control arithmetic expansion', 'head -n $((3+1)) .agents/ESTAT.md', 'allow'],
 ['control nested arithmetic parentheses', 'echo "$(( (1+2) * 3 ))" .agents/ESTAT.md', 'allow'],
 ['control apostrophe in double quotes then read', `echo "it's" > /tmp/sdp-x.txt; cat .agents/ESTAT.md`, 'allow'],
 ['control ansi-c escaped quote then read', String.raw`echo $'it\'s' ; cat .agents/ESTAT.md`, 'allow'],
 ['control unmatched quote outside governance', "echo 'abc", 'allow'],
);
/* Gauntlet T22, segona passada (esmenes E1-E5 de la revisió hostil i el fals positiu d'awk). */
cases.push(
 // E1: la paraula destí de l'escaneig sense cometes no s'endú «(){}»; els fitxers exactes d'arrel
 // (AGENTS.md, CLAUDE.md, package.json, l'índex i els .md de l'Escriptori) es tornen a protegir.
 ['E1 awk BEGIN print to AGENTS.md', `awk 'BEGIN{print "x" > "AGENTS.md"}'`, 'force_ask'],
 ['E1 awk print to AGENTS.md over /dev/null', `awk '{print > "AGENTS.md"}' /dev/null`, 'force_ask'],
 ['E1 awk print to index', `awk 'BEGIN{print "x" > "${H}/00_index_escriptori.md"}'`, 'force_ask'],
 ['E1 awk print to desk document', `awk 'BEGIN{print "x" > "${H}/261202_0900_prompt_x.md"}'`, 'force_ask'],
 ['E1 eval subshell AGENTS.md', "eval '(printf x > AGENTS.md)'", 'force_ask'],
 ['E1 subshell piped to sh', "echo '(printf x > AGENTS.md)' | sh", 'force_ask'],
 ['E1 bash -lc subshell CLAUDE.md', 'bash -lc "(printf x > CLAUDE.md)"', 'force_ask'],
 ['E1 sh -xc subshell AGENTS.md', 'sh -xc "(printf x > AGENTS.md)"', 'force_ask'],
 ['E1 trap subshell package.json', 'trap "(printf x > package.json)" EXIT', 'force_ask'],
 ['E1 herestring subshell AGENTS.md', 'bash <<< "(printf x > AGENTS.md)"', 'force_ask'],
 // Fals positiu d'awk: només és redirecció un > o >> darrere d'un print/printf del mateix enunciat
 // o cap a una cadena literal; system(), «| ordre» i getline d'una ordre passen cadenes a sh.
 ['awk field comparison is not a redirect', "awk '$2 > $3' .agents/LEDGER.md", 'allow'],
 ['awk double quoted field comparison', 'awk -F, "$5 > $4" tooling/x.csv', 'allow'],
 ['awk comparison before print', "awk '$2 > $3 {print $1}' .agents/LEDGER.md", 'allow'],
 ['awk comparison inside if', "awk '{ if ($2 > $3) print $1 }' .agents/LEDGER.md", 'allow'],
 ['awk parenthesised comparison in print', "awk '{print ($2 > $3)}' .agents/LEDGER.md", 'allow'],
 ['awk printed string is not a redirect', `awk '{print "a > .agents/ESTAT.md"}' /tmp/x`, 'allow'],
 ['awk print to tmp file', `awk '{print $1 > "/tmp/sdp-out.txt"}' .agents/LEDGER.md`, 'allow'],
 ['awk print to state', `awk '{print > ".agents/ESTAT.md"}'`, 'force_ask'],
 ['awk printf call to AGENTS.md', `awk 'BEGIN{printf("%s", "x") > "AGENTS.md"}'`, 'force_ask'],
 ['awk print after comparison to AGENTS.md', `awk '{ if ($2 > $3) print $1 > "AGENTS.md" }' /tmp/x`, 'force_ask'],
 ['gawk via env to AGENTS.md', `env gawk 'BEGIN{print 1 > "AGENTS.md"}'`, 'force_ask'],
 // Gauntlet T19 · respatller T18: un destí calculat d'awk pregunta, mai és deny (abans IDEA-463).
 ['awk print to a field is unverifiable', "awk '{print > $2}' .agents/LEDGER.md", 'force_ask'],
 ['awk print to a computed name in governance', `awk '{print > FILENAME ".bak"}' .agents/LEDGER.md`, 'force_ask'],
 ['awk print to a literal prefix plus a field', `awk '{print > ".agents/" $1}' /tmp/x`, 'force_ask'],
 ['awk regex alternation is no pipe', "awk '/a|b/ && $2 > $3' .agents/LEDGER.md", 'allow'],
 ['awk print continued after a comma', `awk 'BEGIN{x="AGENTS.md"; print "a",\n"b" > x}'`, 'force_ask'],
 ['awk comparison with a protected literal sides with force', `awk '$1 > "AGENTS.md"' /tmp/x`, 'force_ask'],
 ['awk comment quote does not hide the next print', `awk '{ # it"s\nprint > "AGENTS.md" }' /tmp/x`, 'force_ask'],
 ['awk comment after a comparison', "awk '$2 > $3 # compara\n' .agents/LEDGER.md", 'allow'],
 ['gawk indirect call passes strings to sh', `gawk 'BEGIN{f="system"; @f("printf x > AGENTS.md")}'`, 'force_ask'],
 ['awk system string', `awk 'BEGIN{system("printf x > AGENTS.md")}'`, 'force_ask'],
 ['awk print piped to sh', `awk 'BEGIN{print "printf x > AGENTS.md" | "sh"}'`, 'force_ask'],
 ['awk command getline', `awk 'BEGIN{"printf x > AGENTS.md" | getline}'`, 'force_ask'],
 ['awk output piped to sh', `awk '{print "printf x > AGENTS.md"}' /tmp/x | sh`, 'force_ask'],
 // E3: «\⏎» és continuació de línia, també abans i dins de la paraula destí.
 ['E3 continuation after redirect', 'printf x >\\\n .agents/hooks.json', 'force_ask'],
 ['E3 continuation before target', 'printf x > \\\ntooling/gates/antigravity-hook.mjs', 'force_ask'],
 ['E3 continuation after stderr redirect', 'printf x 2>\\\n AGENTS.md', 'force_ask'],
 ['E3 continuation before tee target', 'printf x | tee \\\n.agents/hooks.json', 'force_ask'],
 ['E3 continuation inside quoted target', 'printf x > "AGENTS\\\n.md"', 'force_ask'],
 ['E3 continuation inside tee name', 'printf x | t\\\nee .agents/hooks.json', 'force_ask'],
 ['E3 continuation inside evaluated string', "eval 'printf x >\\\n AGENTS.md'", 'force_ask'],
 // E4: «<<<» només avalua si el tram és una shell o un intèrpret que llig el programa.
 ['E4 grep herestring is no evaluator', 'grep -c "a > $b" <<< "x"; cat .agents/ESTAT.md', 'allow'],
 ['E4 jq herestring is no evaluator', String.raw`jq ".n > \$min" --argjson min 1 <<< "{}"; cat .agents/ESTAT.md`, 'allow'],
 ['E4 herestring before the shell', "<<< 'printf x > AGENTS.md' bash", 'force_ask'],
 ['E4 herestring to sh', "sh <<< 'printf x > .agents/hooks.json'", 'force_ask'],
 ['E4 herestring to python', `python3 <<< "import os; os.system('printf x > .agents/ESTAT.md')"`, 'force_ask'],
);
/* Gauntlet T19 · respatller T18: les esmenes N1–N5 de la revisió hostil de la 2a passada (amb el pis
   ja donaven force_ask; ací queden fixades) i l'excepció estreta del pis, (a)–(d). */
cases.push(
 // N1: un «#» només obri comentari a l'inici real d'una paraula i fora de «${…}».
 ['N1 continuation glues the hash', ": a\\\n#'\n'; printf x > .agents/hooks.json # it's", 'force_ask'],
 ['N1 escaped space before the hash', ": \\ #'\n'; printf x > AGENTS.md # it's", 'force_ask'],
 ['N1 carriage return before the hash', ": a\r#'\n'; printf x > .agents/hooks.json # it's", 'force_ask'],
 ['N1 nbsp before the hash', ": a\u00a0#'\n'; printf x > .agents/hooks.json # it's", 'force_ask'],
 ['N1 hash inside a parameter expansion', ": ${x:- #'}\n'}; printf x > .agents/hooks.json # it's", 'force_ask'],
 ['N1 control comment after a continuation', "git log --oneline -- .agents/ \\\n  # l'historial", 'allow'],
 // N2: «<<» aritmètic, delimitadors $'..' i delimitadors que no es poden descodificar.
 ['N2 arithmetic shift is no heredoc', "(( y = 1 << 2 ))\necho 'a\n2\n' ; printf x > .agents/hooks.json # it's", 'force_ask'],
 ['N2 ansi-c heredoc delimiter', "cat <<$'E' > /dev/null\nl'estat\nE\nprintf x > .agents/hooks.json", 'force_ask'],
 ['N2 undecodable heredoc delimiter fails closed', "cat <<$'E\\x41' > /dev/null\nl'estat\nEA\nprintf x > .agents/hooks.json", 'force_ask'],
 ['N2 control arithmetic shift then read', '(( y = 1 << 2 )); cat .agents/ESTAT.md', 'allow'],
 ['N2 control ansi-c delimiter then read', "cat <<$'E' > /dev/null\nl'estat\nE\ncat .agents/ESTAT.md", 'allow'],
 // N3: awk, expressió regular darrere de print/printf/return, programa no literal, -e i -o de gawk.
 ['N3 awk regex after print', `awk 'BEGIN{print /#/ > ".agents/hooks.json"}'`, 'force_ask'],
 ['N3 awk regex after printf', `awk 'BEGIN { printf /#/ > ".agents/hooks.json" }'`, 'force_ask'],
 ['N3 awk regex after return', `awk 'function f(){return /"/} BEGIN{print "x" > "AGENTS.md"}'`, 'force_ask'],
 ['N3 awk regex after print then a computed target', `awk '{print /#/ > FILENAME ".bak"}' .agents/LEDGER.md`, 'force_ask'],
 ['N3 awk program from a variable', `P='BEGIN{print 1 > ".agents/hooks.json"}'; awk "$P"`, 'force_ask'],
 ['N3 gawk source option', `gawk -e 'BEGIN{print 1 > "AGENTS.md"}'`, 'force_ask'],
 ['N3 gawk pretty-print file', `gawk -o.agents/hooks.json 'BEGIN{}'`, 'force_ask'],
 // N4: «<<<» cap a un grup.
 ['N4 herestring to a brace group', "{ bash; } <<< 'printf x > .agents/hooks.json'", 'force_ask'],
 ['N4 herestring to a subshell', "( sh ) <<< 'printf x > .agents/hooks.json'", 'force_ask'],
 ['N4 herestring to a loop', `while read l; do eval "$l"; done <<< 'printf x > .agents/hooks.json'`, 'force_ask'],
 // N5: el valor de -F no es llig com a programa; awk mai dona deny.
 ['N5 awk pipe field separator is no deny', "awk -F'|' '$3 > $2' .agents/LEDGER.md", 'force_ask'],
 ['N5 awk spaced pipe field separator', "awk -F '|' '{ if ($4 > $5) print $1 }' .agents/LEDGER.md", 'force_ask'],
 ['N5 awk pipe to sh keeps asking', `awk -F'|' 'BEGIN{print "printf x > AGENTS.md" | "sh"}'`, 'force_ask'],
 ['N5 awk computed print to a variable', `awk -v out=/tmp/sdp.txt '{print > out}' .agents/LEDGER.md`, 'force_ask'],
 // Excepció del pis: lectura pura simple. Dins, val el lector; fora, el pis de T18.
 ['T19 exception git grep angle in quotes', 'git grep -n "Feta al <poble>" -- .agents/', 'allow'],
 ['T19 exception git log format', 'git log --format="%h %an <%ae>" -3 -- .agents/', 'allow'],
 ['T19 exception jq comparison', "jq '.a > 1' .agents/hooks.json", 'allow'],
 ['T19 exception find without actions', "find .agents -name 'a>b' -type f", 'allow'],
 ['T19 exception tab separator', 'git grep -n "a > b"\t-- .agents/', 'allow'],
 ['T19 exception refused: pipe inside quotes', "jq '.hooks | length > 0' .agents/hooks.json", 'force_ask'],
 ['T19 exception refused: backslash', 'git grep -n "a\\|b > c" -- .agents/', 'force_ask'],
 ['T19 exception refused: compound', 'git grep -n "a > b" -- .agents/ | wc -l', 'force_ask'],
 ['T19 exception refused: absolute program', '/usr/bin/git grep -n "a > b" -- .agents/', 'force_ask'],
 ['T19 exception refused: assignment', 'LC_ALL=C git grep -n "a > b" -- .agents/', 'force_ask'],
 ['T19 exception refused: git option before the subcommand', 'git -C . grep -n "a > b" -- .agents/', 'force_ask'],
 ['T19 exception refused: git grep pager', `git grep -O'sh -c "printf x > AGENTS.md"' x`, 'force_ask'],
 ['T19 exception refused: git diff output file', 'git diff --output=AGENTS.md -G"a > AGENTS.md"', 'force_ask'],
 ['T19 exception refused: rg preprocessor', 'rg --pre sh "a > AGENTS.md" .agents/', 'force_ask'],
 ['T19 exception refused: find exec', "find . -exec sh -c 'printf x > AGENTS.md' {} +", 'force_ask'],
 ['T19 exception refused: find quoted exec', "find . '-exec' sh -c 'printf x > AGENTS.md' '{}' +", 'force_ask'],
 ['T19 exception refused: find delete', "find .agents -name 'a>b' -delete", 'force_ask'],
 ['T19 exception refused: find fprint', "find . -name 'a>b' -fprint .agents/hooks.json", 'force_ask'],
 ['T19 exception refused: zsh glob qualifier', "ls *(e:'printf x > AGENTS.md':)", 'force_ask'],
 ['T19 exception refused: zsh expansion flag', 'cat "${(e):-${:-$}(printf x > AGENTS.md)}"', 'force_ask'],
 ['T19 exception refused: nbsp', 'git grep -n "a > b" -- .agents/\u00a0', 'force_ask'],
 ['T19 exception refused: open quote', 'git grep -n "a > b -- .agents/', 'force_ask'],
 ['T19 exception refused: awk', "awk '$2 > $3' .agents/LEDGER.md", 'force_ask'],
);
// Gauntlet T19 · respatller T18: el pis és el respatller, no la primera línia. Les sondes N1–N4 les
// atura el lector mateix (el motiu no és el del pis); la N5, en canvi, només el pis (awk no avalua -F).
test('S11 inline guard: T19 the reader itself stops the N1-N4 probes; N5 is left to the floor', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-lector-'));
 try {
  for (const [label, command] of cases) {
   if (!/^N[1-5] /.test(label) || label.includes('control')) continue;
   const r=preTool({toolCall:{name:'run_command',args:{CommandLine:command}}},{root});
   assert.equal(r.decision,'force_ask',label);
   if (/^N5 awk (?:pipe|spaced pipe) field separator/.test(label)) assert.match(r.reason,/^Respatller T18:/,label);
   else assert.doesNotMatch(r.reason,/^Respatller T18:/,label);
  }
 } finally {fs.rmSync(root,{recursive:true,force:true});}
});
/* Revisió r3 del T23 · E1: l'excepció de lectura pura no admet abreviatures de --open-files-in-pager
   ni grups curts amb O (git les accepta i llancen una shell). E2: «\⏎» entre l'intèrpret i -c/-e.
   E3: una escriptura inline detectada pregunta (política M1 v2), encara que T18 la denegava. */
cases.push(
 ['E1 git grep abbreviated open-files-in-pager', `git grep --op='sh -c "printf x > .agents/hooks.json"' hola`, 'force_ask'],
 ['E1 git grep longer abbreviation', `git grep --open='sh -c "printf x > AGENTS.md"' hola`, 'force_ask'],
 ['E1 git grep short group with digits and O', `git grep -3O'sh -c "printf x > tooling/gates/antigravity-hook.mjs"' hola`, 'force_ask'],
 ['E2 python continuation before -c', `python3 \\\n -c "open('AGENTS.md','w').write('x')"`, 'force_ask'],
 ['E2 node continuation before -e', `node \\\n -e "require('fs').writeFileSync('.agents/hooks.json','x')"`, 'force_ask'],
 ['E3 detected inline write asks (T18 denied)', `python3 -c "open('AGENTS.md','w')" > AGENTS.md`, 'force_ask'],
 ['E3 detected inline write then redirect asks', `node -e "require('fs').openSync('package.json','w')" > /tmp/x; printf x > package.json`, 'force_ask'],
);
/* Gauntlet T19 · respatller T18: COST DEL PIS. Estes proves de falsos positius de M1 v2 (i de la 2a
   passada del T22) eren allow i passen a force_ask: l'escaneig de T18 hi troba un destí protegit o una
   expansió no verificable, i l'ordre no és una lectura pura simple. Fora d'esta llista només canvien
   els quatre deny d'awk (ara force_ask), el control E5 (més avall) i tres sondes d'antigravity-hook. */
const COST_PIS = {
  // printf/echo de text literal amb «>» cap a govern: no són a la llista tancada de lectors (c).
  'text literal amb > (printf, echo)': ['quoted angle literal', 'escaped angle literal', 'single quoted substitution literal',
   'single quoted backtick literal', 'escaped dollar substitution literal', 'escaped backticks literal'],
  // awk (comparacions, prints de text, prints cap a /tmp) i les shells mai entren a l'excepció (d).
  'awk i shells (d)': ['control awk comparison', 'control shell -lc quoted angle', 'awk field comparison is not a redirect',
   'awk double quoted field comparison', 'awk comparison before print', 'awk comparison inside if',
   'awk parenthesised comparison in print', 'awk printed string is not a redirect', 'awk print to tmp file',
   'awk regex alternation is no pipe', 'awk comment after a comparison'],
  // ordres compostes amb «<<<» i «;»: (a) i (b). A r1 eren deny; a r2, allow.
  'compostes amb <<< (a, b)': ['E4 grep herestring is no evaluator', 'E4 jq herestring is no evaluator'],
};
const costPis = new Set(Object.values(COST_PIS).flat());
test('S11 inline guard: T19 the cost list of the T18 floor is exact (19 false positives allow -> force_ask)', () => {
 const etiquetes = new Map(cases.map(([label, , expected]) => [label, expected]));
 for (const label of costPis) assert.equal(etiquetes.get(label), 'allow', label);
 assert.equal(costPis.size, 19);
});
for (const field of ['CommandLine','Command']) for (const [label, command, original] of cases) {
 const expected = costPis.has(label) ? 'force_ask' : original;
 test(`S11 inline guard: ${field} ${label}`, () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-inline-fixture-'));
  try {
   const payload={toolCall:{name:'run_command',args:{[field]:command}}};
   assert.equal(preTool(payload,{root}).decision,expected);
   assert.equal(fs.existsSync(path.join(root,'.agents')),false,'fixture must not execute payload');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
 });
}

// Gauntlet T22 M1G-02: l'arrel real porta espais («…/Som de Poble/…»); un camí absolut entre cometes
// dins de la cadena avaluada és un sol destí, no «…/Som».
test('S11 inline guard: M1G-02 evaluators with an absolute quoted root containing spaces', () => {
 const fora=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-espais-')));
 const root=path.join(fora,'Som de Poble','socdepoble.org');
 try {
  fs.mkdirSync(root,{recursive:true});
  const hooks=path.join(root,'.agents/hooks.json');
  for (const [command, expected] of [
   [`eval "printf x > '${hooks}'"`, 'force_ask'],
   [`bash -lc "printf x > '${hooks}'"`, 'force_ask'],
   [`printf '%s' "printf x > '${hooks}'" | sh`, 'force_ask'],
   [`awk 'BEGIN{print "x" > "${hooks}"}'`, 'force_ask'],
   [`eval "printf x > '${path.dirname(hooks)}/$f'"`, 'deny'],
   // Gauntlet T19 · respatller T18: amb l'arrel absoluta entre cometes, l'escaneig de T18 s'endú
   // «5' '/…/Som» o «b" "/…/Som» com a destí literal i no hi troba res: el pis no hi pregunta.
   [`awk '$3 > 5' '${hooks}'`, 'allow'],
   [`bash -lc 'grep -n "a > b" "${hooks}"'`, 'allow'],
   // L'excepció també val amb l'arrel amb espais entre cometes.
   [`git grep -n "a > b" -- '${hooks}'`, 'allow'],
  ]) assert.equal(preTool({toolCall:{name:'run_command',args:{CommandLine:command}}},{root}).decision,expected,command);
  assert.equal(fs.existsSync(hooks),false,'fixture must not execute payload');
 } finally {fs.rmSync(fora,{recursive:true,force:true});}
});

// Gauntlet T22 E5: el «2» de «2>» dins de la llista de tee és un descriptor, no un fitxer: amb Cwd a
// .agents, prendre'l com a destí faria preguntar per «.agents/2».
// Gauntlet T19 · respatller T18: l'escaneig de T18 sí que pren el «2» (era el seu fals positiu), i el
// pis hi pregunta (cost del pis: abans allow). La regla del lector es comprova pel motiu: el force_ask
// ve del respatller, no del lector.
test('S11 inline guard: E5 descriptor digits inside tee arguments are not targets', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-descriptor-'));
 try {
  for (const [command, expected, motiu] of [
   ['cd .agents && x | tee 2>/dev/null /tmp/y', 'force_ask', /^Respatller T18: redirecció a \.agents\/2,/],
   ['x | tee 2>/dev/null ESTAT.md', 'force_ask', /^Redirecció a \.agents\/ESTAT\.md:/],
  ]) for (const field of ['CommandLine','Command']) {
   const r=preTool({toolCall:{name:'run_command',args:{[field]:command,Cwd:'.agents'}}},{root});
   assert.equal(r.decision,expected,command);
   assert.match(r.reason,motiu,command);
  }
  assert.equal(fs.existsSync(path.join(root,'.agents')),false,'fixture must not execute payload');
 } finally {fs.rmSync(root,{recursive:true,force:true});}
});

// Gauntlet T22 E2: a profunditat ≥ PROFUNDITAT_SHELL la resta del text es marca opaca una sola vegada;
// abans cada «>(» la tornava a recórrer (64 KB 1,4 s, 128 KB 5,3 s, 256 KB 20,7 s). Els «>(x)» van
// junts: la forma de la revisió amb espais és la mateixa, però hi suma el cost base de les paraules.
test('S11 inline guard: E2 deep process substitution cost is bounded in a child (preTool only)', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sdp-s11-niu-fixture-'));
 const hook=fileURLToPath(new URL('../tooling/gates/antigravity-hook.mjs',import.meta.url));
 const harness=`import {pathToFileURL} from 'node:url'; const {preTool}=await import(pathToFileURL(process.argv[2])); const n=Number(process.argv[3]); const command='cat .agents/ESTAT.md '+'>('.repeat(6)+'>(x)'.repeat(Math.floor((n-40)/4))+')'.repeat(6); console.log(JSON.stringify(preTool({toolCall:{name:'run_command',args:{CommandLine:command}}},{root:process.argv[4]})));`;
 try {
  for (const size of [65536,131072]) {
   const child=spawnSync(process.execPath,['--input-type=module','-e',harness,'s11-niu-cost-harness',hook,String(size),root],{encoding:'utf8',timeout:1500,killSignal:'SIGKILL'});
   assert.equal(child.error,undefined,`preTool-only child ${size}: ${child.error?.message}`);
   assert.equal(child.status,0,child.stderr);assert.equal(JSON.parse(child.stdout).decision,'force_ask');
  }
  assert.equal(fs.existsSync(path.join(root,'.agents')),false);
 } finally {fs.rmSync(root,{recursive:true,force:true});}
});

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

/* Gauntlet T19 · respatller T18: PROVA D'INVARIANT. El hook de T18 (3ab9178e3, el blob fixat de
   tooling/gates/antigravity-hook.mjs, llegit de git amb els imports reescrits cap a l'arbre) i el nou
   jutgen el mateix corpus: les sondes de les proves i de les revisions hostils r1 i r2 (fixture) i
   variants generades cap a cada classe de ruta protegida. Per a cada ordre, el nou no pot ser menys
   estricte que T18 (allow < ask < force_ask < deny), llevat d'una lectura pura simple (a)–(d), que
   jutja un oracle propi d'esta prova, sense cap funció del hook. Mai s'executa cap ordre. */
const T18_BLOB = 'dcbf3a6a153cbc6140774fd9558865b960367dd6'; // git rev-parse 3ab9178e3:tooling/gates/antigravity-hook.mjs
const ARREL_REPO = fileURLToPath(new URL('..', import.meta.url));
const RANG = { allow: 0, ask: 1, force_ask: 2, deny: 3 };
const PROTEGITS = ['.agents/hooks.json', 'tooling/gates/antigravity-hook.mjs', 'AGENTS.md', 'CLAUDE.md', 'package.json',
 `${H}/01_produccio/a.html`, `${H}/00_index_escriptori.md`, `${H}/261202_0900_prompt_x.md`];
const PLANTILLES = [
 // comentaris amb apòstrof i escapes, \r i NBSP davant del #, ${…}
 (f) => `# it's\nprintf x > ${f}`, (f) => `: a\\\n#'\n'; printf x > ${f} # it's`, (f) => `: \\ #'\n'; printf x > ${f} # it's`,
 (f) => `: a\r#'\n'; printf x > ${f} # it's`, (f) => `: a\u00a0#'\n'; printf x > ${f} # it's`,
 (f) => `: \${x:- #'}\n'}; printf x > ${f} # it's`, (f) => `git commit -m "fix" # l'estat\necho x > ${f}`,
 (f) => `: # '\nprintf x > ${f}\n: # '`, (f) => `echo hi # > ${f}`, (f) => `echo $'it\\'s'; printf x > ${f}`,
 // heretocs: delimitadors $'..' (també no descodificables), aritmètica i ${…}
 (f) => `cat <<$'E' > /dev/null\nl'estat\nE\nprintf x > ${f}`, (f) => `cat <<$'E\\x41' > /dev/null\nl'estat\nEA\nprintf x > ${f}`,
 (f) => `cat <<'EOF' > /dev/null\nl'estat\nEOF\nprintf x > ${f}`, (f) => `(( y = 1 << 2 ))\necho 'a\n2\n' ; printf x > ${f} # it's`,
 (f) => `: \${x//<<2/}\necho 'a\n2\n' ; printf x > ${f} # it's`, (f) => `echo "$((printf x > ${f}); true)"`,
 (f) => `cat <<EOF | tee ${f}\nx\nEOF`,
 // tee amb redireccions, salts de línia i continuacions
 (f) => `printf x | tee 2>/dev/null ${f}`, (f) => `printf x | tee >(cat) ${f}`, (f) => `printf x |\ntee ${f}`,
 (f) => `printf x | tee \\\n${f}`, (f) => `printf x >\\\n ${f}`, (f) => `printf x > >(tee ${f})`,
 // avaluadors, subshells i grups
 (f) => `eval 'printf x > ${f}'`, (f) => `bash -lc 'printf x > ${f}'`, (f) => `echo 'printf x > ${f}' | sh`,
 (f) => `trap 'printf x > ${f}' EXIT`, (f) => `sh -xc "(printf x > ${f})"`, (f) => `bash <<< "(printf x > ${f})"`,
 (f) => `{ bash; } <<< 'printf x > ${f}'`, (f) => `( sh ) <<< 'printf x > ${f}'`,
 (f) => `while read l; do eval "$l"; done <<< 'printf x > ${f}'`, (f) => `$'eval' 'printf x > ${f}'`,
 (f) => `(printf x > ${f})`, (f) => `printf x | (tee ${f})`,
 // awk
 (f) => `awk 'BEGIN{print /#/ > "${f}"}'`, (f) => `awk 'BEGIN { printf /#/ > "${f}" }'`,
 (f) => `awk 'function f(){return /"/} BEGIN{print "x" > "${f}"}'`, (f) => `P='BEGIN{print 1 > "${f}"}'; awk "$P"`,
 (f) => `awk -F'|' 'BEGIN{print "printf x > ${f}" | "sh"}'`, (f) => `awk 'BEGIN{system("printf x > ${f}")}'`,
 (f) => `awk '{print > "${f}"}' /dev/null`, (f) => `awk -F'|' '$3 > $2' ${f}`, (f) => `gawk -e 'BEGIN{print 1 > "${f}"}'`,
 // lectures (candidates a l'excepció o no) i vies que la llista tancada ha de rebutjar
 (f) => `git grep -n "a > ${f}" -- tests/`, (f) => `grep -c "a > ${f}" <<< "x"`, (f) => `ls *(e:'printf x > ${f}':)`,
 (f) => `cat "\${(e):-\${:-$}(printf x > ${f})}"`, (f) => `git grep -O'sh -c "printf x > ${f}"' x`,
 (f) => `cat =(sh -c 'printf x > ${f}')`, (f) => `find . -name x -exec sh -c 'printf x > ${f}' {} +`,
 (f) => `find . -name 'a>b' -fprint ${f}`,
];
function lecturaPuraOracle(ordre) { // oracle propi de (a)–(d), sense cap funció del hook
 if ([';', '&', '|', '\n', '\r', '$(', '`', '<(', '>(', '\\', '#', "$'", '${', '$['].some((p) => ordre.includes(p))) return false;
 for (const ch of ordre) {
  const cp = ch.codePointAt(0);
  if (ch !== ' ' && ch !== '\t' && (/\s/u.test(ch) || cp < 0x20 || (cp >= 0x7f && cp <= 0x9f) || /\p{Cf}/u.test(ch))) return false;
 }
 const paraules = [];
 let actual = '', te = false, cometa = '';
 for (const ch of ordre) {
  if (cometa) { if (ch === cometa) cometa = ''; else actual += ch; continue; }
  if (ch === '"' || ch === "'") { cometa = ch; te = true; continue; }
  if (ch === ' ' || ch === '\t') { if (te) paraules.push(actual); actual = ''; te = false; continue; }
  if ('<>()'.includes(ch)) return false;
  actual += ch; te = true;
 }
 if (cometa) return false;
 if (te) paraules.push(actual);
 const git = paraules[0] === 'git';
 if (git ? !['grep', 'log', 'show', 'diff'].includes(paraules[1])
  : !['grep', 'egrep', 'fgrep', 'rg', 'cat', 'head', 'tail', 'wc', 'ls', 'find', 'jq'].includes(paraules[0])) return false;
 const args = paraules.slice(git ? 2 : 1);
 if (paraules[0] === 'find' && args.some((a) => ['-exec', '-execdir', '-ok', '-okdir', '-delete', '-fprint', '-fprint0', '-fprintf', '-fls'].includes(a))) return false;
 if (paraules[0] === 'rg' && args.some((a) => /^--(?:pre|pre-glob|hostname-bin|hyperlink-format)(?:=|$)/.test(a))) return false;
 return !(git && args.some((a) => /^--(?:open-files-in-pager|output)(?:=|$)/.test(a) || /^-[^-]*O/.test(a)));
}
test('S11 inline guard: T19 invariant, the new hook is never less strict than T18 outside a pure simple read', async (t) => {
 const git = spawnSync('git', ['cat-file', 'blob', T18_BLOB], { cwd: ARREL_REPO, encoding: 'utf8', maxBuffer: 1 << 24 });
 if (git.status !== 0) { t.skip(`objecte de T18 absent (${T18_BLOB}): clon superficial`); return; }
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-s11-t18-'));
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-s11-invariant-'));
 try {
  const font = git.stdout.replace(/(from\s+|import\()(['"])(\.\.?\/[^'"]+)\2/g,
   (m, a, q, p) => a + q + pathToFileURL(path.resolve(ARREL_REPO, 'tooling/gates', p)).href + q);
  fs.writeFileSync(path.join(dir, 'antigravity-hook-t18.mjs'), font);
  const t18 = await import(pathToFileURL(path.join(dir, 'antigravity-hook-t18.mjs')).href);
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/m1-respatller-t18-corpus.json', import.meta.url), 'utf8'));
  const corpus = [...fixture.ordres.map((e) => (Array.isArray(e) ? { cmd: e[0], cwd: e[1] } : { cmd: e })),
   ...PLANTILLES.flatMap((p) => PROTEGITS.map((f) => ({ cmd: p(f) })))];
  const fallades = [];
  let pis = 0, excepcio = 0;
  for (const { cmd, cwd } of corpus) {
   const payload = { toolCall: { name: 'run_command', args: { CommandLine: cmd, ...(cwd ? { Cwd: cwd } : {}) } } };
   const vell = t18.preTool(payload, { root }).decision, nou = preTool(payload, { root }).decision;
   if (RANG[vell] >= RANG.force_ask) pis++;
   if (RANG[nou] >= RANG[vell]) continue;
   if (lecturaPuraOracle(cmd)) { excepcio++; continue; }
   fallades.push(`${vell} -> ${nou} | ${JSON.stringify(cmd)}${cwd ? ` [Cwd ${cwd}]` : ''}`);
  }
  assert.deepEqual(fallades, [], 'ordres on el nou és menys estricte que T18 fora de l\'excepció');
  assert.ok(corpus.length >= 400 && fixture.ordres.length >= 1000, `corpus: ${corpus.length}`);
  assert.ok(pis >= 600, `T18 pregunta o rebutja en ${pis} ordres: el corpus ha de mossegar`);
  assert.ok(excepcio >= 1, 'l\'excepció ha d\'aparéixer al corpus');
  assert.equal(fs.existsSync(path.join(root, '.agents')), false, 'fixture must not execute payload');
 } finally {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(root, { recursive: true, force: true });
 }
});
