'use strict';
// All model traffic is injected. No credentials or external service required.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright-core');
const {cut}=require('../skills/model-text/dialogue.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vt-web-'));
process.env.VT_PRIVATE_DIR=tmp;delete process.env.OPENROUTER_API_KEY;
fs.mkdirSync(path.join(tmp,'input'));
for(const id of ['feedback','recommend']){
 const messages=[{role:'user',text:'旧版完成率更高。',id:'U1'},{role:'assistant',text:'旧版结果'.repeat(400),id:'A2'},{role:'user',text:'请看新版情况。',id:'U3'}];
 fs.writeFileSync(path.join(tmp,'input',id+'.json'),JSON.stringify(cut({messages,id},'U3')));
}
const goal='帮助产品负责人判断「他人纠结场景与发布方后续更新证明」这个双向机制是否应该成为产品的核心功能。';
const longText='可以把首次操作拆成两步，同时记录用户在哪一步离开，避免只计算成功完成的人。';
let calls=0,aborted=false;
const mock=async(url,{signal,body})=>{
 ++calls;
 if(calls===2)return new Promise((_,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(signal.reason)}));
 const {messages:m,evidenceTurns}=JSON.parse(JSON.parse(body).messages[1].content);
 assert.deepEqual(m.map(x=>x.role),['user','assistant','user']);
 const s=JSON.stringify({anchor:calls===4?'S999':'S1',link:evidenceTurns.at(-1).refs[0],mechanism:'两个版本的参与人数都未知，无法从完成数推算完成率。',kind:'conflict',aInsight:'两种方案都缺少真实完成率。',subject:'新版测试',refs:[],test:'如果首轮退出的人也计入呢？',pivot:'先比较所有开始试用的人，再看完成者。',bGoal:calls===1?'找出用户为何选择旧版。':goal,cMethod:'S12',dReason:'需要比较两条可实施的改进路线。',
 hFocus:4,fNodes:['用户在新版里容易中途退出。',calls===1?'可以把首次操作拆成两步。':longText,'也可以删去非必要的填写项。'].map((text,i)=>({role:['context','action','possibility','conflict'][i],text,anchor:calls===4||(calls===5&&i===2)?'S999':'S1',refs:[]})),support:[{id:'P9',node:4,added:'需要找回两次试用的原始记录。'}]});
 const emit=(content,finish_reason=null)=>'data: '+JSON.stringify({choices:[{delta:{content},finish_reason}]})+'\n\n';
 return new Response(new ReadableStream({start(c){
  const endDraft=s.indexOf(',"subject"');
  c.enqueue(Buffer.from(emit(s.slice(0,endDraft))));
  const cut=s.indexOf(',"support"');
  setTimeout(()=>c.enqueue(Buffer.from(emit(s.slice(endDraft,cut)))),240);
  setTimeout(()=>{c.enqueue(Buffer.from(emit(s.slice(cut),'stop')+'data: [DONE]\n\n'));c.close()},600);
 }}),{headers:{'Content-Type':'text/event-stream'}});
};
async function test(){
 const server=require('./web.cjs').create(mock);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:1220,height:880}});
  p.setDefaultTimeout(3600);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.goto(url);
  assert.equal((await fetch(url+'/preview',{method:'POST'})).status,403);
  await p.waitForSelector('#view .bubble');
  assert.deepEqual(await p.locator('#name option').evaluateAll(options=>options.map(o=>o.value)),['feedback','recommend','custom']);
  const token=await p.evaluate(()=>headers['X-VT-Session']);
  for(const name of ['paired','protocol','budget']){
    const res=await fetch(url+'/preview',{method:'POST',headers:{Origin:url,'X-VT-Session':token},body:JSON.stringify({name,model:'qwen/qwen4-max'})});
    assert.equal(res.status,400);
  }
  for(const x of ['feedback','recommend']){
   await p.selectOption('#name',x);await p.waitForSelector('#view .bubble');
   assert.equal(await p.locator('#view .bubble').count(),3);
   assert.equal(await p.locator('#scope').count(),0);
   assert(await p.isVisible('#methodId'));
   assert((await p.textContent('#view .other')).includes('第 1 轮 · 历史助手 · 节选'));
  }
  await p.selectOption('#methodId','P8');await p.waitForSelector('#view .bubble');
  const request=JSON.parse(await p.textContent('#payload'));
  assert.equal(request.model,'moonshotai/kimi-k2.6');
  const packet=JSON.parse(request.messages[1].content);
  assert.equal(packet.locked,'P8');assert.equal(packet.methods[0].id,'P8');assert.equal(packet.tables,undefined);
  await p.selectOption('#methodId','');
  await p.selectOption('#name','custom');
  await p.fill('#custom','用户：旧版完成率更高。\n助手：也要比较退出率。\n用户：新版会更快吗？');
  await p.waitForSelector('#view .bubble');
  assert.equal(await p.locator('#methodId optgroup').count(),3);
  assert.equal(await p.locator('#methodId option').count(),41);
  await p.click('#candidates summary');assert((await p.textContent('#candidates')).includes('索引'));
  await p.click('#candidates summary');
  assert.equal(calls,0);
  async function start(){
    await p.fill('#key','synthetic-not-a-real-key');
    await p.check('#confirm');await p.click('#send');
  }
  await start();await p.waitForFunction(()=>document.querySelector('#preview').textContent.includes('两种方案都缺少真实完成率'));
  await p.waitForSelector('#result[inert]:visible');
  assert((await p.textContent('#status')).includes('初版图'));
  await p.waitForSelector('#result:not([inert]):visible');
  assert((await p.textContent('#summary')).includes('初版图'));
  assert.equal(await p.frameLocator('#result').locator('h1').textContent(),'新版测试 · 方案权衡模型');
  assert.equal(await p.frameLocator('#result').locator('.node').count(),4);
  assert(await p.evaluate(()=>{
    const a=document.querySelector('aside').getBoundingClientRect(),r=document.querySelector('#right').getBoundingClientRect();
    return a.right<r.left&&Math.abs(a.top-r.top)<2&&scrollY===0;
  }));
  for(const width of [375,320,1200]){
    await p.setViewportSize({width,height:850});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await start();await p.waitForTimeout(150);await p.click('#stop');await p.waitForTimeout(250);
  assert(aborted&&calls===2);assert.equal(await p.inputValue('#key'),'');
  await p.selectOption('#name','feedback');await p.waitForSelector('#view .bubble');
  assert(await p.isVisible('#methodId'));
  assert.equal(await p.inputValue('#model'),'moonshotai/kimi-k2.6');
  await p.selectOption('#methodId','S12');
  await p.waitForSelector('#view .bubble');
  assert((await p.textContent('#relNote')).includes('共同障碍'));
  await start();await p.waitForSelector('#result:not([inert]):visible');
  const frame=p.frameLocator('#result');
  assert.equal(await frame.locator('h1').textContent(),'新版测试 · 方案权衡模型');
  assert(await frame.locator('#challenge').isVisible());
  assert((await frame.locator('#basis summary').textContent()).includes('第 1、2 轮'));
  await frame.locator('#basis summary').click();
  assert((await frame.locator('#basis .why').textContent()).includes('参与人数'));
  for(const quote of ['旧版完成率更高','请看新版情况'])assert((await frame.locator('#basis div').textContent()).includes(quote));
  await frame.locator('#basis summary').click();
  await frame.locator('#challenge summary').click();
  assert((await frame.locator('#challenge p').textContent()).includes('所有开始试用'));
  assert.equal(await frame.locator('nav').count(),0);
  assert.equal(await frame.locator('.node').count(),4);
  assert.equal(await frame.locator('#methodBar strong').textContent(),'方案对照');
  assert((await frame.locator('#methodBar em').textContent()).includes('证据追溯'));
  await frame.locator('#methodBar').click();
  assert((await frame.locator('#methodWhy').textContent()).includes('原始记录'));
  assert((await frame.locator('#methodWhy').textContent()).includes('两种改法'));
  await frame.locator('#methodBar').click();
  assert.equal(await frame.locator('#goal').textContent(),goal);
  assert.equal(await frame.locator('[data-node="N2"] .sentence').textContent(),longText);
  for(const width of [320,375,430,760,820,1280]){
    await p.setViewportSize({width,height:760});
    await p.waitForTimeout(150);
    await frame.locator('#fit').click();
    assert(await frame.locator('.sentence').evaluateAll(nodes=>nodes.every(n=>{
      const b=n.parentElement.getBoundingClientRect(),t=n.getBoundingClientRect();
      return n.scrollHeight<=n.clientHeight+1&&n.scrollWidth<=n.clientWidth+1&&t.bottom<=b.bottom+1&&t.top>=b.top-1;
    })));
    assert(await frame.locator('#goal').evaluate(n=>n.scrollHeight<=n.clientHeight+1&&n.scrollWidth<=n.clientWidth+1));
    assert(await frame.locator('#port').evaluate(view=>{
      const r=view.getBoundingClientRect();
      return [...view.querySelectorAll('.node')].every(n=>{
        const box=n.getBoundingClientRect();
        return box.left>=r.left-1&&box.right<=r.right+1&&box.top>=r.top-1&&box.bottom<=r.bottom+1;
      });
    }));
  }
  await p.setViewportSize({width:1200,height:850});
  await p.waitForTimeout(150);
  await p.waitForTimeout(150);
  assert(await frame.locator('main').evaluate(m=>m.getBoundingClientRect().height<=innerHeight+1));
  await frame.locator('#expand').click();await p.waitForTimeout(100);
  await frame.locator('#expand').click();await p.waitForTimeout(100);
  assert(await frame.locator('main').evaluate(m=>m.getBoundingClientRect().height<=innerHeight+1));
  await frame.locator('#plus').click();
  await frame.locator('#focus').click();
  await frame.locator('#inspect:visible').waitFor();
  assert((await frame.locator('#contribution').textContent()).includes('原始记录'));
  await frame.locator('#trace summary').click();
  assert((await frame.locator('#trace div').textContent()).includes('旧版完成率更高'));
  await frame.locator('#sources summary').click();
  await frame.locator('[data-remove="S1"]').click();
  assert((await frame.locator('h2').textContent()).includes('不足'));
  assert(await frame.locator('#challenge').isHidden());
  assert(await frame.locator('#basis').isHidden());
  await start();await p.waitForSelector('#unverified:visible');
  assert(await p.isHidden('#result'));
  assert((await p.textContent('#unverifiedText')).includes('缺少真实完成率'));
  assert.equal(calls,4);
  await start();await p.waitForSelector('#result:not([inert]):visible');
  await frame.locator('h1').waitFor();
  await frame.locator('#partial:visible').waitFor();
  assert((await frame.locator('#partial').textContent()).includes('做法乙'));
  assert.equal(await frame.locator('.node').count(),3);
  assert.equal(calls,5);
  assert(!fs.existsSync(path.join(tmp,'runs')));
  assert.deepEqual(errors.filter(e=>!e.includes('403')&&!e.includes('favicon')),[]);
  console.log('PASS localhost, product-only presets, desktop columns, long goal & nodes, custom, streamed preview, graph, no implicit calls, responsive 320–1280px, method override, abort, no disk results');
 }finally{await b.close();server.closeAllConnections();server.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
test().catch(e=>{console.error(e);process.exitCode=1});
