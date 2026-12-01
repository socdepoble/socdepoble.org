import {test} from 'node:test';
import {cases} from './ota-pipeline.scenarios.mjs';
for(const [name,run]of cases)test(name,run);
