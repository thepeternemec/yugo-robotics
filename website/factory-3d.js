/* Original industrial workcell. Geometry and timing are illustrative, not robot telemetry. */
import * as THREE from './assets/three.module.min.js';

const host = document.querySelector('[data-factory-scene]');
if (host) {
  try { initializeFactory(host); }
  catch (error) {
    host.dataset.render = 'fallback';
    console.warn('The 3D workcell is unavailable; showing the static illustration.', error);
  }
}

function initializeFactory(host) {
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
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 60);
  const darkStudio = host.hasAttribute('data-dark-studio');
  const target = new THREE.Vector3(0, inWorkflow || darkStudio ? .14 : .5, .1);
  let azimuth = -.52, elevation = .43, distance = 10.8;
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
  scene.environmentIntensity = .7;
  scene.add(new THREE.HemisphereLight('#ffffff', '#888888', 1.1));
  const key = new THREE.DirectionalLight('#ffffff', 3.0);
  key.position.set(-3,7,5); key.castShadow = true;
  key.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048);
  Object.assign(key.shadow.camera, {left:-5,right:5,top:5,bottom:-5,near:.5,far:18});
  key.shadow.normalBias = .025; key.shadow.bias = -.00015; key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffffff', 2); rim.position.set(4,4,-5); scene.add(rim);

  const material = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({color,metalness,roughness});
  const M = {
    shell:material('#c8c8c6',.55,.29), secondary:material('#626462',.65,.3),
    steel:material('#b9bcbb',.88,.23), edge:material('#777b7b',.8,.3),
    dark:material('#202323',.4,.38), rubber:material('#171919',.05,.83),
    white:material('#e4e4e0',.2,.45), floor:material('#bfc0bb',.15,.79),
    black:material('#292c2c',.2,.6), part:material('#4c5050',.85,.25)
  };
  // Cool studio lighting for the Technology hero. The workcell geometry is shared.
  if (darkStudio) {
    scene.environmentIntensity = .48;
    key.color.set('#e5efff');
    rim.color.set('#537bff');
    rim.intensity = 6;
    const bounce = new THREE.DirectionalLight('#547fff', 1.7);
    bounce.position.set(-4, 1, -3);
    scene.add(bounce);
    M.shell.color.set('#e6ecff');
    M.secondary.color.set('#a0b7f5');
    M.floor.color.set('#101934');
    M.floor.metalness = .5;
    M.white.color.set('#3350cc');
    M.part.color.set('#315aff');
    M.part.emissive.set('#143bea');
    M.edge.color.set('#46547a');
    M.dark.color.set('#0c1123');
  } else if (inWorkflow) {
    // White studio with brushed silver arms and a distinct workpiece.
    scene.environmentIntensity = .56;
    key.position.set(-4, 8, 3);
    key.intensity = 2.65;
    key.shadow.normalBias = .012;
    rim.color.set('#c5d8ff');
    rim.intensity = 3.4;
    M.shell.color.set('#dce2ed');
    M.shell.roughness = .36;
    M.secondary.color.set('#67758c');
    M.dark.color.set('#182134');
    M.edge.color.set('#79879e');
    M.white.color.set('#eef2fa');
    M.floor.color.set('#d5dce7');
    M.part.color.set('#284dff');
    M.part.metalness = .36;
  }
  // Shared graphite housings and illuminated collars on both Yugo arms.
  const collar = new THREE.MeshBasicMaterial({color:'#259bff'});
  const boxGeo = new THREE.BoxGeometry(1,1,1);
  const cylinderGeo = new THREE.CylinderGeometry(1,1,1,40);
  const boltGeo = new THREE.CylinderGeometry(1,1,1,6);
  function mesh(geometry, mat, parent, x=0,y=0,z=0) {
    const object = new THREE.Mesh(geometry,mat); object.position.set(x,y,z);
    object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
  }
  function box(parent, x,y,z, w,h,d, mat) {
    const object=mesh(boxGeo,mat,parent,x,y,z); object.scale.set(w,h,d); return object;
  }
  function cylinder(parent,x,y,z,r,h,mat,axis='y',r2=r) {
    const geometry=r2===r ? cylinderGeo : new THREE.CylinderGeometry(r,r2,1,40);
    const object=mesh(geometry,mat,parent,x,y,z); object.scale.set(r2===r?r:1,h,r2===r?r:1);
    if(axis==='z')object.rotation.x=Math.PI/2;
    if(axis==='x')object.rotation.z=Math.PI/2;
    return object;
  }
  function group(parent,x=0,y=0,z=0) {const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function bolts(parent, x,y,z, radius, count=6, size=.025, axis='z') {
    const geometry=boltGeo;
    const instances=new THREE.InstancedMesh(geometry,M.dark,count);
    const dummy=new THREE.Object3D();
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2;
      dummy.position.set(x+Math.cos(a)*radius, y+Math.sin(a)*radius,z);
      dummy.rotation.set(Math.PI/2,0,0);
      if(axis==='y'){dummy.position.set(x+Math.cos(a)*radius,y,z+Math.sin(a)*radius);dummy.rotation.set(0,0,0);}
      dummy.scale.set(size,.012,size);dummy.updateMatrix();instances.setMatrixAt(i,dummy.matrix);
    }
    parent.add(instances);return instances;
  }
  function cable(parent, points, radius=.027, mat=M.rubber) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(curve,28,radius,8,false),mat,parent);
  }
  function label(parent,text,w,h,x,y,z,rotation=[0,0,0],dark=false) {
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=dark?'#232626':'#dadbd7';ctx.fillRect(0,0,512,128);
    ctx.fillStyle=dark?'#e8e8e4':'#303333';ctx.font='500 38px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64);
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
    const object=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map,roughness:.6}),parent,x,y,z);
    object.rotation.set(...rotation);object.castShadow=false;return object;
  }
  function castLink(parent,length,thickness,depth,mat) {
    // Beveled, tapered casting: not a rectangular stick or a sphere-and-cylinder toy arm.
    const shape=new THREE.Shape();
    shape.moveTo(-.1,-thickness*.4);shape.lineTo(.15,-thickness*.52);
    shape.lineTo(length*.67,-thickness*.34);shape.lineTo(length+.04,-thickness*.23);
    shape.quadraticCurveTo(length+.16,0,length+.04,thickness*.23);
    shape.lineTo(length*.65,thickness*.36);shape.lineTo(.14,thickness*.52);
    shape.lineTo(-.1,thickness*.4);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.045,bevelThickness:.045,curveSegments:10});
    geometry.translate(0,0,-depth/2);
    const casting=mesh(geometry,mat,parent);
    // Side inspection panel, seam, identification plate, and external service conduit.
    box(parent,length*.47,0,depth/2+.048,length*.55,thickness*.41,.022,mat);
    box(parent,length*.47,-thickness*.23,depth/2+.065,length*.49,.012,.012,M.edge);
    for(const x of [length*.22,length*.7])for(const y of [-thickness*.15,thickness*.15]) {
      const b=mesh(boltGeo,M.dark,parent,x,y,depth/2+.071);b.scale.set(.018,.012,.018);b.rotation.x=Math.PI/2;
    }
    cable(parent,[[.03,thickness*.5,-depth*.63],[length*.3,thickness*.56,-depth*.7],[length*.72,thickness*.4,-depth*.7],[length-.02,thickness*.28,-depth*.63]],.035);
    for(const t of [.3,.65])box(parent,length*t,thickness*(.58-t*.35),-depth*.7,.045,.09,.1,M.edge);
    return casting;
  }
  function joint(parent,x,y,radius,depth,mat) {
    cylinder(parent,x,y,0,radius,depth,mat,'z');
    cylinder(parent,x,y,depth/2+.018,radius*.84,.045,M.rubber,'z');
    cylinder(parent,x,y,depth/2+.05,radius*.72,.065,M.dark,'z');
    cylinder(parent,x,y,depth/2+.092,radius*.47,.028,M.dark,'z');
    cylinder(parent,x,y,depth/2+.11,radius*.26,.022,M.dark,'z');
    bolts(parent,x,y,depth/2+.092,radius*.59,8,.023);
    cylinder(parent,x,y,-depth/2-.1,radius*.73,.23,M.dark,'z');
    cylinder(parent,x,y,-depth/2-.225,radius*.6,.035,M.dark,'z');
  }

  // Raised production-cell deck, expansion joints, base plates and fasteners.
  box(scene,0,-.13,0,6.2,.26,4.7,M.floor);
  box(scene,0,-.28,0,6.06,.08,4.56,M.dark);
  const ground=mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.12}),scene,0,-.33,0);ground.rotation.x=-Math.PI/2;
  const grid=new THREE.GridHelper(6,12,darkStudio ? '#688fff' : '#a0a39e',darkStudio ? '#4665c2' : '#b0b2ac');grid.position.y=.004;grid.scale.z=.76;grid.material.transparent=true;grid.material.opacity=.4;scene.add(grid);
  for(const z of [-2.17,2.17])box(scene,0,.012,z,5.88,.018,.055,M.white);
  for(const x of [-2.92,2.92])box(scene,x,.012,0,.055,.018,4.36,M.white);
  // Restrained black/white floor caution strip, not a live safety system.
  for(let i=0;i<20;i++) {
    const stripe=box(scene,-2.64+i*.28,.022,2.13,.12,.001,.12,M.black);stripe.rotation.y=-.45;stripe.castShadow=false;
  }
  label(scene,'Y U G O   /   CELL 01',1.75,.2,-1.55,-.12,2.356,[0,0,0],true);

  function robot(x,z,scale,shell,name) {
    const base=group(scene,x,0,z);base.scale.setScalar(scale);
    box(base,0,.055,0,.85,.11,.8,M.dark);
    for(const bx of [-.32,.32])for(const bz of [-.29,.29]) {
      cylinder(base,bx,.125,bz,.058,.018,M.steel);
      const b=mesh(boltGeo,M.dark,base,bx,.14,bz);b.scale.set(.036,.025,.036);
    }
    cylinder(base,0,.26,0,.29,.34,M.dark,'y',.35);
    cylinder(base,0,.44,0,.31,.07,M.rubber);
    cylinder(base,0,.49,0,.305,.045,M.dark);
    cylinder(base,0,.47,0,.312,.019,collar);
    const waist=group(base,0,.52,0);
    cylinder(waist,0,.08,0,.27,.16,shell);
    box(waist,-.1,.22,0,.32,.39,.45,shell);
    box(waist,-.23,.25,-.28,.2,.3,.15,M.dark);
    const shoulder=group(waist,0,.34,0);
    joint(shoulder,0,0,.28,.49,shell);
    const upper=group(shoulder);castLink(upper,1.45,.39,.33,shell);
    label(upper,name,.62,.12,.66,.02,.225);
    const elbow=group(upper,1.45,0,0);joint(elbow,0,0,.235,.4,shell);
    const lower=group(elbow);castLink(lower,1.32,.28,.25,shell);
    label(lower,'6 AXIS',.28,.07,.62,0,.19,[0,0,0],true);
    const wrist=group(lower,1.32,0,0);joint(wrist,0,0,.15,.26,shell);
    const tool=group(wrist);
    cylinder(tool,0,-.13,0,.12,.19,M.dark);
    cylinder(tool,0,-.157,0,.123,.018,collar);
    cylinder(tool,0,-.23,0,.13,.045,M.dark);
    bolts(tool,0,-.256,0,.09,6,.016,'y');
    box(tool,0,-.29,0,.34,.095,.2,M.edge);
    box(tool,0,-.345,0,.25,.025,.16,M.dark);
    const left=group(tool,-.15,-.37,0),right=group(tool,.15,-.37,0);
    for(const [jaw,sign] of [[left,1],[right,-1]]) {
      box(jaw,0,-.06,0,.055,.19,.09,M.steel);box(jaw,.025*sign,-.148,0,.09,.045,.095,M.dark);
    }
    box(tool,-.19,-.23,.04,.07,.095,.1,M.dark);
    cable(tool,[[-.2,-.21,0],[-.24,-.05,-.08],[-.14,.12,-.15],[0,.1,-.18]],.018);
    cable(waist,[[-.29,-.05,-.1],[-.39,.1,-.18],[-.37,.38,-.35],[-.1,.5,-.36]],.045);
    const L1=1.45,L2=1.32;
    function pose(point,closed) {
      const dx=(point.x-x)/scale,dz=(point.z-z)/scale,dy=point.y/scale-.86;
      const radial=Math.hypot(dx,dz);
      const d=Math.min(Math.hypot(radial,dy),L1+L2-.001);
      const a=Math.atan2(dy,radial)+Math.acos(THREE.MathUtils.clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1));
      const b=-Math.acos(THREE.MathUtils.clamp((d*d-L1*L1-L2*L2)/(2*L1*L2),-1,1));
      waist.rotation.y=-Math.atan2(dz,dx);upper.rotation.z=a;lower.rotation.z=b;
      // Wrist compensation keeps the gripper and workpiece aligned with the fixture in world space.
      tool.rotation.set(0,-waist.rotation.y,-a-b,'ZYX');
      left.position.x=-.15+closed*.024;right.position.x=.15-closed*.024;
    }
    return {base,pose,tool};
  }
  const primary=robot(-1.35,-.25,1,M.shell,'YUGO / 06');
  const secondary=robot(1.65,-1.10,.78,M.shell,'YUGO / 02');

  // Roller conveyor, with machined end caps, drive motor and bolted support frame.
  const conveyor=group(scene,-.45,0,1.35);
  for(const x of [-1.05,1.05])for(const z of [-.29,.29]) {
    box(conveyor,x,.37,z,.075,.7,.075,M.edge);box(conveyor,x,.04,z,.19,.035,.18,M.dark);
  }
  for(const z of [-.36,.36]) {
    box(conveyor,0,.7,z,2.65,.17,.065,M.edge);
    box(conveyor,0,.8,z,2.68,.035,.045,M.steel);
    box(conveyor,0,.3,z,2.18,.055,.045,M.dark);
  }
  const rollers=new THREE.InstancedMesh(cylinderGeo,M.steel,22);
  const rollerDummy=new THREE.Object3D();
  for(let i=0;i<22;i++) {rollerDummy.position.set(-1.24+i*.118,.76,0);rollerDummy.rotation.x=Math.PI/2;rollerDummy.scale.set(.048,.68,.048);rollerDummy.updateMatrix();rollers.setMatrixAt(i,rollerDummy.matrix);}
  rollers.castShadow=true;rollers.receiveShadow=true;conveyor.add(rollers);
  cylinder(conveyor,-1.15,.61,.51,.1,.25,M.dark,'z');box(conveyor,-1.15,.62,.38,.15,.17,.12,M.edge);
  label(conveyor,'INFEED / 01',.63,.09,-.7,.7,.397,[0,0,0],true);
  for(const px of [-.9,.95]) {box(conveyor,px,.87,-.34,.07,.17,.08,M.dark);cylinder(conveyor,px,.9,-.285,.022,.025,M.steel,'z');}

  // Precision fixture table with a drilled metal top and two locating nests.
  const table=group(scene,1.05,0,.28);
  for(const x of [-.5,.5])for(const z of [-.52,.52]) {
    box(table,x,.43,z,.085,.82,.085,M.edge);cylinder(table,x,.04,z,.075,.06,M.rubber);
  }
  box(table,0,.42,0,1.05,.07,1.1,M.dark);
  box(table,0,.84,0,1.22,.11,1.32,M.steel);
  box(table,0,.91,0,1.04,.03,1.12,M.edge);
  const holes=new THREE.InstancedMesh(cylinderGeo,M.dark,48);const holeDummy=new THREE.Object3D();
  for(let i=0;i<48;i++){holeDummy.position.set(-.44+(i%6)*.176,.929,-.49+Math.floor(i/6)*.14);holeDummy.scale.set(.014,.003,.014);holeDummy.updateMatrix();holes.setMatrixAt(i,holeDummy.matrix);}table.add(holes);
  for(const z of [-.3,.3]) {
    box(table,0,.955,z,.43,.05,.36,M.dark);box(table,0,.984,z,.27,.01,.23,M.edge);
    for(const x of [-.18,.18])box(table,x,.997,z,.035,.06,.29,M.steel);
  }
  label(table,'FIXTURE / 02',.63,.09,0,.84,.667,[0,0,0],true);

  function part(parent,x,y,z) {
    const p=group(parent,x,y,z);
    box(p,0,0,0,.19,.13,.17,M.part);cylinder(p,0,.075,0,.055,.035,M.steel);
    cylinder(p,0,.096,0,.024,.008,M.dark);return p;
  }
  const source=part(scene,-.5,.89,1.35);
  part(conveyor,-.82,.89,0);part(conveyor,-1.11,.89,0);
  const carried=part(primary.tool,0,-.47,0);
  const placed=part(scene,1.05,1.055,.58);
  // Both arms share the front fixture: placement first, fastening only after clearance.
  secondary.tool.children.forEach(child=>{child.visible=false;});
  cylinder(secondary.tool,0,-.10,0,.135,.26,M.secondary);
  cylinder(secondary.tool,0,-.24,0,.10,.08,M.steel);
  const spindle=group(secondary.tool);
  cylinder(spindle,0,-.34,0,.055,.18,M.dark);
  cylinder(spindle,0,-.47,0,.038,.10,M.steel);
  box(spindle,.045,-.34,0,.02,.14,.025,M.white);
  const fastener=group(placed,0,.145,0);
  cylinder(fastener,0,-.055,0,.028,.13,M.steel);
  const head=mesh(boltGeo,M.steel,fastener);head.scale.set(.065,.04,.065);
  box(fastener,0,.022,0,.06,.003,.012,M.dark);
  box(fastener,0,.022,0,.012,.003,.06,M.dark);
  for(const item of [source,placed])item.traverse(node=>{if(node.material){node.material=node.material.clone();node.material.transparent=true;}});
  function fadePart(item,opacity) {
    item.visible=opacity>0;
    item.traverse(node=>{if(node.material){node.material.opacity=opacity;node.material.depthWrite=opacity>=1;}});
  }

  // Rear machine cabinet and a partial perimeter guard establish factory scale.
  const cabinet=group(scene,-1.92,0,-1.5);
  box(cabinet,0,.61,0,.72,1.16,.5,M.white);box(cabinet,0,.08,0,.67,.14,.45,M.dark);
  box(cabinet,0,.65,.256,.62,.94,.018,M.shell);
  box(cabinet,.22,.68,.28,.035,.17,.026,M.dark);
  for(let i=0;i<6;i++)box(cabinet,-.05,.28+i*.04,.274,.34,.012,.01,M.dark);
  box(cabinet,0,1.03,.277,.38,.17,.025,M.dark);
  label(cabinet,'LOCAL CONTROL',.36,.07,0,1.03,.292,[0,0,0],true);
  for(const x of [-2.7,-.9,.9,2.7]) {
    box(scene,x,.83,-2.04,.055,1.65,.055,M.edge);box(scene,x,.035,-2.04,.19,.05,.16,M.dark);
  }
  for(const y of [.25,1.55])box(scene,0,y,-2.04,5.4,.035,.04,M.edge);
  const fencePoints=[];
  for(let x=-2.65;x<2.7;x+=.14)fencePoints.push(x,.27,-2.04,x,1.53,-2.04);
  for(let y=.3;y<1.54;y+=.14)fencePoints.push(-2.67,y,-2.04,2.67,y,-2.04);
  const fenceGeometry=new THREE.BufferGeometry();fenceGeometry.setAttribute('position',new THREE.Float32BufferAttribute(fencePoints,3));
  scene.add(new THREE.LineSegments(fenceGeometry,new THREE.LineBasicMaterial({color:'#707573',transparent:true,opacity:.3})));
  cable(scene,[[-1.35,.04,-.6],[-1.5,.035,-.85],[-2,.035,-.95],[-1.95,.25,-1.4]],.035);

  // Batch static factory hardware by geometry/material; keep articulated links independent.
  scene.updateMatrixWorld(true);
  const dynamicRoots=new Set([primary.base,secondary.base,source,placed,fastener]);
  const batches=new Map();
  scene.traverse(node=>{
    if(!node.isMesh||node.isInstancedMesh||![boxGeo,cylinderGeo,boltGeo].includes(node.geometry))return;
    for(let ancestor=node;ancestor;ancestor=ancestor.parent)if(dynamicRoots.has(ancestor))return;
    const id=`${node.geometry.uuid}/${node.material.uuid}/${node.castShadow}`;
    if(!batches.has(id))batches.set(id,[]);batches.get(id).push(node);
  });
  batches.forEach(nodes=>{
    if(nodes.length<2)return;
    const batch=new THREE.InstancedMesh(nodes[0].geometry,nodes[0].material,nodes.length);
    nodes.forEach((node,index)=>{batch.setMatrixAt(index,node.matrixWorld);node.removeFromParent();});
    batch.castShadow=nodes[0].castShadow;batch.receiveShadow=true;scene.add(batch);
  });

  const smooth=t=>t*t*(3-2*t);
  const frames=[
    [0,-.5,1.68,1.35],[.09,-.5,1.36,1.35],[.13,-.5,1.36,1.35],
    [.22,-.5,1.92,1.35],[.36,1.05,1.88,.58],[.43,1.05,1.525,.58],
    [.49,1.05,1.525,.58],[.57,1.05,1.95,.58],[.66,-.5,1.9,1.35],[1,-.5,1.68,1.35]
  ];
  const fasteningFrames=[
    [0,1.55,1.9,-.15],[.61,1.55,1.9,-.15],[.70,1.05,2,.58],
    [.76,1.05,1.6056,.58],[.89,1.05,1.5606,.58],
    [.94,1.05,2,.58],[1,1.55,1.9,-.15]
  ];
  function interpolate(path,t,out) {
    const index=Math.max(1,path.findIndex(f=>f[0]>=t));
    const a=path[index-1],b=path[index],p=smooth(THREE.MathUtils.clamp((t-a[0])/(b[0]-a[0]),0,1));
    return out.set(THREE.MathUtils.lerp(a[1],b[1],p),THREE.MathUtils.lerp(a[2],b[2],p),THREE.MathUtils.lerp(a[3],b[3],p));
  }
  const point=new THREE.Vector3(),secondaryPoint=new THREE.Vector3();
  function drawPose(t) {
    const holding=t>=.12&&t<.47;
    const close=t<.12?THREE.MathUtils.clamp((t-.09)/.03,0,1):t<.445?1:1-THREE.MathUtils.clamp((t-.445)/.025,0,1);
    primary.pose(interpolate(frames,t,point),close);
    const resetProgress=smooth(THREE.MathUtils.clamp((t-.95)/.05,0,1));
    fadePart(source,t<.12?1:resetProgress);carried.visible=holding;
    fadePart(placed,t>=.47?1-resetProgress:0);
    // Wait until the first arm has released and left, then engage that same part's bolt.
    secondary.pose(interpolate(fasteningFrames,t,secondaryPoint),1);
    const drive=smooth(THREE.MathUtils.clamp((t-.76)/.13,0,1));
    spindle.rotation.y=drive*Math.PI*16;
    fastener.rotation.y=drive*Math.PI*16;
    fastener.position.y=.145-.045*drive;
    const phase=t<.12?'pick':t<.47?'place':t<.61?'clear':t<.76?'engage':t<.89?'tighten':'return';
    host.dataset.phase=phase;
    host.style.setProperty('--cycle-progress',`${(t*100).toFixed(2)}%`);
    scene.updateMatrixWorld();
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
    drawPose((elapsed%2400)/2400);render();request=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);request=0;last=0;
    play.disabled=motionReduced||lost;
    play.setAttribute('aria-pressed',String(!paused&&!motionReduced&&!lost));
    play.setAttribute('aria-label',lost?'3D animation unavailable':motionReduced?'Animation disabled by reduced motion preference':paused?'Play workcell animation':'Pause workcell animation');
    play.innerHTML=paused||motionReduced||lost?playIcon:pauseIcon;
    host.classList.toggle('motion-running',running());host.closest('.hero')?.classList.toggle('motion-paused',!running());
    if(motionReduced) {elapsed=0;drawPose(0);}
    render();if(running())request=requestAnimationFrame(tick);
  }
  function resize() {
    const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    // Leave room for the workflow caption and rotation hint around the cell.
    distance = inWorkflow || darkStudio ? Math.max(10.1, 13.4 / camera.aspect) : Math.max(9.7, 11.6 / camera.aspect);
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
    event.preventDefault();if(event.key==='Home'){azimuth=-.52;elevation=.43;}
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
