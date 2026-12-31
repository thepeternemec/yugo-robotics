// The same articulated YAM duet on phones without a reliable WebGL context.
// This path uses a small depth buffer and a sampled mesh, no GPU or video decoder.
import { performer, solveJoints, startPhase, cycleMs } from './duet-score.js';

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
  const move=performer({dance(turn,r,h,pitch,bank,roll,open) {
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
  }},side);
  // Cache a short history of the actual jaw positions for the blue ribbon.
  const trail=Array.from({length:240},(_,i)=>{
    move(i/240);
    return [7,8].map(j=>project(links[j].transformPoint({x:1.459})));
  });
  const plate=new Path2D();
  for(const [x,z] of [[-.76,-1.21],[.76,-1.21],[.76,1.21],[-.76,1.21]]) {
    plate.lineTo(...project(root.transformPoint({x,z})));
  }
  plate.closePath();
  return {move,links,trail,plate};
}

function drawTrail(ctx,trail,phase) {
  const end=phase*trail.length, step=Math.floor(end), blend=end-step;
  for(let strand=0;strand<=6;strand++) {
    const f=strand/6;
    ctx.strokeStyle=['#a2ddff','#57ccff','#348eff','#376fff','#4554ff','#694dff','#9baaff'][strand];
    ctx.lineWidth=strand%6 ? 2 : 1.45;
    for(let i=0;i<15;i++) {
      ctx.globalAlpha=(i+1)/15;
      ctx.beginPath();
      for(let j=0;j<=3;j++) {
        const k=(step+trail.length-45+i*3+j)%trail.length;
        const [a,b]=trail[k], [c,d]=trail[(k+1)%trail.length];
        const x=a[0]+(b[0]-a[0])*f, y=a[1]+(b[1]-a[1])*f;
        ctx.lineTo(x+(c[0]+(d[0]-c[0])*f-x)*blend,y+(c[1]+(d[1]-c[1])*f-y)*blend);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}

function renderFrame(canvas,mesh) {
  const ctx=canvas.getContext('2d');
  const arms=[arm(-1),arm(1)];
  const image=ctx.createImageData(width,height);
  const depth=new Float32Array(width*height);
  const rgba=image.data;
  // Splat the closest surface into a fixed-size buffer regardless of phone DPR.
  function drawLink(points,matrix) {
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
      for(let row=-1; row<=1; row++) for(let col=-1;col<=1;col++){
        const p=(v+row)*width+u+col;
        if(depth[p]>=d) continue;
        depth[p]=d;
        rgba[4*p]=intensity*.78;
        rgba[4*p+1]=intensity*.94;
        rgba[4*p+2]=intensity+34;
        rgba[4*p+3]=255;
      }
    }
  }
  return phase=>{
    rgba.fill(0);
    depth.fill(-Infinity);
    for(const {move,links} of arms) {
      move(phase);
      for(let i=0;i<links.length;i++) drawLink(mesh[i],links[i]);
    }
    ctx.putImageData(image,0,0);
    ctx.globalCompositeOperation='destination-over';
    for(const {trail,plate} of arms) {
      drawTrail(ctx,trail,phase);
      ctx.fillStyle='#b2caff';
      ctx.fill(plate);
      ctx.translate(0,6);
      ctx.fillStyle='#263e68';
      ctx.fill(plate);
      ctx.translate(0,-6);
    }
    ctx.globalCompositeOperation='source-over';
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
  const draw=renderFrame(canvas,mesh);
  draw(startPhase);
  const play=host.querySelector('.scene-play');
  play.before(canvas);
  const printing=matchMedia('print');
  let visible=false, paused=false, frame=0, elapsed=0, last;
  function tick(time) {
    if(last===undefined) last=time;
    if(time-last>=32) {
      elapsed+=Math.min(time-last,80);
      last=time;
      draw((startPhase+elapsed/cycleMs)%1);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=undefined;
    // The pitch moves the same stage to a different study on the product slide.
    const active=!reduced.matches && !printing.matches &&
      (!host.hasAttribute('data-pitch-studies') || !!host.closest('#vision'));
    canvas.hidden=!active;
    host.classList.toggle('has-pixels',active);
    play.disabled=!active;
    play.setAttribute('aria-pressed',String(active && !paused));
    play.setAttribute('aria-label',paused?'Play robot animation':'Pause robot animation');
    play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+
      (paused?'m9 6 10 6-10 6Z':'M7 6h3v12H7zm7 0h3v12h-3z')+'"/></svg>';
    if(active && visible && !paused && !document.hidden) frame=requestAnimationFrame(tick);
  }
  play.addEventListener('click',()=>{paused=!paused;sync();});
  host.addEventListener('studychange',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  printing.addEventListener('change',sync);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(host);
  sync();
}
