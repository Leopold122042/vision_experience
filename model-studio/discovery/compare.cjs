// Exhaustively compare paired costs across availability strata. No case names,
// saved summaries, direction, thresholds from prior answers, or model access.
const assert = require('node:assert/strict');
function scan(rows, names) {
  assert(Array.isArray(rows) && rows.length && names.length>=2 && names.length<=12);
  const ids = new Set();
  for (const r of rows) {
    assert(typeof r.id==='string' && !ids.has(r.id), 'Missing or duplicate pair ID');
    ids.add(r.id);
    assert(r.cost.length===names.length && r.cost.every(x=>x===null || Number.isFinite(x)));
  }
  const tables=[], reversals=[];
  const mean=a=>a.length ? a.reduce((x,y)=>x+y,0)/a.length : null;
  for(let i=0;i<names.length;i++) for(let j=i+1;j<names.length;j++) {
    const paired=rows.filter(r=>r.cost[i]!==null && r.cost[j]!==null);
    if(!paired.length) continue;
    const add=(group,subset)=>{
      const d=subset.map(r=>r.cost[j]-r.cost[i]);
      const wins=d.filter(x=>x>0), losses=d.filter(x=>x<0);
      const t={id:'T'+(tables.length+1),left:names[i],right:names[j],group,n:d.length,
        wins:wins.length, ties:d.length-wins.length-losses.length,winRate:wins.length/d.length,
        delta:mean(d),winMean:mean(wins),lossMean:mean(losses.map(x=>-x))};
      tables.push(t);return t;
    };
    const all=add('全部有效配对',paired);
    for(const [k,name] of names.entries()){
      const yes=paired.filter(r=>r.cost[k]!==null), no=paired.filter(r=>r.cost[k]===null);
      if(!yes.length || !no.length)continue;
      const a=add(name+' 有有效记录',yes), b=add(name+' 无有效记录',no);
      assert(a.n+b.n===all.n && a.wins+b.wins===all.wins);
      if ((a.delta-b.delta)*(a.winRate-b.winRate)<0){
        const [low,high]=a.winRate<b.winRate?[a,b]:[b,a];
        reversals.push({all,low,high});
      }
    }
  }
  return {tables,reversals};
}
const fmt = (n,d=2)=> n==null?'无':n.toFixed(d);
function describe(t){
  return t.left+' 对 '+t.right+'，'+t.group+'，'+t.n+' 幕。前者费用更低 '+t.wins+' 幕（'+fmt(100*t.winRate,1)+'%），持平 '+t.ties+' 幕。后者减前者平均差 '+fmt(t.delta)+' 元，赢时平均省 '+fmt(t.winMean)+' 元，输时平均多花 '+fmt(t.lossMean)+' 元。';
}
function source(t){
  return {text:describe(t),provenance:t.id+' · '+describe(t)+' 逐幕按未舍入费用求差。缺失费用不参与配对。',stats:t};
}
function summarize(reversal){
  const {low,high}=reversal;
  return {title:low.group+'时，'+low.left+' 相对 '+low.right+' 的胜率较低，平均节费却较高',
    limit:'对比「'+high.group+'」，胜率从 '+fmt(100*high.winRate,1)+'% 变为 '+fmt(100*low.winRate,1)+'%，平均节费从 '+fmt(high.delta)+' 元变为 '+fmt(low.delta)+' 元。仅描述这批配对，不推断因果和显著性。'};
}
module.exports={scan,source,describe,summarize};
