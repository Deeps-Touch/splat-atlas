import {installPlateCompare} from './plate.js?v=57';
import {projects as originalProjects} from './records/index.js?v=179r1';
const projects=originalProjects.map(p=>p.id!=='hoyo-backshell'||p.works.some(w=>w.id==='hoyo-backshell-v28')?p:{...p,
 works:[{"id":"hoyo-backshell-v34","prompt":"run-hoyo-backshell-v34","label":"v2.7.8 双侧耳后"},{"id": "hoyo-backshell-v33", "prompt": "run-hoyo-backshell-v33", "label": "v2.7.7 舌根硬直角"}, {"id": "hoyo-backshell-v32", "prompt": "run-hoyo-backshell-v32", "label": "v2.7.6 实物贴合试装"},{id:'hoyo-backshell-v31',prompt:'run-hoyo-backshell-v31',label:'v2.7.5 舌背及窄棱精修'},{id:'hoyo-backshell-v30',prompt:'run-hoyo-backshell-v30',label:'v2.7.4 锁舌内退'},{id:'hoyo-backshell-v29',prompt:'run-hoyo-backshell-v29',label:'v2.7.3 锁舌双阶'},{id:'hoyo-backshell-v28',prompt:'run-hoyo-backshell-v28',label:'v2.7.2 锁舌直边'},...p.works],
 docs:[{"id": "run-hoyo-backshell-v34", "title": "河妖 v2.7.8 · 舌根硬直角", "source": "2027.01.02", "note": "两侧同步回缩和内收", "kind": "prompt", "chars": 294, "file": "records/hoyo-backshell/run-hoyo-backshell-v34.txt", "name": "河妖_v2.7.8_舌根硬直角.txt"},{"id": "run-hoyo-backshell-v33", "title": "河妖 v2.7.7 · 舌根硬直角", "source": "2027.01.02", "note": "舌根两侧斜面改硬直角", "kind": "prompt", "chars": 837, "file": "records/hoyo-backshell/run-hoyo-backshell-v33.txt", "name": "河妖_v2.7.7_舌根硬直角.txt"}, {"id": "run-hoyo-backshell-v32", "title": "河妖 v2.7.6 · 实物贴合试装", "source": "2027.01.02", "note": "下移锁舌、调整耳后贴合", "kind": "prompt", "chars": 745, "file": "records/hoyo-backshell/run-hoyo-backshell-v32.txt", "name": "河妖_v2.7.6_实物贴合试装.txt"},{id:'run-hoyo-backshell-v31',title:'河妖 v2.7.5 · 舌背及窄棱精修',source:'2027.01.01',note:'舌尖厚度与窄棱让位',kind:'prompt',chars:830,file:'records/hoyo-backshell/run-hoyo-backshell-v31.txt',name:'河妖_v2.7.5_舌背及窄棱精修.txt'},{id:'run-hoyo-backshell-v30',title:'河妖 v2.7.4 · 锁舌内退',source:'2027.01.01',note:'锁舌位置与台阶贴合',kind:'prompt',chars:704,file:'records/hoyo-backshell/run-hoyo-backshell-v30.txt',name:'河妖_v2.7.4_锁舌内退.txt'},{id:'run-hoyo-backshell-v29',title:'河妖 v2.7.3 · 锁舌双阶',source:'2027.01.01',note:'台阶近看与试装',kind:'prompt',chars:664,file:'records/hoyo-backshell/run-hoyo-backshell-v29.txt',name:'河妖_v2.7.3_锁舌双阶.txt'},{id:'run-hoyo-backshell-v28',title:'河妖 v2.7.2 · 锁舌直边',source:'2027.01.01',note:'锁舌、舌根与锁座试装',kind:'prompt',chars:771,file:'records/hoyo-backshell/run-hoyo-backshell-v28.txt',name:'河妖_v2.7.2_锁舌直边.txt'},...p.docs]});

