import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';

export async function mount(host, item, source, notify, signal, onManual, lite) {
  const pano = item.type.startsWith('pano');
  const renderer = new THREE.WebGLRenderer({alpha:false,antialias:false,powerPreference:lite?'default':'high-performance'});
  const canvas = renderer.domElement;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x131415);
  const camera = new THREE.PerspectiveCamera(item.fov || (pano?78:48),1,.003,3000);
  camera.up.fromArray(item.up || [0,1,0]).normalize();
  const controls = new OrbitControls(camera,canvas);
  controls.enableDamping = true; controls.dampingFactor = .095;
  controls.rotateSpeed = .58; controls.panSpeed = .8;
  controls.addEventListener('start',onManual);
  const focus = new THREE.Vector3().fromArray(item.target || [0,0,0]);
  let spark,mesh,material,tex,video,frame=0,mode='orbit',move,dirty=true,alive=true,last=0;
  const refresh = ()=>{dirty=true};
  const resize = ()=>{
    const width=host.clientWidth||1,height=host.clientHeight||1;
    renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.25:1.7,Math.sqrt((lite?1150000:3300000)/(width*height))));
    renderer.setSize(width,height);camera.aspect=width/height;
    if(!pano)camera.fov=(item.fov||48)+(camera.aspect<.8?11:0);
    camera.updateProjectionMatrix();refresh();
  };
  const observer=new ResizeObserver(resize);
  const dispose=()=>{
    if(!alive)return;alive=false;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();
    if(video){video.pause();video.removeAttribute('src');video.load();video.remove()}
    mesh?.dispose?.();mesh?.geometry?.dispose?.();material?.dispose();tex?.dispose();spark?.dispose();renderer.dispose();canvas.remove();renderer.forceContextLoss();
  };
  signal.addEventListener('abort',dispose,{once:true});
  try {
    host.append(canvas);resize();observer.observe(host);
    if(pano){
      if(item.type==='pano-video'){
        video=document.createElement('video');video.playsInline=true;video.crossOrigin='anonymous';video.src=source;video.loop=true;video.muted=true;video.controls=true;video.className='pano-player';host.append(video);await video.play();tex=new THREE.VideoTexture(video);
      }else tex=await new THREE.TextureLoader().loadAsync(source);
      tex.colorSpace=THREE.SRGBColorSpace;material=new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide});
      mesh=new THREE.Mesh(new THREE.SphereGeometry(20,80,56).scale(-1,1,1),material);material.side=THREE.DoubleSide;
      controls.enablePan=false;controls.enableZoom=false;controls.rotateSpeed=-.45;
      canvas.addEventListener('wheel',event=>{event.preventDefault();camera.fov=THREE.MathUtils.clamp(camera.fov+event.deltaY*.045,32,105);camera.updateProjectionMatrix();refresh()},{passive:false});
    }else{
      const {SplatMesh,SparkRenderer}=await import('./vendor/spark.module.min.js');
      if(!alive)return;
      spark=new SparkRenderer({renderer,onDirty:refresh,enableLod:false,minSortIntervalMs:lite?35:14});scene.add(spark);
      const response=await fetch(source,{signal});if(!response.ok)throw Error('HTTP '+response.status);
      const total=Number(response.headers.get('Content-Length')),reader=response.body.getReader(),chunks=[];let loaded=0;
      for(;;){const {value,done}=await reader.read();if(done)break;chunks.push(value);loaded+=value.length;notify(loaded,total)}
      const bytes=new Uint8Array(loaded);let index=0;for(const chunk of chunks){bytes.set(chunk,index);index+=chunk.length}chunks.length=0;
      const filename=(lite&&item.lite?item.lite:item.src).split('?')[0],extension=filename.split('.').pop().toLowerCase();
      mesh=new SplatMesh({fileBytes:bytes,fileName:filename,fileType:extension==='sog'?'pcsogszip':extension,raycastable:false,lod:false});
      await mesh.initialized;
      if(!alive){mesh.dispose();return}
      if(!item.views?.length){const bounds=mesh.getBoundingBox(true);bounds.getCenter(focus);const span=bounds.getSize(new THREE.Vector3()).length();item.views=[{name:'初始',eye:focus.clone().add(new THREE.Vector3(0,0,span*.72||2)).toArray()}]}
      const distance=focus.distanceTo(new THREE.Vector3().fromArray(item.views[0].eye));controls.minDistance=distance*.08;controls.maxDistance=distance*5;
      controls.zoomToCursor=false;
    }
    scene.add(mesh);
    function view(index=0,immediate=false){
      const preset=item.views?.[index];
      const eye=new THREE.Vector3().fromArray(preset?.eye||[0,0,.01]),target=preset?.target?new THREE.Vector3().fromArray(preset.target):focus.clone();
      if(immediate){camera.position.copy(eye);controls.target.copy(target);controls.update();move=null}
      else move={eye,target,from:camera.position.clone(),at:controls.target.clone(),start:performance.now()};
      if(pano){camera.fov=item.fov||78;camera.updateProjectionMatrix()}refresh();
    }
    function setMode(next){mode=next;controls.autoRotate=mode==='turn';controls.autoRotateSpeed=.85;move=null;refresh()}
    function adjust(factor){if(pano){camera.fov=THREE.MathUtils.clamp(camera.fov*factor,32,105);camera.updateProjectionMatrix()}else camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();refresh()}
    function tick(time){
      if(!alive)return;frame=requestAnimationFrame(tick);if(document.hidden)return;
      const delta=Math.min(.06,(time-last)/1000);last=time;
      if(move){let t=Math.min(1,(time-move.start)/720);t=t*t*(3-2*t);camera.position.lerpVectors(move.from,move.eye,t);controls.target.lerpVectors(move.at,move.target,t);if(t===1)move=null;refresh()}
      if(controls.update(delta)||dirty||video&&!video.paused){
        if(item.clip){camera.near=Math.max(.003,controls.target.distanceTo(camera.position)*item.clip);camera.updateProjectionMatrix()}
        dirty=false;renderer.render(scene,camera)
      }
    }
    controls.addEventListener('change',refresh);controls.addEventListener('start',()=>{move=null;setMode('orbit')});
    view(0,true);frame=requestAnimationFrame(tick);
    return {view,setMode,adjust,dispose,canvas,camera,controls,refresh};
  }catch(error){dispose();throw error}
}
