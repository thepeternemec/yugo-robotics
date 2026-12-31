// The same articulated YAM duet on phones without a reliable WebGL context.
// This path uses a small depth buffer and a sampled mesh, no GPU or video decoder.
import { solveJoints, cycleMs, duetClock } from './duet-score.js?v=precision-3';
import { createPrecision, start as initial } from './precision.js?v=4';

const width=320, height=224, degrees=180/Math.PI;
const view = new DOMMatrix().rotateSelf(-14,0,0).rotateSelf(0,4,0).translateSelf(0,-2.45,.4);
const project = p => [width/2 + p.x*532/(19-p.z), height/2 - p.y*532/(19-p.z)];

function unpack(data) {
  let i=0;
  return Array.from({length:9}, () => {
    const size=data[i++] + 256*data[i++];
    if (!size || i+4*size>data.length) throw Error('Incomplete point model');
    const points=new Float32Array(size*6);
    for(let j=0;j<points.length;j+=6) {
      for(let k=0;k<3;k++) points[j+k]=(data[i++]-128)/40;
      const code=data[i++], a=(code&31)*Math.PI/16, b=((code>>5)/7-.5)*Math.PI;
      points[j+3]=Math.cos(a)*Math.cos(b);
      points[j+4]=Math.sin(a)*Math.cos(b);
      points[j+5]=Math.sin(b);
    }
    return points;
  });
}

// Keep each joint in its parent's frame, including wrist roll and finger spread.
function arm(side) {
  const root=view.translate(side*3.99,0,-1.23);
  const links=[root];
  function pose(turn,r,h,pitch,roll,open,bank) {
    solveJoints(r,h,pitch,open,(upper,lower,tilt,gap)=>{
      links[1]=root.rotate(0,turn*degrees,0);
      links[2]=links[1].translate(.2,1.135).rotateSelf(upper*degrees);
      links[3]=links[2].translate(-2.64,0).rotateSelf(lower*degrees);
      links[4]=links[3].translate(2.45,.6).rotateSelf(tilt*degrees);
      links[5]=links[4].translate(.67,0).rotateSelf(0,bank*degrees,0);
      links[6]=links[5].translate(.426,0).rotateSelf(roll*degrees,0,0);
      links[7]=links[6].translate(0,0,-gap);
      links[8]=links[6].translate(0,0,gap);
    });
  }
  const plate=new Path2D();
  for(const [x,z] of [[-.76,-1.21],[.76,-1.21],[.76,1.21],[-.76,1.21]]) {
    plate.lineTo(...project(root.transformPoint({x,z})));
  }
  plate.closePath();
  return {pose,links,plate};
}

function renderFrame(canvas,mesh,precision) {
  const ctx=canvas.getContext('2d');
  const arms=[arm(-1),arm(1)];
  const image=ctx.createImageData(width,height);
  const depth=new Float32Array(width*height);
  const rgba=image.data;
  // Splat the closest surface into a fixed-size buffer regardless of phone DPR.
  function drawLink(points,matrix) {
    const spread=1;
    const m=matrix.toFloat32Array();
    for(let i=0;i<points.length;i+=6) {
      const x=points[i], y=points[i+1], z=points[i+2];
      const d=m[2]*x+m[6]*y+m[10]*z+m[14];
      const s=532/(19-d);
      const u=Math.round(width/2+(m[0]*x+m[4]*y+m[8]*z+m[12])*s);
      const v=Math.round(height/2-(m[1]*x+m[5]*y+m[9]*z+m[13])*s);
      if(u<2||u>=width-2||v<2||v>=height-2) continue;
      const a=points[i+3], b=points[i+4], c=points[i+5];
      const ny=m[1]*a+m[5]*b+m[9]*c, nz=m[2]*a+m[6]*b+m[10]*c;
      const intensity=46+99*Math.max(0,ny)+147*(1-Math.abs(nz))**3+114*Math.max(0,ny*.8+nz*.6)**6;
      const red=intensity*.78, green=intensity*.94, blue=intensity+34;
      for(let row=-spread; row<=spread; row++) for(let col=-spread;col<=spread;col++){
        const p=(v+row)*width+u+col;
        if(depth[p]>=d) continue;
        depth[p]=d;
        rgba[4*p]=red;
        rgba[4*p+1]=green;
        rgba[4*p+2]=blue;
        rgba[4*p+3]=255;
      }
    }
  }
  return phase=>{
    const action=precision.move(phase,arms[0].pose,arms[1].pose);
    rgba.fill(0);
    depth.fill(-Infinity);
    for(const {links} of arms) {
      for(let i=0;i<links.length;i++) drawLink(mesh[i],links[i]);
    }
    ctx.putImageData(image,0,0);
    ctx.globalCompositeOperation='destination-over';
    for(const {plate} of arms) {
      ctx.fillStyle='#b2caff';
      ctx.fill(plate);
      ctx.translate(0,6);
      ctx.fillStyle='#263e68';
      ctx.fill(plate);
      ctx.translate(0,-6);
    }
    ctx.globalCompositeOperation='source-over';
    return action;
  };
}

