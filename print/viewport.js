import * as THREE from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';

const V3 = THREE.Vector3, rad = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const up = new V3(0, 0, 1);
const iso = new V3(.95, -1.48, 1.18).normalize();

// Retain hard edges at holes and latches. Split a shared vertex only when
// its neighbouring face normals no longer belong to the same smooth patch.
function resinGeometry(p, input) {
  if (!(p instanceof Float32Array) || p.length < 9 || p.length % 3 ||
      !(input instanceof Uint32Array) || input.length < 3 || input.length % 3)
    throw new Error('网格坐标或三角面数据不完整');
  const count = p.length / 3, used = new Uint8Array(count);
  const normals = new Float32Array(p.length), index = new Uint32Array(input);
  const extra = [], splits = new Map();
  let faces = 0;
  function add(k, x, y, z, weight) {
    const i = input[k], a = 3 * i;
    const vx = normals[a], vy = normals[a+1], vz = normals[a+2];
    const dot = vx*x + vy*y + vz*z;
    if (dot >= 0 && dot*dot >= .46 * (vx*vx + vy*vy + vz*vz)) {
      normals[a] += x * weight; normals[a+1] += y * weight; normals[a+2] += z * weight;
      return;
    }
    let list = splits.get(i);
    if (!list) splits.set(i, list = []);
    let row;
    for (const item of list) {
      if (item.x*x + item.y*y + item.z*z >= .68 * Math.hypot(item.x,item.y,item.z)) {
        row = item; break;
      }
    }
    if (!row) {
      row = {i, j:count + extra.length, x:0, y:0, z:0};
      list.push(row); extra.push(row);
    }
    row.x += x * weight; row.y += y * weight; row.z += z * weight;
    index[k] = row.j;
  }
  for (let k=0; k<input.length; k+=3) {
    const a=input[k], b=input[k+1], c=input[k+2];
    if (a>=count || b>=count || c>=count) throw new Error('网格三角面索引越界');
    const i=3*a, j=3*b, l=3*c;
    const ux=p[j]-p[i], uy=p[j+1]-p[i+1], uz=p[j+2]-p[i+2];
    const vx=p[l]-p[i], vy=p[l+1]-p[i+1], vz=p[l+2]-p[i+2];
    let x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
    const n=Math.sqrt(x*x+y*y+z*z);
    if (!Number.isFinite(n)) throw new Error('网格坐标中存在无效数值');
    if (n < 1e-15) continue;
    used[a]=used[b]=used[c]=1; faces++;
    x/=n; y/=n; z/=n;
    const dot=ux*vx+uy*vy+uz*vz;
    const aa=Math.atan2(n,dot), ab=Math.atan2(n,ux*ux+uy*uy+uz*uz-dot);
    add(k,x,y,z,aa); add(k+1,x,y,z,ab); add(k+2,x,y,z,Math.PI-aa-ab);
  }
  if (!faces) throw new Error('没有可显示的有效三角面');
  const xyz = new Float32Array(p.length+extra.length*3), normal = new Float32Array(xyz.length);
  xyz.set(p); normal.set(normals);
  for (const {i,j,x,y,z} of extra) {
    xyz[3*j]=p[3*i]; xyz[3*j+1]=p[3*i+1]; xyz[3*j+2]=p[3*i+2];
    normal[3*j]=x; normal[3*j+1]=y; normal[3*j+2]=z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(normal,3));
  geo.setIndex(new THREE.BufferAttribute(index,1));
  geo.normalizeNormals();
  return {geo, used, xyz:xyz.subarray(0,p.length)};
}

function groundMaterial() {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.FrontSide,
    uniforms:{spacing:{value:10}, radius:{value:350}, foot:{value:new THREE.Vector2(100,100)},
      bed:{value:new THREE.Vector2()}, maxAlpha:{value:1}},
    vertexShader:
      'varying vec2 xy; void main(){ vec4 p = modelMatrix * vec4(position,1.); xy=p.xy; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:[
      'varying vec2 xy; uniform float spacing, radius, maxAlpha; uniform vec2 foot,bed;',
      'float lines(vec2 uv, float w) {',
      ' vec2 dt=max(fwidth(uv),vec2(.000001));',
      ' vec2 d=abs(fract(uv-.5)-.5)/dt;',
      ' return (1.-smoothstep(.02,w,min(d.x,d.y)))*(1.-smoothstep(.35,.80,max(dt.x,dt.y)));',
      '}',
      'void main(){',
      ' float fade=1.-smoothstep(.36,1.,length(xy)/radius);',
      ' float inBed=step(abs(xy.x),bed.x)*step(abs(xy.y),bed.y);',
      ' float layer=max(.095*lines(xy/spacing,.8),.18*lines(xy/spacing/5.,1.));',
      ' vec2 p=(xy/foot-vec2(.065,-.03)); float d=dot(p,p);',
      ' float ao=.20*exp(-d*1.08)+.08*exp(-d*3.25);',
      ' float a=ao+layer*mix(fade,1.,inBed)+.046*inBed;',
      ' gl_FragColor=vec4(mix(vec3(.22,.30,.29),vec3(.24,.20,.19),ao/max(.001,a)),a*maxAlpha);',
      '}'
    ].join('\n')
  });
}

