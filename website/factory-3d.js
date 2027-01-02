/* Yugo robot motion studies. I2RT YAM v1 model © I2RT Robotics, MIT license in assets/yam-license.txt. Geometry and timing are illustrative, not robot telemetry. */
import * as THREE from './assets/three.module.min.js';
import { solveJoints, cycleMs, duetClock } from './duet-score.js?v=precision-3';
import { halftone } from './halftone.js';

// Let secondary pitch studies reuse the decoded arm meshes.
export let studioModels;
const host = document.querySelector('[data-factory-scene]');
if (host) {
  try {
    const [response, duet] = await Promise.all([
      fetch(new URL('./assets/yam-v1.bin', import.meta.url)),
      host.hasAttribute('data-precision') ? import('./precision.js?v=4') : null
    ]);
    if (!response.ok) throw Error('Missing YAM model');
    studioModels = initializeFactory(host, {buffer: await response.arrayBuffer(), duet});
  } catch (error) {
    host.dataset.render = 'fallback';
    console.warn('Using the static workcell.', error);
  }
}

export function decodeModels(buffer) {
  // Positions are in 1/40 mm, baked in the Y-up zero pose. One unit = 100 mm.
  const data=new Int16Array(buffer);
  let offset=0;
  return Array.from({length:9},()=>{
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
}

// Shade the opaque metal in its existing pass so the traces, shadows and
// transparent stage stay intact. The pitch reuses these materials on slide 4.
function metalFinish(materials, pitch, strength) {
  for (const material of materials) {
    material.onBeforeCompile = shader => {
      shader.uniforms.dotStrength = {value: strength};
      shader.uniforms.dotPitch = {value: pitch};
      shader.fragmentShader = `
        uniform float dotStrength, dotPitch;
        ${halftone}
      ` + shader.fragmentShader.replace('#include <colorspace_fragment>', `
        #include <colorspace_fragment>
        vec3 metal = gl_FragColor.rgb;
        float light = dot(metal, vec3(.2126, .7152, .0722));
        vec3 dots = halftone(gl_FragCoord.xy / dotPitch, min(1., .055 + light * 1.14));
        // Preserve the grippers in the centre and the brightest metal edges.
        float coverage = mix(.64, 1., smoothstep(.8, 3.6, length(vViewPosition.xy)));
        coverage *= 1. - .34 * smoothstep(.56, .98, light);
        gl_FragColor.rgb = mix(metal, dots, coverage * dotStrength);
      `);
    };
  }
}

export function initializeFactory(host,{buffer,duet,skills,models,studioFinish=false}) {
  const canvas = host.querySelector('canvas');
  const viewport = host.querySelector('.factory-viewport');
  const play = host.querySelector('.scene-play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  // Cache media state from events, rather than querying live MQL getters in every animation frame.
  let motionReduced = reduced.matches, printing = print.matches;
  const compact = window.yugoScenes?.compact ?? matchMedia('(max-width: 600px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !compact, alpha: true, powerPreference: 'low-power' });
  // Use the existing contact shadows on phones instead of a second depth pass.
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, compact ? 1.25 : 1.75));
  renderer.shadowMap.enabled = !compact;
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
  const frameWidth = 26.4;
  function frameCell(yaw, pitch) {
    const nearEdge = 4.9 * Math.abs(Math.sin(yaw)) + 2.57 * Math.cos(yaw);
    const drop = target.y + .42;
    const bottom = drop * Math.cos(pitch) + nearEdge * Math.sin(pitch);
    const depth = nearEdge * Math.cos(pitch) - drop * Math.sin(pitch);
    return Math.max(19.8, frameWidth / camera.aspect, depth + bottom / (.93 * halfFov));
  }

  // Orbit the physical camera during the homepage close-up. The manual
  // orbit stays independent, so reverse scrolling restores the user's view.
  const entrance = host.closest('.hero-camera');
  const presentation = host.hasAttribute('data-pitch-studies');
  const darkStage = Boolean(duet) || studioFinish;
  function cameraPose() {
    const progress = entrance && !motionReduced && !printing
      ? THREE.MathUtils.smoothstep(window.scrollY, 0, window.innerHeight * .74) : 0;
    const yaw = azimuth + .35 * progress;
    const pitch = elevation + .07 * progress;
    const distance = lesson ? lesson.distance(camera.aspect,pitch,yaw) : frameCell(yaw,pitch) * (entrance ? .94 : 1);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * Math.cos(pitch) * distance);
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
  // Cool edge lights separate the graphite links on dark stages.
  const daylight = darkStage ? { environment: 1.26, key: 3.7, rim: 7.5 } : { environment: .78, key: 2.45, rim: 4.1 };
  if (darkStage) {
    const strip = new THREE.DirectionalLight('#629fff', 7);
    strip.position.set(-6, 2, -3);
    scene.add(strip);
  }
  scene.environmentIntensity = daylight.environment;
  scene.add(new THREE.HemisphereLight('#ffffff', '#888888', .55));
  const key = new THREE.DirectionalLight('#fffefa', daylight.key);
  key.position.set(-4,10,5); key.castShadow = !compact;
  const shadowSize = 1024;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(key.shadow.camera, {left:-7,right:7,top:7,bottom:-7,near:.5,far:24});
  key.shadow.normalBias = .007; key.shadow.bias = -.00015; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#e4edff', daylight.rim); rim.position.set(4,4,-5); scene.add(rim);

  const material = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const graphite=material('#2c3037',.54,.285), carbon=material(duet ? '#222936':'#17191e',.32,.34);
  const plate=material('#989fa7',.65,.48);
  if (darkStage) {
    const spacing = !duet && host.closest('.technology-page') ? (compact ? 2.5 : 3) : (compact ? 3.2 : 3.9);
    metalFinish([graphite, carbon, plate], renderer.getPixelRatio() * spacing, duet ? .56 : .66);
  }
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
  const geometry=models ?? decodeModels(buffer);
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
    function setJoints(upper,lower,tilt,gap) {
      shoulder.rotation.z=upper;
      elbow.rotation.z=lower;
      wrist.rotation.z=tilt;
      parts[7].position.z=-gap;
      parts[8].position.z=gap;
    }
    // The vertical tool pose also clears any wrist bank from the duet.
    let tool, toolLength=2.436;
    const pose=(p,open,roll=0)=>{
      const dx=p.x-root.position.x,dz=p.z-root.position.z;
      yaw.rotation.y=-Math.atan2(dz,dx);
      swivel.rotation.y=0;
      solveJoints(Math.hypot(dx,dz)-.2,p.y+toolLength-1.135,-pi/2,open,setJoints);
      hand.rotation.x=yaw.rotation.y+(tool?.visible ? 0 : (side>0?pi:0)+pi/2-roll);
    };
    pose.positionGrip=(turn,r,h,pitch,roll,open,bank=0)=>{
      yaw.rotation.y=turn;
      solveJoints(r,h,pitch,open,setJoints);
      swivel.rotation.y=bank;
      hand.rotation.x=roll;
    };
    // Attach the technology demos’ tools at the physical flange.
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
  function mountArms() {
    // Separate mounting plates leave both work envelopes unobstructed.
    for(const side of [-1,1]) {
      const mount = group(table, side*3.99, 0, -1.23);
      box(mount, 0,-.17,0, 1.48,.20,2.38, graphite);
      box(mount, 0,-.035,0, 1.52,.07,2.42, plate);
      for (const x of [-.61,.61]) for (const z of [-1.06,1.06]) screw(mount,x,0,z,.055);
      box(mount,0,-.14,1.191,.57,.032,.006,indicator);
    }
  }
  function mirrorStudy() {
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
            gl_FragColor=vec4(mix(vec3(.18,.34,1.),vec3(.54,.87,1.),strength),.4+.6*strength);
          }`
      });
      const trace = mesh(motionLayer,new THREE.TubeGeometry(path,180,.036,8,true),ink);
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
  // The pitch reuses the same joints and WebGL context for the opening
  // precision duet and the mirrored Python example.
  if (!lesson) mountArms();
  const precision = duet?.createPrecision(host);
  const initial = duet?.start;
  let finish = precision && entrance ? duetClock(initial) : null;
  const timeline = precision && host.querySelector('.duet-transport') && precision.attach(seek);
  const followTips = t => precision.move(t,left.positionGrip,right.positionGrip);
  const mirror = !lesson && (!duet || presentation) ? mirrorStudy() : null;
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
    const showDuet = !!precision && (!presentation || !!host.closest('#vision'));
    motionLayer.visible = !showDuet;
    const atHome = azimuth === home.azimuth && elevation === home.elevation;
    target.y = showDuet ? 2.45 : 2.02;
    home.elevation = showDuet ? .24 : .3;
    if (atHome) elevation = home.elevation;
    start = showDuet ? initial : .335;
    duration = showDuet ? cycleMs : 4200;
    study = showDuet ? followTips : mirror;
  }
  function drawPose(t) {
    const phase = study(t);
    if (study === followTips) timeline?.();
    if (host.dataset.phase !== phase) host.dataset.phase = phase;
  }
  selectStudy();
  precision?.connectEditor(seek);
  function seek(time,hold=true) {
    paused=hold;
    start=time;
    finish?.seek(time);
    elapsed=0;
    drawPose(time);
    sync();
  }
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
  const screenPoint=new THREE.Vector3();
  function screen(p) {
    screenPoint.copy(p).project(camera);
    return {x:(screenPoint.x+1)/2,y:(1-screenPoint.y)/2};
  }
  function render() {
    if(lost||disposed) return;
    cameraPose();
    renderer.render(scene,camera);
    if (study === followTips) precision.trace(screen,canvas.width,canvas.height);
  }
  function running() {return visible&&!paused&&!lesson?.held&&!document.hidden&&!motionReduced&&!printing&&!lost&&!disposed;}
  // An absolute deadline keeps uneven mobile vsync intervals from
  // repeatedly skipping an extra frame at 30 Hz.
  const interval=1000/(compact && !duet ? 30 : 60);
  let nextDraw=0;
  function tick(time) {
    request=0;if(!running())return;
    if(last && time<nextDraw-1){request=requestAnimationFrame(tick);return;}
    nextDraw=!last || time-nextDraw>=interval ? time+interval : nextDraw+interval;
    const delta=last ? Math.min(time-last,80) : 0;
    elapsed+=delta;
    last=time;
    const parked=finish?.parked;
    drawPose(finish ? finish(delta,window.scrollY/Math.max(1,window.innerHeight)) : (start+elapsed/duration)%1);
    if(parked!==finish?.parked) updateButton();
    if (lesson?.held) { sync(); return; }
    render();
    if(!finish?.parked) request=requestAnimationFrame(tick);
  }
  // The settled close-up only needs fresh frames for camera input or a return scroll.
  function onScroll() {
    if(!request && running()) {
      last=0;
      request=requestAnimationFrame(tick);
    }
  }
  if(finish) window.addEventListener('scroll',onScroll,{passive:true});
  function updateButton() {
    const idle=paused || finish?.parked;
    play.disabled=motionReduced||lost||!!lesson?.held;
    play.setAttribute('aria-pressed',String(!idle&&!play.disabled));
    play.setAttribute('aria-label',lost?'3D animation unavailable':motionReduced?'Animation disabled by reduced motion preference':idle?'Play workcell animation':'Pause workcell animation');
    if(lesson)play.setAttribute('aria-label',paused?'Play simulation':'Pause simulation');
    play.innerHTML=idle||motionReduced||lost?playIcon:pauseIcon;
  }
  function sync() {
    cancelAnimationFrame(request);request=0;last=0;
    updateButton();
    host.classList.toggle('motion-running',running());host.closest('.hero')?.classList.toggle('motion-paused',!running());
    if(motionReduced) {
      elapsed=0;
      if(finish) finish=duetClock(initial);
      drawPose(lesson?.still ?? start);
    }
    render();if(running())request=requestAnimationFrame(tick);
  }
  let lastWidth=0, lastHeight=0;
  function resize() {
    // CSS zoom affects boundingClientRect, but must never resize a drawing buffer.
    const width=viewport.clientWidth, height=viewport.clientHeight;
    if(!width || !height || (width===lastWidth && height===lastHeight))return;
    lastWidth=width;lastHeight=height;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    camera.updateProjectionMatrix();
    if(!request && host.dataset.render==='ready')render();
  }
  if(lesson && host.hasAttribute('data-policy-scene'))host.addEventListener('skillseek',event=>{
    if(lesson.held || motionReduced || lost || disposed) return;
    paused=true;
    elapsed=((event.detail-start+1)%1)*duration;
    drawPose(event.detail);
    sync();
  });
  if(lesson)host.addEventListener('skillchange',event=>{
    if(event.detail?.restart) {
      if (event.detail.resume) paused=false;
      elapsed=0;
      start=0;
      duration=lesson.period;
    }
    drawPose(paused && event.detail?.restart ? lesson.still : (start+elapsed/duration)%1);
    if('held' in lesson)sync();
    else render();
  });
  if (presentation) host.addEventListener('studychange', () => {
    selectStudy();
    elapsed=0;
    drawPose(start);
    resize();
    sync();
  });
  play.addEventListener('click',()=>{
    paused=!(paused || finish?.parked);
    if(!paused) finish?.play();
    sync();
  });
  const renderInteraction=()=>{if(!request)render();};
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
  drawPose(start);resize();sync();host.dataset.render='ready';
  // Expose read-only rendering facts for smoke tests, not production telemetry.
  host.factorySnapshot=()=>({phase:host.dataset.phase,elapsed,paused,running:running(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,azimuth,elevation,geometries:renderer.info.memory.geometries});
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    if(finish) window.removeEventListener('scroll',onScroll);
    disposed=true;cancelAnimationFrame(request);visibility.disconnect();sizing.disconnect();
    document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',onReducedMotion);print.removeEventListener('change',onPrint);
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material){for(const m of [node.material].flat()){materials.add(m);if(m.map)textures.add(m.map);}}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());environment.dispose();renderer.dispose();
  });
  return geometry;
}
