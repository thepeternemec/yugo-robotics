// Shared dual-arm motion study. A scene unit represents 100 mm in this simulation.
// TCP is the midpoint between the two jaw tips, 0.129 past the grip centre.
import {cycleMs, driveTool} from './duet-score.js?v=precision-3';

const half=cycleMs/2000, mm=100, deg=Math.PI/180;
export const start=3100/cycleMs;
const actions = {
  reach: 'Reach out', sweep: 'Sweep', cross: 'Cross paths', roll: 'Roll wrists', align: 'Align tips',
  lock: 'Lock spacing', orbit: 'Orbit', tilt: 'Tilt together', level: 'Level tips', trim: 'Fine adjust'
};
const phases=Object.keys(actions);
const boundaries=[.12,2.1,4.3,6.6,8.8,half-.24,half+.22,14.55,16.56,19.2,21.98,2*half-.38];
function phaseAt(s) {
  const i=boundaries.findIndex(end=>s<end);
  if(i<1 || i===6) return 'parked';
  return phases[i>6?i-2:i-1];
}

// Cubic B-splines blend the approach, wrist rotation and departure through
// each waypoint. Repeated end poses give zero speed and acceleration at rest.
function spline(keys,t,spacing) {
  const u=Math.max(0,Math.min(1,t))*(keys.length+1);
  const k=Math.floor(u), f=u-k;
  const key=i=>{
    const point=keys[Math.max(0,Math.min(keys.length-1,i))];
    if(point!==home || spacing===120) return point;
    const adjusted=point.slice();
    adjusted[0]=spacing/(2*mm);
    return adjusted;
  };
  const a=key(k-2),b=key(k-1),c=key(k),d=key(k+1);
  const w=(1-f)**3, x=4-6*f*f+3*f**3, y=1+3*f+3*f*f-3*f**3, z=f**3;
  return b.map((val,i)=>(w*a[i]+x*val+y*c[i]+z*d[i])/6);
}

// Independent approaches. The left arm passes high and behind the right.
// Columns: x, y, z, tool inclination, heading, roll, finger spread.
const home=[.6,1.66,.72,46,0,0,.255];
const paths=[
  [home,
    [2.81,.06,1.65,11,-27,-53,.32],
    [1.44,2.50,.95,36,-8,2,.375],
    [1.13,3.12,.19,53,-5,74,.30],
    [-.49,2.96,-.46,73,3,90,.245],
    [-.62,2.68,-.66,69,-7,44,.26],
    [1.82,.31,.63,28,-32,-61,.36],
    [2.47,.85,1.63,33,-37,-94,.35],
    [1.42,2.54,.5,34,-8,-65,.30],
    [.76,2.06,.36,54,3,-23,.26],
    home],
  [home,
    [2.21,3.25,.84,53,18,70,.285],
    [1.76,1.89,1.32,34,13,22,.36],
    [1.39,.51,1.29,30,3,-44,.32],
    [.84,.34,1.32,39,12,-79,.26],
    [-.83,.70,1.15,59,12,-88,.25],
    [-.37,1.37,1.55,60,21,-60,.255],
    [1.57,2.90,1.06,55,26,10,.32],
    [2.46,1.73,.27,29,25,97,.38],
    [1.42,.51,1.58,28,21,65,.32],
    [.68,1.39,.92,47,-2,18,.26],
    home]
];

// During coordinated travel both tips are expressed in one rotating frame.
// Its diameter is held even as the wrists change height, depth and heading.
const paired=[
  [0,1.66,.72,0,0,46,0],
  [-.96,2.13,.53,-39,36,55,34],
  [-1.48,.67,1.12,-67,22,62,68],
  [.02,.28,1.64,-16,-33,45,5],
  [1.40,1.21,.69,42,-39,56,-62],
  [.81,2.59,-.34,74,7,67,-97],
  [-.48,2.85,.36,17,28,69,-37],
  [-1.14,1.29,1.03,-48,35,57,51],
  [.62,.86,1.15,-3,-9,48,38],
  [.40,1.73,.45,10,9,53,0],
  [0,1.66,.72,0,0,46,0]
];

