// P2 private replay. Model-proposed span annotations live outside the raw corpus.
// No account API, network request, eval, or access to future messages.
const assert = require('node:assert/strict');
const {createHash}=require('node:crypto');
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function cut(thread, through) {
  const end = thread.messages.findIndex(m=>m.id===through);
  assert(end>=0 && thread.messages[end].role==='user','Cut at a user request');
  const messages=thread.messages.slice(0,end+1).map(({id,role,text,at})=>{
    assert(['user','assistant'].includes(role) && text.trim());
    return {id,role,text,at};
  });
  assert.equal(messages.length,new Set(messages.map(m=>m.id)).size);
  return {format:'visiontree.dialogue/1',id:thread.id,through,messages,hash:hash(messages)};
}
// Offsets always refer to the redacted, displayed UTF-16 text, not the original filesystem.
function locate(input,source,quote) {
  const m=input.messages.find(x=>x.id===source);
  assert(m && quote?.length, 'Missing source '+source);
  const start=m.text.indexOf(quote);
  assert(start>=0 && start===m.text.lastIndexOf(quote),'Ambiguous or missing quotation '+source+' '+quote.slice(0,12));
  return {source,role:m.role,start,end:start+quote.length,quote};
}
function prepare(input,method,annotation,verified={}) {
  assert.equal(method.id,'P2');
  assert(method.first_output && method.structure_md && method.limits && method.actions_md);
  assert.equal(input.hash, hash(input.messages),'Material changed, review spans again');
  assert.equal(annotation.hash,input.hash,'Stale annotation');
  assert.equal(input.messages.at(-1).id,input.through);
  assert.equal(input.messages.at(-1).role,'user');
  const {topic,question,relation,ask,items,findings}=annotation;
  const ids=new Set();
  const evidence=items.map(({id,source,quote,kind,label,detail})=>{
    assert(typeof id==='string' && id && !ids.has(id)); ids.add(id);
    if(kind==='audit'){
      const v=verified[source];assert(v?.provenance && v.text);
      return {id,kind,label,detail:v.text,stats:v.stats,span:{role:'audit',source,quote:v.provenance}};
    }
    const span=locate(input,source,quote);
    if(span.role==='assistant')assert.equal(kind,'history','An assistant reply is not an observation');
    else assert(['request','user','reported','idea','quoted','limit'].includes(kind));
    return {id,kind,label,detail,span};
  });
  assert(evidence.some(e=>e.span.source===input.through && e.kind==='request'));
  const edges=[];
  for(const f of findings){
    assert(f.id && !ids.has(f.id) && f.needs.length && f.title && f.limit);
    assert(['context','interpret','hypothesis','verified'].includes(f.type));
    for(const set of f.needs){
      assert(set.length>0 && set.every(k=>ids.has(k)), 'Unknown or circular reference');
      assert(new Set(set).size===set.length);
      if(f.type==='verified')assert(set.every(k=>evidence.some(e=>e.id===k&&e.kind==='audit')));
      for (const k of set)edges.push({from:k,to:f.id,group:f.needs.indexOf(set),type:f.type});
    }
    ids.add(f.id);
  }
  return {format:'visiontree.review/1',id:input.id,topic,question,relation,ask,
    through:input.through,contextHash:input.hash,messageCount:input.messages.length,
    method:{id:method.id,name:method.name,source:method.source.id,exercise:method.first_output,
      boundary:method.limits,structure:method.structure_md,actions:method.actions_md},
    evidence,findings,edges};
}
function evaluate(graph,excluded=[],known=[]){
  const live=new Set(graph.evidence.filter(e=>!excluded.includes(e.id)).map(e=>e.id));
  const active=[];
  for(const f of graph.findings)if(f.needs.some(set=>set.every(k=>live.has(k)))){
    live.add(f.id); active.push(f);
  }
  const order=active.filter(f=>!known.includes(f.id));
  return {active,focus:order.at(-1)||null};
}
module.exports={cut,hash,locate,prepare,evaluate};
