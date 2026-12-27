// Print axes are always in the original latch datum. Millimetres throughout.
// A cut is topological, with both half meshes sharing the very same section.
// Mortises are fully enclosed in material before making any subtraction.
import earcut from './earcut.js';
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
const plus=(p,q,t=1)=>[p[0]+t*q[0],p[1]+t*q[1],p[2]+t*q[2]];
const diff=(p,q)=>plus(p,q,-1), times=(p,t)=>p.map(x=>x*t);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>times(v,1/Math.hypot(...v)),axis=i=>[+(i===0),+(i===1),+(i===2)];
const at=(p,i)=>[p[3*i],p[3*i+1],p[3*i+2]];
const project=(p,i,n)=>p[3*i]*n[0]+p[3*i+1]*n[1]+p[3*i+2]*n[2];
const inside=(p,loop)=>{
 let odd=false;
 for(let i=0,j=loop.length-1;i<loop.length;j=i++){
  const a=loop[i],b=loop[j];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])odd=!odd
 }
 return odd
};
function basis(n){
 const u=unit(cross(Math.abs(n[1])<.8?[0,1,0]:[0,0,1],n));
 return [u,cross(n,u),n]
}
function plane(id,n0,d0){
 const n=unit(n0),[u,v]=basis(n);
 return {id,n,u,v,d:d0/Math.hypot(...n0)}
}
// Registered bands between the wings, rim, crown and label of the 59 cm shell.
export function planes(scale=1){
 const list=[
  ['L',[1,-.0368,.08],-81.953],['R',[1,.0383,-.11],80.707],
  ['T',[.015,1,.335],-90],['B',[.01,1,.82],-50],
  ['Y4',[.0141,1,.5026],-83.1624],['Y5',[.0086,1,.5687],-58.3008],
  ['Y6',[.004,1,.7682],-46.2095],['Y3',[.0168,1,.331],-89.2967],
  ['Y2',[.0193,1,.2329],-103.2664],
  ['Z1',[-.0012,-.2515,1],-27.467],['XL',[1,-.036,.0345],-77.5088],
  ['XR',[1,.0355,-.0371],73.2496]
 ];
 return Object.fromEntries(list.map(([k,n,d])=>[k,plane(k,n,d*scale)]))
}
function builder(P,I){
 let m=0,h=0;
 // Remap to dense indices as triangles are emitted. Never weld by position.
 const lookup=new Int32Array(P.length/3).fill(-1),Q=new Float32Array(P.length+120000),J=new Uint32Array(I.length+195000);
 function node(x){if(m>=Q.length/3)throw Error('截面过于复杂');Q.set(x,3*m);return m++}
 function use(i){let j=lookup[i];if(j<0){j=lookup[i]=m++;Q[3*j]=P[3*i];Q[3*j+1]=P[3*i+1];Q[3*j+2]=P[3*i+2]}return j}
 function tri(a,b,c){if(h>=J.length)throw Error('截面面数过多');J[h++]=a;J[h++]=b;J[h++]=c}
 return {node,use,tri,finish:()=>({P:Q.slice(0,m*3),I:J.slice(0,h)})}
}
function section(mesh,p,seed=0){
 const {P,I}=mesh,{n,u,v}=p,dist=new Float64Array(P.length/3);
 // Bias the section within a tiny band so no plane touches a vertex.
 const near=[];
 for(let i=0;i<dist.length;i++){
  const z=project(P,i,n)-p.d;dist[i]=z;
  if(Math.abs(z)<.18)near.push(z)
 }
 let err=-1,offset=0;
 for(let j=0;j<69;j++){
  const z=(j?((j%2?1:-1)*Math.ceil(j/2))*.0034:0)+seed*.00931;
  let m=.009;for(const a of near)m=Math.min(m,Math.abs(a-z));
  const score=m/(1+Math.abs(z)*8);
  if(score>err){err=score;offset=z}
 }
 const d=p.d+offset,ref=times(n,d);
 for(let i=0;i<dist.length;i++)dist[i]-=offset;
 const halves=[builder(P,I),builder(P,I)],verts=[],edges=new Map();
 function hit(a,b){
  const key=Math.min(a,b)*16777216+Math.max(a,b);let h=edges.get(key);if(h)return h;
  const pt=plus(at(P,a),diff(at(P,b),at(P,a)),dist[a]/(dist[a]-dist[b])).map(Math.fround);
  h={pt,xy:[dot(pt,u),dot(pt,v)],ids:halves.map(q=>q.node(pt)),next:[]};
  verts.push(h);edges.set(key,h);return h
 }
 function crossing(a,b,c,side){
  // a is alone, (a,b,c) is still cyclic in the source triangle.
  const l=hit(a,b),r=hit(a,c);l.next.push(r);r.next.push(l);
  const left=halves[side],right=halves[1-side];
  left.tri(left.use(a),l.ids[side],r.ids[side]);
  const ib=right.use(b),ic=right.use(c),il=l.ids[1-side],ir=r.ids[1-side];
  if(dot(diff(l.pt,at(P,c)),diff(l.pt,at(P,c)))<dot(diff(r.pt,at(P,b)),diff(r.pt,at(P,b)))){
   right.tri(il,ib,ic);right.tri(il,ic,ir)
  }else{right.tri(il,ib,ir);right.tri(ib,ic,ir)}
 }
 for(let i=0;i<I.length;i+=3){
  const a=I[i],b=I[i+1],c=I[i+2],x=+(dist[a]>0),y=+(dist[b]>0),z=+(dist[c]>0);
  if(x===y&&y===z){const r=halves[x];r.tri(r.use(a),r.use(b),r.use(c))}
  else if(y===z)crossing(a,b,c,x);
  else if(x===z)crossing(b,c,a,y);
  else crossing(c,a,b,z)
 }
 const loops=[];
 for(const first of verts){
  if(first.seen)continue;
  const ring=[];let q=first,prev;
  do{
   if(q.seen||q.next.length!==2)throw Error('截面轮廓不闭合');
   q.seen=true;ring.push(q);
   [prev,q]=[q,q.next[0]===prev?q.next[1]:q.next[0]]
  }while(q!==first);
  let area=0;
  const xy=ring.map(t=>t.xy);xy.forEach(([x,y],i)=>{const b=xy[(i+1)%xy.length];area+=x*b[1]-y*b[0]});
  loops.push({ring,xy,area:Math.abs(area/2),holes:[]})
 }
 if(!loops.length)throw Error('切线未穿过壳体');
 loops.sort((a,b)=>b.area-a.area);
 for(let i=0;i<loops.length;i++){
  const t=loops[i];t.depth=0;
  for(let k=i-1;k>=0;k--)if(inside(t.xy[0],loops[k].xy)){
   t.depth=loops[k].depth+1;if(t.depth%2)loops[k].holes.push(t.ring);break
  }
 }
 const outer=loops.filter(t=>!(t.depth%2));
 return {p:{...p,d},ref,halves,loops,outer,dist}
}
function oct(w,h,c){
 const a=w/2,b=h/2;
 return [[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c],[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c]]
}
function prism(center,u,v,n,w,h,c,z){
 const o=plus(center,n,z);
 return oct(w,h,c).map(([a,b])=>plus(plus(o,u,a),v,b).map(Math.fround))
}
function bridge(lo,hi,tri,reverse=false){
 for(let i=0;i<lo.length;i++){
  const k=(i+1)%lo.length;
  if(reverse){tri(lo[i],hi[k],lo[k]);tri(lo[i],hi[i],hi[k])}
  else{tri(lo[i],lo[k],hi[k]);tri(lo[i],hi[k],hi[i])}
 }
}
function lid(r,tri,reverse=false){
 for(let i=1;i<r.length-1;i++)tri(r[0],r[reverse?i+1:i],r[reverse?i:i+1])
}
export function tenon(j){
 const {point:O,tangent:u,normal:n,width:w,height:h,depth}=j,v=cross(n,u);
 const dir=j.sweep||n;
 const z=depth-.35,c=.23,V=[],F=[],tri=(a,b,c)=>F.push(a,b,c);
 const rings=[-z,-z+.30,z-.30,z].map(t=>{
  const i=Math.abs(t)===z?.18:0;
  return prism(O,u,v,dir,w-i*2,h-i*2,c,t).map(q=>{V.push(...q);return V.length/3-1})
 });
 for(let i=1;i<4;i++)bridge(rings[i-1],rings[i],tri);
 lid(rings[0],tri,true);lid(rings[3],tri);
 return {P:new Float32Array(V),I:new Uint32Array(F)}
}
function pocket(s,t,j){
 const {point:O,tangent:a,normal:n,width:w,height:h,depth,gap}=j,b=cross(n,a);
 const ring=z=>prism(O,a,b,j.sweep||n,w+gap*2,h+gap*2,.23,z);
 const edge=ring(0).map(pt=>({xy:[dot(pt,s.p.u),dot(pt,s.p.v)],ids:s.halves.map(q=>q.node(pt))}));
 t.holes.push(edge);
 for(let k=0;k<2;k++){
  const q=s.halves[k],face=edge.map(e=>e.ids[k]),floor=ring((k?1:-1)*depth).map(q.node);
  bridge(face,floor,q.tri,!!k);lid(floor,q.tri,!!k)
 }
}
// Improve the triangulation in the cut plane. Never flip a boundary or a
// mortise edge. The near-collinear boundary vertices must all survive STL export.
function refineCap(F,xy){
 const m=xy.length/2,idx=(a,b)=>a*m+b,A=new Map(),jobs=[];
 function add(a,b,c){A.set(idx(a,b),c);A.set(idx(b,c),a);A.set(idx(c,a),b)}
 function turn(a,b,c){return (xy[b*2]-xy[a*2])*(xy[c*2+1]-xy[a*2+1])-(xy[b*2+1]-xy[a*2+1])*(xy[c*2]-xy[a*2])}
 function dp(a,b,c){return (xy[b*2]-xy[a*2])*(xy[c*2]-xy[a*2])+(xy[b*2+1]-xy[a*2+1])*(xy[c*2+1]-xy[a*2+1])}
 for(let i=0;i<F.length;i+=3)add(F[i],F[i+1],F[i+2]);
 for(const k of A.keys())if(Math.floor(k/m)<k%m)jobs.push(k);
 for(let i=0;i<jobs.length;i++){
  if(i>F.length*80)throw Error('切面三角网格未收敛');
  const k=jobs[i],a=Math.floor(k/m),b=k%m,c=A.get(k),d=A.get(idx(b,a));
  if(c===undefined||d===undefined)continue;
  const area1=turn(a,b,c),area2=turn(b,a,d);
  if(dp(c,a,b)*area2+dp(d,b,a)*area1>=-1e-12*(area1*area2+1e-9))continue;
  if(turn(c,d,b)<=0||turn(d,c,a)<=0)continue;
  A.delete(k);A.delete(idx(b,a));add(c,d,b);add(d,c,a);
  jobs.push(idx(a,d),idx(d,b),idx(b,c),idx(c,a))
 }
 let i=0;for(const [key,c] of A){
  const a=Math.floor(key/m),b=key%m;
  if(a<b&&a<c){F[i++]=a;F[i++]=b;F[i++]=c}
 }
 if(i!==F.length)throw Error('切面拓扑异常');
 return F
}