export function targets(t,spacing=120) {
  const s=t*half*2;
  if(s<half) {
    return paths.map((path,i)=>{
      const [x,y,z,tilt,angle,spin,gap]=spline(path,(s-.12)/(half-.36),spacing);
      const side=i?1:-1;
      return {x:side*x,y,z,
        tilt:tilt*deg,angle:angle*deg-i*Math.PI,spin:spin*deg,gap};
    });
  }
  const [x,y,z,yaw,pitch,tilt,spin]=spline(paired,(s-half-.22)/(half-.6));
  const r=spacing/(2*mm);
  return [-1,1].map(side=>({
    x:x+side*r*Math.cos(yaw*deg)*Math.cos(pitch*deg),
    y:y+side*r*Math.sin(pitch*deg),
    z:z-side*r*Math.sin(yaw*deg)*Math.cos(pitch*deg),
    tilt:deg*(tilt+side*7*Math.sin(pitch*deg)),
    angle:(side>0?-Math.PI:0)+deg*(yaw*.19+side*13*Math.sin(spin*deg)),
    spin:side*spin*deg,gap:.255
  }));
}

// Both renderers use these poses. Project the same sampled paths through
// their own camera so a paused orbit or a seek still shows the right trails.
export function createPrecision(host) {
  const view=host.querySelector('.factory-viewport');
  const overlay=document.createElement('canvas');
  overlay.setAttribute('aria-hidden','true');
  overlay.className='precision-paths';
  const ctx=overlay.getContext('2d');
  view.append(overlay);
  const gap=host.querySelector('[data-mm]');
  const angles=host.querySelectorAll('[data-deg]');
  let spacing=120, frame, lastRead, tips, paths, wrists;
  const samples=600;
  function sample() {
    paths=Array.from({length:samples},(_,i)=>targets(i/samples,spacing));
  }
  sample();

  function move(t,left,right) {
    // Edited values apply to the coordinated pass. Its end pose matches
    // its start, so the tips stay the chosen distance apart across loops.
    if (wrists) t=.5 + t % .5;
    frame=t;
    tips=targets(t,spacing);
    if (wrists) {
      tips[0].wrist=wrists[0];
      tips[1].wrist=wrists[1];
    }
    const a=driveTool(left,-1,tips[0],1.895);
    const b=driveTool(right,1,tips[1],1.895);
    // The animation runs at display speed. Keep small numerals easy to read.
    const read=Math.round(t*cycleMs/100);
    if(lastRead!==read) {
      lastRead=read;
      const [l,r]=tips;
      gap.textContent=(mm*Math.hypot(l.x-r.x,l.y-r.y,l.z-r.z)).toFixed(1);
      angles[0].textContent=(a/deg).toFixed(1);
      angles[1].textContent=(b/deg).toFixed(1);
    }
    return phaseAt(t*half*2);
  }

  const colors=['#77a4ff','#74ebdb'];
  function trace(project,w,h) {
    if(!ctx || !tips || !w || !h) return;
    if(overlay.width!==w || overlay.height!==h) {
      overlay.width=w; overlay.height=h;
    }
    const scale=w/720;
    ctx.clearRect(0,0,w,h);
    ctx.setTransform(scale,0,0,scale,0,0);
    const at=p=>{
      const point=project(p);
      return [point.x*720,point.y*h/scale];
    };
    const centres=tips.map(at);
    const index=Math.floor(frame*samples);
    ctx.lineCap='round';
    ctx.lineWidth=1;
    ctx.strokeStyle='#b9daff95';
    ctx.setLineDash([2,5]);
    ctx.beginPath();
    ctx.moveTo(...centres[0]);ctx.lineTo(...centres[1]);ctx.stroke();
    ctx.setLineDash([]);
    for(let i=0;i<2;i++) {
      const [x,y]=centres[i];
      const color=colors[i];
      // Short, time-based tails, with the most recent points brightest.
      const points=[];
      for(let j=0;j<90;j++) {
        const k=index+samples-89+j;
        const pair=paths[wrists ? samples/2 + k%(samples/2) : k%samples];
        // Scale the paired trace around its centre without resampling the
        // full trajectory on each slider event.
        const p=pair[i];
        if (!wrists || spacing===120) points.push(at(p));
        else {
          const q=pair[1-i], scale=(spacing-120)/240;
          points.push(at({x:p.x+(p.x-q.x)*scale, y:p.y+(p.y-q.y)*scale, z:p.z+(p.z-q.z)*scale}));
        }
      }
      points.push(centres[i]);
      ctx.strokeStyle=color;
      ctx.lineJoin='round';
      for(let j=0;j<10;j++) {
        const strength=(j+1)/10;
        ctx.beginPath();
        ctx.moveTo(...points[j*9]);
        for(let k=1;k<=9;k++) ctx.lineTo(...points[j*9+k]);
        ctx.globalAlpha=.12*strength;
        ctx.lineWidth=7;
        ctx.stroke();
        ctx.globalAlpha=.97*strength;
        ctx.lineWidth=.6+1.65*strength;
        ctx.stroke();
      }
      ctx.globalAlpha=1;
      const halo=ctx.createRadialGradient(x,y,0,x,y,18);
      halo.addColorStop(0,color);halo.addColorStop(.24,color+'80');halo.addColorStop(1,color+'00');
      ctx.fillStyle=halo;
      ctx.fillRect(x-18,y-18,36,36);
      ctx.beginPath();
      ctx.arc(x,y,3.2,0,2*Math.PI);
      ctx.fillStyle='#f9ffff';ctx.fill();
    }
    ctx.resetTransform();
  }

  function attach(seek) {
    const control=document.getElementById('tip-spacing');
    const value=document.querySelector('[data-spacing]');
    const setting=document.querySelector('output[for="tip-spacing"]');
    control.addEventListener('input',()=>{
      spacing=Number(control.value);
      setting.value=value.textContent=control.value;
      control.setAttribute('aria-valuetext',spacing+' millimeters');
      lastRead=undefined;
      sample();
      updateTracks(host,paths);
      seek(frame<.5 ? 13.7*1000/cycleMs : frame);
    });
    updateTracks(host,paths);
    return attachTimeline(host,seek);
  }
  function connectEditor(redraw) {
    if (!host.hasAttribute('data-duet-editor')) return;
    host.addEventListener('duetedit', ({detail}) => {
      wrists=detail ? [detail[0]*deg,detail[1]*deg] : null;
      spacing=detail ? detail[2] : 120;
      lastRead=undefined;
      const pose=frame>=.5 ? frame : 13700/cycleMs;
      redraw(detail ? pose : start, !!detail);
    });
  }
  return {move,trace,attach,connectEditor};
}

