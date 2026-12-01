import {test} from 'node:test';
import {cases} from './native-zip-layout.scenarios.mjs';
for(const [name,run]of cases)test(name,run);
