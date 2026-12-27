// Shared by the workbench, the offline edition and reference print packages.
import {stl,threeMF,zip} from './export.js';
import {laidOut} from './splitCore.js';
import {makeCoupon} from './splitCoupon.js';
const fixed=(v,d=2)=>v.toFixed(d),dims=(a,d=1)=>a.map(x=>fixed(x,d)).join(' × ');
const esc=s=>String(s).replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
export function description(plan){
 return JSON.parse(JSON.stringify(plan,(k,v)=>k==='P'||k==='I'?undefined:v))
}
export function stepsOf(plan){
 const tag=i=>plan.parts[i].name;
 return plan.seams.map((s,i)=>{
  const onSide=direction=>plan.parts.filter(p=>p.signs[s.key]===direction&&Object.entries(s.region||{}).every(([k,v])=>p.signs[k]===v)).map(p=>p.name).join('');
  const set=plan.joints.filter(j=>j.cut===i);
  return {left:onSide(-1),right:onSide(1),keys:set.map(j=>j.name).join('、'),pairs:set.map(j=>j.name+' '+tag(j.from)+'→'+tag(j.to)),slant:set.some(j=>j.sweep.some((x,k)=>Math.abs(x-j.normal[k])>.01))}
 }).reverse()
}
function combine(all){
 const P=new Float32Array(all.reduce((v,q)=>v+q.P.length,0)),I=new Uint32Array(all.reduce((v,q)=>v+q.I.length,0));
 let a=0,b=0;
 for(const item of all){
  P.set(item.P,a);
  for(const i of item.I)I[b++]=i+a/3;
  a+=item.P.length
 }
 return {P,I}
}
export function trial(plan,index=0){
 return combine(makeCoupon(plan.joints[index],plan.size))
}
function keyTray(plan){
 const w=Math.min(5,plan.joints.length),h=Math.ceil(plan.joints.length/w);
 return combine(plan.joints.map((j,i)=>{
  const q=laidOut(j);
  const x=(i%w-(w-1)/2)*13,y=(Math.floor(i/w)-(h-1)/2)*13;
  for(let k=0;k<q.P.length;k+=3){q.P[k]+=x;q.P[k+1]+=y}
  return q
 }))
}
const colors=['#367f78','#bb6637','#7168a8','#396c9e','#ae5351','#637f37','#ad762c','#814884'];
// An orthographic back view rasterized from the actual triangles. Convert each
// row to horizontal runs for a single offline SVG, preserving the wing cutouts.
export function diagram(plan){
 const W=360,H=440,z=new Float32Array(W*H).fill(Infinity),id=new Uint8Array(W*H),s=1.40/plan.scale;
 const xx=x=>W/2+x*s,yy=y=>H/2+y*s;
 plan.parts.forEach(({P,I},i)=>{
  const V=new Float32Array(P.length);
  for(let k=0;k<P.length;k+=3){V[k]=xx(P[k]);V[k+1]=yy(P[k+1]);V[k+2]=P[k+2]}
  for(let j=0;j<I.length;j+=3){
   const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3,x0=V[a],x1=V[b],x2=V[c],y0=V[a+1],y1=V[b+1],y2=V[c+1];
   const den=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
   if(Math.abs(den)<1e-12)continue;
   const endX=Math.min(W-1,Math.floor(Math.max(x0,x1,x2))),endY=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)));
   for(let y=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));y<=endY;y++){
    for(let x=Math.max(0,Math.ceil(Math.min(x0,x1,x2)));x<=endX;x++){
     const u=((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/den,v=((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/den;
     if(u<0||v<0||u+v>1)continue;
     const depth=V[a+2]+u*(V[b+2]-V[a+2])+v*(V[c+2]-V[a+2]);
     const k=W*y+x;if(depth<z[k]){z[k]=depth;id[k]=i+1}
    }
   }
  }
 });
 const paths=plan.parts.map(()=>''),sums=plan.parts.map(()=>[0,0,0]);
 for(let y=0;y<H;y++)for(let x=0;x<W;){
  const a=x,k=id[y*W+x++];if(!k)continue;
  while(x<W&&id[y*W+x]===k)x++;
  const t=sums[k-1];t[0]+=(a+x-1)*(x-a)/2;t[1]+=y*(x-a);t[2]+=x-a;
  paths[k-1]+='M'+a+' '+y+'h'+(x-a)
 }
 let svg='<svg viewBox="0 0 360 440" role="img" aria-label="从后脑外侧观察的组装分区">'+paths.map((d,i)=>'<path stroke="'+colors[i]+'" stroke-width="1.08" d="'+d+'"/>').join('');
 sums.forEach(([x,y,k],i)=>{
  if(!k)return;
  svg+='<g transform="translate('+fixed(x/k)+' '+fixed(y/k)+')"><circle r="12" fill="#fff" stroke="'+colors[i]+'"/><text y="5" font-size="15" font-weight="700" text-anchor="middle" fill="'+colors[i]+'">'+plan.parts[i].name+'</text></g>'
 });
 for(const j of plan.joints)svg+='<circle cx="'+fixed(xx(j.point[0]))+'" cy="'+fixed(yy(j.point[1]))+'" fill="#ffcd58" stroke="#41362c" stroke-width=".7" r="3"/>';
 return svg+'</svg>'
}
export function guide(plan){
 const {parts,joints,margin,size,scale,gap}=plan;
 const rows=parts.map((q,i)=>'<tr><td><b style="color:'+colors[i]+'">● '+q.name+'</b></td><td>'+dims(q.extents,2)+'</td><td>'+fixed(Math.min(...size.map((x,i)=>x-q.extents[i]-2*margin)))+'</td><td>'+(q.flat?'切面朝下':'倾放，检查支撑')+'</td></tr>').join('');
 const seq=stepsOf(plan).map(t=>'<li><b>'+t.left+' ＋ '+t.right+'</b>　'+(t.keys?t.keys+(t.slant?'，沿斜槽同向合拢。':'，沿槽推入。'):'直接对齐切面。')+'</li>').join('');
 const grid=joints.map((j,i)=>'<tr><td>'+j.name+'</td><td>'+parts[j.from].name+' → '+parts[j.to].name+'</td><td>'+dims([j.width,j.height,2*(j.depth-.35)],2)+'</td><td>'+dims(j.point,1)+'</td><td>'+dims(j.sweep,3)+'</td></tr>').join('');

 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>锋翼R · 分件装配单</title><style>*{box-sizing:border-box}body{font:15px/1.7 system-ui,"Microsoft YaHei",sans-serif;color:#203434;margin:0 auto;max-width:990px;padding:4vw;background:#f7f8f5}h1{margin:2px 0}h2{font-size:19px;margin:28px 0 10px}p{max-width:63em}small{color:#456761}.box{display:grid;grid-template-columns:34% 1fr;align-items:center;background:white;padding:16px;gap:15px;border:1px solid #dae3df;border-radius:20px}svg{max-height:360px;width:100%}li{margin:8px 0}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px;background:white;white-space:nowrap}th,td{text-align:left;padding:8px;border-bottom:1px solid #dde3df}th{background:#e9efeb}.keys{display:grid;grid-template-columns:repeat('+Math.min(5,joints.length||1)+',1fr);width:min(100%,380px);padding:9px;background:#dde8e3;gap:5px;text-align:center;border-radius:12px}.keys span{background:white;padding:7px;border-radius:7px}a{color:#116559}@media(max-width:680px){.box{display:block}body{font-size:14px}}@media print{body{padding:0;font-size:11px}.scroll{overflow:visible}table{font-size:10px}tr,svg,li{break-inside:avoid}h2{break-after:avoid}}</style><body><small>河妖后壳　/　v2.6　锋翼R　　'+fixed(scale*59,1)+' cm 合戴参考</small><h1>'+esc(plan.method)+' · 装配单</h1><p>成形空间 '+dims(size)+' mm，每侧预留 '+margin+' mm。共 '+parts.length+' 件壳体、'+joints.length+' 枚定位扁榫。所有尺寸已缩放，用毫米和 100% 原比例导入。</p><div class="box"><div>'+diagram(plan)+'<small>后脑外侧投影 · 上方为舌片，金点为榫位</small></div><div><h2>建议顺序</h2><ol><li>先核对前脸与实物锁扣。'+(joints.length?'再试印校准件，同一切片设置和材料下试插。':'先试配连接边。')+'</li><li>按字母分别导入，逐件切片。保留摆放角度，按切片预览补支撑。移除支撑、检查盲孔后试拼。</li>'+seq+'<li>全部干装后试扣。确认无错台、无顶死再分组粘接。胶种和固化按材料及胶厂说明执行。</li></ol></div></div><h2>分件与余量</h2><div class="scroll"><table><tr><th>件号</th><th>摆放长 × 宽 × 高 mm</th><th>最紧轴余量 mm</th><th>姿态</th></tr>'+rows+'</table></div><p>余量已扣除两侧预留。切片器的裙边、支撑、底筏、机器禁打区及夹具另计。必要时增大预留再计算。分件文件是一件一盘，不能全部重叠导入打印。</p>'+
 (joints.length?'<h2>定位扁榫</h2><p>文件 Pins 为整盘扁榫。俯视打印平台，保持坐标方向不变，按下图从下往上、每排从左到右取件。每枚按编号试插，勿强行压入。若只补印个别榫，可选对应单件。试样和整盘请勿重复计入整壳。</p><div class="keys">'+Array.from({length:Math.ceil(joints.length/5)},(_,i)=>joints.slice(i*5,i*5+5).map(j=>'<span>'+j.name+'</span>').join('')+'<i></i>'.repeat(Math.max(0,Math.min(5,joints.length)-joints.slice(i*5,i*5+5).length))).reverse().join('')+'</div><small>平台前侧 · Y 较小</small><p>截面每侧放量 '+gap+' mm。每端预留法向深度 0.35 mm。斜榫沿自身方向插入，侧壁实际法向间隙会更小。下表长度是投影值，坐标和箭头均按装配坐标。安装时先把榫的一端插入箭头左件，另一端留给右件。</p><div class="scroll"><table><tr><th>编号</th><th>接缝</th><th>宽 × 厚 × 法向长</th><th>中心 XYZ</th><th>插入方向</th></tr>'+grid+'</table></div>':'')+
 '<p><a href="https://deeps-touch.github.io/splat-atlas/print/?series=v8&amp;part=back&amp;origin=v26&amp;cm='+fixed(scale*59,2)+'&amp;split=1&amp;bed='+size.join('x')+'&amp;gap='+gap+'&amp;margin='+margin+'">回到在线工作台</a>　链接载入打印空间和头围，自定义锁孔、手选切法与榫型请按工单复核。打印变形与实物配合仍需试样验证。</p></body></html>'
}
export async function output(plan,mode,format,index,progress=()=>{}){
 const tag='Hoyo_v26_'+fixed(plan.scale*59,1)+'cm_'+plan.size.join('x'),spec=description(plan);
 const model=async (q,id,kind)=>format==='3mf'?threeMF(q.P,q.I,tag+'_'+id,{id,kind,source:tag,units:'mm',headCm:plan.scale*59,margin:plan.margin,printSize:plan.size,scaleApplied:true,assembly:spec.settings?.assembly}):stl(q.P,q.I);
 if(mode==='trial')return {name:tag+'_Fit_'+plan.joints[index].name+'.'+format,file:await model(trial(plan,index),'Fit','coupon')};
 if(mode==='single'){
  const part=plan.parts[index];return {name:tag+'_'+part.name+'.'+format,file:await model(laidOut(part),part.name,'shell')}
 }
 const entries=[{name:'00_装配单.html',data:guide(plan)},{name:'01_分件参数.json',data:JSON.stringify(spec,null,2)}];
 for(const q of plan.parts){
  progress('打包壳体 '+q.name);
  entries.push({name:'Shell_'+q.name+'.'+format,data:await model(laidOut(q),q.name,'shell')})
 }
 if(plan.joints.length){
  progress('打包定位榫与试样');
  entries.push({name:'Pins.'+format,data:await model(keyTray(plan),'Pins','tray')});
  for(let i=0;i<plan.joints.length;i++){
   const j=plan.joints[i];entries.push({name:'补印单枚/'+j.name+'.'+format,data:await model(laidOut(j),j.name,'tenon')});
   entries.push({name:'校准小样/Fit_'+j.name+'.'+format,data:await model(trial(plan,i),j.name,'coupon')})
  }
 }
 progress('压缩装配包');return {name:tag+'_'+plan.parts.length+'pcs_'+format+'.zip',file:await zip(entries)}
}
