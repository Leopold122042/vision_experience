'use strict';
const fs=require('node:fs'),path=require('node:path');
const guide=fs.readFileSync(path.join(__dirname,'..','SKILL.md'),'utf8')
  .split('## 发现原则')[1].split('## 在项目中使用')[0].trim();
// Same instructions for every dialogue. Only the evidence addresses vary.
function groupSources(messages,parts,eligible){
 const ids=new Set(eligible),groups=[];
 for(const m of messages){
   if(m.role!=='user')continue;
   const refs=parts.filter(p=>p.source===m.id&&ids.has(p.id)).map(p=>p.id);
   if(refs.length)groups.push({turn:m.turn,refs});
 }
 return groups;
}
const normalize=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
// Match against one previous statement at a time. Never combine different
// sources to declare a synthesis old. Partial overlap is a review hint only.
function overlap(title,messages){
 const t=normalize(title);
 if(t.length<8)return null;
 const grams=new Set(Array.from({length:t.length-2},(_,i)=>t.slice(i,i+3)));
 let best=null;
 for(const m of messages){
   for(const sentence of m.text.split(/[。！？；\n]/u)){
     const s=normalize(sentence);
     if(!s)continue;
     if(s.includes(t))return {source:m.id,role:m.role,exact:true};
     if(grams.size<8)continue;
     let hits=0;
     for(const gram of grams)if(s.includes(gram))hits++;
     if(hits/grams.size>=0.72&&hits>(best?.hits||0))best={source:m.id,role:m.role,exact:false,hits,quote:sentence.trim()};
   }
 }
 return best;
}
function clean(text){
 if(typeof text!=='string')return text;
 return text.replace(/[（(【\[]\s*(?:[ST]\d+[\s,，、→-]*)+[）)】\]]/gu,'').trim();
}
// A factual number introduced by the model must be present in a cited source.
// This catches a narrow class of errors, not semantic entailment.
function newFigure(text,sources){
 const figures=t=>t.match(/\d+(?:\.\d+)?[%％]?/g)||[];
 const seen=new Set(sources.flatMap(figures));
 return figures(text).some(n=>!seen.has(n));
}
module.exports={guide,groupSources,overlap,clean,newFigure};
