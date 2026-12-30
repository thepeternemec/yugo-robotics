import * as THREE from './assets/three.module.min.js';

// Three phrases match the cadence of the headline. Each beat specifies
// fingertip distance from centre, height, depth, then pitch, bank and roll
// in degrees. The second arm takes a different path in the middle phrase.
const score = [
  [ .44,1.67,1.36, 57,  3,  10],
  [ .91,2.52, .66, 54, -3,  72],
  [2.28,2.76, .69, 64, -4, 137],
  [3.19,1.91,1.60, 84, 19, 181],
  [2.85, .91,2.15, 96, 25, 217],
  [1.71, .66,1.81, 76,  8, 262],
  [ .46,1.61,1.14, 53, -3, 340],
  [1.05,2.52, .28, 44,  3, 372],

  [2.47,2.14, .71, 66, 17, 320],
  [2.90,1.22,1.72, 90, 25, 211],
  [1.69, .65,1.90, 79, 10, 108],
  [ .54,1.27,1.18, 53, -8,  32],
  [ .81,2.47, .28, 37, -2, -14],
  [2.17,2.86, .23, 45, 10, -98],
  [3.16,2.03,1.24, 78, 20,-202],
  [2.71, .96,2.22, 94, 18,-302],

  [1.36,1.10,1.73, 72,  6,-350],
  [ .68,1.98, .51, 45, -5,-288],
  [1.55,2.93, .12, 45,  3,-183],
  [2.77,2.69, .69, 70, 19, -80],
  [3.04,1.77,1.58, 88, 25,   5],
  [2.14,1.49,1.97, 88,  8, 118],
  [1.41,1.07,1.55, 74, -7, 217],
  [ .71, .76, .93, 61, -9, 130]
];

// Same entrance and exit velocity, with a counterpoint through the middle.
const answer = [
  [1.02,1.92,1.45, 69, -1, 314],
  [1.32, .91,1.96, 81,  9, 218],
  [2.69, .86,1.44, 85, 22, 118],
  [3.12,1.89, .78, 85, 20,  39],
  [2.59,2.62, .21, 53, 14, -44],
  [1.35,2.36, .65, 50, -2,-139],
  [ .52,1.49,1.45, 51, -5,-234],
  [1.04, .63,1.77, 65, 11,-299],
  [2.15, .81,1.28, 78, 12,-345]
];

const rad = Math.PI / 180;
function performer(pose,side) {
  const keys=score.slice(), n=keys.length, v=new Float64Array(6);
  if(side>0)keys.splice(7,answer.length,...answer);
  return t=>{
    const beat=t*n, i=Math.floor(beat), f=beat-i;
    const a=keys[(i+n-1)%n], b=keys[i%n], c=keys[(i+1)%n], d=keys[(i+2)%n];
    for(let j=0;j<v.length;j++){
      const m=(c[j]-a[j])/2, k=(d[j]-b[j])/2, delta=c[j]-b[j];
      v[j]=b[j]+f*(m+f*(3*delta-2*m-k+f*(m+k-2*delta)));
    }
    const open=.58-.42*Math.cos(beat*Math.PI/2);
    pose.dance(side*v[0],v[1],v[2],-rad*v[3],side*rad*v[4],side*rad*v[5],open);
  };
}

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
