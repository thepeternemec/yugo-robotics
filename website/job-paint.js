import * as T from './assets/three.module.min.js';
import { turned } from './job-studio.js';

// Surface of a pressed wing. The crown and rolled wheel opening follow
// different radii so a strip light wraps across both changes of curvature.
function crown(x) {
  return -77 - .00036 * (x - 295) ** 2;
}

function fender(scene, mesh, pass) {
  const panel = new T.PlaneGeometry(1, 1, 88, 52);
  const lip = [[184,32],[189,29],[191,25],[191,6],[190,3],[187,1],[183,0],[179,.3]];
  for (let row=0; row<=52; row++) {
    for (let col=0; col<=88; col++) {
      const x = col * 10 - 440;
      const depth = 102 + .0013 * (x - 315) ** 2;
      const a = 1.28 - .042 * (row - lip.length);
      const z = lip[row]?.[0] ?? (281 * Math.sin(a) - 96);
      const drop = lip[row] ? depth + lip[row][1] :
        120 * (1 - Math.cos(a)) + (depth - 120 * (1 - Math.cos(1.28))) * (a / 1.28) ** 4;
      panel.attributes.position.setXYZ(row * 89 + col, x, crown(x) - drop, z);
    }
  }
  // The parametric rows run from camera to horizon, reversing PlaneGeometry.
  const index = panel.index.array;
  for (let i=0; i<index.length; i+=3) [index[i],index[i+1]]=[index[i+1],index[i]];
  panel.computeVertexNormals();
  const finish = new T.MeshPhysicalMaterial({
    color:0x0533b0, metalness:.85, roughness:.26, clearcoat:.37, clearcoatRoughness:.05
  });
  // A fresh pass lays down lighter cobalt and a narrow, glossier wet edge.
  finish.onBeforeCompile = shader => {
    shader.uniforms.pass = pass;
    shader.vertexShader = 'varying vec3 panelPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n panelPos = position;'
    );
    shader.fragmentShader = 'varying vec3 panelPos; uniform vec2 pass;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      vec2 distanceToSpray = vec2(panelPos.x - pass.x, panelPos.z - 38.);
      float trail = distanceToSpray.x * pass.y;
      float wet = (1. - smoothstep(0., 410., length(vec2(distanceToSpray.x, distanceToSpray.y * 1.9))))
                  * (1. - smoothstep(-90., 70., trail));
      diffuseColor.rgb *= mix(vec3(.48,.43,.5), vec3(1.,1.62,1.66), wet);
      `
    ).replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n roughnessFactor -= wet * .15;'
    ).replace('#include <opaque_fragment>', `
      float footprint = exp(-dot(distanceToSpray, distanceToSpray) / 11000.);
      outgoingLight *= .94 - .63 * exp(-pow(abs(panelPos.z+96.)*.020,2.));
      outgoingLight *= mix(vec3(.64,.77,.83),vec3(.8,1.,1.4),wet);
      outgoingLight += vec3(.004,.042,.30)*footprint;
      #include <opaque_fragment>`);
  };
  mesh(scene, panel, finish);
}

// Profile of the spray nozzle and its braided feed line, all attached to
// the moving wrist in a single frame with the nozzle exit at the origin.
function atomizer({scene, metal, wrist, cylinder, mesh}) {
  const nozzle = new T.Group(), tool = new T.Group();
  scene.add(nozzle);
  nozzle.add(tool);
  tool.scale.setScalar(.81);
  const alloy = metal(0xd2ccc3,.225,.94);
  const edge = metal(0xe5e6e9,.15,.96);
  const graphite = metal(0x171a20,.29,.46);
  const satin = metal(0x868c96,.24,.92);
  wrist(tool).position.y = 191;
  turned(tool, graphite, [[0,0],[6,0],[7,2],[9,21],[28,21],[37,25],[40,31],[0,31]]);
  turned(tool, edge, [[5,0],[9,0],[10,2],[14,20],[15,26],[0,26]]);
  turned(tool, alloy, [[35,21],[42,21],[43,23],[43,41],[48,48],[48,49],[0,49]]);
  cylinder(tool, graphite, 45, 49, 52);
  turned(tool, alloy, [[0,52],[50,52],[54,55],[60,64],[60,143],[58,146],[0,146]]);
  cylinder(tool, graphite, 57, 146, 149);
  turned(tool, edge, [[0,149],[60,149],[63,152],[63,166],[61,169],[0,169]]);
  // Fine machined ridges on the locking ring, batched into one mesh.
  const knurl = new T.CylinderGeometry(63, 63, 12, 300, 1, true);
  const pos = knurl.attributes.position;
  for (let i=1; i<=300; i+=2) {
    for (const j of [i, i+301]) {
      pos.setX(j, pos.getX(j)*1.012);
      pos.setZ(j, pos.getZ(j)*1.012);
    }
  }
  knurl.computeVertexNormals();
  mesh(tool,knurl,satin,0,159);
  turned(tool, graphite, [[0,169],[49,169],[49,178],[45,183],[45,193],[0,193]]);
  cylinder(tool, edge, 48, 179, 183);

  const feed = new T.Group();
  tool.add(feed);
  feed.position.set(45,99,19);
  feed.rotation.z = -1.26;
  turned(feed,alloy,[[0,0],[19,0],[19,18],[12,24],[12,35],[0,35]]);
  cylinder(feed,graphite,12,35,39);
  cylinder(feed,edge,16,39,65,0,0,6);
  cylinder(feed,satin,12,65,73);
  mesh(feed,new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0,70,0), new T.Vector3(-3,107,-3),
    new T.Vector3(-45,154,-9), new T.Vector3(-145,181,-45),
    new T.Vector3(-324,184,-114)
  ]),48,10,14,false),metal(0x697181,.22,.33));
  return nozzle;
}

