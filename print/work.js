import {setupSplit} from './splitPanel.js?v=63';
let splitLab;
import {profiles,materialPanel,costingLines} from './materials.js?v=59';
import {mountControls} from './mounts.js?v=59';
import {createViewport} from './viewport.js?v=59';
import {orient,layerZ,loadMesh} from './geometry.js';
import {slice,draw,svg} from './slicer.js';
import {zip} from './export.js';
const $=id=>document.getElementById(id), val=id=>$(id).value, set=(id,v)=>$(id).value=v, put=(id,v)=>$(id).textContent=v,
 sel=id=>$(id).selectedOptions[0].textContent, check=(id,v)=>$(id).checked=v;
const all=s=>[...document.querySelectorAll(s)], num=(x,n=2)=>Number(x.toFixed(n)), line=(x,n=2)=>x.map(t=>t.toFixed(n)).join(' × '),
 txt=(kvs)=>kvs.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join(''),clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const params=new URLSearchParams(location.search);
const opts={
 fdm:{printers:[['常规桌面机',[220,220,250]],['Bambu Lab A1',[256,256,256]],['180 小型机',[180,180,180]],['200 方仓',[200,200,200]],['235 桌面机',[235,235,250]],['Creality K2 Pro',[300,300,300]],['Creality K2 Plus',[350,350,350]],['自定义空间',[300,300,350]]]},
 resin:{printers:[['Saturn 4 Ultra 16K',[211.68,118.37,220]],['Formlabs Form 4L',[353,196,350]],['PILOT 450',[450,450,400]],['自定义空间',[320,250,350]]]}
};
let viewer,items,part,series,spec,mesh,xyz,ext,head=59,scale=1,measuring=false,range={distance:null},active='sizing',size,rot,layerHeight=.2,N=1,mark=1,margin=3,allowed=false,box=false,tabSlice=false,selection=0,worker=null,syncId=0,timer,ready=false;
const degs=['rx','ry','rz'],axes=['px','py','pz'];
let costing;
const steps={sizing:'核对头围',mounts:'核对锁扣',materials:'估算用料',layers:'检查空间',out:'保存打印件'};
const workflowKey='hoyo.workbench.interface.v1';
function progressStep(){
 const n=Object.keys(steps).indexOf(active)+1;
 put('stepHint',(document.body.dataset.ux==='simple'?n+' / 5　':'')+steps[active])
}
function setWorkflow(mode,persist=false){
 document.body.dataset.ux=mode;
 for(const b of all('[data-ux]'))if(b!==document.body)b.setAttribute('aria-pressed',String(b.dataset.ux===mode));
 progressStep();
 if(persist)try{localStorage.setItem(workflowKey,mode)}catch{}
 if(active==='layers')renderLayer();
}
function workflow(){
 let ux='simple';
 try{if(localStorage.getItem(workflowKey)==='pro')ux='pro'}catch{}
 if(params.get('ui')==='pro'||params.get('ui')==='simple')ux=params.get('ui');
 setWorkflow(ux);
 for(const b of all('button[data-ux]'))b.onclick=()=>setWorkflow(b.dataset.ux,true);
 for(const b of all('[data-advanced]'))b.onclick=()=>setWorkflow('pro',true);
}