const groups=[
  ['prompt','版本提示词','file-text'],
  ['history','历史原稿','history'],
  ['chat','工程对话','messages-square'],
  ['report','实测与记录','notebook-text']
];
const shell=project=>project.id==='hoyo-backshell';
const kinds=project=>shell(project)?[
  ['manual','AI 制作手册','book-open'],groups[0],['reference','参考库','library'],
  ['chat','项目对话','messages-square'],['report','工作报告','notebook-text'],groups[1]
]:groups;
const category=(project,key)=>kinds(project).find(([type])=>type===key)?.[1]||'其他资料';
const master=project=>shell(project)&&project.docs.find(d=>d.id==='hoyo-master');
const all=projects.flatMap(project=>project.docs.map(doc=>({project,doc})));
const firstWork=project=>project.works[0]||{id:'project-'+project.id,prompt:project.docs[0].id,standalone:true};
function lookup(id){
  const group=projects.find(g=>'project-'+g.id===id);
  if(group){
    const work=firstWork(group);
    return {project:group,work,doc:master(group)||group.docs.find(d=>d.id===work.prompt)};
  }
  const project=projects.find(g=>g.works.some(w=>w.id===id));
  if(!project)return null;
  const work=project.works.find(w=>w.id===id);
  return {project,work,doc:project.docs.find(d=>d.id===work.prompt)};
}
const page=(work,doc)=>'#docs/'+encodeURIComponent(work.id)+(doc&&doc.id!==work.prompt?'?doc='+encodeURIComponent(doc.id):'');
const projectPage=p=>p.id==='zhuoliang-backshell'?page(firstWork(p),p.docs[0]):master(p)?page(p.works.find(w=>w.id==='hoyo-backshell-v26')||firstWork(p),master(p)):page(firstWork(p));
export function filesFor(item,{icon,esc}){
  const info=lookup(item.id);
  if(!info?.doc)return null;
  const {project,work,doc}=info;
  const current=item.projectId==='zhuoliang-backshell'||['hoyo-backshell-v22','hoyo-backshell-v23','hoyo-backshell-v24','hoyo-backshell-v25','hoyo-backshell-v26'].includes(item.id);
  const label=current?'工作报告与工程资料':project.docs.some(d=>d.kind==='chat')?'工程对话与历史资料':'版本提示词与制作记录';
  const more='<a class="record-more" href="'+page(work,current?project.docs.find(d=>d.id===(project.id==='zhuoliang-backshell'?(item.id==='zhuoliang-backshell-v10c'?'zl-opt2':doc.id==='zl-fair-brief'?'zl-fair':doc.id==='zl-rib-brief'?'zl-rib':'zl-report'):'hoyo-report')):undefined)+'">'+icon('book-open')+'<span>'+label+'</span></a>';
  const direct='<a class="record-download" href="'+esc(doc.file)+'" download="'+esc(doc.name)+'">'+icon('file-down')+'<span>本版提示词 · TXT</span></a>';
  if(['hoyo-backshell-v33','hoyo-backshell-v32'].includes(item.id))return {more:'<a class="record-more" href="/longtail-tit/designer/change/">'+icon('book-open')+'<span>舌根对比与操作说明</span></a>'+more,direct:direct.replace('本版提示词','本版制作记录')};
  if(item.id==='hoyo-backshell-v31')return {more:'<a class="record-more" href="docs/hoyo275.html">'+icon('book-open')+'<span>锁舌图文说明与试件</span></a>'+more,direct};
  if(item.id==='hoyo-backshell-v30')return {more:'<a class="record-more" href="docs/hoyo274.html">'+icon('book-open')+'<span>锁舌图文说明与试件</span></a>'+more,direct};
  if(item.id==='hoyo-backshell-v29')return {more:'<a class="record-more" href="docs/hoyo273.html">'+icon('book-open')+'<span>台阶图文说明与试件</span></a>'+more,direct};
  if(item.id==='hoyo-backshell-v28')return {more:'<a class="record-more" href="docs/hoyo272.html">'+icon('book-open')+'<span>锁舌图文说明与试件</span></a>'+more,direct};
  if(['zhuoliang-backshell-v17','hoyo-backshell-v27'].includes(item.id))return {more:'<a class="record-more" href="docs/review179.html">'+icon('book-open')+'<span>双壳修订手册</span></a>'+more,direct};
  return {more,direct};
}

