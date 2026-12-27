// All crops use the same rectified 2157 x 990 reference plane.
export function installPlateCompare(root, folder) {
  const labels = {
    20: ['v2.0', '原描摹', '较贴近实物轮廓。留意「房」和「妖」连在一起的笔画。'],
    21: ['v2.1', '分笔', '笔画分开了。「房」的顶点偏高，「妖」的左右间距偏大。'],
    22: ['v2.2', '精修', '「房」的顶点收低，「妖」的女旁靠近右部，「河妖」略加粗。']
  };
  // x, y, width, height in the shared plane, with equal scale on both axes.
  const views = {
    all: ['整牌', 0, 0, 2157, 990],
    trio: ['三字', 1041, 39, 1050, 482],
    fang: ['房', 978, 47, 452, 446],
    he: ['河', 1280, 47, 452, 446],
    yao: ['妖', 1671, 47, 452, 446]
  };
  const q = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const btn = (attr,key,txt,pressed) => '<button type="button" data-'+attr+'="'+key+'" aria-pressed="'+pressed+'">'+txt+'</button>';
  const versions = Object.entries(labels).map(([k,v])=>btn('cut',k,v[0]+' '+v[1],k==='22')).join('');
  const focus = Object.entries(views).map(([k,v])=>btn('focus',k,v[0],k==='trio')).join('');
  root.innerHTML = '<div class="pc-tabs" role="group" aria-label="模型版本">'+versions+'</div>'+
    '<div class="pc-sides"><button type="button" data-split="100" title="只看校正后的实拍">手机实拍</button>'+
    '<button type="button" data-split="50" aria-label="恢复左右各一半">平分</button>'+
    '<button type="button" data-split="0" title="只看模型"><span>v2.2</span> 模型</button></div>'+
    '<div class="pc-stage" role="slider" tabindex="0" aria-label="实拍覆盖比例" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-orientation="horizontal">'+
    '<div class="pc-layer pc-model"></div><div class="pc-layer pc-phone"></div>'+
    '<div class="pc-rule"></div><span class="pc-grip" aria-hidden="true"><svg viewBox="0 0 28 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M8 3 3 8l5 5m12-10 5 5-5 5"/></svg></span>'+
    '<span role="status" class="pc-status">正在对齐实拍和模型…</span></div>'+
    '<div class="pc-tools"><div class="pc-focus" role="group" aria-label="查看区域">'+focus+'</div>'+
    '<a class="pc-full" target="_blank" rel="noopener">手机原图 <span aria-hidden="true">↗</span></a></div>'+
    '<figcaption><span class="pc-tip">左右拖动分界线，点两侧名称可单独查看。</span> <span aria-live="polite" class="pc-note"></span></figcaption>';
  const stage=q('.pc-stage'), status=q('.pc-status');
  const photo=new Image();
  photo.alt='手机第 53 张近照的字牌区域，已展开校正';
  photo.draggable=false;
  q('.pc-phone').appendChild(photo);
  q('.pc-full').href=folder+'original.png';
  const models={};
  for(const key of ['22','21','20']){
    const img=models[key]=new Image();
    img.alt=labels[key][0]+' 实体网格的字牌投影';
    img.draggable=false;img.hidden=key!=='22';
    q('.pc-model').appendChild(img);
  }
  let chosen='22', pos=50, pointer=null;
  function check(){
    const active=[photo,models[chosen]];
    const failed=active.some(img=>img.src&&img.complete&&img.naturalWidth!==2157);
    const ready=active.every(img=>img.complete&&img.naturalWidth===2157&&img.naturalHeight===990);
    stage.classList.toggle('is-loading',!ready);
    status.hidden=ready;
    if(!ready)status.textContent=failed?'图像未完整载入，请刷新后重试。':'正在载入对照图…';
    stage.setAttribute('aria-busy',String(!ready));
  }
  function split(value) {
    pos=Math.max(0,Math.min(100,value));
    stage.style.setProperty('--pc-split',pos+'%');
    const n=Math.round(pos);
    stage.setAttribute('aria-valuenow',String(n));
    stage.setAttribute('aria-valuetext','左侧实拍 '+n+'%，右侧 '+labels[chosen][0]+' 模型 '+(100-n)+'%');
    stage.classList.toggle('is-end',pos===0||pos===100);
  }
  function pick(key){
    chosen=key;
    for(const b of all('[data-cut]'))b.setAttribute('aria-pressed',String(b.dataset.cut===key));
    for(const [k,img] of Object.entries(models))img.hidden=k!==key;
    q('[data-split="0"] span').textContent=labels[key][0];
    q('.pc-note').textContent=labels[key][2];
    split(pos);check();
  }
  function crop(key){
    const [name,x,y,w,h]=views[key];
    for(const b of all('[data-focus]'))b.setAttribute('aria-pressed',String(b.dataset.focus===key));
    stage.style.aspectRatio=w+' / '+h;
    stage.classList.toggle('is-letter',w===452);
    for(const [varName,value] of Object.entries({x:-100*x/w,y:-100*y/h,width:100*2157/w,height:100*990/h})){
      stage.style.setProperty('--pc-'+varName,value+'%');
    }
    stage.setAttribute('aria-label',name+'对照的实拍覆盖比例');
  }
  for(const b of all('[data-cut]'))b.onclick=()=>pick(b.dataset.cut);
  for(const b of all('[data-focus]'))b.onclick=()=>crop(b.dataset.focus);
  for(const b of all('[data-split]'))b.onclick=()=>split(Number(b.dataset.split));
  function move(e){
    const box=stage.getBoundingClientRect();
    split(100*(e.clientX-box.left)/box.width);
  }
  stage.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||pointer!==null)return;
    pointer=e.pointerId;
    stage.setPointerCapture(pointer);
    stage.classList.add('is-dragging');
    move(e);
  };
  stage.onpointermove=e=>{if(e.pointerId===pointer)move(e)};
  stage.onpointerup=e=>{if(e.pointerId===pointer){move(e);release()}};
  function release(){pointer=null;stage.classList.remove('is-dragging')}
  stage.onpointercancel=stage.onlostpointercapture=e=>{if(e.pointerId===pointer)release()};
  stage.onkeydown=e=>{
    const delta=e.shiftKey?10:1;
    const values={ArrowRight:pos+delta,ArrowUp:pos+delta,ArrowLeft:pos-delta,ArrowDown:pos-delta,Home:0,End:100,PageUp:pos+10,PageDown:pos-10,' ':50};
    if(!Object.prototype.hasOwnProperty.call(values,e.key))return;
    e.preventDefault();split(values[e.key]);
  };
  crop('trio');pick('22');
  const load=(img,file)=>{img.onload=img.onerror=check;img.src=folder+file};
  load(photo,'phone.png');
  for(const key of ['22','21','20'])load(models[key],'model'+key+'.webp');
  check();
}
