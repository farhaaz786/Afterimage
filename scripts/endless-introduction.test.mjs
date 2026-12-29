import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import harness from '../ios-test-assets/rewarded-ad-test.js';
const {pacedEndlessWeights,endlessIntroductions}=harness;
const types=Object.keys(endlessIntroductions);
const weights=types.map((_,i)=>i+1);
test('all original Endless hazard families have explicit difficulty bands',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const specials=[...html.slice(html.indexOf('const SPECIAL_HAZARDS ='),html.indexOf('const SPECIAL_PATTERNS')).matchAll(/^\s+(\w+):\{/gm)].map(m=>m[1]);
  const fixed=[...html.match(/const PATTERNS = \[(.*?)\];/)[1].matchAll(/"(\w+)"/g)].map(m=>m[1]);
  assert.deepEqual([...types].sort(),[...fixed,...specials].sort());
});
test('opening begins with triangles and hazard variety grows with waves',()=>{
  assert.deepEqual(pacedEndlessWeights(types,weights,0),[weights[0],...weights.slice(1).map(()=>0)]);
  for(let t=0;t<=44;t++){
    const result=pacedEndlessWeights(types,weights,t);
    types.forEach((name,i)=>{
      if(name!=='triangle'&&t<=endlessIntroductions[name])assert.equal(result[i],0,name+' at '+t);
      if(t>=endlessIntroductions[name]+8)assert.equal(result[i],weights[i]);
    });
  }
});
test('later Endless restores all original weights and never overrides recovery zeros',()=>{
  assert.deepEqual(pacedEndlessWeights(types,weights,60),weights);
  const blocked=weights.map((w,i)=>i%2?w:0);
  for(let t=0;t<60;t++)pacedEndlessWeights(types,blocked,t).forEach((w,i)=>assert.ok(w>=0&&w<=blocked[i]));
  assert.equal(pacedEndlessWeights(['new-hazard'],[10],0)[0],0);
  for(const name of types.slice(1)){
    const intro=endlessIntroductions[name];
    let previous=0;
    for(let wave=intro;wave<=intro+8;wave++){
      const w=pacedEndlessWeights([name],[1],wave)[0];
      assert.ok(w>=previous&&w<=1);previous=w;
    }
  }
});
