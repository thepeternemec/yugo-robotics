/* Opening study for the investor deck. Dimensions match the YAM scene (100 mm per unit). */
import * as THREE from '../assets/three.module.min.js';

const halfLength = .84, halfDepth = .31, halfHeight = .34;
const floor = -.27, rest = floor + halfHeight;
const turn = Math.PI / 2;
const step = (t, a, b) => THREE.MathUtils.smootherstep(t, a, b);
const mix = THREE.MathUtils.lerp;

// The socket has a through-bore. The pin can travel into it up to the shoulder.
function housing(socket) {
  const shape = new THREE.Shape();
  const x = halfDepth - .018, y = halfHeight - .018, bevel = .065;
  shape.moveTo(x-bevel, y);
  for (const [u,v] of [[-x+bevel,y],[-x,y-bevel],[-x,-y+bevel],[-x+bevel,-y],
    [x-bevel,-y],[x,-y+bevel],[x,y-bevel]]) shape.lineTo(u,v);
  shape.closePath();
  if (socket) {
    const bore = new THREE.Path();
    bore.absarc(0,0,.203,0,Math.PI*2,true);
    shape.holes.push(bore);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth:1.324, bevelThickness:.018, bevelSize:.018, bevelSegments:3, curveSegments:24
  });
  return geo.translate(0,0,-.662).rotateY(turn);
}

// One timeline drives the tool, gripped part, shadow and path. Horizontal
// travel only starts after the part clears the surface. Both halves share
// one rigid frame from the moment the pin seats until extraction starts.
const timing = [
  [.054,.087,.299,.711,.923,.957],
  [.126,.158,.378,.679,.872,.911]
];
function sample(t, side, p) {
  const socket = side === -1;
  const [down, grip, ready, back, release, clear] = timing[socket ? 0 : 1];
  const held = step(t,down,grip) - step(t,release,clear);
  const arc = Math.PI*(step(t,grip,ready) - step(t,back,release));
  const travel = .5-.5*Math.cos(arc);
  const seated = step(t,.385,.466) - step(t,.607,.673);
  const present = step(t,.466,.544) - step(t,.544,.607);
  const yaw = .16 - .36*present;
  const offset = side*halfLength + (socket ? 0 : .76*(1-seated));
  const sweep = 6*travel*(1-travel)**2;
  p.angle = mix(socket ? -.54 : .76,yaw,travel);
  p.x = mix(socket ? -2.91 : 2.98,offset*Math.cos(yaw),travel);
  p.z = mix(socket ? .94 : 1.65,1.06-offset*Math.sin(yaw),travel)
    + (socket ? .51 : -.38)*sweep;
  // Vertical departure, then level out before the straight insertion.
  const rise = Math.sin(arc)*(1-travel);
  p.y = mix(rest,1.03,travel) + (socket ? 1.73 : 1.92)*rise + .21*present;
  // The model's lowest pad edge is .1285 below the tool centre.
  const approach = 1 - step(t, socket ? 0 : .035, down) + step(t,clear,socket ? 1 : .99);
  // Grip outboard of the midpoint so the two wrist motor housings clear.
  p.toolX = p.x + side*.26*Math.cos(p.angle);
  p.toolZ = p.z - side*.26*Math.sin(p.angle);
  p.toolY = p.y+.144+approach*(socket ? .7 : 1.08);
  p.jaw = mix(.394,halfDepth-.00025,held);
  return p;
}

// A time-indexed ribbon follows the tool centre. Sample it once so the
// fade follows the actual speed, including stops, without per-frame uploads.
function trail(layer, side) {
  const count = 384, points = [], indices = [], time = [], p = {};
  for (let i=0; i<=count; i++) {
    sample(i/count,side,p);
    points.push(new THREE.Vector3(p.toolX,p.toolY-.126,p.toolZ));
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
        gl_FragColor=vec4(.13,.31,1.,1.-smoothstep(.105,.395,age));
      }`
  });
  layer.add(new THREE.Mesh(geo,ink));
  return ink.uniforms.progress;
}

export function createCoupling({scene,group,mesh,material,graphite,carbon,left,right}) {
  const layer=group(scene);
  const steel=material('#b8bec9',.95,.23);
  const gunmetal=material('#434954',.82,.31);
  const plane=new THREE.PlaneGeometry(1.95,1.03).rotateX(-turn);
  const halves=[-1,1].map(side=>{
    const socket=side<0;
    const body=group(layer);
    mesh(body,housing(socket),graphite);
    // Turn the collar profiles around the local X axis. Both shoulders
    // terminate exactly at halfLength, leaving the pin as the only overlap.
    function turned(profile,mat,axis=-side) {
      const shape=profile.map(([x,r])=>new THREE.Vector2(r,axis*x));
      if(axis<0) shape.reverse();
      const geo=new THREE.LatheGeometry(shape,48).rotateZ(-turn);
      mesh(body,geo,mat);
    }
    const inner=socket ? .185 : .156;
    turned([[.68,inner],[.68,.275],[.70,.30],[.78,.30],[.80,.28],
      [.80,.254],[.83,.254],[halfLength,.244],[halfLength,inner+.018],
      [.82,inner],[.68,inner]],gunmetal);
    turned([[.715,.30],[.715,.303],[.743,.303],[.743,.30]],steel);
    turned([[.68,0],[.68,.244],[.69,.258],[.736,.258],[.754,.24],[.754,0]],carbon,side);
    if(!socket) turned([[.68,0],[.68,.156],[1.27,.156],[1.34,.116],[1.34,0]],steel);
    const shadow=new THREE.Mesh(plane,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float opacity;
        void main(){vec2 d=max(abs(v-.5)-vec2(.31,.22),0.);
          gl_FragColor=vec4(.02,.025,.05,opacity*exp(-75.*dot(d,d)));}`
    }));
    layer.add(shadow);
    const pose=socket ? left : right, progress=trail(layer,side), p={}, tool=new THREE.Vector3();
    return t=>{
      sample(t,side,p);
      body.position.set(p.x,p.y,p.z);
      body.rotation.y=shadow.rotation.y=p.angle;
      shadow.position.set(p.x,floor,p.z);
      shadow.scale.setScalar(1+(p.y-rest)*.5);
      shadow.material.uniforms.opacity.value=.32/(1+5*(p.y-rest));
      tool.set(p.toolX,p.toolY,p.toolZ);
      pose(tool,(p.jaw-.24)/.154,turn+p.angle);
      progress.value=t;
    };
  });
  return {layer,draw(t){
    for(const move of halves) move(t);
    return t<.158 ? 'grasp' : t<.385 ? 'align' : t<.607 ? 'join' : t<.679 ? 'separate' : 'place';
  }};
}
