// Product-specific density examples. Preset layer, wall and fill values are
// editable project assumptions, not manufacturer-qualified print profiles.
const polymer='https://wiki.polymaker.com/polymaker-products/polymaker-filaments/technical-data-at-a-glance';
const photo='https://formlabs.com/support/Density-of-selected-Formlabs-SLA-resins/?language=zh_CN';
function spool(name,density,use,layer=.2,walls=3,infill=15){
 return {name,density,use,layer,walls,infill,source:polymer}
}
function bottle(name,density,liquid,use,layer=.05){
 return {name,density,liquid,use,layer,source:photo}
}
export const profiles={
 fdm:[
  spool('PolyLite PLA',1.17,'先用留实试条核对两端位置。常规试样可从 0.20 mm 层高开始。'),
  spool('PolyLite PETG',1.25,'适合试配候选。先核对孔距，再检查拉丝和槽口余量。',.20,3,20),
  spool('PolyLite PLA · 细节',1.17,'用较低层高核对铭牌细线，实际可读性还取决于喷嘴线宽。',.12,4,18),
  spool('PolyLite PLA Pro',1.23,'用于对照试样。先用小件复测锁座边缘。',.16,4,20),
  spool('PolyLite ABS',1.04,'用于收缩对照。先核对设备与材料要求，再复测冷却后的跨度。',.2,4,20),
  spool('Polymaker ASA',1.13,'更换材料时先做同向试条，确认翘曲和收缩。',.2,4,20),
  spool('PolyLite PC',1.19,'先核对设备支持和厂商工艺，再做局部试件。',.2,4,20),
  spool('PolyFlex TPU95',1.22,'柔性件可作接触检查，不能代替硬壳锁扣配合验证。',.2,3,18),
  spool('Fiberon PA6-GF25',1.20,'玻纤材料需先核对喷嘴与设备要求，再做试片。',.2,4,20),
  spool('Fiberon PA12-CF10',1.06,'碳纤材料需先核对喷嘴与设备要求。建议实测本批试条。',.2,4,20),
  {name:'自定义线材',custom:true,use:'请按所用线材的数据表填写密度。层高和填充继承当前设置。'}
 ],
 resin:[
  bottle('Grey Resin V5',1.21,1.11,'灰色样件可用于核对字形和边界。请按实际设备与树脂选择曝光配置。'),
  bottle('Tough 2000 V1',1.20,1.12,'试装候选。按本批后固化规程完成试条，再观察锁座配合。'),
  bottle('Grey Resin V4 · 细节',1.14,1.08,'字牌试样可用较低层高。请先核对机器是否支持该档位。',.03),
  bottle('Clear Resin V4',1.17,1.08,'透明料请另行核对曝光与固化条件。'),
  bottle('Durable Resin V2',1.13,1.06,'先用同方向、同后固化流程的试条核对变形。'),
  bottle('Rigid 4K V1',1.33,1.25,'先核对设备和材料资料，复测细槽及薄边。'),
  bottle('Rigid 10K',1.70,1.60,'高密度材料。建议核对成品自重和试样尺寸。'),
  {name:'自定义树脂',custom:true,use:'填写后固化密度和树脂液体密度。若只有切片器液量，可直接据此计费。'}
 ]
};

