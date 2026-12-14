'use strict';
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {randomBytes}=require('node:crypto');
const {prepare,main}=require('./run.cjs');
const {hash}=require('../skills/model-text/dialogue.cjs');
const root=require('./corpus.cjs');
const {defaultMaxTokens,defaultModel}=require('./openrouter.cjs');
const {catalog}=require('./methods.cjs');
const models=[defaultModel,'deepseek/deepseek-v4.1-flash','qwen/qwen4-max','deepseek/deepseek-v4-pro','xiaomi/mimo-v2.6-flash','qwen/qwen3.8-flash','openai/gpt-5.4-mini','openai/gpt-5.4','openai/gpt-5.5'];
const presets=[['feedback','VisionTree 产品构想'],['recommend','思维模型推荐该何时更新']];
function create(transport){
  const token=randomBytes(24).toString('hex');
  const sources=presets.filter(([id])=>fs.existsSync(path.join(root,'input',id+'.json')));
  sources.push(['custom','自填对话']);
  let busy=false;
  const server=http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; frame-src 'self' about:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'");
    const json=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
    if(req.headers.host!==host)return json(403,{error:'非法主机'});
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(fs.readFileSync(path.join(__dirname,'web.html'),'utf8').replace('SESSION_TOKEN',token));
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-vt-session']!==token)
      return json(403,{error:'请重新打开本机页面'});
    const ctrl=new AbortController();
    res.once('close',()=>{if(!res.writableEnded)ctrl.abort()});
    let started=false;
    const emit=event=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
    try{
      let data='';
      req.setEncoding('utf8');
      for await(const part of req){data+=part;if(data.length>110000)return json(413,{error:'输入过长'})}
      const x=JSON.parse(data);
      if(req.url==='/settings')return json(200,{sources,models,defaultModel,methods:catalog,limit:defaultMaxTokens,hasKey:!!process.env.OPENROUTER_API_KEY?.trim()});
      if(!sources.some(([id])=>id===x.name)||!models.includes(x.model)||x.scope!==undefined)
        return json(400,{error:'请刷新页面并选择情景和模型。'});
      const job=prepare(x.name,false,x.model,true,defaultMaxTokens,{compact:true,text:x.text,methodId:x.methodId});
      const fingerprint=hash(job.body);
      if(req.url==='/preview')return json(200,{fingerprint,body:job.body,stats:job.context.stats,match:job.matchMs,count:job.input.messages.length,
        bytes:Buffer.byteLength(JSON.stringify(job.body))});
      if(req.url!=='/live'||fingerprint!==x.confirm)return json(409,{error:'请先检查最新的请求预览。'});
      if(busy)return json(409,{error:'已有一个请求正在运行，请稍候。'});
      if(!x.key?.trim()&&!process.env.OPENROUTER_API_KEY?.trim())return json(400,{error:'请填写 OpenRouter API Key。'});
      busy=true;started=true;
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});
      emit({stage:'start'});
      const args=['live',x.name,'--compact','--no-table'];
      let failed;
      try{
        const {html,info}=await main(args,fingerprint,transport,{prepared:job,previewGraph:true,methodId:x.methodId,key:x.key,model:x.model,text:x.text,
          limit:defaultMaxTokens,signal:ctrl.signal,onProgress:emit,onError:e=>{failed=e}});
        emit({stage:'complete',html,
          map:info.preview_ms,last:info.last_content_ms,match:info.match_ms,insight:info.insight_ms,provider:info.provider,input:info.usage?.prompt_tokens,output:info.usage?.completion_tokens,
          headers:info.headers_ms,elapsed:info.elapsed_ms,graph:info.graph_ms,first:info.first_content_ms,cost:info.usage?.cost});
      }catch{
        emit({stage:'error',timing:failed,error:failed?'['+failed.stage+'] '+failed.message:'请求未完成，请重新检查输入和预览。'});
      }
      res.end();
    }catch(e){
      if(!res.headersSent)json(400,{error:e.code==='ENOENT'?'找不到本机语料或统计表，可切换至自填对话。':
        e.name==='AssertionError'?'语料校验失败。':e.message});
      else res.end();
    }finally{if(started)busy=false}
  });
  return server;
}
if(require.main===module){
  const server=create();
  server.listen(0,'127.0.0.1',()=>{
    const url='http://127.0.0.1:'+server.address().port+'/';
    console.log('VisionTree · 本机测试页 '+url+'\n保留此窗口，按 Ctrl+C 关闭服务。');
    if(process.argv.includes('--open')&&process.platform==='win32'){
      require('node:child_process').execFile('cmd.exe',['/d','/c','start','',url],{windowsHide:true},
        err=>{if(err)console.log('请手动打开上方地址。')});
    }
  });
}
module.exports={create};
