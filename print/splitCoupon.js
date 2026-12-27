// Low-material fit test for one seam. Units are finished mm. No shell mesh
// or guessing of its local curvature is required. A is the negative half.
import {tenon} from './splitCore.js';

const scalar=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
const perpendicular=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];

function outlines(w,h,bevel){
 const a=w/2,b=h/2,c=bevel;
 return [[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c],
         [-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c]];
}

// Joint coordinates: X across the key, Z normal to its broad flank.
// A skew sweep may have *both* a tangent component and a thickness component.
// This is a proper rotation into print axes, never a straightening of the cut.
function sample(j,side,along,skew,c){
 const {width,height,depth,gap}=j;
 const skin=j.keepout??.62;
 const w=width+2*gap,h=height+2*gap;
 // keepout is a normal distance: along the seam the wall extends skin*c.
 // Additional material at the sides and rear provides two small grip tabs.
 const rim=outlines(w+6,h+2*skin*c,Math.min(.80,skin*c));
 const hole=outlines(w,h,.23);
 const p=[],f=[];
 const ring=(xy,t)=>xy.map(([x,y])=>{
  p.push(x+along*t,-skew*y/c-c*t,y/c);
  return p.length/3-1;
 });
 const face=ring(rim,0),back=ring(rim,side*(depth+3.2));
 const lip=ring(hole,0),floor=ring(hole,side*depth);
 const tri=(a,b,d)=>side<0?f.push(a,b,d):f.push(a,d,b);
 const strip=(a,b)=>{
  for(let i=0;i<8;i++){
   const k=(i+1)%8;
   tri(a[i],a[k],b[k]);tri(a[i],b[k],b[i]);
  }
 };
 strip(back,face);strip(face,lip);strip(lip,floor);
 for(let k=1;k<7;k++){
  tri(back[0],back[k+1],back[k]);
  tri(floor[0],floor[k],floor[k+1]);
 }
 return {name:side<0?'校准A':'校准B',P:new Float32Array(p),I:new Uint32Array(f)};
}

function limits(mesh){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<mesh.P.length;i++){
  const v=mesh.P[i],k=i%3;
  lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);
 }
 return {lo,hi};
}
function shift(mesh,x,y,z){
 const p=mesh.P;
 for(let i=0;i<p.length;i+=3){p[i]+=x;p[i+1]+=y;p[i+2]+=z}
}

// A and B face each other, with a separate loose tenon on the right.
// All positions already share one bed coordinate system, underside at z=0.
// Pass the bed size for a centered group, otherwise the margins start at 5 mm.
export function makeCoupon(joint,bed){
 if(!joint)throw Error('请先选择一处带榫的接缝');
 const {normal:n,tangent:u,sweep:d=n,width,height,depth,gap,keepout=.62}=joint;
 if(![n,u,d].every(a=>a?.length===3&&a.every(Number.isFinite))||
    ![width,height,depth,gap,keepout].every(Number.isFinite)||
    Math.min(width,height)<=.82||depth<=.65||gap<0||keepout<=0||
    Math.abs(scalar(n,u))>1e-4||Math.abs(scalar(n,d)-1)>1e-4||
    Math.abs(scalar(u,u)-1)>1e-4||Math.abs(scalar(n,n)-1)>1e-4)
   throw Error('榫槽参数无效，请重新生成分件方案');
 const along=scalar(d,u),skew=scalar(d,perpendicular(n,u)),c=Math.hypot(1,skew);
 const flat={...joint,point:[0,0,0],tangent:[1,0,0],
             normal:[0,-1/c,-skew/c],sweep:[along,-c,0]};
 const a=sample(joint,-1,along,skew,c),b=sample(joint,1,along,skew,c);
 const pin={name:'校准榫',...tenon(flat)};
 const A=limits(a),B=limits(b),K=limits(pin);
 const pad=4,dx=Math.max(A.hi[0],B.hi[0])+pad-K.lo[0];
 const offset=pad/2+Math.max(-A.lo[1],B.hi[1]);
 shift(a,0,offset,-A.lo[2]);
 shift(b,0,-offset,-B.lo[2]);
 shift(pin,dx,0,-K.lo[2]);
 const x0=Math.min(A.lo[0],B.lo[0]),x1=dx+K.hi[0],y1=A.hi[1]+offset;
 const sx=bed?(bed[0]-x1-x0)/2:5-x0,sy=bed?bed[1]/2:5+y1;
 if(!Number.isFinite(sx+sy)||bed&&(bed[0]<x1-x0||bed[1]<2*y1))
   throw Error('请检查校准小样的打印空间');
 for(const mesh of [a,b,pin])shift(mesh,sx,sy,0);
 return [a,b,pin];
}