function html(parent,tag,css) {
  const el=document.createElement(tag);
  el.style.cssText=css; parent.append(el);
  return el;
}
function marker(parent,text) {
  const el=html(parent,'div','position:absolute;top:0;left:0;width:12px;height:12px;box-sizing:border-box;border:2px solid #fff;border-radius:50%;background:#075f58;box-shadow:0 0 0 1px #075f58,0 2px 6px #132e2844;');
  const flag=html(el,'span','position:absolute;top:-25px;left:9px;font:700 11px/18px system-ui;color:#fff;text-align:center;border-radius:9px 9px 9px 2px;background:#075f58;min-width:18px;box-shadow:0 1px 4px #18373536;');
  flag.textContent=text;
  return el;
}
export function createViewport(host,{onMeasure=()=>{},onError=()=>{}}={}) {
  const oldPosition=host.style.position;
  const adjusted=getComputedStyle(host).position==='static';
  if (adjusted) host.style.position='relative';
  const root=html(host,'div','position:absolute;inset:0;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 46% 34%,#fcfbf7 0,#f4f3ee 59%,#e7e7e2 100%);font-family:system-ui,"Microsoft YaHei",sans-serif;');
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,stencil:true,powerPreference:'high-performance'});
  } catch (err) {
    root.remove(); if (adjusted) host.style.position=oldPosition;
    onError(err);
    const noop=()=>{};
    return {setMesh:noop,setTransform:noop,setPrinter:noop,setFinish:noop,measure:noop,clear:noop,setCut:noop,view:noop,dispose:noop};
  }
  renderer.setClearColor(0,0);
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const canvas=renderer.domElement;
  canvas.style.cssText='position:absolute;display:block;inset:0;width:100%;height:100%;touch-action:none;outline:none;cursor:grab;';
  canvas.setAttribute('aria-label','三维打印模型，可拖动旋转、滚轮或双指缩放');
  root.append(canvas);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.2,8000);
  camera.up.copy(up); camera.position.copy(iso).multiplyScalar(560);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true; controls.dampingFactor=.13; controls.rotateSpeed=.67;
  controls.panSpeed=.72; controls.zoomSpeed=.92; controls.zoomToCursor=true; controls.screenSpacePanning=true;
  controls.mouseButtons.LEFT=THREE.MOUSE.ROTATE;
  controls.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;
  controls.touches.ONE=THREE.TOUCH.ROTATE; controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  const key=new THREE.DirectionalLight(0xfff2e6,2.33);
  key.castShadow=true; key.shadow.mapSize.set(1536,1536);
  key.shadow.radius=3.7; key.shadow.bias=-.00033;
  const sky=new THREE.HemisphereLight(0xfffcf6,0xf9e7df,1.35);sky.position.set(0,0,1);
  const rim=new THREE.DirectionalLight(0xe2f2ff,1.16);rim.position.set(1.5,1.1,.68);
  const head=new THREE.DirectionalLight(0xfffcf8,.64);
  scene.add(key,key.target,sky,rim,head,head.target);
  const overlay=html(root,'div','pointer-events:none;position:absolute;inset:0;overflow:hidden;user-select:none;');
  const banner=html(overlay,'div','position:absolute;display:none;top:14px;left:50%;max-width:88%;transform:translateX(-50%);font:600 12px/18px system-ui;color:#9f3927;background:#fff3edea;border:1px solid #d89d8b80;border-radius:8px;padding:6px 12px;box-shadow:0 3px 12px #94453710;text-align:center;');
  banner.setAttribute('role','status');
  const ruler=html(overlay,'div','position:absolute;inset:0;display:none;');
  const dashes=html(ruler,'div','position:absolute;left:0;top:0;height:2px;transform-origin:0 50%;background:repeating-linear-gradient(to right,#08645c 0 5px,transparent 5px 9px);filter:drop-shadow(0 0 1px #fff);');
  const dots=[marker(ruler,'A'),marker(ruler,'B')];
  const caption=html(ruler,'div','position:absolute;top:0;left:0;color:#fff;background:#075b54;box-shadow:0 3px 12px #0b473b33;border:1px solid #ffffff88;border-radius:8px;white-space:nowrap;font:650 13px/20px system-ui;font-variant-numeric:tabular-nums;padding:4px 11px;');
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1,1),groundMaterial());
  ground.renderOrder=1;
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({color:0x62473f,opacity:.12,depthWrite:false}));
  shadow.receiveShadow=true;shadow.renderOrder=2;
  scene.add(ground,shadow);
  const shellBox=new THREE.BoxGeometry(1,1,1);
  const printer=new THREE.LineSegments(new THREE.EdgesGeometry(shellBox),new THREE.LineDashedMaterial({
    color:0x37746b,transparent:true,opacity:.58,depthWrite:false,dashSize:.036,gapSize:.015
  }));
  shellBox.dispose();
  printer.computeLineDistances(); printer.renderOrder=4; printer.visible=false;
  scene.add(printer);
  const cutPlane=new THREE.Plane(new V3(0,0,-1),0);
  const envelope={value:new V3(0,0,0)};
  const printLayer={value:new THREE.Vector2(0,0)};
  const resin=new THREE.MeshPhysicalMaterial({
    color:0xe9947f,roughness:.54,metalness:0,clearcoat:.13,clearcoatRoughness:.42,
    side:THREE.DoubleSide,clipShadows:true,clippingPlanes:[cutPlane]
  });
  resin.onBeforeCompile=(shader)=>{
    shader.uniforms.printLimits=envelope;shader.uniforms.printLayer=printLayer;
    shader.vertexShader='varying vec3 buildXYZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n buildXYZ=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 buildXYZ;\nuniform vec3 printLimits;\nuniform vec2 printLayer;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',[
        '#include <color_fragment>',
        'if(printLimits.z>0. && any(greaterThan(abs(buildXYZ),printLimits+vec3(.001)))) {',
        ' float a=step(.7,fract((buildXYZ.x+buildXYZ.y+buildXYZ.z)/8.));',
        ' diffuseColor.rgb=mix(vec3(.81,.074,.038),vec3(1.,.37,.14),a*.72);',
        '}'
      ].join('\n'));
    shader.fragmentShader=finishShader(shader.fragmentShader);
  };
  // Actual layer periodicity is expressed in world mm. Attenuate the
  // fundamental before Nyquist rather than exaggerating the printed pitch.
  function finishShader(source){
    return source.replace('#include <normal_fragment_maps>',[
      '#include <normal_fragment_maps>',
      'if (printLayer.x>0.) {',
      ' float fdm=printLayer.y;',
      ' float cycles=buildXYZ.z/printLayer.x;',
      ' float footprint=length(vec2(dFdx(cycles),dFdy(cycles)));',
      ' vec3 axisZ=mat3(viewMatrix)*vec3(0.,0.,1.);',
      ' vec3 slope=axisZ-normal*dot(axisZ,normal);',
      ' float weight=(1.-smoothstep(.17,.46,footprint))*smoothstep(.065,.42,length(slope));',
      ' float phase=6.2831853*fract(cycles);',
      ' float ridge=cos(phase)*weight;',
      ' float tilt=sin(phase)*weight;',
      ' diffuseColor.rgb*=1.-ridge*mix(.048,.125,fdm);',
      ' roughnessFactor=clamp(roughnessFactor+ridge*mix(.035,.075,fdm),.075,1.);',
      ' normal=normalize(normal-slope*tilt*mix(.075,.29,fdm));',
      '}'
    ].join('\n'));
  }
  function setFinish({enabled=false,color='#dc8c73',layerHeight=.2,mode='fdm'}={}){
    if(gone)return;
    const h=Number(layerHeight),fdm=mode==='fdm';
    if(enabled&&(!Number.isFinite(h)||h<=0||(!fdm&&mode!=='resin')||
        typeof color!=='string'||!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)))
      return report(new Error('请检查打印外观的颜色、工艺和层高'));
    resin.color.set(enabled?color:0xe9947f);
    resin.roughness=enabled?(fdm ? .73 : .34):.54;
    resin.clearcoat=enabled?(fdm ? .034 : .25):.13;
    resin.clearcoatRoughness=enabled?(fdm ? .60 : .26):.42;
    printLayer.value.set(enabled?h:0,fdm?1:0);
    request();
  }
  const gauge=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,12,1,true),
    new THREE.MeshBasicMaterial({color:0x075b54,depthWrite:false,clippingPlanes:[cutPlane]}));
  gauge.visible=false; gauge.renderOrder=6; scene.add(gauge);
  const panel=new THREE.Group(); panel.visible=false; scene.add(panel);
  const sliceFace=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    color:0x176e66,side:THREE.DoubleSide,stencilWrite:true,stencilRef:0,
    stencilFunc:THREE.NotEqualStencilFunc,stencilFail:THREE.ReplaceStencilOp,
    stencilZFail:THREE.ReplaceStencilOp,stencilZPass:THREE.ReplaceStencilOp
  }));
  sliceFace.renderOrder=-1;
  const wash=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    color:0x4ab8ac,side:THREE.DoubleSide,transparent:true,opacity:.09,depthWrite:false
  }));
  wash.renderOrder=5;
  const outline=new THREE.LineSegments(new THREE.EdgesGeometry(wash.geometry),new THREE.LineDashedMaterial({
    color:0x1b716c,transparent:true,opacity:.78,dashSize:.018,gapSize:.012,depthWrite:false
  }));
  outline.computeLineDistances();outline.renderOrder=6; panel.add(sliceFace,wash,outline);
  // Winding-number stencil makes a true section cap, leaving hollow areas open.
  const stencilMaterials=[THREE.BackSide,THREE.FrontSide].map((side,i)=>{
    const op=i===0?THREE.IncrementWrapStencilOp:THREE.DecrementWrapStencilOp;
    return new THREE.MeshBasicMaterial({side,clippingPlanes:[cutPlane],colorWrite:false,depthTest:false,
      depthWrite:false,stencilWrite:true,stencilFunc:THREE.AlwaysStencilFunc,
      stencilFail:op,stencilZFail:op,stencilZPass:op});
  });
  let data=null,mesh=null,stencils=[],gone=false,lost=false,job=0,width=0,height=0;
  let pose=[1,0,0,0], volume=[220,220,250], showVolume=false, cut=null;
  let measuring=false, dragging=false, gesture=null, points=[], ready=false;
  const active=new Set(), size=new V3(), center=new V3();
  let diagonal=220,fitRadius=1;
  const pixel=new THREE.Vector2(), raycaster=new THREE.Raycaster();
  const localY=new V3(0,1,0);
  cutPlane.constant=1e9;
  const report=(error)=>onError(error instanceof Error?error:new Error(String(error)));
  function request(){
    if (!gone&&!lost&&!job) job=requestAnimationFrame(draw);
  }
  function cursor(){
    canvas.style.cursor=dragging?'grabbing':measuring?'crosshair':'grab';
  }
  function worldPoints(){
    return mesh?points.map(p=>p.clone().applyMatrix4(mesh.matrixWorld)):[];
  }
  function announce(){
    const [a,b]=worldPoints();
    const distance=b?a.distanceTo(b):null;
    caption.textContent=b?distance.toFixed(2)+' mm':'';
    ruler.style.display=a?'block':'none';
    dots[1].style.display=dashes.style.display=caption.style.display=b?'block':'none';
    const value={distance,a:a?a.toArray():null,b:b?b.toArray():null};
    request(); onMeasure(value);
  }
  function clear(){
    if(gone)return;
    points=[]; gauge.visible=false; announce();
  }
  function measure(on){
    if (gone) return;
    measuring=!!on; gesture=null; cursor();
  }
  function updateRuler(){
    gauge.visible=false;
    if(!points.length||!mesh)return;
    const world=worldPoints();
    const pp=world.map(p=>p.clone().project(camera));
    const visible=pp.every(p=>p.z>=-1 && p.z<=1 && Number.isFinite(p.x));
    ruler.style.visibility=visible?'visible':'hidden';
    if(!visible)return;
    const screen=pp.map(p=>({x:(1+p.x)*width*.5,y:(1-p.y)*height*.5}));
    const [a,b]=screen,dx=b?b.x-a.x:0,dy=b?b.y-a.y:0;
    const span=b?Math.hypot(dx,dy):Infinity;
    const crowded=span<115;
    for (let i=0;i<screen.length;i++){
      const {x,y}=screen[i], dot=dots[i], flag=dot.firstElementChild;
      const radius=span<26?4:6;
      dot.style.width=dot.style.height=2*radius+'px';
      dot.style.transform='translate('+(x-radius)+'px,'+(y-radius)+'px)';
      dot.style.opacity=cut!==null&&world[i].z>cut+.0001?'.56':'1';
      const left=x>width-31||(crowded&&x>=30&&(i===0?dx>=0:dx<0));
      flag.style.left=left?'-24px':(radius+3)+'px';
      flag.style.top=crowded?'-7px':y<35?'11px':'-25px';
      flag.style.borderRadius=left?'9px 9px 2px 9px':'9px 9px 9px 2px';
    }
    if(!b)return;
    dashes.style.width=span+'px';
    dashes.style.transform='translate('+a.x+'px,'+(a.y-1)+'px) rotate('+Math.atan2(dy,dx)+'rad)';
    const cw=caption.offsetWidth,ch=caption.offsetHeight;
    const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    const vertical=Math.abs(dy)>Math.abs(dx)*1.1;
    const lo=crowded?Math.min(a.y,b.y):cy,hi=crowded?Math.max(a.y,b.y):cy;
    const gap=crowded?19:14,side=crowded?34:16;
    const leftOfLine=cx+side+cw>width-6;
    const px=vertical ? (leftOfLine?cx-cw-side:cx+side) : cx-cw/2;
    const py=vertical ? cy-ch/2 : lo<ch+gap+7?hi+gap:lo-ch-gap;
    const tx=clamp(px,6,Math.max(6,width-cw-6));
    const ty=clamp(py,6,Math.max(6,height-ch-6));
    caption.style.transform='translate('+tx+'px,'+ty+'px)';
    const delta=world[1].clone().sub(world[0]),length=delta.length();
    if(length<1e-7)return;
    gauge.position.lerpVectors(world[0],world[1],.5);
    const depth=-gauge.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const r=Math.max(1e-5,2.9*depth*Math.tan(camera.fov*rad/2)/height);
    gauge.scale.set(r,length,r);
    gauge.quaternion.setFromUnitVectors(localY,delta.normalize());
    gauge.visible=true;
  }
  function draw(){
    job=0;
    if (gone||lost||!width||!height)return;
    try{
      if(controls.update())request();
      camera.updateMatrixWorld();
      head.position.copy(camera.position);head.target.position.copy(controls.target);
      const above=clamp(camera.position.z/Math.max(diagonal*.55,1),0,1);
      ground.visible=shadow.visible=!!mesh&&above>0;
      ground.material.uniforms.maxAlpha.value=above;
      shadow.material.opacity=.12*above;
      updateRuler();
      renderer.render(scene,camera);
    }catch(error){report(error)}
  }
  function pick(e){
    if(!mesh||gone)return;
    const b=canvas.getBoundingClientRect();
    if(!b.width||!b.height)return;
    pixel.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    camera.updateMatrixWorld(); mesh.updateMatrixWorld();
    raycaster.setFromCamera(pixel,camera);
    const hits=raycaster.intersectObject(mesh,false);
    const hit=hits.find(h=>cut===null||h.point.z<=cut+1e-5);
    let point=hit?.point;
    // The clipped cross-section is real material too. Test winding along the
    // ray beyond the cap, so a tap in an open hole still reaches the far wall.
    if(panel.visible&&hits.length){
      const ray=raycaster.ray, cap=ray.intersectPlane(cutPlane,new V3());
      const t=cap?ray.origin.distanceTo(cap):Infinity;
      if(cap&&(!hit||t<hit.distance)){
        let winding=0, prior=-Infinity, lastSign=0;
        const axis=ray.direction.clone().applyQuaternion(mesh.quaternion.clone().invert());
        for(const h of hits){
          if(h.distance<t-1e-6)continue;
          const sign=Math.sign(h.face.normal.dot(axis));
          if(h.distance-prior>1e-6||lastSign!==sign)winding+=sign;
          prior=h.distance;lastSign=sign;
        }
        if(winding)point=cap;
      }
    }
    if(!point)return;
    if(points.length===2)points=[];
    points.push(mesh.worldToLocal(point.clone())); announce();
  }
  function down(e){
    active.add(e.pointerId);
    gesture=measuring&&active.size===1&&e.isPrimary&&e.button===0?
      {id:e.pointerId,x:e.clientX,y:e.clientY,limit:e.pointerType==='touch'?9:5}:null;
  }
  function move(e){
    if(gesture&&gesture.id===e.pointerId&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>gesture.limit)gesture=null;
  }
  function end(e){
    move(e);
    const tap=gesture&&gesture.id===e.pointerId&&active.size===1;
    active.delete(e.pointerId); gesture=null;
    if(tap&&e.type==='pointerup'&&measuring)pick(e);
  }
  function onStart(){dragging=true; cursor();request()}
  function onEnd(){dragging=false;cursor();request()}
  function contextLost(e){
    e.preventDefault(); lost=true;
    report(new Error('图形设备暂时不可用，等待恢复显示。'));
  }
  function contextRestored(){lost=false;renderer.shadowMap.needsUpdate=true;request()}
  canvas.addEventListener('pointerdown',down,true);
  canvas.addEventListener('pointermove',move,true);
  canvas.addEventListener('pointerup',end,true);
  canvas.addEventListener('pointercancel',end,true);
  canvas.addEventListener('webglcontextlost',contextLost);
  canvas.addEventListener('webglcontextrestored',contextRestored);
  controls.addEventListener('change',request);controls.addEventListener('start',onStart);controls.addEventListener('end',onEnd);

  function section(){
    cutPlane.constant=cut===null?Math.max(1e6,diagonal*100):cut;
    const activeCut=!!mesh&&cut!==null&&cut>=0&&cut<=size.z;
    panel.visible=activeCut;
    for(const pass of stencils)pass.visible=activeCut;
    if(activeCut){
      panel.position.z=cut;
      const pad=diagonal*.055;
      panel.scale.set(size.x+pad,size.y+pad,1);
    }
    renderer.shadowMap.needsUpdate=true; request();
  }
  function setCut(z){
    if(gone)return;
    if(z!=null&&!Number.isFinite(Number(z)))return report(new Error('切面高度无效'));
    cut=z==null?null:Number(z);
    section();
  }
  function decorate(){
    const [w,d,h]=volume;
    printer.visible=showVolume;printer.scale.set(w,d,h);printer.position.z=h*.5;
    const over=['X','Y','Z'].filter((_,i)=>size.getComponent(i)>volume[i]+.001);
    const warning=showVolume&&mesh&&over.length;
    banner.textContent=warning?'超出打印空间 · '+over.join(' / ')+' 轴':'';
    banner.style.display=warning?'block':'none';banner.setAttribute('aria-label',banner.textContent);
    printer.material.color.set(warning?0xba5137:0x37746b);
    if(showVolume)envelope.value.set(w/2,d/2,h);else envelope.value.setScalar(0);
    const floorSize=Math.max(diagonal,showVolume?Math.hypot(w,d):0,1);
    const un=ground.material.uniforms;
    un.spacing.value=Math.pow(10,Math.floor(Math.log10(floorSize/13)));
    un.radius.value=floorSize*1.7;
    un.foot.value.set(Math.max(size.x*.53,diagonal*.1),Math.max(size.y*.53,diagonal*.1));
    un.bed.value.set(showVolume?w/2:0,showVolume?d/2:0);
    ground.scale.setScalar(floorSize*4);shadow.scale.copy(ground.scale);
    ground.position.z=-.00035*diagonal;shadow.position.z=-.00025*diagonal;
    ground.visible=shadow.visible=!!mesh;
    const sc=key.shadow.camera,edge=diagonal*.82;
    Object.assign(sc,{left:-edge,right:edge,top:edge,bottom:-edge,near:diagonal*.4,far:diagonal*6});
    sc.updateProjectionMatrix();
    key.shadow.normalBias=diagonal*.00105;
    key.position.set(-1.2,-1.25,2.05).multiplyScalar(diagonal).add(center);key.target.position.copy(center);
    renderer.shadowMap.needsUpdate=true;
    controls.minDistance=Math.max(diagonal*.035,.001);
    controls.maxDistance=80*floorSize;
    camera.near=Math.max(.0001,diagonal*.0004);camera.far=floorSize*110;
    camera.updateProjectionMatrix();
    request();
  }
  function setPrinter(dimensions,show=true){
    if(gone)return;
    if(dimensions!=null){
      if(dimensions.length!==3||Array.from(dimensions).some(v=>!Number.isFinite(Number(v))||Number(v)<=0))
        return report(new Error('打印空间的宽度、深度和高度均需大于零'));
      const next=Array.from(dimensions,Number);
      if(showVolume===!!show&&next.every((v,i)=>v===volume[i]))return;
      volume=next;
    }
    showVolume=!!show;
    decorate(); if(mesh)view('fit');
  }
  function direction(){
    const dir=camera.position.clone().sub(controls.target);
    return dir.lengthSq()===0?iso.clone():dir.normalize();
  }
  // Project the actual transformed vertices. This avoids the excess whitespace
  // from fitting a rotated box and never estimates the bounds from eight corners.
  function viewportBounds(){
    const padding=showVolume ? .10 : .08;
    let left=width*padding,right=left,top=height*padding,bottom=top;
    const stage=host.parentElement;
    if(stage?.classList.contains('stage')){
      const base=root.getBoundingClientRect();
      function sibling(selector){
        const r=stage.querySelector(':scope > '+selector)?.getBoundingClientRect();
        return r&&r.width&&r.height ? {x:r.left-base.left,y:r.top-base.top,r:r.right-base.left,b:r.bottom-base.top,width:r.width,height:r.height}:null;
      }
      const part=sibling('.overlay'), tools=sibling('.tools'), views=sibling('#views'), hud=sibling('#hud');
      if(part)top=Math.max(top,part.b+7);
      if(views){
        if(views.width<views.height)right=Math.max(right,width-views.x+6);
        else if(part&&views.y>part.b)top=Math.max(top,views.b+5);
        else top=Math.max(top,views.b+7);
      }
      if(tools)left=Math.max(left,tools.r+6);
      if(hud)bottom=Math.max(bottom,height-hud.y+7);
      if(part&&banner.style.display==='block'){
        const end=views&&views.y<part.b ? views.x-8 : width-(part.x||8);
        const start=part.r+6;
        const gap=end-start;
        const full=banner.getAttribute('aria-label')||'';
        const short=full.replace('超出打印空间','超限').replaceAll(' / ','/').replace(' 轴','');
        const compact=gap<175;
        const moveDown=gap<Math.max(63,short.length*8+14);
        banner.textContent=compact?short:full;
        banner.style.whiteSpace='nowrap';
        banner.style.fontSize=compact?'11px':'12px';
        banner.style.padding=compact?'4px 7px':'6px 12px';
        const mid=(start+end)*.5;
        const belowX=views&&views.width>views.height ? (views.r+width)*.5 : part.x+56;
        banner.style.left=(moveDown?belowX:mid)+'px';
        banner.style.top=(moveDown?part.b+7:part.y+(part.height-(compact?28:32))*.5)+'px';
      }
    }
    left=Math.min(left,width*.23);right=Math.min(right,width*.23);
    top=Math.min(top,height*.225);bottom=Math.min(bottom,height*.225);
    // Offset the optical centre into the unobstructed area; projection and
    // raycasting both use the same off-axis matrix.
    camera.setViewOffset(width,height,(right-left)*.5,(bottom-top)*.5,width,height);
    return {x:(width-left-right)/width,y:(height-top-bottom)/height};
  }
  function framing(dir){
    const aim=center.clone();
    if(showVolume)aim.z=Math.max(size.z,volume[2])*.5;
    const right=new V3().crossVectors(up,dir);
    if(right.lengthSq()<1e-12)right.set(1,0,0);else right.normalize();
    const vertical=new V3().crossVectors(dir,right).normalize();
    const inset=viewportBounds(),tangent=Math.tan(camera.fov*rad/2);
    const halfY=tangent*inset.y,halfX=tangent*camera.aspect*inset.x;
    let required=.001;
    const add=(x,y,z)=>{
      const toward=dir.x*x+dir.y*y+dir.z*z;
      const xRequest=Math.abs(right.x*x+right.y*y+right.z*z)/halfX;
      const yRequest=Math.abs(vertical.x*x+vertical.y*y+vertical.z*z)/halfY;
      required=Math.max(required,toward+xRequest,toward+yRequest);
    };
    if(data){
      const p=data.world;
      for(let i=0;i<p.length;i+=3)if(data.used[i/3])add(p[i],p[i+1],p[i+2]-aim.z);
    }
    if(showVolume){
      for(const sx of [-1,1])for(const sy of [-1,1])for(const z of [0,volume[2]])
        add(sx*volume[0]/2,sy*volume[1]/2,z-aim.z);
    }
    return {aim,radius:Math.max(required,diagonal*.24)};
  }
  function place(dir,factor=1){
    if(!mesh||!width||!height)return;
    const wasDamping=controls.enableDamping;
    controls.enableDamping=false;controls.update();
    dir.normalize();
    if(Math.abs(dir.z)>.99999999){
      dir.set(0,-.00001,Math.sign(dir.z)).normalize();
    }
    const frame=framing(dir);
    fitRadius=frame.radius;
    const radius=clamp(fitRadius*factor,controls.minDistance,controls.maxDistance);
    controls.target.copy(frame.aim);
    camera.position.copy(frame.aim).addScaledVector(dir,radius);
    camera.lookAt(frame.aim);controls.update();controls.enableDamping=wasDamping;
    camera.updateMatrixWorld();ready=true;request();
  }
  function view(name='fit'){
    if(gone||!mesh)return;
    let dir;
    switch(name){
      case 'iso':dir=iso.clone();break;
      case 'top':dir=new V3(0,-.00001,1);break;
      case 'front':dir=new V3(0,-1,0);break;
      case 'side':dir=new V3(1,0,0);break;
      case 'inside':dir=new V3(.04,-.19,1).applyQuaternion(mesh.quaternion);break;
      case 'outside':dir=new V3(.14,-.34,-1).applyQuaternion(mesh.quaternion);break;
      default:dir=direction();
    }
    place(dir);
  }
  function resize(){
    if(gone)return;
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    const prev=ready?camera.position.distanceTo(controls.target)/fitRadius:1;
    const dir=direction();
    width=w;height=h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,Math.sqrt(3400000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    if(mesh)place(dir,prev);
    request();
  }
  function updatePose(fresh=false){
    const [scale,rx,ry,rz]=pose;
    mesh.rotation.set(rx*rad,ry*rad,rz*rad,'ZYX');
    mesh.scale.setScalar(scale);mesh.position.setScalar(0);mesh.updateMatrix();
    const m=mesh.matrix.elements,{xyz,world,used}=data;
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=0;i<xyz.length;i+=3){
      if(!used[i/3])continue;
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      const u=m[0]*x+m[4]*y+m[8]*z,v=m[1]*x+m[5]*y+m[9]*z,w=m[2]*x+m[6]*y+m[10]*z;
      world[i]=u;world[i+1]=v;world[i+2]=w;
      x0=Math.min(x0,u);y0=Math.min(y0,v);z0=Math.min(z0,w);
      x1=Math.max(x1,u);y1=Math.max(y1,v);z1=Math.max(z1,w);
    }
    const tx=-(x0+x1)/2,ty=-(y0+y1)/2;
    mesh.position.set(tx,ty,-z0);mesh.updateMatrixWorld(true);
    for(let i=0;i<world.length;i+=3){
      world[i]+=tx;world[i+1]+=ty;world[i+2]-=z0;
    }
    size.set(x1-x0,y1-y0,z1-z0);center.set(0,0,size.z/2);
    diagonal=Math.max(size.length(),.01);
    const prev=ready?camera.position.distanceTo(controls.target)/fitRadius:1;
    decorate(); section();
    if(fresh||!ready)place(iso.clone());else place(direction(),prev);
    if(points.length)announce();
    return size.toArray();
  }
  function setTransform(scale=1,rx=0,ry=0,rz=0){
    if(gone)return;
    const next=[scale,rx,ry,rz].map(Number);
    if(!next.every(Number.isFinite)||next[0]<=0)return report(new Error('比例和旋转角度无效'));
    if(mesh&&next.every((v,i)=>v===pose[i]))return size.toArray();
    pose=next;
    if(mesh)return updatePose();
  }
  function setMesh(positions,indices){
    if(gone)return;
    let next;
    try{
      next=resinGeometry(positions,indices);
      next.world=new Float64Array(next.xyz.length);
      next.geo.computeBoundingSphere();
    }catch(error){next?.geo.dispose();return report(error)}
    clearSeats();if(mesh){scene.remove(mesh);mesh.geometry.dispose()}
    data=next;mesh=new THREE.Mesh(data.geo,resin);
    mesh.castShadow=mesh.receiveShadow=true;
    stencils=stencilMaterials.map((material,i)=>{
      const pass=new THREE.Mesh(data.geo,material);
      pass.renderOrder=-4+i; pass.visible=false;
      mesh.add(pass);return pass;
    });
    scene.add(mesh);ready=false;
    clear();return updatePose(true);
  }
  let marks=[];
  function clearSeats(){
    for(const obj of marks){
      obj.removeFromParent();obj.geometry.dispose();obj.material.dispose();
    }
    marks=[];request()
  }
  function seatMarks(cuts){
    clearSeats();
    if(!mesh||!cuts)return;
    for(const cut of cuts){
      const center=new V3().fromArray(cut.origin);
      const x=new V3().fromArray(cut.axis),z=new V3().fromArray(cut.normal);
      const y=new V3().crossVectors(z,x).normalize();
      const r=cut.width/2,dx=(cut.length-cut.width)/2,pts=[];
      for(let j=0;j<2;j++)for(let i=0;i<=(dx>0?40:39);i++){
        const a=Math.PI*(i/40+j-.5);
        pts.push(center.clone().addScaledVector(x,dx*(1-2*j)+r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)).addScaledVector(z,.066));
      }
      const curve=new THREE.CatmullRomCurve3(pts,true);
      const geo=new THREE.TubeGeometry(curve,184,.058,6,true);
      const mark=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x0c5c50,toneMapped:false}));
      marks.push(mark);mesh.add(mark)
    }
    request();
  }
  function focusSeat(origin,normal){
    if(!mesh||gone)return;
    const target=mesh.localToWorld(new V3().fromArray(origin));
    const dir=new V3().fromArray(normal).applyQuaternion(mesh.quaternion).normalize();
    const damp=controls.enableDamping;
    controls.enableDamping=false;controls.update();
    viewportBounds();
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir,pose[0]*98/Math.min(1,camera.aspect));
    camera.lookAt(target);controls.update();controls.enableDamping=damp;
    camera.updateMatrixWorld();request();
  }
  function replaceForHoles(P,I,seats){
    if(!mesh||gone)return setMesh(P,I);
    const dir=direction(),factor=camera.position.distanceTo(controls.target)/fitRadius;
    const anchors=Object.values(seats).map(q=>new V3().fromArray(q.matrix.map(row=>row[3])));
    const keep=points.some(p=>anchors.some(c=>p.distanceTo(c)<22))?[]:points.map(p=>p.clone());
    setMesh(P,I);place(dir,factor);
    if(keep.length){points=keep;announce();request()}
  }
  const observer=new ResizeObserver(resize);
  observer.observe(root);window.addEventListener('resize',resize);
  resize();ground.visible=shadow.visible=false;
  function dispose(){
    if(gone)return; gone=true;
    cancelAnimationFrame(job);observer.disconnect();window.removeEventListener('resize',resize);
    controls.removeEventListener('change',request);
    controls.removeEventListener('start',onStart);controls.removeEventListener('end',onEnd);
    controls.dispose();
    canvas.removeEventListener('pointerdown',down,true);
    canvas.removeEventListener('pointermove',move,true);
    canvas.removeEventListener('pointerup',end,true);
    canvas.removeEventListener('pointercancel',end,true);
    canvas.removeEventListener('webglcontextlost',contextLost);
    canvas.removeEventListener('webglcontextrestored',contextRestored);
    const resources=new Set([resin,...stencilMaterials]);
    scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material)});
    for(const res of resources)res.dispose();
    key.shadow.dispose(); scene.clear();renderer.dispose();renderer.forceContextLoss();
    active.clear();data=mesh=null;points=[];stencils=[];
    root.remove();if(adjusted)host.style.position=oldPosition;
  }
  return {setMesh,seatMarks,clearSeats,focusSeat,replaceForHoles,setTransform,setPrinter,setFinish,measure,clear,setCut,view,dispose};
}
