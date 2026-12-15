/* Yugo packaging simulation. I2RT YAM v1 model © I2RT Robotics, MIT license in assets/yam-license.txt. Geometry and timing are illustrative, not robot telemetry. */
import * as THREE from './assets/three.module.min.js';

const host = document.querySelector('[data-factory-scene]');
if (host) {
  try {
    const response=await fetch(new URL('./assets/yam-v1.bin',import.meta.url));
    if(!response.ok)throw Error('Missing YAM model');
    initializeFactory(host,await response.arrayBuffer());
  }
  catch (error) {
    host.dataset.render = 'fallback';
    console.warn('The 3D workcell is unavailable; showing the static illustration.', error);
  }
}

function initializeFactory(host,buffer) {
  const canvas = host.querySelector('canvas');
  const viewport = host.querySelector('.factory-viewport');
  const play = host.querySelector('.scene-play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  // Cache media state from events, rather than querying live MQL getters in every animation frame.
  let motionReduced = reduced.matches, printing = print.matches;
  const compact = matchMedia('(max-width: 600px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const inWorkflow = Boolean(host.closest('.cx-demo'));
  const density = inWorkflow && !compact ? Math.max(devicePixelRatio, 1.5) : devicePixelRatio;
  renderer.setPixelRatio(Math.min(density, compact ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new THREE.Scene();
  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(23, 1, .1, 90);
  const target = new THREE.Vector3(0, 1.75, .1);
  let azimuth = -.085, elevation = .315, distance = 17;
  function cameraPose() {
    camera.position.set(target.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
      target.y + Math.sin(elevation) * distance,
      target.z + Math.cos(azimuth) * Math.cos(elevation) * distance);
    camera.lookAt(target);
  }

  // A locally generated studio environment gives metal real reflections without remote HDR assets.
  function buildEnvironment() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#b7b7b7');
  const softbox = (x, y, z, w, h, intensity) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color:new THREE.Color(intensity,intensity,intensity), side:THREE.DoubleSide}));
    panel.position.set(x,y,z); panel.lookAt(0,1,0); studio.add(panel);
  };
  softbox(-4,6,3,5,7,4); softbox(5,3,-2,3,6,2.3); softbox(0,6,-5,7,3,3);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const result = pmrem.fromScene(studio, .025);
  studio.traverse(node => {node.geometry?.dispose(); node.material?.dispose();});
  pmrem.dispose();
  return result;
  }
  let environment = buildEnvironment();
  scene.environment = environment.texture;
  scene.environmentIntensity = .46;
  scene.add(new THREE.HemisphereLight('#ffffff', '#888888', .55));
  const key = new THREE.DirectionalLight('#ffffff', 3.0);
  key.position.set(-4,10,5); key.castShadow = true;
  key.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048);
  Object.assign(key.shadow.camera, {left:-7,right:7,top:7,bottom:-7,near:.5,far:24});
  key.shadow.normalBias = .007; key.shadow.bias = -.00015; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#deebff', 3.2); rim.position.set(4,4,-5); scene.add(rim);

  const material = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const graphite=material('#26272b',.37,.32), carbon=material('#151619',.23,.4);
  const plate=material('#bdc5d0',.63,.32), edge=material('#727987',.78,.28);
  const white=material('#f4f6fc',.05,.51), blue=material('#1549d7',.3,.28);
  const indicator=new THREE.MeshBasicMaterial({color:'#3a7eff'});
  const cube=new THREE.BoxGeometry(),round=new THREE.CylinderGeometry(1,1,1,24);
  function group(parent,x=0,y=0,z=0){
    const g=new THREE.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const o=new THREE.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);
    o.castShadow=o.receiveShadow=true;return o;
  }
  function box(parent,x,y,z,w,h,d,mat){
    const o=mesh(parent,cube,mat,x,y,z);o.scale.set(w,h,d);return o;
  }
  function screw(parent,x,y,z,r=.04){
    const o=mesh(parent,round,carbon,x,y,z);o.scale.set(r,.012,r);
  }
  // Positions are in 1/40 mm, baked in the Y-up zero pose. One unit = 100 mm.
  const data=new Int16Array(buffer);
  let offset=0;
  const geometry=Array.from({length:9},()=>{
    const n=data[offset++]*3,k=data[offset++];
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(data.subarray(offset,offset+n),v=>v/4000),3));
    offset+=n;geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,offset*2,k),1));offset+=k;
    // Split sharp edges to preserve the machined flats of the original STL.
    const flat=geo.toNonIndexed();flat.computeVertexNormals();
    const normals=flat.attributes.normal,byVertex=new Map(),normal=new THREE.Vector3();
    for(let i=0;i<k;i++){
      const id=geo.index.getX(i);
      if(!byVertex.has(id))byVertex.set(id,[]);
      normal.fromBufferAttribute(normals,i);
      const clusters=byVertex.get(id);
      let c=clusters.find(c=>c.ref.dot(normal)>.72);
      if(!c){c={ref:normal.clone(),sum:new THREE.Vector3(),ids:[]};clusters.push(c)}
      c.sum.add(normal);c.ids.push(i);
    }
    byVertex.forEach(groups=>groups.forEach(({sum,ids})=>{
      sum.normalize();for(const i of ids)normals.setXYZ(i,sum.x,sum.y,sum.z);
    }));
    geo.dispose();return flat;
  });
  const pi=Math.PI;
  function arm(side){
    const root=group(scene,side*3.99,0,-1.23);
    const yaw=group(root), shoulder=group(yaw,.2,1.135), elbow=group(shoulder,-2.64), wrist=group(elbow,2.45,.6);
    const hand=group(wrist,1.096);
    const links=[root,yaw,shoulder,elbow,wrist,wrist,hand,hand,hand];
    const parts=links.map((parent,i)=>{
      const x=[0,0,.2,-2.44,.01,.01,1.106,1.106,1.106][i];
      return mesh(parent,geometry[i],i===2||i===3?graphite:carbon,-x,i<2?0:i<4?-1.135:-1.735);
    });
    const l=2.64,m=Math.hypot(2.45,.6),bias=Math.atan2(.6,2.45);
    // Two-link inverse kinematics. Keep the tool vertical and the parallel jaws aligned across the carton.
    return (p,open)=>{
      const dx=p.x-root.position.x,dz=p.z-root.position.z;
      const r=Math.hypot(dx,dz)-.2,h=p.y+2.436-1.135;
      const a=Math.acos(THREE.MathUtils.clamp((r*r+h*h-l*l-m*m)/(2*l*m),-1,1));
      const b=Math.atan2(h,r)+Math.atan2(m*Math.sin(a),l+m*Math.cos(a));
      yaw.rotation.y=-Math.atan2(dz,dx);
      shoulder.rotation.z=b-pi;elbow.rotation.z=pi-a-bias;wrist.rotation.z=-pi/2-b+a+bias;
      hand.rotation.x=yaw.rotation.y+(side>0?pi:0);
      parts[7].position.z=-.24-.154*open;parts[8].position.z=-parts[7].position.z;
    };
  }
  const left=arm(-1),right=arm(1);
  const table=group(scene);
  box(table,0,-.25,0,9.78,.34,5.12,graphite);
  box(table,0,-.05,0,9.8,.1,5.14,plate);
  for(const x of [-4.3,4.3])for(const z of [-2,2])box(table,x,-.49,z,.55,.16,.54,carbon);
  for(let i=-9;i<=9;i++)for(let j=-4;j<=4;j++)screw(table,i*.5,.001,j*.5,.022);
  function plateText(text,w,h,color,bg){
    const c=document.createElement('canvas');c.width=768;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,128);
    ctx.fillStyle=color;ctx.font='bold 72px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,68);
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
  }
  const badge=plateText('Y U G O   /   01',1.64,.25,'white','#191b20');
  table.add(badge);badge.position.set(0,-.25,2.565);
  for(const side of [-1,1]){
    for(const z of [-2.16,-.3])for(const dx of [-.26,.26])screw(table,side*3.99+dx,.065,z,.047);
    const track=group(table,side*3.2,0,1.09);
    box(track,0,.105,0,3.18,.21,1.02,edge);
    box(track,0,.222,0,3.14,.033,.89,carbon);
    for(const dz of [-.5,.5]){
      box(track,0,.205,dz,3.22,.14,.08,plate);
      for(const dx of [-1.46,0,1.46])screw(track,dx,.28,dz);
    }
    // Short end covers hide the magazine reset as the belts index.
    box(track,side*1.25,.84,0,1.02,.08,1.06,graphite);
    for(const z of [-.49,.49])box(track,side*1.25,.527,z,1.02,.56,.076,edge);
    box(track,side*1.25,.888,0,.65,.012,.09,indicator);
    const tag=plateText(side<0?'01  INFEED':'03  PACK',1.28,.205,'white','#191b20');
    track.add(tag);tag.position.set(0,.134,.55);
  }
  // Optical reader, shielded inspection bed and status strip.
  box(table,0,.13,.88,1.72,.26,1.19,graphite);
  box(table,0,.275,.88,1.65,.03,1.12,edge);
  box(table,0,.3,.88,1.31,.026,.81,carbon);
  box(table,0,.14,1.481,1.32,.048,.015,indicator);
  box(table,0,.51,.28,1.18,.46,.24,graphite);
  box(table,0,.52,.408,.9,.16,.023,carbon);
  const light=new THREE.MeshBasicMaterial({color:'#3c89ff'});
  box(table,0,.53,.425,.77,.033,.02,light);
  const sweep=box(scene,0,.84,.88,.015,.006,.48,light);
  const barcode=new THREE.Group();
  for(let i=0;i<18;i++)box(barcode,.12+i*.02,.251,0,i%3?.006:.014,.004,.26,carbon);
  function carton(){
    const g=group(scene);
    box(g,0,0,0,1.04,.5,.48,white);
    box(g,-.34,0,0,.155,.503,.485,blue);
    box(g,-.025,.06,.242,.34,.052,.006,graphite);
    box(g,-.025,-.03,.242,.34,.02,.006,edge);
    box(g,-.07,-.09,.242,.25,.02,.006,edge);
    g.add(barcode.clone());return g;
  }
  const item=carton(),spare=carton(),incoming=carton(),outgoing=carton();
  // Batch repeated hardware while leaving the moving links independent.
  table.updateMatrixWorld(true);
  const batches=new Map();
  table.traverse(o=>{
    if(o.geometry!==cube&&o.geometry!==round)return;
    const key=o.geometry.uuid+o.material.uuid;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(o);
  });
  batches.forEach(nodes=>{
    const batch=new THREE.InstancedMesh(nodes[0].geometry,nodes[0].material,nodes.length);
    nodes.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});
    batch.castShadow=batch.receiveShadow=true;scene.add(batch);
  });
  const floor=mesh(scene,new THREE.PlaneGeometry(90,90),new THREE.ShadowMaterial({opacity:.16}),0,-.43,0);
  floor.rotation.x=-pi/2;floor.castShadow=false;
  const smooth=t=>t*t*(3-2*t);
  const steps=[
    [0,-2.05,1.32,1.09,1],[.07,-2.05,.53,1.09,1],[.1,-2.05,.53,1.09,0],
    [.16,-2.05,1.42,1.09,0],[.28,0,1.42,.88,0],[.34,0,.603,.88,0],[.37,0,.603,.88,1],
    [.42,0,1.42,.88,1],[.54,-2.05,1.32,1.09,1],[1,-2.05,1.32,1.09,1]
  ];
  const transfer=[
    [0,2.05,1.32,1.09,1],[.54,2.05,1.32,1.09,1],[.615,0,1.42,.88,1],
    [.65,0,.603,.88,1],[.68,0,.603,.88,0],[.73,0,1.42,.88,0],
    [.83,2.05,1.42,1.09,0],[.875,2.05,.53,1.09,0],[.9,2.05,.53,1.09,1],
    [.96,2.05,1.32,1.09,1],[1,2.05,1.32,1.09,1]
  ];
  const p=new THREE.Vector3(),q=new THREE.Vector3();
  function move(path,t,point,pose){
    const i=Math.max(1,path.findIndex(a=>a[0]>=t)),a=path[i-1],b=path[i];
    const k=smooth((t-a[0])/(b[0]-a[0])),mix=j=>a[j]+(b[j]-a[j])*k;
    point.set(mix(1),mix(2),mix(3));pose(point,mix(4));
  }
  const trial=document.querySelector('[data-trial]'), status=document.querySelector('[data-status]');
  const changes=host.closest('.cx-demo');
  let mismatch=false,held=false;
  function drawPose(t){
    const simulatedCode=mismatch?'B02':'A01';
    if(t>=.54 && simulatedCode!=='A01'){
      t=.54;
      held=true;
    }
    move(steps,t,p,left);move(transfer,t,q,right);
    const feed=smooth(THREE.MathUtils.clamp((t-.93)/.07,0,1))*1.28;
    incoming.position.set(-3.33+feed,.49,1.09);outgoing.position.set(3.33+feed,.49,1.09);
    spare.position.set(-4.61+feed,.49,1.09);
    if(t<.1)item.position.set(-2.05,.49,1.09);
    else if(t<.34)item.position.copy(p);
    else if(t<.68)item.position.set(0,.563,.88);
    else if(t<.875)item.position.copy(q);
    else item.position.set(2.05+feed,.49,1.09);
    if((t>=.1&&t<.34)||(t>=.68&&t<.875))item.position.y-=.04;
    sweep.visible=t>.42&&t<.54;sweep.position.x=-.5+(t-.42)/.12;sweep.position.y=.822;
    indicator.color.set(held?'#f04123':t>.54&&t<.88?'#00ce96':'#337eff');
    const phase=held?'hold':t<.1?'pick':t<.37?'place':t<.42?'clear':t<.54?'scan':t<.68?'collect':t<.9?'pack':'return';
    if(host.dataset.phase!==phase)host.dataset.phase=phase;
    host.style.setProperty('--cycle-progress',(100*t).toFixed(2)+'%');
  }
  let elapsed=0,last=0,request=0,visible=false,paused=false,lost=false,disposed=false;
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6Z"/></svg>';
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h3v12H7zm7 0h3v12h-3z"/></svg>';
  function render() {if(!lost&&!disposed){cameraPose();renderer.render(scene,camera);}}
  function running() {return visible&&!held&&!paused&&!document.hidden&&!motionReduced&&!printing&&!lost&&!disposed;}
  function tick(time) {
    request=0;if(!running())return;
    if(compact&&last&&time-last<1000/30){request=requestAnimationFrame(tick);return;}
    if(last)elapsed+=Math.min(time-last,80);last=time;
    drawPose((elapsed%4700)/4700);
    if(held){sync();return;}
    render();request=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);request=0;last=0;
    play.disabled=motionReduced||lost||held;
    if(trial){
      trial.hidden=motionReduced||lost;
      trial.textContent=mismatch?'Reset simulation':'Test a mismatched code';
      status.textContent=held?'Code mismatch · Carton held':mismatch?'Testing mismatch…':'Expected code · A01';
      changes.classList.toggle('carton-held',held);
      for(const field of changes.querySelectorAll('[data-held]')){
        field.dataset.original??=field.textContent;
        field.textContent=held?field.dataset.held:field.dataset.original;
      }
    }
    play.setAttribute('aria-pressed',String(!paused&&!motionReduced&&!lost&&!held));
    play.setAttribute('aria-label',held?'Carton held for review':lost?'3D animation unavailable':motionReduced?'Animation disabled by reduced motion preference':paused?'Play workcell animation':'Pause workcell animation');
    play.innerHTML=paused||motionReduced||lost?playIcon:pauseIcon;
    host.classList.toggle('motion-running',running());host.closest('.hero')?.classList.toggle('motion-paused',!running());
    if(motionReduced) {elapsed=0;drawPose(held ? .54 : .235);}
    render();if(running())request=requestAnimationFrame(tick);
  }
  function resize() {
    const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    // Leave room for the workflow caption and rotation hint around the cell.
    distance = Math.max(17.6, 27.1 / camera.aspect);
    camera.updateProjectionMatrix();
    render();
  }
  trial?.addEventListener('click',()=>{
    mismatch=!mismatch;held=false;item.children[1].material=mismatch?edge:blue;elapsed=0;paused=false;
    drawPose(0);sync();
  });
  play.addEventListener('click',()=>{paused=!paused;sync();});
  const renderInteraction=()=>{if(!running())render();};
  let drag=null;
  canvas.addEventListener('pointerdown',event=>{if(event.button!==0||lost)return;drag={x:event.clientX,y:event.clientY,azimuth,elevation};canvas.setPointerCapture(event.pointerId);canvas.classList.add('is-dragging');});
  canvas.addEventListener('pointermove',event=>{if(!drag)return;azimuth=THREE.MathUtils.clamp(drag.azimuth-(event.clientX-drag.x)*.006,-1.3,1.3);elevation=THREE.MathUtils.clamp(drag.elevation+(event.clientY-drag.y)*.004,.22,.9);renderInteraction();});
  const endDrag=()=>{drag=null;canvas.classList.remove('is-dragging');};
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key))return;
    event.preventDefault();if(event.key==='Home'){azimuth=-.085;elevation=.315;}
    else {azimuth=THREE.MathUtils.clamp(azimuth+(event.key==='ArrowLeft'?.1:event.key==='ArrowRight'?-.1:0),-1.3,1.3);elevation=THREE.MathUtils.clamp(elevation+(event.key==='ArrowUp'?.07:event.key==='ArrowDown'?-.07:0),.22,.9);}renderInteraction();
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;host.dataset.render='fallback';sync();});
  canvas.addEventListener('webglcontextrestored',()=>{
    try {
      environment.dispose();environment=buildEnvironment();scene.environment=environment.texture;
      lost=false;resize();sync();host.dataset.render='ready';
    } catch(error) {lost=true;host.dataset.render='fallback';sync();console.warn('3D restoration unavailable; keeping static workcell.',error);}
  });
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.02});visibility.observe(host);
  const sizing=new ResizeObserver(resize);sizing.observe(viewport);
  const onReducedMotion=event=>{motionReduced=event.matches;sync();};
  const onPrint=event=>{printing=event.matches;sync();};
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',onReducedMotion);print.addEventListener('change',onPrint);
  drawPose(0);resize();render();host.dataset.render='ready';sync();
  // Expose read-only rendering facts for smoke tests, not production telemetry.
  host.factorySnapshot=()=>({phase:host.dataset.phase,elapsed,paused,running:running(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,azimuth,elevation,geometries:renderer.info.memory.geometries});
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    disposed=true;cancelAnimationFrame(request);visibility.disconnect();sizing.disconnect();
    document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',onReducedMotion);print.removeEventListener('change',onPrint);
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material){for(const m of [node.material].flat()){materials.add(m);if(m.map)textures.add(m.map);}}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());environment.dispose();renderer.dispose();
  });
}