function toast(s){clearTimeout(timer);put('toast',s);$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4600)}
function read(id,round=false){
 let e=$(id),v=Number(e.value);if(!isFinite(v)||!e.value)v=+e.min;v=clamp(v,+e.min,+e.max);if(round)v=Math.round(v);e.value=num(v,5);return v
}
// The engraved full shells share the v2 trial strips and mount references.
const engraved={
 v3:{label:'v2.0',pair:['v16','v20']},
 v4:{label:'v2.1',pair:['v20','v21']},
 v5:{label:'v2.2',pair:['v21','v22']},
 v6:{label:'v2.4',pair:['v23','v24']},
 v7:{label:'v2.5',pair:['v24','v25']},
 v8:{label:'v2.6',pair:['v25','v26']}
};
function fromBare(){return series==='v5'&&params.get('origin')==='v23'}
function label(){
 if(fromBare())return 'v2.3';
 if(engraved[series])return engraved[series].label;
 if(series==='v2')return part==='balance'?'v1.8':part==='light'?'v1.7':'v1.6';
 return part==='light'?'v1.4':['mark','strip'].includes(part)?'v1.3':'v1.2'
}
function compareLink(){
 // Comparison maps cover full slotted shells. Trial strips use their parent series.
 const [a,b]=fromBare()?['v22','v23']:engraved[series]?engraved[series].pair:series==='v2'?['v16',part==='light'?'v17':'v18']:['v12',part==='light'?'v14':'v16'];
 const offline=location.protocol==='file:'||!!globalThis.hoyoParts;
 const base=offline?'https://deeps-touch.github.io/splat-atlas/':'../';
 const version=v=>v.slice(0,2)+'.'+v.slice(2);
 const link=$('compare');
 link.href=base+'compare/?a='+a+'&b='+b;
 link.title='在线对比整壳 '+version(a)+' 与 '+version(b)+(offline?'（需联网）':'');
 link.setAttribute('aria-label',link.title+'，新标签页打开')
}
let fixture,calibration,geometryPlan,geometryKey='',driller=null,drillTimer=0,pending=false,requested='',epoch=0,changedSeatView=false;
const meshCache=new Map();
function baseMesh(key){
 if(!meshCache.has(key)){
  const task=loadMesh(items[key]||calibration.blanks[key]).catch(e=>{meshCache.delete(key);throw e});
  meshCache.set(key,task);
  if(meshCache.size>3)meshCache.delete(meshCache.keys().next().value)
 }
 return meshCache.get(key)
}
function showSeat(k){
 if(!ready||pending)return;
 const seat=calibration.sides[k],m=seat.matrix;
 const p=geometryPlan?.sides?.[k];
 viewer?.seatMarks?.(geometryPlan?.cuts?.slice(k==='A'?0:2,k==='A'?2:4));
 const center=m.map(row=>row[3]+((p?.alongMm||0)*row[0]+(p?.dyMm||0)*row[1])/scale);
 viewer?.focusSeat?.(center,m.map(row=>row[2]));
 changedSeatView=true
}
function resetJobs(){
 clearTimeout(drillTimer);driller?.terminate();driller=null;epoch++;requested='';
 if(worker)stopJob()
}
function pendingState(v,why=''){
 pending=v;
 for(const k of ['mf','stl','all','auto','ticket','sheet','pick','ruler','applyDistance'])$(k).disabled=v||!!worker;
 if(v){
  viewer?.clearSeats?.();
  $('busy').hidden=false;put('busy',why);$('cross').hidden=true;
  viewer?.setCut(null);put('warning',why);
  costing?.pending();$('summary').replaceChildren();$('fitData').replaceChildren();put('hardware',why);put('volume','—');
  cancelAnimationFrame(syncId)
 }else $('busy').hidden=true
}
function ticketSpecs(g){
 if(!g?.enabled)return ['双锁座　留实，未开孔'];
 const size=mm=>num(mm,4)+' mm';
 return ['装配孔　'+(g.shape==='circle'?'圆孔':'长圆槽')+'　总长 '+size(g.lengthMm)+'　孔宽 '+size(g.widthMm),
 '孔尺寸 / 孔距 / 中心离边　'+['holeMode','pitchMode','edgeMode'].map(k=>g.options[k]==='scale'?'随头围':'固定毫米').join(' / '),
 ...['A','B'].map(k=>{const item=g.sides[k];return k+' 侧　孔距 '+size(item.pitchMm)+'　中线离边 '+size(item.edgeMm)+'　沿边偏移 '+size(item.alongMm)+'　双孔各自离边 '+item.rimAtCentersMm.map(size).join(' / ')}),
 '尺寸已包含补偿。中心离边以各侧锁座中厚剖面为准，沿边正向指向字牌。']
}
function inputPlan(){
 if(!ready)return;
 if(worker)stopJob();
 let plan;
 try{plan=fixture.evaluate(series,part,head)}
 catch(e){resetJobs();pendingState(true,'装配孔超出范围，请在「装配孔」页调整。');$('holeStatus').textContent='需要修正';put('hardware',e.message);put('warning',e.message);return}
 const key=plan.original?plan.source:plan.enabled?JSON.stringify([plan.blank,...plan.cuts]):plan.blank;
 if(geometryKey===key){
  resetJobs();geometryPlan=plan;pendingState(false);fixture.notify(plan.enabled?'四个安装孔已就绪。':'保留实心锁座，不开孔。');
  updateShape();if(active==='mounts')showSeat(fixture.side());return
 }
 if(requested===key)return;
 resetJobs();const ver=epoch;requested=key;
 const source=plan.original?plan.source:plan.blank;
 const rebuilding=plan.enabled&&!plan.original;
 pendingState(true,rebuilding?'正在更新四个装配孔…':'正在切换网格…');fixture.notify('正在按孔位重建实体…');
 const failed=err=>{
  if(epoch!==ver)return;
  resetJobs();pendingState(true,'未能生成装配孔，请调整或重试。');fixture.notify(err.message,true);
  put('warning','装配孔重建失败，暂不能导出。请回到装配孔页重试。');
  $('holeStatus').textContent='需重试';console.warn(err.message)
 };
 const apply=data=>{
  if(epoch!==ver)return;
  driller?.terminate();driller=null;requested='';
  const ref=items[source]||calibration.blanks[source];
  spec={...ref,cm3:data.cm3??ref.cm3};mesh={P:data.P,I:data.I};xyz=new Float64Array(mesh.P.length);
  geometryKey=key;geometryPlan=fixture.current();
  if(measuring)toggle(false);
  viewer?.replaceForHoles?.(mesh.P,mesh.I,calibration.sides);
  pendingState(false);updateShape();fixture.notify(plan.enabled?'四个安装孔已就绪。':'保留实心锁座，不开孔。');
  if(active==='mounts')showSeat(fixture.side())
 };
 drillTimer=setTimeout(async()=>{
  try{
   const base=await baseMesh(source);if(epoch!==ver)return;
   if(!rebuilding){apply(base);return}
   driller=new Worker('./drillWorker.js',{type:'module'});
   driller.onerror=e=>failed(new Error(e.message||'开孔线程出现错误，请重试'));
   driller.onmessage=({data})=>{if(data.error)failed(new Error(data.error));else apply(data)};
   driller.postMessage({mesh:base,cuts:plan.cuts,cm3:(items[source]||calibration.blanks[source]).cm3})
  }catch(e){failed(e)}
 },rebuilding?240:0)
}
function assemblyRows(g){
 if(!g?.enabled)return [['装配孔','两侧留实']];
 return [[g.shape==='circle'?'圆孔直径':'槽总长 × 宽',(g.shape==='circle'?g.widthMm.toFixed(2):line([g.lengthMm,g.widthMm]))+' mm'],
 ['孔距 A / B',[g.sides.A,g.sides.B].map(x=>x.pitchMm.toFixed(2)).join(' / ')+' mm'],
 ['中心离边 A / B',[g.sides.A,g.sides.B].map(x=>x.edgeMm.toFixed(2)).join(' / ')+' mm']]
}
function name(){
 const g=geometryPlan;
 const detail=g?.enabled?'_'+g.shape+'_'+num(g.lengthMm,4)+'x'+num(g.widthMm,4):'_blank';
 return 'Hoyo_'+label()+'_'+part+'_'+num(head,4)+'cm'+detail
}
function finish(){viewer?.setFinish?.({enabled:$('texture').checked,color:val('pigment'),layerHeight,mode:val('mode')})}
function info(){
 const fdm=val('mode')==='fdm';
 return {workflow:document.body.dataset.ux,budget:costing.estimate(spec.cm3*scale**3),appearance:{color:val('pigment'),simulate:$('texture').checked},title:name(),part,version:label(),partName:sel('part'),assembly:geometryPlan,baseCircumferenceCm:59,targetCm:head,scale,unit:'mm',rotate:rot,rotationOrder:'X,Y,Z',origin:'XY bed centre, Z minimum',extents:ext,size,margin,clearanceOK:allowed,mode:val('mode'),material:sel('material'),printer:sel('printer'),density:+val('density'),layerHeight,layers:N,layer:mark,nozzle:fdm?+val('nozzle'):null,walls:fdm?+val('walls'):null,infill:fdm?+val('infill'):null,referenceVolumeCC:spec.cm3*scale**3,measurement:range.distance!=null?range:null,sourceSTL_SHA256:spec.stl,fitNote:'头围按原前后壳合戴59厘米换算。头围换算改变两锁座跨度、壁厚和前壳接口。孔位按各侧锁座计算，尚未实物试配。'}
}
function tab(k){
 const changed=k!==active;
 if(changed&&k==='layers'){box=true;tabSlice=true;check('cut',true)}
 if(changed&&active==='layers'){tabSlice=false;box=false}
 active=k;costing.move(k);progressStep();for(const b of all('[data-tab]')){const on=b.dataset.tab===k;b.setAttribute('aria-selected',on);$(b.dataset.tab).hidden=!on}
 $('controls').scrollTop=0;if(matchMedia('(max-width:820px)').matches)window.scrollTo({top:0,behavior:'instant'});
 if(k!=='sizing')toggle(false);
 if(k!=='mounts')viewer?.clearSeats?.();
 if(ready&&!pending){
  toggleBox(box);renderLayer();summarize();
  if(k==='mounts')showSeat(fixture.side());
  else if(changedSeatView){changedSeatView=false;viewer?.view('iso')}
 }
}
function toggleBox(v){box=v;$('box').setAttribute('aria-pressed',v);if(size)viewer?.setPrinter(size,box)}
function onMeasure(m){
 range=m;const done=m.distance!=null;
 $('distanceRow').hidden=!done;
 if(done){
  put('distance',m.distance.toFixed(2)+' mm');
  put('deltas',['X','Y','Z'].map((v,i)=>v+' '+Math.abs(m.b[i]-m.a[i]).toFixed(2)).join('　')+' mm');
  if(document.activeElement!==$('goal'))$('goal').placeholder='目标 mm';
 }
 $('measureHint').hidden=!measuring;
 put('measureHint',!m.a?'轻点模型，选取起点 A':!done?'请选取终点 B':'再点一下，重新选择起点');
 if(ready&&active==='out')summarize()
}
function toggle(v){
 measuring=!!v;viewer?.measure(measuring);
 for(const k of ['ruler','pick'])$(k).setAttribute('aria-pressed',measuring);
 $('orbit').setAttribute('aria-pressed',!measuring);$('pick').querySelector('span').textContent=measuring?'退出测量，保留标注':'在模型上选两点';
 onMeasure(range);
}
function pick(){if(!ready||pending)return;tab('sizing');toggle(!measuring);if(measuring)check('cut',false)}
function headChange(h,strict=false){
 if(!isFinite(h)||h<20||h>120){if(strict){set('head',num(head,4));set('scale',num(scale*100,5));toast('请输入 20 至 120 cm 之间的头围')}return}
 head=h;scale=head/59;
 if(document.activeElement!==$('head')||strict)set('head',num(head,5));
 if(document.activeElement!==$('scale')||strict)set('scale',num(scale*100,5));
 set('headRange',head);for(const b of all('[data-head]'))b.classList.toggle('active',Math.abs(+b.dataset.head-head)<.00001);
 if(ready)inputPlan()
}
function updateShape(){
 if(!ready||pending)return;
 rot=degs.map(id=>read(id));ext=orient(mesh.P,scale,rot,xyz);
 costing.geometry(xyz,mesh.I,JSON.stringify([geometryKey,scale,rot]));
 viewer?.setTransform(scale,...rot);
 put('size',line(ext,1));put('volume',(spec.cm3*scale**3).toFixed(1)+' cm³');put('headHud',num(head,4)+' cm');put('version',label()+' · 尺寸 mm');
 const g=geometryPlan,solid=!g?.enabled;
 const shape=solid?'锁座留实':g.shape==='circle'?'四圆孔':'四槽';
 for(const option of $('part').options){
  if(!option.dataset.orig)option.dataset.orig=option.textContent;
  option.textContent=option.dataset.orig.replace('四槽',option.selected?shape:'四槽')
 }
 const [panel,rib]=({v6:[2,3.6],v7:[2.38,4.25],v8:[2.14,5.4]})[series]||[3.5,5.5];
 let pairs=[['双锁基准跨度',(218.87*scale).toFixed(2)+' mm'],['参考壁厚 / 主筋',(panel*scale).toFixed(2)+' / '+(rib*scale).toFixed(2)+' mm']];
 if(part==='light'||part==='balance')pairs.push(['面板名义薄区',((part==='balance'?3.30:3.15)*scale).toFixed(2)+' mm']);
 if(!solid)pairs.push(...assemblyRows(g));
 $('fitData').innerHTML=txt(pairs);
 put('hardware',(solid?'锁座留实，请对照原件转印孔位。':'孔位按各侧锁座独立计算。原件孔位被五金遮挡，建议先用留实条转印。')+(engraved[series]?' 此版与复核版共用试条。':' 请用同版试条。')+(Math.abs(scale-1)>1e-6?' 改头围后，两侧锁座跨度和前脸接口会变化。':''));
 updateMachine();layers(true)
}
function updateMachine(){
 size=axes.map(id=>read(id));margin=read('margin');
 if(margin*2>=Math.min(...size)){margin=0;set('margin',0);toast('余量超过可用空间，已重置为 0 mm')}
 if(!ready||pending)return;
 const spare=size.map((v,i)=>v-ext[i]-2*margin);allowed=Math.min(...spare)>=-1e-7;
 put('fits',allowed?'当前角度可放入。预留后 X / Y / Z 各余 '+spare.map(x=>num(x,1)).join(' / ')+' mm。':'按当前余量，'+spare.map((v,i)=>v<0?'XYZ'[i]+' 轴缺 '+(-v).toFixed(1)+' mm':'').filter(Boolean).join('，')+'。可换方向或更大机型。');
 $('fits').classList.toggle('good',allowed);put('fitLabel',allowed?'空间足够 · 支撑另计':'当前摆放超限');$('fitLabel').classList.toggle('bad',!allowed);
 toggleBox(box);summarize()
}
function summarize(){
 if(!ready||pending)return;
 const vol=spec.cm3*scale**3,t=costing.estimate(vol);put('densityEcho',val('density'));
 $('summary').innerHTML=txt([['版本',label()],['零件',sel('part')],['头围',num(head,4)+' cm'],['壳体比例',num(scale*100,4)+'%'],...assemblyRows(geometryPlan),['尺寸 mm',line(ext,2)],['净体积',vol.toFixed(2)+' cm³'],['实心等效 · 单件',t.solidG.toFixed(1)+' g'],...costing.drawCost(t),['机型',sel('printer')],['材料',sel('material')],['层高与层数',num(layerHeight,4)+' mm · '+N+' 层'],...(range.distance!=null?[['选点距离',range.distance.toFixed(2)+' mm']]:[])]);
 $('warning').classList.toggle('good',allowed&&scale===1);put('warning',(allowed?'已满足设定余量，需另核支撑。':'当前摆放超出设定空间。可导出实体换机排版，切层需先调好空间。')+(engraved[series]?'请先试印复核版试条。':'请先试印同版试条。')+'模型估重不含支撑。材料费按材料页设置试算。');
}
function layers(reframe=false){
 if(!ready||pending)return;
 const prior=mark/N;
 layerHeight=read('lh');finish();N=Math.max(1,Math.ceil(ext[2]/layerHeight-1e-9));
 for(const id of ['scrub','layer','from','to'])$(id).max=N;
 if(reframe){mark=clamp(Math.round(N*(isFinite(prior)&&prior<=1?prior:.50)),1,N);set('from',1);set('to',N)}
 mark=clamp(mark,1,N);put('total',N);set('scrub',mark);set('layer',mark);
 put('layerZ','Z '+layerZ(mark,layerHeight,ext[2]).toFixed(3)+' mm');
 const fdm=val('mode')==='fdm';for(const id of ['nozzle','density','walls','infill'])read(id,['walls','infill'].includes(id));
 put('quality',fdm?(layerHeight>+val('nozzle')*.8?'层高相对喷嘴偏大，请在切片器确认可用范围。':'预览显示交替斜线填充和墙带。'):'树脂预览按实心区域截取。请单独核对悬岛、排液与剥离。');
 summarize();renderLayer()
}
function renderLayer(){
 cancelAnimationFrame(syncId);const open=ready&&!pending&&active==='layers'&&tabSlice;
 $('cross').hidden=!open;if(!open){viewer?.setCut(null);$('cross').classList.remove('large');return}
 syncId=requestAnimationFrame(()=>{
  let z=layerZ(mark,layerHeight,ext[2]);viewer?.setCut(z);
  try{const result=slice(xyz,mesh.I,z);const actual=info();actual.size=size.map((v,i)=>Math.max(v,ext[i]+2));if(actual.mode==='fdm')actual.nozzle=actual.budget.lineMM;draw($('canvas'),result,actual);put('area',result.area.toFixed(1)+' mm²　·　'+result.paths.length+' 条轮廓'+(result.open?'　有开线':''))}
  catch(err){put('area','截面不可用，请重选层号');console.error(err)}
 })
}
function printers(){
 const m=opts[val('mode')];
 $('material').innerHTML=profiles[val('mode')].map((r,i)=>'<option value="'+i+'">'+r.name+'</option>').join('');
 $('printer').innerHTML=m.printers.map((r,i)=>'<option value="'+i+'">'+r[0]+'</option>').join('');
 set('printer',val('mode')==='fdm'?1:0);$('resin').hidden=val('mode')==='fdm';$('fdm').hidden=!$('resin').hidden;machine();material()
}
function machine(){const a=opts[val('mode')].printers[+val('printer')][1];axes.forEach((id,i)=>set(id,a[i]));updateMachine();renderLayer()}
function material(resetCost=true){costing.select(resetCost);layers(true)}
async function changePart(){
 resetJobs();geometryPlan=null;geometryKey='';pendingState(true,'正在切换零件…');
 const id=++selection;ready=false;series=val('series');
 const requested=val('part');
 const design=series==='v6'?'超轻版':series==='v7'?'锋翼':series==='v8'?'锋翼R':'原厚裸壳';
 const optBack=$('part').querySelector('option[value="back"]');
 optBack.dataset.orig=optBack.textContent=design+' · 四槽';
 for(const opt of $('part').options)opt.hidden=opt.disabled=!items[series+'-'+opt.value];
 if(!items[series+'-'+requested]){
  set('part','back');
  if(engraved[series]){
   if(id>1||params.has('part'))toast('已选择'+design+'，可在装配孔页设置孔型')
  }else toast('当前版本没有均衡减薄壳，已切换至原厚四槽壳')
 }
 $('goTrial').lastChild.textContent=engraved[series]?'试印复核版留实条':'先试印留实条';
 part=val('part');splitLab?.refresh(series==='v8'&&part==='back');spec=items[series+'-'+part];compareLink();
 $('busy').hidden=false;put('busy','载入 '+(spec.bytes/1048576).toFixed(1)+' MB 打印网格…');
 try{
  const data=await baseMesh(series+"-"+part);if(id!==selection)return;
  mesh=data;xyz=new Float64Array(mesh.P.length);viewer?.clear();toggle(false);$('distanceRow').hidden=true;set('goal','');
  viewer?.setMesh(mesh.P,mesh.I);mark=1;N=2;ready=true;geometryKey=series+'-'+part;viewer?.view('iso');inputPlan();
  const a=new URL(location.href);a.searchParams.set('part',part);a.searchParams.set('series',series);history.replaceState(null,'',a);
  $('back').href='../#work/hoyo-backshell-v'+label().slice(1).replace('.','')
 }catch(err){if(id===selection){put('busy',err.message+' · 请刷新重试');console.error(err)}}
}
function save(file,n){
 const a=document.createElement('a'),u=URL.createObjectURL(file);a.download=n;a.href=u;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),120000);
}
function stopJob(){
 worker?.terminate();worker=null;
 $('workProgress').hidden=true;$('auto').disabled=false;$('auto').lastChild.textContent='搜索摆放角度';
 for(const id of ['mf','stl','all'])$(id).disabled=false
}
function job(op){
 if(!ready||pending||worker){toast(ready?'当前任务正在进行':'请稍候，正在载入模型');return}
 const q=info(),title=name(),auto=op==='auto',from=read('from',true),to=read('to',true);
 if(op==='all'&&(!allowed||from>to)){toast(!allowed?'请先在摆放页匹配成形空间':'起始层不能大于结束层');return}
 if(op==='all'&&to-from>11999){toast('请按每包最多 12,000 层分段导出');return}
 worker=new Worker('./worker.js',{type:'module'});
 for(const id of ['mf','stl','all','auto'])$(id).disabled=true;
 $('workProgress').hidden=auto;$('pct').removeAttribute('value');if(auto)$('auto').lastChild.textContent='搜索中…';
 worker.onmessage=e=>{
  const {error,angles,progress,file}=e.data;
  if(progress!=null){$('pct').value=progress;return}
  stopJob();if(error){toast(error);return}
  if(angles){
   degs.forEach((k,i)=>set(k,angles[i]));updateShape();viewer?.view('iso');
   toast(allowed?'找到可容纳的角度，请核对支撑和朝向':'本次搜索未找到可用姿态，建议扩大成形空间');return
  }
  save(file,title+(op==='all'?'_layers_'+from+'-'+to+'.zip':op==='mf'?'.3mf':'.stl'));toast('已生成文件，请查看浏览器下载')
 };
 worker.onerror=e=>{stopJob();toast('导出失败，请重试或缩小切层范围');console.error(e.message)};
 worker.postMessage({op,title,q,from,to,P:auto?mesh.P:xyz,I:auto?null:mesh.I})
}
async function ticket(){
 if(!ready||pending)return;const q=info();
 let t=['河妖后壳　打印工单',q.title,'','零件　'+q.partName,'合戴头围参考　'+num(head,5)+' cm　/　基准 59 cm','已烘焙缩放　'+num(scale*100,5)+'%　导入请保留 100%','实际尺寸 mm　'+line(ext,3),'摆放角 X / Y / Z　'+rot.join(' / ')+'°　已应用，无需再次旋转','锁座中心参考跨度　'+(218.87*scale).toFixed(2)+' mm',...ticketSpecs(geometryPlan),'材料试算　'+q.material,...costingLines(q.budget),'设备空间 mm　'+line(size)+'　每侧余量 '+margin+' mm',allowed?'空间检查通过，支撑另计':'警告　此机型在当前摆放与预留量下不合适','层高　'+layerHeight+' mm　合计 '+N+' 层',q.mode==='fdm'?'FDM 建议　喷嘴 '+q.nozzle+' mm　墙数 '+q.walls+'　填充 '+q.infill+'%':'树脂　请在实际机型中复核曝光、支撑、排液和后固化。','净体积　'+q.referenceVolumeCC.toFixed(2)+' cm³　无支撑、耗损与填充修正',q.measurement?'选点弦长　'+q.measurement.distance.toFixed(3)+' mm':'',q.fitNote,engraved[series]?'先印同一比例的复核版留实试条，复测后再打印当前整壳。':'先印同版留实试条，复测后再开孔及打印整壳。','样件记录　设备____  材料____  养护时长____  轴距____  孔距 A/B____  翘曲____','前脸同时贴合____  自然开合____  日期____'].join('\r\n');
 save(await zip([{name:'job.txt',data:'\uFEFF'+t},{name:'settings.json',data:JSON.stringify(q,null,2)}]),q.title+'_job.zip')
}
async function main(){
 window.lucide?.createIcons();
 try{viewer=createViewport($('render'),{onMeasure,onError:e=>toast(e.message)})}catch(err){toast('3D 视窗需要 WebGL，仍可换算尺寸和导出。')}
 items=await(await fetch('models/parts.json?v=59')).json();
 calibration=await(await fetch('models/holes.json?v=59')).json();
 costing=materialPanel({refresh:draw=>{summarize();if(draw)renderLayer()},changeMaterial:material});
 workflow();
 fixture=mountControls(calibration,{changed:inputPlan,view:showSeat,choose:(s,p)=>{set('series',s);set('part',p);changePart()}});
 const next=$('mounts').querySelector('[data-go="layers"]');
 if(next){next.dataset.go='materials';next.textContent='选择材料与估算用量 →'}
 $('mounts').insertAdjacentHTML('afterbegin','<p class="simpleOnly simpleIntro">没有量过五金时先印留实条。已有尺寸可选槽孔或圆孔，按实测调整。</p>');
 $('mounts').insertAdjacentHTML('beforeend','<button class="simpleOnly link unlock" data-advanced>专业模式可调补偿和单侧偏移 →</button>');
 for(const key of Object.keys(engraved)){
  const option=$('series').querySelector('option[value="'+key+'"]');
  option.hidden=option.disabled=!items[key+'-back']||!calibration.blanks[calibration.sourceToBlank[key+'-back']]
 }
 for(const id of ['part','series']){if([...$(id).options].some(o=>!o.disabled&&o.value===params.get(id)))set(id,params.get(id));$(id).onchange=changePart}
 $('head').oninput=()=>headChange(+val('head'));$('head').onchange=()=>headChange(+val('head'),true);
 $('headRange').oninput=()=>headChange(+val('headRange'),true);$('scale').onchange=()=>headChange(+val('scale')*.59,true);
 $('minus').onclick=()=>headChange(num(head-.1,5),true);$('plus').onclick=()=>headChange(num(head+.1,5),true);$('reset').onclick=()=>headChange(59,true);
 for(const b of all('[data-head]'))b.onclick=()=>headChange(+b.dataset.head,true);
 for(const b of all('[data-view]'))b.onclick=()=>{viewer?.view(b.dataset.view);for(const q of all('[data-view]'))q.classList.toggle('active',q===b)};
 $('fit').onclick=()=>viewer?.view('fit');$('box').onclick=()=>toggleBox(!box);
 $('pick').onclick=$('ruler').onclick=pick;$('orbit').onclick=()=>toggle(false);$('clear').onclick=()=>{viewer?.clear();onMeasure({a:null,b:null,distance:null});set('goal','')};
 $('applyDistance').onclick=()=>{const t=+val('goal');if(!(range.distance>1e-5&&t>0)){toast('请先选取两个不同的点，并输入目标距离');return}let h=head*t/range.distance;headChange(h,true);if(h>=20&&h<=120){toast('已调整壳体比例，请复核锁座和前脸接口');set('goal','')}};
 for(const b of all('[data-tab],[data-go]'))b.onclick=()=>tab(b.dataset.tab||b.dataset.go);
 $('texture').onchange=finish;$('pigment').oninput=()=>{check('texture',true);finish()};
 $('mode').onchange=printers;$('printer').onchange=machine;$('material').onchange=()=>material();
 for(const id of axes)$(id).onchange=()=>{set('printer',opts[val('mode')].printers.length-1);updateMachine();renderLayer()};
 for(const id of degs)$(id).onchange=updateShape;
 $('zero').onclick=()=>{degs.forEach(id=>set(id,0));updateShape()};$('margin').onchange=updateMachine;
 for(const id of ['lh','density','nozzle','walls','infill'])$(id).onchange=()=>layers(id==='lh');
 $('scrub').oninput=$('layer').onchange=e=>{mark=read(e.target.id,true);tabSlice=true;check('cut',true);layers()};
 $('cut').onchange=()=>{tabSlice=$('cut').checked;renderLayer()};
 $('fullSlice').onclick=()=>$('cross').classList.toggle('large');
 $('guide').onclick=()=>$('help').showModal();$('close').onclick=()=>$('help').close();
 $('exportTop').onclick=()=>tab('out');$('goTrial').onclick=async()=>{
  if(engraved[series]){set('series',calibration.reference[series]);toast('已切换至配套的复核版留实试条')}
  set('part','mark');await changePart();tab('sizing')
 };
 for(const op of ['stl','mf','auto','all'])$(op).onclick=()=>job(op);
 $('cancel').onclick=stopJob;$('ticket').onclick=ticket;
 $('sheet').onclick=()=>{if(!ready||pending)return;if(!allowed){toast('为防截面裁切，请先匹配打印空间');return}
  const sl=slice(xyz,mesh.I,layerZ(mark,layerHeight,ext[2]));
  if(sl.open){toast('检测到开线，请核对当前层');return}
  save(new Blob([svg(sl,info())],{type:'image/svg+xml'}),name()+'_layer_'+mark+'.svg')};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&measuring)toggle(false)});
 printers();headChange(Number(params.get('cm'))>=20&&Number(params.get('cm'))<=120?Number(params.get('cm')):59,true);
 splitLab=setupSplit({
  snapshot:()=>{
   const ok=ready&&!pending&&!!geometryPlan&&!worker;
   return {ready:ok,supported:series==='v8'&&part==='back',mesh,scale,size,margin,
    volume:(spec?.cm3||0)*1000,mount:geometryPlan?.enabled?(geometryPlan.shape==='circle'?'四圆孔':'四槽'):'留实锁座',
    settings:ok?{version:label(),headCm:head,assembly:geometryPlan,baseSTL:spec.stl,material:sel('material'),layerHeight,mode:val('mode')}:null}
  },
  setBed:(bed,gap)=>{
   const group=opts[val('mode')].printers,i=group.findIndex(q=>q[1].every((x,j)=>x===bed[j]));
   set('printer',i<0?group.length-1:i);axes.forEach((id,j)=>set(id,bed[j]));set('margin',gap);updateMachine();renderLayer()
  },
  switchTo:async()=>{
   if(!items['v8-back'])return toast('请刷新以载入锋翼R');
   if(geometryPlan?.enabled===false||['solid','mark'].includes(val('part')))set('cutShape','blank');
   set('series','v8');set('part','back');await changePart();tab('sizing');
   let attempts=0;const tick=setInterval(()=>{if(++attempts>300||ready&&!pending&&series==='v8'){clearInterval(tick);if(ready&&!pending&&series==='v8')$('openSplit0').click()}},100)
  },save,toast
 });
 await changePart();if(Object.hasOwn(steps,params.get('tab')))tab(params.get('tab'))
}
main().catch(e=>{console.error(e);put('busy','工作台加载失败，请刷新检查网络。')});
