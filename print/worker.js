import {orient,layerZ} from './geometry.js';
import {zip,threeMF,stl} from './export.js';
import {slice,svg} from './slicer.js';
function search(P,q){
 const size=q.size.map(v=>v-2*q.margin),rate=(p,r)=>Math.max(...orient(p,q.scale,r).map((v,i)=>v/size[i]));
 const step=Math.max(1,Math.floor(P.length/3/1500)),s=new Float32Array(3*Math.ceil(P.length/3/step));let j=0;
 for(let i=0;i<P.length;i+=3*step){s[j++]=P[i];s[j++]=P[i+1];s[j++]=P[i+2]}
 let pool=[];
 for(let x=-90;x<=90;x+=15)for(let y=-75;y<=90;y+=15)for(let z=0;z<180;z+=15){
  const r=[x,y,z];pool.push({v:rate(s,r),r})
 }
 pool.sort((a,b)=>a.v-b.v);
 let best=q.rotate,value=rate(P,best);
 function tryFit(r){const v=rate(P,r);if(v<value-1e-6){value=v;best=r}}
 for(const c of pool.slice(0,18))tryFit(c.r);
 for(let x of [0,90])for(let y of [0,90])for(let z of [0,90])tryFit([x,y,z]);
 for(let step of [7,4,2,1])for(let pass=0;pass<2;pass++){
  for(let k=0;k<3;k++)for(let d of [1,-1]){let r=[...best];r[k]+=d*step;tryFit(r)}
 }
 return best.map(x=>(x+540)%360-180);
}
async function layers(P,I,settings,from,to){
 const T=to-from+1,first=Array.from({length:T},()=>[]),last=Array.from({length:T},()=>[]),entries=[],active=new Set();
 const h=settings.layerHeight,H=settings.extents[2];
 for(let i=0;i<I.length;i+=3){
  const z0=P[3*I[i]+2],z1=P[3*I[i+1]+2],z2=P[3*I[i+2]+2],lo=Math.max(0,Math.floor(Math.min(z0,z1,z2)/h)-from+1),hi=Math.min(T-1,Math.floor(Math.max(z0,z1,z2)/h)-from+1);
  if(lo<=hi){first[lo].push(i);last[hi].push(i)}
 }
 const summary=['layer,z_mm,area_mm2,perimeter_mm,open_paths'];
 for(let n=0;n<T;n++)entries.push({name:'layers/'+String(n+from).padStart(5,'0')+'.svg',data:()=>{
  for(const i of first[n])active.add(i);
  const ix=new Uint32Array(active.size*3);
  let m=0;for(const i of active){ix[m++]=I[i];ix[m++]=I[i+1];ix[m++]=I[i+2]}
  for(const i of last[n])active.delete(i);
  const z=layerZ(n+from,h,H),result=slice(P,ix,z);
  if(result.open)throw Error('第 '+(n+from)+' 层检测到未闭合线，请调整层高再试。');
  summary.push([n+from,z,result.area,result.perimeter,result.open].join(','));
  if(!((n+1)%10)||n===T-1)postMessage({progress:(n+1)/T});
  return svg(result,settings)
 }});
 entries.push({name:'layers.csv',data:()=>summary.join('\n')},{name:'settings.json',data:JSON.stringify({...settings,range:[from,to]},null,2)},{name:'README.txt',data:'各层为统一床中心坐标、毫米制截面，取每层中点，最后一层按剩余厚度取中点。SVG 是模型截面，不含支撑、曝光、树脂补偿、填充或机台指令。'});
 return zip(entries)
}
self.onmessage=async e=>{
 const {op,P,I,q,title,from,to}=e.data;
 try{
  if(op==='auto'){postMessage({angles:search(P,q)});return}
  const file=op==='mf'?await threeMF(P,I,title,q):op==='stl'?stl(P,I):await layers(P,I,q,from,to);
  postMessage({file})
 }catch(e){postMessage({error:e.message})}
}
