import * as THREE from './assets/three.module.min.js';

// An illustrative toolpath, in the same 100 mm scene units as the arms.
// These controls affect the browser simulation only.
const modes = {
  path:  { label:'Arc height', min:40, max:160, step:5, value:120, unit:' mm' },
  sync:  { label:'Arm delay', min:0, max:900, step:25, value:425, unit:' ms' },
  frame: { label:'Fixture angle', min:-35, max:35, step:1, value:25, unit:'°' }
};
const period=4400, half=1.38, centre=-2.31, depth=1.32, datum=.16;
const blue=new THREE.Color('#7da8ff');
const V=THREE.Vector3;

export function createSkills({host,scene,target,left,right,group,mesh,box,material,graphite,carbon,plate}) {
  const policy=host.hasAttribute('data-policy-scene');
  const stage=group(scene);
  const indicator=new THREE.MeshBasicMaterial({color:blue,toneMapped:false});
  const silver=material('#adb5c2',.72,.28);
  const steel=material('#424f66',.55,.42);
  const ring=new THREE.TorusGeometry(.164,.019,8,48);
  const drum=new THREE.CylinderGeometry(1,1,1,40);
  function cylinder(parent,x,y,z,r,h,mat) {
    const node=mesh(parent,drum,mat,x,y+h/2,z);
    node.scale.set(r,h,r);
    return node;
  }
  const floor=-.271;
  // A faint metric grid gives the moving arc a fixed reference.
  const grid=new THREE.GridHelper(16,policy?48:32,0x7183ae,0xadbfdd);
  grid.position.y=floor;
  grid.material.transparent=true;
  grid.material.opacity=policy ? .11 : .17;
  grid.material.depthWrite=false;
  stage.add(grid);
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.ShadowMaterial({opacity:.105}));
  shade.rotation.x=-Math.PI/2;
  shade.position.y=floor-.002;
  shade.receiveShadow=true;
  stage.add(shade);

  const samples=64;
  const guide=new THREE.LineDashedMaterial({color:'#637ca4',dashSize:.07,gapSize:.055});
  const pathMat=new THREE.MeshBasicMaterial({color:blue,toneMapped:false});
  const tint=new THREE.MeshBasicMaterial({color:'#337cff',transparent:true,opacity:.105,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true});
  const bead=new THREE.SphereGeometry(.062,18,12);
  const elements=Array.from({length:samples+1},(_,i)=>i/samples);
  const curve=(u,height,point=new V())=>point.set(half*(2*u-1),datum+4*height*u*(1-u),0);
  function armStudy(pose,side) {
    const base=group(stage,side*3.99,0,-1.23);
    box(base,0,-.17,0,1.48,.20,2.38,graphite);
    box(base,0,-.035,0,1.52,.07,2.42,plate);
    for(const x of [-.61,.61])for(const z of [-1.06,1.06])cylinder(base,x,0,z,.055,.012,carbon);
    box(base,0,-.14,1.191,.57,.032,.006,indicator);

    // Keep the tip of the end effector on the centreline of the blue curve.
    const tip=group(stage);
    cylinder(tip,0,.89,0,.215,.34,graphite);
    cylinder(tip,0,.80,0,.224,.09,silver);
    cylinder(tip,0,.42,0,.153,.38,carbon);
    cylinder(tip,0,.58,0,.156,.056,indicator);
    cylinder(tip,0,.25,0,.095,.17,silver);
    cylinder(tip,0,0,0,.032,.25,graphite);
    pose.mount(tip,1.23);
    pose.useTool(true);

    const mount=group(stage,-side*centre,0,depth);
    const fixture=group(mount);
    box(fixture,0,-.175,0,3.54,.19,.81,graphite);
    box(fixture,0,-.055,0,3.58,.05,.84,steel);
    for(const x of [-half,half]) {
      cylinder(fixture,x,-.03,0,.255,.11,carbon);
      cylinder(fixture,x,.08,0,.222,.08,silver);
      mesh(fixture,ring,indicator,x,datum,0).rotation.x=-Math.PI/2;
    }
    const original=new THREE.Line(new THREE.BufferGeometry().setFromPoints(elements.map(u=>curve(u,1.2))),guide);
    original.computeLineDistances();
    mount.add(original);
    const route=new THREE.Mesh(new THREE.BufferGeometry(),pathMat);
    const ribbon=new THREE.Mesh(new THREE.BufferGeometry(),tint);
    const markers=[.25,.5,.75].map(()=>mesh(fixture,bead,indicator));
    const cursor=mesh(stage,bead,indicator);
    cursor.scale.setScalar(1.42);
    fixture.add(route,ribbon);

    const drop=new THREE.LineSegments(new THREE.BufferGeometry(),guide);
    fixture.add(drop);
    let lastHeight;
    function rebuild(height,angle) {
      original.visible=angle!==0 || (policy && height!==1.2);
      fixture.rotation.y=angle;
      if(lastHeight===height)return;
      lastHeight=height;
      const points=elements.map(u=>curve(u,height));
      route.geometry.dispose();
      route.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),samples,.022,8,false);
      const vertices=[];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        vertices.push(a.x,datum,0,b.x,datum,0,b.x,b.y,0,a.x,datum,0,b.x,b.y,0,a.x,a.y,0);
      }
      ribbon.geometry.dispose();
      ribbon.geometry=new THREE.BufferGeometry();
      ribbon.geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      ribbon.geometry.computeBoundingSphere();
      markers.forEach((marker,i)=>marker.position.copy(points[(i+1)*samples/4]));
      drop.geometry.dispose();
      drop.geometry=new THREE.BufferGeometry().setFromPoints(markers.flatMap(({position})=>[position,new V(position.x,datum,0)]));
      drop.computeLineDistances();
    }
    return {
      show(visible) { pose.root.visible=base.visible=mount.visible=cursor.visible=visible; },
      rebuild,
      move(u,height) {
        const pos=cursor.position;
        curve(side<0?u:1-u,height,pos);
        pos.applyQuaternion(fixture.quaternion).add(mount.position);
        pose(pos,0);
        return pos;
      }
    };
  }
  const first=armStudy(left,-1), second=armStudy(right,1);
  const position=t=>.5-.5*Math.cos(t*2*Math.PI);
  let paired;
  function distance(aspect,elevation,azimuth) {
    const orbit=Math.max(0,Math.abs(azimuth)-.33);
    const rise=Math.max(0,elevation-.345);
    return (paired?Math.max(17,29/aspect):Math.max(17.25,22/aspect))+orbit*2+rise*(paired?14:7);
  }

  // The Python examples use the same paths and camera as the adjustable
  // landing page studies. On a fault, hold a representative pose for review.
  if(policy) {
    let transfer, arc, held;
    const timeline=host.querySelector('.policy-time');
    const slider=timeline.querySelector('input');
    const cursor=timeline.querySelector('i');
    const clock=timeline.querySelector('[data-clock]');
    // Sample the speed of the eased path parameter over a full return cycle.
    let bars='', lastTenth=-1;
    for(let i=0;i<90;i++) {
      const h=2+Math.round(13*Math.abs(Math.sin((i+.5)*2*Math.PI/90)));
      bars+='M'+(4*i+2)+' '+(17-h)+'v'+(2*h);
    }
    timeline.querySelector('path').setAttribute('d',bars);
    slider.addEventListener('input',()=>{
      host.dispatchEvent(new CustomEvent('skillseek',{detail:slider.valueAsNumber/1000}));
    });
    timeline.hidden=false;
    function selectExample() {
      const task=host.dataset.task;
      held=host.classList.contains('on-hold');
      slider.disabled=held;
      lastTenth=-1;
      if(held) clock.textContent='Hold';
      paired=task==='mirror';
      transfer=task==='transfer';
      arc=task==='path'?1.6:1.2;
      first.show(!transfer);
      second.show(paired||transfer);
      first.rebuild(arc,0);
      second.rebuild(1.2,transfer?-.42:0);
      target.set(paired?0:transfer?2.45:-2.45,1.9,.45);
      const description=host.querySelector('img.'+task).alt;
      host.querySelector('canvas').setAttribute('aria-label',description+'. Drag or use arrow keys to rotate. Press Home to reset.');
    }
    host.addEventListener('skillchange',selectExample);
    selectExample();
    return {
      period, distance,
      get held() { return held; },
      draw(t) {
        if(!held) {
          cursor.style.transform='translateX('+(100*t)+'%)';
          const tenth=Math.round(t*period/100);
          if(tenth!==lastTenth || document.activeElement===slider) {
            lastTenth=tenth;
            clock.textContent=(tenth/10).toFixed(1)+' s';
            slider.value=Math.round(t*1000);
            slider.setAttribute('aria-valuetext',clock.textContent);
          }
        }
        const u=position(t);
        if(!transfer)first.move(held ? .5 : u,arc);
        if(paired||transfer)second.move(held ? (paired ? .24 : 0) : u,1.2);
        return held?'hold':host.dataset.task;
      }
    };
  }
  const control=host.querySelector('#skill-value');
  const label=host.querySelector('.skill-adjust label');
  const output=host.querySelector('.skill-adjust output');
  const canvas=host.querySelector('canvas');
  const choices=[...host.querySelectorAll('details')];
  const xyz=host.querySelectorAll('.skill-coords b');
  let height, delay, lastReadout=-Infinity;
  function update() {
    const mode=host.dataset.skill, option=modes[mode];
    const value=Number(control.value);
    option.value=value;
    height=mode==='path'?value/100:1.2;
    delay=mode==='sync'?value/period:0;
    const angle=mode==='frame'?THREE.MathUtils.degToRad(value):0;
    output.value=value+option.unit;
    control.setAttribute('aria-valuetext',output.value);
    lastReadout=-Infinity;
    first.rebuild(height,angle);
    if(paired)second.rebuild(height,0);
    host.dispatchEvent(new Event('skillchange'));
  }
  function select(mode) {
    host.dataset.skill=mode;
    paired=mode==='sync';
    second.show(paired);
    target.set(paired?0:-2.45,1.9,.45);
    const config=modes[mode];
    label.textContent=config.label;
    for(const key of ['min','max','step','value'])control[key]=config[key];
    canvas.setAttribute('aria-label',host.querySelectorAll('img')[Object.keys(modes).indexOf(mode)].alt+'. Drag or use arrow keys to rotate. Press Home to reset.');
    update();
  }
  control.addEventListener('input',update);
  for(const item of choices) {
    item.addEventListener('toggle',()=>{if(item.open)select(item.dataset.mode);});
  }
  select(host.querySelector('details[open]')?.dataset.mode||'path');
  return {
    period,
    distance,
    draw(t) {
      const tip=first.move(position(t),height);
      // Display the lead tool in millimetres from its base, Z up.
      if(Math.abs(t-lastReadout)*period>=100) {
        lastReadout=t;
        xyz[0].textContent=Math.round((tip.x-left.root.position.x)*100);
        xyz[1].textContent=Math.round((left.root.position.z-tip.z)*100);
        xyz[2].textContent=Math.round(tip.y*100);
      }
      if(paired)second.move(position(t-delay),height);
      return host.dataset.skill;
    }
  };
}
