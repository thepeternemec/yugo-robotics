/* Yugo robot motion studies. I2RT YAM v1 model © I2RT Robotics, MIT license in assets/yam-license.txt. Geometry and timing are illustrative, not robot telemetry. */
import * as THREE from './assets/three.module.min.js';

const host = document.querySelector('[data-factory-scene]');
if (host) {
  try {
    const [response, cover, duet] = await Promise.all([
      fetch(new URL('./assets/yam-v1.bin', import.meta.url)),
      host.hasAttribute('data-pitch-studies') ? import('./pitch/coupling.js?v=6') : null,
      host.hasAttribute('data-duet') ? import('./duet.js?v=1') : null
    ]);
    if (!response.ok) throw Error('Missing YAM model');
    const models=initializeFactory(host, {buffer:await response.arrayBuffer(), cover, duet});
    // The below-fold study reuses the decoded meshes. Load its renderer
    // only as the section approaches the viewport.
    const panel=document.querySelector('#applications[data-pattern]');
    if(panel) {
      panel.dataset.render='pending';
      const near=new IntersectionObserver(async ([entry])=>{
        if(!entry.isIntersecting)return;
        near.disconnect();
        try {
          const skills=await import('./sketch-3d.js?v=1');
          initializeFactory(panel,{skills,models});
        } catch(error) {
          panel.dataset.render='fallback';
          console.warn('Using the still drawing.',error);
        }
      },{rootMargin:'350px'});
      near.observe(panel);
    }
  } catch (error) {
    host.dataset.render = 'fallback';
    console.warn('Using the static workcell.', error);
  }
}

