// OFFLINE TEST MODEL ONLY. Not imported by the app or deployable as a service.
// The verifier is a test fixture, NOT Apple signature verification. No live IDs,
// network endpoints, secrets, account system, or production transaction acceptance.
import { DatabaseSync } from 'node:sqlite';
const catalog = Object.freeze({'model.coins500': 500, 'model.coins2500': 2500});
const validKey = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(s);
export function openLedgerModel(path, verifyFixture) {
  if (typeof verifyFixture !== 'function') throw new Error('Test fixture verifier required');
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS transactions(
      id TEXT PRIMARY KEY, account TEXT NOT NULL, product TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount>0), granted INTEGER NOT NULL CHECK(granted IN (0,1)),
      revoked INTEGER NOT NULL CHECK(revoked IN (0,1)));
    CREATE TABLE IF NOT EXISTS entries(
      event_key TEXT PRIMARY KEY, account TEXT NOT NULL, delta INTEGER NOT NULL);
  `);
  const transaction = db.prepare('SELECT * FROM transactions WHERE id=?');
  const insert = db.prepare('INSERT INTO transactions VALUES(?,?,?,?,?,?)');
  const grantFlag = db.prepare('UPDATE transactions SET granted=1 WHERE id=?');
  const revokeFlag = db.prepare('UPDATE transactions SET revoked=1 WHERE id=?');
  const event = db.prepare('INSERT INTO entries VALUES(?,?,?)');
  const getBalance = db.prepare('SELECT COALESCE(SUM(delta),0) AS balance FROM entries WHERE account=?');
  const existingEvent = db.prepare('SELECT account,delta FROM entries WHERE event_key=?');
  function atomic(action) {
    db.exec('BEGIN IMMEDIATE');
    try { const result=action(); db.exec('COMMIT'); return result; }
    catch(e) {db.exec('ROLLBACK'); throw e;}
  }
  function apply(signedFixture, authenticatedAccount, beforeCommit = () => {}) {
    const tx=verifyFixture(signedFixture);
    // No public JSON body, no bare "verified" flag, and no money amount supplied
    // by a client. IDs and environment deliberately cannot be real purchase IDs.
    if (!tx || tx.environment!=='OFFLINE_MODEL' || tx.bundle!=='model.nova' ||
        !validKey(tx.id) || !tx.id.startsWith('sim_') || !validKey(tx.account) ||
        tx.account!==authenticatedAccount ||
        !Object.hasOwn(catalog,tx.product) || !['purchase','refund'].includes(tx.kind))
      return 'rejected';
    const amount=catalog[tx.product];
    return atomic(()=>{
      const old=transaction.get(tx.id);
      if(old && (old.account!==tx.account || old.product!==tx.product || old.amount!==amount)) return 'conflict';
      if(!old) insert.run(tx.id,tx.account,tx.product,amount,0,0);
      const current=transaction.get(tx.id);
      if(tx.kind==='refund'){
        if(current.revoked) return 'already-refunded';
        revokeFlag.run(tx.id);
        if(current.granted) event.run('refund:'+tx.id,tx.account,-amount);
        beforeCommit(); return 'refunded';
      }
      if(current.revoked) return 'revoked';
      if(current.granted) return 'already-granted';
      event.run('grant:'+tx.id,tx.account,amount);
      grantFlag.run(tx.id);
      beforeCommit(); return 'granted';
    });
  }
  // Illustrative spend only: cannot be wired into gameplay. Refunds after spending
  // remain a signed ledger deficit, no cash demand or automatic charge. Customer
  // policy and reconciliation require explicit approval before production.
  function modelSpend(account,actionId,amount) {
    if(!validKey(account)||!validKey(actionId)||!Number.isSafeInteger(amount)||amount<=0) return 'rejected';
    return atomic(()=>{
      const key='spend:'+actionId, old=existingEvent.get(key);
      if(old) return old.account===account&&old.delta===-amount?'already-spent':'conflict';
      if(getBalance.get(account).balance<amount) return 'insufficient';
      event.run(key,account,-amount);return 'spent';
    });
  }
  return {apply,modelSpend,balance:account=>getBalance.get(account).balance,close:()=>db.close()};
}
