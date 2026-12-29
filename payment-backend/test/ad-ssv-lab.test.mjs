import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openFixtureAdLedger} from '../ad-ssv-lab/verify.mjs';
import {openLedger} from '../src/ledger.mjs';
const now=1760000000000;
const setup=t=>{
 const dir=mkdtempSync(join(tmpdir(),'nova-ssv-')),path=join(dir,'lab.sqlite');
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),keys=new Map([['42',pair.publicKey.export({type:'spki',format:'pem'})]]);
 let ledger=openFixtureAdLedger(path,keys);
 t.after(()=>{ledger.close();rmSync(dir,{recursive:true,force:true});});
 const nonce=ledger.issue('account-a','run-1',now);
 const raw=(changes={})=>new URLSearchParams({ad_network:'1',ad_unit:'0000000000',custom_data:nonce,reward_amount:'1',reward_item:'fixture_credit',timestamp:String(now+100),transaction_id:'a'.repeat(32),...changes}).toString();
 const signed=(content=raw(),key=pair.privateKey,id='42')=>content+'&signature='+sign('sha256',Buffer.from(content),key).toString('base64url')+'&key_id='+id;
 return {dir,keys,raw,signed,get ledger(){return ledger;},restart(){ledger.close();ledger=openFixtureAdLedger(path,keys);}};
};
test('valid signed fixture records once across restart, rejects a second transaction for the same run',t=>{
 const a=setup(t),query=a.signed();
 assert.equal(a.ledger.accept(query,now+100),'verified-fixture-only');a.restart();
 assert.equal(a.ledger.accept(query,now+100),'already-verified');
 assert.throws(()=>a.ledger.accept(a.signed(a.raw({transaction_id:'b'.repeat(32)})),now+100),/Intent already used/);
 assert.equal(a.ledger.count(),1);
 assert.throws(()=>a.ledger.issue('account-a','run-1',now),/UNIQUE/);
});
test('reject tampered signature, tampered reward, duplicate parameters, unknown key and conflicting nonce',t=>{
 const a=setup(t),query=a.signed();
 assert.throws(()=>a.ledger.issue(undefined,'run-2',now),/Invalid fixture identity/);
 assert.throws(()=>a.ledger.accept(query,NaN),/Invalid fixture clock/);
 for(const invalid of [query.replace('reward_amount=1','reward_amount=2'),a.signed(a.raw({reward_amount:'2'})),a.signed(a.raw()+'&reward_amount=1'),a.signed(a.raw(),undefined,'43'),a.signed(a.raw({custom_data:'b'.repeat(64)})),a.signed(a.raw({ad_unit:'1234567890'}))]){
   assert.throws(()=>a.ledger.accept(invalid,now+100));
 }
 assert.equal(a.ledger.count(),0);
});
test('stale, future, wrong signer and production-like database are rejected',t=>{
 const a=setup(t),other=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 assert.throws(()=>a.ledger.accept(a.signed(a.raw(),other.privateKey),now+100),/Bad signature/);
 assert.throws(()=>a.ledger.accept(a.signed(a.raw({timestamp:String(now-1)})),now),/expired/);
 assert.throws(()=>a.ledger.accept(a.signed(a.raw({timestamp:String(now+60000)})),now),/expired/);
 assert.throws(()=>a.ledger.accept(a.signed(),now+1000000),/expired/);
 const pay=join(a.dir,'payments.sqlite'),l=openLedger(pay);l.close();
 assert.throws(()=>openFixtureAdLedger(pay,a.keys),/Wrong database/);
 assert.equal(a.ledger.count(),0);
});