// Sum projections once per transformed mesh. Areas in mm². A sloping facet
// contributes both a side band and a horizontal skin; junction overlap is not
// resolved here. This is a planning estimate, never a toolpath simulation.
export function surfaceAreas(xyz,indices){
 let up=0,down=0,side=0;
 for(let j=0;j<indices.length;j+=3){
  const a=3*indices[j],b=3*indices[j+1],c=3*indices[j+2];
  const ux=xyz[b]-xyz[a],uy=xyz[b+1]-xyz[a+1],uz=xyz[b+2]-xyz[a+2];
  const vx=xyz[c]-xyz[a],vy=xyz[c+1]-xyz[a+1],vz=xyz[c+2]-xyz[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  side+=Math.sqrt(x*x+y*y);
  if(z>0)up+=z;else down-=z;
 }
 return {side:side*.5,up:up*.5,down:down*.5}
}
export function budget(p){
 const {volumeCC:V,projectedAreaMM2:A,mode,density,layerMM,top,bottom,lineMM,walls,infill,manual,extra,reserve,price,quantity}=p;
 const fdm=mode==='fdm';
 const skin=fdm?(A.side*lineMM*walls+(A.up*top+A.down*bottom)*layerMM)/1000:V;
 const skinCC=Math.min(skin,V),modelCC=fdm?skinCC+(V-skinCC)*infill/100:V;
 const solidG=V*density,modelG=modelCC*density;
 const modelUsage=fdm?modelG:modelG/p.liquidDensity;
 const basis=manual===null?modelUsage+extra:manual;
 const batch=basis*(1+reserve/100)*quantity;
 return {...p,solidG,modelCC,modelG,modelUsage,usageUnit:fdm?'g':'mL',skinCC:fdm?skinCC:null,overlapCap:fdm&&skin>V,
  extraApplied:manual===null?extra:0,basis:manual===null?'model-estimate':'user-slicer',perPieceBeforeReserve:basis,
  batch,filamentMetres:fdm?batch/density/(Math.PI*p.filamentMM**2/4):null,
  priceUnit:fdm?'CNY/kg':'CNY/L',materialCostCNY:price===null?null:batch/1000*price,
  assumptions:fdm?'按三角面投影估算墙带与顶底体积，余量按填充率计算，未解搭接或真实走线。':'成品按后固化密度，按质量守恒折算液量。无自动中空、支撑或收缩仿真。',
  note:'切片器输入按含支撑的单件总用量，替代模型估算与额外支撑。价格只计材料。'}
}
export function costingLines(t){
 const fmt=(x,n=2)=>Number(x.toFixed(n));
 return [
  '材料依据　'+(t.customName||t.profile)+(t.densityEdited?'（密度已自定义）':''),
  '密度　'+t.density+' g/cm³'+(t.mode==='resin'?'（后固化）　液体 '+t.liquidDensity+' g/mL':''),
  ...(t.mode==='fdm'?['线宽 '+t.lineMM+' mm　顶层 '+t.top+'　底层 '+t.bottom+'　线径 '+t.filamentMM+' mm']:[]),
  '实心等效单件　'+fmt(t.solidG)+' g　模型估重 '+fmt(t.modelG)+' g　模型用量 '+fmt(t.modelUsage)+' '+t.usageUnit,
  t.basis==='user-slicer'?'切片器手填总用量（含支撑）　'+t.manual+' '+t.usageUnit+'/件':'额外支撑用量　'+t.extraApplied+' '+t.usageUnit+'/件',
  '备料　'+t.quantity+' 件　预留 '+t.reserve+'%　合计 '+fmt(t.batch)+' '+t.usageUnit+(t.mode==='fdm'?'　约 '+fmt(t.filamentMetres)+' m':''),
  t.price===null?'未输入材料单价':'材料单价　'+t.price+' '+t.priceUnit+'　材料合计 ¥'+t.materialCostCNY.toFixed(2),
  t.assumptions,t.note,...(t.source?['密度参考　'+t.source]:[])
 ]
}

// The selector is moved (not cloned) between the materials and slicing tabs.
export function materialPanel({refresh,changeMaterial}){
 const $=id=>document.getElementById(id), set=(id,v)=>$(id).value=v,put=(id,v)=>$(id).textContent=v;
 const raw=id=>$(id).value,fdm=()=>raw('mode')==='fdm',profile=()=>profiles[raw('mode')][+raw('material')];
 const ids=['unitPrice','quantity','reserve','extra','manual','liquidDensity','topLayers','bottomLayers','filamentDia','lineWidth'];
 const optional=['manual','unitPrice','lineWidth'];
 const val=id=>{
  const el=$(id),x=el.valueAsNumber;
  if(!Number.isFinite(x))return optional.includes(id)?null:Number(el.defaultValue);
  const n=Math.min(+el.max,Math.max(+el.min,x));
  return ['quantity','topLayers','bottomLayers'].includes(id)?Math.round(n):n
 };
 const fmt=(x,n=1)=>Number(x.toFixed(n)).toLocaleString('zh-CN',{maximumFractionDigits:n});
 const money=x=>x===null?'待填单价':'¥ '+x.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 let A=null,lastGeometry='',lastSlicer='',isEdited=false;
 function clearManual(){
  if(raw('manual')!==''){set('manual','');isEdited=true}
  $('extra').disabled=false;lastSlicer=''
 }
 function select(resetCost=true){
  const m=profile(),isFDM=fdm(),u=isFDM?'g':'mL';
  if(resetCost){set('unitPrice','');set('extra',0);set('customMaterial','')}
  clearManual();isEdited=false;
  if(!m.custom){
   set('density',m.density);set('lh',m.layer);
   if(isFDM){set('walls',m.walls);set('infill',m.infill)}
   else set('liquidDensity',m.liquid)
  }
  $('customRow').hidden=!m.custom;$('densityRef').hidden=!m.source;
  if(m.source)$('densityRef').href=m.source;else $('densityRef').removeAttribute('href');
  put('densityRef',(isFDM?'Polymaker':'Formlabs')+' 密度表 ↗');
  $('liquidRow').hidden=isFDM;$('fdmExtras').hidden=!isFDM;
  put('densityTitle',isFDM?'线材密度 · g/cm³':'固化密度 · g/cm³');
  put('tipMat',m.use);put('priceUnit','材料单价 · 元/'+(isFDM?'kg':'L'));
  put('extraLabel','额外支撑 · '+u+'/件');put('manualLabel','切片器用量 · '+u+'/件');
 }
 function estimate(volumeCC){
  const t=profile(),mode=raw('mode'),f=fdm(),density=val('density'),liquidDensity=f?null:val('liquidDensity');
  const d={mode,volumeCC,projectedAreaMM2:A,profile:t.name,customName:t.custom?raw('customMaterial').replace(/\s+/g,' ').trim():'',source:t.source||null,
   density,liquidDensity,densityEdited:!!(t.custom||density!==t.density||!f&&liquidDensity!==t.liquid),
   layerMM:val('lh'),top:f?val('topLayers'):null,bottom:f?val('bottomLayers'):null,lineMM:f?val('lineWidth')??val('nozzle'):null,
   filamentMM:f?val('filamentDia'):null,walls:f?val('walls'):null,infill:f?val('infill'):null};
  const sig=JSON.stringify([lastGeometry,mode,t.name,density,liquidDensity,d.layerMM,d.top,d.bottom,d.lineMM,d.filamentMM,d.walls,d.infill,f&&val('nozzle')]);
  if(lastSlicer&&lastSlicer!==sig)clearManual();
  const manual=val('manual');
  if(manual!==null){lastSlicer=sig;isEdited=false}
  return budget({...d,extra:val('extra'),manual,price:val('unitPrice'),reserve:val('reserve'),quantity:val('quantity')})
 }
 function drawCost(t){
  const f=t.mode==='fdm',user=t.manual!==null;
  const usage=n=>fmt(n)+' '+t.usageUnit;
  put('dataStatus',t.densityEdited?'使用自定义密度':'按牌号预填');
  put('estWeight',fmt(t.modelG)+' g');put('estCost',money(t.materialCostCNY));
  const lines=[['实心等效 · 单件',fmt(t.solidG)+' g'],['模型用量 · 单件',usage(t.modelUsage)],
   [user?'切片器输入 · 含支撑':'模型与支撑 · 单件',usage(t.perPieceBeforeReserve)],
   ['备料合计 · '+t.quantity+' 件',usage(t.batch)]];
  if(f)lines.push(['折算线材 · '+t.filamentMM+' mm',fmt(t.filamentMetres)+' m']);
  $('costRows').innerHTML=lines.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
  $('extra').disabled=user;
  put('usageHint',isEdited?'参数已变，已清除旧切片器用量。请按新参数重新切片。':'手填用量包含支撑，将替代估算和额外支撑。损耗预留在此基础上另加。');
  put('costCaveat',user?'按手填切片器用量计费。模型估重仅作参照。':f?(t.overlapCap?'墙带与顶底估算重叠，按实心上限计。':'墙体和填充为几何近似，请用实际切片复核。'):'树脂用量按固化质量折算，未模拟中空和排液。');
  put('method',t.assumptions);
  put('layerWeight',fmt(t.modelG)+' g / 件');
  put('layerEstimate',f?'估算线宽 '+t.lineMM+' mm · 顶 '+t.top+' 层 · 底 '+t.bottom+' 层':'按固化密度估重 · '+usage(t.modelUsage)+'/件');
  $('lineWidth').placeholder=raw('nozzle')+'（随喷嘴）';
  return [['模型估重 · 单件',fmt(t.modelG)+' g'],['备料 · '+t.quantity+' 件',usage(t.batch)],...(t.materialCostCNY===null?[]:[['材料合计',money(t.materialCostCNY)]])]
 }
 function move(tab){
  if(!['layers','materials'].includes(tab))return;
  $(tab==='layers'?'layerHere':'matHere').append($('matCore'));
 }
 function geometry(p,i,key){
  if(key!==lastGeometry||!A){A=surfaceAreas(p,i);lastGeometry=key;clearManual()}
 }
 function pending(){put('estWeight','—');put('estCost','—');put('layerWeight','—');put('layerEstimate','');$('costRows').replaceChildren();put('costCaveat','等待网格或孔位更新。')}
 for(const id of ids){
  const el=$(id);
  el.oninput=()=>refresh(false);
  el.onchange=()=>{const x=val(id);set(id,x===null?'':x);refresh(id==='lineWidth')}
 }
 $('customMaterial').oninput=()=>refresh(false);
 $('resetMaterial').onclick=()=>{if(profile().custom)set('material','0');changeMaterial(false)};
 return {estimate,drawCost,select,move,geometry,pending}
}
