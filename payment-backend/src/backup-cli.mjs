import {configuration} from './config.mjs';
import {copySandboxLedger} from './backup.mjs';
process.umask(0o077);
const [operation,source,destination]=process.argv.slice(2);
if(!['backup','restore-copy'].includes(operation)||!source||!destination||process.argv.length!==5)
  throw Error('Usage: backup-cli.mjs backup|restore-copy SOURCE DESTINATION');
configuration(); // explicit sandbox only; no production mode
await copySandboxLedger(source,destination,{restore:operation==='restore-copy'});
console.log('Verified sandbox database copy created; no existing database overwritten.');
