'use strict';
const {catalog,raw}=require('./methods.cjs');
// Alternative ways of expressing the same reasoning task across different domains.
const intents={
 P12:'是否证明 能否证明 能说明 用来证明 证明新 能直接 是否代表 能代表 证明了 是不是对 评价指标 反映出 如何衡量 衡量 成功标准 有效性',
 P9:'找回当时 事后 当初 留痕 追踪 复盘 回溯 追溯 原始记录 更新结果 后续结果 可查',
 P7:'另一种解释 也可能 原因 归因 因果 混杂 到底是 为什么会',
 P8:'真实意图 动机 为什么用户 用户行为 犹豫 访谈 纠结 却不 放弃 不下单 不愿意',
 P2:'核心贡献 共同支持 共同说明 合起来 核心结论',
 P6:'分配时间 时间分配 预算分配 来不及 花多少时间',
 W10:'单次改动 回归 越改越 一次只改 改坏 单变量 小步 反复修改',
 W2:'优先级 先做 最小可行 推迟 首版 最小版本 取舍 第一版',
 W5:'不一致 版本差异 线上线下 多人协作 版本管理',
 W6:'触发条件 什么时候触发 判断标准 刷新推荐 测试用例 是否可用',
 W7:'谁来负责 接手 交接 责任人',W12:'选型 哪个工具 选工具 要不要用',
 WL2:'有什么用 为什么要用 吸引力 有什么价值 愿意试用 直接好处',
 WL1:'点不动 点进去 跳转 入口 按钮 断链',
 S4:'什么时候 是否值得 是否应该 该不该 何时 要不要 决策条件 是否需要 决定是否 触发 阈值',
 S2:'证据不足 能否支撑 支撑判断 证据链 可信度 判断依据',
 S12:'方案对比 两种方案 两个方案 怎么选 二选一 两条路 权衡',
 S9:'用户反馈 实际体验 测试数据 流失 完成率 满意度 问卷 样本 覆盖人群 受访者 比较口径',
 S7:'意见不一 争论 意见分歧 看法不同 各执一词',
 S11:'多种版本 不同听众 先看概要 展开细节',S3:'怎么读图 图表展示 可视化 比较口径',
 SL1:'质疑 挑战 反例 追问 反驳 答辩 改变判断',
 L1:'句子 太长 精简 文案 看不懂',L2:'逻辑混乱 结构混乱 重复 段落顺序'
};
const grams=t=>new Set([...(t.toLowerCase().match(/[a-z0-9]{2,}/g)||[]),
 ...Array.from(t.matchAll(/(?=(\p{Script=Han}{2}))/gu),m=>m[1])]);
const df=new Map();
const index=catalog.map(m=>{
 const card=raw[m.id], core=grams([m.name,m.label,m.check,card.use_when,...m.steps].join(' '));
 const terms=grams([card.structure_md,card.actions_md,card.first_output,card.limits].join(' '));
 for(const t of new Set([...terms,...core]))df.set(t,(df.get(t)||0)+1);
 return {m,core,terms,cues:intents[m.id]?.split(' ')||[]};
});
// Compute term weights once. Only visit cards containing a query term.
const postings=new Map();
for(const [i,{core,terms}] of index.entries()){
 for(const t of new Set([...core,...terms])){
   if(!postings.has(t))postings.set(t,[]);
   postings.get(t).push([i,(core.has(t)?1:0.23)*Math.log((1+index.length)/(1+df.get(t)))]);
 }
}
function rank(messages){
 const query=messages.map(({role,text},i)=>{
   text=text.replace(/^S\d+ /gm,'');
   return {text,terms:grams(text),weight:i===messages.length-1?2.4:role==='user'?1:0.22};
 });
 const ranked=index.map(({m})=>({...m,score:0,hits:[]}));
 for(const q of query){
   const lexical=new Float64Array(index.length);
   for(const t of q.terms)for(const [i,w] of postings.get(t)||[])lexical[i]+=w;
   const length=Math.sqrt(1+q.terms.size/60);
   index.forEach(({m,cues},i)=>{
     let intent=0;
     for(const cue of cues)if(q.text.includes(cue)){intent+=8;if(!ranked[i].hits.includes(cue))ranked[i].hits.push(cue)}
     if(q.text.includes(m.name)||q.text.includes(m.label))intent+=30;
     ranked[i].score+=q.weight*(Math.min(24,lexical[i]/length)+intent);
   });
 }
 return ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
function select(messages,manual){
 const ranked=rank(messages);
 const fixed=manual&&ranked.find(m=>m.id===manual);
 if(manual&&!fixed)throw Error('找不到选择的分析方法。');
 const selected=new Set(fixed?[fixed]:[]);
 for(const m of ranked){if(selected.size>=3)break;if(m.score>0)selected.add(m)}
 // Prefer a relevant, complementary operation before filling remaining slots.
 const anchor=fixed||ranked[0];
 const cross=ranked.find(m=>m.score>0&&m.domain!==anchor.domain&&!selected.has(m)&&m.shape!==anchor.shape);
 if(cross)selected.add(cross);
 for(const m of ranked){if(selected.size>=5)break;if(m.score>0)selected.add(m)}
 for(const id of ['S4','P12','P8','S2','W2']){
   if(selected.size>=3)break;
   selected.add(ranked.find(m=>m.id===id));
 }
 return [...selected];
}
function describeCard(m){
 return {id:m.id,label:m.label,domain:m.domain,steps:m.steps,check:m.check};
}
// Preserve the model's ability to promote a semantic match even when vocabulary differs.
function indexOfOthers(candidates){
 const ids=new Set(candidates.map(m=>m.id));
 return catalog.filter(m=>!ids.has(m.id)).map(m=>
   [m.id,m.label,m.steps.join('/')].join(' | ')).join('\n');
}
module.exports={rank,select,describeCard,indexOfOthers};
