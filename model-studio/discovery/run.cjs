'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const D=require('../skills/model-text/dialogue.cjs');
const API=require('./openrouter.cjs');
const brief=require('./brief.cjs');
const relations=require('./relations.cjs');
const {scan,source,summarize}=require('./compare.cjs');
// The preset corpus is read-only. Preview, scan and live results stay in memory.
const root=require('./corpus.cjs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const cases=['paired','protocol','budget','feedback','recommend'];
function custom(text){
  if(typeof text!=='string'||!text.trim()||text.length>32000)throw Error('请输入 1–32000 字对话。');
  const messages=[];
  for(const l of text.trim().split(/\r?\n/)){
    const m=l.match(/^\s*(我|用户|助手|AI|user|assistant)\s*[:：]\s*(.*)$/i);
    if(!m&&messages.length){messages.at(-1).text+='\n'+l;continue}
    const role=m&&/^(助手|AI|assistant)$/i.test(m[1])?'assistant':'user';
    messages.push({id:(role==='user'?'U':'A')+(messages.length+1),role,text:m?m[2]:l});
  }
  if(messages.at(-1).role!=='user'||messages.some(m=>!m.text.trim()))
    throw Error('请补全每条消息，并以用户提问结束。');
  return D.cut({messages,id:'custom'},messages.at(-1).id);
}
function route(name,noTable,{brief,relations,compact,methodId}){
  if(brief&&relations)throw Error('请只指定一种请求格式。');
  if(brief||compact&&!relations&&name==='paired'&&!noTable&&!methodId)return 'brief';
  return relations||compact?'relations':'legacy';
}
function prepare(name,userOnly=false,model=API.defaultModel,noTable=false,limit=process.env.VT_MAX_TOKENS,options={}){
  assert(cases.includes(name)||name==='custom','情景无效');
  let d;
  if(name==='custom')d=custom(options.text);
  else{
    const raw=read(path.join(root,'input',name+'.json'));
    assert(raw.format==='visiontree.dialogue/1' && raw.id===name);
    d=D.cut(raw,raw.through);
    assert.equal(raw.hash,d.hash,'输入已变化，请重新准备截断语料');
  }
  const messages=d.messages.filter(m=>!userOnly||m.role==='user');
  const input=D.cut({...d,messages},d.through);
  const method=require('./methods.cjs').raw.P2;
  assert.equal(method.source.id,'7AD825AF');
  const analysis=name==='paired'&&!noTable?scan(read(path.join(root,'measurements.json')),['G0','G1','G2']):{tables:[],reversals:[]};
  const body=API.request(input,method,analysis.tables,model,limit);
  const job={body,input,method,...analysis};
  job.route=route(name,noTable,options);
  if(job.route!=='legacy')job.context=require('./compress.cjs').compress(input);
  if(job.route==='relations')job.body=relations.request(job,options.methodId);
  if(job.route==='brief'){
    if(!analysis.tables.length)throw Error('分组快审需要消融实验和复算表。');
    job.body=brief.request(job);
  }
  return job;
}
function page(graph,input,tag){
  const template=fs.readFileSync(path.join(__dirname,'model.html'),'utf8');
  const messages=input.messages.map(({id,role,text})=>({id,role,text}));
  const map=graph.findings.some(n=>n.metrics)?null:require('./layout.cjs').compile(graph);
  return template.replace('/*COMPACT*/',()=>require('./layout.cjs').compact.toString())
    .replace('/*FUNCTION*/',()=>D.evaluate.toString())
    .replace('/*GRAPHS*/',()=>JSON.stringify([{...graph,map,messages,origin:tag}]).replace(/</g,'\\u003c'));
}
function offline({input,method,reversals}){
  const hit=reversals[0];
  if(!hit)return null;
  const {all,high,low}=hit;
  const items=[all,high,low].map(t=>({id:t.id,kind:'audit',source:t.id,label:t.left+' / '+t.right+' · '+t.group}));
  const last=input.messages.at(-1);
  items.push({id:'Q',source:last.id,quote:last.text,kind:'request',label:'当前问题',detail:'仅作对照，离线统计未解析语义'});
  const findings=[{id:'F1',type:'verified',title:'全部配对的平均差为 '+all.delta.toFixed(2)+' 元',
    limit:source(all).text,needs:[[all.id]]},{id:'F2',type:'verified',...summarize(hit),needs:[[high.id,low.id]]}];
  return D.prepare(input,method,{items,findings,topic:'配对费用',relation:'本地数值扫描',question:'哪些分组内两个指标的排序不同？',
    ask:'更换独立训练种子，分组差异能否复现？',hash:input.hash},Object.fromEntries([all,high,low].map(t=>[t.id,source(t)])));
}
async function main(args,previewHash,transport,options={}){
  const [mode='scan',name='paired',...flags]=args;
  if(!['scan','preview','live'].includes(mode)||!flags.every(f=>['--user-only','--no-table','--compact','--brief','--relations'].includes(f)))
    throw Error('node discovery/run.cjs scan | preview <case> | live <case> [--user-only] [--no-table] [--compact | --brief | --relations]');
  const noTable=flags.includes('--no-table'),compact=flags.includes('--compact');
  const settings={text:options.text,compact,brief:flags.includes('--brief'),relations:flags.includes('--relations'),methodId:options.methodId};
  const format=route(name,noTable,settings),quick=format==='brief',explore=format==='relations';
  const model=options.model||process.env.VT_MODEL||API.defaultModel;
  const job=options.prepared??prepare(name,flags.includes('--user-only'),model,noTable,options.limit,settings);
  if(job.route!==format||job.body.model!==model||job.input.id!==name)throw Error('请求设置发生变化，请重新预览。');
  const {body,input,tables}=job;
  const key=(options.key||process.env.OPENROUTER_API_KEY)?.trim();
  const redact=text=>key&&key.length>=8?text.replaceAll(key,'[REDACTED]'):text;
  const fingerprint=D.hash(body);
  const log=options.onProgress?()=>{}:console.log;
  if(mode==='preview'){
    log('仅本机预览。本次请求内容如下。');
    log(redact(JSON.stringify(body,null,2)));
    return fingerprint;
  }
  function render(graph,tag){
    const html=page(graph,input,tag);
    if(!options.onProgress){
      log(graph.topic);
      if(graph.goal)log(graph.goal);
      if(graph.method.label)log(graph.method.label,graph.method.guide);
      for(const f of graph.findings)log(f.step?f.step+' · '+f.title:f.title);
      if(graph.ask)log(graph.ask);
    }
    return html;
  }
  if(mode==='scan'){
    const graph=offline(job);
    if(!graph){console.log('未发现相反排序或没有可用的配对数据。没有生成结论。');return}
    return {graph,html:render(graph,'仅本地数值扫描，未调用模型。')};
  }
  const info={stage:'preflight',match_ms:job.matchMs,requested_model:body.model,max_tokens:body.max_tokens,
    http_status:null,body_complete:false,error:null};
  let proposal;
  try{
    if(previewHash && fingerprint!==previewHash)throw Error('材料已变更，请重新预览。没有联网。');
    info.fingerprint=fingerprint;
    const onProgress=options.onProgress||((e)=>{
      const label={waiting:'仍在等待正文',headers:'已收到响应头',content:'开始生成正文',draft:'候选判断（待核）',progress:'正在生成'}[e.stage];
      console.log((e.ms/1000).toFixed(1)+'s',label,e.title?redact(e.title):e.chars+' 字');
    });
    const sentAt=performance.now();
    const onNodes=explore&&options.previewGraph?partial=>{
      try{
        const issues=[],draft=relations.assemble(job,partial,issues);
        if(draft.reviewOnly||draft.missing.length||draft.focusId!=='N'+partial.hFocus)return;
        draft.generator=body.model;
        const html=page(draft,input,'初版图 · 追问与方法说明尚未完成');
        info.preview_ms=Math.round(performance.now()-sentAt);
        onProgress({stage:'map',html,ms:info.preview_ms});
      }catch{
        // A provider may reorder keys. Always validate the complete response separately.
      }
    }:undefined;
    const answer=await API.send(body,key,transport,{info,signal:options.signal,onProgress,onNodes});
    proposal=answer.proposal;
    info.stage='validate';
    info.issues=[];
    const graph=explore?relations.assemble(job,answer.proposal,info.issues):quick?brief.assemble(job,answer.proposal):require('./recover.cjs').recover(job,answer.proposal,info.issues);
    graph.issues=info.issues;
    graph.generator=answer.model||body.model;
    info.stage='publish';
    log('实际模型',answer.model,'费用 USD',answer.usage?.cost??'未返回');
    const html=render(graph,'OpenRouter · '+body.model+(quick?' · 模型选择指标并判断方向，本机核对数值，验证问题待审。':' · 结构和引用已核验，语义待复核。'));
    info.graph_ms=Math.round(performance.now()-sentAt);
    info.stage='complete';
    return {html,graph,info};
  }catch(e){
    const message=redact((info.issues?.join('；')||e.message).slice(0,320));
    const failure={stage:info.stage,message,elapsed:info.elapsed_ms,status:info.http_status,timeout:info.timeout_kind,headers:info.headers_ms,first:info.first_content_ms,chars:info.output_chars,keepalives:info.keepalives,reasoning:info.reasoning_seen};
    if(info.stage==='validate'&&Array.isArray(proposal?.fNodes)){
      failure.unverified=[proposal.aInsight,...proposal.fNodes.slice(0,4).map(n=>n?.text)].filter(t=>typeof t==='string')
        .map(t=>redact(t).slice(0,100));
    }
    options.onError?.(failure);
    throw Error('['+failure.stage+'] '+message);
  }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{
  console.error(e.name==='AssertionError'?'输入或返回内容未通过校验，未生成图。请核对引用、材料角色及依赖关系。':e.message);
  process.exitCode=1;
});
module.exports={main,prepare,page,offline};
