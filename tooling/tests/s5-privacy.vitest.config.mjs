import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export default {root,cacheDir:path.join(root,'.s5-vitest-cache'),test:{environment:'jsdom',include:['src/data/murPublic*.test.js']}};