export async function playPixels(host,reduced) {
  const response=await fetch(new URL('./assets/arm-points.bin',import.meta.url));
  if(!response.ok) return;
  const mesh=unpack(new Uint8Array(await response.arrayBuffer()));
  const canvas=document.createElement('canvas');
  canvas.className='duet-pixels';
  canvas.width=width;
  canvas.height=height;
  canvas.setAttribute('aria-hidden','true');
  const precision=createPrecision(host);
  const draw=renderFrame(canvas,mesh,precision);
  const finish=host.closest('.hero-camera') ? duetClock(initial) : null;
  function screen(p) {
    const [x,y]=project(view.transformPoint(p));
    return {x:x/width,y:y/height};
  }
  const play=host.querySelector('.scene-play');
  host.querySelector('.factory-viewport').append(canvas);
  const printing=matchMedia('print');
  let visible=false, paused=false, frame=0, elapsed=0, last;
  const timeline=finish && precision.attach(t => {
    paused=true;
    finish.seek(t);
    paint(t);
    sync();
  });
  function paint(t) {
    const phase=draw(t);
    precision.trace(screen,width*2,height*2);
    timeline?.();
    if(host.dataset.phase!==phase) host.dataset.phase=phase;
  }
  let start=initial;
  const editor=host.matches('#architecture [data-duet-editor]');
  precision.connectEditor((time,hold) => {
    paused=hold;
    start=time;
    finish?.seek(time);
    elapsed=0;
    paint(time);
    sync();
  });
  paint(initial);
  function tick(time) {
    if(last===undefined) last=time;
    if(time-last>=15) {
      const delta=Math.min(time-last,80);
      elapsed+=delta;
      last=time;
      paint(finish ? finish(delta,window.scrollY/Math.max(1,window.innerHeight)) : (start+elapsed/cycleMs)%1);
    }
    if(finish?.parked) sync();
    else frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=undefined;
    // The pitch moves the same stage to a different study on the product slide.
    const active=(editor || !reduced.matches) && !printing.matches &&
      (!host.hasAttribute('data-pitch-studies') || !!host.closest('#vision'));
    canvas.hidden=!active;
    host.classList.toggle('has-pixels',active);
    play.disabled=!active || reduced.matches;
    const playing=!play.disabled && !paused && !finish?.parked;
    play.setAttribute('aria-pressed',String(playing));
    play.setAttribute('aria-label',playing?'Pause robot animation':'Play robot animation');
    play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+
      (playing?'M7 6h3v12H7zm7 0h3v12h-3z':'m9 6 10 6-10 6Z')+'"/></svg>';
    if(playing && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  if(finish) window.addEventListener('scroll',()=>{
    if(!finish.parked) return;
    finish(0,window.scrollY/Math.max(1,window.innerHeight));
    if(!finish.parked) sync();
  },{passive:true});
  play.addEventListener('click',()=>{
    paused=!(paused || finish?.parked);
    if(!paused) finish?.play();
    sync();
  });
  host.addEventListener('studychange',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  printing.addEventListener('change',sync);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(host);
  sync();
}