function spray(tool, mesh, time) {
  // A flat fan has a dense central sheet of mist and a softer fringe.
  const mist = new T.ShaderMaterial({
    uniforms:{time}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    side:T.DoubleSide, forceSinglePass:true,
    vertexShader:`
      varying vec2 plume;
      void main() {
        float d = uv.y * 375.;
        float w = uv.x * 2. - 1.;
        plume = vec2(w,d);
        vec3 p = vec3(w * (.73*d + 2.), -d, 0.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 plume;
      uniform float time;
      void main() {
        float d = plume.y;
        float w = plume.x;
        float rim = abs(w)-.47;
        float density = exp(-4.3*w*w) * .68 + .52 * exp(-16.*rim*rim);
        float flow = .96 + .04 * sin(d*.124 - time*30. + w*5.);
        float alpha = density * flow * (1.-smoothstep(.7,1.,abs(w))) * (1.-smoothstep(40.,225.,d));
        gl_FragColor = vec4(mix(vec3(.12,.32,1.),vec3(.55,.79,1.),exp(-.018*d)), alpha);
      }`
  });
  mesh(tool, new T.PlaneGeometry(1,1,1,48), mist).frustumCulled = false;

  // Droplets travel down the fan at different speeds; actual panel geometry
  // clips them on impact. The CPU never uploads new particle positions.
  const geom = new T.BufferGeometry();
  const seeds = new Float32Array(9800*3);
  for (let i=0; i<seeds.length; i++) seeds[i] = Math.random();
  geom.setAttribute('position',new T.BufferAttribute(seeds,3));
  const drops = new T.Points(geom,new T.ShaderMaterial({
    uniforms:{time}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying float density;
      void main() {
        float life = fract(position.x + time * (2.4 + position.z*1.3));
        float d = life * 335.;
        float w = 2.*position.y - 1.;
        vec3 p = vec3(w * (.60*d + 2.), -d, (.5-position.z)*d*.32);
        p.x += d * life * .14 * sin(position.x*290. + life*5.);
        density = smoothstep(8.,67.,d) * (1.-smoothstep(.5,1.,abs(w))) * (1.-smoothstep(.41,.70,life));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        gl_PointSize = 1.3 + life * 1.4;
      }`,
    fragmentShader:`
      varying float density;
      void main() {
        float alpha = density * (1.-smoothstep(.05,.5,length(gl_PointCoord-.5)));
        gl_FragColor = vec4(.32,.54,1.,.51*alpha);
      }`
  }));
  drops.frustumCulled = false;
  tool.add(drops);
}

export function createPaint(studio) {
  const {scene,mesh} = studio;
  const time = {value:0}, pass = {value:new T.Vector2()};
  fender(scene,mesh,pass);
  const tool = atomizer(studio);
  spray(tool,mesh,time);
  const normal = new T.Vector3(), side = new T.Vector3(), forward = new T.Vector3();
  const basis = new T.Matrix4();
  return seconds => {
    time.value = seconds;
    const phase = seconds * 1.21;
    const x = -103 + Math.sin(phase)*120;
    // Keep a fixed stand-off while following the curved metal.
    normal.set(.52 - x*.00032, .82, -.55).normalize();
    side.set(normal.y, -normal.x, 0).normalize();
    forward.crossVectors(side,normal);
    tool.quaternion.setFromRotationMatrix(basis.makeBasis(side,normal,forward));
    tool.position.set(x, crown(x)-22, 38).addScaledVector(normal,193);
    pass.value.set(x,Math.tanh(Math.cos(phase)*6));
  };
}
