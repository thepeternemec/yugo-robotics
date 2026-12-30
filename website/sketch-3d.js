import * as THREE from './assets/three.module.min.js';

const {sin, cos, PI} = Math;
const clamp = THREE.MathUtils.clamp;
const ease = t => t*t*(3-2*t);
const patterns = {
  rosette: t => [160+66*sin(t)+40*sin(7*t), 120-66*cos(t)-40*cos(7*t)],
  wave: t => [22+276*t/(2*PI),120-79*sin(2*t)],
  spiral: t => [160+(7+16*t)*cos(3*t),120+(7+16*t)*sin(3*t)]
};
const pathData = points => points.length ? 'M'+points.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L') : '';

// Both views use the same path. The simulation stays in the browser.
export function createSkills({host,scene,target,left,right,group,mesh,material,graphite,carbon}) {
  const pad = host.querySelector('.sketch-pad');
  const line = pad.querySelector('.sketch-line');
  const dot = pad.querySelector('.sketch-tip');
  const clear = host.querySelector('[data-clear]');
  const choices = [...host.querySelectorAll('button[data-pattern]')];
  const blue = new THREE.MeshBasicMaterial({color:'#83aeff',toneMapped:false});
  const silver = material('#c0c6d1',.79,.27);
  const slate = new THREE.MeshLambertMaterial({color:'#0d1526'});
  const centerX=-.54, centerZ=.60, top=.08;
  const toWorld = ([x,y]) => new THREE.Vector3(centerX+(x-160)/100,top+.018,centerZ+(y-120)/100);
  const drum = new THREE.CylinderGeometry(1,1,1,48);
  function cylinder(parent,x,y,z,r,h,mat) {
    const node=mesh(parent,drum,mat,x,y+h/2,z);
    node.scale.set(r,h,r);
  }
  function slab(w,d,y,h,r,mat) {
    const shape=new THREE.Shape(), a=w/2-r, b=d/2-r;
    shape.moveTo(-a,-d/2);
    shape.absarc(a,-b,r,-PI/2,0);
    shape.absarc(a,b,r,0,PI/2);
    shape.absarc(-a,b,r,PI/2,PI);
    shape.absarc(-a,-b,r,PI,1.5*PI);
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h-.024,bevelThickness:.012,bevelSize:.012,bevelSegments:3});
    mesh(scene,geo,mat,centerX,y+.012,centerZ).rotation.x=-PI/2;
  }
  const floor=-.24;
  slab(3.84,3.04,floor,.14,.16,graphite);
  slab(3.96,3.16,-.10,.10,.20,silver);
  slab(3.96,3.16,0,top,.20,slate);
  for(const x of [-1.78,1.78]) for(const z of [-1.38,1.38]) {
    cylinder(scene,centerX+x,top,centerZ+z,.05,.004,silver);
    cylinder(scene,centerX+x,top+.004,centerZ+z,.023,.002,graphite);
  }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.ShadowMaterial({opacity:.14}));
  ground.rotation.x=-PI/2;
  ground.position.y=floor;
  ground.receiveShadow=true;
  scene.add(ground);

  left.root.visible=false;
  right.root.position.set(2.06,0,-1.39);
  const base=group(scene,right.root.position.x,0,right.root.position.z);
  cylinder(base,0,floor,0,.72,.19,graphite);
  cylinder(base,0,-.05,0,.70,.05,silver);
  const pen=group(scene);
  cylinder(pen,0,.72,0,.215,.24,graphite);
  cylinder(pen,0,.66,0,.22,.06,silver);
  cylinder(pen,0,.31,0,.14,.35,carbon);
  cylinder(pen,0,.38,0,.144,.06,blue);
  mesh(pen,new THREE.CylinderGeometry(.136,.032,.22,32),silver,0,.20,0);
  cylinder(pen,0,0,0,.033,.09,carbon);
  right.mount(pen,.96);
  right.useTool(true);
  target.set(.04,1.33,-.18);

  const guide=mesh(scene,new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#4a6395',toneMapped:false}));
  const bead=mesh(scene,new THREE.BufferGeometry(),blue);
  const tip=mesh(scene,new THREE.SphereGeometry(.041,20,12),blue);
  const glow=new THREE.PointLight('#2c6aff',.08,.34,1.5);
  scene.add(glow);
  const pos=new THREE.Vector3(), previous=new THREE.Vector3(), first=new THREE.Vector3(), end=new THREE.Vector3();
  let route, segments, interval, stroke, pointer, returning=false;
  let outline='';
  function select(name,points) {
    host.dataset.pattern=name;
    choices.forEach(button=>button.setAttribute('aria-pressed',String(name===button.dataset.pattern)));
    clear.disabled=!points.length;
    outline=pathData(points);
    line.setAttribute('d',outline);
    previous.copy(pos);
    returning=false;
    route=null;
    guide.visible=bead.visible=Boolean(points.length);
    if(points.length) {
      route=new THREE.CatmullRomCurve3(points.map(toWorld));
      route.arcLengthDivisions=Math.max(300,points.length*3);
      const length=route.getLength();
      segments=clamp(Math.ceil(length*55),64,1400);
      interval=clamp(1700+length*316,3200,9000);
      route.getPointAt(0,first);
      route.getPointAt(1,end);
      for(const path of [guide,bead]) {
        path.geometry.dispose();
        path.geometry=new THREE.TubeGeometry(route,segments,path===guide ? .013 : .024,8,false);
      }
    }
    host.dispatchEvent(new CustomEvent('skillchange',{detail:{restart:true}}));
  }
  for(const button of choices) {
    const name=button.dataset.pattern;
    const points=Array.from({length:301},(_,i)=>patterns[name](2*PI*i/300));
    button.querySelector('path').setAttribute('d',pathData(points));
    button.addEventListener('click',()=>select(name,points));
    if(name===host.dataset.pattern)select(name,points);
  }
  clear.addEventListener('click',()=>select('empty',[]));
  function sample(event) {
    if(stroke.length>=640)return;
    const rect=pad.getBoundingClientRect();
    const x=clamp((event.clientX-rect.left)*320/rect.width,6,314);
    const y=clamp((event.clientY-rect.top)*240/rect.height,6,234);
    const last=stroke.at(-1);
    if(last && Math.hypot(last[0]-x,last[1]-y)<2)return;
    stroke.push([x,y]);
    line.setAttribute('d',pathData(stroke));
  }
  pad.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointer!=null)return;
    pointer=event.pointerId;
    pad.setPointerCapture(pointer);
    pad.classList.add('drawing');
    stroke=[];
    sample(event);
  });
  pad.addEventListener('pointermove',event=>{
    if(event.pointerId===pointer)sample(event);
  });
  function finish(event) {
    if(event.pointerId!==pointer)return;
    if(event.type==='pointerup')sample(event);
    pointer=null;
    pad.classList.remove('drawing');
    if(stroke.length>1 && event.type==='pointerup')select('custom',stroke);
    else line.setAttribute('d',outline);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,finish);

  return {
    azimuth:.24, elevation:.76, start:.65, still:.86,
    get period() { return interval; },
    get held() { return !route; },
    distance(aspect,elevation,azimuth) {
      return Math.max(17.1,18.3/aspect) + Math.abs(azimuth-.24)*1.45;
    },
    draw(t) {
      if(!route) {
        pos.y=top+.25;
        right(pos,0);
        glow.visible=tip.visible=false;
        return 'empty';
      }
      // Lift between strokes. Keep the tool in contact only as it dispenses.
      const u=clamp((t-.10)/.76,0,1);
      const progress=ease(u);
      const tracing=t>=.10 && t<=.86;
      if(t<.10) {
        pos.lerpVectors(previous,first,ease(t*10));
        if(!returning)pos.y+=.22*sin(PI*t*10)**2;
      } else if(t>.86) {
        const back=(t-.86)/.14;
        pos.lerpVectors(end,first,ease(back));
        pos.y+=.23*ease(Math.min(1,back*3));
        previous.copy(first);
        previous.y+=.23;
        returning=true;
      } else route.getPointAt(progress,pos);
      right(pos,0);
      bead.geometry.setDrawRange(0,Math.floor(progress*segments)*8*6);
      glow.visible=tip.visible=tracing;
      tip.position.copy(pos);
      glow.position.copy(pos).y+=.06;
      const cursor=tracing?pos:(t>.86?end:first);
      dot.setAttribute('cx',160+(cursor.x-centerX)*100);
      dot.setAttribute('cy',120+(cursor.z-centerZ)*100);
      return tracing?'trace':'lift';
    }
  };
}
