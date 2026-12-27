// A view-relative light tent for the Hoyo GLBs. All model colours, baked
// visibility and normals come from the GLB. No remote environment map or pass.
const papers = {
  mist:  [.982,.994,1.000,  .943,1.00,1.00],
  paper: [.997,.998,1.000,  .993, .54, .80],
  warm:  [1.00,.955,.897,   .961, .94, .96],
  slate: [.733,.834,.908,   .738,1.32,1.08],
  dark:  [.694,.789,.861,   .159,1.11,1.72]
};
// The area-source approximation uses camera-space directions, diffuse
// contributions and widths. Rotation is azimuthal, preserving softbox height.
const recipes = {
  inspect:[[-.82,.56,.40],[.53,.16,.61],[.2,.68,-.45],[.78,.15,.22,1.0],[.19,.37,.27,.85]],
  studio: [[-.65,.78,.68],[.78,.12,.76],[.44,.80,-.39], [.69,.19,.34,1.00], [.34,.46,.31,1.0]],
  window: [[-.97,.43,.54],[.72,.39,.86],[-.31,.64,-.72],[.82,.16,.23,.96], [.49,.60,.38,.89]],
  rim:    [[-.57,.42,.74],[.85,.12,-.64],[-.82,.56,-.61],[.40,.87,1.05,.71],[.29,.21,.22,1.42]],
  rake:   [[-.96,.29,.165],[.63,.05,.83],[.33,.85,-.55],[1.19,.115,.17,.76],[.145,.44,.30,.78]]
};
const declarations = [
'uniform vec3 stKey, stFill, stRim;',
'uniform vec4 stStrength, stSpread;',
'uniform float stIntensity, stBake, stInspect;',
'uniform vec3 stCenter;',
'vec3 stRollOff(vec3 c) {',
'  return min(c,vec3(.76))+.235*(1.-exp(-max(c-.76,vec3(0.))/.235));',
'}',
'float stPanel(float x){float y=x*x;return exp(-y*y);}',
].join('\n');

const finish = [
// vViewPosition points from surface to eye. Normal, eye, lamps and reflection
// are all expressed in the view frame so a change of preset never flips axes.
'vec3 stEye = normalize(vViewPosition);',
'vec3 stR = reflect(-stEye, normal);',
'float stEdge = 1.-clamp(dot(stEye,normal),0.,1.);',
'vec3 stBounce = vec3(dot(stR,stKey),dot(stR,stFill),dot(stR,stRim));',
'vec3 stSpec = exp((stBounce-1.)*vec3(7.5,9.,14.));',
'vec3 stSrc = diffuseColor.rgb;',
'if (stBake>0. && stInspect>.5) {',
'  float k=dot(normal, stKey);',
'  float light=.19+.58*(k+sqrt(k*k+.0484))*.5+.085*max(0.,dot(normal,stFill));',
'  outgoingLight=stRollOff(vec3(.965,.985,1.)*light*stIntensity);',
'} else if (stBake>0.) {',
'  float baked=clamp(max(stSrc.r,max(stSrc.g,stSrc.b))/stBake,.04,1.);',
'  float ao=pow(baked,.8772);',
'  vec3 x=vec3(dot(normal,stKey),dot(normal,stFill),dot(normal,stRim));',
'  vec3 broad=(x+sqrt(x*x+stSpread.xyz*stSpread.xyz))*.5;',
'  vec3 radial=-vViewPosition-stCenter;',
'  float inner=1.-smoothstep(-.65,.08,dot(normal,radial)*inversesqrt(max(dot(radial,radial),.000001)));',
'  float access=mix(.98,.75,inner)*(.44+.56*ao);',
'  vec3 light=stStrength.xyz*broad*access;',
'  float base=(.31*pow(ao,2.05)+.068)*stStrength.w;',
'  vec3 radiance=base+light.x*vec3(1.012,.985,.963)+light.y*vec3(.977,1.017,1.081)+light.z;',
'  float sparkle=(dot(stSpec,vec3(.091,.043,.141))+.112*stEdge*stEdge*stEdge)*stSpread.w*ao;',
'  vec3 tint=stSrc/max(baked,.04);',
'  if(tint.r>tint.b)tint*=vec3(1.04,.995,1.055)*(1.+inner*(.175+.105*(1.-ao)));',
'  vec3 reflected=tint*radiance*mix(.21,1.,ao)+sparkle+vec3(.035,.011,.004)*(1.-ao);',
'  outgoingLight=stRollOff(reflected*stIntensity);',
'} else if (metalnessFactor > .35) {',
'  float p=.095+.125*clamp(stR.y*.65+.5,0.,1.);',
'  p+=.83*stPanel((stR.x+.23)/.49)*stPanel((stR.y-.83)/.29);',
'  p+=.72*stPanel((stR.x-.78)/.22)*stPanel((stR.y-.07)/.78);',
'  p+=.80*stPanel((stR.x+.89)/.137)*stPanel((stR.y+.08)/.64);',
'  p+=.53*exp(-pow(abs((stR.y+.73)/.12),2.));',
'  p+=.52*dot(stSpec,stStrength.xyz);',
'  outgoingLight=stRollOff((stSrc*p*.80+.016)*stIntensity);',
'}'
].join('\n');

