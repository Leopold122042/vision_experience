'use strict';
const {performance}=require('node:perf_hooks');
const limits={headers:45000,first:90000,idle:45000,total:150000,notice:22000};
const why={headers:'未收到响应头',first:'尚未收到模型正文',idle:'模型正文中断',total:'总耗时达到上限'};

// Return a normal chat completion to keep the same validators for SSE and JSON.
async function receive(endpoint,body,key,transport,{info,saveRaw,signal,onProgress=()=>{},onNodes,timeouts={}}){
  const budget={...limits,...timeouts}, begin=performance.now(), elapsed=()=>Math.round(performance.now()-begin);
  const controller=new AbortController();
  const stop=()=>controller.abort(new Error('用户已取消请求'));
  signal?.addEventListener('abort',stop,{once:true});
  if(signal?.aborted)stop();
  let alarm,raw='',pending='',text='',draft=false,lastContent=0,sse=false,done=false;
  let finish=null,refusal='',error,native;
  Object.assign(info,{request_bytes:Buffer.byteLength(JSON.stringify(body)),timeouts_ms:budget,
    headers_ms:null,first_byte_ms:null,first_content_ms:null,output_chars:0,keepalives:0,body_complete:false});
  const event=(stage,extra={})=>onProgress({stage,ms:elapsed(),chars:text.length,...extra});
  // A heartbeat proves the route is alive, not that output has started.
  const notice=setTimeout(()=>{
    if(info.first_content_ms===null)event('waiting',{connected:info.headers_ms!==null,
      reasoning:!!info.reasoning_seen,keepalives:info.keepalives});
  },budget.notice);
  function arm(kind,deadline){
    clearTimeout(alarm);
    if(deadline>=budget.total){kind='total';deadline=budget.total}
    alarm=setTimeout(()=>{
      info.timeout_kind=kind;
      controller.abort(new Error(why[kind]+'（'+(elapsed()/1000).toFixed(1)+' 秒）。已停止，未自动重试。'));
    },Math.max(0,deadline-elapsed()));
  }
  function content(chunk){
    if(!chunk)return;
    text+=chunk;
    if(!chunk.trim())return;
    if(info.first_content_ms===null){info.first_content_ms=elapsed();event('content')}
    info.output_chars=text.length;
    info.last_content_ms=elapsed();
    if(!draft){
      const m=text.match(/"(?:headline|eInsight|aInsight|bGoal)"\s*:\s*("(?:[^"\\]|\\.)*")/);
      if(m){
        let title;
        try{title=JSON.parse(m[1])}catch{}
        if(typeof title==='string'&&title){
          draft=true;info.draft_ms=elapsed();
          const insight=m[0].startsWith('"aInsight"')&&!/"kind"\s*:\s*"review"/.test(text);
          if(insight)info.insight_ms=info.draft_ms;
          event('draft',{title,insight});
        }
      }
    }
    // A valid prefix ending at the closed fNodes array is enough to preview.
    // Never invent closing brackets for a partial array, or treat this as completion.
    if(onNodes&&sse&&chunk.includes(']')&&text.includes('"fNodes"')&&text.length<64000){
      for(let at=text.indexOf(']',Math.max(0,text.length-chunk.length));at!==-1;at=text.indexOf(']',at+1)){
        let part;
        try{part=JSON.parse(text.slice(0,at+1)+'}')}catch{continue}
        if(!Array.isArray(part.fNodes)||!Number.isInteger(part.hFocus)||!part.aInsight)continue;
        info.nodes_ms=elapsed();
        onNodes(part);onNodes=null;break;
      }
    }
    if(text.length-lastContent>=120){event('progress');lastContent=text.length}
    arm('idle',elapsed()+budget.idle);
  }
  function line(v){
    if(v.startsWith(':')){info.keepalives++;return}
    if(!v.startsWith('data:'))return;
    const data=v.slice(5).trim();
    if(data==='[DONE]'){done=true;return}
    if(!data)return;
    let r;
    try{r=JSON.parse(data)}catch{throw Error('收到损坏的流式数据。')}
    for(const k of ['model','provider','usage','id'])if(r[k]!=null)info[k]=r[k];
    const c=r.choices?.[0];
    if(r.error||c?.error){error=r.error||c.error;done=true;return}
    if(!c)return;
    if(c.delta?.reasoning||c.delta?.reasoning_details)info.reasoning_seen=true;
    if(c.delta?.refusal)refusal+=c.delta.refusal;
    content(c.delta?.content??c.message?.content);
    if(c.finish_reason){finish=c.finish_reason;native=c.native_finish_reason}
  }
  try{
    info.stage='transport';
    controller.signal.throwIfAborted();
    arm('headers',budget.headers);
    const res=await transport(endpoint,{method:'POST',redirect:'error',signal:controller.signal,
      headers:{Authorization:'Bearer '+key.trim(),'Content-Type':'application/json',Accept:'text/event-stream'},
      body:JSON.stringify(body)});
    info.http_status=res.status;info.headers_ms=elapsed();info.stage='read';event('headers',{status:res.status});
    arm('first',info.headers_ms+budget.first);
    sse=res.ok&&!!res.headers?.get('content-type')?.includes('text/event-stream');
    const decoder=new TextDecoder();
    if(res.body)for await(const part of res.body){
      controller.signal.throwIfAborted();
      info.first_byte_ms??=elapsed();
      const str=decoder.decode(part,{stream:true});
      raw+=str;
      if(raw.length>4000000)throw Error('响应过大，已停止。');
      if(res.ok&&!sse&&/^\s*(?:data:|:)/.test(raw)){sse=true;pending=raw.slice(0,raw.length-str.length)}
      if(sse){
        pending+=str;
        const lines=pending.split(/\r?\n/);pending=lines.pop();
        for(const l of lines){line(l);if(done)break}
        if(done)break;
      }else if(res.ok && raw.trimStart().startsWith('{')){
        // Non-streaming providers may send whitespace before the actual JSON.
        if(str.trim())arm('idle',elapsed()+budget.idle);
      }
    }
    controller.signal.throwIfAborted();
    raw+=decoder.decode();
    if(sse&&pending&&!done)line(pending);
    info.body_complete=true;
    info.stage=res.ok?'decode':'http';
    if(sse){
      if(!done&&!finish)throw Error('流式连接提前关闭，未收到结束标记。');
      return {res,r:{id:info.id,model:info.model,provider:info.provider,usage:info.usage,error,
        choices:[{finish_reason:finish,native_finish_reason:native,message:{content:text,refusal}}]}};
    }
    let r;
    try{r=JSON.parse(raw)}catch{if(res.ok)throw Error('OpenRouter 响应体不是有效 JSON。')}
    if(res.ok)content(r?.choices?.[0]?.message?.content);
    return {res,r};
  }catch(e){
    if(controller.signal.aborted)throw controller.signal.reason;
    throw e;
  }finally{
    clearTimeout(notice);clearTimeout(alarm);signal?.removeEventListener('abort',stop);
    info.elapsed_ms=elapsed();info.streamed=sse;info.response_bytes=Buffer.byteLength(raw);
    info.whitespace_only=raw.length>0&&!raw.trim();
    if(info.http_status!=null)saveRaw(raw);
  }
}
module.exports={receive,limits};
