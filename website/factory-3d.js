/* Yugo robot motion studies. I2RT YAM v1 model © I2RT Robotics, MIT license in assets/yam-license.txt. Geometry and timing are illustrative, not robot telemetry. */
import * as THREE from './assets/three.module.min.js';

const host = document.querySelector('[data-factory-scene]');
if (host) {
  try {
    const response = await fetch(new URL('./assets/yam-v1.bin', import.meta.url));
    if (!response.ok) throw Error('Missing YAM model');
    initializeFactory(host, await response.arrayBuffer());
  } catch (error) {
    host.dataset.render = 'fallback';
    console.warn('Using the static workcell.', error);
  }
}

function initializeFactory(host,buffer) {
  const isHero = host.classList.contains('hero-cell');
  const duration = isHero ? 4200 : 4700;
  const start = isHero ? .335 : 0;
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
  const target = isHero ? new THREE.Vector3(0, 2.02, -.4) : new THREE.Vector3(0, 1.38, 0);
  const home = isHero ? {azimuth:-.074,elevation:.3} : { azimuth: -.34, elevation: .365 };
  let { azimuth, elevation } = home;
  // Reserve space for the nearest table corner when the camera orbits upward.
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const frameWidth = isHero ? 26.4 : 29.7;
  function frameCell() {
    const nearEdge = 4.9 * Math.abs(Math.sin(azimuth)) + 2.57 * Math.cos(azimuth);
    const drop = target.y + .42;
    const bottom = drop * Math.cos(elevation) + nearEdge * Math.sin(elevation);
    const depth = nearEdge * Math.cos(elevation) - drop * Math.sin(elevation);
    return Math.max(19.8, frameWidth / camera.aspect, depth + bottom / (.93 * halfFov));
  }
  function cameraPose() {
    const distance = frameCell();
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
  key.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048);
  Object.assign(key.shadow.camera, {left:-7,right:7,top:7,bottom:-7,near:.5,far:24});
  key.shadow.normalBias = .007; key.shadow.bias = -.00015; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#e4edff', daylight.rim); rim.position.set(4,4,-5); scene.add(rim);

  const material = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const beltSurface=material('#12141a',.06,.78);
  const graphite=material('#2c3037',.54,.285), carbon=material('#17191e',.32,.34);
  const plate=material('#989fa7',.65,.48), edge=material('#666e79',.75,.31);
  const blue=material('#1549d7',.3,.28);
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
  // Bevel the perimeter of the milled base so the edge catches the studio lights.
  function bed(width, height, depth, y, finish) {
    const shape = new THREE.Shape();
    const x = width / 2, z = depth / 2, r = .09;
    shape.moveTo(-x + r, -z);
    shape.lineTo(x - r, -z); shape.quadraticCurveTo(x, -z, x, -z + r);
    shape.lineTo(x, z - r); shape.quadraticCurveTo(x, z, x - r, z);
    shape.lineTo(-x + r, z); shape.quadraticCurveTo(-x, z, -x, z - r);
    shape.lineTo(-x, -z + r); shape.quadraticCurveTo(-x, -z, -x + r, -z);
    const surface = new THREE.ExtrudeGeometry(shape, {
      depth: height - .036, bevelSize: .018, bevelThickness: .018, bevelSegments: 3
    });
    mesh(table, surface, finish, 0, y + .018, 0).rotation.x = -pi / 2;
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
    // Two-link inverse kinematics. Keep the tool vertical and the parallel jaws aligned across the workpiece.
    return (p,open)=>{
      const dx=p.x-root.position.x,dz=p.z-root.position.z;
      const r=Math.hypot(dx,dz)-.2,h=p.y+2.436-1.135;
      const a=Math.acos(THREE.MathUtils.clamp((r*r+h*h-l*l-m*m)/(2*l*m),-1,1));
      const b=Math.atan2(h,r)+Math.atan2(m*Math.sin(a),l+m*Math.cos(a));
      yaw.rotation.y=-Math.atan2(dz,dx);
      shoulder.rotation.z=b-pi;elbow.rotation.z=pi-a-bias;wrist.rotation.z=-pi/2-b+a+bias;
      hand.rotation.x=yaw.rotation.y+(side>0?pi:0)+(isHero?pi/2:0);
      parts[7].position.z=-.24-.154*open;parts[8].position.z=-parts[7].position.z;
    };
  }
  const left=arm(-1),right=arm(1);
  const table=group(scene);
  function motionStudy() {
    // Separate mounting plates leave both work envelopes unobstructed.
    const V = THREE.Vector3;
    const arms = [-1, 1].map(side => {
      const mount = group(table, side*3.99, 0, -1.23);
      box(mount, 0,-.17,0, 1.48,.20,2.38, graphite);
      box(mount, 0,-.035,0, 1.52,.07,2.42, plate);
      for (const x of [-.61,.61]) for (const z of [-1.06,1.06]) screw(mount,x,0,z,.055);
      box(mount,0,-.14,1.191,.57,.032,.006,indicator);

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
      const trace = mesh(scene,new THREE.TubeGeometry(path,180,.024,6,true),ink);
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
    };
  }
  function pitchScene() {
    bed(9.74, .32, 5.08, -.42, graphite);
    bed(9.76, .10, 5.10, -.10, plate);
    for(const x of [-4.3,4.3])for(const z of [-2,2])box(table,x,-.49,z,.55,.16,.54,carbon);
    for(let i=-9;i<=9;i++)for(let j=-4;j<=4;j++)screw(table,i*.5,.001,j*.5,.022);
    for(const side of [-1,1]){
      for(const z of [-2.16,-.3])for(const dx of [-.26,.26])screw(table,side*3.99+dx,.065,z,.047);
      const track=group(table,side*3.2,0,1.09);
      box(track,0,.105,0,3.18,.21,1.02,edge);
      box(track,0,.222,0,3.14,.033,.89,beltSurface);
      for(const dz of [-.5,.5]){
        box(track,0,.205,dz,3.22,.14,.08,plate);
        for(const dx of [-1.46,0,1.46])screw(track,dx,.28,dz);
      }
      // Short end covers hide the magazine reset as the belts index.
      box(track,side*1.13,.84,0,1.14,.08,1.06,graphite);
      for(const z of [-.49,.49])box(track,side*1.13,.527,z,1.14,.56,.076,edge);
      box(track,side*1.13,.888,0,.65,.012,.09,indicator);
    }
    // The center belt carries accepted assemblies out through the inspection hood.
    box(table,0,.135,-.46,1.8,.27,3.98,graphite);
    box(table,0,.29,-.46,1.44,.046,3.98,beltSurface);
    for(const x of [-.82,.82]){
      box(table,x,.29,-.46,.17,.1,3.98,plate);
      box(table,x,.78,-1.69,.13,1.05,1.52,graphite);
      box(table,x,.56,.88,.13,.5,.44,graphite);
      box(table,x,.724,.88,.14,.032,.37,indicator);
    }
    box(table,0,1.33,-1.69,1.8,.13,1.52,edge);
    box(table,0,1.335,-.925,1.65,.045,.02,indicator);
    const light=new THREE.MeshBasicMaterial({color:'#3c89ff'});
    const sweep=box(scene,0,.93,.88,1.42,.012,.026,light);
    const alloy=material('#bdc9da',.77,.25);
    function lathe(g,radius,inner,y,h,finish){
      const points=[[inner,y],[radius-.015,y],[radius,y+.014],[radius,y+h-.014],[radius-.014,y+h],[inner,y+h],[inner,y]];
      mesh(g,new THREE.LatheGeometry(points.map(([x,z])=>new THREE.Vector2(x,z)),48),finish);
    }
    function housing(){
      const g=group(scene);
      const shape=new THREE.Shape();
      const corners=[[-.45,-.24],[.45,-.24],[.52,-.17],[.52,.17],[.45,.24],[-.45,.24],[-.52,.17],[-.52,-.17]];
      corners.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z));shape.closePath();
      for(const x of [-.365,0,.365]){
        const hole=new THREE.Path();hole.absarc(x,0,x===0?.146:.056,0,Math.PI*2,true);shape.holes.push(hole);
      }
      const body=new THREE.ExtrudeGeometry(shape,{depth:.292,bevelSegments:2,bevelSize:.014,bevelThickness:.014});
      mesh(g,body,alloy,0,.014,0).rotation.x=-pi/2;
      for(const x of [-.365,.365])box(g,x,.153,.255,.145,.05,.009,graphite);
      lathe(g,.216,.145,.32,.045,edge);return g;
    }
    function insert(){
      const g=group(scene);
      lathe(g,.133,.085,0,.154,alloy);
      lathe(g,.24,.085,.154,.228,blue);
      lathe(g,.188,.085,.382,.04,alloy);
      return g;
    }
    const base=housing(),bushing=insert();
    const magazines=[base.clone(),base.clone(),bushing.clone(),bushing.clone()];
    scene.add(...magazines);
    const smooth=t=>t*t*(3-2*t);
    // Both arms stage parts in parallel. Only one tool can occupy the center fixture.
    const steps=[
      [0,-2.05,1.32,1.09,1],[.065,-2.05,.44,1.09,1],[.1,-2.05,.44,1.09,0],
      [.16,-2.05,1.39,1.09,0],[.265,0,1.39,.88,0],[.315,0,.513,.88,0],
      [.34,0,.513,.88,1],[.39,0,1.38,.88,1],[.49,-2.05,1.32,1.09,1],[1,-2.05,1.32,1.09,1]
    ];
    const transfer=[
      [0,2.05,1.32,1.09,1],[.14,2.05,1.32,1.09,1],[.22,2.05,.523,1.09,1],
      [.25,2.05,.523,1.09,0],[.34,2.05,1.35,1.09,0],[.425,2,1.35,1.09,0],
      [.545,0,1.4,.88,0],[.615,0,.807,.88,0],[.65,0,.807,.88,1],
      [.71,0,1.44,.88,1],[.83,2.05,1.32,1.09,1],[1,2.05,1.32,1.09,1]
    ];
    const p=new THREE.Vector3(),q=new THREE.Vector3();
    function move(path,t,point,pose){
      const i=Math.max(1,path.findIndex(a=>a[0]>=t)),a=path[i-1],b=path[i];
      const k=smooth((t-a[0])/(b[0]-a[0])),mix=j=>a[j]+(b[j]-a[j])*k;
      point.set(mix(1),mix(2),mix(3));pose(point,mix(4));
    }
    function drawPose(t){
      const stop=.845;
      move(steps,t,p,left);move(transfer,t,q,right);
      const ramp=(a,b)=>smooth(THREE.MathUtils.clamp((t-a)/(b-a),0,1));
      // A full magazine fits behind the end cover even before the belt advances.
      const spacing=1.135;
      const feed=ramp(.72,.93)*spacing;
      magazines.forEach((g,i)=>g.position.set((i<2?-1:1)*(2.05+(1+i%2)*spacing-feed),.24,1.09));
      const belt=.88-2.67*ramp(.85,1);
      if(t<.1)base.position.set(-2.05,.24,1.09);
      else if(t<.315)base.position.copy(p).y-=.2;
      else base.position.set(0,.313,belt);
      if(t<.25)bushing.position.set(2.05,.24,1.09);
      else if(t<.615)bushing.position.copy(q).y-=.283;
      else bushing.position.set(0,.524,belt);
      sweep.visible=t>.733&&t<stop;sweep.position.z=.58+.6*ramp(.733,stop);sweep.position.y=.956;
      indicator.color.set(t>=stop?'#00ce96':'#337eff');
      const phase=t<.14?'pick':t<.34?'place':t<.43?'clear':t<.65?'fit':t<.733?'retract':t<stop?'scan':'release';
      if(host.dataset.phase!==phase)host.dataset.phase=phase;
      host.style.setProperty('--cycle-progress',(100*t).toFixed(2)+'%');
    }
    return drawPose;
  }
  const drawPose = isHero ? motionStudy() : pitchScene();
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
  if (isHero) {
    floor.scale.set(.195,.356,1);
    floor.position.set(-3.99,-.271,-1.23);
    const second=floor.clone();
    second.position.x=3.99;
    scene.add(floor,second);
  } else {
    floor.position.y = -.575;
    scene.add(floor);
  }
  let elapsed=0,last=0,request=0,visible=false,paused=false,lost=false,disposed=false;
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6Z"/></svg>';
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h3v12H7zm7 0h3v12h-3z"/></svg>';
  function render() {if(!lost&&!disposed){cameraPose();renderer.render(scene,camera);}}
  function running() {return visible&&!paused&&!document.hidden&&!motionReduced&&!printing&&!lost&&!disposed;}
  function tick(time) {
    request=0;if(!running())return;
    if(compact&&last&&time-last<1000/30){request=requestAnimationFrame(tick);return;}
    if(last)elapsed+=Math.min(time-last,80);last=time;
    drawPose((start+elapsed/duration)%1);
    render();request=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);request=0;last=0;
    play.disabled=motionReduced||lost;
    play.setAttribute('aria-pressed',String(!paused&&!motionReduced&&!lost));
    play.setAttribute('aria-label',lost?'3D animation unavailable':motionReduced?'Animation disabled by reduced motion preference':paused?'Play workcell animation':'Pause workcell animation');
    play.innerHTML=paused||motionReduced||lost?playIcon:pauseIcon;
    host.classList.toggle('motion-running',running());host.closest('.hero')?.classList.toggle('motion-paused',!running());
    if(motionReduced) {elapsed=0;drawPose(isHero ? start : .545);}
    render();if(running())request=requestAnimationFrame(tick);
  }
  function resize() {
    const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    camera.updateProjectionMatrix();
    render();
  }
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
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.02});visibility.observe(host);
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
}
