#!/usr/bin/env node
/** Offline M5-B preflight. This executable never connects to or mutates a database. */
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {catalogueQuery, expectedIdentity, readCatalogueText, verifyCatalogueText, rejectedResult} from './lib/m5b-preflight.mjs';

export function main(args=process.argv.slice(2),{write=value=>process.stdout.write(typeof value==='string'?value:JSON.stringify(value,null,2)+'\n')}={}) {
  try {
    if (args.length===1 && args[0]==='--help') {
      write({usage:['--sql','--identity','--catalog ABSOLUTE_JSON --phase before|after'],offline:true,
        no_database_connection:true,no_sql_execution:true,no_automatic_repair:true,
        exit_codes:{0:'scoped observed preimage/definitions match',1:'observed drift',2:'input/local policy rejected'}});
      return 0;
    }
    if (args.length===1 && args[0]==='--sql') { write(catalogueQuery()); return 0; }
    if (args.length===1 && args[0]==='--identity') { write(expectedIdentity()); return 0; }
    if (args.length!==4 || args[0]!=='--catalog' || args[2]!=='--phase' || !['before','after'].includes(args[3])) {
      const error=Object.assign(new Error('cli_arguments_invalid'),{safeCode:'catalog_invalid'});
      write(rejectedResult(error));return 2;
    }
    const result=verifyCatalogueText(readCatalogueText(args[1]),{phase:args[3]});
    write(result);return result.ok?0:result.status==='OBSERVED_DRIFT'?1:2;
  } catch (error) { write(rejectedResult(error));return 2; }
}

let entry=false;
try { entry=Boolean(process.argv[1]) && fs.realpathSync(process.argv[1])===fs.realpathSync(fileURLToPath(import.meta.url)); } catch { /* Import is inert. */ }
if (entry) process.exitCode=main();
