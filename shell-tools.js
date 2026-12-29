import {Raycaster,Vector2} from 'three';
export function shellTools({live,signal,bottom,icon,notify,workshop,item,inspect,comparison}){
 const frame=bottom.closest('.viewer'),dock=bottom.querySelector('.dock'),$=id=>document.getElementById(id);
 const {camera,controls,canvas,model}=live;
 const src=model?'模型':'高斯';
 dock.insertAdjacentHTML('afterbegin',(model?'<button id="measure" title="点选两点测量" aria-label="测量">'+icon('ruler')+'<span>测量</span></button>':'')+'<button id="pure" title="纯享模式" aria-label="纯享">'+icon('maximize-2')+'<span>纯享</span></button><em></em>');
 frame.insertAdjacentHTML('beforeend','<button id="backTools" title="退出纯享 (Esc)">'+icon('minimize-2')+' 返回</button>');
 const pure=on=>{
  frame.classList.toggle('zlPure',on);
  if(on){$('details').hidden=true;$('saveList').hidden=true;$('lightingPanel')?.querySelector('[data-close]')?.click()}
 };
 $('pure').onclick=()=>pure(true);$('backTools').onclick=()=>pure(false);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){pure(false);toggle(false)}},{signal});
 signal.addEventListener('abort',()=>{pure(false);$('backTools')?.remove();$('rulerMarks')?.remove();frame.classList.remove('zlMeasuring')},{once:true});
 if(!model)return;
 const xyz=p=>p.toArray().map(x=>(x*1000).toFixed(2)).join(' / ');
 frame.insertAdjacentHTML('beforeend','<svg id="rulerMarks" aria-hidden="true"><line/><circle r="6"/><circle r="6"/><text/></svg>');
 bottom.insertAdjacentHTML('afterbegin','<div id="zlReadout" hidden><span aria-live="polite"></span><button title="清空测量点">清空</button><a href="'+workshop+'&tool=measure">详细测量 ↗</a></div>');
 const readout=$('zlReadout'),marks=$('rulerMarks'),ray=new Raycaster();
 let points=[],active=false,first=null,lastDist;
 const draw=()=>{
  if(!active)return;
  const box=canvas.getBoundingClientRect(),w=box.width,h=box.height;
  camera.updateMatrixWorld();
  const xy=points.map(a=>a.clone().project(camera)).map(p=>[(1+p.x)*w/2,(1-p.y)*h/2,p.z]);
  const line=marks.querySelector('line'),text=marks.querySelector('text');
  const pair=points.length===2&&xy.every(p=>Math.abs(p[2])<1);
  line.style.display=text.style.display=pair?'':'none';
  marks.querySelectorAll('circle').forEach((node,i)=>{
   const t=xy[i];node.style.display=t&&Math.abs(t[2])<1?'':'none';
   if(!t)return;
   node.setAttribute('cx',t[0]);node.setAttribute('cy',t[1]);
   line.setAttribute('x'+(i+1),t[0]);line.setAttribute('y'+(i+1),t[1]);
  });
  if(pair){
   text.textContent=lastDist;
   text.setAttribute('x',Math.min(w-50,Math.max(50,(xy[0][0]+xy[1][0])/2)));
   text.setAttribute('y',Math.min(h-20,Math.max(24,(xy[0][1]+xy[1][1])/2-10)));
  }
 };
 function read(){
  lastDist=points.length===2?(points[0].distanceTo(points[1])*1000).toFixed(2)+' mm':'';
  readout.firstChild.textContent=lastDist||(!points.length?'点选壳体上的第一点':'再点选第二点');
  readout.firstChild.title=points.map(xyz).join('\n');
  draw();
 }
 function toggle(on){
  if(!model)return;
  active=on;readout.hidden=!active;frame.classList.toggle('zlMeasuring',active);
  $('measure').classList.toggle('on',active);$('measure').setAttribute('aria-pressed',active);
  if(active){live.setMode('orbit');$('spin').classList.remove('on');read()}
 }
 const resume=new URLSearchParams(location.hash.split('?')[1]).get('tool')==='measure';
 $('measure').onclick=()=>{
  if(!active&&$('quality')?.value==='lite'){
   const previous=[...camera.position.toArray(),...controls.target.toArray()];
   const key='zl-ruler-'+item.id;
   frame.dataset.ruler=JSON.stringify({key,previous});
   $('quality').value='full';$('quality').dispatchEvent(new Event('change'));notify('测量已切换至高清网格');return;
  }
  toggle(!active);
 };
 if(frame.dataset.ruler){
  const state=JSON.parse(frame.dataset.ruler);delete frame.dataset.ruler;
  if(state.key==='zl-ruler-'+item.id&&$('quality')?.value!=='lite'){
   camera.position.fromArray(state.previous);controls.target.fromArray(state.previous,3);controls.update();live.refresh();toggle(true);
  }else notify('高清网格暂不可用，可进入打印工作台测量');
 }else if(resume&&$('quality')?.value!=='lite')toggle(true);
 readout.querySelector('button').onclick=()=>{points=[];read()};
 const held=new Set();
 canvas.addEventListener('pointerdown',e=>{held.add(e.pointerId);first=held.size===1&&e.button===0?[e.clientX,e.clientY]:null},{signal});
 canvas.addEventListener('pointercancel',e=>{held.delete(e.pointerId);first=null},{signal});
 canvas.addEventListener('pointerup',e=>{
  held.delete(e.pointerId);
  if(!active||frame.classList.contains('zlPure')||!first||Math.hypot(first[0]-e.clientX,first[1]-e.clientY)>5)return;
  const r=canvas.getBoundingClientRect();first=null;
  camera.updateMatrixWorld();model.updateMatrixWorld();
  ray.setFromCamera(new Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
  const hit=ray.intersectObject(model,true).find(q=>q.object.visible&&q.object.isMesh);
  if(!hit){notify('请选在壳面上，避开通风孔');return}
  if(points.length===2)points=[];
  if(!points.length||points[0].distanceTo(hit.point)>.00001)points.push(hit.point);
  read();
 },{signal});
 controls.addEventListener('change',draw);
 const observer=new ResizeObserver(draw);observer.observe(canvas);
 signal.addEventListener('abort',()=>{observer.disconnect();controls.removeEventListener('change',draw)},{once:true});
}