// Only insert text nodes for archive contents. Table markup is limited to pipe-delimited records.
function archiveBody(raw){
  // Legacy TXT packages have a short two-line cover and a divider. Newer files
  // are plain text. Never discard sections separated by rules inside a document.
  const txt=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  return txt.replace(/^[^\n]*　\/　[^\n]*\n[^\n]*\n[ \t\n]*─{12,}[ \t]*\n/,'').trim();
}
function inlineText(el,text){
  const tokens=/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>，。！？、）】」”]+)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/ig;
  let last=0;
  for(const match of text.matchAll(tokens)){
    const [tok,label,href,url,bold,code]=match;
    el.append(text.slice(last,match.index));
    const node=document.createElement(code?'code':bold?'strong':'a');
    node.textContent=code||bold||label||url;
    if(href||url){node.href=href||url;node.target='_blank';node.rel='noopener noreferrer'}
    el.append(node);last=match.index+tok.length;
  }
  el.append(text.slice(last));
}
function renderText(container,body,enhanced=false){
  const parts=body.split('\n'), out=document.createDocumentFragment();
  const append=(node,tag,text)=>{const e=document.createElement(tag);e.textContent=text;node.append(e);return e};
  const columns=line=>line.trim().slice(1,-1).split('|').map(c=>c.trim());
  let chat=null;
  const headings=[];
  for(let i=0;i<parts.length;i++){
    const l=parts[i].trim();
    if(!l||l==='---')continue;
    if(enhanced&&l.startsWith('```')){
      const lines=[];while(++i<parts.length&&!parts[i].trim().startsWith('```'))lines.push(parts[i]);
      append(out,'pre',lines.join('\n'));continue;
    }
    if(/^#{1,3} /.test(l)){
      chat=null;const title=append(out,'h4',l.replace(/^#+ /,''));
      if(enhanced)headings.push({node:title,level:l.indexOf(' '),start:i});continue;
    }
    if(l==='【委托人】'||l==='【助手】'){
      chat=append(out,'div','');chat.className='doc-speech'+(l==='【委托人】'?' user':'');
      append(chat,'strong',l.slice(1,-1));continue;
    }
    if(l.startsWith('|')&&/^\|[-: |]+\|$/.test(parts[i+1]?.trim()||'')){
      const wrap=append(out,'div','');wrap.className='doc-table';wrap.tabIndex=0;
      const table=append(wrap,'table',''),head=append(table,'thead',''),row=append(head,'tr','');
      for(const cell of columns(l))append(row,'th',cell);
      const tbody=append(table,'tbody','');i++;
      while(parts[i+1]?.trim().startsWith('|')){
        const tr=append(tbody,'tr','');for(const c of columns(parts[++i])){
          const cell=append(tr,'td',enhanced?'':c);
          if(enhanced)inlineText(cell,c);
        }
      }
      continue;
    }
    const line=l.replace(/^- /,'•  '),p=append(chat||out,'p',enhanced?'':line);
    if(enhanced)inlineText(p,line);
    if(l.startsWith('- '))p.className='doc-bullet';
  }
  container.replaceChildren(out);
  return headings.filter(h=>h.level>=2).length>=2?headings.filter(h=>h.level>=2):headings;
}
async function copy(text,notify,msg){
  try{await navigator.clipboard.writeText(text);notify(msg)}
  catch{notify('浏览器未允许复制，可手动选择正文或下载 TXT')}
}
// A local section picker does not collide with the application's hash router.
function wireOutline(box,headings,body,notify,signal){
  if(headings.length<2)return;
  const select=box.querySelector('select'),lines=body.split('\n');
  const numbered=headings.filter(h=>h.level===2&&/^\d{2}\s/.test(h.node.textContent)).length>=2;
  const major=h=>numbered?h.level===2&&/^\d{2}\s/.test(h.node.textContent):h.level<=2;
  const copySection=box.querySelector('[data-section-copy]');
  headings.forEach((h,i)=>{
    const nested=!major(h)&&headings.some(major),title=h.node.textContent;
    const option=new Option((nested?'　　':'')+title,i);
    if(!nested)option.className='doc-chapter';
    select.add(option);h.node.classList.add('doc-anchor',nested?'doc-subhead':'doc-chapter');
    h.end=(major(h)?headings.slice(i+1).find(major):headings[i+1])?.start??lines.length;
  });
  box.hidden=false;
  const prev=box.querySelector('[data-step="-1"]'),next=box.querySelector('[data-step="1"]');
  const update=i=>{
    select.selectedIndex=i;prev.disabled=i===0;next.disabled=i===headings.length-1;
    box.querySelector('small').textContent=(i+1)+' / '+headings.length;
    const label=headings[i].end>(headings[i+1]?.start??lines.length)?'复制本章':'复制本节';
    copySection.querySelector('span').textContent=label;
    copySection.title=label;copySection.setAttribute('aria-label',label);
  };
  const jump=i=>{
    if(!headings[i])return;
    headings[i].node.scrollIntoView({block:'start'});lastScroll=scrollY;update(i);
  };
  select.onchange=()=>jump(select.selectedIndex);
  prev.onclick=()=>jump(select.selectedIndex-1);next.onclick=()=>jump(select.selectedIndex+1);
  copySection.onclick=()=>{
    const i=select.selectedIndex;
    copy(lines.slice(headings[i].start,headings[i].end).join('\n').trim(),notify,'已'+copySection.title);
  };
  let frame=0,lastScroll=scrollY;
  function track(){
    frame=0;
    if(Math.abs(lastScroll-scrollY)<3)return;
    lastScroll=scrollY;
    const limit=Math.max(82,box.getBoundingClientRect().height+30);
    let i=0;
    while(i+1<headings.length&&headings[i+1].node.getBoundingClientRect().top<=limit)i++;
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)i=headings.length-1;
    update(i);
  }
  addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(track)},{passive:true,signal});
  signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});update(0);
}
export function renderArchive({items,root,header,bindHeader,icon,draw,notify,esc}){
  const [path,args]=location.hash.split('?');
  const id=path.split('/')[1]||(master(projects[0])?'project-'+projects[0].id:firstWork(projects[0]).id);
  let info=lookup(id);
  if(!info){notify('未找到这个版本，已打开首个项目');info=lookup(firstWork(projects[0]).id)}
  const {project:g}=info;
  const param=new URLSearchParams(args).get('doc');
  const isZl=g.id==='zhuoliang-backshell',enhanced=shell(g)||isZl,doc=g.docs.find(d=>d.id===param)||info.doc||g.docs[0];
  const latest=g.works.find(w=>w.id==='hoyo-backshell-v26');
  const work=(doc.id==='hoyo-report'&&latest)||(isZl&&info.work.prompt===doc.id&&info.work)||g.works.find(w=>w.prompt===doc.id)||(doc===master(g)&&id==='project-'+g.id&&g.works.find(w=>w.id==='hoyo-backshell-v26'))||info.work;
  const href=d=>isZl&&work.prompt===d.id?page(work,d):d.id==='hoyo-report'&&latest?page(latest,d):d===master(g)?projectPage(g):page(g.works.find(w=>w.prompt===d.id)||work,d);
  const kindsHere=kinds(g);
  const more=[...new Set(g.docs.map(d=>d.kind))].filter(k=>!kindsHere.some(([t])=>k===t));
  const index=[...kindsHere,...more.map(k=>[k,'其他资料','files'])].map(([type,label,glyph])=>({type,label,glyph,rows:g.docs.filter(d=>d.kind===type)})).filter(x=>x.rows.length);
  const version=d=>isZl?d.title:g.works.find(w=>w.prompt===d.id)?.label||d.title;
  const current=d=>d===doc?' aria-current="page"':'';
  const thumb=group=>items.find(i=>i.id===group.works[0]?.id)?.cover;
  const zip='<a class="doc-zip" href="'+esc(g.zip)+(isZl?'?v=69':enhanced?'?v=64':'')+'" download="'+esc(g.short)+'_工程资料.zip">'+icon('archive')+'项目打包 · ZIP</a>';
  const type=category(g,doc.kind);
  const note=isZl?'保留历史版本与本轮修订。':g.docs.some(d=>d.kind==='chat')?'对话仅收录与本工程相关的公开摘录。':'未找到可核实的工程对话。';
  const list=rows=>rows.map(s=>`<optgroup label="${s.label}">${s.rows.map(d=>`<option value="${href(d)}" ${d===doc?'selected':''}>${esc(version(d))}</option>`).join('')}</optgroup>`).join('');
  const prepare=isZl?'<a class="doc-new" href="https://deeps-touch.github.io/longtail-tit/#docs/zhuoliang">'+icon('book-open')+'长尾山雀资料库</a>':enhanced?'<a class="doc-new" href="./records/hoyo-backshell/prepare.html?v=56">'+icon('square-pen')+'填写新项目</a>':'';
  const filters=enhanced?`<div class="doc-categories" role="group" aria-label="按资料分类筛选">${index.map(s=>`<button data-category="${esc(s.type)}" aria-pressed="${s.type===doc.kind}">${s.label}<small>${s.rows.length}</small></button>`).join('')}</div>`:'';
  const outline=enhanced?`<div class="doc-outline" hidden>
    <span>${icon('list-tree')}章节</span><select aria-label="跳转到章节"></select><small></small>
    <button data-step="-1" aria-label="上一节" title="上一节">${icon('chevron-up')}</button>
    <button data-step="1" aria-label="下一节" title="下一节">${icon('chevron-down')}</button>
    <button data-section-copy title="复制本节" aria-label="复制本节">${icon('copy')}<span>复制本节</span></button>
  </div>`:'';
  document.title=doc.title+' · '+g.short+' · 浮光图册';
  root.innerHTML=header(false,true)+`<main class="wrap docs${enhanced?' docs-shell':''}">
    <div class="doc-heading"><div><h1>工程资料</h1><span>${projects.length} 个项目　/　${all.length} 份文档</span></div>
      ${enhanced?'<a class="doc-new" href="docs/review179.html">'+icon('book-open')+'双壳修订手册</a>':''}${prepare}
      <a class="doc-publish" href="publish/records.html?${work.standalone?'project='+encodeURIComponent(g.id):'work='+encodeURIComponent(work.id)}">${icon('file-plus-2')}添加资料</a>
      <div class="doc-search">${icon('search')}<input type="search" aria-label="搜索项目或文档" placeholder="搜索项目、版本或文档" autocomplete="off"><div class="doc-results" hidden></div></div>
    </div>
    <div class="doc-projects" aria-label="切换项目">${projects.map(p=>`<a href="${projectPage(p)}"${p===g?' aria-current="true"':''}>${thumb(p)?`<img alt="" src="${esc(thumb(p))}">`:`<span class="doc-symbol">${icon('files')}</span>`}<div><strong>${esc(p.short)}</strong><small>${p.works.length?p.works.length+' 个作品':'独立资料'} · ${p.docs.length} 份文档</small></div></a>`).join('')}</div>
    <div class="doc-layout">
      <section class="doc-index" aria-label="工程目录">
        <div class="doc-project-title"><h2>${esc(g.title)}</h2>${zip}</div><p>${esc(g.desc)}</p>
        ${filters}
        <div class="doc-groups">${index.map(s=>`<div data-kind="${esc(s.type)}" ${enhanced&&s.type!==doc.kind?'hidden':''}><h3>${icon(s.glyph)}${s.label}</h3>${s.rows.map(d=>`<a href="${href(d)}"${current(d)}>${esc(version(d))}${d===doc?icon('chevron-right'):''}</a>`).join('')}</div>`).join('')}</div>
        <div class="doc-options">${index.map(s=>`<a href="${href(s.rows[0])}"${s.type===doc.kind?' aria-current="true"':''}>${s.label}</a>`).join('')}</div>
        <label class="doc-picker"><select aria-label="选择版本或文档">${list(enhanced?index.filter(s=>s.type===doc.kind):index)}</select>${icon('chevron-down')}</label>
        <div class="doc-meta">${zip}<small>${note}${isZl?'下载包包含工程提示词与工作报告。':enhanced?'含实拍对照、离线报告、填写页和测量单。':'下载包仅含本项目的文字资料。'}</small></div>
      </section>
      <article class="doc-sheet">
        <div class="doc-tools">
          <div class="doc-tag"><b data-type="${esc(doc.kind)}">${esc(doc.source)}</b><span>${type} · ${Number(doc.chars||0).toLocaleString('zh-CN')} 字符</span></div>
          <div><button id="docLink" title="复制此页链接" aria-label="复制此页链接">${icon('link-2')}</button><button id="docCopy" disabled>${icon('copy')}复制正文</button><a class="doc-get" download="${esc(doc.name)}" href="${esc(doc.file)}">${icon('download')}下载 TXT</a></div>
        </div>
        <h2>${esc(doc.title)}</h2>
        <p class="doc-note">${esc(doc.note)}</p>
        ${work.standalone?'':`<a class="doc-back" href="#work/${work.id}">${icon('box')}查看作品 · ${esc(work.label)} ${icon('arrow-up-right')}</a>`}
        ${doc.id==='zl-rib'?'<a href="https://deeps-touch.github.io/longtail-tit/compare/?model=zhuoliang&amp;a=back&amp;b=v12"><img alt="中筋四槽装配四视图，点击打开版本对比" style="display:block;width:100%;height:auto;margin:16px 0;border-radius:14px" src="https://deeps-touch.github.io/longtail-tit/viewer/files/rib-assembly.webp"></a>':''}
        ${doc.id==='hoyo-report'?'<figure class="hoyo-proof" aria-label="实拍与模型滑动对照"></figure>':''}
        ${doc.id==='hoyo-wall'?'<a target="_blank" rel="noopener" href="./records/hoyo-backshell/inside23.png"><img style="display:block;width:100%;height:auto;margin:18px 0;border-radius:14px" src="./records/hoyo-backshell/inside23.png" alt="内壁和字牌对照，左侧原始 64 方向，右侧新版 2048 方向"></a>':''}
        ${outline}
        <div class="doc-content" aria-busy="true">正在读取文档…</div>
        <div class="doc-end"><span>${esc(g.short)}　/　${type}</span><button id="docTop">${icon('arrow-up')}回到顶部</button></div>
      </article>
    </div>
    <p class="doc-foot">${note}原稿中的本机目录和授权信息已移除或替换。复现稿依据已保存的资料整理，使用前请核对素材和环境。</p>
  </main>`;
  bindHeader();draw();
  const find=q=>root.querySelector(q);
  const proof=find('.hoyo-proof');
  if(proof)installPlateCompare(proof,'./records/hoyo-backshell/plate/');
  const scroller=find('.doc-projects'),selected=scroller.querySelector('[aria-current]');
  scroller.scrollLeft=selected.offsetLeft-(scroller.clientWidth-selected.clientWidth)/2;
  if(enhanced){
    for(const img of scroller.querySelectorAll('img')){
      const fallback=()=>{
        if(!img.isConnected)return;
        const placeholder=document.createElement('span');
        placeholder.className='doc-symbol';placeholder.setAttribute('aria-hidden','true');
        placeholder.textContent=img.nextElementSibling.querySelector('strong').textContent.slice(0,1);
        img.replaceWith(placeholder);
      };
      img.onerror=fallback;
      if(img.complete&&!img.naturalWidth)fallback();
    }
    for(const btn of root.querySelectorAll('[data-category]')){
      btn.onclick=()=>{
        const group=index.find(s=>s.type===btn.dataset.category);
        if(group&&(group.type!==doc.kind||group.type==='report'))location.hash=href(group.rows[0]);
      };
    }
    const rows=find('.doc-groups'),selectedRow=rows.querySelector('[aria-current]');
    if(selectedRow)rows.scrollTop=selectedRow.offsetTop-rows.clientHeight/2;
  }
  find('.doc-picker select').onchange=e=>location.hash=e.target.value;
  find('#docTop').onclick=()=>window.scrollTo(0,0);
  find('#docLink').onclick=()=>copy(new URL(href(doc),location.href).href,notify,'已复制此页链接');
  const input=find('.doc-search input'),results=find('.doc-results');
  input.oninput=input.onfocus=()=>{
    const q=input.value.trim().toLowerCase();results.hidden=!q;if(!q)return;
    const matches=all.filter(({project:p,doc:d})=>[p.title,p.short,d.title,d.note,d.source,category(p,d.kind),p.works.find(w=>w.prompt===d.id)?.label].join(' ').toLowerCase().includes(q));
    results.innerHTML=matches.map(({project:p,doc:d})=>`<a href="${d===master(p)?projectPage(p):page(p.works.find(w=>w.prompt===d.id)||firstWork(p),d)}"><small>${esc(p.short)} · ${esc(d.source)}</small>${esc(d.title)}</a>`).join('')||'<p>没有匹配的文档</p>';
  };
  results.onclick=()=>{results.hidden=true};
  find('.doc-search').onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget))results.hidden=true};
  find('.doc-search').onkeydown=e=>{
    if(e.key==='Escape'){input.focus();results.hidden=true}
    if(e.key==='Enter'&&e.target===input&&!results.hidden){e.preventDefault();results.querySelector('a')?.click()}
    if(e.key==='ArrowDown'){e.preventDefault();(e.target===input?results.querySelector('a'):e.target.nextElementSibling)?.focus()}
    if(e.key==='ArrowUp'){e.preventDefault();(e.target.previousElementSibling?.matches('a')?e.target.previousElementSibling:input).focus()}
  };
  const controller=new AbortController(),content=find('.doc-content'),copyBtn=find('#docCopy');
  async function read(){
   content.setAttribute('aria-busy','true');content.textContent='正在读取文档…';
   try{
    const r=await fetch(doc.file,{signal:controller.signal,cache:'no-cache'});
    if(!r.ok)throw Error('HTTP '+r.status);
    const raw=await r.text();
    if(controller.signal.aborted)return;
    const body=archiveBody(raw);
    if(!body)throw Error();
    const headings=renderText(content,body,enhanced);
    if(enhanced)wireOutline(find('.doc-outline'),headings,body,notify,controller.signal);
    copyBtn.disabled=false;copyBtn.onclick=()=>copy(body,notify,'已复制正文');
   }catch(err){
    if(controller.signal.aborted)return;
    content.textContent='文档暂时无法读取。可重试或下载项目 ZIP。';
    const retry=document.createElement('button');retry.type='button';retry.className='doc-retry';
    retry.textContent='重新读取';retry.onclick=read;content.append(retry);
   }finally{content.removeAttribute('aria-busy')}
  }
  read();
  return ()=>controller.abort();
}
