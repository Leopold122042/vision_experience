'use strict';
const assert=require('node:assert/strict');
const {catalog}=require('./methods.cjs');
const {linkTitle,assemble}=require('./relations.cjs');
const {prepare}=require('./run.cjs');
const skill=require('../skills/independent-discovery/scripts/discovery.cjs');
const text='用户：我们让部分顾客试用新版。新版只在付款后询问反馈。\n助手：还可以参考历史数据。\n用户：旧版向所有顾客发问卷，能据此决定推广吗？';
const job=prepare('custom',false,undefined,true,undefined,{compact:true,text});
const schema=job.body.response_format.json_schema.schema.properties;
assert.deepEqual(Object.keys(schema).slice(0,5),['anchor','link','mechanism','kind','aInsight']);
assert.deepEqual(JSON.parse(job.body.messages[1].content).evidenceTurns,[{turn:1,refs:['S1','S2']},{turn:2,refs:['S4']}]);
assert.deepEqual(schema.link.enum,['','S1','S2','S4']);
assert(schema.kind.enum.includes('review'));
// Vary topic, vocabulary and previous answers. No case-specific hints in the instructions.
for(const text of ['用户：今天下雨，我想换条路。','用户：排行和指标变了。\n助手：可以计算阈值。\n用户：请帮我核对数据。']){
 const other=prepare('custom',false,undefined,true,undefined,{text,compact:true});
 assert.equal(other.body.messages[0].content,job.body.messages[0].content);
}
const blind=prepare('custom',true,undefined,true,undefined,{text,compact:true});
assert(!JSON.stringify(blind.body).includes('还可以参考历史数据'));
assert.equal(job.body.provider.data_collection,'deny');
assert.equal(job.body.provider.sort,'latency');
assert(job.body.messages[0].content.includes(skill.guide));
const titles=new Set();
for(const m of catalog){
 const t=linkTitle('试用满意度',m);
 assert(t.includes('试用满意度')&&t.includes(m.lens)&&t.endsWith('模型'));
 titles.add(t);
}
assert.equal(titles.size,40);
const response={
 aInsight:'付款门槛可能把不满意的人挡在问卷之外。（S1→S2）',subject:'试用满意度',bGoal:'评分能代表全体用户吗？',
 kind:'conflict',anchor:'S2',link:'S4',mechanism:'未购买的人在旧版也有机会发言，在新版却没有。',refs:[],hFocus:3,cMethod:'S9',
 fNodes:['用户试用了新版。','只有付费顾客能收到问卷。','多出的背景。'].map(text=>({role:'context',text,anchor:'S1',refs:[]})),
 test:'如果把问卷提前到付款前呢？',pivot:'先检查两组用户获得发言机会的条件。',
 support:[]
};
const issues=[];
const graph=assemble(job,response,issues);
assert.equal(graph.focusId,'N3');
assert.equal(graph.topic,'试用满意度 · 样本覆盖模型');
assert.equal(graph.findings[2].title,'付款门槛可能把不满意的人挡在问卷之外。');
assert.equal(graph.insight.target,'N3');assert(issues.length);
assert.deepEqual(graph.basis,{target:'N3',ids:['S2','S4'],turns:[1,2],why:response.mechanism,overlap:null});
const {evaluate}=require('../skills/model-text/dialogue.cjs');
for(const id of graph.basis.ids)assert(!evaluate(graph,[id]).active.some(n=>n.id===graph.focusId));
const check=change=>assemble(job,{...response,...change});
assert.deepEqual(check({link:'S1'}).basis.turns,[1]);
for(const link of ['S2','S3','S999']){
 const partial=check({link});
 assert.deepEqual(partial.basis.ids,['S2']);
 assert.deepEqual(partial.findings[2].needs,[['Q','S2']]);
 assert.equal(partial.basis.why,'');
}
assert.deepEqual(check({link:''}).basis.turns,[1]);
for(const mechanism of [response.aInsight,'调查显示有65%的人未收到问卷。'])assert.equal(check({mechanism}).basis.why,'');
const review=check({kind:'review',fNodes:[{...response.fNodes[0],role:'relation'},response.fNodes[1]]});
assert(review.reviewOnly&&review.findings.every(n=>n.type==='context'));
assert(!review.insight&&!review.basis&&!review.focusId);
assert(check({aInsight:'新版只在付款后询问反馈。'}).reviewOnly);
const longer=prepare('custom',false,undefined,true,undefined,{compact:true,text:text.replace('还可以参考历史数据','没有购买商品的人无法表达意见，问卷就漏掉了这些人')});
const echo=assemble(longer,{...response,aInsight:'没有购买商品的人无法表达意见，问卷就漏掉了这些人。'});
assert(echo.reviewOnly&&!echo.basis);
const near=assemble(longer,{...response,aInsight:'没有购买商品的人无法表达意见，问卷可能漏掉了这些人。'});
assert.equal(near.basis.overlap.role,'assistant');
assert.equal(near.basis.overlap.exact,false);
assert.equal(skill.overlap('没有购买商品的人无法表达意见',[{text:'没有购买商品。'},{text:'的人无法表达意见。'}]),null);
assert.throws(()=>assemble(job,{...response,aInsight:'满意度提高了80%。'}),/数字无法/);
assert.equal(assemble(job,{...response,pivot:response.test}).insight,null);
assert.throws(()=>assemble(job,{...response,cMethod:'FAKE'}));
assert.equal(skill.newFigure('试用者中40%未付款',['仍有40%未付款']),false);
assert.equal(skill.newFigure('试用者中40%未付款',['仍有40人未付款']),true);
console.log('PASS all 40 method lenses, same instructions across topics, cross-turn evidence, history overlap, review mode, withdrawal');
