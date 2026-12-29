// A browse index over the original records. Every direct ID, asset and
// associated metadata remains available, even when a project has one card.
const normalized=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const pxl=item=>/^PXL_\d{8}_\d{9}(?=[._~])/i.exec(item.filename||'')?.[0].toLowerCase();
const versionText=item=>String(item.version??item.variant??'').trim();
function edition(item){
 const s=versionText(item);
 // Widths, drone altitude and the "3DGS" label are not version numbers.
 const m=/^v\s*(\d+(?:\.\d+)*)([a-z]*)\b/i.exec(s)||
  (item.version!=null&&/^(\d+(?:\.\d+)*)([a-z]*)$/i.exec(s));
 return m?{parts:m[1].split('.').map(Number),suffix:m[2].toLowerCase(),text:m[0]}:null
}
function cmpNum(a,b){
 for(let i=0;i<Math.max(a.parts.length,b.parts.length);i++){
  const d=(a.parts[i]||0)-(b.parts[i]||0);
  if(d)return d;
 }
 return a.suffix.localeCompare(b.suffix,'en')
}
const stamp=item=>[item.date||'',item.time||''].join('T');
const isExplicit=item=>typeof item.projectId==='string'&&item.projectId.trim().length>0;
export function createProjects(items){
 const keys=new Map(),groups=new Map(),codes=new Map(),original=new Map();
 const byID=new Map(items.map(x=>[x.id,x]));
 const paired=new Set();
 for(const x of items){
  const other=byID.get(x.pair);
  if(other&&normalized(other.title)===normalized(x.title)){paired.add(x);paired.add(other)}
 }
 for(const [i,x] of items.entries()){
  const code=edition(x),source=['photo','pano'].includes(x.type)&&pxl(x);
  // Use an explicit project ID first. Legacy version families have a shared
  // title and variants or same-title pair links. Don't merge by GPS or date.
  const key=isExplicit(x)?'named:'+x.projectId.trim()
   :paired.has(x)||code||x.variant?'version:'+normalized(x.title)
   :source?'capture:'+source:'single:'+x.id;
  keys.set(x,key);codes.set(x,code);original.set(x,i);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(x)
 }
 const same=(a,b)=>keys.has(a)&&keys.get(a)===keys.get(b);
 function compare(a,b,order='version-desc'){
  const va=codes.get(a),vb=codes.get(b),dated=order.startsWith('time');
  if(order==='version-desc'&&same(a,b)&&a.projectId==='zhuoliang-backshell'&&!!a.preferred!==!!b.preferred)return a.preferred?-1:1;
  const dir=order.endsWith('asc')?1:-1;
  const date=stamp(a).localeCompare(stamp(b));
  if(dated&&date)return !a.date||!b.date?Number(!a.date)-Number(!b.date):dir*date;
  if(!!va!==!!vb)return va?-1:1;
  const diff=va&&vb?cmpNum(va,vb):0;
  if(diff)return (dated?-1:dir)*diff;
  return -date||original.get(a)-original.get(b)
 }
 const sorted=(arr,order)=>[...arr].sort((a,b)=>compare(a,b,order));
 const members=(x,order='version-desc')=>sorted(groups.get(keys.get(x))||[x],order);
 const latest=x=>members(x)[0];
 function collapse(rows,order='time-desc',focus){
  const visible=new Map();
  for(const x of rows){
   const key=keys.get(x),prev=visible.get(key);
   if(!prev||x.id===focus||prev.id!==focus&&compare(x,prev)<0)visible.set(key,x)
  }
  return sorted(visible.values(),order)
 }
 const label=x=>x.variant||x.version||x.title;
 const match=(x,q)=>{
  const hay=normalized([x.title,x.variant,x.version,x.series,x.short,x.id,x.date,x.time,x.description,x.place,x.filename,x.projectId,x.recommended].join(' '));
  const tokens=normalized(q).split(' ');
  return tokens.every(t=>{
   const explicit=/^v\d+(\.\d+)*[a-z]*$/i.test(t);
   return explicit&&codes.get(x)?normalized(codes.get(x).text)===t:hay.includes(t)
  })
 };
 return {same,collapse,members,latest,label,match,hasVersion:x=>!!codes.get(x),count:groups.size}
}
export function sortOptions(selected,hasVersion=true){
 const modes=[['time-desc','时间从新到旧'],['time-asc','时间从旧到新'],['version-desc','版本从高到低'],['version-asc','版本从低到高']];
 return modes.filter(([id])=>hasVersion||id.startsWith('time')).map(([id,title])=>
  '<option value="'+id+'" '+(selected===id?'selected':'')+'>'+title+'</option>').join('')
}
// Project version list. Links remain regular #work/ URLs so the native
// browser back button, copying and opening in a new tab still work.
export function showEditions(projects,item,{root,icon,esc,link,draw,picture,stamp,labels},order){
 const entries=projects.members(item),newest=entries[0];
 const hasVersion=entries.some(projects.hasVersion),kinds=[...new Set(entries.map(x=>x.type))];
 const dlg=document.createElement('dialog');dlg.id='projectEditions';dlg.setAttribute('aria-labelledby','editionTitle');
 const title=entries.every(x=>x.title===newest.title)?item.title:entries.find(x=>x.type==='pano')?.title||entries[0].title.split(' · ')[0];
 const mode=hasVersion?order:'time-'+(order.endsWith('asc')?'asc':'desc');
 dlg.innerHTML='<div class="editionHead"><div><small>项目版本 · '+entries.length+' 项</small><h2 id="editionTitle">'+esc(title)+'</h2></div>'+
 '<button type="button" aria-label="关闭版本列表" data-close>'+icon('x')+'</button></div>'+
 '<div class="editionTools"><select aria-label="版本类型" id="editionKind"><option value="">全部类型</option>'+
 kinds.map(k=>'<option value="'+esc(k)+'">'+esc(labels[k])+'</option>').join('')+'</select>'+
 '<select id="editionSort" aria-label="项目内排序">'+sortOptions(mode,hasVersion)+'</select></div>'+
 '<div class="editionList"></div><p class="editionNote">'+(hasVersion?'最新版本按版本号判断。时间取自作品拍摄记录。':'作品没有标注版本号，按记录的时间排列。同一时刻的作品沿用原目录顺序。')+'</p>';
 root.append(dlg);
 const sort=dlg.querySelector('#editionSort'),kind=dlg.querySelector('#editionKind'),list=dlg.querySelector('.editionList');
 function render(){
  list.innerHTML=projects.members(item,sort.value).filter(x=>!kind.value||x.type===kind.value).map(x=>{
   const hint=x.recommended?'<span class="trialStar" title="'+esc(x.recommended)+'">★ '+esc(x.recommended)+'</span>':'';
   return '<a data-edition="'+esc(x.id)+'" href="'+link(x)+'"><span class="editionPreview">'+picture(x)+'</span>'+
    '<span class="editionCopy"><b>'+esc(projects.label(x))+(x===newest?'<em>最新</em>':'')+'</b>'+
    '<small>'+esc([labels[x.type],x.series].filter(Boolean).join(' · '))+'</small>'+
    '<small>'+esc(stamp(x)||'时间未记录')+'</small>'+hint+'</span>'+icon('arrow-up-right')+'</a>'
  }).join('');
  list.scrollTop=0;draw()
 }
 render();sort.onchange=kind.onchange=render;
 dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 dlg.onclose=()=>dlg.remove();
 dlg.onclick=e=>{if(e.target===dlg){
  const r=dlg.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()
 }};
 dlg.showModal()
}
