import * as THREE from './assets/three.module.min.js';

import { performer } from './duet-score.js';

// A swept strip joins the two actual jaw tips. Sample the articulated
// rig once, then expose only its recent history with a single uniform.
function ribbon(layer,pose,move,darkStage) {
  const count=480, positions=[], coords=[], indices=[];
  const tip=new THREE.Vector3();
  for(let i=0;i<=count;i++) {
    move(i/count);
    for(const side of [-1,1]) {
      pose.tip(side,tip);
      positions.push(tip.x,tip.y,tip.z);
      coords.push(i/count,side);
    }
    const j=i*2;
    if(i<count)indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geo.setIndex(indices);
  const progress={value:0};
  const ink=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    defines: darkStage ? { DARK_STAGE: 1 } : {},
    uniforms:{progress},
    vertexShader:`varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 coord;
      uniform float progress;
      void main(){
        float age=fract(progress-coord.x+1.);
        if(age>.263)discard;
        float fade=1.-smoothstep(.028,.263,age);
        float edge=abs(coord.y);
        float line=smoothstep(.78,.94,edge);
        float thread=pow(.5+.5*cos(coord.y*20.),10.);
        vec3 blue=mix(vec3(.045,.065,1.),vec3(.01,.76,1.),smoothstep(-.64,1.,coord.y));
        blue=mix(blue,vec3(.07,.21,1.),line);
        #ifdef DARK_STAGE
          blue=mix(vec3(.15,.23,1.),vec3(.31,.89,1.),smoothstep(-.86,1.,coord.y));
          blue+=vec3(.48,.33,.06)*max(line,thread);
          fade=sqrt(fade)*1.24;
        #endif
        gl_FragColor=vec4(blue,fade*(.55+.10*edge+.26*line+.14*thread));
      }`
  });
  layer.add(new THREE.Mesh(geo,ink));
  return t=>{move(t);progress.value=t;};
}

export function createDuet(layer,left,right,darkStage=false) {
  const lead=ribbon(layer,left,performer(left,-1),darkStage);
  const reply=ribbon(layer,right,performer(right,1),darkStage);
  return t=>{
    lead(t);
    reply(t);
    return t<1/3?'sweep':t<2/3?'twist':'unison';
  };
}
