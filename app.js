import {createProjects,sortOptions,showEditions} from './projects.js?v=1711';
import {lighting} from './lighting.js?v=1711';
import {filesFor,renderArchive} from './docs.js?v=hy278r1';
const root=document.querySelector('#app');
const labels={model:'三维模型',splat:'高斯泼溅',photo:'照片',video:'视频',pano:'360° 全景','pano-video':'360° 视频',link:'外部视频'};
const glyphs={model:'shapes',splat:'box',photo:'image',video:'film',pano:'orbit','pano-video':'view',link:'external-link'};
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon=name=>`<i data-lucide="${name}"></i>`;
const draw=()=>window.lucide?.createIcons();
const el=id=>document.getElementById(id);
const button=(id,name,label,text='')=>`<button id="${id}" title="${label}" aria-label="${label}">${icon(name)}${text}</button>`;
const link=item=>'#work/'+encodeURIComponent(item.id);
const num=count=>String(count).padStart(2,'0');
const isLocated=item=>Array.isArray(item.location)&&item.location.length===2&&item.location.every(Number.isFinite)&&Math.abs(item.location[0])<=90&&Math.abs(item.location[1])<=180;
const safeURL=value=>{try{const url=new URL(value,location.href);return ['https:','http:'].includes(url.protocol)?url.href:''}catch{return ''}};
let items=[],published=[],localFiles=null,urls=new Map(),layout='grid',query='',kind='',cleanup=()=>{},toastTimer,previous='#gallery';
let projectOrder='time-desc',projectSource,projectIndex;
let year='',featured=0,mapState=null,libraryScroll=0;
const fullTitle=item=>[item.title,item.variant].filter(Boolean).join(' · ');
const stamp=item=>[item.date?.replaceAll('-','.'),item.time].filter(Boolean).join(' ');
const sizeLabel=bytes=>bytes?' · '+(bytes/1e6).toFixed(1)+' MB':'';
function downloadLinks(item){
  if(item.type==='link')return '';
  const anchor=(url,label,filename,bytes,release=false)=>url?`<a href="${esc(media(url))}" download="${esc(filename)}" ${release?'target="_blank" rel="noopener"':''}>${icon('download')}<span>${label}${sizeLabel(bytes)}</span></a>`:'';
  const film=(item.previewBytes?anchor(item.preview,item.previewHD?'流畅预览 · 720p':'运镜预览 · MP4',fullTitle(item)+'-preview.mp4',item.previewBytes):'')+
    (item.previewHD?anchor(item.previewHD,'高清预览 · 1080p',fullTitle(item)+'-1080p.mp4',item.previewHDBytes):'');
  if(item.type==='model'){
    const print=(item.fabrication||[]).map(file=>anchor(file.href,esc(file.label),file.file,file.bytes,true)).join('');
    return print+anchor(item.src,'三维模型 · GLB',fullTitle(item)+'.glb',item.srcBytes)+film;
  }
  if(item.type==='splat')return anchor(item.ply,'原始 PLY',item.filename,item.bytes,true)+anchor(item.src,'网页模型',fullTitle(item)+'.'+item.src.split('.').pop(),item.srcBytes||item.count*32)+anchor(item.lite,'轻量模型',fullTitle(item)+'-lite.'+item.lite?.split('.').pop(),item.liteBytes||item.liteCount*32)+film;
  return anchor(item.download||item.src,item.download?'原始 JPG':'下载文件',item.filename||item.src.split('/').pop(),item.bytes);
}
function media(value){
  if(!value)return '';
  if(!localFiles&&value.startsWith('media/hoyo-backshell-v22/')&&!value.includes('?'))return safeURL(value+'?v=64');
  if(!localFiles||/^https?:\/\//i.test(value))return safeURL(value);
  const key=value.replace(/^\.\//,'');if(!localFiles.has(key))return '';
  if(!urls.has(key))urls.set(key,URL.createObjectURL(localFiles.get(key)));return urls.get(key);
}
function notify(text){el('toast').textContent=text;el('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('toast').classList.remove('show'),2900)}
function validate(data){
  const ids=new Set();if(!Array.isArray(data.items))throw Error('目录中缺少 items 列表');
  for(const item of data.items){
    if(!item.id||ids.has(item.id)||!item.title||!Object.hasOwn(labels,item.type)||!item.src)throw Error('请检查作品的编号、标题、类型和路径');ids.add(item.id);
  }return data.items;
}
function header(map=false,docs=false){return `<header><div class="wrap bar"><a href="#gallery" class="brand"><img src="mark.svg" alt=""><strong>浮光图册</strong><small>SPLAT ATLAS</small></a>
  <nav><a href="#gallery" class="${map||docs?'':'active'}">${icon('layout-grid')}作品集</a><a href="#map" class="${map?'active':''}">${icon('map')}空间地图</a>${localFiles?'':`<a href="#docs" class="${docs?'active':''}">${icon('book-open')}工程资料</a>`}<a href="https://deeps-touch.github.io/longtail-tit/" title="长尾山雀 · 头壳工坊">${icon("bird")}头壳工坊</a><a class="atlasDesign" href="/longtail-tit/designer/" title="头壳设计台">${icon('spline')}头壳设计台</a><a class="atlasGuide" aria-label="使用图解" title="学习使用头壳设计台" href="/longtail-tit/designer/guide/">${icon('book-open')}<span>使用图解</span></a></nav>
  <div class="actions">${localFiles?'':`<a class="pub-launch" href="publish/" title="复制 AI 发布提示词或下载便携包">${icon('package-open')}AI 发布</a>`}<button id="library" aria-label="${localFiles?'切回公开图册':'选择本地图册'}" title="${localFiles?'切回公开图册':'选择带有 catalog.json 的本地文件夹，仅在此设备读取'}">${icon(localFiles?'globe':'folder-open')}<span>${localFiles?'公开图册':'本地图册'}</span></button><input type="file" webkitdirectory multiple hidden id="folder"><a class="git" title="GitHub 源码" aria-label="GitHub 源码" href="https://github.com/Deeps-Touch/splat-atlas" target="_blank" rel="noopener">${icon('github')}</a></div></div></header>`}
function switchLibrary(next,files){cleanup();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();items=next;localFiles=files;query=kind=year='';featured=libraryScroll=0;mapState=null;route()}
function bindHeader(){
  el('library').onclick=()=>localFiles?switchLibrary(published,null):el('folder').click();
  el('folder').onchange=async event=>{try{
    const files=new Map(Array.from(event.target.files,file=>[file.webkitRelativePath.split('/').slice(1).join('/'),file]));
    if(!files.has('catalog.json?v=1711'))throw Error('所选目录根部需要有 catalog.json?v=1711');
    const next=validate(JSON.parse(await files.get('catalog.json?v=1711').text()));
    for(const item of next)if(!/^https?:\/\//i.test(item.src)&&!files.has(item.src.replace(/^\.\//,'')))throw Error('缺少文件：'+item.src);
    switchLibrary(next,files);notify('已在本机读取 '+next.length+' 件作品');
  }catch(error){notify(error.message)}};
}
async function share(item,live){
  if(localFiles)return notify('本地作品仅此设备可见，发布后即可分享');
  const pose=live?[...live.camera.position.toArray(),...live.controls.target.toArray()].map(value=>value.toFixed(5)).join(','):'';
  const url=new URL(link(item)+(live?.walk?.active?'?walk=1':pose?'?pose='+pose:''),location.href).href;
  try{if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:item.title+' · 浮光图册',url});else{await navigator.clipboard.writeText(url);notify('作品链接已复制')}}catch(error){if(error.name!=='AbortError')window.prompt('复制作品链接',url)}
}
function picture(item,path=item.thumbnail||item.cover){return media(path)?`<img loading="lazy" src="${esc(media(path))}" alt="${esc(item.title)}">`:`<span class="placeholder">${icon(glyphs[item.type])}</span>`}
function filtered(){return items.filter(item=>(!kind||item.type===kind)&&(!year||item.date?.startsWith(year))&&projects().match(item,query))}
function filters(){
  const opts=[...new Set(items.map(item=>item.type))].map(type=>`<option ${kind===type?'selected':''} value="${type}">${labels[type]}</option>`).join('');
  const years=[...new Set(items.map(item=>item.date?.slice(0,4)).filter(Boolean))].sort().reverse().map(value=>`<option ${year===value?'selected':''}>${esc(value)}</option>`).join('');
  return `<div class="filters"><label>${icon('search')}<input id="search" type="search" placeholder="搜索项目、版本或地点" value="${esc(query)}" aria-label="搜索作品"></label><select id="kind" aria-label="作品类型"><option value="">全部类型</option>${opts}</select><select id="year" aria-label="拍摄年份"><option value="">全部年份</option>${years}</select></div>`
}
function bindFilters(render){el('search').oninput=event=>{query=event.target.value;render()};el('kind').onchange=event=>{kind=event.target.value;render()};el('year').onchange=event=>{year=event.target.value;render()}}
// Group after type/year/search filtering. Selecting an older version in a
// category never changes the gallery's unfiltered latest-version choice.
function projects(){
  if(projectSource!==items){projectIndex=createProjects(items);projectSource=items}
  return projectIndex
}
function projectCards(rows,focus){return projects().collapse(rows,projectOrder,focus)}
function card(item){
  const p=projects(),versions=p.members(item),grouped=versions.length>1;
  const title=grouped?item.title:fullTitle(item);
  const note=[grouped?item.variant||item.series:null,stamp(item)||item.series].filter(Boolean).join(' · ');
  const action=grouped?'<button class="editionOpen" data-history="'+esc(item.id)+'" aria-haspopup="dialog" aria-label="'+esc(item.title)+' · 查看全部 '+versions.length+' 个版本">'+icon('layers')+'<span>'+versions.length+' 个版本</span></button>':'';
  return '<article class="projectEntry"><a class="card" href="'+link(item)+'"><div class="thumb">'+picture(item)+
   (item.preview?'<video '+(item.id==='guitar-699'?'data-portrait':'')+' muted loop playsinline preload="none" data-src="'+esc(media(item.preview))+'"></video>':'')+
   '<span class="badge">'+icon(glyphs[item.type])+(item.type==='splat'?'3DGS':labels[item.type])+'</span>'+
   (item.place?'<span class="pinLabel">'+icon('map-pin')+esc(item.place)+'</span>':'')+
   '</div><div class="caption"><div><h3>'+(item.recommended?'<span class="trialStar" title="'+esc(item.recommended)+'">★</span> ':'')+esc(title)+'</h3><small>'+esc(note)+'</small></div>'+icon('arrow-up-right')+'</div></a>'+action+'</article>'
}
function gallery(){
  const picks=projects().collapse(items).filter(x=>projects().members(x).some(t=>['splat','model'].includes(t.type))).sort((a,b)=>+(!localFiles&&b.id==='hoyo-backshell-v34')-+(!localFiles&&a.id==='hoyo-backshell-v34')).slice(0,6);
  const item=picks[featured]||items[0];previous='#gallery';
  const hero=!item?'':`<section class="hero"><div class="reel">${picture(item,item.cover)}${item.preview?`<video id="film" ${item.id==='guitar-699'?'data-portrait':''} muted playsinline loop preload="metadata"  poster="${esc(media(item.cover))}" src="${esc(media(item.preview))}"></video>`:''}</div><div class="shade"></div>
    <div class="heroText"><div class="kicker"><b></b> 精选作品 <span>/</span> ${esc(item.date?.replaceAll('-','.'))}</div><h1>${esc(item.title)}</h1>
    <div class="sub">${icon(glyphs[item.type])}${labels[item.type]}<em></em>${esc(item.series||'个人作品')}${item.count?`<em></em>${Number(item.count).toLocaleString('en-US')} 点`:''}</div>
    <div class="heroActions">${!localFiles&&item.id==='hoyo-backshell-v34'?'<a href="/longtail-tit/compare/?model=hoyo&a=v31&b=v34&m=heat&max=.5">双侧差异热图 ↗</a>':!localFiles&&['hoyo-backshell-v32','hoyo-backshell-v33'].includes(item.id)?'<a href="/longtail-tit/designer/change/">锁舌新旧对照 ↗</a>':item.id==='hoyo-backshell-v31'&&!localFiles?'<a href="docs/hoyo275.html">锁舌改动与试件 ↗</a>':''}${item.swap&&!localFiles?'<a href="/longtail-tit/swap/notes.html">互换项目档案 ↗</a>':''}<a class="primary" href="${link(item)}${['hoyo-backshell-v32','hoyo-backshell-v33','hoyo-backshell-v34'].includes(item.id)?'?quality=full&amp;view=2':item.id==='hoyo-backshell-v31'?'?quality=full&amp;view=8':''}">${item.id==='hoyo-backshell-v34'?'双侧耳后':['hoyo-backshell-v32','hoyo-backshell-v33'].includes(item.id)?'舌根近看':item.id==='hoyo-backshell-v31'?'沿装入方向看':item.type==='splat'||item.type==='model'?'进入三维场景':'打开作品'} ${icon('arrow-up-right')}</a>${localFiles?'':button('share','share-2','分享作品')}</div></div>
    ${item.preview?`<div class="movie">${button('play','play','播放预览')}<span>动态预览</span><div><i id="progress"></i></div></div>`:''}</section>`;
  root.innerHTML=header()+`<main class="wrap home">${hero}<div class="tools"><h2>${localFiles?'本地作品':'全部作品'} <sup id="number"></sup></h2>${filters()}<label class="projectSort">${icon('arrow-down-wide-narrow')}<select aria-label="项目排序" id="projectSort">${sortOptions(projectOrder)}</select></label><div class="switch">${button('grid','layout-grid','网格视图')}${button('list','list','列表视图')}</div></div><div id="cards"></div><footer><span>© Deeps-Touch</span><a href="/cutbook/3dgs/">3DGS 制作指南 ↗</a><a href="/1217-pages/">所有页面 ↗</a><span>SPLAT ATLAS</span></footer></main>`;
  if(picks.length>1){
    document.querySelector('.hero').insertAdjacentHTML('beforeend',`<div class="filmStrip">${picks.map((entry,i)=>`<button class="${i===featured?'current':''}" data-pick="${i}" aria-label="预览${esc(fullTitle(entry))}">${picture(entry)}<span>${esc(entry.short||entry.variant||entry.title)}</span></button>`).join('')}</div>`);
    for(const btn of root.querySelectorAll('[data-pick]'))btn.onclick=()=>{featured=+btn.dataset.pick;cleanup();gallery()};
  }
  const sections=[['','全部'],['splat','3DGS'],['model','建模'],['pano','360° 全景'],['photo','照片'],['video','视频'],['pano-video','360° 视频'],['link','外部视频']].filter(([type])=>!type||items.some(i=>i.type===type));
  root.querySelector('.tools').insertAdjacentHTML('afterend',`<div class="facets">${sections.map(([type,label])=>`<button data-kind="${type}">${label}<span>${projectCards(items.filter(entry=>!type||entry.type===type)).length}</span></button>`).join('')}<a href="#map">${icon('map-pinned')}地图浏览</a></div>`);
  for(const btn of root.querySelectorAll('[data-kind]'))btn.onclick=()=>{el('kind').value=btn.dataset.kind;el('kind').dispatchEvent(new Event('change'))};
  bindHeader();if(el('share'))el('share').onclick=()=>share(item);
  const video=el('film');if(video){
    const sync=()=>{if(!video.isConnected)return;const label=video.paused?'播放预览':'暂停预览';el('play').innerHTML=icon(video.paused?'play':'pause');el('play').title=label;el('play').setAttribute('aria-label',label);draw()};
    video.onplay=video.onpause=sync;video.ontimeupdate=()=>{if(video.isConnected)el('progress').style.width=(100*video.currentTime/video.duration)+'%'};
    el('play').onclick=()=>video.paused?video.play().catch(()=>notify('无法播放预览')):video.pause();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData)video.play().catch(sync);
  }
  const render=()=>{
    const results=projectCards(filtered());el('number').textContent=num(results.length);el('cards').className=layout;
    for(const btn of root.querySelectorAll('[data-kind]'))btn.classList.toggle('chosen',btn.dataset.kind===kind);
    el('cards').innerHTML=results.map(card).join('')||'<p class="empty">没有匹配的作品</p>';
    for(const b of el('cards').querySelectorAll('[data-history]'))b.onclick=()=>{
      const target=results.find(x=>x.id===b.dataset.history);
      if(target)showEditions(projects(),target,{root,icon,esc,link,draw,picture,stamp,labels},projectOrder.startsWith('version')?projectOrder:'version-desc')
    };
    for(const mode of ['grid','list']){el(mode).classList.toggle('selected',layout===mode);el(mode).onclick=()=>{layout=mode;render()}}
    for(const clip of el('cards').querySelectorAll('video')){
      const parent=clip.closest('a');parent.onmouseenter=parent.onfocus=()=>{if(!clip.src)clip.src=clip.dataset.src;clip.play().catch(()=>{})};clip.onplaying=()=>clip.classList.add('visible');parent.onmouseleave=parent.onblur=()=>{clip.pause();clip.classList.remove('visible')};
    }draw();
  };el('projectSort').onchange=()=>{projectOrder=el('projectSort').value;render()};bindFilters(render);render();if(libraryScroll)scrollTo(0,libraryScroll);cleanup=()=>{if(video){video.ontimeupdate=video.onplay=video.onpause=null;video.pause()}for(const clip of root.querySelectorAll('.thumb video'))clip.pause()};
}
function viewer(item){
  if(item.swap&&!localFiles)import('/longtail-tit/swap/vault.js');
  const splat=item.type==='splat'||item.type==='model',immersive=splat||item.type.startsWith('pano'),hasMovie=!!media(item.preview);
  let lite=!!item.lite&&!(item.id==='zhuoliang-backshell-v10d'&&(matchMedia('(min-width: 980px) and (pointer: fine)').matches && !navigator.connection?.saveData))&&(item.projectId==='zhuoliang-backshell'||(!item.src.endsWith('.sog')||item.walk)&&((item.id!=='torch-v11'||(navigator.deviceMemory||4)<4)&&matchMedia('(max-width:850px),(pointer:coarse)').matches||navigator.connection?.saveData===true)),controller,live,cycle=0;
  document.body.className='viewing';document.title=item.title+' · '+(item.id==='1223-babaozhou'?'12.23 高斯测试':'浮光图册');
  const external=safeURL(item.original||'');
  root.innerHTML=`<main class="viewer"><div id="stage"></div><div class="topView"><a href="${esc(previous)}" class="round" aria-label="返回">${icon('arrow-left')}</a><div class="viewName"><strong>${esc(fullTitle(item))}</strong><small>${esc([labels[item.type],stamp(item)].filter(Boolean).join('　·　'))}</small></div><div class="viewMenu">${item.lite?'<select id="quality" aria-label="模型画质"><option value="lite">轻量</option><option value="full">高清</option></select>':''}${item.type!=='link'?button('download','download','下载'):''}${button('info','info','作品信息')}${localFiles?'':button('share','share-2','分享作品')}${button('fullscreen','maximize','全屏')}</div></div>
  <div id="loading" role="status"></div><div id="bottom"></div><article hidden id="details"><div class="map-title"><h2>${esc(item.title)}</h2>${button('close','x','关闭')}</div><p>${esc(item.description||item.series)}</p><p id="stats"></p>${item.place?`<p>${esc(item.place)}</p>`:''}${item.original&&external?`<a href="${esc(external)}" target="_blank" rel="noopener">${item.id==='hoyo-backshell-v34'?'双侧差异热图':['hoyo-backshell-v33','hoyo-backshell-v32','hoyo-backshell-v31'].includes(item.id)?'锁舌修订说明':'打开原件链接'} ↗</a>`:''}${localFiles&&item.archive?`<p>本地原件：${esc(item.archive)}</p>`:''}${immersive?'<hr><p>拖动旋转，滚轮或按钮缩放。高斯场景支持双指捏合、双指平移和鼠标右键平移。按 R 复位，按 F 切换全屏。</p>':''}</article></main>`;
  const stage=el('stage'),bottom=el('bottom'),loading=el('loading');
  const archive=!localFiles&&filesFor(item,{icon,esc});
  const printVersion=item.id==='hoyo-backshell-v34'?'24':item.id==='hoyo-backshell-v33'?'23':item.id==='hoyo-backshell-v32'?'22':item.id==='hoyo-backshell-v31'?'21':item.id==='hoyo-backshell-v30'?'20':item.id==='hoyo-backshell-v29'?'19':item.id==='hoyo-backshell-v28'?'18':item.id==='hoyo-backshell-v27'?'17':item.id==='hoyo-backshell-v26'?'16':item.id==='hoyo-backshell-v25'?'15':item.id==='hoyo-backshell-v24'?'14':item.id==='hoyo-backshell-v23'?'13':item.id==='hoyo-backshell-v22'?'12':item.id==='hoyo-backshell-v21'?'11':item.id==='hoyo-backshell-v20'?'10':/^hoyo-backshell-v1([0-9])$/.exec(item.id)?.[1];
  const factory='https://deeps-touch.github.io/longtail-tit/';
  const zlKey=({'zhuoliang-backshell-v1711':'back','zhuoliang-backshell-v1710':'v1710','zhuoliang-backshell-v17':'v179','zhuoliang-backshell-v10d':'scan3','zhuoliang-backshell-v16':'v16','zhuoliang-backshell-v15':'solid','zhuoliang-backshell-v16b':'strip','zhuoliang-backshell-v14':'v14','zhuoliang-backshell-v13':'v13','zhuoliang-backshell-v14b':'v14b','zhuoliang-backshell-v12':'v12','zhuoliang-backshell-v11':'v11','zhuoliang-backshell-v10b':'v10b','zhuoliang-backshell-v10':'scan','zhuoliang-backshell-v10c':'scan2'})[item.id];
  const sw=!localFiles&&/^(hz|zh)(10|11|12|13|14|15|16|17|18|19)$/.test(item.swap||'')?item.swap:'',baseURL='/longtail-tit/swap/',sx='?model='+sw.slice(0,2)+'&variant='+sw;
  const custom=!!sw||item.projectId==='zhuoliang-backshell'&&!!zlKey;
  const inspect=sw?baseURL+'inspect.html'+sx:factory+'inspect/?model=zhuoliang&variant='+zlKey;
  const comparison=sw?baseURL+(sw==='zh19'?'comparezh19':sw==='zh18'?'comparezh18':sw==='zh17'?'comparezh17':sw==='zh16'?'comparezh16':sw==='hz16'?'compare16':sw==='zh15'?'comparezh15':sw==='hz15'?'compare15':sw==='zh13'?'comparezh13':sw==='hz14'?'compare14':sw==='hz13'?'compare13':sw.endsWith('10')?'compare11':'compare')+'.html'+sx:custom&&(item.type==='splat'?factory+'gscompare/':factory+'compare/?model=zhuoliang&a='+zlKey+'&b='+({back:'v1710',v1710:'back',v179:'v1710',v16:'back',solid:'v13',strip:'v14b',v14:'back',v13:'solid',v14b:'strip',v12:'back',v11:'solid',v10b:'strip'})[zlKey]);
  const printable=custom||printVersion!==undefined;
  const printPart=printVersion==='8'?'balance':printVersion==='3'?'mark':['4','7'].includes(printVersion)?'light':'back';
  const workshop=sw?baseURL+'print.html'+sx:printVersion==='24'?factory+'print/?series=v16&part=back&origin=v34':printVersion==='23'?factory+'print/?series=v15&part=back&origin=v33':printVersion==='22'?factory+'print/?series=v14&part=back&origin=v32':printVersion==='21'?factory+'print/?series=v13&part=back&origin=v31':printVersion==='20'?factory+'print/?series=v12&part=back&origin=v30':printVersion==='19'?factory+'print/?series=v11&part=back&origin=v29':printVersion==='18'?factory+'print/?series=v10&part=back&origin=v28':printVersion==='17'?factory+'print/?series=v9&part=back&origin=v27':custom?factory+'viewer/?model=zhuoliang&variant='+(item.type==='splat'?'back':zlKey):printable?'print/?series='+ (printVersion==='16'?'v8':printVersion==='15'?'v7':printVersion==='14'?'v6':(+printVersion>=12)?'v5':printVersion==='11'?'v4':printVersion==='10'?'v3':+printVersion>=5?'v2':'v1')+'&part='+printPart+(+printVersion>=13?'&origin=v'+(+printVersion+10):''):'';
  const printUrl=custom?workshop+'&tool=fit':workshop;
  const printButton=printable?'<a class="workshopLink" href="'+printUrl+'">'+icon('printer')+'<span>打印工作台</span></a>':'';
  if(printable){
    root.querySelector('.viewMenu').insertAdjacentHTML('afterbegin','<button id="printWorkshop" aria-label="打印工作台" title="打印工作台 · 测距、头围与切片">'+icon('printer')+'<span>打印工作台</span></button>');
    el('printWorkshop').onclick=()=>location.assign(printUrl);
    if(!localFiles&&printable){
      const edition=printVersion==='24'?'278':printVersion==='22'?'276':printVersion==='23'?'277':'';
      const buildLink=factory+'designer/'+(edition?'?model=hy&rev='+edition:sw?'?model='+sw.slice(0,2):zlKey?'?model=zl':printVersion==='21'?'?model=hy':'');
      el('printWorkshop').insertAdjacentHTML('afterend','<a class="topDesign" title="头壳设计台" aria-label="头壳设计台" href="'+esc(buildLink)+'">'+icon('spline')+'<span>头壳设计台</span></a><a class="topGuide" href="/longtail-tit/designer/guide/" aria-label="使用图解" title="使用图解">'+icon('book-open')+'</a>');
      if(edition==='278')el('details').insertAdjacentHTML('afterbegin','<div class="zlLinks"><a href="/longtail-tit/compare/?model=hoyo&a=v31&b=v34&m=heat&max=.5">2.7.5 与 2.7.8 热图 ↗</a><a href="/longtail-tit/compare/?model=hoyo&a=v33&b=v34&m=heat&max=.5">只看新增侧 ↗</a><a href="/longtail-tit/designer/?model=hy&rev=278&view=earB">微调 B 侧 ↗</a></div>');else if(edition)el('details').insertAdjacentHTML('afterbegin','<div class="zlLinks"><a href="'+esc(buildLink)+'&amp;view=seatL">设计台 · 舌根近看 ↗</a><a href="/longtail-tit/designer/guide/#seat">学习切换直角 ↗</a><a href="/longtail-tit/inspect/?model=hoyo&amp;variant=v'+(+printVersion+10)+'&amp;quality=high&amp;view=2">高清模型 ↗</a></div>')
    }
    if(!localFiles&&custom){
      const text=item.type==='splat'?'高斯对比':'版本对比';
      root.querySelector('.viewMenu').insertAdjacentHTML('afterbegin','<button id="compareVersions" aria-label="'+text+'" title="'+text+'">'+icon('columns-2')+'<span>'+text+'</span></button>');
      el('compareVersions').onclick=()=>location.assign(comparison);
      const options=sw?[['单版细看',inspect],['版本对比',comparison],...(sw==='zh19'?[['锁座接筋',baseURL+'comparezh19.html?view=jointB&ref=old&light=side']]:[]),['测量',workshop+'&tool=measure'],['切片',workshop+'&tool=slice'],[/1[56789]$/.test(sw)?'结构复核':'重量拆分',baseURL+(sw==='zh19'?'report19.html#':sw==='zh18'?'report18.html#':sw==='zh17'?'report17.html#':sw.endsWith('16')?'report16.html#':sw.endsWith('15')?'report15.html#':'report.html#')+sw],['历次报告与经验',baseURL+'notes.html']]:[['单版细看',inspect],['版本对比',item.type==='splat'?factory+'compare/?model=zhuoliang&a=back&b=v12':comparison],['高斯对比',factory+'gscompare/'],['测量',workshop+'&tool=measure'],['切片',workshop+'&tool=slice'],['制作资料',factory+'#docs/zhuoliang'],['修边与孔位报告',factory+'docs/fair.html'],['中筋修订报告',factory+'docs/rib.html']];
      el('details').insertAdjacentHTML('afterbegin','<div class="zlLinks">'+options.map(([name,url])=>'<a href="'+esc(url)+'">'+name+' ↗</a>').join('')+'</div>');
      root.querySelector('.viewer').classList.add('withZl');
    }
    if(!localFiles&&!custom){
      const pairMap=['10,15','11,19','12,16','13,16','14,17','15,19','12,16','16,17','16,18','11,19','16,20','20,21','21,22','22,23','23,24','24,25','25,26','23,27','27,28','28,29','29,30','30,31','31,32','32,33'];
      const [va,vb]=pairMap[+printVersion].split(',');
      const compare=(+printVersion>=17?factory:'')+'compare/?a=v'+va+'&b=v'+vb+(+vb>=20&&+vb<=22?'&view=0.000276,-0.0265,0.0435,0.000276,-0.134848,0.021662':'');
      root.querySelector('.viewMenu').insertAdjacentHTML('afterbegin','<button id="compareVersions" aria-label="版本对比" title="版本对比 · 并排、滑动和毫米热图">'+icon('columns-2')+'<span>版本对比</span></button>');
      el('compareVersions').onclick=()=>location.assign(compare);
    }
    el('details').insertAdjacentHTML('afterbegin',printButton);
  }
  const downloads=printButton+(sw?['3mf','stl','glb'].map(ext=>'<a href="#asset-'+sw+'.'+ext+'" download="'+item.title+'_'+item.version+'_59cm.'+ext+'">'+icon('download')+'<span>59 cm · '+ext.toUpperCase()+'</span></a>').join('')+(item.meta?.coupons||[]).map(f=>'<a href="'+esc(f.href)+'" download="'+esc(f.download)+'">'+icon('download')+'<span>59 cm · '+esc(f.label)+'</span></a>').join(''):downloadLinks(item))+(archive?archive.direct+archive.more:''),pair=item.pair&&items.find(entry=>entry.id===item.pair);
  if(archive)el('details').insertAdjacentHTML('beforeend',archive.more);
  if(item.walk)el('details').insertAdjacentHTML('beforeend','<p>步行模式 · WASD 移动，拖动环视，空格跳跃，Shift 加速。准星瞄准附近地面，E 搭建，Q 拆除，R 回起点，Esc 退出。方块仅保存在此浏览器中。墙体与台阶碰撞为近似范围。</p>');
  el('details').insertAdjacentHTML('beforeend',`<dl class="metadata"><dt>${['hoyo-backshell-v34','hoyo-backshell-v33','hoyo-backshell-v32','hoyo-backshell-v31','hoyo-backshell-v30','hoyo-backshell-v29','hoyo-backshell-v28'].includes(item.id)?'修订日期':'拍摄时间'}</dt><dd>${esc(stamp(item)||'未记录')}</dd>${item.filename?`<dt>文件名</dt><dd>${esc(item.filename)}</dd>`:''}${item.width?`<dt>原图尺寸</dt><dd>${item.width} × ${item.height}</dd>`:''}${isLocated(item)?`<dt>GPS · WGS84</dt><dd>${item.location.join(', ')}</dd>`:''}</dl>${isLocated(item)?'<button id="locate">'+icon('map-pin')+' 在地图中查看</button>':''}`);
  if(el('locate'))el('locate').onclick=()=>{mapState={focus:item.id};kind=query=year='';location.hash='#map'};
  if(el('download')){
    root.querySelector('.viewer').insertAdjacentHTML('beforeend',`<div id="saveList" hidden><div>下载文件${button('closeSave','x','关闭下载')}</div>${downloads}</div>`);
    el('download').onclick=()=>{el('details').hidden=true;el('saveList').hidden=!el('saveList').hidden};
    el('closeSave').onclick=()=>el('saveList').hidden=true;
  }
  const variants=projects().members(item);
  if(variants.length>1){
    root.querySelector('.viewer').insertAdjacentHTML('beforeend',`<div class="versions">${variants.map(entry=>`<button ${entry===pair?'id="pair"':''} data-version="${esc(entry.id)}" class="${entry.id===item.id?'active':''}">${entry.recommended?'<span class="trialStar" title="'+esc(entry.recommended)+'" aria-label="'+esc(entry.recommended)+'">★</span> ':''}${esc(projects().label(entry))}</button>`).join('')}</div>`);
    {
      const bar=root.querySelector('.versions'),active=bar.querySelector('.active');
      bar.classList.add(printable?'shellVersions':'projectVersions');
      if(active)bar.scrollLeft=active.offsetLeft-(bar.clientWidth-active.offsetWidth)/2;
    }
    for(const btn of root.querySelectorAll('[data-version]'))btn.onclick=()=>{
      const target=variants.find(v=>v.id===btn.dataset.version);if(!target||target===item)return;
      // Express both the eye and orbit pivot in head-relative coordinates.
      const align=(n,i)=>{
        const k=i%3;
        if(item.alignScale&&target.alignScale){
          return (target.alignOrigin[k]+(n-item.alignOrigin[k])*target.alignScale[k]/item.alignScale[k]).toFixed(6);
        }
        return (n+(target.offset?.[k]||0)-(item.offset?.[k]||0)).toFixed(6);
      };
      const coords=live&&item.pair&&target.pair&&!live.walk?.active&&(!target.noPose&&!item.noPose)?[...live.camera.position.toArray(),...live.controls.target.toArray()].map(align):[];
      location.hash=link(target)+(live?.walk?.active&&target.walk?'?walk=1':coords.length?'?pose='+coords.join(','):'');
    };
  }
  const group=projectCards(filtered().filter(entry=>splat?['splat','model'].includes(entry.type):['photo','pano'].includes(entry.type)));
  const pos=group.findIndex(entry=>projects().same(entry,item));
  if(pos>=0&&group.length>1){
    root.querySelector('.viewer').insertAdjacentHTML('beforeend',`<a class="step prev" href="${link(group[(pos+group.length-1)%group.length])}" aria-label="上一个作品">${icon('chevron-left')}</a><a class="step next" href="${link(group[(pos+1)%group.length])}" aria-label="下一个作品">${icon('chevron-right')}</a>`);
  }
  const stop=()=>{controller?.abort();live=null;stage.querySelectorAll('video').forEach(video=>video.pause());stage.replaceChildren();bottom.replaceChildren();loading.hidden=true};
  const exit=()=>{cycle++;stop();document.removeEventListener('keydown',keys);document.removeEventListener('fullscreenchange',fsChange)};cleanup=exit;
  el('info').onclick=()=>{if(el('saveList'))el('saveList').hidden=true;el('details').hidden=!el('details').hidden};el('close').onclick=()=>el('details').hidden=true;
  if(el('share'))el('share').onclick=()=>share(item,live);
  function fsChange(){el('fullscreen').innerHTML=icon(document.fullscreenElement?'minimize':'maximize');draw()}
  el('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else document.querySelector('.viewer').classList.toggle('minimal')}catch{notify('浏览器不支持全屏')}};
  document.addEventListener('fullscreenchange',fsChange);
  function keys(event){if(live?.walk?.active)return;if(['SELECT','INPUT'].includes(event.target.tagName))return;if(event.key==='Escape'){el('details').hidden=true;if(el('saveList'))el('saveList').hidden=true}if(event.key==='ArrowLeft')root.querySelector('.prev')?.click();if(event.key==='ArrowRight')root.querySelector('.next')?.click();if(event.key.toLowerCase()==='r')el('reset')?.click();if(event.key.toLowerCase()==='f')el('fullscreen').click()}
  document.addEventListener('keydown',keys);
  if(['hoyo-backshell-v34','hoyo-backshell-v33','hoyo-backshell-v32','hoyo-backshell-v31','hoyo-backshell-v30','hoyo-backshell-v29','hoyo-backshell-v28'].includes(item.id)&&new URLSearchParams(location.hash.split('?')[1]).get('quality')==='full')lite=false; if(el('quality')){el('quality').value=lite?'lite':'full';el('quality').onchange=()=>{lite=el('quality').value==='lite';load()}}
  function movie(message=''){
    cycle++;stop();const src=media(item.preview)||media(item.cover);
    stage.innerHTML=hasMovie?`<video class="screen" autoplay muted controls loop playsinline src="${esc(src)}"></video>`:`<img class="screen" src="${esc(src)}" alt="${esc(item.title)}">`;
    bottom.innerHTML=`<div class="back3d">${esc(message)}<button id="retry">${icon('box')}返回三维</button></div>`;el('retry').onclick=load;draw();
    const video=stage.querySelector('video');
    if(video&&item.previewHD&&media(item.previewHD)){
      const box=bottom.querySelector('.back3d');
      box.classList.add('withResolution');
      const select=document.createElement('select');
      select.id='movieResolution';select.setAttribute('aria-label','视频清晰度');
      select.add(new Option('流畅 720p'+sizeLabel(item.previewBytes),'720'));
      select.add(new Option('高清 1080p'+sizeLabel(item.previewHDBytes),'1080'));
      box.prepend(select);
      let resume=0,playing=true;
      const replace=()=>{
        if(video.readyState>=1){resume=video.currentTime;playing=!video.paused}
        video.pause();video.autoplay=false;
        video.onloadedmetadata=()=>{
          video.currentTime=Math.min(resume,Math.max(0,video.duration-.05));
          if(playing)video.play().catch(()=>{});
        };
        video.src=select.value==='1080'?media(item.previewHD):src;
      };
      select.onchange=replace;
      video.onerror=()=>{
        if(!video.isConnected)return;
        if(select.value==='1080'){select.value='720';replace();notify('高清暂时无法播放，已切回流畅预览')}
        else notify('预览暂时无法加载，可从下载菜单保存原片')
      };
    }
  }
  async function load(){
    const run=++cycle;stop();controller=new AbortController();const signal=controller.signal;
    el('stats').textContent=item.count?`${lite?'轻量':'高清'} · ${Number(lite?item.liteCount:item.count).toLocaleString('en-US')} 个高斯点`:labels[item.type];
    if(item.type==='photo'){
      stage.innerHTML=`<img class="screen photoView" draggable="false" src="${esc(media(item.src))}" alt="${esc(item.title)}">`;
      bottom.innerHTML=`<div class="dock">${button('minus','minus','缩小')}${button('reset','scan','适应窗口')}${button('plus','plus','放大')}</div>`;
      const img=stage.firstChild;let zoom=1,x=0,y=0;const pointers=new Map();
      const apply=()=>{const maxX=(zoom-1)*innerWidth/2,maxY=(zoom-1)*innerHeight/2;x=Math.max(-maxX,Math.min(maxX,x));y=Math.max(-maxY,Math.min(maxY,y));img.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')'};
      const adjust=value=>{zoom=Math.min(8,Math.max(1,value));apply()};
      el('minus').onclick=()=>adjust(zoom/1.4);el('plus').onclick=()=>adjust(zoom*1.4);el('reset').onclick=()=>adjust(1);
      img.onwheel=e=>{e.preventDefault();adjust(zoom*Math.exp(-e.deltaY*.001))};img.ondblclick=()=>adjust(zoom>1?1:2.5);
      img.onpointerdown=e=>{img.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
      img.onpointerup=img.onpointercancel=e=>pointers.delete(e.pointerId);
      img.onpointermove=e=>{const old=pointers.get(e.pointerId);if(!old)return;const other=[...pointers.values()].find(v=>v!==old);if(other){const dist=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);adjust(zoom*dist(e)/Math.max(dist(old),1))}else{x+=e.clientX-old.clientX;y+=e.clientY-old.clientY;apply()}pointers.set(e.pointerId,e)};
      draw();return;
    }
    if(!immersive){const src=esc(media(item.src));stage.innerHTML=item.type==='link'?`<div class="outside">${picture(item,item.cover)}<a href="${src}" class="primary" target="_blank" rel="noopener">到视频平台观看 ${icon('external-link')}</a></div>`:`<video class="screen" src="${src}" controls playsinline></video>`;draw();return}
    loading.hidden=false;loading.innerHTML=`<span id="status">正在准备场景</span><progress id="bar"></progress>${hasMovie?'<button id="skip">先看动态预览</button>':''}`;if(el('skip'))el('skip').onclick=()=>movie();
    if(media(item.cover))stage.style.backgroundImage=`linear-gradient(#0c1013aa,#0c1013aa),url("${encodeURI(media(item.cover))}")`;
    const manual=()=>el('spin')?.classList.remove('on');
    try{
      const {mount}=await import(sw?baseURL+'scene.js':'./scene.js?v=1711');if(run!==cycle)return;
      const settings=localFiles&&typeof item.walk==='string'?{...item,sky:item.sky?media(item.sky):null,walk:JSON.parse(await localFiles.get(item.walk).text())}:item;
      const result=await mount(stage,settings,sw?sw+(lite?'_lite':'')+'.glb':media(lite?item.lite:item.src),(bytes,total)=>{if(signal.aborted)return;el('status').textContent=bytes===total?'正在绘制高斯点':`场景加载中 · ${(bytes/1e6).toFixed(1)} MB`;if(total)el('bar').value=bytes/total},signal,manual,lite);
      if(run!==cycle)return;live=result;if(sw)live.model=result.mesh;loading.hidden=true;
      if(live.studio)lighting({parent:root.querySelector('.viewer'),menu:root.querySelector('.viewMenu'),getScenes:()=>[live],hardware:!!item.detachable,signal});
      live.canvas.addEventListener('webglcontextlost',()=>{if(!signal.aborted)movie('显存不足，已切换预览')},{once:true});
      const presets=item.views?.length>1?`<div class="presets">${item.views.map((view,index)=>`<button data-view="${index}" class="${index?'':'on'}">${esc(view.name)}</button>`).join('')}</div>`:'';
      bottom.innerHTML=`${presets}<div class="dock">${button('spin','rotate-3d','自动环绕','<span>环绕</span>')}${button('reset','scan','恢复初始视角','<span>复位</span>')}<em></em>${button('minus','minus','缩小')}${button('plus','plus','放大')}${hasMovie?'<em></em>'+button('movie','clapperboard','动态预览','<span>预览</span>'):''}</div>`;
      const choose=(index,immediate=false)=>{live.setMode('orbit');manual();live.view(index,immediate);for(const btn of bottom.querySelectorAll('[data-view]'))btn.classList.toggle('on',+btn.dataset.view===index)};
      if(item.arc){el('spin').title='左右巡览';el('spin').setAttribute('aria-label','左右巡览');el('spin').querySelector('span').textContent='巡览'}
      if(item.type==='pano'){
        bottom.querySelector('.dock').insertAdjacentHTML('beforeend',button('flat','image','查看展开图','<span>展开</span>'));
        el('flat').onclick=()=>{const flat=stage.querySelector('.flat');if(flat){flat.remove();el('flat').classList.remove('on')}else{stage.insertAdjacentHTML('beforeend',`<img class="screen flat" src="${esc(media(item.src))}" alt="全景展开图">`);el('flat').classList.add('on')}};
      }
      const params=new URLSearchParams(location.hash.split('?')[1]),preset=Number(params.get('view'));
      if(live.walk){
        bottom.querySelector('.dock').insertAdjacentHTML('afterbegin',button('walk','footprints','第一人称步行','<span>步行</span>')+'<em></em>');
        el('walk').onclick=()=>{live.setMode('orbit');manual();live.walk.toggle(true);el('walk').blur()};
      }
      const pose=params.get('pose')?.split(',').map(Number);
      if(pose?.length===6&&pose.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)){
        live.camera.position.fromArray(pose);live.controls.target.fromArray(pose,3);live.controls.update();live.refresh();
        for(const btn of bottom.querySelectorAll('[data-view]'))btn.classList.remove('on')
      }else if(Number.isInteger(preset)&&item.views?.[preset])choose(preset,true);
      if(live.walk&&params.get('walk')==='1')el('walk').click();
      for(const btn of bottom.querySelectorAll('[data-view]'))btn.onclick=()=>choose(+btn.dataset.view);
      el('spin').onclick=()=>live.setMode(el('spin').classList.toggle('on')?'turn':'orbit');el('reset').onclick=()=>choose(0);
      if(custom&&!localFiles){
        const {shellTools}=await import('./shell-tools.js?v=69');
        if(signal.aborted||run!==cycle)return;
        shellTools({live,signal,bottom,icon,notify,workshop,custom,item,inspect,comparison});
      }
      el('plus').onclick=()=>live.adjust(.82);el('minus').onclick=()=>live.adjust(1.22);if(el('movie'))el('movie').onclick=()=>movie();draw();
    }catch(error){if(run!==cycle)return;console.warn('场景未加载',error.message);if(!lite&&item.lite){lite=true;el('quality').value='lite';notify('正在尝试轻量版');return load()}
      if(hasMovie||item.cover)movie('三维加载失败，已切换预览');else{loading.hidden=false;loading.innerHTML='<p>请检查文件格式、网络或 WebGL 2 支持。</p><button id="retry">重新加载</button>';el('retry').onclick=load}}
  }draw();load();
}
let leaflet;
function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=reject;document.head.append(script)})}
import {wgs2gcj,gcj2wgs} from './vendor/coordinates.js';
let baseStyle='street';
async function mapPage(){
  previous='#map';document.body.className='mapping';document.title='空间地图 · 浮光图册';
  root.innerHTML=header(true)+`<main class="mapwrap"><div id="map"></div><aside><div class="map-title"><h2>空间地图 <sup id="total"></sup></h2>${button('fit','scan','查看全部位置')}</div>${filters()}<div id="places"></div></aside></main>`;bindHeader();draw();
  let map,group,paths,dead=false,hoverTimer,tile,labelsLayer;
  cleanup=()=>{dead=true;clearTimeout(hoverTimer);if(map){mapState={center:map.getCenter(),zoom:map.getZoom(),scroll:root.querySelector('aside')?.scrollTop};map.remove()}};
  leaflet??=loadScript('vendor/leaflet.js').then(()=>loadScript('vendor/leaflet.markercluster.js'));
  try{await leaflet}catch{notify('地图组件加载失败，请刷新');return}if(dead)return;
  const geo=window.L,mapRoot=el('map');
  map=geo.map('map',{zoomControl:false,worldCopyJump:true,minZoom:2,maxZoom:20,attributionControl:false}).setView([28.7,115.92],9);
  geo.control.zoom({position:'topright'}).addTo(map);geo.control.attribution({prefix:false}).addAttribution('Natural Earth').addTo(map);
  map.createPane('land');map.getPane('land').style.zIndex=150;
  fetch('vendor/land.json').then(resp=>resp.json()).then(data=>{if(!dead)geo.geoJSON(data,{pane:'land',interactive:false,style:{color:'#b1bcb6',fillColor:'#eef0e8',fillOpacity:1,weight:1}}).addTo(map)}).catch(()=>{});
  const styles={
    street:{title:'街道',url:'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',credit:'© 高德地图'},
    satellite:{title:'卫星',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',credit:'© Esri, Maxar, Earthstar Geographics'},
    osm:{title:'OSM',url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',credit:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}
  };
  const project=([lat,lng])=>baseStyle==='street'?wgs2gcj(lng,lat).reverse():[lat,lng];
  const chooser=geo.control({position:'topleft'});chooser.onAdd=()=>{
    const box=geo.DomUtil.create('div','baseSwitch');box.innerHTML=Object.entries(styles).map(([key,style])=>`<button data-base="${key}">${style.title}</button>`).join('');geo.DomEvent.disableClickPropagation(box);return box
  };chooser.addTo(map);
  function setBase(key){
    const center=map.getCenter(),actual=baseStyle==='street'?gcj2wgs(center.lng,center.lat).reverse():[center.lat,center.lng];
    if(tile)map.removeLayer(tile);if(labelsLayer)map.removeLayer(labelsLayer);baseStyle=key;
    const style=styles[key];map.setView(project(actual),map.getZoom(),{animate:false});
    mapRoot.dataset.loading='正在加载'+style.title+'底图…';
    tile=geo.tileLayer(style.url,{maxNativeZoom:key==='osm'?19:18,maxZoom:20,subdomains:'1234',attribution:style.credit,updateWhenIdle:true}).addTo(map);
    let loaded=0,errors=0;
    const ready=()=>{if(!dead&&baseStyle===key)delete mapRoot.dataset.loading};
    tile.on('tileload',()=>{loaded++;ready()});tile.on('load',ready);
    tile.on('tileerror',()=>{if(++errors===4&&!loaded&&!dead&&baseStyle===key){ready();notify('底图加载较慢，可切换其他底图')}});
    if(key==='satellite')labelsLayer=geo.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:20,opacity:.84,updateWhenIdle:true}).addTo(map);
    for(const btn of mapRoot.querySelectorAll('[data-base]'))btn.classList.toggle('active',btn.dataset.base===key);
  }
  setBase(baseStyle);
  const cover=item=>picture(item).replace('loading="lazy"','loading="eager"');
  group=geo.markerClusterGroup({maxClusterRadius:54,showCoverageOnHover:false,spiderfyDistanceMultiplier:2.25,iconCreateFunction:cluster=>{
    const members=cluster.getAllChildMarkers();const lead=members.find(m=>m.entry.type==='splat')||members[0];
    return geo.divIcon({className:'mapStack',html:cover(lead.entry)+'<b>'+members.length+'</b>',iconSize:[62,52]})
  }}).addTo(map);paths=geo.layerGroup().addTo(map);
  const fit=()=>{const bounds=group.getBounds();if(bounds.isValid())map.fitBounds(bounds,{maxZoom:16,padding:[48,52],animate:false});else map.setView([28,105],4)};el('fit').onclick=fit;
  const pins=new Map();
  function focusPin(id){
    const m=pins.get(id);if(!m)return;
    map.setView(project(m.entry.location),Math.max(17,map.getZoom()),{animate:false});
    group.zoomToShowLayer(m,()=>{if(!dead&&pins.get(id)===m)m.openPopup()})
  }
  const summary=item=>`<div class="mapSummary">${cover(item)}<strong>${esc(fullTitle(item))}</strong><small>${labels[item.type]} · ${esc(stamp(item))}</small></div>`;
  function render(refit=true){
    clearTimeout(hoverTimer);map.closePopup();group.clearLayers();paths.clearLayers();pins.clear();
    const results=projectCards(filtered(),mapState?.focus),located=results.filter(isLocated),other=results.filter(item=>!isLocated(item));
    el('total').textContent=num(located.length);
    const row=item=>`<div class="place"><a href="${link(item)}">${picture(item)}<div><strong>${esc(fullTitle(item))}</strong><small>${esc([item.place,labels[item.type],item.date].filter(Boolean).join(' · '))}</small></div></a>${isLocated(item)?`<button data-pin="${esc(item.id)}" aria-label="地图定位：${esc(fullTitle(item))}">${icon('locate-fixed')}</button>`:''}</div>`;
    el('places').innerHTML=located.map(row).join('')+(other.length?'<h4>未定位 · '+other.length+'</h4>'+other.map(row).join(''):'')+(!results.length?'<p>没有匹配的作品</p>':'');
    for(const item of located){
      const point=geo.marker(project(item.location),{alt:fullTitle(item),icon:geo.divIcon({className:'pin photoPin',html:cover(item),iconSize:[54,54],iconAnchor:[27,27],popupAnchor:[0,-22]})});point.entry=item;
      point.bindPopup(`<a class="openWork" href="${link(item)}">${summary(item)}<span>打开作品 ↗</span></a>`,{maxWidth:230,minWidth:195,autoPanPadding:[16,34]});
      point.on('mouseover',()=>{clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{if(!dead&&!point.isPopupOpen()&&map.hasLayer(point))point.bindTooltip(summary(item),{direction:'top',offset:[0,-30],className:'peek',opacity:1}).openTooltip()},420)});
      point.on('mouseout click',()=>{clearTimeout(hoverTimer);point.unbindTooltip()});
      group.addLayer(point);pins.set(item.id,point);
      if(item.path?.length>1)geo.polyline(item.path.map(project),{color:'#ff5727',weight:6}).on('click',()=>location.hash=link(item)).addTo(paths);
    }
    for(const btn of el('places').querySelectorAll('[data-pin]'))btn.onclick=()=>focusPin(btn.dataset.pin);
    if(refit)fit();draw();
  }
  group.on('clustermouseover',event=>{
    const cluster=event.layer;clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{
      if(dead||!map.hasLayer(cluster))return;
      const members=cluster.getAllChildMarkers();cluster.bindTooltip(`<strong>附近 ${members.length} 件作品</strong><div class="stackPeek">${members.slice(0,3).map(m=>cover(m.entry)).join('')}</div>点击展开`,{direction:'top',offset:[0,-28],className:'peek',opacity:1}).openTooltip()
    },380)
  });
  group.on('clustermouseout clusterclick',event=>{clearTimeout(hoverTimer);event.layer.unbindTooltip()});
  for(const btn of mapRoot.querySelectorAll('[data-base]'))btn.onclick=()=>{if(btn.dataset.base!==baseStyle){setBase(btn.dataset.base);render(false)}};
  bindFilters(()=>render());render(!mapState?.center);
  if(mapState?.center){map.setView(mapState.center,mapState.zoom,{animate:false});root.querySelector('aside').scrollTop=mapState.scroll||0}
  if(mapState?.focus)focusPin(mapState.focus);
}
function route(){
  const savedScroll=location.hash.startsWith('#work/')&&root.querySelector('.home')?scrollY:0;
  if(root.querySelector('.home'))libraryScroll=savedScroll;
  cleanup();cleanup=()=>{};window.scrollTo(0,0);document.body.className='';document.title='浮光图册 · SPLAT ATLAS';
  const hash=location.hash;if(hash==='#map')return mapPage();
  if(!localFiles&&(hash==='#docs'||hash.startsWith('#docs/'))){
    previous=hash;cleanup=renderArchive({items,root,header,bindHeader,icon,draw,notify,esc});return;
  }
  if(hash.startsWith('#work/')){const found=items.find(item=>link(item)===hash.split('?')[0]);if(found)return viewer(found);notify('这个图册中未找到该作品')}
  gallery();
}
window.onhashchange=route;
try{published=items=validate(await (await fetch('./catalog.json?v=hy278r1',{cache:'no-cache'})).json());route()}catch(error){root.innerHTML='<p class="empty">图册加载失败，请检查网络后刷新。</p>';console.error(error)}
