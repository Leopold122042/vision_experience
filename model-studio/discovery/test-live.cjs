'use strict';
// End-to-end runner tests with synthetic input and injected, offline transports.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const D=require('../skills/model-text/dialogue.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'vt-discovery-'));
process.env.VT_PRIVATE_DIR=root;
delete process.env.VT_MODEL;
delete process.env.VT_MAX_TOKENS;
const secret='TEST-ONLY-FAKE-SECRET';
process.env.OPENROUTER_API_KEY=secret;
const {main,prepare}=require('./run.cjs');
const API=require('./openrouter.cjs');
const messages=[{role:'user',id:'U1',text:'旧版完成率更高。'},{role:'user',id:'U2',text:'新版会更快吗？'}];
const input=D.cut({id:'paired',messages},'U2');
fs.mkdirSync(path.join(root,'input'));
fs.writeFileSync(path.join(root,'input','paired.json'),JSON.stringify(input));
const proposal={topic:'版本',question:'新版会更快吗？',relation:'指标',ask:'时间如何？',
  items:messages.map((m,i)=>({id:'E'+(i+1),source:m.id,quote:m.text,kind:i?'request':'reported',label:'材料',detail:'原话'})),
  findings:[{id:'F1',type:'interpret',title:'完成率不能说明用时',limit:'缺少用时数据',needs:[['E1','E2']]}]};
const flags=['paired','--user-only','--no-table'];
fs.writeFileSync(path.join(root,'measurements.json'),JSON.stringify([{id:'a',cost:[1,2,3]},
 {id:'b',cost:[1,10,null]},{id:'c',cost:[2,1,null]}]));
const originalFiles=fs.readdirSync(root,{recursive:true}).sort();
const unchanged=()=>assert.deepEqual(fs.readdirSync(root,{recursive:true}).sort(),originalFiles);
for(const name of ['mkdirSync','mkdtempSync','writeFileSync','appendFileSync','createWriteStream']){
  fs[name]=()=>assert.fail('Unexpected filesystem write: '+name);
}
const reply=(content,finish_reason='stop')=>JSON.stringify({choices:[{finish_reason,message:{content}}],usage:{completion_tokens:31}});
async function run(transport,stage,raw,hash){
  let err;
  const attempt=main(['live',...flags],hash,transport,{onError:e=>{err=e}});
  if(stage==='complete'){
    const {html,info}=await attempt;
    assert.equal(info.stage,stage);
    assert(html.includes('完成率不能说明用时'));
    assert(!html.includes(secret));
    unchanged();return info;
  }
  await assert.rejects(attempt,e=>e.message.includes('['+stage+']')&&!e.message.includes(secret));
  unchanged();
  assert.equal(err.stage,stage);
  assert(!JSON.stringify(err).includes(secret));
  return err;
}
async function test(){
  assert.equal(prepare('paired',true,undefined,true).body.model,'moonshotai/kimi-k2.6');
  assert.equal(prepare('paired',true,undefined,true).body.max_tokens,3072);
  for(const v of ['0','1.5','-1','1e3','abc','9007199254740992'])assert.throws(()=>API.maxTokens(v));
  process.env.VT_MAX_TOKENS='8192';
  const hash=await main(['preview',...flags]);
  assert((await main(['scan','paired'])).html.includes('平均节费'));
  unchanged();
  const raw=reply(JSON.stringify(proposal));
  const ok=await run(async(url,opts)=>{
    assert.equal(JSON.parse(opts.body).max_tokens,8192);
    return new Response(raw);
  },'complete',raw,hash);
  assert.equal(ok.finish_reason,'stop');
  assert.equal(ok.usage.completion_tokens,31);
  process.env.VT_MAX_TOKENS='8193';
  await run(()=>assert.fail(),'preflight',undefined,hash);
  const denied=JSON.stringify({error:{message:'Region blocked',metadata:{failed_routing_step:'geo'}}});
  const http=await run(async()=>new Response(denied,{status:403}),'http',denied);
  assert.equal(http.status,403);
  assert(http.message.includes('Region blocked'));
  const truncated=reply('{','length');
  const short=await run(async()=>new Response(truncated),'completion',truncated);
  assert(short.message.includes('length'));
  for(const [body,stage] of [['','decode'],['<html>bad</html>','decode'],[denied,'completion'],
    ['{"choices":[{"message":{"refusal":"blocked"},"finish_reason":"stop"}]}','completion'],
    [reply('broken'),'parse'],[reply('{}'),'validate']]){
    await run(async()=>new Response(body),stage,body);
  }
  const offline=await run(async()=>{throw Error(secret,{cause:{code:'ECONNRESET'}})},'transport');
  assert(offline.message.includes('[REDACTED]'));
  const partial=await run(async()=>({status:200,body:(async function*(){
    yield Buffer.from('half');throw Error('disconnected');
  })()}),'read','half');
  assert(partial.message.includes('disconnected'));
  await run(async()=>new Response(secret,{status:502}),'http','[REDACTED]');
  unchanged();console.log('PASS in-memory scan/preview/live/errors, default model, token limit, preview, success, HTTP, truncation, refusal, parsing, validation, transport, partial body and redaction. No network.');
}
const log=console.log;
console.log=(...args)=>{if(args[0]?.startsWith('PASS'))log(...args)};
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  console.log=log;
  fs.rmSync(root,{recursive:true,force:true});
});
