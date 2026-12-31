// Both renderers use the same physical joint angles and timing.
export const cycleMs = 24200, startPhase = 3130 / cycleMs;
const length=2.64, forearm=Math.hypot(2.45,.6), bias=Math.atan2(.6,2.45);
export function solveJoints(r,h,pitch,open,apply) {
  const cos=(r*r+h*h-length*length-forearm*forearm)/(2*length*forearm);
  const a=Math.acos(Math.max(-1,Math.min(1,cos)));
  const b=Math.atan2(h,r)+Math.atan2(forearm*Math.sin(a),length+forearm*Math.cos(a));
  apply(b-Math.PI,Math.PI-a-bias,pitch-b+a+bias,.24+.154*open);
}

// Coordinates use the arm model's 100 mm units. Both tools derive their
// targets from the same vial and cap, including during the return pass.
export const bottleHome = {x:-.78, z:1.16}, capHome = {x:1.68, z:1.16};
export const floorY=.055, bottleRadius=.348, capRadius=.299, capHeight=.444;
const work = {x:.96, y:.55, z:.02};
const pi=Math.PI, half=cycleMs/2000;
const mix=(a,b,u)=>a+(b-a)*u;
function ease(t,a,b) {
  const x = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*x*(x*(6*x-15)+10);
}
const baseYaw = p => -Math.atan2(p.z+1.23,p.x+3.99);

// Settle at the next supported endpoint during the landing close-up.
// Reverse scrolling resumes the cycle without jumping between poses.
export function vialClock() {
  let seconds = cycleMs*startPhase/1000, anchor, stop, manual = false;
  function advance(ms,zoom) {
    const dt = ms/1000;
    if (zoom < .045) {
      anchor = undefined;
      manual = false;
    }
    if (!manual && zoom > .08 && anchor === undefined) {
      anchor = seconds;
      stop = Math.max(anchor,(Math.floor(anchor/half)+1)*half-.12);
    }
    if (anchor === undefined) seconds += dt;
    else {
      const target = mix(anchor,stop,ease(zoom,.08,.54));
      const lead = Math.max(0,target-seconds);
      seconds = Math.min(stop,seconds + dt*(1+2.35*Math.tanh(lead*.87)));
    }
    advance.parked = anchor !== undefined && seconds >= stop;
    return (seconds/(2*half))%1;
  }
  advance.seek = fraction => {
    seconds = fraction * half * 2;
    anchor = undefined;
    advance.parked = false;
  };
  // Explicit playback takes priority over scroll until the next close-up.
  advance.play = () => {
    manual = true;
    anchor = undefined;
    advance.parked = false;
  };
  return advance;
}

export function vialCycle(t) {
  const opening = t<.5;
  const s = (opening?t:1-t)*2*half;
  const shift = ease(s,2.1,3.98)-ease(s,7.36,9.12);
  const raise = ease(s,1.76,3.28)-ease(s,7.14,9.59);
  const bottle = {
    x: mix(bottleHome.x,work.x,shift),
    y: mix(floorY,work.y,raise)+.18*Math.sin(pi*shift)**2,
    z: mix(bottleHome.z,work.z,shift)
  };
  bottle.angle = baseYaw(bottle)-baseYaw(work);
  const turn = ease(s,4.62,6.78);
  const lift = ease(s,6.78,7.72);
  const carry = ease(s,7.47,9.12);
  const setDown = ease(s,8.35,9.99);
  // One thread turn raises the cap before either tool moves sideways.
  const cap = {
    x: mix(s<6.78 ? bottle.x : work.x,capHome.x,carry),
    z: mix(s<6.78 ? bottle.z : work.z,capHome.z,carry),
    y: mix(mix(bottle.y+1.61+.185*turn,2.675,lift),floorY+capHeight/2,setDown),
    angle: bottle.angle*(1-turn)+turn*2*pi
  };
  const phase = s<.2 || s>=11.53 ? 'parked' : s<1.76 ? 'grip' : s<4.62 ? 'align' :
    s<6.78 ? (opening?'open':'close') : s<8.35 ? 'separate' : 'place';
  return {s,bottle,cap,phase};
}

export function targetFor({s,bottle,cap},side) {
  if(side<0) {
    const grip = ease(s,1.27,1.69)-ease(s,9.65,10);
    const rest = 1-ease(s,.2,1.26)+ease(s,10.03,11.38);
    const yaw = baseYaw(bottle);
    return {
      x:bottle.x-1.23*rest*Math.cos(yaw),
      y:bottle.y+.68+.72*rest*rest,
      z:bottle.z+1.23*rest*Math.sin(yaw),
      pitch:-.36-.45*rest, roll:0, gap:mix(.394,bottleRadius,grip)
    };
  }
  const grip = ease(s,4.23,4.6)-ease(s,10.02,10.38);
  const approach = ease(s,1.36,3.7);
  const retreat = ease(s,10.42,11.52);
  const engaged = ease(s,3.62,4.22);
  const x = mix(2.16,work.x,approach)*(1-engaged) + cap.x*engaged;
  const z = mix(.29,work.z,approach)*(1-engaged) + cap.z*engaged;
  return {
    x:x+.45*retreat*retreat,
    y:mix(mix(1.94,2.67,approach),cap.y,engaged)+1.55*retreat,
    z:z-.74*retreat*retreat, pitch:-pi/2,
    roll:1.5*pi-cap.angle*engaged, gap:mix(.394,capRadius,grip)
  };
}

