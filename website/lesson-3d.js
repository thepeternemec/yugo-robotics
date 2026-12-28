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
  const camera = new THREE.PerspectiveCamera(16.4, 16 / 9, .1, 50);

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
  const probe = new THREE.PMREMGenerator(renderer);
  scene.environment = probe.fromScene(studio, .02).texture;
  scene.environmentIntensity = .82;
  probe.dispose();
  studio.children.forEach(p => { p.geometry.dispose(); p.material.dispose(); });
  const key = new THREE.DirectionalLight(0xfffefa, 2.2);
  key.position.set(-4, 10, 6);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x92979e, .6));

  function slab(width, radius, height, bevel) {
    const d = width / 2 - bevel, a = d - radius;
    const shape = new THREE.Shape();
    shape.moveTo(-a, -d);
    shape.lineTo(a, -d);
    shape.quadraticCurveTo(d, -d, d, -a);
    shape.lineTo(d, a);
    shape.quadraticCurveTo(d, d, a, d);
    shape.lineTo(-a, d);
    shape.quadraticCurveTo(-d, d, -d, a);
    shape.lineTo(-d, -a);
    shape.quadraticCurveTo(-d, -d, -a, -d);
    return new THREE.ExtrudeGeometry(shape, {
      depth: height - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6
    }).translate(0, 0, bevel).rotateX(-Math.PI / 2);
  }
  function mesh(geometry, material, x, y, z) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    scene.add(object);
    return object;
  }
  function finish(color, metalness, roughness) {
    return new THREE.MeshStandardMaterial({color, metalness, roughness});
  }

  // Soft contact shadows follow each part, fading as it lifts.
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function shade(width, radius, blur) {
    const mask = document.createElement('canvas');
    mask.width = mask.height = 256;
    const ink = mask.getContext('2d');
    ink.shadowBlur = blur;
    ink.shadowColor = '#11182c';
    ink.fillStyle = '#11182c';
    ink.beginPath();
    ink.roundRect(45, 45, 166, 166, radius);
    ink.fill();
    const map = new THREE.CanvasTexture(mask);
    return (x, y, z, opacity) => {
      const material = new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, opacity, toneMapped: false});
      const shadow = mesh(plane, material, x, y, z);
      shadow.scale.setScalar(width * 256 / 166);
      return shadow;
    };
  }
  const tray = slab(3.82, .29, .23, .052);
  const underlay = slab(3.74, .28, .09, .022);
  const ceramic = finish(0xe1e4eb, .25, .38);
  const alloy = finish(0x9299a8, .66, .32);
  const baseShadow = shade(3.65, 16, 31);
  for (const x of [-2.08, 2.08]) {
    mesh(tray, ceramic, x, -.23, 0);
    mesh(underlay, alloy, x, -.32, 0);
    baseShadow(x, -.34, -.04, .36);
  }
  const cube = slab(1.23, .13, .52, .046);
  const disc = new THREE.LatheGeometry([
    [0,0],[.57,0],[.598,.005],[.618,.018],[.629,.043],
    [.629,.477],[.618,.502],[.598,.515],[.57,.52],[0,.52]
  ].map(([x,y]) => new THREE.Vector2(x,y)), 72);
  const blue = finish(0x1845ec, .42, .27);
  const graphite = finish(0x242730, .48, .33);
  const squareShadow = shade(1.22, 17, 26);
  const roundShadow = shade(1.25, 82, 26);

  // The slot IDs identify the same eight pieces in all three arrangements.
  const slots = Array.from({length: 8}, (_, i) => new THREE.Vector3(
    (i < 4 ? -2.08 : 2.08) + (i % 2 ? .845 : -.845), 0, i % 4 < 2 ? -.845 : .845
  ));
  const pieces = slots.map((_, i) => ({
    body: mesh(i % 2 ? cube : disc, i < 4 ? blue : graphite, 0, 0, 0),
    shade: (i % 2 ? squareShadow : roundShadow)(0, .003, 0, .48)
  }));
  function layout() {
    const rule = lesson.querySelector('input:checked').value;
    return lesson.querySelector('[data-result="' + rule + '"]').dataset.slots;
  }
  let from = layout(), to = from;
  let movement = 0, orbit = 0, angle = 0, startAngle = 0, overhead = false, frame;
  const ease = t => t * t * (3 - 2 * t);
  const clamp = t => Math.max(0, Math.min(1, t));

  function render(now) {
    const t = movement ? clamp((now - movement) / 1080) : 1;
    const travel = ease(clamp((t - .23) / .54));
    const lift = ease(clamp(Math.min(t, 1 - t) / .23));
    pieces.forEach(({body, shade}, id) => {
      const a = slots[from.indexOf(id)], b = slots[to.indexOf(id)];
      body.position.lerpVectors(a, b, travel);
      if (a !== b) {
        // Opposing transfers use separate heights and bow apart in the overhead view.
        const side = Math.sign(b.x - a.x);
        body.position.y = lift * (side > 0 ? 1.23 : .64);
        const arc = Math.sin(Math.PI * travel);
        const row = a.z === b.z ? Math.sign(a.z) : 0;
        body.position.x += row * .55 * arc;
        body.position.z += (side * .25 + row * .5) * arc;
      }
      shade.position.set(body.position.x, .003, body.position.z);
      shade.material.opacity = a === b ? .44 : .44 * (1 - lift);
    });
    const turn = orbit ? clamp((now - orbit) / 680) : 1;
    angle = THREE.MathUtils.lerp(startAngle, Number(overhead), ease(turn));
    const pitch = THREE.MathUtils.lerp(.827, Math.PI / 2 - .0001, angle);
    const yaw = -.134 * (1 - angle);
    camera.position.setFromSphericalCoords(18.9, Math.PI / 2 - pitch, yaw);
    camera.lookAt(0, .16, 0);
    renderer.render(scene, camera);
    if (t === 1 && movement) {
      from = to;
      to = layout();
      movement = from === to ? 0 : now;
    }
    if (turn === 1) orbit = 0;
    if (movement || orbit) frame = requestAnimationFrame(render);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (motion.matches) {
      from = to = layout();
      orbit = movement = 0;
    }
    render(performance.now());
  }
  lesson.querySelector('fieldset').addEventListener('change', () => {
    // Finish a transfer before acting on the latest selection.
    if (movement && !motion.matches) return;
    to = layout();
    movement = performance.now();
    update();
  });
  toggle.addEventListener('click', () => {
    startAngle = angle;
    overhead = !overhead;
    toggle.setAttribute('aria-pressed', String(overhead));
    orbit = performance.now();
    update();
  });
  function resize() {
    const width = Math.min(1600, Math.round(stage.clientWidth * Math.min(devicePixelRatio + .5, 2)));
    renderer.setSize(width, Math.round(width * 9 / 16), false);
    update();
  }
  motion.addEventListener('change', update);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    stage.classList.remove('live');
    toggle.hidden = true;
  });
  resize();
  new ResizeObserver(resize).observe(stage);
  stage.classList.add('live');
  toggle.hidden = false;
}
