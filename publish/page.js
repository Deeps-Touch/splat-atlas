'use strict';
const get=id=>document.getElementById(id);
window.lucide?.createIcons();
let timer;
function toast(message){
  get('toast').textContent=message;
  get('toast').classList.add('show');
  clearTimeout(timer);
  timer=setTimeout(()=>get('toast').classList.remove('show'),2600);
}
async function copy(node,label){
  try{
    await navigator.clipboard.writeText(node.textContent.trim());
    toast('已复制'+label);
  }catch{
    const range=document.createRange();
    range.selectNodeContents(node);
    const selection=window.getSelection();
    selection.removeAllRanges();selection.addRange(range);
    toast('已选中'+label+'，请手动复制');
  }
}
get('copyShort').onclick=()=>copy(get('shortText'),'短指令');
get('copyUrl').onclick=()=>copy(document.querySelector('.pub-url a'),'提示词网址');
get('copyFull').onclick=()=>copy(get('fullText'),'完整提示词');
const guide=document.querySelector('link[rel="alternate"][type="text/plain"]');
get('guide').ontoggle=async()=>{
  if(!get('guide').open||!get('copyFull').disabled)return;
  try{
    const res=await fetch(guide.href,{cache:'no-cache'});
    if(!res.ok)throw Error();
    const text=await res.text();
    if(!text.startsWith('浮光图册 · ')||!text.split('\n')[0].includes('发布提示词'))throw Error();
    get('fullText').textContent=text.trim();
    get('copyFull').disabled=false;
  }catch{
    get('fullText').textContent='暂时无法读取，请重试或下载便携包。';
  }
};
