import {configuration} from './config.mjs';
import {openLedger} from './ledger.mjs';
process.umask(0o077);
const ledger=openLedger(configuration().db);
try{
  // Explicit founder-only local administrative command. Never log this output
  // to CI, commit it, or send it to a public messaging service.
  console.log(JSON.stringify(ledger.createAccount(),null,2));
}finally{ledger.close();}
