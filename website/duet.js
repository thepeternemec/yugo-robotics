import * as T from './assets/three.module.min.js';
import { bottleHome, capHome, floorY, bottleRadius, capRadius, capHeight,
  vialCycle, moveArm } from './duet-score.js?v=timeline-1';

function mount(parent,geometry,material,x=0,y=0,z=0) {
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = !material.transparent;
  parent.add(mesh);
  return mesh;
}
function turn(parent,profile,material,start=0,arc=2*Math.PI) {
  const curve=profile.map(([y,r])=>new T.Vector2(r,y));
  return mount(parent,new T.LatheGeometry(curve,Math.max(3,Math.ceil(10*arc)),start,arc),material);
}
const finish = (color,metalness=.1,roughness=.32) =>
  new T.MeshStandardMaterial({color,metalness,roughness});

function vial(layer) {
  const body = new T.Group();
  layer.add(body);
  const glass = new T.MeshPhysicalMaterial({
    color:0x97c6f4,roughness:.14,metalness:.27,transparent:true,opacity:.32,
    clearcoat:.9,depthWrite:false,side:T.DoubleSide
  });
  const rim=finish(0x779abe,.8,.18);
  const r=bottleRadius;
  turn(body,[[0,0],[0,r-.036],[.022,r-.007],[.055,r],[1.18,r],[1.23,r-.014],
    [1.32,.247],[1.36,.214],[1.768,.214],[1.78,.208],[1.78,.176],[1.76,.17],
    [1.345,.17],[1.29,.21],[1.18,r-.026],[.08,r-.026],[.06,0]],glass);
  turn(body,[[.064,0],[.064,.299],[.09,.32],[.55,.32],[.54,.30],[.54,0]],finish(0x0b2d8e,.3,.2));
  turn(body,[[.006,.30],[.02,.345],[.054,.348]],rim);
  turn(body,[[1.355,.204],[1.37,.246],[1.404,.246],[1.416,.214]],rim);
  turn(body,[[1.41,.173],[1.757,.173],[1.78,.184],[1.78,.212],[1.76,.215]],rim);
  // Recess the dark inner wall so the lip reads as an opening from above.
  turn(body,[[1.765,.171],[1.49,.168],[1.47,0]],finish(0x0b1632,.15,.65));
  const thread=[];
  for(let i=0;i<=72;i++){
    const a=2*Math.PI*i/72;
    thread.push(new T.Vector3(.213*Math.sin(a),1.473+.185*i/72,.213*Math.cos(a)));
  }
  mount(body,new T.TubeGeometry(new T.CatmullRomCurve3(thread),72,.017,6),rim);

  // An opaque wrap with a pharmacy mark and narrow sample ID bars.
  const label=finish(0xadbed9,.12,.43), ink=finish(0x071637,0,.8);
  turn(body,[[.445,r+.001],[1.15,r+.001]],label);
  const print=(y,h,a,w)=>turn(body,[[y,r+.003],[y+h,r+.003]],ink,a,w);
  print(.915,.171,.293,.154);
  print(.973,.053,.13,.48);
  for (const [i,w] of [.022,.05,.024,.027,.063,.028,.034,.02,.018,.042,.022].entries()) {
    print(.505,.126,-.08+i*.084,w);
  }
  return body;
}

function lid(layer) {
  const cap = new T.Group();
  layer.add(cap);
  const blue=finish(0x082d9b,.33,.31);
  const ribs=finish(0x1741b2,.26,.32), stripe=finish(0xb2d3ff);
  const r=capRadius, h=capHeight/2;
  turn(cap,[[h-.057,0],[h-.057,.264],[-h,.264]],finish(0x0b2056));
  turn(cap,[[-h,.261],[-h,r-.018],[-h+.012,r],[-h+.058,r],[-h+.066,r-.01],
    [h-.032,r-.01],[h-.012,r-.014],[h,r-.04],[h,0]],blue);
  const ridge=new T.BoxGeometry(.017,.308,.011);
  const grip=new T.InstancedMesh(ridge,ribs,52);
  for(let i=0;i<52;i++){
    const a=i/52*Math.PI*2;
    grip.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition((r-.005)*Math.sin(a),.018,(r-.005)*Math.cos(a)));
  }
  cap.add(grip);
  // Off-centre witness marks make the screw rotation legible even on a phone.
  for(const a of [-.50,2.38]){
    turn(cap,[[-h+.01,r+.003],[h-.024,r+.003],[h+.002,r-.025],[h+.002,.17]],stripe,a,.20);
  }
  return cap;
}

function stage(layer) {
  const base=finish(0x151d2b,.54,.32), edge=finish(0x404c63,.72,.34);
  const recess=finish(0x0c1323,.25,.6);
  const x=(capHome.x+bottleHome.x)/2;
  const shape=new T.Shape();
  const w=1.99,d=.78,r=.16;
  shape.moveTo(-w+r,-d);
  shape.lineTo(w-r,-d); shape.quadraticCurveTo(w,-d,w,-d+r);
  shape.lineTo(w,d-r); shape.quadraticCurveTo(w,d,w-r,d);
  shape.lineTo(-w+r,d); shape.quadraticCurveTo(-w,d,-w,d-r);
  shape.lineTo(-w,-d+r); shape.quadraticCurveTo(-w,-d,-w+r,-d);
  function plate(y,height,mat){
    const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelSegments:2,bevelSize:.014,bevelThickness:.014});
    geometry.rotateX(-Math.PI/2);
    mount(layer,geometry,mat,x,y,bottleHome.z);
  }
  plate(-.255,.184,base);
  plate(-.054,.039,edge);
  const lights=[];
  for (const [p,size] of [[bottleHome,bottleRadius],[capHome,capRadius]]) {
    const nest=new T.Group();
    layer.add(nest);
    nest.position.set(p.x,floorY,p.z);
    const ring=size+.137;
    turn(nest,[[-floorY,ring],[-.008,ring],[.029,ring-.04],[.029,size+.034],[0,size+.022],[0,0]],recess);
    turn(nest,[[.015,ring-.025],[.035,ring-.055],[.035,size+.044]],edge);
    const status=new T.MeshBasicMaterial({color:0x749fff,toneMapped:false});
    turn(nest,[[.003,ring+.065],[.003,ring+.032]],status);
    mount(layer,new T.BoxGeometry(.46,.025,.01),status,p.x,-.163,p.z+d+.014);
    lights.push(status);
  }
  return lights;
}

export function createDuet(layer,left,right) {
  const body=vial(layer), cap=lid(layer);
  const lights=stage(layer);
  const idle=new T.Color(0x2d589b), seated=new T.Color(0x85e6ff);
  function position(object,pose,light,offset) {
    object.position.set(pose.x,pose.y,pose.z);
    object.rotation.y=pose.angle;
    light.color.lerpColors(seated,idle,T.MathUtils.smoothstep(pose.y-floorY-offset,.005,.14));
  }
  return t=>{
    const state=vialCycle(t);
    moveArm(left.positionGrip,-1,state);
    moveArm(right.positionGrip,1,state);
    position(body,state.bottle,lights[0],0);
    position(cap,state.cap,lights[1],capHeight/2);
    return state.phase;
  };
}
