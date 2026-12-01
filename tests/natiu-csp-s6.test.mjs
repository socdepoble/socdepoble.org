import test from 'node:test';
import assert from 'node:assert/strict';
import { cspNativa } from '../vite.natiu.config.js';
const csp = cspNativa('https://backend.socdepoble.test');
const frame = csp.split(';').map(s => s.trim()).find(s => s.startsWith('frame-src ')).split(/\s+/).slice(1);
test('S6-CSP: cap origen HTTPS arbitrari als iframes del WebView', () => {
  assert.ok(!frame.includes('https:'));
  assert.ok(!frame.includes('*'));
  assert.deepEqual(frame, ["'self'", 'https://www.youtube-nocookie.com', 'https://www.openstreetmap.org']);
});
test('S6-CSP: les altres directives restrictives es conserven', () => {
  for (const directive of ["script-src 'self'", "worker-src 'none'", "object-src 'none'", "base-uri 'self'"]) assert.ok(csp.includes(directive));
  assert.ok(csp.includes('https://backend.socdepoble.test wss://backend.socdepoble.test https://socdepoble.org'));
});
