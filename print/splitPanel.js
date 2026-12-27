import {splitView} from './splitView.js';
import {stepsOf} from './splitExport.js';
const presets=[['入门小型机',[180,180,180]],['200 方仓',[200,200,200]],['常规桌面机',[220,220,250]],['235 桌面机',[235,235,250]],['256 方仓',[256,256,256]],['300 方仓',[300,300,300]]];
const line=v=>v.map(n=>+n.toFixed(1)).join(' × ');
const types=[['auto','自动选择'],['double','分成两片'],['three','分成三片'],['five','分成五片'],['seven','分成七片']];
const options=a=>a.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');
const id=x=>document.getElementById(x);
export function setupSplit({snapshot,setBed,save,switchTo,toast}){
 const box=document.createElement('dialog');box.id='splitLab';box.setAttribute('aria-labelledby','spTitle');
 box.innerHTML='<div class="spWrap"><div class="spTitle"><div><small>河妖后壳　/　v2.6 锋翼R</small><h2 id="spTitle">自动分件</h2></div><span id="spHead"></span><button class="spX" aria-label="关闭自动分件" id="spClose">×</button></div>'+
 '<div class="spMain"><div class="spCanvas"><div id="spView"></div><div id="spWait" role="status"><span></span><p id="spText">读取壳体</p></div></div>'+
 '<div class="spControls"><div class="spLead"><b>打印空间</b><span>毫米</span></div><label class="spMachine">机型尺寸<select id="spBed">'+options(presets.map(([name,q],i)=>[i,name+' · '+line(q)]))+'<option value="-1">自定义空间</option></select></label>'+
 '<div class="spInputs">'+['宽 X','深 Y','高 Z','每侧余量'].map((k,i)=>'<label>'+k+'<input id="sp'+i+'" type="number" step="any" min="'+(i===3?0:10)+'" max="'+(i===3?50:2000)+'"></label>').join('')+'</div>'+
 '<details class="spOptions" id="spAdvanced"><summary>切法与定位榫</summary><div class="spOptionsInner"><label>分件方式<select id="spMode">'+options(types)+'</select></label><label>定位方式<select id="spStyle">'+options([['auto','自适应扁榫'],['wide','宽榫优先'],['fine','小扁榫'],['flat','平切 · 无榫']])+'</select></label>'+
 '<label>截面单边间隙 · mm<input id="spGap" type="number" min=".10" max=".45" step=".01" value=".20"></label><label>每道切面目标<select id="spCount">'+options([[2,'少量 · 约 2 枚'],[3,'常规 · 约 3 枚'],[4,'加密 · 约 4 枚']])+'</select></label></div>'+
 '<p>优先避开字牌、舌片、锁座和通风口，再在有足够壁厚的位置开盲槽。同一切面跨越多件时会分配榫位，实际数量以预览为准。斜榫沿自身方向插入，侧壁实际间隙会略小。</p></details>'+
 '<button id="spRun">按当前尺寸重新计算</button><div id="spNotice" aria-live="polite"></div>'+
 '<div id="spDone" hidden><div class="spLead"><b id="spSummary"></b><button class="link" id="spAll">查看整体</button></div><div id="spParts"></div><p class="spNote" id="spClear"></p>'+
 '<details class="spOptions"><summary>试拼顺序与榫位</summary><ol id="spSeq"></ol><p>先用相同材料与切片设置试印小样，再检查盲槽、去除支撑，按顺序干拼。斜槽需要同向推入。对齐前脸、确认锁扣能开合后再粘接。</p></details>'+
 '<div class="spTest" id="spTest"><label>试印间隙<select id="spWhich"></select></label><button id="spCoupon">下载试配小样</button></div>'+
 '<p class="spNote" id="spTestInfo">小样包含两块带盲槽的试块和一枚扁榫，保留当前榫的角度与间隙。太紧时增大间隙，再重新计算。</p><p class="spNote"><a style="color:inherit" href="https://github.com/Deeps-Touch/splat-atlas/releases/tag/hoyo-backshell-1227-split26-refined" target="_blank" rel="noopener">下载已复核的 59 cm 四槽示例 · 4 种机型</a></p></div></div></div>'+
 '<div class="spBottom"><div id="spHint">按原比例分件，保留当前装配孔</div><select id="spFormat" aria-label="分件打印格式"><option value="stl">STL</option><option value="3mf">3MF</option></select><button class="primary" id="spDownload" disabled>下载分件包</button></div></div>';
 document.body.append(box);
 let worker=null,view=null,result=null,params=null,input=null,busy=false,timer=null,interval=null;
 const controls=['spBed','sp0','sp1','sp2','sp3','spMode','spStyle','spGap','spCount','spRun','spFormat','spCoupon','spWhich'];
 const status=(text,error=false)=>{id('spNotice').textContent=text;id('spNotice').className=error?'spFail':'spInfo';id('spNotice').hidden=!text};
 const wait=(text,block=true)=>{
  busy=block;id('spWait').hidden=!block;id('spText').textContent=text;
  id('spDownload').disabled=block||!result;
  for(const k of controls)id(k).disabled=block;
  if(!block&&id('spStyle').value==='flat')id('spCount').disabled=id('spGap').disabled=true;
  for(const a of id('spParts').querySelectorAll('button'))a.disabled=block
 };
 function clear(){
  clearTimeout(timer);timer=null;worker?.terminate();worker=null;
  view?.dispose();view=null;id('spView').replaceChildren();result=null;
  id('spDone').hidden=true;id('spDownload').disabled=true;id('spHint').textContent='保留当前头围和装配孔，单件独立摆放';
 }
 function read(){
  const a=[0,1,2,3].map(i=>id('sp'+i).valueAsNumber);
  if(!a.every((n,i)=>Number.isFinite(n)&&id('sp'+i).checkValidity())||Math.min(...a.slice(0,3))<=a[3]*2+10)throw Error('请检查成形尺寸和每侧余量。');
  const style=id('spStyle').value,gap=style==='flat'?.2:id('spGap').valueAsNumber;
  if(!(gap>=.1&&gap<=.45))throw Error('截面单边间隙可设为 0.10 至 0.45 mm。');
  return {size:a.slice(0,3),margin:a[3],scale:input.scale,gap,keys:+id('spCount').value,mode:id('spMode').value,style}
 }
 function show(plan){
  result=plan;
  const {parts,joints,size,margin}=plan;
  id('spDone').hidden=false;
  id('spSummary').textContent=parts.length+' 件壳体 · '+joints.length+' 枚扁榫';
  id('spParts').innerHTML=parts.map((q,i)=>'<div><button data-piece="'+i+'" aria-label="查看分件 '+q.name+'"><strong>'+q.name+'</strong><span>'+line(q.extents)+'<small>'+(q.flat?'切面朝下':'倾放 · 检查支撑')+'</small></span></button><button class="link" data-one="'+i+'" aria-label="下载分件 '+q.name+'">单件 ↓</button></div>').join('');
  const spare=Math.min(...parts.flatMap(p=>p.extents.map((x,i)=>size[i]-margin*2-x)));
  id('spClear').textContent='扣除余量后，最紧轴还剩 '+spare.toFixed(2)+' mm。支撑、裙边和禁打区另计，导入切片器后请复核。';
  id('spClear').classList.toggle('spTight',spare<3);
  id('spTest').hidden=id('spTestInfo').hidden=!joints.length;
  id('spSeq').innerHTML=stepsOf(plan).map(k=>'<li><b>'+k.left+' ＋ '+k.right+'</b>　'+(k.keys||'平切对齐')+(k.slant?' · 斜插':'')+'</li>').join('')||'<li>整件已放得下，无需分件。</li>';
  id('spWhich').innerHTML=options(joints.map((j,k)=>[k,j.name+'　'+parts[j.from].name+' / '+parts[j.to].name+'　'+line([j.width,j.height])]));
  id('spDownload').textContent=parts.length>1?'下载分件包':'下载整件包';
  id('spHint').textContent='已核对闭合与尺寸 · 含装配图和参数'+(joints.length?'、扁榫与小样':'');
  status(parts.length===1?'按当前余量可以整件打印。需要主动拆件时，请展开切法选项。':plan.method+' · '+line(size)+' mm'+(joints.length?' · 单边 '+plan.gap+' mm':' · 无榫'));
  wait('',false);
  try{view=splitView(id('spView'),parts,joints)}
  catch(e){status('当前设备无法显示三维预览。下载包内可查看装配图。',true)}
 }
 const request=(mode,index=0)=>{
  if(!result||busy)return;
  wait('整理打印文件…');
  worker.postMessage({type:'save',format:id('spFormat').value,mode,index})
 };
 function run(){
  clear();status('');
  try{
   params=read();setBed(params.size,params.margin);
   wait('搜索能放进打印机的切法…');
   const w=worker=new Worker('./splitWorker.js?v=63',{type:'module'});
   w.onmessage=({data:m})=>{
    if(w!==worker)return;
    if(m.type==='progress')id('spText').textContent=m.label;
    if(m.type==='plan')show(m.result);
    if(m.type==='file'){save(m.file,m.name);wait('',false);status('已生成 '+m.name+'，请按 100% 和毫米导入。')}
    if(m.type==='error'){
     wait('',false);status((m.phase==='solve'?'没有可交付的切法。':'导出未完成。')+m.error+'。请核对尺寸、余量或改用其他方案。',true)
    }
   };
   w.onerror=()=>{if(w===worker){wait('',false);status('计算线程未完成。可关闭其他大模型，重试或改用桌面版浏览器。',true)}};
   w.postMessage({type:'solve',mesh:input.mesh,volume:input.volume,options:params,settings:input.settings})
  }catch(e){wait('',false);status(e.message,true)}
 }
 function setDimensions(b){b.forEach((v,i)=>id('sp'+i).value=v);id('spBed').value=String(presets.findIndex(([name,q])=>q.every((v,i)=>v===b[i])))}
 function edit(){
  if(busy)return;
  clear();wait('',false);status('参数已变更。请重新计算，再按新尺寸导出。');
 }
 id('spBed').onchange=()=>{
  const sel=+id('spBed').value;
  if(sel===-1){id('sp0').focus();id('sp0').select();return}
  setDimensions(presets[sel][1]);edit();run()
 };
 for(const k of ['sp0','sp1','sp2','sp3','spGap'])id(k).oninput=()=>{if(['sp0','sp1','sp2'].includes(k))id('spBed').value='-1';edit()};
 for(const k of ['spStyle','spCount','spMode'])id(k).onchange=edit;
 id('spRun').onclick=run;id('spClose').onclick=()=>box.close();
 box.onclose=()=>{clear();wait('',false);input=null};
 id('spAll').onclick=()=>view?.focus(-1);
 id('spParts').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-one'))request('single',+b.dataset.one);
  else if(b.hasAttribute('data-piece')){view?.focus(+b.dataset.piece);if(innerWidth<850)id('spView').scrollIntoView({block:'center',behavior:'smooth'})}
 };
 id('spCoupon').onclick=()=>request('trial',+id('spWhich').value);
 id('spDownload').onclick=()=>request('pack');
 function open(link=false){
  const s=snapshot();if(!s?.ready){toast('请等待壳体和装配孔更新完成');return}
  if(!s.supported){switchTo();return}
  input=s;const q=new URLSearchParams(location.search);
  const typed=link?q.get('bed')?.split('x').map(Number):null;
  setDimensions(typed?.length===3&&typed.every(x=>x>=10&&x<=2000)?typed:s.size);
  id('sp3').value=link&&q.has('margin')?q.get('margin'):s.margin;
  id('spHead').textContent=+(s.scale*59).toFixed(2)+' cm · '+s.mount;
  id('spMode').value='auto';id('spStyle').value='auto';id('spCount').value='3';
  id('spGap').value=link&&q.has('gap')?q.get('gap'):'0.20';
  box.showModal();id('spControls')?.scrollTo(0,0);box.querySelector('.spControls').scrollTop=0;
  run()
 }
 for(const btn of document.querySelectorAll('[data-split]'))btn.onclick=()=>open(false);
 if(new URLSearchParams(location.search).get('split')==='1'){
  let n=0;
  interval=setInterval(()=>{const s=snapshot();if(++n>300||s?.ready){clearInterval(interval);if(s?.ready)open(true)}},100)
 }
 return {refresh:supported=>{for(const k of document.querySelectorAll('[data-split] .spAction'))k.textContent=supported?'自动分件':'切换到锋翼R分件'}}
}
