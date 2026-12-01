import {test} from 'node:test';
import {capawesomeCases} from './capawesome-scenarios.mjs';
for(const [name,run]of capawesomeCases)test(name,run);
