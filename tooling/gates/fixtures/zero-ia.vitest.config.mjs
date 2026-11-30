import { defineConfig } from 'vitest/config';
/* v1.2.29 · r31 (deute 261130_1333) · La memòria cau dins de node_modules/.cache, fora de l'arrel (abans .r3249/). */
export default defineConfig({
  envFile:false,
  cacheDir:'node_modules/.cache/sdp-zero-ia',
  esbuild:{jsx:'automatic'},
  test:{environment:'jsdom',include:['tests/fixtures/zero-ia.runtime.cases.js'],maxWorkers:1,testTimeout:10000}
});