function makeSweep(T,scene){
  const uniforms={
    tint:{value:new T.Vector3()},curve:{value:new T.Vector3()},
    nearAxis:{value:new T.Vector4()},farAxis:{value:new T.Vector4()},
    contact:{value:new T.Vector4()},skew:{value:new T.Vector2()},
    touchA:{value:new T.Vector4()},touchB:{value:new T.Vector4()}
  };
  const geometry=new T.PlaneGeometry(2,2);
  const surface=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:'varying vec2 loc; void main(){loc=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:[
      'varying vec2 loc;',
      'uniform vec3 tint,curve;',
      'uniform vec4 nearAxis,farAxis,contact,touchA,touchB;',
      'uniform vec2 skew;',
      'float spot(vec4 shape,float corr){',
      '  vec2 u=(loc-shape.xy)*shape.zw;',
      '  return exp(-.5*max(0.,dot(u,u)-2.*corr*u.x*u.y));',
      '}',
      'void main(){',
      '  vec2 d=vec2(loc.x-.25,.22-loc.y);',
      '  float sweep=curve.x+curve.y*(.014*(1.-loc.y)-.019*loc.x-dot(d*d,vec2(.075,.08)));',
      '  float shade=spot(nearAxis,skew.x)*contact.x+spot(farAxis,skew.y)*contact.y;',
      '  shade+=spot(touchA,0.)*contact.z+spot(touchB,0.)*contact.w;',
      '  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;',
      '  gl_FragColor=vec4(tint*max(.026,sweep)*(1.-min(.74,shade*curve.z))+noise/255.,1.);',
      '}'
    ].join('\n')
  });
  const plane=new T.Mesh(geometry,surface);
  plane.frustumCulled=false;plane.renderOrder=-10000;plane.name='Studio sweep';
  plane.raycast=()=>{};
  scene.add(plane);
  return {uniforms,plane,dispose(){scene.remove(plane);geometry.dispose();surface.dispose()}};
}

// Keep one support point per small spatial cell. This prevents the densely
// tessellated engraving and threads from pulling the contact shadow towards them.
function support(T,mesh){
  mesh.updateWorldMatrix(true,true);
  const bounds=new T.Box3().setFromObject(mesh);
  const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
  const span=Math.max(size.x,size.y,size.z,.0001),s=30/span;
  const used=new Set(),points=[],p=new T.Vector3();
  mesh.traverse(node=>{
    if(!node.isMesh||!node.visible)return;
    const attr=node.geometry?.getAttribute('position');
    if(!attr)return;
    const step=Math.max(1,Math.floor(attr.count/45000));
    for(let i=0;i<attr.count;i+=step){
      p.fromBufferAttribute(attr,i).applyMatrix4(node.matrixWorld);
      const cell=Math.floor((p.x-bounds.min.x)*s)+32*Math.floor((p.y-bounds.min.y)*s)+1024*Math.floor((p.z-bounds.min.z)*s);
      if(!used.has(cell)){used.add(cell);points.push(p.x,p.y,p.z)}
    }
  });
  return {center,span,points:new Float32Array(points)};
}