export function moveArm(pose,side,state) {
  const p=targetFor(state,side);
  const dx=p.x-side*3.99, dz=p.z+1.23;
  const yaw=-Math.atan2(dz,dx);
  const reach=2.436;
  pose(yaw,Math.hypot(dx,dz)-.2-reach*Math.cos(p.pitch),
    p.y-1.135-reach*Math.sin(p.pitch),p.pitch,p.roll+(side>0?yaw:0),(p.gap-.24)/.154);
}

// The two traces show movement in this simulation. Sample the same gripper
// poses as the renderer, once. Playback only moves the cursor across them.
export function attachTimeline(host, seek) {
  const bar = host.querySelector('.duet-transport');
  if (!bar) return;
  const slider = bar.querySelector('input');
  const time = bar.querySelector('.duet-time');
  const cursor = bar.querySelector('.duet-cursor');
  const label = bar.querySelector('[data-action]');
  const steps = 124;
  for (const [row, path] of bar.querySelectorAll('.duet-tracks path').entries()) {
    const side = row ? 1 : -1;
    let d = '', prev = targetFor(vialCycle(0), side);
    for (let i=1; i<=steps; i++) {
      const p = targetFor(vialCycle(i/steps), side);
      const delta = Math.hypot(p.x-prev.x, p.y-prev.y, p.z-prev.z,
        .34*(p.roll-prev.roll), 6*(p.gap-prev.gap));
      const h = 2 + Math.min(15, Math.round(20 * Math.sqrt(delta)));
      d += 'M' + (i*4-2) + ' ' + (row ? 22 : 18) + 'v' + (row ? h : -h);
      prev = p;
    }
    path.setAttribute('d', d);
  }
  const program = document.getElementById('vial-program');
  const toggle = bar.querySelector('.duet-code');
  const close = program.querySelector('button');
  const passes = [...program.querySelectorAll('[data-pass]')];
  const lines = [...program.querySelectorAll('[data-at]')];
  const actions = {
    grip: 'Grip the vial', align: 'Align the arms', open: 'Unscrew the cap',
    separate: 'Lift the cap', place: 'Set both down'
  };
  const returns = {
    place: 'Pick up both', separate: 'Align the cap', close: 'Tighten the cap',
    align: 'Return the vial', grip: 'Release the vial'
  };
  function showCode(show) {
    toggle.setAttribute('aria-expanded', String(show));
    program.hidden = !show;
    for (const item of program.parentElement.children) {
      if (item !== program) item.inert = show;
    }
    if (show) {
      // On the zoomed scroll frame the normal headline has left the screen.
      // Bring the program back beside the robots when the viewer asks for it.
      if (window.scrollY > 24) window.scrollTo({top:0, behavior:'smooth'});
      close.focus({preventScroll:true});
    } else toggle.focus({preventScroll:true});
  }
  toggle.addEventListener('click', () => showCode(program.hidden));
  close.addEventListener('click', () => showCode(false));
  host.closest('.hero-stage').addEventListener('keydown', e => {
    if (e.key === 'Escape' && !program.hidden) showCode(false);
  });
  for (const line of lines) {
    line.addEventListener('click', () => seek(Number(line.dataset.at) * 1000 / cycleMs));
  }
  // Restore the headline if the browser switches to the static poster.
  const play = bar.querySelector('.scene-play');
  new MutationObserver(() => {
    if (play.disabled && !program.hidden) showCode(false);
  }).observe(play, {attributes:true, attributeFilter:['disabled']});
  slider.addEventListener('input', () => seek(Number(slider.value) / cycleMs));
  let last, current;
  return (t, phase) => {
    const tenths = Math.round(t * cycleMs / 100);
    cursor.style.transform = 'translateX(' + t * 100 + '%)';
    // Keep accessible time updates at a tenth of a second.
    const opening = t < .5;
    const sequence = opening ? actions : returns;
    const action = phase === 'parked' ? (t<.25 || t>.75 ? 'Vial closed' : 'Vial open') : sequence[phase];
    if (last === tenths && action === current) return;
    last = tenths;
    if (action !== current || passes[0].hidden === opening) {
      const active = Object.keys(sequence).indexOf(phase);
      if (passes[0].hidden === opening && lines.includes(document.activeElement)) {
        close.focus({preventScroll:true});
      }
      passes[0].hidden = !opening;
      passes[1].hidden = opening;
      lines.forEach((line,i) => line.classList.toggle('current',active >= 0 && i === active + (opening ? 0 : 5)));
      current = action;
      label.textContent = action;
    }
    const seconds = (tenths / 10).toFixed(1);
    time.textContent = seconds.padStart(4,'0') + 's';
    slider.value = tenths * 100;
    slider.setAttribute('aria-valuetext', action + ', ' + seconds + ' seconds');
  };
}