export function initializeFactory(host,{buffer,cover,duet,skills,models}) {
  const canvas = host.querySelector('canvas');
  const viewport = host.querySelector('.factory-viewport');
  const play = host.querySelector('.scene-play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  // Cache media state from events, rather than querying live MQL getters in every animation frame.
  let motionReduced = reduced.matches, printing = print.matches;
  const compact = matchMedia('(max-width: 600px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(THREE.MathUtils.clamp(devicePixelRatio, 1.5, compact ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(23, 1, .1, 90);
  const target = new THREE.Vector3(0, duet ? 2.45 : 2.02, -.4);
  const home = {azimuth:-.074,elevation:.3};
  let { azimuth, elevation } = home;
  // Reserve space for the nearest table corner when the camera orbits upward.
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let frameWidth = 26.4;
  function frameCell() {
    const nearEdge = coupling?.layer.visible
      ? 5.2 * Math.abs(Math.sin(azimuth)) + 2.95 * Math.cos(azimuth)
      : 4.9 * Math.abs(Math.sin(azimuth)) + 2.57 * Math.cos(azimuth);
    const drop = target.y + .42;
    const bottom = drop * Math.cos(elevation) + nearEdge * Math.sin(elevation);
    const depth = nearEdge * Math.cos(elevation) - drop * Math.sin(elevation);
    return Math.max(19.8, frameWidth / camera.aspect, depth + bottom / (.93 * halfFov));
  }
  function cameraPose() {
    const distance = lesson ? lesson.distance(camera.aspect,elevation,azimuth) : frameCell();
    camera.position.set(target.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
      target.y + Math.sin(elevation) * distance,
      target.z + Math.cos(azimuth) * Math.cos(elevation) * distance);
    camera.lookAt(target);
  }

  // A locally generated studio environment gives metal real reflections without remote HDR assets.
  function buildEnvironment() {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color('#787d85');
    // Long strip lights outline the black links without putting a backdrop in the scene.
    function panel(x, y, z, width, height, luminance) {
      const color = new THREE.Color(luminance, luminance, luminance);
      const light = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      light.position.set(x, y, z);
      light.lookAt(0, 0, 0);
      studio.add(light);
    }
    panel(-5, 3, 3, 2, 9, 8);
    panel(5, 0, 3, 1.4, 8, 6);
    panel(0, 6, 0, 9, 4, 4);
    panel(0, 2, -5, 12, 1.5, 12);
    panel(0, -3, 5, 10, 1.2, 2);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const result = pmrem.fromScene(studio, .025);
    studio.traverse(node => {node.geometry?.dispose(); node.material?.dispose();});
    pmrem.dispose();
    return result;
  }
  let environment = buildEnvironment();
  scene.environment = environment.texture;
  const daylight = { environment: .78, key: 2.45, rim: 4.1 };
  scene.environmentIntensity = daylight.environment;
  scene.add(new THREE.HemisphereLight('#ffffff', '#888888', .55));
  const key = new THREE.DirectionalLight('#fffefa', daylight.key);
  key.position.set(-4,10,5); key.castShadow = true;
  const shadowSize=compact || skills ? 1024 : 2048;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(key.shadow.camera, {left:-7,right:7,top:7,bottom:-7,near:.5,far:24});
  key.shadow.normalBias = .007; key.shadow.bias = -.00015; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#e4edff', daylight.rim); rim.position.set(4,4,-5); scene.add(rim);

  const material = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const graphite=material('#2c3037',.54,.285), carbon=material('#17191e',.32,.34);
  const plate=material('#989fa7',.65,.48);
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
  const data=models ? null : new Int16Array(buffer);
  let offset=0;
  const geometry=models ?? Array.from({length:9},()=>{
    const n=data[offset++]*3,k=data[offset++];
    if(!n||!k||offset+n+k>data.length)throw Error('Incomplete robot geometry');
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
    const pivot=.67, flange=1.096;
    const swivel=group(wrist,pivot), hand=group(swivel,flange-pivot);
    const links=[root,yaw,shoulder,elbow,wrist,swivel,hand,hand,hand];
    const parts=links.map((parent,i)=>{
      const x=[0,0,.2,-2.44,.01,.01+pivot,1.106,1.106,1.106][i];
      return mesh(parent,geometry[i],i===2||i===3?graphite:carbon,-x,i<2?0:i<4?-1.135:-1.735);
    });
    const l=2.64,m=Math.hypot(2.45,.6),bias=Math.atan2(.6,2.45);
    function solve(r,h,pitch,open) {
      const a=Math.acos(THREE.MathUtils.clamp((r*r+h*h-l*l-m*m)/(2*l*m),-1,1));
      const b=Math.atan2(h,r)+Math.atan2(m*Math.sin(a),l+m*Math.cos(a));
      shoulder.rotation.z=b-pi;
      elbow.rotation.z=pi-a-bias;
      wrist.rotation.z=pitch-b+a+bias;
      parts[7].position.z=-.24-.154*open;
      parts[8].position.z=-parts[7].position.z;
    }
    // Vertical tools and mirrored grippers on the pitch slides.
    let tool, toolLength=2.436;
    const pose=(p,open,roll=0)=>{
      const dx=p.x-root.position.x,dz=p.z-root.position.z;
      yaw.rotation.y=-Math.atan2(dz,dx);
      solve(Math.hypot(dx,dz)-.2,p.y+toolLength-1.135,-pi/2,open);
      hand.rotation.x=yaw.rotation.y+(tool?.visible ? 0 : (side>0?pi:0)+pi/2-roll);
    };
    // A tilted wrist has both a sideways offset and a shorter forward
    // projection. Solve back from the fingertips, then articulate the elbow.
    const tipDistance=2.565;
    pose.dance=(x,y,z,pitch,bank,roll,open)=>{
      const dx=x-root.position.x,dz=z-root.position.z;
      const offset=-(tipDistance-pivot)*Math.sin(bank);
      const reach=pivot+(tipDistance-pivot)*Math.cos(bank);
      const radial=Math.sqrt(dx*dx+dz*dz-offset*offset);
      yaw.rotation.y=Math.atan2(offset,radial)-Math.atan2(dz,dx);
      solve(radial-.2-reach*Math.cos(pitch),y-1.135-reach*Math.sin(pitch),pitch,open);
      swivel.rotation.y=bank;
      hand.rotation.x=roll;
    };
    pose.tip=(sign,v)=>{
      v.set(tipDistance-flange,0,parts[sign<0?7:8].position.z);
      return hand.localToWorld(v);
    };
    // Attach the cover tools to the actual flange and solve to their
    // contact planes. The product and home studies retain the original jaws.
    pose.mount=(attachment,length)=>{
      tool=attachment;
      hand.add(tool);
      tool.rotation.z=pi/2;
      tool.position.x=length;
    };
    pose.useTool=enabled=>{
      if(!tool)return;
      tool.visible=enabled;
      for(let i=6;i<parts.length;i++) parts[i].visible=!enabled;
      toolLength=enabled?flange+tool.position.x:2.436;
    };
    pose.root=root;
    return pose;
  }
  const left=arm(-1),right=arm(1);
  const table=group(scene);
  const motionLayer=group(scene);
  function motionStudy() {
    // Separate mounting plates leave both work envelopes unobstructed.
    for(const side of [-1,1]) {
      const mount = group(table, side*3.99, 0, -1.23);
      box(mount, 0,-.17,0, 1.48,.20,2.38, graphite);
      box(mount, 0,-.035,0, 1.52,.07,2.42, plate);
      for (const x of [-.61,.61]) for (const z of [-1.06,1.06]) screw(mount,x,0,z,.055);
      box(mount,0,-.14,1.191,.57,.032,.006,indicator);
    }
    if(duet)return duet.createDuet(motionLayer,left,right);

    const V = THREE.Vector3;
    const arms = [-1, 1].map(side => {
      // The wrist and its trace share the same arc-length parameter, including
      // at the loop boundary. Mirror the taught path across the workspace.
      const path = new THREE.CatmullRomCurve3([
        [2.90,1.12,1.46], [2.35,1.84,1.14], [1.70,1.65,.63],
        [1.23,1.07,.36], [1.66,.58,.76], [2.43,.57,1.67]
      ].map(([x,y,z])=>new V(side*x,y,z)),true);
      const ink = new THREE.ShaderMaterial({
        transparent:true, depthWrite:false,
        uniforms:{progress:{value:0}},
        vertexShader:`varying float distanceAlong;
          void main(){
            distanceAlong=uv.x;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`varying float distanceAlong;
          uniform float progress;
          void main(){
            float age=fract(progress-distanceAlong+1.);
            float strength=1.-smoothstep(.05,.56,age);
            gl_FragColor=vec4(.13,.31,1.,.17+.83*strength);
          }`
      });
      const trace = mesh(motionLayer,new THREE.TubeGeometry(path,180,.024,6,true),ink);
      trace.castShadow=trace.receiveShadow=false;
      const tool=new V(), pose=side<0 ? left : right;
      return progress=>{
        path.getPointAt(progress,tool);
        // Trace the center between the two fingertips, below the wrist TCP.
        tool.y+=.129;
        pose(tool,.4);
        ink.uniforms.progress.value=progress;
      };
    });
    return t=>{
      const progress=t+.045*Math.sin(4*pi*t);
      for(const follow of arms)follow(progress);
      // The product slide follows the same distance along the curve as the tools.
      const phase = progress < .20 ? 'lift' : progress < .49 ? 'inward' : 'return';
      return phase;
    };
  }
  const lesson=skills?.createSkills({host,scene,target,left,right,group,mesh,box,material,graphite,carbon,plate});
  const motion=lesson ? lesson.draw : motionStudy();
  const coupling = cover?.createCoupling({scene,group,mesh,material,graphite,carbon,left,right});
  // Both slides reuse the two articulated arms, camera and WebGL context.
  let start, duration, study;
  function selectStudy() {
    if(lesson) {
      azimuth=home.azimuth=lesson.azimuth ?? -.33;
      elevation=home.elevation=lesson.elevation ?? .345;
      start=lesson.start ?? .22;
      duration=lesson.period;
      study=lesson.draw;
      return;
    }
    const onCover = !!coupling && !!host.closest('#vision');
    motionLayer.visible = !onCover;
    left.useTool(onCover);
    right.useTool(onCover);
    if (coupling) coupling.layer.visible = onCover;
    // A higher three-quarter view separates the line from the mounting feet.
    const atHome = azimuth === home.azimuth && elevation === home.elevation;
    home.azimuth = onCover ? -.24 : -.074;
    home.elevation = onCover ? .53 : duet ? .24 : .3;
    if (atHome) ({azimuth,elevation}=home);
    frameWidth = onCover ? 30.9 : 26.4;
    start = onCover ? .641 : duet ? .258 : .335;
    duration = onCover ? 9600 : duet ? 8550 : 4200;
    study = onCover ? coupling.draw : motion;
  }
  function drawPose(t) {
    const phase = study(t);
    if (host.dataset.phase !== phase) host.dataset.phase = phase;
  }
  selectStudy();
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
  // A soft contact shadow grounds the feet on both light and dark pages.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 plane;
      void main() {
        plane = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 plane;
      void main() {
        vec2 d = max(abs(plane) - vec2(4.15, 1.93), 0.);
        float shade = .24 * exp(-2.2 * dot(d,d));
        gl_FragColor = vec4(.015, .02, .04, shade);
      }`
  }));
  floor.rotation.x = -pi / 2;
  floor.scale.set(.195,.356,1);
  floor.position.set(-3.99,-.271,-1.23);
  const second=floor.clone();
  second.position.x=3.99;
  if(lesson)floor.visible=second.visible=false;
  scene.add(floor,second);
  let elapsed=0,last=0,request=0,visible=false,paused=false,lost=false,disposed=false;
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6Z"/></svg>';
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h3v12H7zm7 0h3v12h-3z"/></svg>';
  function render() {if(!lost&&!disposed){cameraPose();renderer.render(scene,camera);}}
  function running() {return visible&&!paused&&!lesson?.held&&!document.hidden&&!motionReduced&&!printing&&!lost&&!disposed;}
  function tick(time) {
    request=0;if(!running())return;
    if(compact&&last&&time-last<1000/30){request=requestAnimationFrame(tick);return;}
    if(last)elapsed+=Math.min(time-last,80);last=time;
    drawPose((start+elapsed/duration)%1);
    render();request=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);request=0;last=0;
    play.disabled=motionReduced||lost||!!lesson?.held;
    play.setAttribute('aria-pressed',String(!paused&&!motionReduced&&!lost&&!lesson?.held));
    play.setAttribute('aria-label',lost?'3D animation unavailable':motionReduced?'Animation disabled by reduced motion preference':paused?'Play workcell animation':'Pause workcell animation');
    if(lesson)play.setAttribute('aria-label',paused?'Play simulation':'Pause simulation');
    play.innerHTML=paused||motionReduced||lost?playIcon:pauseIcon;
    host.classList.toggle('motion-running',running());host.closest('.hero')?.classList.toggle('motion-paused',!running());
    if(motionReduced) {elapsed=0;drawPose(lesson?.still ?? start);}
    render();if(running())request=requestAnimationFrame(tick);
  }
  function resize() {
    const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    camera.updateProjectionMatrix();
    render();
  }
  if(lesson)host.addEventListener('skillchange',event=>{
    if(event.detail?.restart) {
      elapsed=0;
      start=0;
      duration=lesson.period;
    }
    drawPose(paused && event.detail?.restart ? lesson.still : (start+elapsed/duration)%1);
    if('held' in lesson)sync();
    else render();
  });
  if (coupling) host.addEventListener('studychange', () => {
    selectStudy();
    elapsed=0;
    drawPose(start);
    resize();
    sync();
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
    event.preventDefault();if(event.key==='Home'){({azimuth, elevation} = home);}
    else {azimuth=THREE.MathUtils.clamp(azimuth+(event.key==='ArrowLeft'?.1:event.key==='ArrowRight'?-.1:0),-1.3,1.3);elevation=THREE.MathUtils.clamp(elevation+(event.key==='ArrowUp'?.07:event.key==='ArrowDown'?-.07:0),.22,.9);}renderInteraction();
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;host.dataset.render='fallback';sync();});
  canvas.addEventListener('webglcontextrestored',()=>{
    try {
      environment.dispose();environment=buildEnvironment();scene.environment=environment.texture;
      lost=false;resize();sync();host.dataset.render='ready';
    } catch(error) {lost=true;host.dataset.render='fallback';sync();console.warn('3D restoration unavailable; keeping static workcell.',error);}
  });
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.02});visibility.observe(lesson ? viewport : host);
  const sizing=new ResizeObserver(resize);sizing.observe(viewport);
  const onReducedMotion=event=>{motionReduced=event.matches;sync();};
  const onPrint=event=>{printing=event.matches;sync();};
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',onReducedMotion);print.addEventListener('change',onPrint);
  drawPose(start);resize();render();host.dataset.render='ready';sync();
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
  return geometry;
}
