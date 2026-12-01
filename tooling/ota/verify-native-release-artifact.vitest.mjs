import {test} from 'vitest';
import {cases} from './native-release-artifact.scenarios.mjs';
for(const [name,run]of cases)test(name,run);
