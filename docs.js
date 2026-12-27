import {projects} from './records/index.js';

const groups=[
  ['prompt','版本提示词','file-text'],
  ['history','历史原稿','history'],
  ['chat','工程对话','messages-square'],
  ['report','实测与记录','notebook-text']
];
const all=projects.flatMap(project=>project.docs.map(doc=>({project,doc})));
const firstWork=project=>project.works[0]||{id:'project-'+project.id,prompt:project.docs[0].id,standalone:true};
function lookup(id){
  const group=projects.find(g=>'project-'+g.id===id);
  if(group){
    const work=firstWork(group);
    return {project:group,work,doc:group.docs.find(d=>d.id===work.prompt)};
  }
  const project=projects.find(g=>g.works.some(w=>w.id===id));
  if(!project)return null;
  const work=project.works.find(w=>w.id===id);
  return {project,work,doc:project.docs.find(d=>d.id===work.prompt)};
}
const page=(work,doc)=>'#docs/'+work.id+(doc&&doc.id!==work.prompt?'?doc='+doc.id:'');
export function filesFor(item,{icon,esc}){
  const info=lookup(item.id);
  if(!info)return null;
  const {project,work,doc}=info;
  const label=project.docs.some(d=>d.kind==='chat')?'工程对话与历史资料':'版本提示词与制作记录';
  const more='<a class="record-more" href="'+page(work)+'">'+icon('book-open')+'<span>'+label+'</span></a>';
  const direct='<a class="record-download" href="'+esc(doc.file)+'" download="'+esc(doc.name)+'">'+icon('file-down')+'<span>本版提示词 · TXT</span></a>';
  return {more,direct};
}

