import {lighting} from '../lighting.js?v=60';
import {mount} from '../scene.js?v=60';
import {loadMesh} from '../print/geometry.js';
import {heat,palette} from './heat.js';
import {Vector3} from 'three';

const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)];
const params=new URLSearchParams(location.search), prefix='hoyo-backshell-';
const pieces={v12:'v1-back',v14:'v1-light',v16:'v2-back',v17:'v2-light',v18:'v2-balance',v20:'v3-back',v21:'v4-back',v22:'v5-back',v23:'v5-back',v24:'v6-back',v25:'v7-back',v26:'v8-back'};
const wall={v12:'3.50',v14:'3.15',v16:'3.50',v17:'3.15',v18:'3.30',v20:'3.50',v21:'3.50',v22:'3.50',v23:'3.50',v24:'2.00',v25:'2.38',v26:'2.14'};
const short={v10:'实拍',v11:'装配',v12:'原厚',v13:'试条',v14:'轻量',v15:'十二组',v16:'★ 原厚',v17:'轻量',v18:'均衡',v19:'装配',v20:'凹刻',v21:'笔画精修',v22:'★ 字形精修',v23:'裸壳',v24:'超轻版',v25:'锋翼',v26:'锋翼R'};
const fmt=k=>k.slice(0,2)+'.'+k[2], num=(v,n=2)=>v.toFixed(n), signed=v=>v===0?'0.00':(v>0?'+':'−')+(Math.abs(v)<.0005?'<0.001':num(Math.abs(v),Math.abs(v)<.01?3:2));
const pressed=(el,state)=>el.setAttribute('aria-pressed',String(state));
const presets=[
 ['整体',[.3216,.2211,.62444]],['内腔',[0,0,.662]],['外壁',[-.2814,.1876,-.62176]],
 ['壳顶',[0,.03,-.37],[0,0,-.145]],['字牌',[.000276,-.0265,.0435],[.000276,-.134848,.021662]],
 ['锁座',[-.241,-.043,.126],[-.108,0,.048]],['凸台',[.009,-.028,.061],[0,.132,.016]]];
