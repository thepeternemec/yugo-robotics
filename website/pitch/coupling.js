/* Indexed assembly of an external-gear oil pump. Units are 100 mm.
   All dimensions and cycle times are illustrative. */
import * as THREE from '../assets/three.module.min.js';

const floor=-.27, belt=.16, lane=1.36, pitch=2.80, station=pitch/2;
// Only the pump, locating hardware and contact coordinates scale. The
// rollers, wrist flanges and tray clamps stay at their installed positions.
const size=.8, deck=belt+.13, caseHeight=.47, top=deck+size*caseHeight;
const lid=.10, loose=.10, head=.082;
const magazineX=-1.93, magazineZ=-.76, magazineY=.55;
const step = (t,a,b) => THREE.MathUtils.smootherstep(t,a,b);
const mix = THREE.MathUtils.lerp, tau=2*Math.PI;
const bolts=[[-.78,-.32],[.78,.32],[.78,-.32],[-.78,.32]];
const screwStart=.035, interval=.175, turns=5;
const drive=(t,i)=>step((t-screwStart)/interval-i,.49,.765);
const advance=t=>pitch*step(t,.835,.995);

// The bead and the dispensing tip share this closed centreline. The two
// straight runs pull in at the casting waist, between the gear pockets.
const sealX=-3*station, nozzleX=-.315, nozzleDown=-.32, nozzleUp=.155;
// Short acceleration ramps keep the feed even through both lobes.
function sealProgress(t) {
  const u=THREE.MathUtils.clamp((t-.055)/.24,0,1), ramp=.1;
  const v=Math.min(u,1-u);
  const distance=(v<ramp ? v*v/(2*ramp) : v-ramp/2)/(1-ramp);
  return u<.5 ? distance : 1-distance;
}
function sealPath(f,p) {
  const radius=.448, half=Math.PI*radius/2;
  const d=Math.min(f,1-f)*(1.4+4*half);
  let x,z;
  if(d<half) {
    x=.35+radius*Math.cos(d/radius);
    z=radius*Math.sin(d/radius);
  } else if(d<half+.7) {
    x=.35-(d-half);
    z=radius-.052*(1-(x/.35)**2)**2;
  } else {
    const a=(d-half-.7)/radius;
    x=-.35-radius*Math.sin(a);
    z=radius*Math.cos(a);
  }
  p.x=x*size;
  p.z=(f<.5?z:-z)*size;
  return p;
}

const homeX=sealX+sealPath(0,{}).x-nozzleX;

// A retractable needle and vacuum cups share a wrist. Seal the incoming
// pump, then fit a cover to the pump sealed on the preceding index.
function coverPose(t,p) {
  sealPath(sealProgress(t),p);
  const sealY=top+.027-nozzleDown;
  const standby=1.37;
  const across=step(t,.525,.638), toRack=step(t,.331,.442);
  const x=mix(magazineX,-station,across), z=mix(magazineZ,lane,across);
  const raised=1.26;
  const y=magazineY+(raised-magazineY)*step(t,.474,.538)-
    (raised-top)*step(t,.638,.703);
  const retract=step(t,.717,.79);
  const back=step(t,.784,.97);
  const toPart=step(t,.437,.464);
  const height=standby+(sealY-standby)*(step(t,.012,.055)-step(t,.295,.345));
  const contact=y+lid*size;
  p.toolX=mix(mix(sealX+p.x-nozzleX,x,toRack),homeX,back);
  p.toolZ=mix(mix(lane+p.z,z,toRack),lane,back);
  p.toolY=mix(mix(height,contact,toPart),standby,retract);
  p.needle=mix(nozzleUp,nozzleDown,step(t,0,.042)-step(t,.307,.352));
  p.x=x+advance(t);
  p.z=z;
  p.y=y;
  return p;
}