function floorShadow(data,camera,uniforms,lamp,view){
  const {points,span,center}=data;
  const mat=camera.matrixWorldInverse.elements,prj=camera.projectionMatrix.elements;
  const fx=prj[0]*.5,fy=prj[5]*.5;
  const depth=-(mat[2]*center.x+mat[6]*center.y+mat[10]*center.z+mat[14]);
  // Fade the sweep at inspection distances rather than letting the projected
  // back of the shell cast a large shadow over a lettering close-up.
  let fade=Math.max(0,Math.min(1,(depth/span-.76)/.58));
  fade=fade*fade*(3-2*fade);
  uniforms.contact.value.set(.175*fade,.178*fade,0,0);
  if(!fade)return;
  let low=Infinity,base=Infinity;
  for(let i=0;i<points.length;i+=3){
    const x=points[i],y=points[i+1],z=points[i+2];
    const X=mat[0]*x+mat[4]*y+mat[8]*z+mat[12];
    const Y=mat[1]*x+mat[5]*y+mat[9]*z+mat[13];
    const Z=mat[2]*x+mat[6]*y+mat[10]*z+mat[14];
    view[i]=X;view[i+1]=Y;view[i+2]=Z;
    low=Math.min(low,.9*Y+.435*Z);base=Math.min(base,Y*fy/Math.max(.08*span,-Z))
  }
  // A projected silhouette can have multiple feet, especially on the U-shaped
  // test strip. Blend left and right moments continuously as it turns.
  const ux=span*fx/depth,uy=span*fy/depth;
  const mid=(mat[0]*center.x+mat[4]*center.y+mat[8]*center.z+mat[12])*fx/depth;
  let mask=0,mx=0,baseDepth=0;
  for(let i=0;i<view.length;i+=3){
    const d=Math.max(.08*span,-view[i+2]),u=view[i]*fx/d,v=view[i+1]*fy/d;
    const w=Math.exp(-30*(v-base)/uy);mx+=w*u;mask+=w;baseDepth+=w*(v-base)/uy
  }
  const axis=mask?mx/mask:mid;
  const shift=mask ? Math.min(.046,baseDepth/mask)-.002 : .018;
  for(let j=0;j<2;j++){
    let weight=0,x=0,y=0,a=0;
    for(let i=0;i<view.length;i+=3){
      const d=Math.max(.08*span,-view[i+2]),u=view[i]*fx/d,v=view[i+1]*fy/d;
      const side=Math.max(0,Math.min(1,.5+5*(u-axis)/ux));
      const w=Math.exp(-30*(v-base)/uy)*(j?side:1.-side);
      weight+=w;x+=w*u;y+=w*v;a+=w*u*u;
    }
    if(!weight)continue;
    x=x/weight-.011*ux*lamp.x;y=y/weight-shift*uy;
    const sx=Math.sqrt(Math.max(0,a/weight-(x+.011*ux*lamp.x)**2)+(.079*ux)**2);
    const sy=.035*uy;
    const share=Math.min(1,weight/mask*1.95);
    (j?uniforms.touchB:uniforms.touchA).value.set(.5+x,.5+y,1/sx,1/sy);
    uniforms.contact.value.setComponent(j+2,.144*share*fade)
  }
  const dx=lamp.x*.84,dz=.11+lamp.z*.26,den=.90+.435*dz;
  for(let pass=0;pass<2;pass++){
    let w=0,x=0,y=0,a=0,b=0,c=0;
    const k=(pass?3.7:15)/span;
    for(let i=0;i<view.length;i+=3){
      const X=view[i],Y=view[i+1],Z=view[i+2];
      const h=(.9*Y+.435*Z-low)/den,weight=Math.exp(-k*h);
      const d=Math.max(.08*span,-Z+dz*h);
      const u=(X-dx*h)*fx/d,v=(Y-h)*fy/d;
      w+=weight;x+=u*weight;y+=v*weight;a+=u*u*weight;b+=v*v*weight;c+=u*v*weight;
    }
    if(!w)continue;
    x/=w;y/=w;
    const blur=span/depth*(pass ? .142 : .043),sigma=pass ? .82 : .83;
    const sx=Math.sqrt(Math.max(0,a/w-x*x)*sigma+blur*blur*fx*fx);
    const sy=Math.sqrt(Math.max(0,b/w-y*y)*sigma+blur*blur*fy*fy);
    const corr=Math.max(-.72,Math.min(.72,(c/w-x*y)*sigma/(sx*sy)));
    const r=Math.sqrt(1-corr*corr);
    (pass?uniforms.farAxis:uniforms.nearAxis).value.set(.5+x,.5+y,1/(r*sx),1/(r*sy));
    uniforms.skew.value.setComponent(pass,corr)
  }
}

