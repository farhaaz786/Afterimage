// Sandbox-only operational rehearsal: no production connection, key storage or CLI.
import {isLabAdapter} from './test-adapter.mjs';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {readFileSync} from 'node:fs';
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8');
const tables={
 metadata:['key','value'],accounts:['id','token_hash'],identities:['subject_hash','account'],
 receipts:['id','account','product','amount','credited','blocked','life_time','life_kind'],
 receipt_accounting:['receipt','credited_coins','refunded_coins','target_percentage','snapshot_time'],
 entries:['id','account','event_key','delta'],notifications:['id','fingerprint','result'],
 refund_events:['id','receipt','kind','event_time','percentage','coin_delta','notification_id','transaction_signed_date'],
 review:['id','reason','receipt','account'],orders:['account','action','item','price'],inventory:['account','item','count']
};
const identityTables=new Set(['entries','refund_events']);
const marker="SELECT value FROM metadata WHERE key='environment'";
const query=async(tx,sql,params=[]) => (await tx.query(sql,params)).rows;
const lock=async tx=>{await tx.query('SELECT pg_advisory_xact_lock(920001,1)');await tx.exec('SET LOCAL search_path TO nova_payment_lab, pg_catalog');};
async function checkMarker(tx){if((await query(tx,marker))[0]?.value!=='sandbox-transaction-lab-v1')throw Error('Unexpected sandbox marker');}
function approved(db){if(!isLabAdapter(db))throw Error('Only approved disposable PostgreSQL adapters permitted');}
const checks={
 receiptAccounting:`SELECT count(*)::int AS n FROM receipts r LEFT JOIN receipt_accounting a ON a.receipt=r.id
 WHERE a.receipt IS NULL OR a.credited_coins<>CASE WHEN r.credited THEN r.amount ELSE 0 END
 OR (a.target_percentage IS NOT NULL AND a.refunded_coins<>floor(a.credited_coins*a.target_percentage::numeric/100000))
 OR a.refunded_coins<>COALESCE((SELECT -sum(e.delta) FROM entries e WHERE e.account=r.account AND e.event_key LIKE 'refund-v2:'||r.id||':%'),0)
 OR a.credited_coins<>COALESCE((SELECT sum(e.delta) FROM entries e WHERE e.account=r.account AND e.event_key='grant:'||r.id),0)`,
 refundEventAccounting:`SELECT count(*)::int AS n FROM refund_events f JOIN receipts r ON r.id=f.receipt LEFT JOIN entries e
 ON e.event_key='refund-v2:'||r.id||':'||f.kind||':'||f.event_time::text||':'||f.percentage::text
 WHERE (f.coin_delta<>0 AND (e.id IS NULL OR e.delta<>f.coin_delta OR e.account<>r.account))
 OR (f.coin_delta=0 AND e.id IS NOT NULL)`,
 orderAccounting:`SELECT count(*)::int AS n FROM orders o LEFT JOIN entries e ON e.event_key='spend:'||o.account::text||':'||o.action::text
 WHERE e.id IS NULL OR e.account<>o.account OR e.delta<>-o.price`,
 unmatchedEntries:`SELECT count(*)::int AS n FROM entries e WHERE NOT EXISTS
 (SELECT 1 FROM receipts r WHERE e.account=r.account AND (e.event_key='grant:'||r.id OR EXISTS (SELECT 1 FROM refund_events f WHERE f.receipt=r.id AND
 (e.event_key='refund-v2:'||r.id||':'||f.kind||':'||f.event_time::text||':'||f.percentage::text
 OR (f.kind='refund' AND f.coin_delta=0 AND e.delta=-floor(r.amount*f.percentage::numeric/100000)
 AND e.event_key='refund-v2:'||r.id||':late-grant:'||f.event_time::text||':'||f.percentage::text)))))
 AND NOT EXISTS (SELECT 1 FROM orders o WHERE e.account=o.account AND e.event_key='spend:'||o.account::text||':'||o.action::text)`,
 inventoryAccounting:`SELECT count(*)::int AS n FROM
 (SELECT account,item,count(*)::int AS n FROM orders GROUP BY account,item) o FULL OUTER JOIN inventory i USING(account,item)
 WHERE COALESCE(o.n,0)<>COALESCE(i.count,0)`
};
async function inspect(tx){
 const discrepancies={};
 for(const [name,sql] of Object.entries(checks)) discrepancies[name]=(await query(tx,sql))[0].n;
 const held=(await query(tx,'SELECT count(*)::int AS n FROM wallet_totals WHERE balance<0'))[0].n;
 return {ok:Object.values(discrepancies).every(n=>n===0),discrepancies,negativeBalances:held};
}
export async function reconcileLab(db){
 approved(db);return db.transaction(async tx=>{await lock(tx);await checkMarker(tx);return inspect(tx);});
}
const aad=Buffer.from('nova-payment-lab-backup-v1');
function keyCheck(key){if(!Buffer.isBuffer(key)||key.length!==32)throw Error('32-byte sandbox encryption key required');}
// Export a consistent, encrypted logical snapshot, excluding temporary login credentials.
// Recovery hashes remain so legitimate account recovery is preserved. Never log plaintext.
export async function backupLab(db,key){
 approved(db);keyCheck(key);
 const snapshot=await db.transaction(async tx=>{
  await lock(tx);await checkMarker(tx);
  if(!(await inspect(tx)).ok)throw Error('Ledger reconciliation failed; no backup exported');
  const data={};for(const [table,cols] of Object.entries(tables))data[table]=await query(tx,'SELECT '+cols.join(',')+' FROM '+table);
  return Buffer.from(JSON.stringify(data,(_,v)=>typeof v==='bigint'?v.toString():v));
 });
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);
 try{return Buffer.concat([iv,cipher.update(snapshot),cipher.final(),cipher.getAuthTag()]);}finally{snapshot.fill(0);}
}
export async function restoreLab(db,key,encrypted){
 approved(db);keyCheck(key);
 if(!Buffer.isBuffer(encrypted)||encrypted.length<29||encrypted.length>64*1024*1024)throw Error('Invalid sandbox backup size');
 const decipher=createDecipheriv('aes-256-gcm',key,encrypted.subarray(0,12));decipher.setAAD(aad);decipher.setAuthTag(encrypted.subarray(-16));
 const plain=Buffer.concat([decipher.update(encrypted.subarray(12,-16)),decipher.final()]);
 let data;try{data=JSON.parse(plain.toString('utf8'));}finally{plain.fill(0);}
 if(!data||Object.keys(data).length!==Object.keys(tables).length||!Object.keys(tables).every(t=>Array.isArray(data[t])))throw Error('Unexpected backup structure');
 if(data.metadata.length!==1||data.metadata[0].key!=='environment'||data.metadata[0].value!=='sandbox-transaction-lab-v1')throw Error('Wrong backup environment');
 // Create only in an empty destination. Transaction rollback preserves destination if invalid.
 return db.transaction(async tx=>{
  await tx.query('SELECT pg_advisory_xact_lock(920001,1)');
  if((await query(tx,"SELECT to_regnamespace('nova_payment_lab') AS existing"))[0].existing!==null)throw Error('Destination already has a ledger');
  await tx.exec(schema);
  for(const [table,cols] of Object.entries(tables)){
   if(table==='metadata')continue;
   for(const row of data[table]){
    if(Object.keys(row).length!==cols.length||!cols.every(c=>Object.hasOwn(row,c)))throw Error('Unexpected backup row');
    await tx.query('INSERT INTO '+table+'('+cols.join(',')+') '+(identityTables.has(table)?'OVERRIDING SYSTEM VALUE ':'')+'VALUES('+cols.map((_,i)=>'$'+(i+1)).join(',')+')',cols.map(c=>row[c]));
   }
  }
  for(const table of identityTables)await tx.query("SELECT setval(pg_get_serial_sequence($1,'id'),COALESCE(MAX(id),1),COUNT(*)>0) FROM "+table,['nova_payment_lab.'+table]);
  const result=await inspect(tx);if(!result.ok)throw Error('Restored ledger failed reconciliation');return result;
 });
}

// Internal routine, not a network endpoint. Only expired temporary auth rows
// are removed; financial records and durable account recovery are untouched.
export async function pruneExpiredLab(db){
 approved(db);return db.transaction(async tx=>{
  await lock(tx);await checkMarker(tx);
  const now=Date.now();
  const sessions=await tx.query('DELETE FROM sessions WHERE expires<=$1',[now]);
  const challenges=await tx.query('DELETE FROM challenges WHERE expires<=$1',[now]);
  return {sessions:sessions.affectedRows??sessions.rowCount,challenges:challenges.affectedRows??challenges.rowCount};
 });
}