// Each captive socket screw is already in its cover. Only the chuck and
// hex bit turn. The bit stays registered with the head during the feed.
function driverPose(t,p) {
  const standbyX=1.37, standbyZ=.48, safe=1.34;
  const u=(t-screwStart)/interval;
  const i=THREE.MathUtils.clamp(Math.floor(u),0,3), part=u-i;
  const [x,z]=bolts[i], last=bolts[i-1];
  const across=step(part,0,.305), leave=step(t,screwStart+4*interval,.829);
  p.toolX=mix(mix(last?station+size*last[0]:standbyX,station+size*x,across),standbyX,leave);
  p.toolZ=mix(mix(last?lane+size*last[1]:standbyZ,lane+size*z,across),standbyZ,leave);
  const feed=drive(t,i);
  const contact=top+size*(lid+loose+head-.036);
  p.toolY=safe-(safe-contact)*step(part,.305,.49)-size*loose*feed+
    (safe-contact+size*loose)*step(part,.765,1);
  p.spin=-tau*turns*feed;
  return p;
}

// A time-indexed ribbon follows the tool centre. Sample it once so the
// fade follows the actual speed, including stops, without per-frame uploads.
function trail(layer, side) {
  const count = 384, points = [], indices = [], time = [], p = {};
  for (let i=0; i<=count; i++) {
    if(side<0)coverPose(i/count,p);
    else driverPose(i/count,p);
    // Keep the travel trail away from the bead while the needle is down.
    points.push(new THREE.Vector3(p.toolX,p.toolY+.065,p.toolZ));
  }
  const positions=[], tangent=new THREE.Vector3(), normal=new THREE.Vector3();
  const view=new THREE.Vector3(-.07,.3,1);
  for(let i=0;i<=count;i++) {
    tangent.subVectors(points[Math.min(count,i+1)],points[Math.max(0,i-1)]);
    normal.crossVectors(tangent,view).normalize().multiplyScalar(.017);
    const a=points[i];
    for(const dir of [-1,1]) {
      positions.push(a.x+dir*normal.x,a.y+dir*normal.y,a.z+dir*normal.z);
      time.push(i/count);
    }
    const j=i*2;
    if(i<count) indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('stamp',new THREE.Float32BufferAttribute(time,1));
  geo.setIndex(indices);
  const ink=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{progress:{value:0},vacuum:{value:side<0?1:0}},
    vertexShader:`attribute float stamp; varying float pointTime;
      void main(){pointTime=stamp;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float pointTime; uniform float progress, vacuum;
      void main(){
        float age=fract(progress-pointTime+1.);
        float work=smoothstep(.01,.05,pointTime)*(1.-smoothstep(.295,.34,pointTime));
        gl_FragColor=vec4(.13,.31,1.,(1.-smoothstep(.015,.133,age))*(1.-vacuum*work));
      }`
  });
  layer.add(new THREE.Mesh(geo,ink));
  return ink.uniforms.progress;
}

// Bevel the edges and the actual bore, keeping the gripping flats planar.
function machined(shape,height,bevel=.018,segments=16) {
  return new THREE.ExtrudeGeometry(shape,{
    depth:height-2*bevel, bevelThickness:bevel, bevelSize:bevel,
    bevelSegments:2, curveSegments:segments
  }).translate(0,0,bevel-height/2).rotateX(-Math.PI/2);
}

const centers=[-.35,.35];
function bore(s,x,z,r) {
  const h=new THREE.Path();
  h.absarc(x,-z,r,0,tau,true);
  s.holes.push(h);
}

function outline(w,d,b) {
  const s=new THREE.Shape();
  s.moveTo(-w+b,-d);
  for(const [x,z] of [[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]]) s.lineTo(x,z);
  s.closePath();
  return s;
}

function flange() {
  const s=new THREE.Shape();
  // Mounting ears surround the fasteners. Relieve the casting at the waist.
  s.moveTo(-.936,-.32);
  s.quadraticCurveTo(-.936,-.49,-.766,-.49);
  s.lineTo(-.205,-.49);
  s.quadraticCurveTo(0,-.418,.205,-.49);
  s.lineTo(.766,-.49);
  s.quadraticCurveTo(.936,-.49,.936,-.32);
  s.lineTo(.936,.32);
  s.quadraticCurveTo(.936,.49,.766,.49);
  s.lineTo(.205,.49);
  s.quadraticCurveTo(0,.418,-.205,.49);
  s.lineTo(-.766,.49);
  s.quadraticCurveTo(-.936,.49,-.936,.32);
  s.closePath();
  for(const [x,z] of bolts) bore(s,x,z,.066);
  return s;
}

