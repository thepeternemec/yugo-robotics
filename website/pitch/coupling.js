/* Opening study for the investor deck. One scene unit is 100 mm. */
import * as THREE from '../assets/three.module.min.js';

const floor=-.27, halfHeight=.34, rest=floor+halfHeight, spacing=1.03;
const seat=.395, travel=.56, lead=.28, tip=.04, tau=2*Math.PI;
const step = (t,a,b) => THREE.MathUtils.smootherstep(t,a,b);
const mix = THREE.MathUtils.lerp;

// The same frame drives both grips after seating. The screw is modelled from
// the underside of its washer, the socket from the centre of its body.
function sample(t, side, p) {
  const base = side<0;
  const down=base ? .055 : .105, grip=down+.033;
  const pick = step(t,grip,base ? .295 : .34);
  const approach = .5-.5*Math.cos(Math.PI*pick);
  const lift = Math.sin(Math.PI*pick);
  const engage = step(t,.345,.39);
  const tighten = step(t,.39,.61);
  const move = step(t,.635,.805);
  const carry = .5-.5*Math.cos(Math.PI*move);
  const swivel = mix(.085,-.30,carry);
  const x = mix(-.65,.68,carry);
  const z = mix(-.08,1.84,carry);
  const y = mix(.44,rest,carry)+.68*Math.sin(Math.PI*move);
  const dx = spacing*Math.cos(swivel), dz = -spacing*Math.sin(swivel);
  const clearance = .37*(1-engage) + travel*(1-tighten);
  const startAngle = base ? -.32 : .45;
  const startX = base ? -2.12 : 2.83, startZ = base ? 1.36 : 1.67;
  const startY = base ? rest : floor+travel+tip;
  const angle = mix(startAngle,swivel,approach);
  const partX = mix(startX,base ? x : x+dx,approach);
  const partZ = mix(startZ,base ? z : z+dz,approach) + (base ? .24 : -.27)*lift;
  const partY = mix(startY,base ? y : y+seat+clearance,approach) + (base ? .92 : .61)*lift;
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

  // The arms return empty. Dissolve between cycles only while both the
  // completed unit and the next pair of components rest on the ground.
  const fresh = t>=.932;
  p.x = fresh ? startX : partX;
  p.z = fresh ? startZ : partZ;
  p.y = fresh ? startY : partY;
  p.angle = fresh ? startAngle : roll;
  p.opacity = 1-step(t,.905,.932)+step(t,.932,.967);
  p.clearance = p.y-startY;
  return p;
}

// A time-indexed ribbon follows the tool centre. Sample it once so the
// fade follows the actual speed, including stops, without per-frame uploads.
function trail(layer, side) {
  const count = 384, points = [], indices = [], time = [], p = {};
  for (let i=0; i<=count; i++) {
    sample(i/count,side,p);
    // Trace the rotating pad while threading, then fade back to the centre.
    const r=side<0 ? 0 : .46*(step(i/count,.31,.39)-step(i/count,.61,.67));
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
  const finishes=[graphite,carbon,steel,gunmetal];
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

  const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const halves=[-1,1].map(side=>{
    const body=side<0?base:bolt;
    const shadow=new THREE.Mesh(plane,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float opacity;
        void main(){vec2 d=max(abs(v-.5)-vec2(.31,.22),0.);
          gl_FragColor=vec4(.02,.025,.05,opacity*exp(-75.*dot(d,d)));}`
    }));
    layer.add(shadow);
    const pose=side<0 ? left : right, progress=trail(layer,side), p={}, tool=new THREE.Vector3();
    return t=>{
      sample(t,side,p);
      body.position.set(p.x,p.y,p.z);
      body.rotation.y=shadow.rotation.y=p.angle;
      shadow.position.set(p.x,floor,p.z);
      const scale=1+p.clearance*.6;
      shadow.scale.set((side<0?3.70:.72)*scale,1,(side<0?1.26:.72)*scale);
      shadow.material.uniforms.opacity.value=.32*p.opacity/(1+5*p.clearance);
      tool.set(p.toolX,p.toolY,p.toolZ);
      pose(tool,(p.jaw-.24)/.154,Math.PI/2+p.roll);
      progress.value=t;
      return p.opacity;
    };
  });
  return {layer,draw(t){
    const opacity=halves[0](t);
    halves[1](t);
    for(const finish of finishes) {
      if (finish.transparent !== (opacity<1)) {
        finish.transparent=opacity<1;
        finish.needsUpdate=true;
      }
      finish.opacity=opacity;
    }
    return t<.138?'grasp':t<.39?'align':t<.635?'tighten':t<.805?'carry':t<.878?'place':'return';
  }};
}
