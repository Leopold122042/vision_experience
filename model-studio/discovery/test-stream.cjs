'use strict';
const assert=require('node:assert/strict');
const {send}=require('./openrouter.cjs');
const {prepare}=require('./run.cjs');
const key='test-key-only';
const body=prepare('custom',false,undefined,true,3072,{text:'用户：旧版测试更快。\n用户：新版呢？'}).body;
assert.equal(body.stream,true);
assert.equal(body.provider.sort,'latency');
const data=x=>'data: '+JSON.stringify(x)+'\r\n\r\n';
const event=(delta,finish_reason=null)=>data({choices:[{delta,finish_reason}]});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const response=body=>({status:200,ok:true,headers:new Headers({'content-type':'text/event-stream'}),body});
const timeouts={headers:100,first:150,idle:100,total:350};
function stall(signal){return new Promise((_,reject)=>{
  if(signal.aborted)reject(signal.reason);
  else signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
})}
async function test(){
  const a={headline:'中文预览',title:'😀'}, s=JSON.stringify(a);
  const raw=': OPENROUTER PROCESSING\r\n\r\n'+event({reasoning:'...'})
    +event({content:s.slice(0,21)})+event({content:s.slice(21)},'stop')
    +data({usage:{cost:0.1},choices:[]})+'data: [DONE]\n\n';
  const parts=Array.from(Buffer.from(raw),x=>Buffer.from([x]));
  const info={},events=[];
  const ans=await send(body,key,async()=>response(parts),{info,onProgress:e=>events.push(e),timeouts});
  assert.deepEqual(ans.proposal,a);assert.equal(ans.usage.cost,0.1);assert.equal(info.keepalives,1);
  assert.equal(events.find(e=>e.stage==='draft').title,a.headline);
  assert(info.first_content_ms!==null&&info.body_complete);
  const first={anchor:'S1',link:'S3',mechanism:'两个版本计算耗时的起点不同。',kind:'conflict',aInsight:'门槛改变可能使原有的差异消失。',hFocus:3,fNodes:[{text:'包含 ] 与引号 " 的原句'}]};
  const complete={...first,test:'谁被排除？',pivot:'先问谁能参与。'};
  const pieces=Array.from(JSON.stringify(complete),c=>Buffer.from(event({content:c})));
  const previews=[],drafts=[];
  const streamed=await send(body,key,async()=>response([...pieces,Buffer.from(event({},'stop'))]),
    {timeouts,onNodes:p=>previews.push(p),onProgress:e=>drafts.push(e)});
  assert.deepEqual(streamed.proposal,complete);
  assert.deepEqual(previews,[first]);
  assert.equal(drafts.find(d=>d.insight).title,first.aInsight);
  const review=[],summary={...first,kind:'review',mechanism:'',aInsight:'旧版测试更快。'};
  await send(body,key,async()=>response([Buffer.from(event({content:JSON.stringify(summary)},'stop'))]),
    {timeouts,onProgress:e=>review.push(e)});
  assert.equal(review.find(e=>e.stage==='draft').insight,false);
  for(const kind of ['headers','first','idle','total']){
    const d={};let partial;
    await assert.rejects(send(body,key,async(url,{signal})=>{
      if(kind==='headers')return stall(signal);
      return response((async function*(){
        yield Buffer.from('\n         \n'.repeat(50));
        if(kind!=='first')yield Buffer.from(event({content:'{'}));
        await stall(signal);
      })());
    },{info:d,timeouts:{...timeouts,[kind]:25},saveRaw:v=>partial=v}));
    assert.equal(d.timeout_kind,kind);
    assert.equal(d.body_complete,false);
    if(kind==='first'){assert.equal(partial.length,550);assert.equal(d.first_content_ms,null);assert(d.whitespace_only)}
  }
  // Optional wall-clock test exercises the production deadlines without a network call.
  const real=process.argv.includes('--slow'), slowEvents=[];
  const delayed=await send(body,key,async()=>response((async function*(){
    yield Buffer.from(': heartbeat\n\n');
    await wait(real?23000:40);
    yield Buffer.from(event({content:s},'stop')+'data: [DONE]\n\n');
  })()),{timeouts:real?{}:{...timeouts,notice:10},onProgress:e=>slowEvents.push(e)});
  assert.deepEqual(delayed.proposal,a);
  assert.deepEqual(slowEvents.filter(e=>['waiting','content'].includes(e.stage)).map(e=>e.stage),['waiting','content']);
  console.log('Delayed first content (ms)',slowEvents.find(e=>e.stage==='content').ms);
  const ctrl=new AbortController();
  setTimeout(()=>ctrl.abort(),10);
  await assert.rejects(send(body,key,async(u,o)=>stall(o.signal),{signal:ctrl.signal}),/已取消/);
  await assert.rejects(send(body,key,async()=>response([Buffer.from(event({content:'{}'}))])),/提前关闭/);
  await assert.rejects(send(body,key,async()=>response([Buffer.from(data({error:{message:'slow'}}))])),/slow/);
  console.log('PASS SSE UTF-8 splits, preview, usage, 550-byte heartbeat, header/first/idle/total budgets, cancellation, incomplete and error frames.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
