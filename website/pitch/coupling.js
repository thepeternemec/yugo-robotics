/* Opening study for the investor deck. One scene unit is 100 mm. */
import * as THREE from '../assets/three.module.min.js';

const floor=-.27, belt=.16, lane=1.54, pitch=3.36, pickup=-.79;
const feederX=2.51, feederZ=-.03, feedStep=.95, feedHeight=.52;
const halfHeight=.34, rest=belt+halfHeight, spacing=1.03;
const seat=.395, travel=.56, lead=.28, tip=.04, tau=2*Math.PI;
const step = (t,a,b) => THREE.MathUtils.smootherstep(t,a,b);
const mix = THREE.MathUtils.lerp;

// The line advances one pitch per cycle. Part of that travel happens
// during fastening. The final index waits for both grippers to retract.
const clock = t => Math.min(1,t*1.1);
const index = t => (pitch+pickup)*step(t,.827,1);
const distance = t => -pickup*step(t,.137,.355)+index(t);

// The same frame drives both grips after seating. The screw is modelled from
// the underside of its washer, the socket from the centre of its body.
function sample(time, side, p) {
  const t=clock(time);
  const base = side<0;
  const down=base ? .055 : .105, grip=down+.033;
  const pick = step(t,grip,base ? .295 : .34);
  const approach = .5-.5*Math.cos(Math.PI*pick);
  const lift = Math.sin(Math.PI*pick);
  const engage = step(t,.345,.39);
  const tighten = step(t,.39,.61);
  const move = step(t,.635,.805);
  const carry = .5-.5*Math.cos(Math.PI*move);
  const swivel = mix(.14,0,carry);
  const x = mix(-.14,0,carry);
  const z = mix(-.36,lane,carry);
  const y = mix(.82,rest,carry)+.47*Math.sin(Math.PI*move);
  const dx = spacing*Math.cos(swivel), dz = -spacing*Math.sin(swivel);
  const clearance = .37*(1-engage) + travel*(1-tighten);
  const startAngle = base ? 0 : .45;
  const startX = base ? pickup : feederX, startZ = base ? lane : feederZ;
  const startY = base ? rest : feedHeight;
  const angle = mix(startAngle,swivel,approach);
  const partX = mix(startX,base ? x : x+dx,approach);
  const partZ = mix(startZ,base ? z : z+dz,approach) + (base ? .24 : -.27)*lift;
  const partY = mix(startY,base ? y : y+seat+clearance,approach) + (base ? 1.01 : .48)*lift;
  // A right-handed helix advances one lead per clockwise revolution.
  const roll = angle - (base ? 0 : tau*travel*tighten/lead);
  const open = 1-step(t,down,grip)+step(t,.811,.844);
  const retract = step(t,.844,.904);
  const reset = step(t,.878,1);
  const hover = base ? .81 : .93;
  const gripY = base ? .144 : .297;
  const reachY = hover*(1-step(t,base ? 0 : .025,down)) + .66*retract;
  const offset = base ? spacing : 0;
  p.toolX = mix(partX-offset*Math.cos(angle),startX-offset*Math.cos(startAngle),reset);
  p.toolZ = mix(partZ+offset*Math.sin(angle),startZ+offset*Math.sin(startAngle),reset);
  p.toolY = mix(partY+gripY+reachY,startY+gripY+hover,reset) + .21*Math.sin(Math.PI*reset);
  p.jaw = mix((base ? .31 : .33)-.00025,.394,open);
  p.roll = mix(roll,startAngle-(base ? 0 : tau*travel/lead),reset);

  p.x = partX+index(time);
  p.z = partZ;
  p.y = partY;
  p.angle = roll;
  return p;
}

// A time-indexed ribbon follows the tool centre. Sample it once so the
// fade follows the actual speed, including stops, without per-frame uploads.
function trail(layer, side) {
  const count = 384, points = [], indices = [], time = [], p = {};
  for (let i=0; i<=count; i++) {
    sample(i/count,side,p);
    // Trace the rotating pad while threading, then fade back to the centre.
    const r=side<0 ? 0 : .46*(step(clock(i/count),.31,.39)-step(clock(i/count),.61,.67));
    points.push(new THREE.Vector3(p.toolX+r*Math.sin(p.roll),p.toolY-.13,p.toolZ+r*Math.cos(p.roll)));
  }
  const positions=[], tangent=new THREE.Vector3(), normal=new THREE.Vector3();
  const view=new THREE.Vector3(-.07,.3,1);
  for(let i=0;i<=count;i++) {
    tangent.subVectors(points[Math.min(count,i+1)],points[Math.max(0,i-1)]);
    normal.crossVectors(tangent,view).normalize().multiplyScalar(.024);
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
    uniforms:{progress:{value:0}},
    vertexShader:`attribute float stamp; varying float pointTime;
      void main(){pointTime=stamp;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float pointTime; uniform float progress;
      void main(){
        float age=fract(progress-pointTime+1.);
        gl_FragColor=vec4(.13,.31,1.,1.-smoothstep(.035,.213,age));
      }`
  });
  layer.add(new THREE.Mesh(geo,ink));
  return ink.uniforms.progress;
}