export function studio({THREE:T,renderer,scene,camera,mesh,refresh,ambient,key,item}){
  if(!mesh||!ambient||!key||(item?.id&&!item.id.startsWith('hoyo-backshell-'))||(item?.type&&item.type!=='model')||/hoyo-backshell-v1[05]$/.test(item?.id||'')){
    return {apply(){},tick(){},dispose(){}}
  }
  const oldSky=ambient.intensity,oldSun=key.intensity,oldPos=key.position.clone();
  const sweep=makeSweep(T,scene),data=support(T,mesh),view=new Float32Array(data.points.length);
  const uniforms={
    stKey:{value:new T.Vector3()},stFill:{value:new T.Vector3()},stRim:{value:new T.Vector3()},
    stStrength:{value:new T.Vector4()},stSpread:{value:new T.Vector4()},stIntensity:{value:1},stInspect:{value:0},
    stCenter:{value:new T.Vector3()}
  };
  const changes=[],clones=new Set(),up=new T.Vector3(0,1,0);
  const remap=(src,node)=>{
    if(!src?.isMeshStandardMaterial)return src;
    const attr=node.geometry?.getAttribute('color');
    const resin=src.vertexColors&&attr&&(/resin/i.test(src.name)||/shell/i.test(node.name));
    if(!resin&&src.metalness<=.35)return src;
    let bake=0;
    if(resin){
      const step=Math.max(1,Math.floor(attr.count/1200));
      for(let i=0;i<attr.count;i+=step)bake=Math.max(bake,attr.getX(i),attr.getY(i),attr.getZ(i))
    }
    const next=src.clone();
    next.customProgramCacheKey=()=> 'hoyo-area-lights-2';
    next.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms,{stBake:{value:bake}});
      shader.fragmentShader=declarations+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
    };
    clones.add(next);return next
  };
  mesh.traverse(node=>{
    if(!node.isMesh)return;
    const original=node.material;
    const lit=Array.isArray(original)?original.map(m=>remap(m,node)):remap(original,node);
    if(lit!==original)changes.push({node,original,lit})
  });
  const state={background:'mist',light:'studio',intensity:1,angle:0};
  const bounded=(v,old,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):old;
  let dead=false;
  function apply(options={}){
    if(dead)return;
    const {background,light}=options;
    if(background==='original'||Object.hasOwn(papers,background))state.background=background;
    if(light==='original'||Object.hasOwn(recipes,light))state.light=light;
    state.intensity=bounded(options.intensity,state.intensity,.4,1.8);
    state.angle=bounded(options.angle,state.angle,-180,180);
    const paper=papers[state.background],u=sweep.uniforms;
    sweep.plane.visible=!!paper;
    if(paper){u.tint.value.fromArray(paper);u.curve.value.fromArray(paper,3)}
    const angle=state.angle*Math.PI/180;
    const r=recipes[state.light]||recipes.studio;
    [uniforms.stKey,uniforms.stFill,uniforms.stRim].forEach((entry,i)=>entry.value.fromArray(r[i]).normalize().applyAxisAngle(up,angle));
    uniforms.stStrength.value.fromArray(r[3]);uniforms.stSpread.value.fromArray(r[4]);
    uniforms.stIntensity.value=state.intensity;
    uniforms.stInspect.value=state.light==='inspect'?1:0;
    for(const {node,original,lit} of changes)node.material=state.light==='original'?original:lit;
    ambient.intensity=oldSky*state.intensity;key.intensity=oldSun*state.intensity;
    key.position.copy(oldPos).applyAxisAngle(up,angle);
    refresh?.()
  }
  function tick(){
    if(dead||(!sweep.plane.visible&&state.light==='original'))return;
    camera.updateMatrixWorld();
    uniforms.stCenter.value.copy(data.center).applyMatrix4(camera.matrixWorldInverse);
    if(sweep.plane.visible)floorShadow(data,camera,sweep.uniforms,uniforms.stKey.value,view)
  }
  function dispose(){
    if(dead)return;
    dead=true;
    for(const {node,original} of changes)node.material=original;
    for(const material of clones)material.dispose();
    ambient.intensity=oldSky;key.intensity=oldSun;key.position.copy(oldPos);
    sweep.dispose()
  }
  apply();
  return {apply,tick,dispose}
}