const state={a:'v12',b:'v16',mode:'split',sync:true,spin:false,last:0};
let booth,library={},parts={},maps={},peak,guard=false,timer;
const slots=[], poses=[null,null], stage=$('stage'),curtain=$('curtain');
const key=()=>state.a+'-'+state.b;
// v2.3 is a separate presentation of the v2.2 resin mesh. Fetch distances
// using its physical geometry, but preserve both display ids in the URL.
const physical=k=>k==='v23'?'v22':k;
const mapKey=(pair=key())=>pair.split('-').map(physical).join('-');
const fittingsPair=()=>key()==='v22-v23'||key()==='v23-v22';
function showHardware(){
 for(const slot of slots.slice(0,2))slot?.instance?.showFittings?.(fittingsPair()&&slot.id==='v22')
}
const live=i=>slots[i]?.instance;
const current=()=>state.mode==='heat'&&live(2)?2:live(state.last)?state.last:1-state.last;
const pose=obj=>[...obj.camera.position.toArray(),...obj.controls.target.toArray()];
function put(obj,values){
 if(!obj||!values)return;
 guard=true;
 try{obj.camera.position.fromArray(values);obj.controls.target.fromArray(values,3);obj.controls.update();obj.refresh()}finally{guard=false}
}
function message(text){
 clearTimeout(timer);$('toast').textContent=text;$('toast').hidden=false;
 timer=setTimeout(()=>$('toast').hidden=true,3100)
}
function spin(enable){
 if(enable)mark(-1);state.spin=enable;pressed($('spin'),enable);
 slots.forEach((s,i)=>{const obj=s?.instance;if(obj){obj.controls.autoRotate=enable&&(i!==1||!state.sync||!live(0));obj.controls.autoRotateSpeed=.85;obj.refresh()}})
}
function mark(index){stage.classList.remove('focused');all('#presets button').forEach((e,i)=>pressed(e,i===index))}
function go(values,index=-1){
 spin(false);mark(index);
 poses[0]=poses[1]=values;slots.forEach(s=>put(s?.instance,values))
}
function preset(i){
 const [,eye,at=[0,0,0]]=presets[i];
 const k=(i===4||i===6)&&state.mode!=='split'?Math.max(1,Math.min(1.95,.68*stage.clientHeight/stage.clientWidth)):1;
 go([...eye.map((x,j)=>at[j]+k*(x-at[j])),...at],i)
}
function manual(i){spin(false);mark(-1);if(i!==2)state.last=i}
function attach(slot,i,obj){
 if(!obj||slot.ctrl.signal.aborted){obj?.dispose();return}
 const c=obj.controls;c.enableDamping=false;c.minDistance=.012;c.maxDistance=4;
 slot.instance=obj;showHardware();booth?.update();
 put(obj,state.sync&&i<2&&live(1-i)?pose(live(1-i)):poses[i===2?1:i]);
 c.addEventListener('change',()=>{
  if(guard||slot.ctrl.signal.aborted)return;
  const p=pose(obj);poses[i===2?1:i]=p;
  if(i===2||state.sync){poses[0]=poses[1]=p;if(i<2)put(live(1-i),p)}
 });
 slot.out.textContent='';slot.host.dataset.loaded=slot.id;
 spin(state.spin)
}
function stop(i){
 const s=slots[i];if(!s)return;
 s.ctrl.abort();s.host.replaceChildren();delete s.host.dataset.loaded;s.out.textContent='';slots[i]=null
}
async function distances(dataKey,stat,signal){
 const response=await fetch('maps/'+dataKey+'.bin',{signal});
 if(!response.ok)throw Error('未能下载差异数据');
 const data=await response.arrayBuffer();
 if(data.byteLength!==stat.bytes)throw Error('数据长度不符');
 if(crypto.subtle){
  const sha=await crypto.subtle.digest('SHA-256',data);
  if(Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('')!==stat.hash)throw Error('差异校验未通过')
 }
 const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(raw.byteLength!==stat.n*2)throw Error('顶点数量不符');
 return Float32Array.from(new Uint16Array(raw),v=>v/1000)
}
async function load(i,id){
 if(slots[i]?.id===id)return;
 stop(i);const host=$('host'+i),out=$('panel'+i).querySelector('output'),ctrl=new AbortController(),{signal}=ctrl;
 const slot=slots[i]={id,host,out,ctrl};
 out.textContent=i===2?'核对网格与偏差…':'载入模型…';
 try{
  if(i===2){
   const spec=parts[pieces[state.b]],dataKey=mapKey(id),stat=maps[dataKey];
   const [{P,I},values]=await Promise.all([loadMesh({...spec,url:'../print/'+spec.url}),distances(dataKey,stat,signal)]);
   if(signal.aborted)return;
   if(P.length!==3*values.length)throw Error('模型与热图不一致');
   const j=stat.peakVertex*3;peak=new Vector3(-P[j],-P[j+1],P[j+2]+48).multiplyScalar(.001);
   const obj=await heat(host,{positions:P,indices:I,values,max:+$('maximum').value,
    onSample:v=>{if(!signal.aborted)$('sample').textContent=v==null?'B → A':num(v,3)+' mm'},
    onManual:()=>manual(i),signal});
   attach(slot,i,obj);$('peak').disabled=false
  }else{
   const item={...library[id],comparing:true,bg:'#223034',fov:40,arc:false,walk:null,sky:null};
   const lite=!!item.lite;
   const obj=await mount(host,item,'../'+(item.lite||item.src)+(item.id==='hoyo-backshell-v22'?'?v=64':''),(n,t)=>{
    if(!signal.aborted)out.textContent=t&&n===t?'准备显示…':t?'载入 '+Math.round(n/t*100)+'%':num(n/1e6,1)+' MB'
   },signal,()=>manual(i),lite);
   attach(slot,i,obj)
  }
 }catch(e){
  if(signal.aborted)return;
  console.error(e);out.textContent='载入失败，请检查网络和 WebGL';const retry=document.createElement('button');retry.textContent='重新载入';
  retry.onclick=()=>{stop(i);load(i,id)};out.append(retry)
 }
}
function scale(){
 const m=+$('maximum').value;
 $('marks').innerHTML=[0,1,2,3,4,5].map(j=>'<span>'+(+num(j*m/5,2))+(j===5?'+':'')+'</span>').join('');
 live(2)?.setMax(m)
}
const metric=(caption,value)=>'<div><small>'+caption+'</small><b>'+value+'</b></div>';
function detail(side,k){
 const item=library[k],spec=parts[pieces[k]];
 const el=$('meta'+side);
 el.innerHTML='<div class="row"><span class="tag '+side.toLowerCase()+'">'+side+'</span><span></span>'+
 (k==='v16'?'<span class="pill">★ 首选试制</span>':k===(library.v22?'v22':'v21')?'<span class="pill">★ 首选还原</span>':'')+'<a href="../#work/'+item.id+'">单独看 ↗</a></div><p></p>';
 el.querySelector('.tag+span').textContent=item.variant;
 el.querySelector('p').textContent=item.description.replace(/^★ 首选(?:试制|还原)。/,'');
 if(spec)el.insertAdjacentHTML('beforeend','<div class="metrics">'+metric('净体积',num(spec.cm3)+' cm³')+ (wall[k]?metric('面板设计薄区',wall[k]+' mm'):metric('三角面数',spec.faces.toLocaleString('zh-CN')))+'</div><p>外包尺寸 '+spec.size.map(v=>num(v,1)).join(' × ')+' mm</p>')
}
function explain(){
 const {a,b,mode}=state,sa=parts[pieces[a]],sb=parts[pieces[b]],stat=maps[mapKey()];
 const scanned=[a,b].some(k=>library[k].type==='splat');
 detail('A',a);detail('B',b);
 let info='';
 if(sa&&sb){
  const amount=sb.cm3-sa.cm3, pc=100*amount/sa.cm3;
  info='<div class="row">B 相对 A 的变化</div><div class="metrics">'+metric('净体积',signed(amount)+' cm³')+metric('体积比例',signed(pc)+'%')+ (wall[a]&&wall[b]?metric('设计薄区',signed(+wall[b]-wall[a])+' mm'):stat?metric('最大表面距离',num(stat.max,3)+' mm'):'')+'</div>';
  const change=pieces[a].slice(0,2)!==pieces[b].slice(0,2);
  if(fittingsPair()){
   info+='<p>v2.2 显示两侧金属锁扣，v2.3 展示拆下锁扣后的四个安装槽。两版使用同一份打印裸壳。选「锁座」后并排或滑动查看，当前组合不计算重复热图。</p>'
  }else if([a,b].some(k=>k==='v24'||k==='v25'||k==='v26')){
   if([a,b].includes('v24'))info+='<p>v2.4 保留 69 个通风孔，放大其中 67 孔。薄区设计为 2.00 mm，筋条区为 3.60 mm，锁座与字牌等局部保留原厚。切换「内腔」检查孔边和过渡面。</p>';
   if([a,b].includes('v25'))info+='<p>v2.5 改为 44 个槽形通风孔，另有 4 个装配槽。面板设计 2.38 mm，主筋 4.25 mm。选「外壁」观察开槽，再切到「内腔」检查主筋。</p>';
   if([a,b].includes('v26'))info+='<p>锋翼R 设有 74 个通风孔。面板设计厚度 2.14 mm。主筋设计厚度 5.40 mm。切换「内腔」比较筋条与开孔。请以实物试验评估承载和扣合。</p>';
   info+='<p>热图测量 B 壳各顶点到 A 壳表面的距离。孔洞、边缘等处在交换方向后可能有很大差异。体积变化不能直接换算成承载能力。</p>';
   if([a,b].includes('v23'))info+='<p>v2.3 使用 v2.2 的同一份打印裸壳，五金不计入比较。</p>';
  }else if([a,b].includes('v23')){
   info+='<p>v2.3 是 v2.2 的无五金展示版。差异热图沿用同一份裸壳网格，金属件不计入体积或表面距离。可选「字牌」查看刻槽，或选「锁座」观察安装孔。</p>'
  }else if([a,b].includes('v22')){
   const other=a==='v22'?b:a;
   info+='<p>v2.2 参照实拍收低「房」字顶点，收紧「妖」的左右偏旁，略加粗「河妖」。选「字牌」后切到滑动对比，检查留白和刻槽。</p>';
   if(other==='v21'&&stat?.nonzero!=null){
    info+='<p>本方向的 B 壳有 '+stat.nonzero.toLocaleString('zh-CN')+' 个顶点在距离取整到 0.001 mm 后读数非零。局部改动可能让整壳的中位数与 95% 分位都显示为零。可在热图中定位最大值或交换方向。</p>'
   }
  }else if([a,b].includes('v21')){
    info+='<p>v2.1 重新分开「房、河、妖」的笔画，并细化头顶凸台与舌片根部。点「字牌」或「凸台」近看，选择滑动对比能观察同一处的变化。试装沿用 v1.6 复核试条。</p>'
  }else if([a,b].includes('v20')){
   const other=a==='v20'?b:a;
   const also=other==='v16'?'':pieces[other].startsWith('v1-')?'两版的壳顶轮廓也有差别。':'两版的面板壁厚也有差别。';
   info+='<p>v2.0 在 v1.6 原厚壳的基础上修正了内侧字牌。选择「字牌」近看文字与边界。'+also+'锁扣试配请用复核版留实试条。</p>'
  }else info+='<p>'+(change?'两版的壳顶轮廓经过不同的视角复核，用「壳顶」近看。':'两版沿用同一壳形。切到「内腔」检查减薄区与加强筋的交界。')+'建议先试 v1.6 同系列留实条，再试原厚壳。</p>'
 }else{
  info='<div class="row">对比提示</div><p>'+(scanned?'实拍重建使用轻量 3DGS，适合核对孔位分布与外轮廓，细节请进单版查看高清。': [a,b].includes('v13')?'试条只保留双锁之间的一段，建议切换到锁座观察配合位置。':'装配版保留五金和搭扣贴，用滑动对比检查位置。隐藏的锁体结构仍为近似。')+'</p><p>毫米热图适用于 '+Object.keys(pieces).filter(k=>library[k]).map(fmt).join('、')+' 的裸壳组合。</p>'
 }
 $('change').innerHTML=info;
 $('heatInfo').hidden=mode!=='heat';
 if(mode==='heat'){
  $('heatInfo').innerHTML='<strong>'+fmt(b)+' → '+fmt(a)+'</strong><span>中位数<b>'+num(stat.median,3)+' mm</b></span><span>95% 分位<b>'+num(stat.p95,3)+' mm</b></span><span>最大值<b>'+num(stat.max,3)+' mm</b></span><small>按 B 的网格顶点统计到 A 最近三角面的无符号距离。点击或悬停查看面内插值，超出量程以红色显示。交换 A、B 可看反向结果。</small>'
 }
 $('compareNote').textContent='统一按 59 cm 头围基准显示。'+(fittingsPair()?'五金仅作装配示意。体积和尺寸均为裸壳数据。':stat?'体积差按实体计算，实际用料还受支撑和填充影响。热图表示表面位置差，不能代替壁厚、装配公差或实测误差。':'照片、带扣装配和试条只用于目视对照。')+' 所有版本均待实物试配。'
}
function sync(on){
 state.sync=on;pressed($('sync'),on);
 if(on&&live(current()))go(pose(live(current())));
 $('sync').querySelector('span').textContent=on?'同步视角':'独立视角'
}
function render(){
 clearTimeout(timer);$('toast').hidden=true;
 if(stage.classList.contains('focused')&&slots[2]?.id!==key())preset(0);
 const {a,b}=state,stat=maps[mapKey()];
 if(!stat&&state.mode==='heat'){state.mode='split';message(fittingsPair()?'两版打印网格相同，可并排或滑动查看五金':'该组合仅支持并排和滑动对比')}
 const {mode}=state;
 if(mode!=='split'&&!state.sync)sync(true);
 spin(false);stage.dataset.mode=mode;
 $('a').value=a;$('b').value=b;
 $('nameA').textContent=fmt(a)+' '+short[a];$('nameB').textContent=fmt(b)+' '+short[b];
 $('sync').disabled=mode!=='split';
 $('return').href='../#work/'+library[b].id;
 const part=pieces[b]||(b==='v13'?'v1-mark':+b.slice(1)>=15?'v2-back':'v1-back');
 $('print').href='../print/?series='+part.slice(0,2)+'&part='+part.slice(3)+(b==='v23'?'&origin=v23':'');
 $('tips').textContent=mode==='heat'?'悬停或点选读数 · 拖动旋转':mode==='wipe'?'拖动分界线 · 滚轮缩放':'拖动旋转 · 滚轮缩放 · 右键平移';
 all('button[data-mode]').forEach(btn=>{pressed(btn,btn.dataset.mode===mode);if(btn.dataset.mode==='heat'){btn.disabled=!stat;btn.title=stat?'查看 B 到 A 的表面距离':fittingsPair()?'同一份打印网格，五金仅作展示':'请选择两个可打印裸壳'}})
 all('[data-pair]').forEach(btn=>pressed(btn,btn.dataset.pair===a.slice(1)+','+b.slice(1)));
 history.replaceState(null,'','?a='+a+'&b='+b+'&m='+mode);
 document.title=fmt(a)+' 与 '+fmt(b)+' · 河妖后壳对比';
 explain();
 if(mode==='heat'){
  stop(0);stop(1);booth.update();
  if(slots[2]?.id!==key()){
   peak=null;$('peak').disabled=true;$('sample').textContent='B → A';
   const opt=Array.from($('maximum').options).find(o=>+o.value>=stat.max-.0005);
   $('maximum').value=opt?.value||'66';scale();load(2,key())
  }
 }else{stop(2);stage.classList.remove('focused');load(0,a);load(1,b);showHardware();booth.update()}
}
function slide(position){
 const v=Math.max(0,Math.min(100,position));
 stage.style.setProperty('--pos',v+'%');curtain.setAttribute('aria-valuenow',Math.round(v))
}
function drag(e){const r=stage.getBoundingClientRect();slide(100*(e.clientX-r.left)/r.width)}
function init(){
 booth=lighting({parent:document.body,menu:document.querySelector('header'),getScenes:()=>[live(0),live(1)],compare:true});
 $('project').textContent=library.v16.title;$('print').setAttribute('aria-label','打印工作台');$('share').setAttribute('aria-label','分享当前对比');
 for(const side of ['a','b']){
  for(const k of Object.keys(library).sort())$(side).add(new Option((library[k].recommended?'★ ':'')+library[k].variant,k));
  $(side).onchange=()=>{const other=side==='a'?'b':'a',v=$(side).value;
   if(v===state[other])state[other]=state[side];state[side]=v;render()}
  if(Object.hasOwn(library,params.get(side)))state[side]=params.get(side)
 }
 if(state.a===state.b)state.a=state.b==='v12'?'v16':'v12';
 if(['heat','wipe'].includes(params.get('m')))state.mode=params.get('m');
 $('swap').onclick=()=>{[state.a,state.b]=[state.b,state.a];render()};
 $('sync').onclick=()=>sync(!state.sync);
 all('button[data-mode]').forEach(btn=>btn.onclick=()=>{state.mode=btn.dataset.mode;render()});
 all('[data-pair]').forEach(btn=>btn.onclick=()=>{
  [state.a,state.b]=btn.dataset.pair.split(',').map(n=>'v'+n);
  if(!maps[mapKey()]&&state.mode==='heat')state.mode='wipe';if(btn.dataset.pair==='22,23')preset(5);else if(['16,20','20,21','21,22'].includes(btn.dataset.pair))preset(4);else preset(0);render()
 });
 presets.forEach(([name],i)=>{const btn=document.createElement('button');btn.textContent=name;btn.onclick=()=>preset(i);$('presets').append(btn)});
 $('home').onclick=()=>preset(0);$('spin').onclick=()=>{mark(-1);spin(!state.spin)};
 for(const [id,factor] of [['plus',.82],['minus',1/.82]])$(id).onclick=()=>{
  const i=current(),obj=live(i);if(!obj)return;manual(i);
  obj.camera.position.sub(obj.controls.target).multiplyScalar(factor).add(obj.controls.target);
  obj.controls.update();obj.refresh()
 };
 curtain.onpointerdown=e=>{curtain.setPointerCapture(e.pointerId);drag(e)};
 curtain.onpointermove=e=>{if(curtain.hasPointerCapture(e.pointerId))drag(e)};
 curtain.onkeydown=e=>{const p=+curtain.getAttribute('aria-valuenow'),next={ArrowLeft:p-2,ArrowRight:p+2,Home:0,End:100}[e.key];if(next!=null){slide(next);e.preventDefault()}};
 curtain.ondblclick=()=>slide(50);
 $('spectrum').style.background='linear-gradient(to right,'+palette.join(',')+')';
 $('maximum').onchange=scale;
 $('peak').onclick=()=>{if(!peak)return;const eye=maps[mapKey()].peakEye;go([...eye,...peak.toArray()]);stage.classList.add('focused');message('已对准最大偏差点 · '+num(maps[mapKey()].max,3)+' mm')};
 $('share').onclick=async()=>{
  const url=new URL(location.href);
  if(state.sync&&live(current()))url.searchParams.set('view',pose(live(current())).map(v=>num(v,6)).join(','));
  if(state.mode==='wipe')url.searchParams.set('at',curtain.getAttribute('aria-valuenow'));
  if(state.mode==='heat')url.searchParams.set('max',$('maximum').value);
  try{await navigator.clipboard.writeText(url.href);message('对比链接已复制')}catch{prompt('复制对比链接',url.href)}
 };
 const p=(params.get('view')||'').split(',').map(Number);
 if(p.length===6&&Math.abs(p[1]+.0265)<.00001&&Math.abs(p[4]+.134848)<.00001)preset(4);else if(p.length===6&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<6)&&Math.hypot(...p.slice(0,3).map((v,i)=>v-p[i+3]))>.01)go(p);else preset(fittingsPair()?5:['v21-v22','v22-v21'].includes(mapKey())?4:0);
 slide(params.has('at')&&Number.isFinite(+params.get('at'))?+params.get('at'):50);
 render();
 if(state.mode==='heat'&&Array.from($('maximum').options).some(o=>o.value===params.get('max'))){$('maximum').value=params.get('max');scale()}
 window.lucide?.createIcons()
}
async function json(path){const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
try{
 const [catalog,specs,summary]=await Promise.all([json('../catalog.json'),json('../print/models/parts.json'),json('maps/summary.json')]);
 parts=specs;maps=summary;
 for(const item of catalog.items)if(item.id.startsWith(prefix)&&Object.hasOwn(short,item.id.slice(prefix.length)))library[item.id.slice(prefix.length)]=item;
 // A newer catalog can arrive before the model or map files.
 // Keep optional versions out of the picker until the matching data exist.
 for(const k of ['v20','v21','v22','v23','v24','v25','v26']){
  if(!parts[pieces[k]]||!maps[mapKey('v16-'+k)]||!maps[mapKey(k+'-v16')])delete library[k]
 }
 for(const btn of all('[data-pair]')){
  if(btn.dataset.pair.split(',').some(n=>!library['v'+n]))btn.remove()
 }
 if(Object.keys(short).some(k=>Number(k.slice(1))<20&&!library[k])||!parts['v2-balance'])throw Error('模型清单尚未同步');
 init()
}catch(e){console.error(e);$('panel0').querySelector('output').innerHTML='未能加载版本，请稍后重试。<button>刷新</button>';$('panel0').querySelector('button').onclick=()=>location.reload()}
