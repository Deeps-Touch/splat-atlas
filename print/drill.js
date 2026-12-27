/*
 * Local through-slot CSG on a closed shell. Input and output are in the
 * original print frame (mm). This cutter requires two opposing surface sheets,
 * with no existing edge, hole, internal cavity or undercut through the slot.
 * There are no module dependencies, WASM downloads, workers or service calls.
 */
const fail=(message)=>{throw Error(message)};
const cross2=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function unit3(a){
  const l=Math.sqrt(dot3(a,a));
  if(!(l>1e-8))fail('开孔方向无效');
  return a.map(t=>t/l)
}
const edgeId=(a,b)=>Math.min(a,b)*16777216+Math.max(a,b);
const near=()=>fail('孔缘接近网格顶点，请微调孔位');
const invalid=()=>fail('槽孔未找到两层完整的锁座表面，请缩小孔或向内移动');
const vec=a=>a&&a.length===3&&Array.from(a).every(Number.isFinite);
function params(c){
  if(!vec(c.origin)||!vec(c.axis)||!vec(c.normal))fail('请检查开孔位置与方向');
  const {length:L,width:W}=c;
  if(!(Number.isFinite(L)&&Number.isFinite(W)&&W>.05&&W<=L&&L<50))fail('槽总长必须不小于孔宽');
  const n=unit3(Array.from(c.normal)),b=unit3(cross3(n,c.axis)),a=cross3(b,n);
  return {O:Array.from(c.origin),a,b,n,L,W}
}
function capsule(L,W,q,shift){
  const h=(L-W)*.5,r=W*.5,v=[];
  for(let side=0;side<2;side++){
    const s=side===0?1:-1;
    for(let j=0;j<2*q+(h>1e-6?1:0);j++){
      const t=(j/q-1)*Math.PI*.5;
      v.push({x:s*(h+r*Math.cos(t))+shift[0],y:s*r*Math.sin(t)+shift[1]})
    }
  }
  for(let i=0;i<v.length;i++){
    const u=v[i],w=v[(i+1)%v.length];u.dx=w.x-u.x;u.dy=w.y-u.y;u.d2=u.dx*u.dx+u.dy*u.dy
  }
  return v
}
// Ear removal only operates on the outside pieces of a single triangle.
function ears(loop,emit){
  while(loop.length>3){
    let score=0,best=-1;
    for(let i=0;i<loop.length;i++){
      const a=loop[(i+loop.length-1)%loop.length],b=loop[i],c=loop[(i+1)%loop.length];
      const area=cross2(a,b,c);
      if(area<=1e-9)continue;
      let obstructed=false;
      for(const p of loop){
        if(p===a||p===b||p===c)continue;
        if(cross2(a,b,p)>=-1e-10&&cross2(b,c,p)>=-1e-10&&cross2(c,a,p)>=-1e-10){obstructed=true;break}
      }
      const quality=area/(1e-8+(a.x-c.x)**2+(a.y-c.y)**2);
      if(!obstructed&&quality>score){score=quality;best=i}
    }
    if(best<0)near();
    emit(loop[(best+loop.length-1)%loop.length],loop[best],loop[(best+1)%loop.length]);
    loop.splice(best,1)
  }
  if(loop.length!==3)near();
  emit(...loop)
}
function cutOne(P,I,extra,removed,faces,c,quality,shift){
  const {O,a,b,n,L,W}=c;
  const ring=capsule(L,W,quality,shift),N=ring.length;
  const side=[new Map(),new Map()],crossings=new Map(),local=new Map();
  const half=L*.5+.001,rad=W*.5+.001;
  const fromWorld=i=>{
    if(local.has(i))return local.get(i);
    const base=3*i,v=base<P.length?P:extra,j=base<P.length?base:base-P.length;
    const q=[v[j]-O[0],v[j+1]-O[1],v[j+2]-O[2]];
    const t={x:dot3(a,q),y:dot3(b,q),z:dot3(n,q),i};
    local.set(i,t);return t
  };
  const vertex=(x,y,z,t)=>{
    if(!(Math.abs(z)<9.99))invalid();
    const i=(P.length+extra.length)/3;
    for(let k=0;k<3;k++)extra.push(Math.fround(O[k]+a[k]*x+b[k]*y+n[k]*z));
    return {x,y,z,t,i}
  };
  // Clip a source edge against the convex capsule. Cache both entry and exit
  // on the undirected edge so adjacent faces always share the exact same ID.
  const clip=(u,v)=>{
    if(u.i>v.i){const rev=clip(v,u);return rev?[rev[1],rev[0]]:null}
    const id=edgeId(u.i,v.i);
    if(crossings.has(id))return crossings.get(id);
    let lo=0,hi=1,j0=-1,j1=-1;
    for(let j=0;j<N;j++){
      const e=ring[j];
      const d=e.dx*(u.y-e.y)-e.dy*(u.x-e.x);
      const f=e.dx*(v.y-e.y)-e.dy*(v.x-e.x);
      if(d<0&&f<0)return null;
      if(d<0){const t=d/(d-f);if(t>lo){lo=t;j0=j}}
      if(f<0){const t=d/(d-f);if(t<hi){hi=t;j1=j}}
      if(lo>hi)return null
    }
    function at(t,k){
      if(k<0)return null;
      const x=u.x+(v.x-u.x)*t,y=u.y+(v.y-u.y)*t,z=u.z+(v.z-u.z)*t;
      const e=ring[k],s=((x-e.x)*e.dx+(y-e.y)*e.dy)/e.d2;
      if((Math.min(s,1-s)*Math.sqrt(e.d2)<.00003)||(Math.min(t,1-t)*Math.hypot(v.x-u.x,v.y-u.y)<.00003))near();
      return vertex(x,y,z,k+s)
    }
    if((hi-lo)*Math.hypot(v.x-u.x,v.y-u.y)<.00003)near();
    const result=[at(lo,j0),at(hi,j1)];
    crossings.set(id,result);return result
  };
  const generated=[];
  const process=(u,v,w,fan=false)=>{
    if(Math.min(u.x,v.x,w.x)>half||Math.max(u.x,v.x,w.x)<-half||
       Math.min(u.y,v.y,w.y)>rad||Math.max(u.y,v.y,w.y)<-rad||
       Math.min(u.z,v.z,w.z)>10||Math.max(u.z,v.z,w.z)<-10)return false;
    const det=cross2(u,v,w),front=det>0;
    if(!front)[v,w]=[w,v];
    const loop=new Map(),hits=[];
    const link=(x,y)=>{
      if(x.i===y.i||loop.has(x))near();
      loop.set(x,y)
    };
    function edge(x,y){
      const span=clip(x,y);
      if(!span){link(x,y);return}
      if(span[0]){link(x,span[0]);hits.push(span[0])}
      if(span[1]){link(span[1],y);hits.push(span[1])}
    }
    edge(u,v);edge(v,w);edge(w,u);
    const inside=p=>cross2(u,v,p)>0&&cross2(v,w,p)>0&&cross2(w,u,p)>0;
    const height=p=>(u.z*cross2(v,w,p)+v.z*cross2(w,u,p)+w.z*cross2(u,v,p))/Math.abs(det);
    if(!hits.length&&loop.size===3){
      const mid={x:shift[0],y:shift[1]};
      if(!inside(mid))return false;
      if(fan)near();
      // A complete hole can be smaller than one original flat triangle. Split
      // that triangle at an interior point which is subsequently removed.
      const p=vertex(mid.x,mid.y,height(mid),-1);
      const t=front?[u,v,w]:[u,w,v];
      for(let k=0;k<3;k++)if(!process(t[k],t[(k+1)%3],p,true))near();
      return true
    }
    if(Math.abs(det)<1e-10)invalid();
    if(!hits.length&&!loop.size)return true;
    if(hits.length%2!==0)near();
    const bank=side[front?1:0];
    for(let k=0;k<N;k++)if(inside(ring[k])){
      const r=ring[k];
      hits.push(vertex(r.x,r.y,height(r),k))
    }
    for(const p of hits){
      const old=bank.get(p.t);
      if(old&&old.i!==p.i)invalid();
      bank.set(p.t,p)
    }
    hits.sort((x,y)=>x.t-y.t);
    for(let k=0;k<hits.length;k++){
      const start=hits[k],end=hits[(k+1)%hits.length];
      const finish=end.t+(k===hits.length-1?N:0);
      if(finish<=Math.floor(start.t)+1)link(end,start)
    }
    const emit=(x,y,z)=>{
      if(cross2(x,y,z)<1e-8)near();
      generated.push(front?[x.i,y.i,z.i]:[x.i,z.i,y.i])
    };
    while(loop.size){
      let start=loop.keys().next().value,p=start;
      const polygon=[];
      do{if(!loop.has(p))near();polygon.push(p);const next=loop.get(p);loop.delete(p);p=next}while(p!==start);
      ears(polygon,emit)
    }
    return true
  };
  const radius=half+10.01;
  const x0=O[0]-radius,x1=O[0]+radius,y0=O[1]-radius,y1=O[1]+radius,z0=O[2]-radius,z1=O[2]+radius;
  for(let t=0;t<I.length;t+=3){
    const i=I[t]*3,j=I[t+1]*3,k=I[t+2]*3;
    if((P[i]<x0&&P[j]<x0&&P[k]<x0)||(P[i]>x1&&P[j]>x1&&P[k]>x1)||
       (P[i+1]<y0&&P[j+1]<y0&&P[k+1]<y0)||(P[i+1]>y1&&P[j+1]>y1&&P[k+1]>y1)||
       (P[i+2]<z0&&P[j+2]<z0&&P[k+2]<z0)||(P[i+2]>z1&&P[j+2]>z1&&P[k+2]>z1))continue;
    if(removed.has(t))continue;
    if(process(fromWorld(I[t]),fromWorld(I[t+1]),fromWorld(I[t+2])))removed.add(t)
  }
  const keep=[];
  for(const f of faces)if(!process(fromWorld(f[0]),fromWorld(f[1]),fromWorld(f[2])))keep.push(f);
  // Zip the independent surface intersections in CCW perimeter order. Each
  // strip is entirely on one straight facet of the capsule prism.
  for(const bank of side)for(let j=0;j<N;j++)if(!bank.has(j))invalid();
  const [lower,upper]=side.map(bank=>[...bank.values()].sort((x,y)=>x.t-y.t));
  const next=(arr,i)=>i>=arr.length?Infinity:i===arr.length-1?N:arr[i+1].t;
  let l=0,h=0;
  while(l<lower.length||h<upper.length){
    const v=lower[l%lower.length],u=upper[h%upper.length];
    if(u.z-v.z<.1)invalid();
    if(next(upper,h)<=next(lower,l)){
      h++;generated.push([u.i,upper[h%upper.length].i,v.i])
    }else{
      l++;generated.push([u.i,lower[l%lower.length].i,v.i])
    }
  }
  return keep.concat(generated)
}
function finalise(P,I,extra,removed,faces){
  const vertices=(P.length+extra.length)/3;
  const coords=(i,k)=>3*i<P.length?P[3*i+k]:extra[3*i-P.length+k];
  const oldEdges=new Map(),newEdges=new Map();
  function account(book,x,y){
    const id=edgeId(x,y),s=x<y?1:-1;
    const count=book.get(id);
    if(count!==undefined&&count!==-s)near();
    book.set(id,(count||0)+s)
  }
  for(const t of removed){
    const a=I[t],b=I[t+1],c=I[t+2];
    account(oldEdges,a,b);account(oldEdges,b,c);account(oldEdges,c,a)
  }
  for(const [a,b,c] of faces){
    const m=[0,1,2].map(k=>coords(b,k)-coords(a,k)),n=[0,1,2].map(k=>coords(c,k)-coords(a,k));
    const area=cross3(m,n);
    if(dot3(area,area)<4e-16)near();
    account(newEdges,a,b);account(newEdges,b,c);account(newEdges,c,a)
  }
  for(const [e,s] of oldEdges)if((newEdges.get(e)||0)!==s)near();
  for(const [e,s] of newEdges)if((oldEdges.get(e)||0)!==s)near();
  const indices=new Uint32Array(I.length-3*removed.size+3*faces.length);
  let pos=0,t0=0;
  for(const t of [...removed].sort((a,b)=>a-b)){
    indices.set(I.subarray(t0,t),pos);pos+=t-t0;t0=t+3
  }
  indices.set(I.subarray(t0),pos);pos+=I.length-t0;
  for(const f of faces)for(const i of f)indices[pos++]=i;
  const remap=new Uint32Array(vertices);
  for(let j=0;j<indices.length;j++)remap[indices[j]]=1;
  let n=0;
  for(let i=0;i<vertices;i++)if(remap[i])n++;
  const positions=new Float32Array(n*3);
  let at=0;
  for(let i=0;i<vertices;i++)if(remap[i]){
    remap[i]=at++;
    for(let k=0;k<3;k++)positions[3*remap[i]+k]=coords(i,k)
  }
  for(let j=0;j<indices.length;j++)indices[j]=remap[indices[j]];
  return {P:positions,I:indices}
}
export function drill({P,I},cuts){
  if(!P||!I||!P.length||!I.length||P.length%3||I.length%3||P.length/3>=16000000)fail('底模格式不正确');
  if(!Array.isArray(cuts)||cuts.length!==4)fail('请提供左右两组共四个锁扣孔');
  const plan=cuts.map(params);
  let cause;
  for(const [q,x,y] of [[20,0,0],[24,.00007,.00004],[22,-.00011,.00008],[26,.00015,-.00012]]){
    const extra=[],removed=new Set();
    let faces=[];
    try{
      for(const cut of plan)faces=cutOne(P,I,extra,removed,faces,cut,q,[x,y]);
      return finalise(P,I,extra,removed,faces)
    }catch(error){cause=error}
  }
  throw cause
}
