'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {prepare,page,offline}=require('./run.cjs');
const {scan}=require('./compare.cjs');
const api=require('./openrouter.cjs');
const D=require('../skills/model-text/dialogue.cjs');
// Make manual outputs, full transcripts and saved summaries inaccessible to the generator.
const read=fs.readFileSync;
fs.readFileSync=function(file,...args){
  assert(!/annotations|[\\/]export[\\/]|[\\/]review[\\/]|legacy\.json|audit\.json|baseline\.json|[\\/]runs[\\/]/.test(String(file)));
  return read.call(this,file,...args);
};
async function test(){
 for(const name of ['paired','protocol','budget','feedback']){
   for(const userOnly of [true,false]){
     const j=prepare(name,userOnly), body=j.body;
     assert.equal(j.input.messages.at(-1).role,'user');
     const p=JSON.parse(body.messages[1].content);
     assert(p.method.first_output && p.method.limits);
     assert(p.messages.every(m=>!userOnly||m.role==='user'));
     assert.equal(p.messages.length,j.input.messages.length);
     assert(!JSON.stringify(body).match(/threadId|turnId|annotations.json|private[\\/]|expectedAnswer|已撤回/));
     assert.equal(p.tables.length,name==='paired'?5:0);
   }
 }
 const job=prepare('paired',true);
 assert.equal(prepare('paired',true,undefined,true).tables.length,0);
 const g=offline(job), focus=D.evaluate(g).focus;
 assert.equal(job.reversals.length,1);
 const {low,high}=job.reversals[0];
 assert.equal(low.n,28);assert.equal(low.wins,16);assert.equal(low.delta.toFixed(2),'21.07');
 assert.equal(high.n,92);assert.equal(high.wins,58);assert.equal(high.delta.toFixed(2),'18.92');
 assert.notEqual(D.evaluate(g,[low.id]).focus.id,focus.id);
 const demo=[[1,9,1],[2,3,1],[1,20,null],[6,5,null]].map((cost,i)=>({id:String(i),cost}));
 const a=scan(demo,['x','y','z']);assert.equal(a.reversals.length,1);
 demo[2].cost[1]=1;assert.equal(scan(demo,['x','y','z']).reversals.length,0);
 assert.throws(()=>scan([demo[0],demo[0]],['x','y','z']));
 const {input,method,tables,body}=prepare('feedback');
 const answer={topic:'模拟输出',question:'问题',relation:'依据',ask:'如何核实？',
   items:[input.messages[0],input.messages.at(-1)].map((m,i)=>({id:'E'+(i+1),kind:i?'request':'idea',source:m.id,quote:m.text.slice(0,18),label:'材料',detail:'原话'})),
   findings:[{id:'F1',type:'hypothesis',title:'测试标题',limit:'需要复核',needs:[['E1','E2']]}]};
 const reply=await api.send(body,'TEST-ONLY',async(url,options)=>{
   assert.equal(url,api.endpoint);assert.equal(options.redirect,'error');
   assert.equal(options.headers.Authorization,'Bearer TEST-ONLY');
   assert(!options.body.includes('TEST-ONLY'));
   assert(JSON.parse(options.body).response_format.json_schema.strict);
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]}));
 });
 const graph=api.assemble(input,method,tables,reply.proposal);
 assert(page(graph,input,'测试').includes('测试标题'));
 for(const change of [a=>a.items[0].quote='完全虚构的句子',a=>a.findings[0].needs=[['E2']],a=>a.findings[0].needs=[['E1']],a=>a.findings[0].needs=[['F1','E2']],a=>a.items[0].kind='history',a=>a.findings[0].type='verified']){
  const wrong=structuredClone(answer);change(wrong);assert.throws(()=>api.assemble(input,method,tables,wrong));
 }
 await assert.rejects(api.send(body,'',()=>assert.fail()),/OPENROUTER_API_KEY/);
 await assert.rejects(api.send(body,'test',async()=>new Response(null,{status:401})),/401/);
 await assert.rejects(api.send(body,'test',async()=>new Response('{"choices":[{"finish_reason":"length"}]}')),/不完整/);
 console.log('PASS 8 input windows, numerical reproduction, counterfactual, withdrawal, mocked transport, 6 invalid graphs, missing key and errors. No network.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
