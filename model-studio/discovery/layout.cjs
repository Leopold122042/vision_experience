'use strict';
// Layout is compiled locally. No network requests, model markup or runtime dependency in the HTML.
const dagre=require('./dagre.min.js');
const width=s=>Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:0.64),0);
function shape(n){
  const w=n.focus?274:248;
  const lines=n.text.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(width(line)/(n.focus?11:10))),0);
  return {...n,width:w,height:64+Math.max(2,lines)*28};
}
function layered(nodes,edges,rankdir){
  const g=new dagre.graphlib.Graph().setGraph({rankdir,nodesep:34,edgesep:18,
    ranksep:rankdir==='LR'?48:44,marginx:22,marginy:24,ranker:'network-simplex'});
  for(const n of nodes)g.setNode(n.id,{...n});
  for(const e of edges)g.setEdge(e.from,e.to,{...e,labelpos:'c',width:Math.ceil(width(e.verb)*14)+20,height:26});
  dagre.layout(g);
  const {width:w,height:h}=g.graph();
  return {width:w,height:h,nodes:nodes.map(n=>g.node(n.id)),edges:g.edges().map(e=>g.edge(e)),rankdir};
}
function circuit(nodes,edges){
  const order=[nodes[0]],first=nodes[0].id;
  while(order.length<nodes.length){
    const step=edges.find(e=>e.from===order.at(-1).id);
    const next=step&&nodes.find(n=>n.id===step.to);
    if(!next||order.includes(next))return;
    order.push(next);
  }
  if(!edges.some(e=>e.from===order.at(-1).id&&e.to===first))return;
  const rx=Math.max(360,nodes.length*82),ry=Math.max(206,nodes.length*51);
  const height=ry*2+Math.max(...nodes.map(n=>n.height))+80,w=rx*2+350;
  const points=order.map((n,i)=>{
    const angle=2*Math.PI*i/nodes.length-Math.PI/2;
    return {...n,x:w/2+rx*Math.cos(angle),y:height/2+ry*Math.sin(angle)};
  });
  const rim=(a,b)=>{
    const dx=b.x-a.x,dy=b.y-a.y,k=.5/Math.max(Math.abs(dx)/a.width,Math.abs(dy)/a.height);
    return {x:a.x+dx*k,y:a.y+dy*k};
  };
  const links=edges.map(e=>{
    const a=points.find(p=>p.id===e.from),b=points.find(p=>p.id===e.to);
    const p=rim(a,b),q=rim(b,a);
    return {...e,points:[p,q],x:(p.x+q.x)/2,y:(p.y+q.y)/2};
  });
  return {width:w,height,nodes:points,edges:links,rankdir:'ring'};
}
// Draw an alternating time rail only for a real sequence. Preserve parallel branches otherwise.
function timeline(nodes,edges){
  if(edges.length!==nodes.length-1)return;
  const seq=nodes.filter(n=>!edges.some(e=>e.to===n.id));
  if(seq.length!==1)return;
  while(seq.length<nodes.length){
    const edge=edges.find(e=>e.from===seq.at(-1).id);
    const next=edge&&nodes.find(n=>n.id===edge.to);
    if(!next||seq.includes(next))return;
    seq.push(next);
  }
  const mid=Math.max(...nodes.map(n=>n.height))+80;
  const gap=Math.max(195,...edges.map(e=>width(e.verb)*14+60));
  const points=seq.map((n,i)=>({...n,x:165+gap*i,y:mid+(i%2?1:-1)*(50+n.height/2)}));
  return {width:330+gap*(nodes.length-1),height:mid*2,axis:mid,nodes:points,rankdir:'time',
    edges:edges.map(e=>{
      const a=points.find(n=>n.id===e.from),b=points.find(n=>n.id===e.to);
      return {...e,x:(a.x+b.x)/2,y:mid,points:[{x:a.x,y:mid},{x:b.x-8,y:mid}]};
    })};
}
// In a plugin the method can fit in 3–4 positions without shrinking the text.
function compact(g,nodes,heights={}){
  const patterns={
    diamond:[[1],[2,3],[4]],fork:[[1],[2,3]],merge:[[1,2],[3]],
    timeline:[[1],[2],[3],[4]],path:[[1],[2],[3],[4]]
  };
  const method=g.method,rows=patterns[method.shape];
  const points=[],links=[],rail=method.shape==='timeline';
  let top=12;
  for(const row of rows){
    const present=row.map(i=>nodes.find(n=>n.id==='N'+i)).filter(Boolean);
    if(!present.length)continue;
    const pair=present.length>1;
    const height=Math.max(pair?91:77,...present.map(n=>heights[n.id]||0));
    for(const [i,n] of present.entries()){
      points.push({...n,step:method.steps[Number(n.id.slice(1))-1],
        x:pair?98+188*i:rail?222:192,y:top+height/2,width:pair?172:rail?276:298,height});
    }
    top+=height+48;
  }
  for(const e of g.connections){
    const a=points.find(n=>n.id===e.from),b=points.find(n=>n.id===e.to);
    const y1=a.y+a.height/2,y2=b.y-b.height/2,mid=(y1+y2)/2;
    const x1=a.x===192&&b.x!==192?b.x:a.x;
    const x2=b.x===192&&a.x!==192?a.x:b.x;
    links.push({...e,x:rail?38:(x1+x2)/2,y:mid,width:Array.from(e.verb).length*13+16,
      points:rail?[{x:84,y:a.y},{x:38,y:a.y},{x:38,y:b.y},{x:84,y:b.y}]:[{x:x1,y:y1},{x:x2,y:y2-2}]});
  }
  return {width:384,height:top-36,nodes:points,edges:links,compact:true,rankdir:'TB'};
}
function compile(g){
  const focusId=g.focusId||g.findings.at(-1).id;
  const hasMap=Array.isArray(g.connections);
  const nodes=g.findings.map(f=>shape({id:f.id,text:f.title,role:f.role||'relation',focus:f.id===focusId}));
  if(hasMap&&g.method?.steps&&g.layout===g.method.shape)return compact(g,nodes);
  let edges=hasMap?g.connections:g.edges.map(e=>({from:e.from,to:e.to,verb:'支持'}));
  if(!hasMap)for(const e of g.evidence.filter(e=>edges.some(x=>x.from===e.id))){
    nodes.push(shape({id:e.id,role:e.kind==='request'?'question':'source',text:e.detail||e.span.quote}));
  }
  if(nodes.length>4){
    // Keep a connected neighborhood of the principal claim in legacy reviews.
    const ids=new Set([focusId]);
    for(const id of ids){
      for(const edge of edges){
        if(ids.size===4)break;
        if(id===edge.from||id===edge.to)ids.add(id===edge.from?edge.to:edge.from);
      }
    }
    nodes.splice(0,nodes.length,...nodes.filter(n=>ids.has(n.id)));
    edges=edges.filter(e=>ids.has(e.from)&&ids.has(e.to));
  }
  if(g.layout==='cycle'&&edges.length===nodes.length&&nodes.length>=3){
    const ring=circuit(nodes,edges);if(ring)return ring;
  }
  if(g.layout==='hierarchy')return layered(nodes,edges,'TB');
  if(g.layout==='synthesis')return layered(nodes,edges,'BT');
  if(g.layout==='timeline')return timeline(nodes,edges)||layered(nodes,edges,'LR');
  const lr=layered(nodes,edges,'LR'),tb=layered(nodes,edges,'TB');
  const score=d=>Math.min(1270/d.width,705/d.height);
  return score(lr)>=score(tb)*.9?lr:tb;
}
module.exports={compile,compact};
