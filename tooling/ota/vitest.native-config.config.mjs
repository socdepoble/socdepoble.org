import {defineConfig} from 'vitest/config';
export default defineConfig({cacheDir:'node_modules/.cache/ota-native-config-vite',test:{environment:'node',maxWorkers:1,include:['tests/ota-native-config.vitest.mjs']}});
