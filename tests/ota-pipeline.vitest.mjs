import {test} from 'vitest';
import {cases} from './ota-pipeline.scenarios.mjs';
for(const [name,run]of cases)test(name,run);
