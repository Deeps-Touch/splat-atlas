// Shared, local-only controls for the shell renderer and the A/B view.
const initial=Object.freeze({background:'mist',light:'studio',intensity:1,angle:0});
const swatches=[['mist','雾灰','#dce2e5'],['paper','纸白','#fafbf8'],['warm','奶杏','#e9d5bd'],['slate','蓝灰','#526579'],['dark','墨黑','#151b22'],['original','原始','#253136']];
const lights=[['studio','柔光棚拍','sun'],['window','窗边漫射','panels-top-left'],['rim','轮廓光','eclipse'],['rake','刻字侧光','flashlight'],['inspect','素面检查','scan'],['original','原始灯光','lightbulb']];
const store='splat-atlas-shell-studio-v1';
function load(){
 const result={...initial};
 try{
  const data=JSON.parse(localStorage.getItem(store));
  if(swatches.some(t=>t[0]===data?.background))result.background=data.background;
  if(lights.some(t=>t[0]===data?.light))result.light=data.light;
  for(const [k,lo,hi] of [['angle',-180,180],['intensity',.4,1.8]])if(Number.isFinite(data?.[k]))result[k]=Math.max(lo,Math.min(hi,data[k]))
 }catch{}
 return result
}
const icon=name=>'<i data-lucide="'+name+'"></i>';
const styleURL=new URL('./lighting.css?v=58',import.meta.url).href;
export function lighting({parent,menu,getScenes,compare=false,hardware=false,signal}){
 if(!document.querySelector('link[data-booth]')){
  const tag=document.createElement('link');tag.rel='stylesheet';tag.href=styleURL;tag.dataset.booth='';document.head.append(tag)
 }
 let state=load(),fittings=true;
 const open=document.createElement('button');
 open.id='lighting';open.setAttribute('aria-controls','lightingPanel');open.setAttribute('aria-expanded','false');
 open.title='更换背景与打光';open.setAttribute('aria-label','背景与布光');
 open.innerHTML=icon('sun')+'<span>布光</span>';
 if(compare)menu.insertBefore(open,document.getElementById('share'));else menu.prepend(open);
 const pane=document.createElement('section');pane.hidden=true;pane.id='lightingPanel';pane.setAttribute('aria-label','背景与布光');
 pane.innerHTML='<div class="luxTitle"><strong>背景与布光</strong><button data-reset>恢复默认</button><button data-close title="收起" aria-label="收起布光面板">'+icon('x')+'</button></div>'+
 '<div class="luxHead">背景</div><div class="papers">'+swatches.map(([key,title,color])=>'<button data-paper="'+key+'" aria-label="'+title+'" title="'+title+'"><b style="background:'+color+'"></b>'+title+'</button>').join('')+'</div>'+
 '<div class="luxHead">光源</div><div class="recipes">'+lights.map(([key,title,glyph])=>'<button data-light="'+key+'">'+icon(glyph)+title+'</button>').join('')+'</div>'+
 '<label>亮度<input data-intensity type="range" min="40" max="180" step="1" aria-label="灯光亮度"><span></span></label>'+
 '<label>方向<input data-angle type="range" min="-180" max="180" step="1" aria-label="主光角度"><span></span></label>'+
 (hardware?'<label class="fittings"><input type="checkbox" checked>显示两侧金属锁扣</label>':'')+
 '<div class="luxFoot">'+(compare?'两版实体共用灯光，照片与热图保留原色。':'仅改变预览，打印尺寸和材质设置保持不变。')+'</div>';
 parent.append(pane);
 const one=s=>pane.querySelector(s),many=s=>[...pane.querySelectorAll(s)];
 const intensity=one('[data-intensity]'),angle=one('[data-angle]');
 const helper=one('.luxFoot'),tip=helper.textContent;
 function toggle(on){
  pane.hidden=!on;
  open.setAttribute('aria-expanded',String(on));
  if(on)for(const id of ['details','saveList']){const el=document.getElementById(id);if(el)el.hidden=true}
 }
 function update(persist=false){
  helper.textContent=state.light==='inspect'?'素面检查关闭壳体的预烘焙阴影，用中性灰显示曲面。拖动方向查看起伏。':tip;
  for(const btn of many('[data-paper]'))btn.setAttribute('aria-pressed',String(btn.dataset.paper===state.background));
  for(const btn of many('[data-light]'))btn.setAttribute('aria-pressed',String(btn.dataset.light===state.light));
  intensity.value=Math.round(state.intensity*100);intensity.nextElementSibling.textContent=intensity.value+'%';
  angle.value=state.angle;angle.nextElementSibling.textContent=state.angle+'°';
  const scenes=getScenes().filter(v=>v?.studio);
  if(!scenes.length)toggle(false);
  open.hidden=!scenes.length;
  for(const obj of scenes){
   obj.studio.apply(state);
   if(hardware)obj.showFittings(fittings)
  }
  if(persist)try{localStorage.setItem(store,JSON.stringify(state))}catch{}
 }
 open.onclick=()=>toggle(pane.hidden);
 one('[data-close]').onclick=()=>{toggle(false);open.focus()};
 one('[data-reset]').onclick=()=>{state={...initial};if(hardware){fittings=true;one(".fittings input").checked=true}update(true)};
 for(const el of many('[data-paper]'))el.onclick=()=>{state.background=el.dataset.paper;update(true)};
 for(const el of many('[data-light]'))el.onclick=()=>{state.light=el.dataset.light;update(true)};
 intensity.oninput=()=>{state.intensity=+intensity.value/100;update(true)};
 angle.oninput=()=>{state.angle=+angle.value;update(true)};
 if(hardware){
  const key=document.createElement('button'),box=one('.fittings input');
  key.type='button';key.id='lockSwitch';key.style.cssText='display:inline-flex;justify-content:center;align-items:center;border:0;border-radius:30px;padding:0 12px;background:#274b43;color:white;white-space:nowrap;min-height:36px;width:auto;cursor:pointer;font-size:13px;';key.title='显示或隐藏两侧金属锁扣';
  const label=()=>{key.textContent=box.checked?'隐藏锁扣':'显示锁扣';key.setAttribute('aria-pressed',String(box.checked))};
  label();menu.prepend(key);key.onclick=()=>box.click();
  box.onchange=e=>{fittings=e.target.checked;label();update()};
  one('[data-reset]').addEventListener('click',label);
  signal?.addEventListener('abort',()=>key.remove(),{once:true})
 }
 const events=new AbortController();
 document.addEventListener('pointerdown',e=>{if(!pane.hidden&&!pane.contains(e.target)&&!open.contains(e.target))toggle(false)},{capture:true,signal:events.signal});
 document.addEventListener('keydown',e=>{if(!pane.hidden&&e.key==='Escape'){toggle(false);open.focus()}},{signal:events.signal});
 const destroy=()=>{events.abort();pane.remove();open.remove()};
 signal?.addEventListener('abort',destroy,{once:true});
 update();window.lucide?.createIcons();
 return {update,destroy}
}
