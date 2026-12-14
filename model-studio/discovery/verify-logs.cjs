// Read-only independent reconstruction. Never upload or write training logs.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {scan,summarize}=require('./compare.cjs');
const root=process.argv[2];
assert(root,'Pass the results directory as the first argument.');
const names=['G0','G1','G2'];
const logs=names.map((n,k)=>{
  const file=path.join(root,k?'ablation':'',n+'_F_sim64_d12_seed0','training.json');
  const records=JSON.parse(fs.readFileSync(file,'utf8')).phase2_episodes;
  const map=new Map(records.map(e=>[e.episode_id,e]));
  assert(map.size>0 && map.size===records.length);
  return map;
});
const rows=[];
for(const [id,a] of logs[0]){
  const cost=logs.map(log=>{
    assert.equal(log.size,logs[0].size);
    const e=log.get(id);
    assert(e && a.search_seed!==undefined && e.search_seed===a.search_seed);
    assert(a.scenario?.S_init && Number.isFinite(a.scenario.d_factor));
    assert.deepEqual(e.scenario,a.scenario);
    assert.equal(e.iteration,a.iteration);
    if(e.accepted===false)return null;
    assert(e.accepted && e.validation.passed && e.validation.steps===48 && Number.isFinite(e.validation.cost_yuan));
    return e.validation.cost_yuan;
  });
  rows.push({id,cost});
}
const {tables,reversals}=scan(rows,names);
console.table(tables.map(({left,right,group,n,wins,delta})=>({left,right,group,n,wins,delta:delta.toFixed(2)})));
for(const hit of reversals) console.log(summarize(hit));
const dir=require('./corpus.cjs');
const file=path.join(dir,'measurements.json');
if(fs.existsSync(file)){
  const saved=JSON.parse(fs.readFileSync(file,'utf8'));
  assert(require('node:util').isDeepStrictEqual(saved,rows),'Cached measurements differ from the logs');
  console.log(rows.length+' matched records verified against the local measurement file.');
}else console.log('No cached measurements for comparison.');
