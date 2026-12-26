import * as THREE from 'three';

// All collision descriptions are metres in right-handed Y-up world space.
export function attachWalk({scene,camera,controls,canvas,refresh,config,signal,leave}){
  const c=config, V=THREE.Vector3, feet=new V(), gaze=new V(), saved=new V(), keys=new Set();
  const ht=c.eyeHeight||1.63, step=c.step||.245, radius=.20, ground=c.groundY??0;
  const bounds=c.bounds||[-18,-18,18,18], bins=new Map(), extra=[], blocks=new THREE.Group();
  scene.add(blocks);
  const sizes=.6, geometry=new THREE.BoxGeometry(sizes,sizes,sizes), base=new THREE.MeshBasicMaterial({color:0xd77749});
  const terrain=new THREE.Group(), white=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(500,500),white);floor.rotation.x=-Math.PI/2;floor.position.y=ground;terrain.add(floor);
  const blockGeometry=new THREE.BoxGeometry();
  function collider(row,stored=false){
    const [x,z,w,d,y,yaw=0,y0=ground]=row;
    const b={x,z,a:w/2,b:d/2,y,y0,cos:Math.cos(yaw),sin:Math.sin(yaw)};
    const m=new THREE.Mesh(blockGeometry,white);m.position.set(x,(y+y0)/2,z);m.scale.set(w,Math.max(.001,y-y0),d);m.rotation.y=yaw;terrain.add(m);
    if(stored)return b;
    const extent=Math.hypot(w,d)/2+.5;
    for(let i=Math.floor((x-extent)/3);i<=Math.floor((x+extent)/3);i++)for(let j=Math.floor((z-extent)/3);j<=Math.floor((z+extent)/3);j++){
      const key=i+','+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(b);
    }
    return b;
  }
  for(const row of c.boxes||[])collider(row);
  terrain.updateMatrixWorld(true);
  function sample(x,z,y){
    let floor=ground,roof=1000,blocked=false;
    for(const b of [...(bins.get(Math.floor(x/3)+','+Math.floor(z/3))||[]),...extra]){
      const dx=x-b.x,dz=z-b.z, u=Math.abs(dx*b.cos-dz*b.sin)-b.a,v=Math.abs(dx*b.sin+dz*b.cos)-b.b;
      if(u>radius||v>radius)continue;
      if(b.y0>=y+ht+.07){roof=Math.min(roof,b.y0);continue}
      if(b.y>y+step){const r=b.y-y<.49?.055:radius;if(Math.max(0,u)**2+Math.max(0,v)**2<r**2)blocked=true;}
      else if(u<=.015&&v<=.015)floor=Math.max(floor,b.y);
    }
    return {floor,roof,blocked};
  }
  let active=false,yaw=0,pitch=0,vy=0,grounded=true,stickX=0,stickY=0,look=null,joystick=null;
  const root=canvas.closest('.viewer'),hud=document.createElement('div');
  hud.className='walkHud';hud.hidden=true;root.append(hud);
  hud.innerHTML='<div class="crosshair" aria-hidden="true"></div><div class="walkHint"><b>步行</b><span>WASD 移动 · 拖动环视 · 空格跳跃 · Shift 加速 · E 搭建 · Q 拆除</span><small>左手移动 · 右手环视</small></div><div class="walkStick" aria-label="移动摇杆"><i></i></div><div class="walkTools"><button data-act="jump">跳跃</button><button data-act="put">搭建</button><button data-act="del">拆除</button><button data-act="spawn">回起点</button><button data-act="leave">退出步行</button></div><output aria-live="polite"></output>';
  const stick=hud.querySelector('.walkStick'),readout=hud.querySelector('output');
  let timer;function say(s){clearTimeout(timer);readout.textContent=s;timer=setTimeout(()=>readout.textContent='',2200)}
  const ray=new THREE.Raycaster();ray.far=6;
  const edges=new THREE.EdgesGeometry(geometry),rim=new THREE.LineBasicMaterial({color:0x633328});
  const storeKey='atlas:v1:blocks:'+c.id;
  function syncBlocks(){try{localStorage.setItem(storeKey,JSON.stringify(blocks.children.map(m=>m.position.toArray())))}catch{}}
  function cube(x,y,z){
    const m=new THREE.Mesh(geometry,base);m.add(new THREE.LineSegments(edges,rim));m.position.set(x,y,z);blocks.add(m);
    const q=sizes/2;extra.push({x,z,y:y+q,y0:y-q,a:q,b:q,sin:0,cos:1});m.updateMatrixWorld(true);refresh();
  }
  if(c.id)try{for(const row of JSON.parse(localStorage.getItem(storeKey)||'[]').slice(0,96))if(row.length===3&&row.every(Number.isFinite))cube(...row)}catch{}
  function build(del=false){
    camera.updateMatrixWorld(true);ray.setFromCamera({x:0,y:0},camera);
    const hit=ray.intersectObjects([...terrain.children,...blocks.children],false)[0];
    if(!hit){say('向下看，瞄准脚边的地面或方块');return}
    const existing=blocks.children.indexOf(hit.object);
    if(del){
      if(existing<0){say('只能拆除自己搭建的方块');return}
      blocks.remove(hit.object);extra.splice(existing,1);syncBlocks();refresh();return
    }
    if(extra.length>=96){say('已放满 96 个方块，请先拆除一些');return}
    const p=hit.point.clone().addScaledVector(hit.face.normal.clone().transformDirection(hit.object.matrixWorld),.301);
    const x=Math.round(p.x/sizes)*sizes,z=Math.round(p.z/sizes)*sizes;
    const y=existing>=0?hit.object.position.y+Math.sign(hit.face.normal.y)*sizes:p.y;
    if(x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3]||y<ground+.28||y>ground+18||
      (Math.hypot(x-feet.x,z-feet.z)<.65&&y>feet.y-.29&&y<feet.y+ht+.32)||
      extra.some(b=>Math.abs(x-b.x)<.58&&Math.abs(z-b.z)<.58&&Math.abs(y-b.y+.30)<.58)){say('这里无法放置');return}
    cube(x,y,z);syncBlocks();say('已搭建 '+extra.length+' / 96');
  }
  function orient(){
    camera.position.copy(feet);camera.position.y+=ht;
    gaze.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    controls.target.copy(camera.position).addScaledVector(gaze,3);camera.lookAt(controls.target);refresh();
  }
  function spawn(){
    feet.fromArray(c.spawn);feet.y-=ht;
    feet.y=Math.max(ground,sample(feet.x,feet.z,feet.y+.03).floor,feet.y);
    gaze.fromArray(c.look).sub(new V().fromArray(c.spawn)).normalize();yaw=Math.atan2(gaze.x,-gaze.z);pitch=Math.asin(gaze.y);vy=0;grounded=true;orient();
  }
  function resetKeys(){keys.clear();stickX=stickY=0;joystick=look=null;stick.firstChild.style.transform=''}
  function toggle(next){
    if(active===next)return;
    active=next;root.classList.toggle('walking',active);hud.hidden=!active;resetKeys();controls.enabled=!active;
    if(active){saved.set(camera.fov,camera.near,controls.minDistance);controls.autoRotate=false;controls.minDistance=.01;camera.fov=72;camera.near=.045;spawn()}
    else{camera.fov=saved.x;camera.near=saved.y;controls.minDistance=saved.z;leave()}
    camera.updateProjectionMatrix();refresh();
  }
  function jump(){if(grounded){grounded=false;vy=4.7}}
  function advance(dt){
    if(!active)return false;
    const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stickX;
    const front=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))-stickY;
    if(!front&&!side&&grounded&&Math.abs(sample(feet.x,feet.z,feet.y).floor-feet.y)<1e-5)return false;
    let stepTime=dt;while(stepTime>0){
      const ds=Math.min(.012,stepTime);stepTime-=ds;
      const s=(keys.has('ShiftLeft')||keys.has('ShiftRight')?4.6:2.45)*ds/Math.max(1,Math.hypot(side,front));
      const x=feet.x+(front*Math.sin(yaw)+side*Math.cos(yaw))*s,z=feet.z+(-front*Math.cos(yaw)+side*Math.sin(yaw))*s;
      if(x>bounds[0]&&x<bounds[2]&&!sample(x,feet.z,feet.y).blocked)feet.x=x;
      if(z>bounds[1]&&z<bounds[3]&&!sample(feet.x,z,feet.y).blocked)feet.z=z;
      const p=sample(feet.x,feet.z,feet.y);
      vy-=12*ds;feet.y+=vy*ds;
      if(feet.y+ht+.07>=p.roof){feet.y=p.roof-ht-.07;vy=Math.min(0,vy)}
      if(feet.y<=p.floor){vy=0;feet.y=p.floor;grounded=true}else grounded=false;
    }
    orient();return true
  }
  function bind(t,name,fn){t.addEventListener(name,fn,{signal})}
  bind(window,'blur',resetKeys);bind(window,'keydown',e=>{
    if(!active||e.target.tagName==='SELECT'||e.metaKey||e.altKey||e.ctrlKey)return;
    if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code))keys.add(e.code);
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}
    if(!e.repeat){if(e.code==='Escape')toggle(false);if(e.code==='KeyE')build();if(e.code==='KeyQ')build(true);if(e.code==='KeyR')spawn()}
  });
  bind(window,'keyup',e=>keys.delete(e.code));
  bind(canvas,'pointerdown',e=>{if(active&&look===null){canvas.setPointerCapture(e.pointerId);look=e}});
  bind(canvas,'pointermove',e=>{if(!active||look?.pointerId!==e.pointerId)return;yaw+=(e.clientX-look.clientX)*.004;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-look.clientY)*.004,-1.45,1.42);look=e;orient()});
  bind(canvas,'lostpointercapture',e=>{if(look?.pointerId===e.pointerId)look=null});
  function drag(e){if(joystick!==e.pointerId)return;const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const norm=Math.max(Math.hypot(x,y),r.width*.35);stickX=x/norm;stickY=y/norm;stick.firstChild.style.transform='translate('+stickX*32+'px,'+stickY*32+'px)'}
  bind(stick,'pointerdown',e=>{stick.setPointerCapture(e.pointerId);joystick=e.pointerId;drag(e)});bind(stick,'pointermove',drag);
  bind(stick,'lostpointercapture',()=>{joystick=null;stickX=stickY=0;stick.firstChild.style.transform=''});
  bind(hud,'click',e=>{const a=e.target.dataset.act;if(a==='jump')jump();if(a==='put')build();if(a==='del')build(true);if(a==='spawn')spawn();if(a==='leave')toggle(false);e.target.blur()});
  signal.addEventListener('abort',()=>{clearTimeout(timer);root.classList.remove('walking');hud.remove();for(const x of [geometry,base,white,blockGeometry,edges,rim,floor.geometry])x.dispose()},{once:true});
  return {toggle,advance,get active(){return active}};
}