// Bevel the edges and the actual bore, keeping the gripping flats planar.
function machined(shape,height,bevel=.018) {
  return new THREE.ExtrudeGeometry(shape,{
    depth:height-2*bevel, bevelThickness:bevel, bevelSize:bevel,
    bevelSegments:3, curveSegments:24
  }).translate(0,0,bevel-height/2).rotateX(-Math.PI/2);
}

function socket() {
  const s=new THREE.Shape();
  s.moveTo(-1.36,-.292);
  for(const [x,z] of [[.30,-.292],[.49,-.50],[1.40,-.50],[1.52,-.38],
    [1.52,.38],[1.40,.50],[.49,.50],[.30,.292],[-1.36,.292],[-1.47,.182],[-1.47,-.182]]) s.lineTo(x,z);
  s.closePath();
  const hole=new THREE.Path();
  hole.absarc(spacing,0,.259,0,tau,true);
  s.holes.push(hole);
  return machined(s,2*halfHeight);
}

// Sweep a trapezoidal thread along the stud. Its pitch also drives the wrist.
function thread() {
  const positions=[], indices=[];
  const profile=[[-.067,.181],[-.015,.232],[.015,.232],[.067,.181]];
  for(let i=0;i<=112;i++) {
    const y=-travel+.067+i*(travel-.134)/112;
    const a=tau*y/lead;
    for(const [dy,r] of profile) positions.push(r*Math.cos(a),y+dy,-r*Math.sin(a));
    if(i===112) break;
    for(let k=i*4;k<i*4+3;k++) indices.push(k,k+4,k+1,k+1,k+4,k+5);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createCoupling({scene,group,mesh,material,left,right}) {
  const layer=group(scene);
  const graphite=material('#292d35',.57,.29), carbon=material('#14181e',.38,.29);
  const steel=material('#c5cbd5',.93,.235), gunmetal=material('#565d6a',.82,.31);

  const base=group(layer),bolt=group(layer);
  function lathe(parent,profile,finish,x=0) {
    const shape=profile.map(([r,y])=>new THREE.Vector2(r,y));
    mesh(parent,new THREE.LatheGeometry(shape,48),finish,x);
  }
  mesh(base,socket(),graphite);
  lathe(base,[[.241,.34],[.393,.34],[.393,.374],[.373,seat],[.255,seat],[.241,.38],[.241,.34]],steel,spacing);
  for(const x of [-.49,.13]) {
    const cap=mesh(base,new THREE.CylinderGeometry(.062,.074,.012,16),gunmetal,x,.346);
    mesh(base,new THREE.CylinderGeometry(.032,.032,.003,6),carbon,x,cap.position.y+.007);
  }
  lathe(bolt,[[0,-travel-tip],[.136,-travel-tip],[.183,-travel],[.183,0],[0,0]],steel);
  mesh(bolt,thread(),steel);
  lathe(bolt,[[0,0],[.365,0],[.398,.022],[.398,.068],[.37,.088],[0,.088]],gunmetal);
  const hex=new THREE.Shape();
  for(let i=0;i<6;i++) {
    const a=i*tau/6, r=(.33-.018)/Math.cos(Math.PI/6);
    hex[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
  }
  hex.closePath();
  mesh(bolt,machined(hex,.47),graphite,0,.323);
  lathe(bolt,[[0,.558],[.239,.558],[.22,.575],[0,.575]],carbon);
  // A single index mark makes each revolution readable at slide scale.
  mesh(bolt,new THREE.BoxGeometry(.091,.009,.042),steel,.269,.563);
  mesh(bolt,new THREE.BoxGeometry(.062,.040,.006),steel,.06,.113,.330);

  // Combine repeated frame hardware and the roller bed into instanced draws.
  const frame=group(layer);
  const rail=material('#333841',.71,.32);
  const alloy=material('#b5bdc6',.81,.32);
  const blue=new THREE.MeshBasicMaterial({color:'#3c76ff'});
  const cube=new THREE.BoxGeometry(), cylinder=new THREE.CylinderGeometry(1,1,1,24);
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
  const span=10.36, radius=pitch/(4*tau);
  const count=37, gap=span/count;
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
  for(const x of [-3.34,0,3.34]) {
    block(x,-.047,lane+.87,.61,.126,.024,carbon);
    for(const offset of [-.141,0,.141]) {
      for(const tilt of [-1,1]) block(x+offset,-.047+tilt*.023,lane+.887,.086,.023,.014,blue).rotation.z=-tilt*.64;
    }
  }
  // The narrow feed rail supports each bolt by its washer.
  const feedMid=feederZ-feedStep;
  for(const sign of [-1,1]) {
    block(feederX+sign*.39,feedHeight-.065,feedMid,.25,.13,2.88,rail);
    block(feederX+sign*.365,feedHeight-.012,feedMid,.205,.024,2.89,alloy);
    for(const z of [feedMid-1.22,feedMid+1.22])
      block(feederX+sign*.39,(feedHeight-.13+floor)/2,z,.17,feedHeight-.13-floor,.24,carbon);
  }
  block(feederX,floor+.063,feedMid,1.04,.126,2.9,graphite);
  block(feederX,feedHeight-.185,feederZ+.42,1.02,.134,.112,graphite);
  block(feederX,feedHeight-.177,feederZ+.48,.53,.031,.009,blue);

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
  shadow(feederX,floor-.002,feedMid,1.49,3.67,.2);

  // The active pair never fades. Only stock crossing the far ends of
  // the illustrated line dissolves. Adjacent copies meet at the loop seam.
  function stock(withBase,withBolt) {
    const carrier=group(layer);
    if(withBase) carrier.add(base.clone());
    if(withBolt) {
      const fastener=bolt.clone();
      fastener.position.set(withBase?spacing:0,withBase?seat:0,0);
      fastener.rotation.y=withBase?0:.45;
      carrier.add(fastener);
    }
    const finishes=new Map();
    carrier.traverse(node=>{
      if(!node.isMesh)return;
      if(!finishes.has(node.material))finishes.set(node.material,node.material.clone());
      node.material=finishes.get(node.material);
    });
    const contact=withBase?shadow(0,belt+.002,lane,3.8,1.56,.36):null;
    return (x,z,opacity=1)=>{
      if(contact) {
        contact.position.x=x;
        contact.material.uniforms.opacity.value=.36*opacity;
      }
      carrier.position.set(x,withBase?rest:feedHeight,z);
      carrier.visible=opacity>0;
      if(!carrier.visible)return;
      for(const mat of finishes.values()) {
        if(mat.transparent!==(opacity<1)) {
          mat.transparent=opacity<1;
          mat.needsUpdate=true;
        }
        mat.opacity=opacity;
      }
    };
  }
  const entering=stock(true,false), waiting=stock(true,false), finished=stock(true,true);
  const queue=Array.from({length:3},()=>stock(false,true));
  const underPart=shadow(0,belt+.002,lane,3.8,1.56,.36);
  const halves=[-1,1].map(side=>{
    const body=side<0?base:bolt;
    const pose=side<0?left:right,progress=trail(layer,side),p={},tool=new THREE.Vector3();
    return time=>{
      sample(time,side,p);
      body.position.set(p.x,p.y,p.z);
      body.rotation.y=p.angle;
      if(side<0) {
        underPart.position.x=p.x;
        underPart.material.uniforms.opacity.value=.36*(1-step(p.y,rest,rest+.22));
      }
      tool.set(p.toolX,p.toolY,p.toolZ);
      pose(tool,(p.jaw-.24)/.154,Math.PI/2+p.roll);
      progress.value=time;
    };
  });
  return {layer,draw(time){
    const t=clock(time),advance=distance(time);
    const origin=pickup+advance;
    const raw=origin-pitch;
    const output=origin+pitch;
    waiting(raw,lane,step(raw,-4.85,-4.15));
    entering(raw-pitch,lane,step(raw-pitch,-4.85,-4.15));
    finished(output,lane,1-step(output,3.61,4.65));
    const feed=step(t,.39,.723);
    queue.forEach((put,i)=>put(feederX,feederZ-(i+1-feed)*feedStep,i===2?feed:1));
    spin.makeRotationZ(-advance/radius);
    for(let i=0;i<count;i++) {
      spin.setPosition(gap*(i-(count-1)/2),axle,lane);
      rollers.setMatrixAt(i,spin);
    }
    rollers.instanceMatrix.needsUpdate=true;
    for(const move of halves)move(time);
    return t<.138?'grasp':t<.39?'align':t<.635?'tighten':t<.805?'carry':t<.91?'place':'advance';
  }};
}
