import * as T from './assets/three.module.min.js';

// The two perpendicular tubes meet along this saddle. The bead, arc, torch
// and particle sources all use the same surface intersection.
const rootX = -176, axisY = -204, mainR = 128, branchR = 113;
function seam(a, v) {
  const h = branchR * Math.cos(a);
  return v.set(rootX + Math.sqrt(mainR * mainR - h * h), axisY + h, branchR * Math.sin(a));
}

export function createWeld({scene, camera, mesh, metal, wrist}) {
  camera.position.set(-530, 610, 1800);
  camera.lookAt(0, 0, 0);
  let seed = 0x3784a;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const grain = new Uint8Array(512 * 32 * 4);
  for (let i=0; i<grain.length; i+=4) {
    const value = 125 + 130 * random();
    grain.set([value, value, value, 255], i);
  }
  const brushing = new T.DataTexture(grain, 512, 32);
  brushing.magFilter = T.LinearFilter;
  brushing.minFilter = T.LinearMipmapLinearFilter;
  brushing.generateMipmaps = true;
  brushing.wrapS = brushing.wrapT = T.RepeatWrapping;
  brushing.repeat.set(3, 10);
  brushing.needsUpdate = true;

  // Occlude the steel where one tube meets the other.
  const steel = metal(0x756f6b, .28, .96);
  steel.roughnessMap = brushing;
  steel.vertexColors = true;
  const returnSteel = steel.clone();
  returnSteel.color.setHex(0x484542);
  returnSteel.roughness = .4;
  for (const main of [true, false]) {
    const radius = main ? mainR : branchR;
    const g = new T.CylinderGeometry(radius, radius, main ? 1370 : 765, 96, 104, true);
    if (main) g.rotateX(Math.PI/2).translate(0, 0, 355);
    else g.rotateZ(-Math.PI/2).translate(382.5, 0, 0);
    const pos = g.getAttribute('position');
    const shade = [];
    for (let i=0; i<pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const gap = main ? Math.hypot(y, z, Math.min(0,x)) - branchR : Math.hypot(x, y) - mainR;
      const v = .15 + .85 * T.MathUtils.smoothstep(gap, 0, 36);
      shade.push(v, v, v);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
    mesh(scene, g, main ? returnSteel : steel, rootX, axisY, 0);
  }

  const joint = new T.CatmullRomCurve3(Array.from({length: 81}, (_,i) => seam(-.6 + i*.035, new T.Vector3())));
  mesh(scene, new T.TubeGeometry(joint, 96, 9.5, 10), metal(0x413837,.52));
  const bead = new T.TubeGeometry(joint, 360, 10, 14);
  const pos = bead.attributes.position;
  const center = new T.Vector3(), p = new T.Vector3();
  for (let i=0; i<pos.count; i++) {
    const t = bead.attributes.uv.getX(i);
    joint.getPointAt(t, center);
    const ripple = 1.08 + .064 * Math.cos(t * Math.PI * 94);
    p.fromBufferAttribute(pos,i).sub(center).multiplyScalar(ripple).add(center);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  bead.computeVertexNormals();
  mesh(scene, bead, metal(0x92867d, .33));

  const torch = new T.Group();
  scene.add(torch);
  const copper = metal(0xe19a64, .29, .87);
  copper.roughnessMap = brushing;
  const brass = metal(0xd2a46d, .27), dark = metal(0x26262b, .34, .68);
  const rim = metal(0xf7ba82, .21);
  function turn(material, profile) {
    const geo = new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 72);
    return mesh(torch, geo, material);
  }
  turn(dark, [[0,27],[17,25],[17,46],[0,46]]);
  turn(copper, [[16,31],[16,23],[17,22],[22,22],[23,23],[29,55],[30,63],
    [30,123],[29,125],[28,126],[28,167],[27,169],[18,169]]);
  turn(rim, [[21,22],[23.3,22.5],[23.5,24],[23,25]]);
  turn(dark, [[28,124],[30,125],[30,132],[28,132]]);
  turn(copper, [[27,127],[32,128],[34,131],[34,165],[31,168],[20,168]]);
  turn(brass, [[18,165],[21,165],[21,171],[20,173],[18,173]]);
  // Knurl the retaining collar with a single ribbed cylinder.
  const collar = new T.CylinderGeometry(34, 34, 32, 224, 1, true);
  const rib = collar.attributes.position;
  for (let i=0; i<rib.count; i++) {
    const r = i%225%2 ? 1.024 : 1;
    rib.setXYZ(i,rib.getX(i)*r,rib.getY(i),rib.getZ(i)*r);
  }
  collar.computeVertexNormals();
  mesh(torch,collar.toNonIndexed(),metal(0xb47655,.43),0,148,0).geometry.computeVertexNormals();

  const neck = new T.CubicBezierCurve3(
    new T.Vector3(0,166,0), new T.Vector3(0,207,0),
    new T.Vector3(6,225,12), new T.Vector3(39,251,-55));
  mesh(torch, new T.TubeGeometry(neck, 36, 19.5, 48), brass);
  const fitting = new T.Group();
  torch.add(fitting);
  fitting.position.copy(neck.v3);
  const up = new T.Vector3(0,1,0);
  fitting.quaternion.setFromUnitVectors(up,neck.getTangent(1));
  const socket = new T.LatheGeometry([[17,-6],[29,-6],[33,-2],[33,7],[37,10],
    [39,13],[39,57],[45,61],[45,69],[0,69]].map(([r,y]) => new T.Vector2(r,y)), 72);
  mesh(fitting, socket, dark);
  wrist(fitting).position.y = 66;

  // A core and a soft optical halo illuminate only the immediate contact.
  const arc = new T.Group();
  scene.add(arc);
  const glow = document.createElement('canvas');
  glow.width = glow.height = 192;
  const ctx = glow.getContext('2d');
  const bloom = ctx.createRadialGradient(96,96,0,96,96,96);
  for (const [t,color] of [[0,'white'],[.11,'#ffffff'],[.20,'#b4d9ffc0'],
    [.34,'#5d92ff76'],[.56,'#405eff30'],[1,'#2143ff00']]) bloom.addColorStop(t,color);
  ctx.fillStyle = bloom;
  ctx.fillRect(0,0,192,192);
  const map = new T.CanvasTexture(glow);
  map.colorSpace = T.SRGBColorSpace;
  function lightSprite(width, height, y, opacity) {
    const s = new T.Sprite(new T.SpriteMaterial({map, blending:T.AdditiveBlending, opacity,
      transparent:true, depthWrite:false, depthTest:false, toneMapped:false}));
    s.position.y = y;
    s.scale.set(width,height,1);
    s.renderOrder = 5;
    arc.add(s);
    return s;
  }
  const corona = lightSprite(150,145,6,.83);
  lightSprite(244,16,5,.88);
  lightSprite(52,147,14,1);
  const wire = mesh(torch, new T.CylinderGeometry(3,6,25,12),
    new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),0,12,0);
  wire.renderOrder = 2;
  const arcLight = new T.PointLight(0x789fff, 8100, 215);
  arcLight.position.set(-7, 24, 19);
  arc.add(arcLight);
  const sparks = sparkTrails(random);
  scene.add(sparks);
  const direction = new T.Vector3();
  return time => {
    const angle = .62 + .525 * Math.cos(time * 1.08 + .85);
    seam(angle, torch.position);
    direction.set(.262,.924,.295 + angle*.18).normalize();
    torch.position.addScaledVector(direction, 5);
    torch.quaternion.setFromUnitVectors(up,direction);
    arc.position.copy(torch.position);
    const pulse = .9 + .063*Math.sin(79*time) + .038*Math.sin(133*time);
    corona.scale.set(151*pulse,145*pulse,1);
    arcLight.intensity = 6900*pulse;
    sparks.material.uniforms.clock.value = time;
  };
}

