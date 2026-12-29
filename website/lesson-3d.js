import * as THREE from './assets/three.module.min.js';

const lesson = document.querySelector('#teach');
if (lesson && 'IntersectionObserver' in window) {
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    const canvas = lesson.querySelector('canvas');
    const gl = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
    if (gl) startLesson(canvas, gl);
  }, {rootMargin: '250px'});
  near.observe(lesson);
}

function startLesson(canvas, context) {
  const stage = canvas.parentElement;
  const toggle = lesson.querySelector('[data-top-view]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({canvas, context, alpha: true, antialias: true});
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(16.4, 8 / 5, .1, 50);

  // Broad studio lights reflected in the bevels, with no external environment map.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x858896);
  function light(x, y, z, width, height, intensity) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({color: new THREE.Color().setScalar(intensity)}));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  light(-6, 3, 2, 2, 10, 8);
  light(6, 1, 1, 1.5, 9, 6);
  light(-3, 6, 1, 4, 4, 2.8);
  light(0, 3, -6, 10, 2, 9);
  light(2, -2, 6, 10, .8, 3);
  light(3.1, 5, 6, 1.65, 9, 3.8);
  const probe = new THREE.PMREMGenerator(renderer);
  scene.environment = probe.fromScene(studio, .02).texture;
  scene.environmentIntensity = .82;
  probe.dispose();
  studio.children.forEach(p => { p.geometry.dispose(); p.material.dispose(); });
  const key = new THREE.DirectionalLight(0xfffefa, 2.2);
  key.position.set(-4, 10, 6);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x92979e, .6));

  // Geometry is drawn in the XY plane. The paths used for machining are
  // taken from the very same contours as the visible part.
  const tau = Math.PI * 2;
  const face = .315;
  function circle(x, y, r) {
    const path = new THREE.Path();
    path.absarc(x, y, r, 0, tau);
    return path;
  }
  const link = new THREE.Shape();
  link.moveTo(-1.9, 1.48);
  link.bezierCurveTo(-.92, 1.48, -.64, .89, .44, .89);
  link.bezierCurveTo(1.34, .89, 1.84, .98, 2.35, .98);
  link.absarc(2.35, 0, .98, Math.PI/2, -Math.PI/2, true);
  link.bezierCurveTo(1.84, -.98, 1.34, -.89, .44, -.89);
  link.bezierCurveTo(-.64, -.89, -.92, -1.48, -1.9, -1.48);
  link.absarc(-1.9, 0, 1.48, -Math.PI/2, Math.PI/2, true);

  const first = new THREE.Path();
  first.moveTo(-.49, .72);
  first.quadraticCurveTo(-.61, .78, -.57, .60);
  first.bezierCurveTo(-.40, .15, -.41, -.21, -.54, -.58);
  first.quadraticCurveTo(-.61, -.82, -.38, -.74);
  first.lineTo(.11, -.57);
  first.quadraticCurveTo(.26, -.52, .31, -.38);
  first.lineTo(.60, .46);
  first.quadraticCurveTo(.66, .64, .46, .64);
  first.quadraticCurveTo(-.12, .62, -.49, .72);
  const second = new THREE.Path();
  second.moveTo(.88, .52);
  second.lineTo(.55, -.45);
  second.quadraticCurveTo(.49, -.64, .69, -.64);
  second.lineTo(1.37, -.65);
  second.quadraticCurveTo(1.55, -.65, 1.48, -.49);
  second.quadraticCurveTo(1.25, 0, 1.48, .49);
  second.quadraticCurveTo(1.55, .65, 1.37, .65);
  second.lineTo(1.05, .64);
  second.quadraticCurveTo(.93, .64, .88, .52);
  const windows = [first, second];
  const bores = [];
  const ports = [{x:-1.9, radius:.82, pitch:1.18, count:6}, {x:2.35, radius:.46, pitch:.73, count:4}];
  for (const {x, radius, pitch, count} of ports) {
    link.holes.push(circle(x, 0, radius));
    for (let i=0; i<count; i++) {
      const t = (i+.5) * tau / count;
      bores.push(circle(x + pitch*Math.cos(t), pitch*Math.sin(t), count === 6 ? .14 : .105));
    }
  }
  link.holes.push(...windows, ...bores);
  // Directional grain on the milled face. The extruded faces use XY coordinates for UVs.
  const grain = new Uint8Array(128*512*4);
  let seed = 43;
  function noise() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let row=0; row<512; row++) {
    const base=197+noise()*26;
    for (let col=0; col<128; col++) {
      const offset=4*(row*128+col);
      grain.fill(base+noise()*32, offset, offset+3);
      grain[offset+3]=255;
    }
  }
  const brush = new THREE.DataTexture(grain,128,512);
  brush.wrapS = brush.wrapT = THREE.RepeatWrapping;
  brush.magFilter = brush.minFilter = THREE.LinearFilter;
  brush.repeat.set(.26,.26);
  brush.needsUpdate = true;
  const alloy = new THREE.MeshStandardMaterial({color:0xc9ccd1, metalness:.81, roughness:.28, map:brush});
  const edge = new THREE.MeshStandardMaterial({color:0x9ca5b3, metalness:.87, roughness:.25, vertexColors:true});
  const bevel = .036;
  const casting = new THREE.ExtrudeGeometry(link, {
    depth:2*(face-bevel), bevelSize:bevel, bevelThickness:bevel,
    bevelSegments:4, curveSegments:72
  }).translate(0,0,bevel-face);
  // Soften the contact lighting down inside the bores.
  const vertices = casting.attributes.position;
  const tint = new Float32Array(vertices.count*3);
  for (let i=0; i<vertices.count; i++) {
    const depth = (vertices.getZ(i) + face)/(2*face);
    tint.fill(.26 + .74*depth, 3*i, 3*i+3);
  }
  casting.setAttribute('color', new THREE.BufferAttribute(tint,3));
  scene.add(new THREE.Mesh(casting, [alloy,edge]));

  // Stepped bearing seats, with a bright machined lip and a darker inner race.
  function seat(x, section, color, roughness) {
    const geometry = new THREE.LatheGeometry(section.map(([r,z])=>new THREE.Vector2(r,z)),96);
    const rim = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, metalness:.87, roughness, side:THREE.DoubleSide
    }));
    rim.rotation.x = Math.PI/2;
    rim.position.x = x;
    scene.add(rim);
  }
  for(const {x, radius:r} of ports) {
    seat(x, [[r,-.30],[r,.27],[r+.033,.314],[r+.056,.317],[r+.056,.348],[r+.036,.366],
      [r-.07,.366],[r-.089,.35],[r-.089,-.30],[r,-.30]], 0x7d8798, .23);
    seat(x, [[r-.09,.338],[r-.147,.338],[r-.147,-.28],[r-.09,-.28]], 0x232936, .35);
    seat(x, [[r-.148,.345],[r-.16,.362],[r-.226,.362],[r-.244,.344],[r-.244,-.28],[r-.148,-.28]],
      0xc3c9ce, .2);
  }

  // A soft studio shadow, cut through at every opening. No shadow map per frame.
  const mask = document.createElement('canvas');
  mask.width = 1024;
  mask.height = 512;
  const ctx = mask.getContext('2d');
  ctx.translate(512,256);
  ctx.scale(110,-110);
  const silhouette = new Path2D();
  for(const contour of [link, ...link.holes]) {
    const points = contour.getPoints(48);
    silhouette.moveTo(points[0].x,points[0].y);
    for(const {x,y} of points) silhouette.lineTo(x,y);
    silhouette.closePath();
  }
  ctx.fillStyle = '#0c182d';
  ctx.filter = 'blur(16px)';
  ctx.fill(silhouette,'evenodd');
  ctx.filter = 'blur(4px)';
  ctx.globalAlpha = .68;
  ctx.fill(silhouette,'evenodd');
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1024/110,512/110),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(mask), transparent:true, depthWrite:false,
      toneMapped:false, opacity:.28}));
  shadow.position.set(.03,-.05,-face-.004);
  scene.add(shadow);

  // The trace is an illustrative preview, never a set of robot commands.
  const blue = new THREE.MeshBasicMaterial({color:0x204cf6, toneMapped:false});
  const paths = {};
  for(const [name, contours] of Object.entries({profile:[link], windows, bores})) {
    paths[name] = contours.map(contour => {
      const segments = contour === link ? 320 : 112;
      const points = contour.getSpacedPoints(segments).slice(0,-1).map(p=>new THREE.Vector3(p.x,p.y,face+.015));
      const curve = new THREE.CatmullRomCurve3(points,true);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve,segments,.022,8,true),blue);
      scene.add(tube);
      return {curve,tube};
    });
  }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.078,24,16),blue);
  const center = new THREE.Mesh(new THREE.SphereGeometry(.043,16,12),
    new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}));
  scene.add(tip,center);

  const replay = lesson.querySelector('[data-replay]');
  const unit = t=>THREE.MathUtils.clamp(t,0,1);
  let frame, started = 0, turning = 0, overhead = false, angle = 0, startAngle = 0;
  let active = lesson.querySelector('input:checked').value;
  let inView = false;
  camera.up.set(0,0,1);
  function render(now) {
    const turn = turning ? unit((now-turning)/650) : 1;
    angle = THREE.MathUtils.lerp(startAngle,Number(overhead),turn*turn*(3-2*turn));
    const yaw = -.37*(1-angle);
    const pitch = THREE.MathUtils.lerp(.86,Math.PI/2-.0001,angle);
    const r = 16.3;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch), -Math.cos(yaw)*Math.cos(pitch), Math.sin(pitch)).multiplyScalar(r);
    camera.lookAt(0,0,0);
    if(turn===1) turning=0;

    const progress = started ? unit((now-started)/2500) : 1;
    const tracks = paths[active];
    tip.visible = center.visible = progress<1;
    tracks.forEach(({curve,tube}, i) => {
      const t = unit(progress*tracks.length-i);
      const geometry = tube.geometry;
      geometry.setDrawRange(0,Math.floor(t*geometry.parameters.tubularSegments)*geometry.parameters.radialSegments*6);
      if(t<1 && i===Math.floor(progress*tracks.length)) {
        curve.getPointAt(t,tip.position);
        center.position.copy(tip.position).addScaledVector(camera.position,.055/r);
      }
    });
    if(progress===1) started=0;
    renderer.render(scene,camera);
    if(inView && (started||turning)) frame=requestAnimationFrame(render);
  }
  function update() {
    cancelAnimationFrame(frame);
    if(motion.matches || !inView) started=turning=0;
    replay.hidden=motion.matches;
    render(performance.now());
  }
  function select() {
    active = lesson.querySelector('input:checked').value;
    for(const [name,tracks] of Object.entries(paths)) {
      tracks.forEach(({tube})=>{tube.visible=name===active;});
    }
    started=performance.now();
    update();
  }
  lesson.querySelector('fieldset').addEventListener('change',select);
  replay.addEventListener('click',select);
  toggle.addEventListener('click',()=>{
    startAngle=angle;
    overhead=!overhead;
    toggle.setAttribute('aria-pressed',String(overhead));
    toggle.textContent=overhead?'Angle view':'Top view';
    turning=performance.now();
    update();
  });
  function resize() {
    const width=Math.min(1600,Math.round(stage.clientWidth*Math.min(devicePixelRatio+.5,2)));
    renderer.setSize(width,Math.round(width*5/8),false);
    update();
  }
  let introduced = false;
  const visibility = new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(inView && !introduced) {
      introduced=true;
      select();
    } else update();
  },{threshold:.25});
  motion.addEventListener('change',update);
  canvas.addEventListener('webglcontextlost',()=>{
    cancelAnimationFrame(frame);
    stage.classList.remove('live');
    toggle.hidden=replay.hidden=true;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    resize();
    stage.classList.add('live');
    toggle.hidden=false;
  });
  select();
  resize();
  new ResizeObserver(resize).observe(stage);
  visibility.observe(stage);
  stage.classList.add('live');
  toggle.hidden=false;
}
