import * as T from './assets/three.module.min.js';

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}
export function cylinder(parent, material, radius, bottom, top, x = 0, z = 0, segments = 64) {
  return mesh(parent, new T.CylinderGeometry(radius, radius, top-bottom, segments),
    material, x, (top+bottom)/2, z);
}
export function metal(color, roughness = .25, metalness = .88) {
  return new T.MeshStandardMaterial({color, roughness, metalness});
}

// A section through a turned metal part. Profiles go from bottom to top.
export function turned(parent, material, profile, segments = 80) {
  return mesh(parent, new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), segments), material);
}

// All three end effectors attach to the same flange at local Y = 0.
export function wrist(parent) {
  const group = new T.Group();
  parent.add(group);
  const graphite = metal(0x24262b,.32,.6);
  const inset = metal(0x0d0f12,.39,.39);
  const steel = metal(0xd0cecb,.215,.94);
  const satin = metal(0x959699,.27);
  turned(group, graphite, [[0,0],[56,0],[59,3],[59,16],[64,20],[64,23],[0,23]]);
  turned(group, steel, [[0,17],[61,17],[64,20],[64,23],[107,23],[111,27],
    [111,43],[109,45],[0,45]]);
  cylinder(group,inset,109,45,47);
  turned(group, satin, [[0,47],[109,47],[111,49],[111,63],[107,66],[0,66]]);
  cylinder(group,inset,106,66,73);
  turned(group,graphite,[[0,73],[110,73],[115,78],[118,89],[118,118],
    [116,120],[116,123],[119,125],[124,162],[124,530],[0,530]]);
  cylinder(group,inset,117,120,123);
  const screw = new T.Group();
  cylinder(screw, inset, 9.5, 20, 23.2, 0, 0, 24);
  cylinder(screw, satin, 7.7, 19.8, 21, 0, 0, 24);
  cylinder(screw, inset, 4.2, 19.6, 20, 0, 0, 6);
  for (let i=0;i<8;i++) {
    const bolt = screw.clone();
    const a = i * Math.PI/4;
    bolt.position.set(87*Math.sin(a),0,87*Math.cos(a));
    group.add(bolt);
  }
  return group;
}

// Tall, asymmetric studio softboxes give curved metal a legible reflection
// even when the background is pure black. Bake once for all three shots.
export function environment(renderer) {
  const room = new T.Scene();
  room.background = new T.Color(0x48484b);
  function softbox(x,y,z,w,h,power,tint = 0xffffff) {
    const color = new T.Color(tint).multiplyScalar(power);
    const card = mesh(room, new T.PlaneGeometry(w,h),
      new T.MeshBasicMaterial({color,side:T.DoubleSide}),x,y,z);
    card.lookAt(0,0,0);
  }
  softbox(-5, 1, 3, 1.5, 11, 6.4, 0xf2f6ff);
  softbox(-3, 2, 5, 3.4, 8, 1.6, 0xfff4e9);
  softbox(4, 1, 4, .75, 12, 9.2);
  softbox(4.8, -.6, 2.8, 1.9, 8, .86, 0xffe6d3);
  softbox(0, 6, 1, 8, 3.4, 3.2);
  softbox(0, 2, -5, 11, 1.4, 8.5, 0xe9f1ff);
  softbox(-4, -3, -3, 2.5, 5, 2.6);
  softbox(0, -5, 2, 9, 1, 1.7, 0xffeddb);
  const pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(room, .01);
  room.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
  pmrem.dispose();
  return reflection;
}

export function shot(build, reflection) {
  const scene = new T.Scene();
  scene.environment = reflection.texture;
  scene.environmentIntensity = .82;
  const camera = new T.OrthographicCamera(-332,332,286,-286,1,6000);
  camera.position.set(0,0,1800);
  const key = new T.DirectionalLight(0xfff4e8, 2.2);
  key.position.set(-5,8,4);
  const rim = new T.DirectionalLight(0xdbe7ff, 3.2);
  rim.position.set(4,5,-4);
  scene.add(key, rim, new T.HemisphereLight(0xffffff,0x62544b,.35));
  const animate = build({scene,camera,mesh,cylinder,metal,wrist});
  return {scene, camera, animate};
}
