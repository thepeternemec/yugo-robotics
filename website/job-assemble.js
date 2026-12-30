import * as T from './assets/three.module.min.js';
import { turned } from './job-studio.js';

// A coaxial slip fit. All heights are measured from the motor datum in
// scene units, with the local Y axis along the shaft.
export function createAssembly({scene, camera, mesh, cylinder, metal, wrist}) {
  camera.position.set(310, 910, 1760);
  camera.lookAt(0,0,0);
  scene.environmentIntensity = .48;
  const polished = metal(0xc9c7c6,.20,.96);
  const ground = metal(0x909092,.265,.89);
  const satin = metal(0x858588,.32,.82);
  const caseMetal = metal(0x434449,.29,.8);
  const graphite = metal(0x202126,.32,.55);
  const black = metal(0x0b0b0c,.48,.4);
  const small = (parent, face, w,h,d, x,y,z) =>
    mesh(parent,new T.BoxGeometry(w,h,d),face,x,y,z);

  // Repeated turns and rolling elements share a draw call.
  function repeat(parent, geometry, material, count, position) {
    const instances = new T.InstancedMesh(geometry,material,count);
    const transform = new T.Object3D();
    for(let i=0;i<count;i++) {
      position(transform,i,instances);
      transform.updateMatrix();
      instances.setMatrixAt(i,transform.matrix);
    }
    parent.add(instances);
  }
  const tau = Math.PI*2;
  const seat = -151, half = 25, fitted = seat + half;
  const motor = new T.Group();
  scene.add(motor);
  cylinder(motor,graphite,321,-444,-315);
  turned(motor, ground, [[300,-415],[327,-415],[327,-246],[324,-243],[306,-243],[300,-247],[300,-415]]);
  turned(motor, caseMetal, [[0,-312],[174,-312],[174,-254],[168,-249],[103,-249],[98,-245],[0,-245]]);
  cylinder(motor,black,135,-246,-238);
  turned(motor,ground,[[0,-240],[115,-240],[115,-226],[111,-222],[95,-222],[91,-218],[91,-192],[86,-186],[0,-186]]);
  turned(motor,polished,[[0,-186],[83,-186],[83,-181],[69,-181],[65,-177],[65,-160],[61,seat],[38,seat],
    [38,-22],[34,-16],[0,-16]]);
  turned(motor, caseMetal, [[0,-16],[17,-16],[15,-14.5],[0,-14.5]]);
  cylinder(motor, black, 10, -14.55, -14.3, 0,0,6);

  const poles = 10, turns = 16;
  repeat(motor,new T.BoxGeometry(86,102,126),caseMetal,poles,(o,i)=>{
    const a = i*tau/poles;
    o.rotation.y = a;
    o.position.set(241*Math.sin(a),-297,241*Math.cos(a));
  });
  const copper = metal(0xffffff,.19,.97);
  repeat(motor,new T.TorusGeometry(50,3.55,7,42),copper,poles*turns,(o,i,coils)=>{
    const a = Math.floor(i/turns)*tau/poles, r = 190+7*(i%turns);
    o.position.set(r*Math.sin(a),-258,r*Math.cos(a));
    o.rotation.y = a;
    coils.setColorAt(i, new T.Color([0xad4f20,0xab471f,0xbb5722,0xa94719][i%4]));
  });
  repeat(motor,new T.BoxGeometry(106,94,15),satin,poles,(o,i)=>{
    const a=i*tau/poles;
    o.rotation.y = a;
    o.position.set(310*Math.sin(a),-284,310*Math.cos(a));
  });
  // Insulating liners beneath the winding ends.
  repeat(motor,new T.CylinderGeometry(46,46,117,36),graphite,poles,(o,i)=>{
    const a=i*tau/poles;
    o.rotation.set(Math.PI/2,a,0,'YXZ');
    o.position.set(241*Math.sin(a),-258,241*Math.cos(a));
  });
  const next = motor.clone();
  scene.add(next);

  const bearing = new T.Group();
  scene.add(bearing);
  function race(inner, outer) {
    turned(bearing,polished,[[inner+2,-half],[outer-2,-half],[outer,-half+2],[outer,half-2],
      [outer-2,half],[inner+2,half],[inner,half-2],[inner,-half+2],[inner+2,-half]],96);
  }
  race(39,51);
  race(77,90);
  turned(bearing,graphite,[[51,-19],[77,-19],[77,4],[51,4],[51,-19]]);
  turned(bearing,caseMetal,[[51,4],[77,4],[77,11],[51,11],[51,4]]);
  repeat(bearing,new T.SphereGeometry(12.6,20,14),polished,14,(o,i)=>{
    o.position.set(64*Math.sin(i*tau/14),11.5,64*Math.cos(i*tau/14));
  });

  // Independent jaw slides. The inner faces of the black pads touch the
  // outer race at ±90. They move horizontally before the wrist clears.
  const tool = new T.Group();
  scene.add(tool);
  const mount = wrist(tool);
  mount.position.set(0,218,0);
  mount.rotation.z = -.28;
  mount.rotation.x = -.3;
  turned(tool,graphite,[[0,201],[61,201],[61,209],[53,218],[46,222],[0,222]]);
  function block(parent, material, width, height, depth, x,y,z, bevel=3) {
    const w=width/2-bevel, h=height/2-bevel;
    const outline=new T.Shape();
    outline.moveTo(-w,-h);outline.lineTo(w,-h);outline.lineTo(w,h);outline.lineTo(-w,h);outline.closePath();
    const geometry=new T.ExtrudeGeometry(outline,{depth:depth-2*bevel,bevelSegments:2,
      bevelSize:bevel,bevelThickness:bevel,steps:1});
    return mesh(parent,geometry,material,x,y,z-depth/2+bevel);
  }
  block(tool,graphite,215,56,123,0,177,0,6);
  block(tool,ground,214,56,16,0,177,66,4);
  block(tool,caseMetal,197,17,95,0,141,0,2);
  small(tool,black,191,8,79,0,131,0);
  const fingers = [];
  for(const side of [-1,1]) {
    for(const y of [162,192]) {
      const bolt = cylinder(tool,black,8,-2,2);
      bolt.rotation.x=Math.PI/2;
      bolt.position.set(side*87,y,73);
      const head = cylinder(tool,ground,6.4,-1,1);
      head.rotation.x=Math.PI/2;
      head.position.set(side*87,y,74.3);
      const socket = cylinder(tool,black,3.6,-1,1,0,0,6);
      socket.rotation.x=Math.PI/2;
      socket.position.set(side*87,y,74.6);
    }
    const jaw = new T.Group();
    tool.add(jaw);
    jaw.scale.x=side;
    block(jaw,caseMetal,76,23,72,76,118,0);
    block(jaw,ground,42,45,57,98,87,0);
    block(jaw,satin,30,89,44,110,24,0);
    block(jaw,satin,9,37,35,94.5,0,0,1.5);
    for(const y of [86,30]) {
      const pin = cylinder(jaw,black,5.6,-1,1,0,0,6);
      pin.rotation.x = Math.PI/2;
      pin.position.set(y===86 ? 98 : 110,y,y===86 ? 28 : 21.5);
    }
    block(jaw,polished,29,8,55,98,107,0,1.5);
    fingers.push(jaw);
  }
  const step = T.MathUtils.smootherstep;
  const approach = 92, clearance = 450, pitch = 795;
  return time => {
    const t = time % 5.3;
    const down = approach + (fitted-approach)*step(t,.12,1.64);
    const open = step(t,1.81,2.25) - step(t,3.46,3.82);
    const retract = step(t,2.34,3.42);
    const arrive = step(t,4.23,5.3);
    const index = step(t,3.33,4.53);
    tool.position.y = down + (clearance-fitted)*retract - (clearance-approach)*arrive;
    fingers[0].position.x = -28*open;
    fingers[1].position.x = 28*open;
    motor.position.x = -pitch*index;
    next.position.x = pitch*(1-index);
    next.visible = index > 0;
    motor.visible = index < 1;
    // Leave the fitted bearing on the departing motor. The next one enters
    // already held by the gripper from above the frame.
    if (t < 4.53) bearing.position.set(motor.position.x,down,0);
    else bearing.position.copy(tool.position);
  };
}
