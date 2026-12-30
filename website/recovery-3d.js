import * as T from './assets/three.module.min.js';

// Scripted evidence, not a sensor model. Contact alone never authorizes a retry.
const examples = {
  shifted: {clear: true, offset: .4},
  blocked: {clear: false, offset: 0},
  unknown: {clear: null, offset: null}
};

function decision({clear, offset}) {
  if (clear === false) return {
    title: 'Stop the cycle',
    reason: 'The opening is blocked. The arm backs off and waits for someone to clear it.',
    end: 'Stopped'
  };
  if (clear && offset !== null) return {
    title: 'Realign and retry',
    reason: 'The opening is clear but off center. The arm backs off, lines up with the socket and tries once more.',
    end: 'Seated', retry: true
  };
  return {
    title: 'Ask for review',
    reason: 'Contact alone can’t explain what went wrong. The arm backs off and leaves the decision to an operator.',
    end: 'On hold'
  };
}

export function createSkills({host, scene, target, left, right, group, mesh, box, material, graphite, carbon, plate}) {
  const x = -1.24, z = .95, rim = .5, floor = -.24;
  const steel = material('#b4c3db', .74, .26);
  const blue = new T.MeshBasicMaterial({color:'#78aaff', toneMapped:false});

  function cylinder(parent, radius, bottom, top, finish, cx = 0, cz = 0) {
    return mesh(parent, new T.CylinderGeometry(radius, radius, top-bottom, 48), finish, cx, (bottom+top)/2, cz);
  }
  function turned(parent, profile, finish) {
    const points = profile.map(([r,y]) => new T.Vector2(r, y));
    return mesh(parent, new T.LatheGeometry(points, 64), finish);
  }

  const ground = new T.Mesh(new T.PlaneGeometry(24,24), new T.ShadowMaterial({opacity:.2}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = floor;
  ground.receiveShadow = true;
  scene.add(ground);

  left.root.visible = false;
  right.root.position.set(2.06, 0, -1.39);
  const base = group(scene, right.root.position.x, 0, right.root.position.z);
  cylinder(base, .73, floor, -.055, graphite);
  cylinder(base, .69, -.055, 0, plate);

  // The tool origin is the tip. The pin and chuck move as one rigid body.
  const tool = group(scene);
  turned(tool, [[0,0],[.12,0],[.16,.04],[.16,.51]], steel);
  turned(tool, [[.16,.5],[.23,.5],[.28,.55],[.28,.85],[.32,.89],[.32,1.3]], graphite);
  cylinder(tool, .285, .61, .65, blue);
  cylinder(tool, .327, .96, 1.06, steel);
  cylinder(tool, .34, 1.24, 1.3, carbon);
  right.mount(tool, 1.3);
  right.useTool(true);
  target.set(.04,1.65,-.1);

  const fixture = group(scene, x, 0, z);
  box(fixture, 0, -.14, 0, 2.44, .20, 1.97, carbon);
  box(fixture, 0, -.01, 0, 2.5, .06, 2.03, graphite);
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    cylinder(fixture, .079, .02, .026, plate, sx*1.07, sz*.86);
    cylinder(fixture, .044, .026, .03, carbon, sx*1.07, sz*.86);
  }
  const socket = group(fixture);
  // A hollow sleeve leaves clearance all the way down to the fixture.
  turned(socket, [[.74,.02],[.76,.04],[.76,.14],[.7,.2],[.7,.44],[.64,rim],
    [.26,rim],[.21,.45],[.21,.02],[.74,.02]], steel);
  turned(socket, [[.7,.23],[.708,.23],[.708,.29],[.7,.29]], graphite);
  turned(socket, [[.71,.245],[.71,.26]], blue);
  const obstruction = cylinder(socket, .208, .31, rim, plate);

  const pin = host.querySelector('[data-pin]');
  const detail = host.querySelector('[data-socket]');
  const phase = host.querySelector('[data-stage]');
  const buttons = host.querySelectorAll('button[data-case]');
  let outcome, offset, held = false;
  function select(name) {
    const observation = examples[name];
    outcome = decision(observation);
    offset = observation.offset ?? 0;
    socket.position.x = offset;
    obstruction.visible = observation.clear === false;
    detail.setAttribute('transform', 'translate(' + offset*100 + ' 0)');
    host.dataset.case = name;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.case === name)));
    host.querySelector('[data-decision]').textContent = outcome.title;
    host.querySelector('[data-reason]').textContent = outcome.reason;
  }
  function replay() {
    host.dispatchEvent(new CustomEvent('skillchange', {detail:{restart:true, resume:true}}));
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    select(button.dataset.case);
    replay();
  }));
  host.querySelector('[data-replay-recovery]').addEventListener('click', replay);
  select(host.dataset.case);

  const tip = new T.Vector3();
  const ease = T.MathUtils.smoothstep;
  return {
    azimuth:.29, elevation:.42, start:0, still:.95, period:6500,
    get held() { return held; },
    distance(aspect, elevation, azimuth) {
      return Math.max(15,17.1/aspect) + Math.abs(azimuth-.29)*1.6;
    },
    draw(t) {
      // Both views share the same displacement. Always retract before moving sideways.
      const dx = outcome.retry ? offset * ease(t,.49,.64) : 0;
      const lift = .56*(1-ease(t,0,.21)) + .42*ease(t,.33,.47)
        - (outcome.retry ? .84*ease(t,.66,.91) : 0);
      right(tip.set(x+dx, rim+lift, z), 0);
      pin.setAttribute('transform', 'translate(' + (180+dx*100) + ' ' + (77-lift*100) + ')');
      held = t >= (outcome.retry ? .91 : .48);
      const stage = held ? outcome.end : t < .21 ? 'Approach' : t < .33 ? 'Contact'
        : t < .49 ? 'Withdraw' : t < .66 ? 'Realign' : 'Retry';
      if (phase.textContent !== stage) phase.textContent = stage;
      return stage;
    }
  };
}