function closeSection(s){
 for(const t of s.outer){
  const list=[t.ring,...t.holes],all=list.flat(),xy=all.flatMap(x=>x.xy),breaks=[];
  let i=0;for(const r of list){if(i)breaks.push(i);i+=r.length}
  const faces=refineCap(earcut(xy,breaks,2),xy);
  if(faces.length!==3*(all.length-2+2*t.holes.length))throw Error('截面接近共线，需调整切位');
  for(let i=0;i<faces.length;i+=3){
   const a=all[faces[i]],b=all[faces[i+1]],c=all[faces[i+2]];
   s.halves[0].tri(a.ids[0],b.ids[0],c.ids[0]);
   s.halves[1].tri(a.ids[1],c.ids[1],b.ids[1])
  }
 }
 return s.halves.map(q=>q.finish())
}


// Index only triangles close to this seam. For a valid mortise the safety
// prism's centre is inside a filled cap and no surface triangle meets it.
function neighbourhood(mesh,s){
 const {P,I}=mesh,{dist,p:{u,v}}=s,bins=new Map();
 for(let j=0;j<I.length;j+=3){
  const a=I[j],b=I[j+1],c=I[j+2];
  if(Math.min(dist[a],dist[b],dist[c])>5||Math.max(dist[a],dist[b],dist[c])< -5)continue;
  const x=project(P,a,u),x1=project(P,b,u),x2=project(P,c,u),y=project(P,a,v),y1=project(P,b,v),y2=project(P,c,v);
  for(let i=Math.floor((Math.min(x,x1,x2)-6)/12);i<=Math.floor((Math.max(x,x1,x2)+6)/12);i++){
   for(let k=Math.floor((Math.min(y,y1,y2)-6)/12);k<=Math.floor((Math.max(y,y1,y2)+6)/12);k++){
    const h=8192*i+k;if(!bins.has(h))bins.set(h,[]);bins.get(h).push(j)
   }
  }
 }
 return function verify(x,y,a,b,w,h,d){
  const ids=bins.get(Math.floor(x/12)*8192+Math.floor(y/12))||[];
  const ax=x*dot(a,u)+y*dot(a,v)+s.p.d*dot(a,s.p.n),bx=x*dot(b,u)+y*dot(b,v)+s.p.d*dot(b,s.p.n);
  for(const j of ids){
   const i=I[j],k=I[j+1],l=I[j+2];
   if(Math.min(dist[i],dist[k],dist[l])>d||Math.max(dist[i],dist[k],dist[l])< -d)continue;
   const f=project(P,i,b)-bx,g=project(P,k,b)-bx,r=project(P,l,b)-bx;
   if(Math.min(f,g,r)>h||Math.max(f,g,r)< -h)continue;
   const m=project(P,i,a)-ax,q=project(P,k,a)-ax,z=project(P,l,a)-ax;
   if(Math.min(m,q,z)>w||Math.max(m,q,z)< -w)continue;
   return false
  }
  return true
 }
}
function candidates(mesh,s,config,future){
 const verify=neighbourhood(mesh,s),{u,v,n}=s.p,{gap}=config,options=[],seen=new Set();
 const tilt=config.tilt??({L:-.62,R:.62,XL:-.62,XR:.62,T:-.62,Y4:-.45,Y3:-.62}[s.p.id]||0);
 const sweep=plus(n,plus([0,0,1],n,-n[2]),tilt);
 const sizes=config.style==='wide'?[[5.6,1.8,2.95],[4.8,1.65,2.65]]:config.style==='fine'?[[4,1.35,2.35]]:[[5.6,1.8,2.95],[4.8,1.65,2.65],[4,1.4,2.35],[3.5,1.30,2.15],[3.4,1.35,1.80]];
 for(const outer of s.outer){
  for(const ring of [outer.ring,...outer.holes]){
   const seg=ring.map((e,i)=>Math.hypot(e.xy[0]-ring[(i+1)%ring.length].xy[0],e.xy[1]-ring[(i+1)%ring.length].xy[1]));
   const total=seg.reduce((a,b)=>a+b,0);if(total<11)continue;
   let j=0,start=0;
   function get(a){
    a=(a+total)%total;
    if(a<start){start=0;j=0}
    while(j<seg.length-1&&start+seg[j]<a)start+=seg[j++];
    const f=(a-start)/Math.max(1e-10,seg[j]),q=ring[j].xy,r=ring[(j+1)%ring.length].xy;
    return [q[0]+(r[0]-q[0])*f,q[1]+(r[1]-q[1])*f]
   }
   for(let t=0;t<total;t+=1.08){
    const a=get(t-2),[x0,y0]=get(t),b=get(t+2),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<3.55)continue;
    const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;
    const tangent=plus(times(u,dx),v,dy),short=cross(n,tangent);
    for(const sign of [-1,1]){
     const insideRing=(x,y)=>inside([x,y],outer.xy)&&!outer.holes.some(r=>inside([x,y],r.map(q=>q.xy)));
     if(!insideRing(x0-sign*dy,y0+sign*dx))continue;
     let best=null;
     for(let ii=0;ii<9;ii++){
      const r=sign*(1.75+ii*.205),x=x0-r*dy,y=y0+r*dx;
      const point=plus(plus(s.ref,u,x),v,y);
      if(future.some(p=>Math.abs(dot(point,p.n)-p.d)<9))continue;
      const code=future.map(p=>+(dot(point,p.n)>p.d)).join('');
      let rank=sizes.length;
      for(const [width,height,depth] of sizes){
       if(best&&best.score>=rank+1)break;
       const ac=plus(tangent,n,-dot(sweep,tangent)),bc=plus(short,n,-dot(sweep,short));
       const test=pad=>verify(x,y,ac,bc,width/2+gap+pad*Math.hypot(...ac),height/2+gap+pad*Math.hypot(...bc),depth+pad);
       if(test(.62)&&insideRing(x,y)){
        const pad=test(1.1)?1.1:test(.86)?.86:.62;
        const score=rank+pad-.03*Math.abs(ii-4);
        if(!best||best.score<score)best={outer,code,score,j:{point,normal:n,sweep,tangent,width,height,depth,gap,keepout:pad,axis:n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),seam:s.p.id}};
        break
       }
       rank--
      }
     }
     if(best){
      const key=best.j.point.map(a=>Math.round(a*.9)).join(',');
      if(!seen.has(key)){seen.add(key);options.push(best)}
     }
    }
   }
  }
 }
 return options
}
function placeKeys(mesh,s,cfg,future){
 if(cfg.style==='flat')return [];
 const all=candidates(mesh,s,cfg,future);
 const keys=[];
 for(const code of new Set(all.map(q=>q.code))){
  const pool=all.filter(q=>q.code===code),chosen=[];
  let limit=cfg.keys||3;if(future.length&&new Set(all.map(q=>q.code)).size>=2)limit=cfg.keys>=4?2:1;
  for(let j=0;j<limit;j++){
   let best=null,value=-1;
   for(const q of pool){
    const pt=q.j.point;
    const separation=Math.min(180,...chosen.map(e=>Math.hypot(...diff(e.j.point,pt))));
    if(separation<Math.max(13,j<=1?19:32))continue;
    const score=q.score+(j?separation/39:0);
    if(score>value){best=q;value=score}
   }
   if(!best)break;
   chosen.push(best)
  }
  for(const a of chosen){pocket(s,a.outer,a.j);keys.push(a.j)}
 }
 return keys
}
export function splitPlane(mesh,p,cfg={},future=[]){
 let err;
 for(const seed of [0,2,-3,4,-5]){
  try{
   const s=section(mesh,p,seed);
   const joints=placeKeys(mesh,s,{gap:.2,...cfg},future);
   const pieces=closeSection(s);
   return {pieces,joints,plane:s.p,areas:s.outer.map(t=>t.area),sections:s.loops.length}
  }catch(e){err=e}
 }
 throw err
}
// Pose shortlist for the reference shell. Every placement is remeasured on the actual mesh.
const poses={"Y4-":[[[0.9999206509402707,-0.011255632356844233,-0.005657080822549912],[0.0,-0.4490711018303324,0.8934960243341272],[-0.012597294280332615,-0.8934251262647245,-0.44903546846065057]],[[0.0,0.15643446504023087,0.9876883405951378],[0.0,-0.9876883405951378,0.15643446504023087],[1.0,0.0,0.0]]],"Y4+":[[[0.9999206509402707,-0.011255632356844233,-0.005657080822549912],[0.0,0.4490711018303324,-0.8934960243341272],[0.012597294280332615,0.8934251262647245,0.44903546846065057]],[[0.0,-0.45009844103743496,0.892978943411137],[0.0,-0.892978943411137,-0.45009844103743496],[1.0,0.0,0.0]]],"Y5-":[[[0.9999720584102181,-0.006498134920697664,-0.0036954893294007616],[4.336808689942018e-19,-0.4943498791587337,0.8692630194456368],[-0.00747545308535244,-0.869238730854935,-0.4943360662372015]],[[0.0,0.03489949670250097,0.9993908270190958],[0.0,-0.9993908270190958,0.03489949670250097],[1.0,0.0,0.0]]],"Y5+":[[[0.9999720584102181,-0.006498134920697664,-0.0036954893294007616],[-4.336808689942018e-19,0.4943498791587337,-0.8692630194456368],[0.00747545308535244,0.869238730854935,0.4943360662372015]],[[0.0,-0.374606593415912,0.9271838545667874],[0.0,-0.9271838545667874,-0.374606593415912],[1.0,0.0,0.0]]],"left":[[[-0.6498491637178918,0.7561463110315296,-0.07706374457918541],[-0.674625403403242,-0.6205319808006438,-0.39977571948111434],[-0.35010945359725704,-0.2078047572050233,0.9133676988950241]]],"right":[[[-0.21597912624102344,-0.22847788001629818,0.9492896688426677],[-0.6997991098825674,0.7142270372787083,0.012686411141248799],[-0.6809069120193525,-0.661572065283395,-0.31414674851243174]],[[-0.2353009074411278,-0.2276637023711057,0.9448823850512096],[-0.7061433508615668,0.7080494499249237,-0.005248284959025407],[-0.6678286089943886,-0.6684573397634986,-0.32736788774240894]]],"tongue":[[[-0.1606335092492519,-0.24521365208325552,-0.9560685856873774],[0.33481861644399113,0.8976744181959277,-0.2864910696673348],[0.9284898328946858,-0.36612962697464707,-0.062094496234398555]]],"crown":[[[0.728116316108215,-0.023954738697707367,0.6850348901413169],[0.6854291707550287,0.017008266900583435,-0.7279406368208274],[0.005786371494750253,0.9995683515152742,0.028803273320261003]]],"plate":[[[-0.0069605256008521965,-0.5538370488882527,0.8325959850744606],[0.14977707265913992,0.8226461963876726,0.548470659264973],[-0.9886952915782592,0.12852143341733577,0.0772260420022593]]],"midXR":[[[-0.6865515849560062,-0.6676280632999559,-0.28795779254735643],[-0.7049943995406386,0.7081373956035002,0.03904261215936644],[0.1778477377160888,0.22981339830880693,-0.956846896920833]]],"midtongue":[[[0.028521741936870293,0.02974688136998712,0.9991504557801325],[-0.1305174244784063,0.9911107416097952,-0.02578177211142367],[-0.9910356765245185,-0.12967120310401148,0.032150691145730104]]],"midplate":[[[-0.09147541933567743,0.4729664571290767,-0.8763189933398292],[0.04291857330658269,0.881063398687194,0.4710470078018738],[0.9948820250274351,0.005478861609886337,-0.10089468941807717]]],"slLower":[[[0.8304391918765051,0.4269514013677799,-0.3578872021539564],[0.3200286496710935,0.16024238810091146,0.9337580202843851],[0.45601799524272557,-0.8899634138130661,-0.003565121176029473]]],"slUpper":[[[0.7656072678188186,0.4737610760309004,-0.4351964548351092],[-0.5736969417589225,0.19673793210142715,-0.795088677500135],[-0.291062416810318,0.8583965452577834,0.4224192711158417]]],"srLower":[[[-0.8303644183190518,0.44638181830783924,-0.3335239197926438],[-0.29066543848291576,0.16367586453014557,0.9427214934655112],[0.47540355032456055,0.8797462609494265,-0.006162847094192875]]],"srUpper":[[[-0.5595648135727441,-0.19558832405405757,0.8053771954215148],[0.7728363082932108,-0.4741292947331153,0.42181210563425],[0.29935139885262124,0.8584559507450592,0.41646382872390647]]],"sTongue":[[[0.14788221511122543,-0.25593435896727734,-0.9553158924428118],[-0.9592005710335545,-0.27246211628606,-0.07548946759531794],[-0.2409670412788858,0.9275030992341375,-0.285784684558794]]],"sCrown":[[[-0.7251192450145192,0.02799847180745819,-0.6880538976606562],[0.007374967727860084,0.9994315410775931,0.0328968775156572],[0.6885838295811096,0.01877978369721278,-0.7249135323358911]]],"sPlate":[[[-0.00519815841432103,0.6034013821242832,-0.7974206864633024],[0.006828608027576677,0.7974342864121793,0.6033671593372515],[0.9999631739526738,-0.0023088752247051314,-0.008265581267606237]]]};
const ID=[[1,0,0],[0,1,0],[0,0,1]];
function bounds(P,rows){
 const mn=[],mx=[];
 for(let j=0;j<3;j++){
  const [a,b,c]=rows[j];let lo=Infinity,hi=-Infinity;
  for(let i=0;i<P.length;i+=3){
   const t=P[i]*a+P[i+1]*b+P[i+2]*c;if(t<lo)lo=t;if(t>hi)hi=t
  }
  mn.push(lo);mx.push(hi)
 }
 return {min:mn,max:mx,size:diff(mx,mn)}
}
function pose(P,rows,bed,flat=false){
 const {min,max,size}=bounds(P,rows);
 return {extents:size,rotation:rows,translation:[(bed[0]-max[0]-min[0])/2,(bed[1]-max[1]-min[1])/2,-min[2]],flat}
}
function permute(r){
 const [a,b,c]=r;
 return [r,[b,times(a,-1),c],[a,c,times(b,-1)],[c,a,b],[b,c,a],[c,b,times(a,-1)]]
}
function orientPart(part,cfg,extra=true){
 const p=part.P,bed=cfg.size,cap=bed.map(x=>x-2*cfg.margin);
 const sample=new Float64Array(3*Math.min(1900,p.length/3));
 for(let i=0;i<sample.length;i+=3){
  const first=Math.floor(i/3*p.length/sample.length)*3;
  sample[i]=p[first];sample[i+1]=p[first+1];sample[i+2]=p[first+2]
 }
 let best=null,bestScore=1e6;
 const consider=(r,flat=false)=>{
  const e=bounds(sample,r).size;
  if(e.some((v,k)=>v>cap[k]))return;
  const score=(flat?0:5)+e[2]/bed[2]+.32*Math.max(...e.map((v,i)=>v/cap[i]));
  if(score>=bestScore)return;
  const q=pose(p,r,bed,flat);
  if(q.extents.every((v,i)=>v<cap[i]-.001)){best=q;bestScore=score}
 };
 const turns=(r,a)=>{const c=Math.cos(a),s=Math.sin(a);return [plus(times(r[0],c),r[1],s),plus(times(r[1],c),r[0],-s),r[2]]};
 for(const [key,side] of Object.entries(part.signs||{})){
  const r=basis(times(cfg.planes[key].n,side));
  for(let i=0;i<36;i++)consider(turns(r,i*Math.PI/36),true)
 }
 if(best)return best;
 for(const r of [...(poses[part.template]||[]),ID])for(const q of permute(r))consider(q);
 if(best&&!best.flat&&Math.min(...cap.map((x,i)=>x-best.extents[i]))<2.5){
  // On a tight bed, reserve space on the limiting axis before reducing height.
  for(const r of poses[part.template]||[]){
   const v=pose(p,r,bed),free=q=>Math.min(...cap.map((x,i)=>x-q.extents[i]));
   if(free(v)>free(best)+.4)best=v
  }
 }
 if(best||!extra)return best;
 // Other machines can benefit from a diagonal pose. Supports are not simulated.
 for(let j=0;j<39;j++){
  const z=(j+.5)/39,v=Math.sqrt(1-z*z),a=j*2.3999632297;
  const r=basis([v*Math.cos(a),v*Math.sin(a),z]);
  for(let k=0;k<12;k++)consider(turns(r,k*Math.PI/12))
 }
 return best
}
export function laidOut(q){
 const P=new Float32Array(q.P.length);
 for(let i=0;i<P.length;i+=3)for(let j=0;j<3;j++)P[i+j]=project(q.P,i/3,q.rotation[j])+q.translation[j];
 return {P,I:q.I}
}
function assemblyKey(j,bed){
 const geo=tenon(j);const q={...j,...geo};
 const a=j.tangent,b=unit(cross(j.sweep,a)),c=unit(cross(a,b));
 return {...q,...pose(q.P,[a,times(c,-1),b],bed,true)}
}
function asPlane(n,d){return {n,d}}
function makePieces(source,pattern,cfg){
 const parts=[],joints=[],seams=[];
 function visit(mesh,node,signs){
  if(typeof node==='string'){
   const leaf={...mesh,name:String.fromCharCode(65+parts.length),template:node,signs};
   const transform=orientPart(leaf,cfg);
   if(!transform)throw Error('分件也超过成形空间');
   parts.push({...leaf,...transform});return
  }
  const [key,lo,hi]=node,p=cfg.planes[key];
  const future=[...new Set(node.slice(1).flat(Infinity).filter(t=>cfg.planes[t]))].map(x=>cfg.planes[x]);
  const result=splitPlane(mesh,p,cfg,future);
  if(cfg.style!=='flat'&&!result.joints.length)throw Error('接缝没有安全榫位，请尝试较小的榫或平切');
  const idx=seams.length;
  seams.push({key,region:signs,normal:p.n,d:result.plane.d,sections:result.sections,area:result.areas.reduce((a,b)=>a+b,0)});
  for(const j of result.joints)joints.push({...j,cut:idx,region:signs});
  visit(result.pieces[0],lo,{...signs,[key]:-1});
  visit(result.pieces[1],hi,{...signs,[key]:1})
 }
 visit(source,pattern,{});
 const pick=(j,side)=>parts.findIndex(q=>q.signs[j.seam]===side&&Object.entries(j.region).every(([k,s])=>q.signs[k]===s)&&Object.entries(q.signs).every(([k,s])=>k===j.seam||(dot(cfg.planes[k].n,j.point)-cfg.planes[k].d)*s>0));
 const keys=joints.map((j,i)=>{
  const from=pick(j,-1),to=pick(j,1);
  if(from===-1||to===-1)throw Error('无法定位连接件');
  return assemblyKey({...j,from,to,name:'K'+String(i+1).padStart(2,'0')},cfg.size)
 });
 return {parts,joints:keys,seams}
}
export const five=['L','left',['R',['T','tongue',['B','crown','plate']],'right']];
export function buildPlan(mesh,options,notify=()=>{}){
 const cfg={gap:.2,scale:1,style:'auto',keys:3,margin:3,mode:'auto',...options};
 const {size,margin,scale,gap,style}=cfg;
 if(!Array.isArray(size)||size.length!==3||!size.every(x=>Number.isFinite(x)&&x>2*margin+10)||!Number.isFinite(margin)||margin<0)throw Error('请检查打印尺寸和余量');
 if(!(scale>.3&&scale<2.1&&gap>=.10&&gap<=.45))throw Error('请检查缩放和配合间隙');
 cfg.planes=planes(scale);
 const source={P:Float32Array.from(mesh.P,x=>x*scale),I:mesh.I};
 const finish=(result,method)=>({size,margin,scale,gap,style,method,units:'mm',...result});
 const full={...source,name:'A',signs:{},template:'whole'};
 if(cfg.mode==='auto'){
  const transform=orientPart(full,cfg);
  if(transform)return finish({parts:[{...full,...transform}],joints:[],seams:[]},'整件')
 }
 const recipes=[
  ['double','上下两片',['Y5','Y5-','Y5+']],
  ['double','斜切两片',['Y4','Y4-','Y4+']],
  ['three','三片组合',['R',['Y5','midtongue','midplate'],'midXR']],
  ['five','两侧与中部五片',five],
  ['seven','细分七片',['XL',['Y5','slLower','slUpper'],['XR',['T','sTongue',['B','sCrown','sPlate']],['Y5','srLower','srUpper']]]]
 ];
 let why=[];
 for(const [id,label,pattern] of recipes){
  if(cfg.mode!=='auto'&&cfg.mode!==id)continue;
  if(id==='double'&&Math.max(...size)-2*margin<220*scale&&cfg.mode==='auto')continue;
  if(id==='three'&&Math.max(...size)-2*margin<183*scale&&cfg.mode==='auto')continue;
  notify('试排 · '+label);
  try{
   const r=makePieces(source,pattern,cfg);
   return finish(r,label)
  }catch(e){why.push(label+'　'+e.message)}
 }
 throw Error(why.join('。')||'没有适配的方案')
}