// Instanced tapered trails. Reconstruct the torch position at emission so
// particles remain in world space even as the arm advances along the weld.
function sparkTrails(random) {
  const count = 520;
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const launch = [], life = [];
  for (let i=0; i<count; i++) {
    const fan = random();
    const angle = fan < .74 ? 1.21+random()*1.79 : fan < .9 ? random()*.94 : 3.09+random()*1.03;
    const speed = 510 + random()**1.4 * 1420;
    launch.push(Math.cos(angle)*speed, Math.sin(angle)*speed, 40+random()*830);
    life.push(random(), .21+random()*.56, .75+random()**2*1.68, .012+random()*.038);
  }
  geometry.setAttribute('launch',new T.InstancedBufferAttribute(new Float32Array(launch),3));
  geometry.setAttribute('life',new T.InstancedBufferAttribute(new Float32Array(life),4));
  geometry.instanceCount = count;
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending, toneMapped:false,
    uniforms:{clock:{value:0}},
    vertexShader:`
      attribute vec3 launch;
      attribute vec4 life;
      uniform float clock;
      varying vec3 v;
      void main(){
        float phase = fract(clock / life.y + life.x);
        float age = phase * life.y;
        float a = .62 + .525*cos((clock-age)*1.08+.85);
        float h = 113.*cos(a);
        vec3 start = vec3(-176.+sqrt(128.*128.-h*h),-204.+h,113.*sin(a)) + vec3(1.,8.,3.);
        float t = max(0.,age-(1.-uv.x)*life.w);
        vec3 point = start + launch*(1.-exp(-.85*t))/.85 - vec3(0.,543.*t*t,0.);
        vec3 tangent = mat3(viewMatrix)*(launch*exp(-.85*t)-vec3(0.,1086.*t,0.));
        vec4 mv = viewMatrix*vec4(point,1.);
        mv.xy += normalize(vec2(-tangent.y,tangent.x)) * position.y * life.z * 6.;
        gl_Position = projectionMatrix * mv;
        v = vec3(uv,phase);
      }`,
    fragmentShader:`
      varying vec3 v;
      void main(){
        float d = abs(v.y-.5)*2.;
        float radiance = exp(-30.*d*d)+.18*exp(-4.*d*d);
        float alpha = radiance * smoothstep(0.,.75,v.x) * (1.-smoothstep(.48,1.,v.z));
        vec3 hot = mix(vec3(1.,.56,.31),vec3(1.,.175,.028),v.z);
        gl_FragColor = vec4(hot*1.47,alpha);
      }`
  });
  const emitter = new T.Mesh(geometry,material);
  emitter.frustumCulled = false;
  emitter.renderOrder = 4;
  return emitter;
}
