import {drill} from './drill.js';
function volume(P,I){
 let volume6=0;
 for(let i=0;i<I.length;i+=3){
  const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
  volume6+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])+P[a+1]*(P[b+2]*P[c]-P[b]*P[c+2])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c]);
 }
 if(!Number.isFinite(volume6)||volume6<=0)throw Error('网格体积校验未通过');
 return volume6/6000
}
self.onmessage=({data})=>{
 try{
  const {P,I}=drill(data.mesh,data.cuts);
  const cm3=volume(P,I);
  if(cm3>=data.cm3||cm3<=data.cm3-3)throw Error('孔体积校验未通过');
  self.postMessage({P,I,cm3},[P.buffer,I.buffer])
 }catch(e){self.postMessage({error:String(e.message)})}
};
