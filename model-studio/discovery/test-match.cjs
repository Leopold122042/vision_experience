'use strict';
const assert=require('node:assert/strict');
const {catalog,raw}=require('./methods.cjs');
const {rank,select}=require('./match.cjs');
const {prepare}=require('./run.cjs');
const {assemble}=require('./relations.cjs');
const messages=text=>[{role:'user',text}];
const ids=Object.keys(raw);
assert.equal(ids.length,40);
assert.deepEqual(catalog.map(m=>m.id).sort(),ids.sort());
for(const card of Object.values(raw)){
 const matches=select(messages(card.use_when));
 assert(matches.some(m=>m.id===card.id),card.id);
 assert(matches.length>=3&&matches.length<=5);
}
for(const [query,id] of [
 ['我想知道客户为什么点开页面却不下单','P8'],
 ['事后怎么找回当时的理由和证据？','P9'],
 ['换了文案后原先能用的功能坏了，怎样避免改坏？','W10'],
 ['怎么确认这个分数是否证明学生真的掌握了？','P12']
]){
 const q=messages(query);
 assert.equal(rank(q).length,40);
 assert(select(q).some(m=>m.id===id),query);
}
const text='用户：门店希望把试用次数当作服务改善的指标。我们还保留着原始记录。这样能下结论吗？';
const job=prepare('custom',false,undefined,true,undefined,{text,compact:true});
const packet=JSON.parse(job.body.messages[1].content);
const props=job.body.response_format.json_schema.schema.properties;
assert.deepEqual([...props.cMethod.enum].sort(),ids);
assert.deepEqual(props.cMethod.enum.slice(0,packet.methods.length),packet.methods.map(m=>m.id));
assert.deepEqual(packet.eligibleAnchors,props.fNodes.items.properties.anchor.enum);
const reserve=packet.otherMethods.split('\n').map(s=>s.split(' | ')[0]);
assert.deepEqual([...packet.methods.map(m=>m.id),...reserve].sort(),ids);
const main=catalog.find(m=>reserve.includes(m.id)&&m.domain==='汇报表达');
const proposal={aName:'门店试用模型',bGoal:'如何判断服务改善？',dReason:'顾客试用和实际使用可能有差距。',cMethod:main.id,
 fNodes:main.steps.map((_,i)=>({role:i?'conflict':'context',text:'需要核对顾客后续的使用情况。',anchor:'S1',refs:[]})),hFocus:2,
 support:[{id:'P9',node:2,added:'从原始记录里区分首次和重复试用。'},{id:'W10',node:3,added:'一次只改一个服务流程。'}]};
const g=assemble(job,proposal);
assert.deepEqual(g.method.support.map(x=>x.target),['N2','N3']);
for(const bad of [{id:'unknown'},{id:main.id},{node:1},{node:9},{added:''},{node:'2'}]){
 const issues=[];
 const graph=assemble(job,{...proposal,support:[{...proposal.support[0],...bad}]},issues);
 assert.equal(graph.method.support.length,0);assert(issues.length);
}
const combined=proposal.support;
for(const second of [{...combined[1],node:2},{...combined[1],id:'P7'}]){
 assert.equal(assemble(job,{...proposal,support:[combined[0],second]}).method.support.length,1);
}
assert.equal(assemble(job,{...proposal,support:[]}).method.support.length,0);
console.log('PASS 40 upstream scenario self-matches, 4 paraphrases, full index, cross-domain contributions, invalid support isolation');
