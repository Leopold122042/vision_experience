'use strict';
const assert=require('node:assert/strict');
const D=require('../skills/model-text/dialogue.cjs');
const {scan}=require('./compare.cjs');
const brief=require('./brief.cjs');
const input=D.cut({id:'paired',messages:[{id:'U1',role:'user',text:'实验对照有什么变化？'}]},'U1');
const method={id:'P2',first_output:'比较',structure_md:'结构',actions_md:'行动',limits:'限制',source:{id:'demo'}};
const analysis=scan([{id:'x',cost:[1,2,3]},{id:'y',cost:[1,10,null]},{id:'z',cost:[2,1,null]}],['A','B','C']);
const job={body:{},input,method,...analysis};
const body=brief.request(job);
assert.equal(body.max_tokens,384);
assert(!JSON.stringify(body).includes('reversals'));
const out={aFrom:'T2',bTo:'T3',cMetric:'胜率',dFromValue:100,eToValue:50,fChange:'降',
  gMetric:'平均节费元',hFromValue:1,iToValue:4,jChange:'升',kAsk:'两组构成一致吗？'};
const graph=brief.assemble(job,out);
assert.match(D.evaluate(graph).focus.title,/胜率下降，平均节费上升/);
for(const id of ['E1','T2','T3'])assert.equal(D.evaluate(graph,[id]).focus,null);
for(const diff of [{fChange:'升'},{aFrom:'T1'},{bTo:'T4'},{dFromValue:50},{gMetric:'胜率'},{bTo:'T99'},{kAsk:''}])
  assert.throws(()=>brief.assemble(job,{...out,...diff}));
console.log('PASS paired brief, value/direction checks, invalid groups, withdrawal');
