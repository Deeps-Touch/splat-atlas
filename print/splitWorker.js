import {buildPlan,certify} from './splitCore.js';
import {output} from './splitExport.js';
let data;
const progress=label=>postMessage({type:'progress',label});
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='solve'){
   data=null;const result=buildPlan(m.mesh,m.options,progress);
   progress('校验闭合、方向和体积');
   data=certify(result,m.volume);data.settings=m.settings;
   postMessage({type:'plan',result:data})
  }else if(m.type==='save'&&data){
   progress('准备下载');
   const file=await output(data,m.mode,m.format,m.index,progress);
   postMessage({type:'file',...file})
  }
 }catch(error){postMessage({type:'error',error:error.message||'操作失败',phase:m.type})}
};
