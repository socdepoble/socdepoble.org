import { test } from 'node:test';
import { cases } from './scenario-suite.mjs';
for (const [name, run] of cases) test(name,run);
