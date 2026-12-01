import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const php = process.env.PHP_BIN || [path.join(os.homedir(), '.studio/php-bin/8.4.25-studio-1/php'), path.join(os.homedir(), '.studio/php-bin/8.2.32-studio-1/php')].find(p => fs.existsSync(p)) || 'php';
test('S6-WP: tres falsos negatius, diferencial 5007 i entrada hostil sense JIT', () => {
  const out = execFileSync(php, ['-d', 'pcre.jit=0', path.join(root, 'tests/fixtures/enxufe-a11y-s6.php')], { encoding: 'utf8', timeout: 5000 });
  const result = JSON.parse(out);
  assert.equal(result.differential_cases, 5007);
  assert.equal(result.hostile_bytes, 160000);
  assert.ok(result.hostile_ms < 500);
});