// Only insert text nodes for archive contents. Table markup is limited to pipe-delimited records.
function renderText(container,body){
  const parts=body.split('\n'), out=document.createDocumentFragment();
  const append=(node,tag,text)=>{const e=document.createElement(tag);e.textContent=text;node.append(e);return e};
  const columns=line=>line.trim().slice(1,-1).split('|').map(c=>c.trim());
  let chat=null;
  for(let i=0;i<parts.length;i++){
    const l=parts[i].trim();
    if(!l||l==='---')continue;
    if(/^#{1,3} /.test(l)){
      chat=null;append(out,'h4',l.replace(/^#+ /,''));continue;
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
        const tr=append(tbody,'tr','');for(const c of columns(parts[++i]))append(tr,'td',c);
      }
      continue;
    }
    const p=append(chat||out,'p',l.replace(/^- /,'•  '));
    if(l.startsWith('- '))p.className='doc-bullet';
  }
  container.replaceChildren(out);
}
async function copy(text,notify,msg){
  try{await navigator.clipboard.writeText(text);notify(msg)}
  catch{notify('浏览器未允许复制，可手动选择正文或下载 TXT')}
}
export function renderArchive({items,root,header,bindHeader,icon,draw,notify,esc}){
  const [path,args]=location.hash.split('?');
  const id=path.split('/')[1]||firstWork(projects[0]).id;
  let info=lookup(id);
  if(!info){notify('未找到这个版本，已打开首个项目');info=lookup(firstWork(projects[0]).id)}
  const {project:g}=info;
  const param=new URLSearchParams(args).get('doc');
  const doc=g.docs.find(d=>d.id===param)||info.doc;
  const work=g.works.find(w=>w.prompt===doc.id)||info.work;
  const href=d=>page(g.works.find(w=>w.prompt===d.id)||work,d);
  const index=groups.map(([type,label,glyph])=>({type,label,glyph,rows:g.docs.filter(d=>d.kind===type)})).filter(x=>x.rows.length);
  const version=d=>g.works.find(w=>w.prompt===d.id)?.label||d.title;
  const current=d=>d===doc?' aria-current="page"':'';
  const thumb=group=>items.find(i=>i.id===group.works[0]?.id)?.cover;
  const zip='<a class="doc-zip" href="'+g.zip+'" download="'+esc(g.short)+'_工程资料.zip">'+icon('archive')+'项目打包 · ZIP</a>';
  const type=groups.find(([k])=>k===doc.kind)[1];
  const note=g.docs.some(d=>d.kind==='chat')?'对话仅收录与本工程相关的公开摘录。':'未找到可核实的工程对话。';
  document.title=doc.title+' · '+g.short+' · 浮光图册';
  root.innerHTML=header(false,true)+`<main class="wrap docs">
    <div class="doc-heading"><div><h1>工程资料</h1><span>${projects.length} 个项目　/　${all.length} 份文档</span></div>
      <a class="doc-publish" href="publish/records.html?${work.standalone?'project='+encodeURIComponent(g.id):'work='+encodeURIComponent(work.id)}">${icon('file-plus-2')}添加资料</a>
      <div class="doc-search">${icon('search')}<input type="search" aria-label="搜索项目或文档" placeholder="搜索项目、版本或文档" autocomplete="off"><div class="doc-results" hidden></div></div>
    </div>
    <div class="doc-projects" aria-label="切换项目">${projects.map(p=>`<a href="${page(firstWork(p))}"${p===g?' aria-current="true"':''}>${thumb(p)?`<img alt="" src="${esc(thumb(p))}">`:`<span class="doc-symbol">${icon('files')}</span>`}<div><strong>${esc(p.short)}</strong><small>${p.works.length?p.works.length+' 个作品':'独立资料'} · ${p.docs.length} 份文档</small></div></a>`).join('')}</div>
    <div class="doc-layout">
      <section class="doc-index" aria-label="工程目录">
        <div class="doc-project-title"><h2>${esc(g.title)}</h2>${zip}</div><p>${esc(g.desc)}</p>
        <div class="doc-groups">${index.map(s=>`<div><h3>${icon(s.glyph)}${s.label}</h3>${s.rows.map(d=>`<a href="${href(d)}"${current(d)}>${esc(version(d))}${d===doc?icon('chevron-right'):''}</a>`).join('')}</div>`).join('')}</div>
        <div class="doc-options">${index.map(s=>`<a href="${href(s.rows[0])}"${s.type===doc.kind?' aria-current="true"':''}>${s.label}</a>`).join('')}</div>
        <label class="doc-picker"><select aria-label="选择版本或文档">${index.map(s=>`<optgroup label="${s.label}">${s.rows.map(d=>`<option value="${href(d)}" ${d===doc?'selected':''}>${esc(version(d))}</option>`).join('')}</optgroup>`).join('')}</select>${icon('chevron-down')}</label>
        <div class="doc-meta">${zip}<small>${note}下载包仅含本项目的文字资料。</small></div>
      </section>
      <article class="doc-sheet">
        <div class="doc-tools">
          <div class="doc-tag"><b data-type="${doc.kind}">${esc(doc.source)}</b><span>${type} · ${doc.chars.toLocaleString('zh-CN')} 字符</span></div>
          <div><button id="docLink" title="复制此页链接" aria-label="复制此页链接">${icon('link-2')}</button><button id="docCopy" disabled>${icon('copy')}复制正文</button><a class="doc-get" download="${esc(doc.name)}" href="${doc.file}">${icon('download')}下载 TXT</a></div>
        </div>
        <h2>${esc(doc.title)}</h2>
        <p class="doc-note">${esc(doc.note)}</p>
        ${work.standalone?'':`<a class="doc-back" href="#work/${work.id}">${icon('box')}查看作品 · ${esc(work.label)} ${icon('arrow-up-right')}</a>`}
        <div class="doc-content" aria-busy="true">正在读取文档…</div>
        <div class="doc-end"><span>${esc(g.short)}　/　${type}</span><button id="docTop">${icon('arrow-up')}回到顶部</button></div>
      </article>
    </div>
    <p class="doc-foot">${note}原稿中的本机目录和授权信息已移除或替换。复现稿依据已保存的资料整理，使用前请核对素材和环境。</p>
  </main>`;
  bindHeader();draw();
  const find=q=>root.querySelector(q);
  const scroller=find('.doc-projects'),selected=scroller.querySelector('[aria-current]');
  scroller.scrollLeft=selected.offsetLeft-(scroller.clientWidth-selected.clientWidth)/2;
  find('.doc-picker select').onchange=e=>location.hash=e.target.value;
  find('#docTop').onclick=()=>window.scrollTo(0,0);
  find('#docLink').onclick=()=>copy(new URL(href(doc),location.href).href,notify,'已复制此页链接');
  const input=find('.doc-search input'),results=find('.doc-results');
  input.oninput=input.onfocus=()=>{
    const q=input.value.trim().toLowerCase();results.hidden=!q;if(!q)return;
    const matches=all.filter(({project:p,doc:d})=>[p.title,p.short,d.title,d.note,d.source,groups.find(([k])=>k===d.kind)[1],p.works.find(w=>w.prompt===d.id)?.label].join(' ').toLowerCase().includes(q));
    results.innerHTML=matches.map(({project:p,doc:d})=>`<a href="${page(p.works.find(w=>w.prompt===d.id)||firstWork(p),d)}"><small>${esc(p.short)} · ${esc(d.source)}</small>${esc(d.title)}</a>`).join('')||'<p>没有匹配的文档</p>';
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
  fetch(doc.file,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.text()}).then(raw=>{
    const body=raw.replace(/\r\n/g,'\n').split('─'.repeat(26)+'\n').slice(1).join('').trim();
    if(!body)throw Error();
    renderText(content,body);
    copyBtn.disabled=false;copyBtn.onclick=()=>copy(body,notify,'已复制正文');
  }).catch(err=>{if(err.name!=='AbortError')content.textContent='文档暂时无法读取，请刷新重试或下载项目 ZIP。'}).finally(()=>content.removeAttribute('aria-busy'));
  return ()=>controller.abort();
}