// Float32 STL precision: guard thin, valid source facets after a rigid move.
// Retry microscopic in-bed translations only, never change fit or weld geometry.
function stablePosition(q,cap){
 const {P,I,rotation:r,translation:t}=q;
 const check=(a,b,all)=>{
  let worst=1;
  for(let k=0;k<all.length;k+=3){
   const i=3*all[k],j=3*all[k+1],l=3*all[k+2];
   const x=a[j]-a[i],y=a[j+1]-a[i+1],z=a[j+2]-a[i+2],u=a[l]-a[i],v=a[l+1]-a[i+1],w=a[l+2]-a[i+2];
   const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
   const dx=b[j]-b[i],dy=b[j+1]-b[i+1],dz=b[j+2]-b[i+2],du=b[l]-b[i],dv=b[l+1]-b[i+1],dw=b[l+2]-b[i+2];
   const d=nx*nx+ny*ny+nz*nz;
   if(!(d>1e-24))return -Infinity;
   worst=Math.min(worst,(nx*(dy*dw-dz*dv)+ny*(dz*du-dx*dw)+nz*(dx*dv-dy*du))/d)
  }
  return worst
 };
 const base=new Float64Array(P.length),packed=new Float32Array(P.length);
 for(let i=0;i<P.length;i+=3)for(let j=0;j<3;j++)base[i+j]=project(P,i/3,r[j])+t[j];
 packed.set(base);
 let best=check(base,packed,I),move=[0,0];
 for(let k=1;k<=36&&best<.2;k++){
  const dx=k===1?0:Math.cos(2.4*k)*.00055*k,dy=k===1?.001:Math.sin(2.4*k)*.00055*k;
  if(Math.abs(dx)*2>cap[0]-q.extents[0]||Math.abs(dy)*2>cap[1]-q.extents[1])continue;
  for(let i=0;i<base.length;i+=3){packed[i]=base[i]+dx;packed[i+1]=base[i+1]+dy}
  const m=check(base,packed,I);
  if(m>best){best=m;move=[dx,dy]}
 }
 if(!(best>0))throw Error('浮点导出可能翻面，换一个摆放方案');
 t[0]+=move[0];t[1]+=move[1];q.bedNudge=move
}
// One connected oriented 2-manifold; every unoriented edge is visited twice.
function auditPiece({P,I}){
 let size=1;while(size<I.length)size*=2;
 const mask=size-1,A=new Uint32Array(size),B=new Uint32Array(size),root=new Int32Array(P.length/3).fill(-1);
 function find(i){while(root[i]>=0){if(root[root[i]]>=0)root[i]=root[root[i]];i=root[i]}return i}
 let count=0,volume=0;
 function edge(a,b){
  const x=Math.min(a,b)+1,y=Math.max(a,b)+1,reverse=a>b;
  let k=(Math.imul(x,73856093)^Math.imul(y,19349663))&mask;
  while(A[k]&&(A[k]!==x||(B[k]&0xffffff)!==y))k=(k+1)&mask;
  if(A[k]){
   if(B[k]&0x2000000||!!(B[k]&0x1000000)===reverse)throw Error('切面方向或边连接异常');
   B[k]|=0x2000000;count--
  }else{
   A[k]=x;B[k]=y|(reverse?0x1000000:0);count++;
   let u=find(a),v=find(b);
   if(u!==v){if(root[u]>root[v])[u,v]=[v,u];root[u]+=root[v];root[v]=u}
  }
 }
 for(let i=0;i<I.length;i+=3){
  const a=I[i],b=I[i+1],c=I[i+2];edge(a,b);edge(b,c);edge(c,a);
  const u=3*a,v=3*b,w=3*c;
  volume+=P[u]*(P[v+1]*P[w+2]-P[v+2]*P[w+1])+P[u+1]*(P[v+2]*P[w]-P[v]*P[w+2])+P[u+2]*(P[v]*P[w+1]-P[v+1]*P[w])
 }
 if(count||-root[find(0)]!==P.length/3||!(volume>0))throw Error('切面有开边或孤立小块');
 return {volume:volume/6,genus:1-(P.length/3-I.length/6)/2,triangles:I.length/3}
}
export function certify(plan,sourceVolume){
 const cap=plan.size.map(v=>v-2*plan.margin);
 let total=0,voids=0;
 for(const q of plan.parts){
  Object.assign(q,auditPiece(q));total+=q.volume;
  stablePosition(q,cap)
 }
 for(const j of plan.joints){
  Object.assign(j,auditPiece(j));voids+=2*j.depth*((j.width+2*j.gap)*(j.height+2*j.gap)-2*.23*.23)
 }
 if(sourceVolume&&Math.abs(total+voids-sourceVolume*plan.scale**3)>1.2)throw Error('体积复核失败，未导出');
 plan.volume=total;plan.socketVolume=voids;
 return plan
}
