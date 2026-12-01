import { test } from 'vitest';
import { cases } from './scenario-suite.mjs';
for (const [name, run] of cases) test(name,run);
