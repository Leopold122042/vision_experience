'use strict';
const assert=require('node:assert/strict'),R=require('./run.cjs'),A=require('./relations.cjs');
const D=require('../skills/model-text/dialogue.cjs'),{recover}=require('./recover.cjs');
const text='用户：我们有两种打包方式。只有一条产线能试用。\n助手：这是不应泄漏的内容。\n用户：要同时测速度和破损率。你怎么看？';
const job=R.prepare('custom',true,'qwen/qwen4-max',true,1800,{text,relations:true});
assert(!JSON.stringify(job.body).includes('不应泄漏'));
const parts=A.segments(job.input);
assert.equal(parts.length,4);
const proposal={aName:'包装决策模型',bGoal:'判断哪种方式更适合试用。',cMethod:'P8',dReason:'对照方案缺少可比较的观测。',
 fNodes:[
 {id:'N1',role:'context',text:'我们只有一条产线可供试用。',refs:['S2']},
 {id:'N2',role:'conflict',text:'同一次试用只能看到一种包装的结果。',refs:['S1','S2']},
 {id:'N3',role:'possibility',text:'我们可以按批次轮换两种包装。',refs:['S1','S3']}],
 hFocus:2};
const g=A.assemble(job,proposal);
assert.equal(g.findings.length,3);
assert.equal(g.connections.length,2);
assert.equal(D.evaluate(g,['S1']).active.length,1);
for(const e of g.evidence){
 const m=job.input.messages.find(m=>m.id===e.span.source);
 assert.equal(m.text.slice(e.span.start,e.span.end),e.span.quote);
}
const bad=structuredClone(proposal),issues=[];
bad.fNodes[2].refs=['S13'];
assert.equal(A.assemble(job,bad,issues).findings.length,2);assert.equal(issues.length,1);
bad.fNodes[1].refs=['S4'];assert.throws(()=>A.assemble(job,bad));
const {compile}=require('./layout.cjs');
const {catalog}=require('./methods.cjs');
assert.equal(catalog.length,10);
for(const m of catalog){
 const j=R.prepare('custom',true,'qwen/qwen4-max',true,undefined,{text,relations:true,methodId:m.id});
 assert.deepEqual(JSON.parse(j.body.messages[1].content).methods.map(c=>c.id),[m.id]);
 const test=A.assemble(j,{...proposal,cMethod:m.id,fNodes:m.steps.map((_,i)=>proposal.fNodes[i%3])});
 const map=compile(test);
 assert.equal(map.nodes.length,m.steps.length);
 assert.equal(map.edges.length,m.links.length);
 assert.equal(test.layout,m.shape);
 assert.deepEqual(map.nodes.map(n=>n.step),m.steps);
 for(const a of map.nodes)for(const b of map.nodes)if(a!==b)
   assert(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2);
 if(m.id!=='P8')assert.throws(()=>A.assemble(j,proposal));
}
assert.equal(job.body.response_format.json_schema.schema.properties.fNodes.maxItems,4);
const schema=job.body.response_format.json_schema.schema.properties;
assert.equal(schema.fNodes.items.properties.text.maxLength,undefined);
assert.equal(schema.bGoal.maxLength,undefined);
const sample=R.prepare('custom',false,undefined,true,3072,{text});
const old={topic:'包装',question:'测量',relation:'检验',ask:'如何测试？',
 items:[{id:'E1',source:'U3',kind:'request',quote:'你怎么看？',label:'提问',detail:'提问'},
 {id:'E2',source:'U3',kind:'user',quote:'只有一条产线能 试用。',label:'产线',detail:'记录'}],
 findings:[{id:'F1',type:'interpret',title:'试用',limit:'仅描述',needs:[['E1','E2']]},
 {id:'F2',type:'interpret',title:'错引',limit:'缺失',needs:[['E1','E未知2']]},
 {id:'F3',type:'interpret',title:'孤立',limit:'不足',needs:[['E1']]}]};
const log=[],result=recover(sample,old,log);
assert.deepEqual(result.findings.map(x=>x.id),['F1']);assert.equal(result.evidence[1].span.source,'U1');
assert(log.length===3);
old.items[1].quote='完全没有出现的内容';assert.throws(()=>recover(sample,old,[]));
console.log('PASS source isolation, span offsets, partial recovery, bad IDs, request-only, withdrawal');
