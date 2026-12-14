'use strict';
// Extractive only. Keep exact UTF-16 spans so citations resolve against the unmodified input.
function segments(input){
  const parts=[];
  for(const m of input.messages){
    // A line wrap in pasted prose can split a word or detach a negation.
    // Keep the original newline inside the same span, including for citation checks.
    const lines=[];
    for(const x of m.text.matchAll(/[^。！？；\n]+[。！？；]*|[。！？；]+/gu)){
      const last=lines.at(-1),next=x[0].trim();
      const wrap=last&&/^\r?\n$/.test(m.text.slice(last.index+last.value.length,x.index))&&
        /\p{Script=Han}$/u.test(last.value)&&/^\p{Script=Han}/u.test(next)&&
        !/^[一二三四五六七八九十]+[、.]/.test(next)&&
        (/(?:不|没有|不要|不能|并非|无需|不必|不得|不应|不以|除非|仅当|尚未)[\p{Script=Han}]{0,4}$/u.test(last.value)||
         (last.value.length>=20&&next.length<=10));
      if(wrap)last.value=m.text.slice(last.index,x.index+x[0].length);
      else lines.push({index:x.index,value:x[0]});
    }
    for(const x of lines){
      let rest=x.value, offset=x.index;
      while(rest){
        let size=rest.length;
        if(size>144){
          const comma=Math.max(...['，',',',' '].map(c=>rest.lastIndexOf(c,138)));
          size=comma>=64?comma+1:144;
          if(/[\uD800-\uDBFF]/.test(rest[size-1]))size--;
        }
        const raw=rest.slice(0,size),text=raw.trim(),start=offset+raw.indexOf(text);
        if(text)parts.push({source:m.id,role:m.role,start,end:start+text.length,text,id:'S'+(parts.length+1)});
        offset+=size;rest=rest.slice(size);
      }
    }
  }
  return parts;
}
function terms(s){
  return new Set([...(s.toLowerCase().match(/[a-z0-9]{2,}/g)||[]),
    ...Array.from(s.matchAll(/(?=(\p{Script=Han}{2}))/gu),x=>x[1])]);
}
function score(text,near,goal){
  const t=terms(text);
  let overlap=0;
  for(const word of t)overlap+=Number(near.has(word))+Number(goal.has(word));
  return Math.min(10,overlap)*2+
    12*Number(/但|然而|相反|其实|纠正|误解|反而|冲突|矛盾|代价|忽略|遗漏|未计|不能|不代表|并非|仅仅|只统计|偏差|缺失|风险|\b(but|however|instead|unless|except|bias)\b/i.test(text))+
    6*Number(/如果|只有|除非|导致|取决于|意味着|因此|可能|假如|同时|前提|条件|否则|限制|相比|不一定|可以尝试|\b(if|because|might|depends)\b/i.test(text))+
    3*Number(/\d/.test(text))-8*Number(text.length<6);
}
// Resolve explicit numbered follow-ups against the preceding reply only. Keep the
// proposal as well as its heading. A pointer may signal agreement OR rejection.
function followUps(src,bySource){
  const pairs=[],priority=new Map();
  const boost=(p,n)=>priority.set(p,Math.max(priority.get(p)||0,n));
  for(let i=1;i<src.length;i++){
    if(src[i].role!=='user'||src[i-1].role!=='assistant')continue;
    const previous=bySource.get(src[i-1].id);
    const sections=new Map();
    let section;
    for(const p of previous){
      const heading=p.text.match(/^(?:\*\*)?(\d{1,2})[.、)）](?!\d)/);
      if(heading){
        const id=Number(heading[1]);
        section=[];
        sections.set(id,sections.has(id)?null:section);
      }
      section?.push(p);
    }
    for(const p of bySource.get(src[i].id)){
      for(const ref of p.text.matchAll(/第\s*([一二三四五六七八九十]|\d{1,2})\s*(?:点|条|项|个方案)/gu)){
        const id=Number(ref[1])||' 一二三四五六七八九十'.indexOf(ref[1]);
        const list=sections.get(id);
        if(!list?.length)continue;
        const reply=list.slice(1).find(v=>/[\p{L}\d]{3}/u.test(v.text)&&!/[?？]$/.test(v.text));
        boost(p,130);boost(list[0],100);
        if(reply)boost(reply,120);
        pairs.push({p,heading:list[0],reply});
      }
    }
  }
  return {pairs,priority};
}
function compress(input){
  const all=segments(input),src=input.messages,goal=terms(src.at(-1).text);
  const bySource=new Map(src.map(m=>[m.id,[]]));
  for(const p of all)bySource.get(p.source).push(p);
  const pointers=followUps(src,bySource);
  let turn=0;
  const groups=src.map((m,i)=>{
    if(m.role==='user'||!turn)turn++;
    const parts=bySource.get(m.id);
    if(!parts.length)throw Error('对话中有空白消息。');
    const near=terms([src[i-1],src[i+1]].filter(v=>v?.role==='user').map(v=>v.text).join('\n'));
    const last=i===src.length-1,user=m.role==='user',seen=new Set();
    const ranked=[];
    for(const p of parts){
      if(!user&&!pointers.priority.has(p)&&(seen.has(p.text)||!(/[\p{L}\d]/u.test(p.text))||
        /^(:::writing\b|\[附件已略\]|内置图像工具生成的效果图及提示词)/.test(p.text)))continue;
      seen.add(p.text);
      const priority=score(p.text,near,goal)+(p===parts[0]?3:0)+(p===parts.at(-1)?(last?100:2):0);
      ranked.push({p,priority:priority+(pointers.priority.get(p)||0)});
    }
    if(!ranked.length)ranked.push({p:parts[0],priority:0});
    ranked.sort((a,b)=>b.priority-a.priority);
    return {m,turn,parts,ranked,selected:[],size:0,cap:last?900:user?520:230};
  });
  let remaining=2500,count=0;
  function take(g,item){
    const {p}=item;
    g.selected.push(p);g.size+=p.text.length;remaining-=p.text.length;count++;
  }
  // One anchor per message, then favour the latest question and user's constraints.
  for(const g of groups)take(g,g.ranked.shift());
  if(count>480||remaining<0)throw Error('对话轮次过多，无法在压缩预算内保留每条消息。请分段输入。');
  const candidates=groups.flatMap(g=>g.ranked.map((item,i)=>({g,item,
    weight:item.priority+(g.m.role==='user'?14:0)+(g===groups.at(-1)?20:0)-i*2})));
  candidates.sort((a,b)=>b.weight-a.weight);
  for(const {g,item} of candidates){
    const n=item.p.text.length;
    if(count>=480)break;
    if(n<=remaining&&g.size+n<=g.cap)take(g,item);
  }
  const parts=[];
  let omitted=0;
  const messages=groups.map(({m,turn,parts:original,selected})=>{
    selected.sort((a,b)=>a.start-b.start);
    const excerpt=selected.length!==original.length;
    if(excerpt)omitted++;
    const text=selected.map(p=>{
      p.id='S'+(parts.length+1);parts.push(p);return p.id+' '+p.text;
    }).join('\n');
    return {turn,id:m.id,role:m.role,...(excerpt?{excerpt:true}:{}),text};
  });
  const selected=new Set(parts);
  const links=pointers.pairs.filter(v=>selected.has(v.p)&&selected.has(v.heading))
    .map(({p,heading,reply})=>({response:p.id,prior:[heading,reply].filter(v=>selected.has(v)).map(v=>v.id)}));
  return {messages,parts,links,stats:{turns:turn,original:src.reduce((n,m)=>n+m.text.length,0),kept:2500-remaining,omitted}};
}
module.exports={compress,segments};
