'use strict';
const assert=require('node:assert/strict');
const {prepare}=require('./run.cjs');
const {assemble}=require('./relations.cjs');
const {compress}=require('./compress.cjs');
const clue='但平均用时只统计注册成功的人，中途放弃的人未计入。';
const text=['用户：我们希望缩短注册时间。','助手：'+'检查颜色。'.repeat(160)+clue+'检查排版。'.repeat(150),
  'AI：可能要核对两组的统计口径。','用户：其实新版完成率下降了。我们还能说注册变快了吗？'].join('\n');
const j=prepare('custom',false,'qwen/qwen4-max',true,undefined,{text,compact:true,methodId:'P8'});
const packet=JSON.parse(j.body.messages[1].content);
assert.deepEqual(packet.messages.map(x=>x.turn),[1,1,1,2]);
assert.deepEqual(packet.messages.map(x=>x.role),['user','assistant','assistant','user']);
assert(packet.messages[1].excerpt&&packet.messages[1].text.includes(clue));
assert(packet.messages.at(-1).text.includes('其实新版完成率下降了'));
assert.equal(packet.locked,'P8');assert.equal(packet.methods[0].id,'P8');
assert.deepEqual(compress(j.input),j.context);
assert(j.context.stats.kept<200);
for(const p of j.context.parts){
  const m=j.input.messages.find(x=>x.id===p.source);
  assert.equal(m.text.slice(p.start,p.end),p.text);
  assert.equal(p.role,m.role);
}
const aid=j.context.parts.find(p=>p.text===clue).id;
const proposal={aName:'注册效率模型',bGoal:'判断能否推广新版。',cMethod:'P8',dReason:'完成率改变了观察范围。',
 fNodes:['我们希望缩短注册时间。','退出的人可能没有计时。','可以补查退出时间。'].map((text,i)=>({
    role:['context','conflict','possibility'][i],text,refs:['S1',aid]})),hFocus:2};
assert.equal(assemble(j,proposal).evidence.find(e=>e.id===aid).kind,'history');
const ungrounded=structuredClone(proposal);
for(const n of ungrounded.fNodes)n.refs=[aid];
assert.throws(()=>assemble(j,ungrounded),/不能仅凭/);
const row={id:'T1',group:'样本',left:'A',right:'B',n:2,wins:1,ties:1,winRate:0.5,delta:1,winMean:2,lossMean:null};
const withTable={...j,tables:[row]};
withTable.body=require('./relations.cjs').request(withTable,'P8');
for(const n of ungrounded.fNodes)n.refs=['T1'];
assert.equal(assemble(withTable,ungrounded).evidence.at(-1).kind,'audit');
const long=prepare('custom',false,undefined,true,undefined,{text:'用户：'+('😀'.repeat(75)+'。').repeat(100)+'关键问题是什么？',compact:true});
assert(long.context.stats.kept<=900);
assert(long.context.messages[0].text.endsWith('关键问题是什么？'));
assert(long.context.parts.every(p=>p.text.isWellFormed()));
// The user accepts a numbered answer whose heading and recommendation are far apart in rank.
const dialogue=['用户：试用结束前不能强制\n用户付款。需要考虑如何保留草稿。',
 '助手：1. 如何结算？\n'+'但账单可能有风险。'.repeat(50)+'\n2. 退出后怎么处理？\n草稿自动留在本机，回来后可以继续填写。\n3. 还有什么风险？\n'+Array.from({length:40},(_,i)=>'但第'+i+'批账单可能有偏差。').join(''),
 '用户：第二点我认可。我们仍然需要减少退出。'].join('\n');
const linked=prepare('custom',false,undefined,true,undefined,{text:dialogue,compact:true,methodId:'P8'});
const payload=JSON.parse(linked.body.messages[1].content);
assert.equal(payload.followUps.length,1);
const {response,prior}=payload.followUps[0];
const lookup=id=>linked.context.parts.find(p=>p.id===id).text;
assert.match(lookup(prior[1]),/草稿自动留在本机/);
assert.match(lookup(response),/第二点我认可/);
assert.match(lookup('S1'),/不能强制\n用户付款/);
const props=linked.body.response_format.json_schema.schema.properties.fNodes.items.properties;
assert(props.anchor.enum.includes(response)&&!props.anchor.enum.includes(prior[1]));
assert(payload.methods.every(m=>m.check));
const result={...proposal,fNodes:proposal.fNodes.map((n,i)=>({...n,anchor:i===0?response:'S1',refs:[]}))};
const graph=assemble(linked,result);
assert(graph.findings[0].needs[0].includes(prior[1]));
assert(graph.evidence.some(e=>e.id===prior[1]&&e.kind==='history'));
const bad=structuredClone(result);
bad.fNodes[2].anchor=prior[1];
assert.deepEqual(assemble(linked,bad).missing,['另一种可能']);
const echo=structuredClone(result);
echo.fNodes[1].text=lookup(prior[1]);
echo.fNodes[2].text=lookup('S1');
const review=assemble(linked,echo);
assert(review.reviewOnly&&!review.focusId);
assert(review.findings.every(n=>n.type==='context'));
console.log('PASS numbered follow-up, wrapped negation, primary anchors, missing branches, verbatim echo');
console.log('PASS per-turn compression, middle constraint, corrections, exact spans, history isolation, table citations, Unicode and long input');
