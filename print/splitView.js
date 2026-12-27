// Print coordinates in mm, unchanged. All translations belong to display objects only.
import * as THREE from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';

const V=THREE.Vector3,Box=THREE.Box3;
const palette=['#78b7b1','#e8b077','#a9a2d7','#81afd6','#d98f86','#96bb83','#e6c778','#c294b1'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vector=a=>a?.length===3&&Array.from(a).every(Number.isFinite)?new V().fromArray(a):null;
const cutDirection=j=>{
 const n=vector(j.normal);
 return n&&n.lengthSq()>1e-10?n.normalize():new V().setComponent([0,1,2].includes(j.axis)?j.axis:0,1);
};
const svgNS='http://www.w3.org/2000/svg';
const symbols={
 tags:'M3 4h9l9 9-8 8-10-10z M8 8h.01',
 joint:'M3 3h6v6h6V3h6v18h-6v-6H9v6H3z',
 inside:'M3 5l3 12 6 3 6-3 3-12 M12 3v11 M8 10l4 4 4-4',
 flip:'M3 16V6l6 5z M21 16V6l-6 5z M12 3v18',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 reset:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5 M8 12h8M12 8v8',
 back:'M9 5l-6 7 6 7M4 12h17'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[name]+'"/></svg>';
const style=`
:host{display:block;height:100%;min-height:min(330px,50dvh);width:100%;min-width:0;isolation:isolate;container-type:inline-size;color-scheme:light;--ink:#172e2e;--green:#0c5d54;--line:#d5dfda;--soft:#ecf4f1;color:var(--ink);font:13px/1.45 system-ui,"Microsoft YaHei",sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,select,input{font:inherit;color:inherit;min-width:0}
button,select{cursor:pointer;outline-offset:2px;transition:background .12s,border-color .12s;border-radius:8px}
button{border:1px solid transparent;background:none;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:5px;font-weight:600;padding:5px 9px;min-height:32px}
button:hover,select:hover{background:#f2f6f4}
button:active{background:#deebe6}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #146858}
button[aria-pressed=true]{background:#deeee7;color:#07584f}
button:disabled,input:disabled{opacity:.46;cursor:default}
svg{display:block;width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.box{position:relative;overflow:hidden;width:100%;height:100%;min-height:inherit;display:flex;flex-direction:column;background:radial-gradient(ellipse at 45% 37%,#fffefa 0,#f6f6f2 60%,#e8ece8 100%);border-radius:13px;border:1px solid #dce3df}
.bar,.line,.set,.dose,.nav,.edge{display:flex;align-items:center}
.bar{justify-content:space-between;padding:9px 10px 0;gap:5px;z-index:2;flex-wrap:wrap}
.set{gap:2px;background:rgba(255,255,255,.91);box-shadow:0 1px 3px #0f342509;border:1px solid #dce4e0;border-radius:11px;padding:3px;max-width:100%;backdrop-filter:blur(5px)}
.set .icon{padding:5px;width:32px}
.set .rule{display:block;height:18px;width:1px;background:var(--line);margin:0 3px}
.plate{position:relative;flex:1;min-height:100px;user-select:none;-webkit-user-select:none;touch-action:none}
.plate canvas{width:100%;height:100%;display:block;position:absolute;inset:0;outline:none;cursor:grab}
.plate canvas:active{cursor:grabbing}
.plate canvas:focus-visible{outline:2px solid #0d675770;outline-offset:-3px}
.plate .wires,.over{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
.plate .wires{stroke:#5b7373;stroke-width:1;stroke-linecap:round;fill:none}
.plate .wires .peg{stroke:#8d551b;stroke-dasharray:3 3;stroke-width:1.4;opacity:.8}
.over button{padding:0;min-height:0;position:absolute;left:0;top:0;pointer-events:auto;touch-action:manipulation}
.tag{min-width:34px;max-width:126px;height:25px;border:1px solid #fff;box-shadow:0 1px 5px #10373321,0 0 0 1px #264e4c1c;background:#ffffffed;font-size:12px;font-weight:680;letter-spacing:.1px;border-radius:9px!important;gap:5px;padding:2px 8px!important}
.tag i{width:9px;height:9px;background:var(--tint);flex-shrink:0;box-shadow:inset 0 0 0 1px #20383132;border-radius:3px}
.tag span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tag:hover{background:#fff;box-shadow:0 0 0 2px #236c61}
.dot{height:21px;width:27px;border-radius:10px;font-size:9px;letter-spacing:-.24px;font-weight:750;text-shadow:0 1px 0 #0002;box-shadow:0 1px 4px #603a1525;background:#8d551d;border:2px solid #fff;color:#fff}
.dot:hover,.dot:focus-visible{background:#552e0c;z-index:2}
.dot:after{content:'';position:absolute;inset:-5px;border-radius:50%}
.info{position:absolute;left:50%;bottom:3px;max-width:calc(100% - 20px);transform:translateX(-50%);background:#ffffffca;padding:4px 10px;border:1px solid #dde4df;border-radius:9px;color:#4a5d59;box-shadow:0 1px 3px #13262308;pointer-events:none;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:11px;font-variant-numeric:tabular-nums}
.info b{color:#274e4a;font-weight:600}
.dock{margin:7px 10px 10px;padding:8px 11px;z-index:2;background:#ffffffed;border:1px solid #dce4df;border-radius:12px;box-shadow:0 2px 12px #122e2106;display:flex;align-items:center;gap:12px;flex-wrap:wrap;backdrop-filter:blur(6px)}
.line{gap:6px;flex:1 1 260px;min-width:0}
select{border:1px solid var(--line);background:#fff;height:34px;padding:3px 6px;width:0;flex:1 1 0;text-overflow:ellipsis;font-weight:520}
.dose{gap:8px;flex:1.15 1 228px;font-size:12px;min-width:0}
.dose button{padding:3px 2px;font-size:12px;color:var(--green)}
.dose input{accent-color:var(--green);cursor:pointer;width:100%;flex:1;margin:0;height:25px;min-width:60px;touch-action:pan-y}
.dose output{font-size:12px;font-variant-numeric:tabular-nums;color:var(--green);font-weight:660;min-width:31px;text-align:right}
.edge{gap:3px;min-width:0;flex:1 1 auto;border-radius:9px;background:#f0f4f1;padding:3px}
.edge button{flex:1;padding:3px 5px;font-size:12px;min-height:28px;min-width:0;overflow:hidden;text-overflow:ellipsis}
.edge button[aria-pressed=true]{background:#fff;box-shadow:0 1px 3px #0002;color:var(--green)}
#all{flex:0 0 auto}#insert{border:1px solid #b28247;color:#7f4a15;background:#fff7e8}#insert[aria-pressed=true]{background:#8b551f;color:#fff;border-color:#8b551f}.line .all{color:#fff;background:var(--green);min-height:34px;padding:4px 9px}
.line .all:hover{background:#124e48}
@container (max-width:565px){
 .bar{padding:7px 7px 0}.dock{margin:6px 7px 7px;padding:7px 9px;gap:5px}
 .dock .line,.dock .dose,.dock .edge{flex-basis:100%}
 .set button{font-size:12px;padding:4px 7px}.set .icon{width:29px}.set .rule{margin:0}
 .line select{font-size:12px}.line .all{font-size:12px}.dose button{min-height:25px}.dose{gap:7px}
}
@container (max-width:420px){
 .set button{padding:4px 5px}.set svg{width:15px;height:15px}.set .wide{display:none}.set .icon{width:28px}
 .info{font-size:10.5px;padding:3px 8px}.tag{font-size:11px;height:23px}
}
@container (max-width:350px){
 .set button{min-height:29px;padding:3px;gap:3px}.set .icon{width:26px}.bar{gap:2px}.set{padding:2px;gap:1px}
 .dock{padding:6px;gap:4px}.line{gap:4px}.line .all{padding:4px 6px}.line select{padding:2px}
}
@media(prefers-reduced-motion:reduce){*{transition:none}}
`;

// A crease on a cut wall must not inherit the normal of the outer skin.
// Cluster incident normals in display space and keep original triangles unchanged.
function geometry(P,I){
 if(!P||P.length<9||P.length%3||!I||I.length<3||I.length%3)throw Error('分件网格不完整');
 const count=P.length/3,index=new Uint32Array(I),acc=new Float32Array(P.length);
 const other=new Map(),copies=[],box=new Box();
 function corner(k,x,y,z,w){
  const i=I[k],j=i*3,a=acc[j],b=acc[j+1],c=acc[j+2],dot=a*x+b*y+c*z;
  if(dot>=0&&dot*dot>=.41*(a*a+b*b+c*c)){
   acc[j]+=w*x;acc[j+1]+=w*y;acc[j+2]+=w*z;return
  }
  let rows=other.get(i);
  if(!rows){rows=[];other.set(i,rows)}
  let alt;
  for(const r of rows){
   const t=r.x*x+r.y*y+r.z*z;
   if(t>0&&t*t>.41*(r.x*r.x+r.y*r.y+r.z*r.z)){alt=r;break}
  }
  if(!alt){alt={i,index:count+copies.length,x:0,y:0,z:0};copies.push(alt);rows.push(alt)}
  alt.x+=w*x;alt.y+=w*y;alt.z+=w*z;index[k]=alt.index
 }
 const v=new V();
 for(let k=0;k<I.length;k+=3){
  const a=3*I[k],b=3*I[k+1],c=3*I[k+2];
  const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2];
  const vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
  let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  const l=Math.sqrt(x*x+y*y+z*z);
  if(!Number.isFinite(l))throw Error('分件坐标或面索引无效');
  if(l<1e-15)continue;
  box.expandByPoint(v.fromArray(P,a));box.expandByPoint(v.fromArray(P,b));box.expandByPoint(v.fromArray(P,c));
  x/=l;y/=l;z/=l;
  const d=ux*vx+uy*vy+uz*vz,w1=Math.atan2(l,d),w2=Math.atan2(l,ux*ux+uy*uy+uz*uz-d);
  corner(k,x,y,z,w1);corner(k+1,x,y,z,w2);corner(k+2,x,y,z,Math.PI-w1-w2)
 }
 if(box.isEmpty())throw Error('零件没有可显示的三角面');
 const xyz=new Float32Array(P.length+3*copies.length),n=new Float32Array(xyz.length);
 xyz.set(P);n.set(acc);
 for(const r of copies){
  const a=r.i*3,b=r.index*3;
  xyz[b]=P[a];xyz[b+1]=P[a+1];xyz[b+2]=P[a+2];
  n[b]=r.x;n[b+1]=r.y;n[b+2]=r.z
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
 g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.normalizeNormals();
 g.setIndex(new THREE.BufferAttribute(index,1));g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
 return g
}
function resin(color,peg=false){
 // View-space area-light approximation, independent of the orbit direction.
 const tint=new THREE.Color(color).convertLinearToSRGB();
 return new THREE.ShaderMaterial({
  uniforms:{base:{value:tint},peg:{value:+peg},joint:{value:new V()},outward:{value:new V()},travel:{value:new V()},radius:{value:0},depth:{value:1}},side:THREE.DoubleSide,
  vertexShader:'varying vec3 N;varying vec3 point;void main(){point=position;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:[
   'uniform vec3 base,joint,outward,travel;uniform float peg,radius,depth;varying vec3 N;varying vec3 point;',
   'void main(){',
   'vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);',
   'float key=dot(n,normalize(vec3(-.68,.84,.65)));',
   'float fill=dot(n,normalize(vec3(.88,.26,.47)));',
   'float lower=dot(n,normalize(vec3(-.32,-.85,-.12)));',
   'float l=.51+.52*max(0.,.80*key+.20)+.23*max(0.,fill)+.08*max(0.,lower);',
   'float spec=pow(max(dot(n,normalize(vec3(-.27,.48,1.))),0.),24.)*.075;',
   'float side=pow(1.-abs(n.z),3.);float rim=pow(1.-abs(n.z),14.);',
   'vec3 rgb=base*(l-.14*side-.25*rim)+vec3(spec+.034);',
   'rgb+=vec3(.022,.024,.025)*max(0.,-n.x);',
   'rgb+=vec3(.15,.12,.08)*peg*pow(max(0.,dot(n,normalize(vec3(-.22,.9,.32)))),8.);',
   'if(radius>0.){',
   ' vec3 delta=point-joint; float d=max(0.,-dot(delta,outward));',
   ' float section=length(delta+d*travel);',
   ' float wall=(1.-smoothstep(radius*.81,radius,section))*(1.-smoothstep(depth*1.1,depth*1.35,d));',
   ' float shade=.15*smoothstep(.0,.16,d)+.31*smoothstep(.0,depth,d);',
   ' rgb*=1.-shade*wall;',
   '}',
   'gl_FragColor=vec4(rgb,1.);}'
  ].join('\n')
 })
}
// Solve for one rigid display displacement per piece. Multiple tenons on
// one interface contribute one constraint, including oblique interfaces.
function separation(parts,joints,span){
 const vectors=parts.map(()=>new V()),unique=new Map(),linked=new Set();
 for(const j of joints){
  const key=j.from+':'+j.to,entry=unique.get(key);
  if(!entry)unique.set(key,{a:j.from,b:j.to,n:j.s.clone()});else entry.n.add(j.s);
  linked.add(j.to);linked.add(j.from)
 }
 const gap=span*clamp(.48/Math.sqrt(Math.max(1,parts.length/4)),.15,.40);
 const edges=Array.from(unique.values());
 for(const e of edges)e.n.normalize().multiplyScalar(gap);
 const err=new V();
 for(let r=0;r<48;r++)for(const {a,b,n} of edges){
  err.copy(n).sub(vectors[b]).add(vectors[a]).multiplyScalar(.44);
  vectors[a].sub(err);vectors[b].add(err)
 }
 const center=parts.reduce((c,p)=>c.add(p.center),new V()).multiplyScalar(1/parts.length);
 for(let k=0;k<parts.length;k++)if(!linked.has(k))vectors[k].subVectors(parts[k].center,center).multiplyScalar(.76);
 return vectors
}

/**
 * Mount a local Three.js split preview. Input arrays remain caller-owned.
 * focus(index) isolates a piece. focus(-1) returns to the overall view.
 */
export function splitView(container,parts,joints=[]){
 if(!container||!Array.isArray(parts)||!parts.length)throw Error('没有可预览的分件');
 const host=document.createElement('div');host.className='split-view';
 const sh=host.attachShadow({mode:'open'});
 sh.innerHTML='<style>'+style+'</style>'+
 '<div class="box">'+
 '<div class="bar">'+
 '<div class="set"><button id="names" title="显示部件名称" aria-pressed="true">'+icon('tags')+'名称</button>'+
 '<button id="spots" title="显示定位榫位置" aria-pressed="true">'+icon('joint')+'榫位</button></div>'+
 '<div class="set">'+
 '<button id="inside" class="icon" title="从内侧查看" aria-label="查看内侧">'+icon('inside')+'</button>'+
 '<button id="reverse" class="icon" title="查看反面" aria-label="查看反面">'+icon('flip')+'</button>'+
 '<i class="rule"></i><button id="out" class="icon" title="缩小" aria-label="缩小">'+icon('minus')+'</button>'+
 '<button id="in" class="icon" title="放大" aria-label="放大">'+icon('plus')+'</button>'+
 '<button id="fit" class="icon" title="复位视角" aria-label="复位视角">'+icon('reset')+'</button></div></div>'+
 '<div class="plate" id="plate">'+
 '<svg class="wires" aria-hidden="true"><path id="leaders"/><path id="links" class="peg"/></svg>'+
 '<div id="over" class="over"></div>'+
 '<div id="info" class="info" aria-live="polite"></div></div>'+
 '<div class="dock">'+
 '<div class="line"><button id="all" class="all" hidden>'+icon('back')+'全部</button>'+
 '<select id="part" title="单独查看部件" aria-label="单独查看部件"></select>'+
 '<select id="joint" title="定位榫与配合槽" aria-label="定位榫与配合槽"></select></div>'+
 '<div class="dose" id="dose"><button id="closed" title="合拢所有部件">合拢</button>'+
 '<input type="range" id="spread" aria-label="分解程度" min="0" max="100" step="1" value="30">'+
 '<button id="open" title="完全分解">分解</button><output id="pct" for="spread">30%</output></div>'+
 '<div id="edge" class="edge" role="group" aria-label="查看单侧接缝或独立扁榫" hidden>'+
 '<button id="left"></button><button id="peg">扁榫</button><button id="right"></button><button id="insert" title="沿实际插入方向演示扁榫装入单侧槽">试插</button></div>'+
 '</div></div>';
 const $=id=>sh.getElementById(id),plate=$('plate'),over=$('over');
 const press=(id,flag)=>$(id).setAttribute('aria-pressed',String(flag));
 const scene=new THREE.Scene(),bounds=new Box(),materials=new Map(),bodies=[],pins=[];
 function addMesh(row,color,peg){
  const geo=geometry(row.P,row.I);
  if(!materials.has(color))materials.set(color,resin(color,peg));
  const mesh=new THREE.Mesh(geo,materials.get(color));
  scene.add(mesh);return mesh
 }
 const links=[];
 for(let id=0;id<(joints||[]).length;id++){
  const row=joints[id],p=vector(row.point);
  if(!p||!parts[row.from]||!parts[row.to]||row.from===row.to)continue;
  const n=cutDirection(row),s=vector(row.sweep)||n.clone();
  if(Math.abs(s.dot(n))<1e-4)s.copy(n);else s.multiplyScalar(1/s.dot(n));
  links.push({id,from:row.from,to:row.to,p,n,s,row})
 }
 const tag=(cls,title,fn)=>{
  const b=document.createElement('button');b.className=cls;b.type='button';b.title=title;
  b.setAttribute('aria-label',title);b.onclick=fn;over.append(b);return b
 };
 function dropScene(){
  for(const m of materials.values())m.dispose();
  scene.traverse(o=>o.geometry?.dispose());scene.clear()
 }
 const partNames=parts.map((p,i)=>String(p.name||('零件 '+(i+1))));
 $('part').add(new Option('全部部件 · '+parts.length,'-1'));
 $('joint').add(new Option('查看榫位 · '+links.length,'-1'));
 try{
  for(let i=0;i<parts.length;i++){
   const item=parts[i],name=partNames[i];
   const avoid=new Set();
   for(const l of links){
    const j=l.from===i?l.to:l.to===i?l.from:-1;
    if(bodies[j])avoid.add(bodies[j].color)
   }
   const color=palette.map((_,k)=>palette[(i+k)%palette.length]).find(c=>!avoid.has(c))||palette[i%palette.length];
   const mesh=addMesh(item,color,false),box=mesh.geometry.boundingBox;
   mesh.userData.part=i;bounds.union(box);
   const center=box.getCenter(new V()),anchor=center.clone(),v=new V();let best=Infinity;
   const g=mesh.geometry,idx=g.index.array,P=g.attributes.position.array;
   const step=Math.max(1,Math.floor(idx.length/3500));
   for(let t=0;t<idx.length;t+=step){
    v.fromArray(P,3*idx[t]);const d=v.distanceToSquared(center);
    if(d<best){anchor.copy(v);best=d}
   }
   const btn=tag('tag','单独查看 '+name,()=>focus(i));
   btn.innerHTML='<i></i><span></span>';btn.lastChild.textContent=name;btn.style.setProperty('--tint',color);
   bodies.push({mesh,box,center,anchor,name,btn,color});
   $('part').add(new Option(name+' · 单件',String(i)))
  }
  for(let k=0;k<links.length;k++){
   const l=links[k],r=l.row;
   l.name=String(r.name||('K'+String(l.id+1).padStart(2,'0')));
   const title=l.name+' · '+partNames[l.from]+' / '+partNames[l.to];
   l.btn=tag('dot',title,()=>focusJoint(k,piece===l.to?'to':'from'));
   l.btn.textContent=l.name;
   $('joint').add(new Option(title,String(k)));
   if(r.P?.length&&r.I?.length){
    l.mesh=addMesh(r,'#e89b42',true);
    l.mesh.userData.link=k;pins.push(l.mesh)
   }
  }
 }catch(e){dropScene();throw e}
 const span=Math.max(1,...bounds.getSize(new V()).toArray());
 const offsets=separation(bodies,links,span);
 const pinOption=new Option('独立扁榫','-2');pinOption.disabled=true;pinOption.hidden=true;$('part').add(pinOption);
 const hasJoints=!!links.length;
 $('joint').hidden=$('spots').hidden=!hasJoints;
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,.02,span*40);
 camera.up.set(0,-1,0);
 const home=new V(.37,.42,1.8).normalize(),distance=span*9;
 camera.position.copy(home).multiplyScalar(distance);
 let renderer;
 try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})}
 catch(e){dropScene();throw Error('分件预览需要浏览器支持 WebGL 2')}
 renderer.setClearColor(0,0);
 const canvas=renderer.domElement;
 canvas.tabIndex=0;canvas.setAttribute('aria-label','三维分件预览。拖动旋转，滚轮或双指缩放，点选零件单独查看。');
 plate.prepend(canvas);container.append(host);
 const controls=new OrbitControls(camera,canvas);
 controls.enableDamping=false;controls.minZoom=.25;controls.maxZoom=80;
 controls.zoomSpeed=1.15;controls.zoomToCursor=true;controls.rotateSpeed=.84;
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),activeBox=new Box();
 const pressed=new Set(),dir=new V(),tmp=new V();
 let trial=null,seated=false;
 let raf=0,dead=false,w=1,h=1,down=null;
 let piece=-1,link=-1,role='from',showNames=true,showJoints=hasJoints&&links.length<=20,spread=parts.length>1?.30:0;
 press('spots',showJoints);
 const solo=()=>piece>=0||link>=0;
 const current=()=>link<0?piece:role==='pin'?-1:links[link][role];
 const fitRadius=()=>Math.max(.1,activeBox.getSize(tmp).length());
 const direction=()=>dir.subVectors(camera.position,controls.target).normalize();
 function draw(){
  raf=0;if(dead||w<2||h<2)return;
  if(trial){
   const t=clamp((performance.now()-trial.start)/trial.duration,0,1),v=t*t*(3-2*t);
   trial.mesh.position.copy(trial.end).multiplyScalar(seated?1-v:v);
   if(t>=1){trial.mesh.visible=seated;trial=null;$('insert').disabled=false}
   else schedule()
  }
  renderer.render(scene,camera);labels()
 }
 function schedule(){if(!dead&&!raf)raf=requestAnimationFrame(draw)}
 controls.addEventListener('change',schedule);
 function layout(){
  const aspect=w/Math.max(h,1),d=fitRadius();
  // Fit the current camera projection, including oblique exploded pieces.
  const mid=activeBox.getCenter(new V());
  const front=direction().clone(),right=new V().crossVectors(camera.up,front).normalize(),top=new V().crossVectors(front,right);
  let rx=0,ry=0;
  const corner=new V();
  const include=(box,off)=>{
   for(let mask=0;mask<8;mask++){
    corner.set((mask&1?box.max:box.min).x,(mask&2?box.max:box.min).y,(mask&4?box.max:box.min).z);
    corner.add(off).sub(mid);
    rx=Math.max(rx,Math.abs(corner.dot(right)));ry=Math.max(ry,Math.abs(corner.dot(top)))
   }
  };
  if(link>=0)include(activeBox,new V());
  else for(const b of bodies)if(b.mesh.visible)include(b.box,b.mesh.position);
  const half=Math.max(rx/Math.max(aspect,.005),ry,d*.14)*1.105;
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
  schedule()
 }
 function resize(){
  if(dead)return;
  w=plate.clientWidth;h=plate.clientHeight;
  if(w<2||h<2)return;
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,Math.sqrt(2400000/(w*h))));
  renderer.setSize(w,h,false);layout()
 }
 const observer=new ResizeObserver(resize);observer.observe(plate);
 function look(d){
  const t=activeBox.getCenter(new V());
  camera.zoom=1;
  camera.position.copy(d).normalize().multiplyScalar(distance).add(t);
  controls.target.copy(t);camera.updateProjectionMatrix();controls.update();layout()
 }
 function normalView(n,close=false){
  const front=n.clone().normalize();
  const tangent=new V(0,0,1);
  if(Math.abs(front.z)>.91)tangent.set(.62,.78,0);
  tangent.addScaledVector(front,-tangent.dot(front)).normalize();
  const side=new V().crossVectors(front,tangent).normalize();
  return front.addScaledVector(tangent,close?.24:.56).addScaledVector(side,close?.15:.32).normalize()
 }
 function reset(){
  if(link>=0){
   const l=links[link];
   if(role==='pin'){
    const t=vector(l.row.tangent)||new V(1,0,0),across=new V().crossVectors(l.n,t).normalize();
    if(across.z<0)across.negate();
    const z=across.addScaledVector(l.n,.48).addScaledVector(t,.32).normalize();
    return look(z.lengthSq()>.8?z:home)
   }
   return look(normalView(l.n.clone().multiplyScalar(role==='from'?1:-1),true))
  }
  if(piece>=0){
   const l=links.find(j=>j.from===piece||j.to===piece);
   if(l)return look(normalView(l.n.clone().multiplyScalar(l.from===piece?1:-1)));
   if(offsets[piece].lengthSq()>0)return look(normalView(offsets[piece].clone().negate()))
  }
  look(home)
 }
 function position(){
  seated=false;trial=null;$('insert').disabled=false;
  const ix=current(),local=solo(),b=new Box();
  for(const m of materials.values())m.uniforms.radius.value=0;
  activeBox.makeEmpty();
  for(let i=0;i<bodies.length;i++){
   const row=bodies[i],m=row.mesh;
   m.visible=!local||i===ix;
   m.position.copy(offsets[i]).multiplyScalar(local?0:spread);
   if(m.visible)activeBox.union(b.copy(row.box).translate(m.position))
  }
  for(let k=0;k<links.length;k++){
   const l=links[k],m=l.mesh;if(!m)continue;
   m.visible=!local||(k===link&&role==='pin');
   m.position.addVectors(offsets[l.from],offsets[l.to]).multiplyScalar(local?0:spread*.5);
   if(m.visible)activeBox.union(b.copy(m.geometry.boundingBox).translate(m.position))
  }
  if(link>=0&&role!=='pin'){
   const l=links[link],s=Math.max(Number(l.row.width)||4,Number(l.row.depth)||3);
   const material=bodies[ix].mesh.material.uniforms,sign=role==='from'?1:-1;
   material.joint.value.copy(l.p);material.outward.value.copy(l.n).multiplyScalar(sign);
   material.travel.value.copy(l.s).multiplyScalar(sign);
   material.radius.value=.72*Math.hypot(s,Number(l.row.height)||1.6)+.35;
   material.depth.value=Number(l.row.depth)||2.8;
   // Isolate the real mating side without moving the cut or drawing a proxy.
   activeBox.setFromCenterAndSize(l.p,new V(1,1,1).multiplyScalar(clamp(s*2.6,6.5,span*.36)))
  }
 }

 function status(){
  $('part').value=link>=0&&role==='pin'?'-2':String(current());$('joint').value=String(link);
  $('all').hidden=!solo();$('dose').hidden=solo()||parts.length<2;
  $('edge').hidden=link<0;
  $('names').disabled=solo();$('spots').disabled=link>=0;
  $('inside').disabled=link>=0;
  $('spread').value=String(Math.round(spread*100));$('pct').textContent=$('spread').value+'%';
  let text='';
  if(link>=0){
   const l=links[link];
   $('left').textContent=partNames[l.from]+' 槽';$('right').textContent=partNames[l.to]+' 槽';
   $('peg').hidden=!l.mesh;
   $('insert').hidden=!l.mesh||role==='pin';$('insert').textContent='试插';press('insert',false);
   press('left',role==='from');press('right',role==='to');press('peg',role==='pin');
   text=l.name+'　·　'+(role==='pin'?'独立扁榫':partNames[l[role]]+' 配合槽');
   if(role==='pin'&&l.row.width&&l.row.height)text+='　·　'+Number(Number(l.row.width).toFixed(2))+' × '+Number(Number(l.row.height).toFixed(2))+' mm'
  }else if(piece>=0)text=partNames[piece]+' 单件　·　拖动查看接缝';
  else text=parts.length+' 件'+(hasJoints?'　·　'+links.length+' 个榫位':'')+'　·　点选部件单独查看';
  $('info').textContent=text
 }
 function focus(index){
  if(dead)return;
  piece=Number.isInteger(index)&&index>=0&&index<bodies.length?index:-1;
  link=-1;position();status();reset()
 }
 function focusJoint(k,side){
  if(dead||!links[k])return;
  link=k;piece=-1;role=side==='pin'&&!links[k].mesh?'from':side;
  position();status();reset()
 }
 function setSpread(val){
  const prev=activeBox.getCenter(new V());
  spread=clamp(Number(val)/100,0,1);position();status();
  const delta=activeBox.getCenter(new V()).sub(prev);
  camera.position.add(delta);controls.target.add(delta);controls.update();layout()
 }
 const xy=new V();
 function at(p,off){
  xy.copy(p).add(off).project(camera);
  return [(xy.x+1)*w*.5,(1-xy.y)*h*.5,xy.z]
 }
 function labels(){
  let leaders='',lines='';
  const busy=[];
  const place=(btn,x,y,width,height,vert)=>{
   const steps=vert?[[0,0],[0,-28],[0,28],[-35,0],[35,0]]:[[0,0],[0,-24],[0,24],[-24,0],[24,0]];
   if(x<-5||x>w+5||y<-5||y>h+5){btn.hidden=true;return}
   for(const [dx,dy] of steps){
    const a=clamp(Math.round(x+dx-width/2),4,w-width-4),b=clamp(Math.round(y+dy-height/2),3,h-height-4);
    if(!busy.some(r=>a<r[2]+3&&b<r[3]+3&&a+width+3>r[0]&&b+height+3>r[1])){
     busy.push([a,b,a+width,b+height]);
     btn.hidden=false;btn.style.transform='translate('+a+'px,'+b+'px)';
     if(Math.abs(a+width/2-x)+Math.abs(b+height/2-y)>10)leaders+='M'+x+' '+y+'L'+(a+width/2)+' '+(b+height/2);
     return
    }
   }
   btn.hidden=true
  };
  busy.push([Math.max(0,w/2-106),h-28,w/2+106,h]);
  for(const b of bodies){
   if(solo()||!showNames){b.btn.hidden=true;continue}
   const [x,y]=at(b.anchor,b.mesh.position);
   if(!b.size){
    b.btn.hidden=false;b.size=[b.btn.offsetWidth||41,b.btn.offsetHeight||25]
   }
   place(b.btn,x,y,...b.size,true)
  }
  for(const l of links){
   if(!showJoints||link>=0||piece>=0&&l.from!==piece&&l.to!==piece){l.btn.hidden=true;continue}
   const a=at(l.p,bodies[l.from].mesh.position),b=at(l.p,bodies[l.to].mesh.position);
   let x=a[0],y=a[1];
   if(piece<0){
    x=(x+b[0])*.5;y=(y+b[1])*.5;
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>9)lines+='M'+a[0]+' '+a[1]+'L'+b[0]+' '+b[1];
    if(l.mesh&&spread>.045){y-=19}
   }
   place(l.btn,x,y,27,21,false)
  }
  $('links').setAttribute('d',lines);$('leaders').setAttribute('d',leaders)
 }
 $('names').onclick=()=>{showNames=!showNames;press('names',showNames);schedule()};
 $('spots').onclick=()=>{showJoints=!showJoints;press('spots',showJoints);schedule()};
 $('part').onchange=e=>focus(+e.target.value);
 $('joint').onchange=e=>+e.target.value<0?focus(-1):focusJoint(+e.target.value,'from');
 $('insert').onclick=()=>{
  const l=links[link];
  if(!l?.mesh||role==='pin'||trial)return;
  seated=!seated;
  // Only translate the supplied independent key. The blind pocket follows
  // the plane normal, but a tapered insertion axis can include tangential travel.
  const end=l.s.clone().multiplyScalar((role==='from'?1:-1)*((+l.row.depth||2.8)+.9));
  trial={mesh:l.mesh,end,start:performance.now(),duration:matchMedia('(prefers-reduced-motion:reduce)').matches?1:850};
  l.mesh.visible=true;
  $('insert').disabled=true;$('insert').textContent=seated?'取下':'试插';press('insert',seated);
  $('info').textContent=l.name+'　·　'+partNames[l[role]]+(seated?' 单侧试插示意':' 配合槽');
  schedule()
 };
 $('left').onclick=()=>focusJoint(link,'from');
 $('right').onclick=()=>focusJoint(link,'to');
 $('peg').onclick=()=>focusJoint(link,'pin');
 $('all').onclick=()=>focus(-1);
 $('spread').oninput=e=>setSpread(e.target.value);
 $('closed').onclick=()=>setSpread(0);$('open').onclick=()=>setSpread(100);
 $('fit').onclick=reset;$('inside').onclick=()=>look(new V(0,0,1));
 $('reverse').onclick=()=>look(direction().clone().negate());
 const zoom=m=>{
  camera.zoom=clamp(camera.zoom*m,controls.minZoom,controls.maxZoom);
  camera.updateProjectionMatrix();schedule()
 };
 $('in').onclick=()=>zoom(1.25);$('out').onclick=()=>zoom(.8);
 canvas.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&solo()){e.preventDefault();e.stopPropagation();focus(-1)}
  else if(e.key==='+'||e.key==='=')zoom(1.25);
  else if(e.key==='-')zoom(.8);
  else if(e.key==='Home')reset()
 });
 canvas.addEventListener('pointerdown',e=>{
  pressed.add(e.pointerId);
  down=e.button===0&&pressed.size===1?{x:e.clientX,y:e.clientY}:null
 });
 canvas.addEventListener('pointermove',e=>{
  if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down=null
 });
 canvas.addEventListener('pointercancel',e=>{pressed.delete(e.pointerId);down=null});
 canvas.addEventListener('pointerup',e=>{
  pressed.delete(e.pointerId);
  if(!down||solo()||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5){down=null;return}
  down=null;
  const rect=canvas.getBoundingClientRect();
  pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  scene.updateMatrixWorld();camera.updateMatrixWorld();
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(scene.children,false)[0];
  if(!hit)return;
  const data=hit.object.userData;
  if(data.part!=null)focus(data.part);else if(data.link!=null)focusJoint(data.link,'pin')
 });
 function dispose(){
  if(dead)return;
  dead=true;if(raf)cancelAnimationFrame(raf);
  observer.disconnect();controls.dispose();dropScene();renderer.dispose();renderer.forceContextLoss?.();host.remove()
 }
 position();status();resize();reset();
 return {dispose,focus}
}