// One continuous figure-eight pocket for the two equal spur gears.
function casing() {
  const s=flange(), cavity=new THREE.Path();
  const r=.423, a=Math.acos(.35/r);
  cavity.absarc(-.35,0,r,-a,a,true);
  cavity.absarc(.35,0,r,Math.PI-a,Math.PI+a,true);
  cavity.closePath();
  s.holes.push(cavity);
  return s;
}


// Complementary involute profiles on the two pump rotors.
function gear(i) {
  const teeth=14, moduleSize=.05, inner=.158, top=.144;
  const pitchRadius=teeth*moduleSize/2;
  const pressure=.40, baseRadius=pitchRadius*Math.cos(pressure);
  const root=pitchRadius-1.25*moduleSize, tipRadius=pitchRadius+moduleSize;
  const involute=a=>Math.tan(a)-a;
  const flank=r=>Math.PI/(2*teeth)+involute(pressure)-
    involute(Math.acos(Math.min(1,baseRadius/r)))-.004/pitchRadius;
  const contour=[];
  for(let n=0;n<teeth;n++) {
    const center=tau*n/teeth+(i ? Math.PI/teeth : 0);
    for(const dir of [-1,1]) {
      for(let j=0;j<=4;j++) {
        const k=dir<0?j:4-j;
        const r=k===0?root:mix(baseRadius,tipRadius,(k-1)/3);
        contour.push([center+dir*flank(r),r]);
      }
    }
  }
  const positions=[], colors=[], indices=[], count=contour.length;
  const low=-.16;
  // Radial chamfers catch the studio strip lights on the tips of the teeth.
  const rings=[[low,inner],[low,-.009],[low+.018,0],[-.012,0],
    [top*.5,0],[top-.018,0],[top,-.009],[top,inner]];
  for(let row=0;row<rings.length;row++) {
    const [y,edge]=rings[row];
    for(let i=0;i<count;i++) {
      const [a,r]=contour[i], angle=a;
      const radius=edge>0?edge:r+edge;
      positions.push(radius*Math.cos(angle),y,-radius*Math.sin(angle));
      const v=edge>0 ? .54 : mix(.34,1,(r-root)/(tipRadius-root));
      colors.push(v,v,v);
      const next=(row+1)%rings.length, j=(i+1)%count;
      const a0=row*count+i, a1=row*count+j, b0=next*count+i,b1=next*count+j;
      indices.push(a0,a1,b0,a1,b1,b0);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  // Keep the bevel normals separate from the machined faces.
  const flat=geo.toNonIndexed();
  flat.computeVertexNormals();
  geo.dispose();
  return flat;
}

export function createCoupling({scene,group,mesh,material,left,right}) {
  const layer=group(scene);
  const graphite=material('#292d35',.57,.29), carbon=material('#14181e',.38,.29);
  const steel=material('#c5cbd5',.93,.235), gunmetal=material('#565d6a',.82,.31);
  const aluminium=material('#939da9',.78,.32);
  const bronze=material('#c18d47',.86,.31);
  const blue=new THREE.MeshBasicMaterial({color:'#3c76ff'});
  const milled=material('#bcc8d2',.89,.26);
  milled.vertexColors=true;
  const cube=new THREE.BoxGeometry(), cylinder=new THREE.CylinderGeometry(1,1,1,24);
  function box(parent,x,y,z,w,h,d,m) {
    const o=mesh(parent,cube,m,x,y,z);
    o.scale.set(w,h,d);
    return o;
  }
  function round(parent,r,y0,y1,m,x=0,z=0) {
    const o=mesh(parent,cylinder,m,x,(y0+y1)/2,z);
    o.scale.set(r,y1-y0,r);
    return o;
  }
  function rim(parent,inner,outer,y,h,m,x=0,z=0) {
    const b=Math.min(.012,h*.22,(outer-inner)*.26);
    const section=[[inner,0],[outer,0],[outer,h-b],[outer-b,h],[inner+b,h],[inner,h-b],[inner,0]];
    const geo=new THREE.LatheGeometry(section.map(([r,u])=>new THREE.Vector2(r,u)),32);
    return mesh(parent,geo,m,x,y,z);
  }

  // Bake each rigid subassembly once per finish. All the pallets can
  // then share those buffers, while individual screws still move.
  function bake(root) {
    const batches=new Map();
    root.updateMatrixWorld(true);
    root.traverse(node=>{
      if(!node.isMesh)return;
      const mat=node.material;
      if(!batches.has(mat))batches.set(mat,{position:[],normal:[],color:[]});
      const attrs=batches.get(mat);
      const geo=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
      geo.applyMatrix4(node.matrixWorld);
      for(const key of Object.keys(attrs)) {
        if(geo.attributes[key])for(const v of geo.attributes[key].array)attrs[key].push(v);
      }
      geo.dispose();
    });
    root.clear();
    for(const [mat,attrs] of batches) {
      const geometry=new THREE.BufferGeometry();
      for(const [key,values] of Object.entries(attrs)) {
        if(values.length)geometry.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
      }
      mesh(root,geometry,mat);
    }
  }

  // Pallet bottom is on the rollers. Locators engage the pump's flange,
  // leaving the cover and both sides of the screw pattern unobstructed.
  const tray=group(layer);
  mesh(tray,machined(outline(.961,.656,.077),.13,.013),graphite,0,belt+.065);
  for(const x of [-.867,.867]) for(const z of [-.54,.54])
    round(tray,.048,deck,deck+.013,steel,x,z);
  const pump=group(tray,0,deck);
  pump.scale.setScalar(size);
  for(const x of [-1.012,1.012]) {
    box(pump,x,.07,0,.108,.14,.53,gunmetal);
  }
  for(const z of [-.568,.568]) {
    for(const x of [-.60,.60]) box(pump,x,.075,z,.22,.15,.105,steel);
  }
  mesh(pump,machined(outline(.94,.49,.14),.12,.012),gunmetal,0,caseHeight-.41);
  mesh(pump,machined(casing(),.313,.012,10),gunmetal,0,caseHeight-.1935);
  mesh(pump,machined(casing(),.037,.005,10),steel,0,caseHeight-.0185);
  // A pair of opposing oil ports, with the bores facing the two rails.
  for(const side of [-1,1]) {
    const port=group(pump,0,caseHeight-.188,side*.46);
    port.rotation.x=side*Math.PI/2;
    for(const x of [-.715,-.53,.53,.715]) box(pump,x,caseHeight-.196,side*.506,.058,.263,.047,aluminium);
    round(port,.102,0,.011,carbon);
    rim(port,.082,.145,0,.102,aluminium);
    rim(port,.083,.119,.102,.018,steel);
  }
  for(const [i,x] of centers.entries()) {
    const rotor=group(pump,x,caseHeight-.183);
    mesh(rotor,gear(i),milled);
    round(rotor,.16,-.167,.126,gunmetal);
    rim(rotor,.077,.14,.126,.024,bronze);
    round(rotor,.073,.126,i===0 ? .407 : .153,steel);
  }

  const cover=group(layer);
  const plate=flange();
  bore(plate,centers[0],0,.102);
  mesh(cover,machined(plate,lid,.012,10),aluminium,0,lid/2);
  rim(cover,.091,.224,lid,.047,gunmetal,centers[0]);
  rim(cover,.09,.151,lid+.047,.022,bronze,centers[0]);
  round(cover,.211,lid,lid+.044,gunmetal,centers[1]);
  round(cover,.148,lid+.044,lid+.059,steel,centers[1]);
  // Screws are retained in through-holes, flush with the cover underside
  // until the spindle engages. Their tips enter matching holes in the case.
  const screw=group(layer);
  round(screw,.041,-.196,0,gunmetal);
  rim(screw,.037,.091,0,head,carbon);
  round(screw,.038,0,head-.04,graphite);
  box(screw,.061,head+.002,0,.03,.004,.014,steel);
  bake(tray);
  bake(cover);
  cover.scale.setScalar(size);
  bake(screw);
  const screws=bolts.map(()=>screw.clone());
  layer.remove(screw);
  for(const [i,[x,z]] of bolts.entries()) {
    cover.add(screws[i]);
    screws[i].name="captive screw";
    screws[i].position.set(x,lid+loose,z);
  }

  // Tool origins are measured from the wrist flanges.
  // Local y=0 is the contact plane, so tool changes also update IK reach.
  const cups=group(layer), driver=group(layer), chuck=group(driver);
  const vacuumLength=.91, driverLength=.98;
  round(cups,.223,.62,vacuumLength,carbon);
  round(cups,.23,.70,.758,steel);
  round(cups,.122,.355,.62,gunmetal);
  box(cups,0,.33,0,.226,.113,.647,graphite);
  for(const z of [-.25*size,.25*size]) {
    round(cups,.056,.106,.424,steel,0,z);
    round(cups,.083,.09,.174,gunmetal,0,z);
    round(cups,.112*size,0,.048,carbon,0,z);
    round(cups,.088*size,.048,.095,carbon,0,z);
  }
  // Guide bushing on the vacuum head, with a sliding metering cartridge.
  box(cups,-.173,.343,0,.33,.109,.133,graphite);
  round(cups,.098,.216,.426,gunmetal,nozzleX);
  round(cups,.101,.372,.398,blue,nozzleX);
  round(driver,.205,.80,driverLength,graphite);
  round(driver,.16,.454,.80,carbon);
  round(driver,.168,.723,.751,blue);
  round(driver,.171,.439,.503,gunmetal);
  round(chuck,.114,.263,.439,steel);
  round(chuck,.087,.206,.263,graphite);
  box(chuck,.111,.351,0,.012,.132,.033,carbon);
  mesh(chuck,new THREE.CylinderGeometry(.034*size,.034*size,.206,6),steel,0,.103);
  bake(cups);
  const needle=group(cups,nozzleX);
  round(needle,.072,.163,.634,steel);
  round(needle,.082,.14,.208,bronze);
  mesh(needle,new THREE.CylinderGeometry(.051,.017,.14,16),steel,0,.07);
  left.mount(cups,vacuumLength);
  right.mount(driver,driverLength);
  // Combine repeated frame hardware and the roller bed into instanced draws.
  const frame=group(layer);
  const rail=material('#333841',.71,.32);
  const alloy=material('#b5bdc6',.81,.32);
  function block(x,y,z,w,h,d,mat) {
    const o=mesh(frame,cube,mat,x,y,z);
    o.scale.set(w,h,d);
    return o;
  }
  function drum(x,y,z,r,h,mat) {
    const o=mesh(frame,cylinder,mat,x,y,z);
    o.scale.set(r,h,r);
    return o;
  }
  const span=10.72, radius=pitch/(3*tau);
  const count=35, gap=span/count;
  const axle=belt-radius;
  block(0,axle-.168,lane,span-.04,.04,1.47,carbon);
  for(const sign of [-1,1]) {
    const z=lane+sign*.794;
    block(0,axle-.032,z,span,.297,.124,rail);
    block(0,axle+.109,z,span,.026,.13,alloy);
    block(0,axle-.078,z+sign*.063,span,.035,.005,carbon);
    for(const x of [-4.54,0,4.54]) {
      block(x,floor+.066,z,.39,.132,.24,carbon);
      block(x,floor+.016,z,.48,.032,.33,rail);
    }
    for(let i=0;i<count;i++) {
      const x=gap*(i-(count-1)/2);
      drum(x,axle+.013,z+sign*.065,.028,.011,alloy).rotation.x=Math.PI/2;
    }
  }
  // Seamless rollers share one rotation. A brushed strip on each drum
  // lets the eye follow the stop and start of the line.
  const rollerGeo=new THREE.CylinderGeometry(radius,radius,1.46,32);
  rollerGeo.rotateX(Math.PI/2);
  const finish=material('#939ba5',.89,.38);
  finish.vertexColors=true;
  const colors=[];
  for(let i=0;i<rollerGeo.attributes.position.count;i++) {
    const tone=i<66 && i%33===17 ? .48 : 1;
    colors.push(tone,tone,tone);
  }
  rollerGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const rollers=new THREE.InstancedMesh(rollerGeo,finish,count);
  rollers.receiveShadow=rollers.castShadow=true;
  const spin=new THREE.Matrix4();
  layer.add(rollers);
  for(const x of [-pitch,0,pitch]) {
    block(x,-.047,lane+.87,.61,.126,.024,carbon);
    for(const offset of [-.141,0,.141]) {
      for(const tilt of [-1,1]) block(x+offset,-.047+tilt*.023,lane+.887,.086,.023,.014,blue).rotation.z=-tilt*.64;
    }
  }
  // A short magazine feeds the next light cover while the tooling is clear.
  const feedPitch=1.27*size;
  const mid=magazineZ-feedPitch/2;
  block(magazineX,magazineY-.065,mid,2.025*size,.13,2.53*size,rail);
  for(const sign of [-1,1]) {
    const x=magazineX+sign*.99*size;
    block(x,magazineY+.022,mid,.057,.044,2.53*size,alloy);
    for(const z of [mid-1.08*size,mid+1.08*size]) {
      block(x,(floor+magazineY-.13)/2,z,.138,magazineY-.13-floor,.175,carbon);
    }
  }
  block(magazineX,floor+.054,mid,2.10*size,.108,2.55*size,graphite);
  block(magazineX,magazineY-.054,magazineZ+.64*size,.55,.033,.016,blue);
  const clamps=[];
  for(const x of [sealX,-station,station]) for(const sign of [-1,1]) {
    const clamp=group(layer,x,0,lane);
    block(x,belt-.018,lane+sign*.821,.47,.105,.211,gunmetal);
    box(clamp,0,belt+.109,0,.406,.15,.092,graphite);
    box(clamp,0,belt+.19,0,.406,.064,.186,gunmetal);
    box(clamp,0,belt+.227,0,.215,.012,.049,blue);
    clamps.push({clamp,sign});
  }
  const batches=new Map();
  frame.children.forEach(node=>{
    const key=node.geometry.uuid+node.material.uuid;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(node);
  });
  for (const nodes of batches.values()) {
    const batch=new THREE.InstancedMesh(nodes[0].geometry,nodes[0].material,nodes.length);
    nodes.forEach((node,i)=>{node.updateMatrix();batch.setMatrixAt(i,node.matrix);});
    batch.castShadow=batch.receiveShadow=true;
    layer.add(batch);
  }
  layer.remove(frame);
  const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function shadow(x,y,z,w,d,opacity) {
    const o=new THREE.Mesh(plane,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:opacity}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float opacity;
        void main(){vec2 d=max(abs(v-.5)-vec2(.38,.25),0.);
          gl_FragColor=vec4(.02,.025,.05,opacity*exp(-240.*dot(d,d)));}`
    }));
    o.position.set(x,y,z);
    o.scale.set(w,1,d);
    layer.add(o);
    return o;
  }
  shadow(0,floor-.002,lane,11.7,2.60,.20);
  shadow(magazineX,floor-.002,mid,2.71*size,3.37*size,.19);

  // The covers leaving the first station arrive at the second station
  // with all four screws loose. Only the end pallets fade at the crop.
  function fadeAtEdge(node) {
    const mats=new Map();
    node.traverse(o=>{
      if(!o.isMesh)return;
      if(!mats.has(o.material)) mats.set(o.material,o.material.clone());
      o.material=mats.get(o.material);
    });
    return alpha=>{
      node.visible=alpha>0;
      for(const finish of mats.values()) {
        if(finish.transparent!==(alpha<1)) {
          finish.transparent=alpha<1;
          finish.needsUpdate=true;
        }
        finish.opacity=alpha;
      }
    };
  }
  const coverAt=(parent,closed)=>{
    const part=cover.clone();
    parent.add(part);
    part.position.y=top;
    const heads=part.children.filter(node=>node.name==="captive screw");
    if(closed) for(const h of heads) h.position.y=lid;
    return heads;
  };
  // An indexed draw range grows a real tube behind the tip. It stays
  // with the pallet until the cover makes contact at the next station.
  const path=new THREE.Curve(), pathPoint={};
  path.getPoint=path.getPointAt=(f,v=new THREE.Vector3())=>{
    sealPath(f,pathPoint);
    return v.set(pathPoint.x,top+.011,pathPoint.z);
  };
  const slices=192;
  const bead=new THREE.TubeGeometry(path,slices,.0155,8,true);
  const gasketInk=new THREE.MeshBasicMaterial({color:'#1352ff',toneMapped:false});
  const pallets=[-2,-1,0,1,2].map(n=>{
    const pallet=tray.clone();
    layer.add(pallet);
    const wet=n===-1?mesh(pallet,bead,gasketInk):null;
    const sealed=n===0?mesh(pallet,bead.clone(),gasketInk):null;
    if(n>=2) coverAt(pallet,true);
    const heads=n===1 ? coverAt(pallet,false) : null;
    const contact=shadow(0,belt+.002,lane,2.32,1.8,.34);
    const edge=Math.abs(n)===2?fadeAtEdge(pallet):null;
    return (t,offset)=>{
      const x=(n-.5)*pitch+offset;
      pallet.position.set(x,0,lane);
      if(wet) {
        const drawn=Math.floor(slices*sealProgress(t));
        wet.visible=drawn>0;
        bead.setDrawRange(0,drawn*8*6);
      }
      if(sealed) {
        sealed.scale.y=1-step(t,.691,.703);
        sealed.position.y=top*(1-sealed.scale.y);
        sealed.visible=t<.703;
      }
      if(heads) heads.forEach((head,i)=>{
        const f=drive(t,i);
        head.position.y=lid+loose*(1-f);
        head.rotation.y=-tau*turns*f;
      });
      const alpha=1-step(Math.abs(x),4.25,5.4);
      if(edge) edge(alpha);
      contact.position.x=x;
      contact.material.uniforms.opacity.value=.34*alpha;
    };
  });
  layer.remove(tray);
  const next=cover.clone();
  layer.add(next);
  const reload=fadeAtEdge(next);
  const traceL=trail(layer,-1), traceR=trail(layer,1);
  const held={}, tool={}, tip=new THREE.Vector3();
  return {layer,draw(t){
    const shift=advance(t);
    for(const update of pallets)update(t,shift);
    const lock=step(t,.002,.033)-step(t,.792,.831);
    for(const {clamp,sign} of clamps) {
      clamp.position.z=lane+sign*mix(.83,.715,lock);
      clamp.position.y=-.028*(step(t,.033,.048)-step(t,.77,.792));
    }
    const supply=step(t,.643,.826);
    next.position.set(magazineX,magazineY,magazineZ-(1-supply)*feedPitch);
    reload(step(supply,0,.30));
    spin.makeRotationZ(-shift/radius);
    for(let i=0;i<count;i++) {
      spin.setPosition(gap*(i-(count-1)/2),axle,lane);
      rollers.setMatrixAt(i,spin);
    }
    rollers.instanceMatrix.needsUpdate=true;
    coverPose(t,held);
    cover.position.set(held.x,held.y,held.z);
    needle.position.y=held.needle;
    driverPose(t,tool);
    chuck.rotation.y=tool.spin;
    left(tip.set(held.toolX,held.toolY,held.toolZ),0);
    right(tip.set(tool.toolX,tool.toolY,tool.toolZ),0);
    traceL.value=traceR.value=t;
    return t<.295?'seal':t<.474?'pickup':t<.638?'transfer':t<.717?'seat':t<.835?'clear':'advance';
  }};
}
