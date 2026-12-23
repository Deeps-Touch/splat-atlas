const root=document.querySelector('#app');
const labels={splat:'高斯泼溅',photo:'照片',video:'视频',pano:'360° 全景','pano-video':'360° 视频',link:'外部视频'};
const glyphs={splat:'box',photo:'image',video:'film',pano:'orbit','pano-video':'view',link:'external-link'};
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
function media(value){
  if(!value)return '';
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
function header(map=false){return `<header><div class="wrap bar"><a href="#gallery" class="brand"><img src="mark.svg" alt=""><strong>浮光图册</strong><small>SPLAT ATLAS</small></a>
  <nav><a href="#gallery" class="${map?'':'active'}">${icon('layout-grid')}作品集</a><a href="#map" class="${map?'active':''}">${icon('map')}空间地图</a></nav>
  <div class="actions"><button id="library" title="${localFiles?'切回公开图册':'选择带有 catalog.json 的本地文件夹，仅在此设备读取'}">${icon(localFiles?'globe':'folder-open')}<span>${localFiles?'公开图册':'本地图册'}</span></button><input type="file" webkitdirectory multiple hidden id="folder"><a class="git" title="GitHub 源码" aria-label="GitHub 源码" href="https://github.com/Deeps-Touch/splat-atlas" target="_blank" rel="noopener">${icon('github')}</a></div></div></header>`}
function switchLibrary(next,files){cleanup();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();items=next;localFiles=files;query=kind='';route()}
function bindHeader(){
  el('library').onclick=()=>localFiles?switchLibrary(published,null):el('folder').click();
  el('folder').onchange=async event=>{try{
    const files=new Map(Array.from(event.target.files,file=>[file.webkitRelativePath.split('/').slice(1).join('/'),file]));
    if(!files.has('catalog.json'))throw Error('所选目录根部需要有 catalog.json');
    const next=validate(JSON.parse(await files.get('catalog.json').text()));
    for(const item of next)if(!/^https?:\/\//i.test(item.src)&&!files.has(item.src.replace(/^\.\//,'')))throw Error('缺少文件：'+item.src);
    switchLibrary(next,files);notify('已在本机读取 '+next.length+' 件作品');
  }catch(error){notify(error.message)}};
}
async function share(item,live){
  if(localFiles)return notify('本地作品仅此设备可见，发布后即可分享');
  const pose=live?[...live.camera.position.toArray(),...live.controls.target.toArray()].map(value=>value.toFixed(5)).join(','):'';
  const url=new URL(link(item)+(pose?'?pose='+pose:''),location.href).href;
  try{if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:item.title+' · 浮光图册',url});else{await navigator.clipboard.writeText(url);notify('作品链接已复制')}}catch(error){if(error.name!=='AbortError')window.prompt('复制作品链接',url)}
}
function picture(item,path=item.thumbnail||item.cover){return media(path)?`<img loading="lazy" src="${esc(media(path))}" alt="${esc(item.title)}">`:`<span class="placeholder">${icon(glyphs[item.type])}</span>`}
function filtered(){return items.filter(item=>(!kind||item.type===kind)&&[item.title,item.series,item.date,item.description,item.place].join(' ').toLowerCase().includes(query.toLowerCase().trim()))}
function filters(){return `<div class="filters"><label>${icon('search')}<input id="search" type="search" placeholder="搜索作品" value="${esc(query)}" aria-label="搜索作品"></label><select id="kind" aria-label="作品类型"><option value="">全部类型</option>${[...new Set(items.map(item=>item.type))].map(type=>`<option ${kind===type?'selected':''} value="${type}">${labels[type]}</option>`).join('')}</select></div>`}
function bindFilters(render){el('search').oninput=event=>{query=event.target.value;render()};el('kind').onchange=event=>{kind=event.target.value;render()}}
function card(item){return `<a class="card" href="${link(item)}"><div class="thumb">${picture(item)}${item.preview?`<video muted loop playsinline preload="none" data-src="${esc(media(item.preview))}"></video>`:''}<span class="badge">${icon(glyphs[item.type])}${item.type==='splat'?'3DGS':labels[item.type]}</span></div><div class="caption"><div><h3>${esc(item.title)}</h3><small>${esc([item.series,item.date?.replaceAll('-','.')].filter(Boolean).join('　/　'))}</small></div>${icon('arrow-up-right')}</div></a>`}
function gallery(){
  const item=items[0];previous='#gallery';
  const hero=!item?'':`<section class="hero"><div class="reel">${picture(item,item.cover)}${item.preview?`<video id="film" muted playsinline loop preload="metadata" poster="${esc(media(item.cover))}" src="${esc(media(item.preview))}"></video>`:''}</div><div class="shade"></div>
    <div class="heroText"><div class="kicker"><b></b> 精选作品 <span>/</span> ${esc(item.date?.replaceAll('-','.'))}</div><h1>${esc(item.title)}</h1>
    <div class="sub">${icon(glyphs[item.type])}${labels[item.type]}<em></em>${esc(item.series||'个人作品')}${item.count?`<em></em>${Number(item.count).toLocaleString('en-US')} 点`:''}</div>
    <div class="heroActions"><a class="primary" href="${link(item)}">${item.type==='splat'?'进入三维场景':'打开作品'} ${icon('arrow-up-right')}</a>${localFiles?'':button('share','share-2','分享作品')}</div></div>
    ${item.preview?`<div class="movie">${button('play','play','播放预览')}<span>动态预览</span><div><i id="progress"></i></div></div>`:''}</section>`;
  root.innerHTML=header()+`<main class="wrap home">${hero}<div class="tools"><h2>${localFiles?'本地作品':'全部作品'} <sup id="number"></sup></h2>${filters()}<div class="switch">${button('grid','layout-grid','网格视图')}${button('list','list','列表视图')}</div></div><div id="cards"></div><footer><span>© Deeps-Touch</span><span>浮光图册　/　SPLAT ATLAS</span></footer></main>`;
  if(item?.views?.some(view=>view.image)){
    document.querySelector('.hero').insertAdjacentHTML('afterend',`<section class="angles"><div class="angleLabel"><small>CAMERA INDEX</small><h2>选个角度</h2></div><div class="angleGrid">${item.views.map((view,i)=>view.image?`<a href="${link(item)}?view=${i}" class="angle"><img src="${esc(media(view.image))}" alt=""><div><small>${num(i+1)}</small><strong>${esc(view.name)}</strong></div>${icon('arrow-up-right')}</a>`:'').join('')}</div></section>`);
  }
  bindHeader();if(el('share'))el('share').onclick=()=>share(item);
  const video=el('film');if(video){
    const sync=()=>{if(!video.isConnected)return;const label=video.paused?'播放预览':'暂停预览';el('play').innerHTML=icon(video.paused?'play':'pause');el('play').title=label;el('play').setAttribute('aria-label',label);draw()};
    video.onplay=video.onpause=sync;video.ontimeupdate=()=>{if(video.isConnected)el('progress').style.width=(100*video.currentTime/video.duration)+'%'};
    el('play').onclick=()=>video.paused?video.play().catch(()=>notify('无法播放预览')):video.pause();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData)video.play().catch(sync);
  }
  const render=()=>{
    const results=filtered();el('number').textContent=num(results.length);el('cards').className=layout;
    el('cards').innerHTML=results.map(card).join('')||'<p class="empty">没有匹配的作品</p>';
    for(const mode of ['grid','list']){el(mode).classList.toggle('selected',layout===mode);el(mode).onclick=()=>{layout=mode;render()}}
    for(const clip of el('cards').querySelectorAll('video')){
      const parent=clip.closest('a');parent.onmouseenter=parent.onfocus=()=>{if(!clip.src)clip.src=clip.dataset.src;clip.play().catch(()=>{})};clip.onplaying=()=>clip.classList.add('visible');parent.onmouseleave=parent.onblur=()=>{clip.pause();clip.classList.remove('visible')};
    }draw();
  };bindFilters(render);render();cleanup=()=>{if(video){video.ontimeupdate=video.onplay=video.onpause=null;video.pause()}for(const clip of root.querySelectorAll('.thumb video'))clip.pause()};
}
function viewer(item){
  const splat=item.type==='splat',immersive=splat||item.type.startsWith('pano'),hasMovie=!!media(item.preview);
  let lite=!!item.lite&&(matchMedia('(max-width:850px),(pointer:coarse)').matches||navigator.connection?.saveData===true),controller,live,cycle=0;
  document.body.className='viewing';document.title=item.title+' · '+(item.id==='1223-babaozhou'?'12.23 高斯测试':'浮光图册');
  const external=safeURL(item.original||'');
  root.innerHTML=`<main class="viewer"><div id="stage"></div><div class="topView"><a href="${previous}" class="round" aria-label="返回">${icon('arrow-left')}</a><div class="viewName"><strong>${esc(item.title)}</strong><small>${esc([labels[item.type],item.date].filter(Boolean).join('　·　'))}</small></div><div class="viewMenu">${item.lite?'<select id="quality" aria-label="模型画质"><option value="lite">轻量</option><option value="full">高清</option></select>':''}${button('info','info','作品信息')}${localFiles?'':button('share','share-2','分享作品')}${button('fullscreen','maximize','全屏')}</div></div>
  <div id="loading" role="status"></div><div id="bottom"></div><article hidden id="details"><div class="map-title"><h2>${esc(item.title)}</h2>${button('close','x','关闭')}</div><p>${esc(item.description||item.series)}</p><p id="stats"></p>${item.place?`<p>${esc(item.place)}</p>`:''}${item.original&&external?`<a href="${esc(external)}" target="_blank" rel="noopener">打开原件链接 ↗</a>`:''}${localFiles&&item.archive?`<p>本地原件：${esc(item.archive)}</p>`:''}${immersive?'<hr><p>拖动旋转，滚轮或按钮缩放。高斯场景支持双指捏合、双指平移和鼠标右键平移。按 R 复位，按 F 切换全屏。</p>':''}</article></main>`;
  const stage=el('stage'),bottom=el('bottom'),loading=el('loading');
  const stop=()=>{controller?.abort();live=null;stage.querySelectorAll('video').forEach(video=>video.pause());stage.replaceChildren();bottom.replaceChildren();loading.hidden=true};
  const exit=()=>{cycle++;stop();document.removeEventListener('keydown',keys);document.removeEventListener('fullscreenchange',fsChange)};cleanup=exit;
  el('info').onclick=()=>el('details').hidden=!el('details').hidden;el('close').onclick=()=>el('details').hidden=true;
  if(el('share'))el('share').onclick=()=>share(item,live);
  function fsChange(){el('fullscreen').innerHTML=icon(document.fullscreenElement?'minimize':'maximize');draw()}
  el('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else document.querySelector('.viewer').classList.toggle('minimal')}catch{notify('浏览器不支持全屏')}};
  document.addEventListener('fullscreenchange',fsChange);
  function keys(event){if(event.target.tagName==='SELECT')return;if(event.key==='Escape')el('details').hidden=true;if(event.key.toLowerCase()==='r')el('reset')?.click();if(event.key.toLowerCase()==='f')el('fullscreen').click()}
  document.addEventListener('keydown',keys);
  if(el('quality')){el('quality').value=lite?'lite':'full';el('quality').onchange=()=>{lite=el('quality').value==='lite';load()}}
  function movie(message=''){
    cycle++;stop();const src=media(item.preview)||media(item.cover);
    stage.innerHTML=hasMovie?`<video class="screen" autoplay muted controls loop playsinline src="${esc(src)}"></video>`:`<img class="screen" src="${esc(src)}" alt="${esc(item.title)}">`;
    bottom.innerHTML=`<div class="back3d">${esc(message)}<button id="retry">${icon('box')}返回三维</button></div>`;el('retry').onclick=load;draw();
  }
  async function load(){
    const run=++cycle;stop();controller=new AbortController();const signal=controller.signal;
    el('stats').textContent=item.count?`${lite?'轻量':'高清'} · ${Number(lite?item.liteCount:item.count).toLocaleString('en-US')} 个高斯点`:labels[item.type];
    if(!immersive){const src=esc(media(item.src));stage.innerHTML=item.type==='link'?`<div class="outside">${picture(item,item.cover)}<a href="${src}" class="primary" target="_blank" rel="noopener">到视频平台观看 ${icon('external-link')}</a></div>`:item.type==='photo'?`<img class="screen" src="${src}" alt="${esc(item.title)}">`:`<video class="screen" src="${src}" controls playsinline></video>`;draw();return}
    loading.hidden=false;loading.innerHTML=`<span id="status">正在准备场景</span><progress id="bar"></progress>${hasMovie?'<button id="skip">先看动态预览</button>':''}`;if(el('skip'))el('skip').onclick=()=>movie();
    if(media(item.cover))stage.style.backgroundImage=`linear-gradient(#0c1013aa,#0c1013aa),url("${encodeURI(media(item.cover))}")`;
    const manual=()=>el('spin')?.classList.remove('on');
    try{
      const {mount}=await import('./scene.js');if(run!==cycle)return;
      const result=await mount(stage,item,media(lite?item.lite:item.src),(bytes,total)=>{if(signal.aborted)return;el('status').textContent=bytes===total?'正在绘制高斯点':`场景加载中 · ${(bytes/1e6).toFixed(1)} MB`;if(total)el('bar').value=bytes/total},signal,manual,lite);
      if(run!==cycle)return;live=result;loading.hidden=true;
      live.canvas.addEventListener('webglcontextlost',()=>{if(!signal.aborted)movie('显存不足，已切换预览')},{once:true});
      const presets=item.views?.length>1?`<div class="presets">${item.views.map((view,index)=>`<button data-view="${index}" class="${index?'':'on'}">${esc(view.name)}</button>`).join('')}</div>`:'';
      bottom.innerHTML=`${presets}<div class="dock">${button('spin','rotate-3d','自动环绕','<span>环绕</span>')}${button('reset','scan','恢复初始视角','<span>复位</span>')}<em></em>${button('minus','minus','缩小')}${button('plus','plus','放大')}${hasMovie?'<em></em>'+button('movie','clapperboard','动态预览','<span>预览</span>'):''}</div>`;
      const choose=(index,immediate=false)=>{live.setMode('orbit');manual();live.view(index,immediate);for(const btn of bottom.querySelectorAll('[data-view]'))btn.classList.toggle('on',+btn.dataset.view===index)};
      const params=new URLSearchParams(location.hash.split('?')[1]),preset=Number(params.get('view'));
      const pose=params.get('pose')?.split(',').map(Number);
      if(pose?.length===6&&pose.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)){
        live.camera.position.fromArray(pose);live.controls.target.fromArray(pose,3);live.controls.update();live.refresh();
        for(const btn of bottom.querySelectorAll('[data-view]'))btn.classList.remove('on')
      }else if(Number.isInteger(preset)&&item.views?.[preset])choose(preset,true);
      for(const btn of bottom.querySelectorAll('[data-view]'))btn.onclick=()=>choose(+btn.dataset.view);
      el('spin').onclick=()=>live.setMode(el('spin').classList.toggle('on')?'turn':'orbit');el('reset').onclick=()=>choose(0);
      el('plus').onclick=()=>live.adjust(.82);el('minus').onclick=()=>live.adjust(1.22);if(el('movie'))el('movie').onclick=()=>movie();draw();
    }catch(error){if(run!==cycle)return;console.warn('场景未加载',error.message);if(!lite&&item.lite){lite=true;el('quality').value='lite';notify('正在尝试轻量版');return load()}
      if(hasMovie||item.cover)movie('三维加载失败，已切换预览');else{loading.hidden=false;loading.innerHTML='<p>请检查文件格式、网络或 WebGL 2 支持。</p><button id="retry">重新加载</button>';el('retry').onclick=load}}
  }draw();load();
}
let leaflet;
function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=reject;document.head.append(script)})}
async function mapPage(){
  previous='#map';document.body.className='mapping';document.title='空间地图 · 浮光图册';
  root.innerHTML=header(true)+`<main class="mapwrap"><div id="map"></div><aside><div class="map-title"><h2>空间地图</h2>${button('fit','scan','查看全部位置')}</div>${filters()}<div id="places"></div></aside></main>`;bindHeader();draw();
  let map,group,paths,dead=false;cleanup=()=>{dead=true;map?.remove()};
  leaflet??=loadScript('vendor/leaflet.js').then(()=>loadScript('vendor/leaflet.markercluster.js'));
  try{await leaflet}catch{notify('地图组件加载失败，请刷新');return}if(dead)return;
  const geo=window.L;map=geo.map('map',{zoomControl:false,worldCopyJump:true,minZoom:2,maxZoom:19,attributionControl:false}).setView([28,105],4);
  geo.control.zoom({position:'topright'}).addTo(map);geo.control.attribution({prefix:false}).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Natural Earth').addTo(map);
  const tiles=geo.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,updateWhenIdle:true,className:'basemap'}).addTo(map);
  fetch('vendor/land.json').then(resp=>resp.json()).then(data=>{if(dead)return;map.createPane('land');map.getPane('land').style.zIndex=150;geo.geoJSON(data,{pane:'land',interactive:false,style:{color:'#b1bcb6',fillColor:'#eef0e8',fillOpacity:1,weight:1}}).addTo(map)}).catch(()=>{});
  let shown=false,loaded=0;tiles.on('tileload',()=>loaded++);tiles.on('tileerror',()=>{if(!shown&&!loaded){shown=true;notify('街道底图暂不可用，保留离线轮廓和作品位置')}});
  group=geo.markerClusterGroup({maxClusterRadius:62,showCoverageOnHover:false,iconCreateFunction:cluster=>geo.divIcon({className:'cluster',html:String(cluster.getChildCount()),iconSize:[42,42]})}).addTo(map);paths=geo.layerGroup().addTo(map);
  const fit=()=>{const bounds=group.getBounds();if(bounds.isValid())map.fitBounds(bounds,{maxZoom:15,padding:[70,70]});else map.setView([28,105],4)};el('fit').onclick=fit;
  function render(){
    group.clearLayers();paths.clearLayers();const results=filtered(),located=results.filter(isLocated),other=results.filter(item=>!isLocated(item));
    const row=item=>`<div class="place"><a href="${link(item)}">${picture(item)}<div><strong>${esc(item.title)}</strong><small>${esc(item.place||labels[item.type])}</small></div></a>${isLocated(item)?`<button data-pin="${esc(item.id)}" aria-label="定位到作品">${icon('locate-fixed')}</button>`:`<a href="${link(item)}" aria-label="打开作品">${icon('arrow-up-right')}</a>`}</div>`;
    el('places').innerHTML=`<h4>已定位 · ${located.length}</h4>${located.map(row).join('')}${other.length?`<h4>未定位 · ${other.length}</h4>${other.map(row).join('')}`:''}${!results.length?'<p>没有匹配的作品</p>':!located.length?'<p>当前作品没有坐标，可从列表直接查看。</p>':''}`;
    const pins=new Map();for(const item of located){
      const point=geo.marker(item.location,{title:item.title,icon:geo.divIcon({className:'pin',html:picture(item),iconSize:[54,54],iconAnchor:[27,54]})});
      point.bindPopup(`<a class="popup" href="${link(item)}">${picture(item)}<strong>${esc(item.title)} ↗</strong><small>${esc(item.place||labels[item.type])}</small></a>`);group.addLayer(point);pins.set(item.id,point);
      if(item.path?.length>1)geo.polyline(item.path,{color:'#ff5727',weight:6}).on('click',()=>location.hash=link(item)).addTo(paths);
    }
    for(const btn of el('places').querySelectorAll('button'))btn.onclick=()=>{const marker=pins.get(btn.dataset.pin);group.zoomToShowLayer(marker,()=>{map.panTo(marker.getLatLng());marker.openPopup()})};fit();draw();
  }bindFilters(render);render();
}
function route(){
  cleanup();cleanup=()=>{};window.scrollTo(0,0);document.body.className='';document.title='浮光图册 · SPLAT ATLAS';
  const hash=location.hash;if(hash==='#map')return mapPage();
  if(hash.startsWith('#work/')){const found=items.find(item=>link(item)===hash.split('?')[0]);if(found)return viewer(found);notify('这个图册中未找到该作品')}
  gallery();
}
window.onhashchange=route;
try{published=items=validate(await (await fetch('./catalog.json',{cache:'no-cache'})).json());route()}catch(error){root.innerHTML='<p class="empty">图册加载失败，请检查网络后刷新。</p>';console.error(error)}
