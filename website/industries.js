import * as THREE from './assets/three.module.min.js';

const showcase=document.querySelector('.industry-showcase');
if(showcase && 'IntersectionObserver' in window && 'Worker' in window) {
  const near=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    near.disconnect();
    const canvas=showcase.querySelector('canvas');
    const context=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power'});
    if(!context)return;
    const worker=new Worker(new URL('./vision-models.js?v=1',import.meta.url),{type:'module'});
    const shapes=[];
    worker.onmessage=({data})=>{
      shapes.push(new THREE.BufferAttribute(data,4));
      if(shapes.length===3)start(canvas,context,shapes);
    };
  },{rootMargin:'480px'});
  near.observe(showcase);
}

// A travelling front releases the particles in order, then settles them
// along the next silhouette. The CPU only updates the camera and timing.
const vertexShader=`
  attribute vec4 origin;
  attribute vec4 destination;
  uniform float phase, time, size, aspect;
  uniform vec2 tilt;
  varying vec3 ink;
  float noise(float v) { return fract(sin(v*13.873)*4723.67); }
  void main() {
    float index=float(gl_VertexID);
    float h=noise(index), j=noise(index+236.0);
    float order=index/65536.;
    float progress=smoothstep(0.,1.,(phase-.20*order-.04*j)/.76);
    float flight=4.*progress*(1.-progress);
    vec4 point=mix(origin,destination,progress);
    // Gather the released points into strands that cross the page together.
    float strand=6.283*floor(h*14.)/14.;
    float angle=4.8*order-3.2*phase+strand;
    vec3 stream=vec3(2.*order-1.+.065*sin(strand+7.*order),
                     .24*sin(angle)+.09*sin(7.*order+phase*3.)+.026*(j-.5),
                     .28*cos(angle));
    vec3 p=mix(point.xyz,stream,smoothstep(.20,.93,flight));
    float turn=tilt.x+.105*sin(.54*time);
    p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
    p.yz=mat2(cos(tilt.y),sin(tilt.y),-sin(tilt.y),cos(tilt.y))*p.yz;
    gl_Position=vec4((2.*p.xy/vec2(aspect,1.))*min(1.,aspect/2.19),-.6*p.z,1.);
    float light=exp(-32.*pow(abs(p.x-.3*p.y+1.6-mod(time*.57,3.8)),2.));
    float tone=clamp(point.w+.10*(h-.5)-.16*light-.20*flight,.0,1.);
    ink=mix(vec3(.71,.85,1.),vec3(.11,.34,1.),smoothstep(.0,.63,tone));
    ink=mix(ink,vec3(.015,.084,.39),smoothstep(.62,1.,tone));
    gl_PointSize=max(1.05,size*(.94+.10*h+.18*p.z-.58*flight));
  }
`;
const fragmentShader=`
  varying vec3 ink;
  void main(){
    float d=distance(gl_PointCoord,vec2(.5));
    if(d>.5)discard;
    gl_FragColor=vec4(ink,1.-smoothstep(.33,.51,d));
  }
`;

function start(canvas,context,shapes) {
  const stage=canvas.parentElement;
  const inputs=[...showcase.querySelectorAll('input')];
  const cycle=showcase.querySelector('[data-cycle]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true});
  const scene=new THREE.Scene(), camera=new THREE.Camera();
  const geometry=new THREE.BufferGeometry();
  // Three uses the position count to determine how many points to draw.
  geometry.setAttribute('position',shapes[0]);
  const uniforms={
    phase:{value:1},time:{value:0},size:{value:1},aspect:{value:1},tilt:{value:new THREE.Vector2()}
  };
  const points=new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true
  }));
  points.frustumCulled=false;
  scene.add(points);
  let destination=inputs.findIndex(input=>input.checked);
  let visible=false,lost=false,playing=true,frame=0,last=0,elapsed=0;
  let entering=false;
  const tilt=new THREE.Vector2();
  const dwell=6600, transform=1350;
  const render=()=>renderer.render(scene,camera);
  function show(index,instant=false) {
    geometry.setAttribute('origin',shapes[instant?index:destination]);
    geometry.setAttribute('destination',shapes[index]);
    uniforms.phase.value=instant?1:0;
    destination=index;
    inputs[index].checked=true;
    entering=false;
    elapsed=0;
    showcase.style.setProperty('--elapsed',0);
  }
  function tick(now) {
    frame=0;
    if(!visible||lost||document.hidden||reduced.matches)return;
    if(last && now-last<1000/40) { frame=requestAnimationFrame(tick);return; }
    const dt=last?Math.min(now-last,80):0;
    last=now;
    uniforms.time.value+=dt*.001;
    uniforms.tilt.value.lerp(tilt,.12);
    if(uniforms.phase.value<1) {
      uniforms.phase.value=Math.min(1,uniforms.phase.value+dt/(entering?2300:transform));
    } else if(playing) {
      elapsed+=dt;
      showcase.style.setProperty('--elapsed',elapsed/dwell);
      if(elapsed>=dwell)show((destination+1)%inputs.length);
    }
    render();
    if(playing||uniforms.phase.value<1)frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=0;
    cycle.hidden=reduced.matches||lost;
    cycle.setAttribute('aria-pressed',String(playing));
    showcase.toggleAttribute('data-playing',playing&&!reduced.matches&&!lost);
    if(lost)return;
    if(reduced.matches) {
      show(destination,true);
      uniforms.tilt.value.set(0,0);
      uniforms.time.value=0;
    }
    render();
    if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(tick);
  }
  function fit() {
    const {clientWidth:w,clientHeight:h}=stage;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio,2);
    renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
    uniforms.aspect.value=w/h;
    uniforms.size.value=dpr*Math.max(1.55,Math.min(w/2.19,h)*.0085);
    if(!lost)render();
  }
  cycle.addEventListener('click',()=>{
    playing=!playing;
    if(!playing)uniforms.phase.value=1;
    sync();
  });
  inputs.forEach((input,index)=>input.addEventListener('change',()=>{
    playing=false;
    show(index,reduced.matches);
    sync();
  }));
  stage.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||!playing||reduced.matches)return;
    const box=stage.getBoundingClientRect();
    tilt.set(((event.clientX-box.left)/box.width-.5)*.34,((event.clientY-box.top)/box.height-.5)*.20);
  });
  stage.addEventListener('pointerleave',()=>tilt.set(0,0));
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    lost=true;
    showcase.removeAttribute('data-ready');
    sync();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;
    fit();
    showcase.setAttribute('data-ready','');
    sync();
  });
  show(destination,true);
  if(!reduced.matches) {
    // Start with the woven strands as the visitor scrolls into this section.
    entering=true;
    uniforms.phase.value=.50;
  }
  fit();
  showcase.setAttribute('data-ready','');
  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>=.20;
    sync();
  },{threshold:.20}).observe(stage);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  sync();
}