function updateTracks(host,paths) {
  const steps = 124;
  for (const [row, path] of host.querySelectorAll('.duet-tracks path').entries()) {
    let d = '', prev = paths[0][row];
    for (let i=1; i<=steps; i++) {
      const p = paths[Math.round(i/steps*paths.length)%paths.length][row];
      const delta = Math.hypot(p.x-prev.x, p.y-prev.y, p.z-prev.z,
        .34*(p.angle-prev.angle),.34*(p.tilt-prev.tilt), 6*(p.gap-prev.gap));
      const h = 2 + Math.min(15, Math.round(12 * Math.sqrt(delta)));
      d += 'M' + (i*4-2) + ' ' + (row ? 22 : 18) + 'v' + (row ? h : -h);
      prev = p;
    }
    path.setAttribute('d', d);
  }
}

function attachTimeline(host, seek) {
  const bar = host.querySelector('.duet-transport');
  if (!bar) return;
  const slider = bar.querySelector('input');
  const time = bar.querySelector('.duet-time');
  const cursor = bar.querySelector('.duet-cursor');
  const label = bar.querySelector('[data-action]');
  const program = document.getElementById('precision-program');
  const toggle = bar.querySelector('.duet-code');
  const close = program.querySelector('button');
  const passes = [...program.querySelectorAll('[data-pass]')];
  const lines = [...program.querySelectorAll('[data-at]')];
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
    const firstPass = t < .5;
    const action = actions[phase] ?? 'Aligned';
    if (last === tenths && action === current) return;
    last = tenths;
    if (action !== current || passes[0].hidden === firstPass) {
      const active = phases.indexOf(phase);
      if (passes[0].hidden === firstPass && lines.includes(document.activeElement)) {
        close.focus({preventScroll:true});
      }
      passes[0].hidden = !firstPass;
      passes[1].hidden = firstPass;
      lines.forEach((line,i) => line.classList.toggle('current',i === active));
      current = action;
      label.textContent = action;
    }
    const seconds = (tenths / 10).toFixed(1);
    time.textContent = seconds.padStart(4,'0') + 's';
    slider.value = tenths * 100;
    slider.setAttribute('aria-valuetext', action + ', ' + seconds + ' seconds');
  };
}
