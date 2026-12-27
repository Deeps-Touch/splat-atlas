// Every editable dimension is expressed in finished millimetres. The boolean
// operates on a pristine blank in its 59 cm print frame, before bed rotations.
const $=id=>document.getElementById(id);
const sides=['A','B'],fmt=(x,n=2)=>Number(x.toFixed(n)),mm=x=>x.toFixed(2);
const label=(id,name,base,min,max,step=.01)=>'<label>'+name+'<input type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" value="'+base+'" id="'+id+'"></label>';
const mode=(id,name)=>'<label>'+name+'<select id="'+id+'"><option value="fixed">固定毫米</option><option value="scale">随头围缩放</option></select></label>';
const chosen=k=>$(k).value==='scale';
export function mountControls(data,{changed,view,choose}){
 let series='v2',part='back',head=59,side='A',plan,reference='',editedEdge={A:false,B:false};
 const ref=()=>data.series[data.reference[series]];
 const controls=$('mounts');
 controls.innerHTML='<div class="row"><h2>装配孔</h2><button class="link" id="lockDefaults">恢复原扣</button></div>'+
 '<div id="blankNote" hidden><p>当前零件保留实心锁座，适合转印五金孔位。</p><button id="startSlots" class="primary wide">切换到四槽件</button></div>'+
 '<div id="slotControls"><div class="lockModes"><button id="factory">固定原扣</button><button id="allScaled">整件等比</button></div>'+
 '<div class="row lockTop"><b id="mountResult"></b><div class="sideKeys"><button data-seat="A">A 侧</button><button data-seat="B">B 侧</button></div></div>'+
 '<div id="diagram"></div><div id="drillNote" role="status"></div>'+
 '<div class="pair"><label>孔型<select id="cutShape"><option value="slot">长圆槽</option><option value="circle">圆孔</option><option value="blank">保留实心</option></select></label>'+mode('holeMode','孔尺寸')+'</div>'+
 '<div id="holeOptions"><div class="pair">'+label('cutLength','端到端总长 · mm',5.4,.4,30)+label('cutWidth','孔宽 / 直径 · mm',2.6,.4,25)+'</div>'+
 '<div class="pair">'+label('lengthAdd','总长补偿',0,-10,10)+label('widthAdd','孔宽补偿',0,-10,10)+'</div>'+
 '<p>绿色轮廓仅用于预览。补偿在缩放后加一次。宽度 +0.20 mm 表示两侧各放大 0.10 mm。圆孔只用直径。</p><hr>'+
 '<div class="row"><h2>孔位与间距</h2><span class="unitTag">单位 mm</span></div>'+
 '<div class="pair">'+mode('pitchMode','同侧两孔中心距')+mode('edgeMode','整组中心离边')+'</div>'+
 '<div class="pair">'+sides.map(k=>label('pitch'+k,k+' 侧中心距',data.sides[k].pitch,1,75)).join('')+'</div>'+
 '<div class="pair">'+sides.map(k=>label('edge'+k,k+' 侧中心离边',0,0,50)).join('')+'</div>'+
 '<p>以开口边缘到锁座中线的中厚剖面为基准。选「随头围缩放」时，输入值为 59 cm 时的尺寸。两侧对齐各自的锁座。</p>'+
 '<details id="fineFit"><summary>单侧位置补偿 · 缩放后加减</summary>'+
 sides.map(k=>'<div class="trio">'+label('pitchAdd'+k,k+' 孔距 ±',0,-20,20)+label('dx'+k,k+' 沿边 ±',0,-15,15)+label('dy'+k,k+' 离边 ±',0,-15,15)+'</div>').join('')+
 '<p>沿边为正时，两孔一起移向字牌。离边为正时，移向壳内深处。孔距补偿绕本组中心对称展开。</p></details>'+
 '<dl id="holeTable"></dl></div>'+
 '<p>改头围会改变两边锁座之间的跨度。固定孔位以各自锁座为准，仍需对照前脸和原扣试装。</p>'+
 '<button id="trialWithSlots" class="wide">同参数看双锁试条</button></div>'+
 '<button class="next" data-go="layers">检查打印空间 →</button>';
 function redraw(){
  for(const e of controls.querySelectorAll('[data-seat]'))e.setAttribute('aria-pressed',String(e.dataset.seat===side));
  const svg=$('diagram');svg.replaceChildren();
  if(!plan?.sides)return;
  const k=side,p=plan.sides[k],s=head/59;
  const scale=6.9/s, x=v=>150+v*scale,y=v=>99-v*scale;
  const profile=ref()[k].profile,C=profile.map((e,i)=>[x((data.profileX0+i*data.profileDX)*s),y(e*s)].join(',')).join(' ');
  const l=plan.lengthMm*scale,w=plan.widthMm*scale;
  const html='<svg viewBox="0 0 300 153" role="img" aria-label="'+k+' 侧双孔位置示意">'+
   '<path d="M 46.5 149 L '+C+' L 253.5 149 Z" fill="#e1eee9" stroke="#75a79d" stroke-width="1.2"/>'+
   '<path d="M150 19V149 M47 99H253" stroke="#88a89f" stroke-dasharray="3 3"/>'+
   '<g fill="#496964" text-anchor="middle" font-size="11"><text x="150" y="14">'+k+' 侧　开口边缘</text><text x="276" y="141">壳内 ↓</text></g>'+
   p.xyMm.map(([u,v])=>'<rect x="'+(x(u)-l/2)+'" y="'+(y(-v)-w/2)+'" width="'+l+'" height="'+w+'" rx="'+w/2+'" fill="#fff" stroke="#0e6457" stroke-width="1.5"/><circle cx="'+x(u)+'" cy="'+y(-v)+'" r="1.8" fill="#117363"/>').join('')+
   '<path d="M'+x(p.xyMm[0][0])+' '+y(-p.dyMm)+' H'+x(p.xyMm[1][0])+'" stroke="#167868" stroke-dasharray="3 3"/>'+
   '<g font-size="11" fill="#0d6053" text-anchor="middle"><text x="150" y="'+(y(-p.dyMm)-w/2-5)+'">孔距 '+mm(p.pitchMm)+'</text><text x="23" y="57">离边</text><text x="23" y="72"> '+mm(p.edgeMm)+'</text></g></svg>';
  svg.innerHTML=html;
 }
 function notify(text,error=false){$('drillNote').textContent=text;$('drillNote').classList.toggle('issue',error)}
 function val(id){
  const el=$(id),x=el.valueAsNumber;
  if(!Number.isFinite(x)||x<+el.min||x>+el.max)throw Error(el.parentElement.firstChild.textContent+' 请输入 '+el.min+' 至 '+el.max+' mm');
  return x
 }
 function flags(){
  const blank=$('cutShape').value==='blank',round=$('cutShape').value==='circle';
  for(const id of ['cutLength','lengthAdd'])$(id).disabled=round;
  $('holeMode').disabled=blank;$('holeOptions').hidden=blank;
  $('trialWithSlots').hidden=blank||part==='strip';
  $('lockDefaults').hidden=!data.sourceToBlank[series+'-'+part];
 }
 function calc(){
  const source=series+'-'+part,blank=data.sourceToBlank[source],shape=$('cutShape').value;
  const s=head/59,ratio=id=>chosen(id)?s:1;
  if(!blank||shape==='blank')return {enabled:false,source,blank:blank||source,headCm:head,scale:s,manualBlank:!!blank,original:!blank};
  const W=val('cutWidth')*ratio('holeMode')+val('widthAdd'),L=shape==='circle'?W:val('cutLength')*ratio('holeMode')+val('lengthAdd');
  if(L<W-1e-8)throw Error('补偿后总长小于孔宽，请增大总长或改选圆孔。');
  if(W<.8*s||W>8*s||L<1*s||L>15*s)throw Error('超出可加工区域。当前比例的孔宽范围 '+mm(.8*s)+'–'+mm(8*s)+' mm，总长范围 '+mm(s)+'–'+mm(15*s)+' mm。');
  const cuts=[],locations={},equal=(x,y)=>Math.abs(x-y)<.000001;
  let original=equal(W,2.6*s)&&equal(L,5.4*s);
  const {xMax,yMin,yMax,gap}=data.bounds;
  for(const k of sides){
   const seat=data.sides[k],map=seat.matrix,r=ref()[k];
   const pitch=val('pitch'+k)*ratio('pitchMode')+val('pitchAdd'+k);
   const edge=(editedEdge[k]?val('edge'+k):r.edge)*ratio('edgeMode')+val('dy'+k);
   const dx=val('dx'+k),dy=edge-r.edge*s;
   const xy=[[-pitch/2+dx,dy],[pitch/2+dx,dy]];
   if(pitch-L<gap*s-1e-7)throw Error(k+' 侧两孔间距过小，中心距需至少 '+mm(L+gap*s)+' mm。');
   if(Math.abs(dx)+(pitch+L)/2>xMax*s+1e-7)throw Error(k+' 侧超出锁座。当前孔距至多 '+mm(2*xMax*s-2*Math.abs(dx)-L)+' mm，请调小孔距、槽长或沿边偏移。也可选整件等比。');
   if(dy-W/2<yMin*s-1e-7||dy+W/2>yMax*s+1e-7)throw Error(k+' 侧离边超出锁座，含补偿后应在 '+mm((r.edge+yMin)*s+W/2)+'–'+mm((r.edge+yMax)*s-W/2)+' mm。可选离边随头围缩放。');
   const centerRim=x=>{
    const i=(x/s-data.profileX0)/data.profileDX,n=Math.floor(i),r0=r.profile[n],r1=r.profile[n+1];
    return (r0+(r1-r0)*(i-n))*s+dy
   };
   const origins=[];
   for(const [x,y] of xy){
    const origin=map.map(m=>m[3]+m[0]*x/s+m[1]*y/s);
    origins.push(origin.map(a=>a*s));
    cuts.push({origin,axis:map.map(m=>m[0]),normal:map.map(m=>m[2]),length:L/s,width:W/s});
   }
   locations[k]={pitchMm:pitch,edgeMm:edge,alongMm:dx,dyMm:dy,xyMm:xy,originsMm:origins,rimAtCentersMm:xy.map(([x])=>centerRim(x)),nominalEdgeMm:r.edge};
   original=original&&equal(pitch,s*seat.pitch)&&equal(dx,0)&&equal(dy,0)
  }
  const options=Object.fromEntries(Array.from(controls.querySelectorAll('select,input'),e=>[e.id,e.type==='number'?Number(e.value):e.value]));
  return {enabled:true,source,blank,original,headCm:head,scale:s,unit:'mm',shape,lengthMm:L,widthMm:W,options,sides:locations,cuts,frame:'originsMm 使用成品打印基准系，未施加摆放旋转。cuts 为缩放前的布尔刀具。'}
 }
 function evaluate(a,b,h){
  const r0=data.reference[a];
  series=a;part=b;head=h;
  if(reference!==r0){
   for(const k of sides)if(!editedEdge[k])$('edge'+k).value=fmt(ref()[k].edge,5);
   reference=r0
  }
  const enabled=!!data.sourceToBlank[series+'-'+part];
  $('slotControls').hidden=!enabled;$('blankNote').hidden=enabled;
  flags();plan=null;
  try{plan=calc()}catch(e){
   redraw();$('mountResult').textContent='检查尺寸';$('holeTable').replaceChildren();notify(e.message,true);
   $('holeStatus').textContent='需要修正';throw e
  }
  const summary=plan.enabled?mm(plan.lengthMm)+' × '+mm(plan.widthMm)+' mm':'锁座留实';
  $('mountResult').textContent=summary;$('holeStatus').textContent=summary;
  const modes=['holeMode','pitchMode','edgeMode'];
  for(const [btn,mode] of [['factory','fixed'],['allScaled','scale']]){
   const exact=modes.every(id=>$(id).value===mode)&&$('cutShape').value==='slot'&&Array.from(controls.querySelectorAll('input')).every(el=>el.id.startsWith('edge')?!editedEdge[el.id.slice(-1)]:el.value===el.defaultValue);
   $(btn).setAttribute('aria-pressed',String(exact))
  }
  redraw();
  if(plan.enabled){
   $('holeTable').innerHTML=sides.map(k=>{const a=plan.sides[k];return '<dt>'+k+' 中心距 / 离边</dt><dd>'+mm(a.pitchMm)+' / '+mm(a.edgeMm)+'</dd><dt>'+k+' 两孔各自离边</dt><dd>'+a.rimAtCentersMm.map(mm).join(' / ')+'</dd>'}).join('');
  }
  return plan
 }
 function defaults(scaled){
  for(const el of controls.querySelectorAll('input'))el.value=el.defaultValue;
  for(const el of controls.querySelectorAll('select'))el.value=el.id==='cutShape'?'slot':scaled?'scale':'fixed';
  editedEdge={A:false,B:false};reference='';changed()
 }
 $('lockDefaults').onclick=$('factory').onclick=()=>defaults(false);
 $('allScaled').onclick=()=>defaults(true);
 for(const el of controls.querySelectorAll('input,select'))el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{
  if(el.id.startsWith('edge')&&el.id!=='edgeMode')editedEdge[el.id.slice(-1)]=true;
  changed()
 });
 for(const b of controls.querySelectorAll('[data-seat]'))b.onclick=()=>{side=b.dataset.seat;redraw();view(side)};
 $('startSlots').onclick=()=>{if($('cutShape').value==='blank')$('cutShape').value='slot';choose(series,part==='mark'?'strip':'back')};
 $('trialWithSlots').onclick=()=>choose(['v3','v4'].includes(series)?'v2':series,'strip');
 return {evaluate,notify,current:()=>plan,side:()=>side}
}
