'use strict';
const API=require('./openrouter.cjs');
const {locate}=require('../skills/model-text/dialogue.cjs');
// Only whitespace and typographic punctuation may vary. Keep the original span.
function indexOfQuote(text,quote){
  const fold=s=>s.replace(/[，。！？；：（）]/g,c=>',.!?;:()'['，。！？；：（）'.indexOf(c)]);
  const at=[],chars=[];
  for(let i=0;i<text.length;i++)if(!/\s/.test(text[i])){at.push(i);chars.push(text[i])}
  const target=fold(quote.replace(/\s/g,'')),hay=fold(chars.join(''));
  if(target.length<5)return [];
  const pos=hay.indexOf(target);
  if(pos<0)return [];
  if(pos!==hay.lastIndexOf(target))return [null,null];
  return [text.slice(at[pos],at[pos+target.length-1]+1)];
}
function recover(job,out,issues){
  const {input,method,tables}=job;
  const build=proposal=>API.assemble(input,method,tables,proposal);
  try{return build(out)}catch{
    if(!Array.isArray(out?.items)||!Array.isArray(out.findings))throw Error('缺少证据或判断列表，请检查模型响应。');
  }
  const counts=new Map();
  for(const x of [...out.items,...out.findings])counts.set(x?.id,(counts.get(x?.id)||0)+1);
  const items=[],available=new Set(tables.map(t=>t.id)),requests=new Set();
  for(const original of out.items){
    const x={...original};
    if(!/^E[1-9]\d*$/.test(x.id)||counts.get(x.id)!==1||typeof x.quote!=='string'||!x.quote.trim()){
      issues.push('已隔离缺少原文或编号重复的材料');continue;
    }
    let span;
    try{span=locate(input,x.source,x.quote)}catch{
      const hits=input.messages.flatMap(m=>indexOfQuote(m.text,x.quote).map(q=>({m,q})));
      if(hits.length!==1||!hits[0].q){issues.push(x.id+' 引文缺失或不唯一，已隔离');continue}
      const [{m,q}]=hits;
      try{span=locate(input,m.id,q)}catch{issues.push(x.id+' 无法唯一定位');continue}
      issues.push(x.id+' 已按原文重定位：'+x.source+' → '+m.id);
      x.source=m.id;x.quote=q;
    }
    if(x.kind==='request'){
      if(x.source!==input.through){issues.push(x.id+' 非当前提问，已隔离');continue}
      requests.add(x.id);
    }else if((span.role==='assistant')!==(x.kind==='history')){
      x.kind=span.role==='assistant'?'history':'user';
      issues.push(x.id+' 发言者已按原文更正为'+(x.kind==='history'?'历史助手':'用户'));
      x.detail=x.quote;
    }
    available.add(x.id);items.push(x);
  }
  const findings=[];
  for(const f of out.findings){
    if(!f||!/^F[1-9]\d*$/.test(f.id)||counts.get(f.id)!==1||!Array.isArray(f.needs)||!f.needs.length||
      !['interpret','hypothesis','context'].includes(f.type)||!f.title?.trim?.()||!f.limit?.trim?.()){
      issues.push('已隔离无效判断');continue;
    }
    const needs=f.needs.filter(group=>Array.isArray(group)&&group.length&&new Set(group).size===group.length&&group.every(id=>available.has(id)));
    if(needs.length!==f.needs.length)issues.push(f.id+' 的无效依据组已隔离（编号不存在、重复或依赖已失效）');
    if(!needs.length)continue;
    if(needs.every(group=>group.every(id=>requests.has(id)))){issues.push(f.id+' 仅由提问支撑，已隔离');continue}
    available.add(f.id);findings.push({...f,needs});
  }
  // Never invent missing edges. Every surviving graph must pass the original checks.
  while(findings.length){
    const used=new Set(findings.flatMap(f=>f.needs.flat()));
    const kept=items.filter(e=>used.has(e.id));
    try{return build({topic:out.topic,relation:out.relation,ask:out.ask,question:out.question,items:kept,findings})}
    catch{issues.push(findings.pop().id+' 无法组成具有实质依据的完整判断，已隔离')}
  }
  throw Error(issues.join('；')||'没有能关联到当前问题和实质证据的判断。');
}
module.exports={recover};
