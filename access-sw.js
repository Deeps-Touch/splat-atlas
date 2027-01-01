const storeKey='shell-access-16';
function session(value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(storeKey,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('visits');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('visits',value?'readwrite':'readonly'),s=tx.objectStore('visits');
   const result=value?s.put(value,'key'):s.get('key');
   tx.oncomplete=()=>{db.close(); resolve(result.result)};
   tx.onabort=()=>{db.close(); reject(tx.error)};
  }
 })
}
async function valid(){
 const v=await session();
 return v&&v.until>Date.now()?v.key:null
}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const decrypt=(data,key,tag)=>crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:new TextEncoder().encode(tag)},key,data.slice(12));


self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url),p=url.pathname;
 if(url.origin!==location.origin||req.method!=='GET')return;
 const file=/^\/longtail-tit\/viewer\/files\/(?:(fair|smooth|trial|zl17|zl17bare|zl1710|zl1710bare|zl1711|zl1711bare|hoyo27|hoyo27bare|hoyo272|hoyo272bare|hoyo272blank|hoyo272trial|hoyo273|hoyo273bare|hoyo273blank|hoyo273trial|hoyo274|hoyo274bare|hoyo274blank|hoyo274trial|hoyo275|hoyo275bare|hoyo275blank|hoyo275trial|hoyo27[678](?:bare|blank|less|more|trial(?:less|more)?|earB?)?)(_lite)?\.(stl|3mf|glb|bin)|scan3(?:_lite)?\.ply|ZL_(?:Fair|17|1710|1711)Sizing\.zip)$/.test(p);
 if(!file&&!(req.mode==='navigate'&&/(\/|\.html)$/.test(p)))return;
 event.respondWith((async()=>{
  const key=await valid().catch(()=>null);
  if(!key&&file)return new Response('请先从网站入口解锁。',{status:401,headers:{'Content-Type':'text/plain;charset=utf-8'}});
  const r=await fetch(req,{cache:'no-store'});
  if(!r.ok||!key||r.redirected)return r;
  if(file){
   let body=await decrypt(new Uint8Array(await r.arrayBuffer()),key,p);
   if(/^\/longtail-tit\/viewer\/files\/hoyo27[678][a-z_]*\.(?:glb|stl)$/.test(p)){
    body=await new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   }
   const mime=p.endsWith('.glb')?'model/gltf-binary':'application/octet-stream';
   return new Response(body,{headers:{'X-Shell-Opened':'1','Content-Type':mime,'Content-Length':String(body.byteLength),'Cache-Control':'no-store'}});
  }
  const html=await r.clone().text(),tag=html.match(/<script id="sealed" type="application\/octet-stream">([^<]+)<\/script>/);
  if(!tag)return r;
  try{
   const body=await decrypt(bytes(tag[1]),key,p.endsWith('/')?p+'index.html':p);
   return new Response(body,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}});
  }catch{return r}
 })())
})

