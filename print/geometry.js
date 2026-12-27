// All print geometry is in millimetres. Matrix is Rz * Ry * Rx for column vectors.
export function rotation(x,y,z){
 const rad=Math.PI/180,a=Math.cos(x*rad),b=Math.sin(x*rad),c=Math.cos(y*rad),d=Math.sin(y*rad),e=Math.cos(z*rad),f=Math.sin(z*rad);
 return [e*c,e*d*b-f*a,e*d*a+f*b,f*c,f*d*b+e*a,f*d*a-e*b,-d,c*b,c*a];
}
export function orient(P,scale,r,out=null){
 const [a,b,c,d,e,f,g,h,i]=rotation(...r);
 let loX=Infinity,loY=Infinity,loZ=Infinity,hiX=-Infinity,hiY=-Infinity,hiZ=-Infinity;
 for(let j=0;j<P.length;j+=3){
  const x=P[j],y=P[j+1],z=P[j+2],u=a*x+b*y+c*z,v=d*x+e*y+f*z,w=g*x+h*y+i*z;
  if(u<loX)loX=u;if(u>hiX)hiX=u;if(v<loY)loY=v;if(v>hiY)hiY=v;if(w<loZ)loZ=w;if(w>hiZ)hiZ=w;
  if(out){out[j]=u;out[j+1]=v;out[j+2]=w}
 }
 if(out){const dx=(loX+hiX)*.5,dy=(loY+hiY)*.5;for(let j=0;j<out.length;j+=3){out[j]=(out[j]-dx)*scale;out[j+1]=(out[j+1]-dy)*scale;out[j+2]=(out[j+2]-loZ)*scale}}
 return [(hiX-loX)*scale,(hiY-loY)*scale,(hiZ-loZ)*scale]
}
export async function loadMesh(spec){
 const r=await fetch(spec.url);
 if(!r.ok)throw Error('无法读取零件文件，请检查网络后重试');
 const data=await r.arrayBuffer();
 if(data.byteLength!==spec.bytes)throw Error('文件长度不符，请重新载入');
 if(globalThis.crypto?.subtle){
  const digest=await crypto.subtle.digest('SHA-256',data);
  if(Array.from(new Uint8Array(digest),i=>i.toString(16).padStart(2,'0')).join('')!==spec.hash)throw Error('模型校验未通过');
 }
 const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const head=new Uint32Array(raw,0,4);
 if(head[0]!==0x3147494b||head[1]!==spec.vertices||head[2]!==spec.faces||raw.byteLength!==16+12*(head[1]+head[2]))throw Error('零件版本与数据不一致');
 return {P:new Float32Array(raw,16,head[1]*3),I:new Uint32Array(raw,16+12*head[1],head[2]*3)}
}
export function layerZ(n,h,height){return ((n-1)*h+Math.min(n*h,height))/2}

