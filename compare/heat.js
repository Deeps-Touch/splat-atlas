import * as THREE from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';

// Equal stops in display sRGB; the legend can use these hex colours directly.
export const palette = ['#739dbe','#3ebaca','#73d9bb','#f3dc72','#fa994c','#ee5745'];
const eye = [.3216,.2211,.62444];
const clamp = THREE.MathUtils.clamp;
const rgb = palette.map(hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
function swatch(t){
  const f=clamp(t,0,1)*(palette.length-1),i=Math.min(Math.floor(f),palette.length-2);
  return 'rgb('+rgb[i].map((c,k)=>Math.round(c+(rgb[i+1][k]-c)*(f-i))).join(',')+')';
}

// Ignore residual drag inertia when the comparison controller supplies an
// explicit eye or target. Vendored OrbitControls r184 has no public stop()
// for damping. Leave its ordinary pan, orbit and auto-rotation untouched.
class ComparisonControls extends OrbitControls {
  update(dt){
    const p=this.object.position,t=this.target;
    if(this.savedEye&&(!p.equals(this.savedEye)||!t.equals(this.savedTarget))){
      this._sphericalDelta?.set(0,0,0);
      this._panOffset?.set(0,0,0);
    }
    const moved=super.update(dt);
    (this.savedEye ||= new THREE.Vector3()).copy(p);
    (this.savedTarget ||= new THREE.Vector3()).copy(t);
    return moved;
  }
}
function geometryOf(positions,indices,values){
  if(!(positions instanceof Float32Array) || positions.length<9 || positions.length%3 ||
     !(indices instanceof Uint32Array) || !indices.length || indices.length%3 ||
     !(values instanceof Float32Array) || values.length*3!==positions.length)
    throw Error('偏差数据与模型顶点数不一致');
  for(let i=0;i<positions.length;i++)if(!Number.isFinite(positions[i]))throw Error('模型坐标无效');
  for(let i=0;i<indices.length;i++)if(indices[i]>=values.length)throw Error('模型三角面索引越界');
  for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i])||values[i]<0)throw Error('表面距离需为非负毫米值');
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('deviation',new THREE.BufferAttribute(values,1));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function heatMaterial(max){
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,toneMapped:false,
    uniforms:{
      ramp:{value:rgb.map(c=>new THREE.Vector3(...c).multiplyScalar(1/255))},
      limit:{value:max}
    },
    vertexShader:[
      'attribute float deviation;',
      'varying float mm;',
      'varying vec3 vN,vP;',
      'void main(){',
      ' vec4 p=modelViewMatrix*vec4(position,1.);',
      ' mm=deviation; vN=normalMatrix*normal; vP=p.xyz;',
      ' gl_Position=projectionMatrix*p;',
      '}'
    ].join('\n'),
    fragmentShader:[
      'uniform vec3 ramp[6];',
      'uniform float limit;',
      'varying float mm;',
      'varying vec3 vN,vP;',
      'void main(){',
      // Interpolate the distance, not the colours. In particular, don't
      // clamp at vertices or a large outlier can move a threshold contour.
      ' float x=clamp(mm/limit,0.,1.)*5.;',
      ' int j=min(int(x),4);',
      ' vec3 col=mix(ramp[j],ramp[j+1],x-float(j));',
      ' vec3 face=normalize(cross(dFdx(vP),dFdy(vP)));',
      ' vec3 n=dot(vN,vN)>1e-14 ? normalize(vN)*(gl_FrontFacing?1.:-1.) : face;',
      ' n=normalize(mix(face,n,smoothstep(.58,.94,dot(face,n))));',
      ' vec3 v=normalize(-vP);',
      ' vec3 key=normalize(vec3(-.56,.72,.65));',
      ' float fill=max(0.,dot(n,normalize(vec3(.8,.24,.18))));',
      ' float keyLight=dot(n,key);',
      ' float shade=.83+.22*keyLight+.10*fill+.035*max(dot(n,v),0.);',
      ' float bevel=pow(1.-clamp(dot(n,v),0.,1.),3.);',
      ' float spec=pow(max(dot(n,normalize(v+key)),0.),38.);',
      ' vec3 lit=clamp(col*shade+vec3(.085*bevel+.046*spec),vec3(0.),vec3(1.));',
      ' gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));',
      ' #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
}

// Bucket triangles by centroid, but test their full extents. This remains
// exact at cell boundaries and avoids scanning the whole shell on hover.
function makeSampler(geometry,mesh,camera){
  const p=geometry.attributes.position.array,v=geometry.attributes.deviation.array;
  const index=geometry.index.array,box=geometry.boundingBox;
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const dims=box.getSize(new THREE.Vector3()),lo=box.min;
  const nx=32/(3*(dims.x||1)),ny=32/(3*(dims.y||1)),nz=32/(3*(dims.z||1));
  const bins=new Array(32*32*32),active=[],links=new Int32Array(index.length/3);
  function vertices(k){
    a.fromArray(p,index[k]*3);b.fromArray(p,index[k+1]*3);c.fromArray(p,index[k+2]*3);
  }
  for(let k=0;k<index.length;k+=3){
    vertices(k);
    const x=Math.min(31,Math.floor((a.x+b.x+c.x-3*lo.x)*nx));
    const y=Math.min(31,Math.floor((a.y+b.y+c.y-3*lo.y)*ny));
    const z=Math.min(31,Math.floor((a.z+b.z+c.z-3*lo.z)*nz));
    const id=x+32*y+1024*z;
    let cell=bins[id];
    if(!cell){
      cell=bins[id]={head:-1,bounds:new THREE.Box3()};
      active.push(cell);
    }
    links[k/3]=cell.head;cell.head=k;
    cell.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  for(const cell of active)cell.bounds.expandByScalar(1e-6);
  const hit=new THREE.Vector3(),bary=new THREE.Vector3(),pixel=new THREE.Vector2();
  const caster=new THREE.Raycaster(),ray=new THREE.Ray(),forward=new THREE.Vector3();
  const inverse=mesh.matrixWorld.clone().invert();
  return function sample(x,y){
    // A focused peak lies exactly on a shared vertex. A sub-pixel ray offset
    // avoids roundoff misses on every incident triangle at that exact vertex.
    if(x===0&&y===0)x=1e-8;
    caster.setFromCamera(pixel.set(x,y),camera);
    ray.copy(caster.ray).applyMatrix4(inverse);
    const mmPerDepth=1000/caster.ray.direction.dot(camera.getWorldDirection(forward));
    const near2=(camera.near*mmPerDepth)**2;
    let closest=(camera.far*mmPerDepth)**2,result=null;
    if(!ray.intersectsBox(box))return null;
    for(const {head,bounds} of active){
      if(!ray.intersectsBox(bounds))continue;
      for(let k=head;k>=0;k=links[k/3]){
        vertices(k);
        if(!ray.intersectTriangle(a,b,c,false,hit))continue;
        const d2=hit.distanceToSquared(ray.origin);
        if(d2<near2||d2>=closest)continue;
        if(!THREE.Triangle.getBarycoord(hit,a,b,c,bary))continue;
        closest=d2;
        result=Math.max(0,bary.x*v[index[k]]+bary.y*v[index[k+1]]+bary.z*v[index[k+2]]);
      }
    }
    return result;
  };
}

function child(parent,tag,css){
  const node=document.createElement(tag);
  node.style.cssText=css;
  parent.append(node);
  return node;
}

export async function heat(host,{positions,indices,values,max=1,onSample,onManual,signal}){
  if(signal?.aborted)throw signal.reason||new DOMException('已取消','AbortError');
  if(!Number.isFinite(max)||max<=0)throw Error('偏差量程必须大于零');
  const geometry=geometryOf(positions,indices,values);
  const material=heatMaterial(max);
  const mesh=new THREE.Mesh(geometry,material);
  // Keep input coordinates in millimetres; map into the gallery GLB frame.
  mesh.scale.set(-.001,-.001,.001);
  mesh.position.z=.048;
  mesh.updateMatrixWorld();
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#223034');
  scene.add(mesh);
  const camera=new THREE.PerspectiveCamera(40,1,.003,3000);
  camera.up.set(0,1,0);
  camera.position.fromArray(eye);
  let sample=makeSampler(geometry,mesh,camera);
  const renderer=new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  const oldPosition=host.style.position,adjusted=getComputedStyle(host).position==='static';
  if(adjusted)host.style.position='relative';
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;';
  canvas.setAttribute('aria-label','表面距离热图，可旋转、缩放，指向或轻点模型查看偏差');
  host.append(canvas);
  const controls=new ComparisonControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.095;
  controls.rotateSpeed=.58;controls.panSpeed=.8;
  controls.minDistance=camera.position.length()*.04;
  controls.maxDistance=camera.position.length()*4;
  controls.target.set(0,0,0);controls.update();
  const overlay=child(host,'div','position:absolute;inset:0;overflow:hidden;pointer-events:none;user-select:none;display:none;');
  overlay.setAttribute('aria-hidden','true');
  const pin=child(overlay,'div','position:absolute;top:0;left:0;width:13px;height:13px;border:2px solid #fff;box-sizing:border-box;border-radius:50%;box-shadow:0 0 0 1px #112326cc,0 1px 6px #0a161a88;');
  const label=child(overlay,'div','position:absolute;top:0;left:0;display:flex;align-items:center;gap:7px;padding:6px 10px;color:#fff;background:#15282cf2;border:1px solid #ffffff40;box-shadow:0 4px 16px #10232342;border-radius:8px;white-space:nowrap;font:600 13px/18px system-ui,sans-serif;font-variant-numeric:tabular-nums;');
  const badge=child(label,'i','width:8px;height:8px;flex:none;border-radius:50%;');
  const text=child(label,'span','color:inherit;font:inherit;');
  let live=true,lost=false,frame=0,dirty=true,pending=false,last=null,previousTime=0;
  let pointer=null,tap=null;
  const active=new Set();
  function request(){
    if(live&&!lost&&!frame)frame=requestAnimationFrame(draw);
  }
  function refresh(){
    dirty=true;request();
  }
  function publish(value){
    if(value===last)return;
    last=value;onSample?.(value);
  }
  function clear(){
    overlay.style.display='none';
    canvas.style.cursor=active.size?'grabbing':'grab';
    publish(null);
  }
  function forget(){
    pointer=null;pending=false;clear();
  }
  // On a phone the floating legend can sit immediately above a tapped point.
  // Find a clear corner without requiring any particular outer UI structure.
  function labelPosition(bounds,px,py,w,h,lw,lh,touch){
    const gap=touch?42:14;
    const fits=(x,y)=>{
      const node=host.ownerDocument.elementFromPoint(
        bounds.left+bounds.width*x/w,bounds.top+bounds.height*y/h);
      return !node||node===canvas||node===host;
    };
    let fallback;
    for(const y of [py-gap-lh,py+gap]){
      if(y<4||y+lh>h-4)continue;
      for(const x of [px+14,px-lw-14,px-lw/2]){
        if(x<4||x+lw>w-4)continue;
        if(!fallback)fallback=[x,y];
        if(fits(x+3,y+3)&&fits(x+lw-3,y+3)&&fits(x+3,y+lh-3)&&fits(x+lw-3,y+lh-3))
          return [x,y];
      }
    }
    return fallback||[clamp(px-lw/2,4,Math.max(4,w-lw-4)),clamp(py-gap-lh,4,Math.max(4,h-lh-4))];
  }
  function probe(){
    pending=false;
    if(!pointer||active.size)return;
    const bounds=canvas.getBoundingClientRect();
    const x=(pointer.x-bounds.left)/bounds.width,y=(pointer.y-bounds.top)/bounds.height;
    if(!Number.isFinite(x+y)||x<0||x>1||y<0||y>1)return clear();
    const mm=sample(2*x-1,1-2*y);
    if(mm===null)return clear();
    canvas.style.cursor='crosshair';
    overlay.style.display='block';
    const color=swatch(mm/max);
    pin.style.background=badge.style.background=color;
    text.textContent=mm.toFixed(3)+' mm';
    const w=canvas.clientWidth,h=canvas.clientHeight,px=x*w,py=y*h;
    const lw=label.offsetWidth,lh=label.offsetHeight;
    const [tx,ty]=labelPosition(bounds,px,py,w,h,lw,lh,pointer.touch);
    pin.style.transform='translate('+(px-6.5)+'px,'+(py-6.5)+'px)';
    label.style.transform='translate('+tx+'px,'+ty+'px)';
    publish(mm);
  }
  function draw(now){
    frame=0;
    if(!live||lost)return;
    const dt=previousTime?Math.min(.06,(now-previousTime)/1000):1/60;
    previousTime=now;
    const moved=controls.update(dt);
    if(moved||dirty){
      dirty=false;
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      if(pointer)pending=true;
    }
    if(pending)probe();
    if(moved||controls.autoRotate)request();
  }
  function resize(){
    if(!live)return;
    const w=host.clientWidth||1,h=host.clientHeight||1;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7,Math.sqrt(3300000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=camera.aspect<.8?51:40;camera.updateProjectionMatrix();
    refresh();
  }
  function setMax(number){
    if(!live)return;
    if(!Number.isFinite(number)||number<=0)throw Error('偏差量程必须大于零');
    max=material.uniforms.limit.value=number;refresh();
  }
  function locate(e){
    pointer={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
    pending=true;request();
  }
  function down(e){
    active.add(e.pointerId);forget();
    tap=active.size===1&&e.isPrimary&&e.button===0?
      {id:e.pointerId,x:e.clientX,y:e.clientY,limit:e.pointerType==='touch'?9:5}:null;
  }
  function movedFar(e){
    return tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>tap.limit;
  }
  function move(e){
    if(movedFar(e))tap=null;
    if(!active.size&&!e.buttons&&e.pointerType!=='touch')locate(e);
  }
  function up(e){
    const pick=tap&&tap.id===e.pointerId&&!movedFar(e)&&e.type==='pointerup';
    active.delete(e.pointerId);tap=null;
    canvas.style.cursor=active.size?'grabbing':'grab';
    if(pick)locate(e);
  }
  function leave(e){
    if(e.pointerType!=='touch'&&!active.size)forget();
  }
  function manual(e){
    forget();onManual?.(e);
  }
  function contextLost(e){e.preventDefault();lost=true;forget()}
  function contextRestored(){lost=false;refresh()}
  const observer=new ResizeObserver(resize);
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,pointerleave:leave,
    webglcontextlost:contextLost,webglcontextrestored:contextRestored};
  function dispose(){
    if(!live)return;
    live=false;
    cancelAnimationFrame(frame);observer.disconnect();
    signal?.removeEventListener('abort',dispose);
    for(const [type,f] of Object.entries(events))canvas.removeEventListener(type,f,true);
    controls.removeEventListener('start',manual);
    controls.removeEventListener('change',refresh);
    controls.dispose();active.clear();
    geometry.dispose();material.dispose();scene.clear();sample=null;
    renderer.dispose();renderer.forceContextLoss();
    canvas.remove();overlay.remove();
    if(adjusted)host.style.position=oldPosition;
    publish(null);
  }
  try{
    for(const [type,f] of Object.entries(events))canvas.addEventListener(type,f,true);
    controls.addEventListener('start',manual);
    controls.addEventListener('change',refresh);
    signal?.addEventListener('abort',dispose,{once:true});
    observer.observe(host);resize();
    return {camera,controls,canvas,refresh,setMax,dispose};
  }catch(error){dispose();throw error}
}
