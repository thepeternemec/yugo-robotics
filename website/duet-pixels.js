// The same articulated YAM duet on phones without a reliable WebGL context.
// This path uses a small depth buffer and a sampled mesh, no GPU or video decoder.
import { solveJoints, startPhase, cycleMs, vialCycle, vialClock, moveArm,
  bottleHome, capHome, floorY, bottleRadius, capRadius, capHeight, attachTimeline } from './duet-score.js?v=timeline-1';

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
  function pose(turn,r,h,pitch,roll,open) {
    solveJoints(r,h,pitch,open,(upper,lower,tilt,gap)=>{
      links[1]=root.rotate(0,turn*degrees,0);
      links[2]=links[1].translate(.2,1.135).rotateSelf(upper*degrees);
      links[3]=links[2].translate(-2.64,0).rotateSelf(lower*degrees);
      links[4]=links[3].translate(2.45,.6).rotateSelf(tilt*degrees);
      links[5]=links[4].translate(.67,0);
      links[6]=links[5].translate(.426,0).rotateSelf(roll*degrees,0,0);
      links[7]=links[6].translate(0,0,-gap);
      links[8]=links[6].translate(0,0,gap);
    });
  }
  const move=state=>moveArm(pose,side,state);
  const plate=new Path2D();
  for(const [x,z] of [[-.76,-1.21],[.76,-1.21],[.76,1.21],[-.76,1.21]]) {
    plate.lineTo(...project(root.transformPoint({x,z})));
  }
  plate.closePath();
  return {move,links,plate};
}

// The glass, label and cap are sampled in their own local frames. The arm
// depth buffer keeps the front and back fingers on opposite sides of each part.
function sample(profile) {
  const points=[];
  for(let i=1;i<profile.length;i++) {
    const [y,r]=profile[i-1], [top,outer]=profile[i];
    const dy=top-y,dr=outer-r, length=Math.hypot(dy,dr);
    const steps=Math.ceil(length/.046);
    for(let j=0;j<=steps;j++) {
      const radius=r+dr*j/steps;
      for(let a=0;a<2*Math.PI;a+=.145) {
        const c=Math.cos(a), s=Math.sin(a);
        points.push(radius*s,y+dy*j/steps,radius*c,s*dy/length,-dr/length,c*dy/length);
      }
    }
  }
  return new Float32Array(points);
}

function platform() {
  const origin=(bottleHome.x+capHome.x)*.5;
  const base=view.translate(origin,0,bottleHome.z);
  function face(y){
    const path=new Path2D();
    for(const [x,z] of [[-1.99,-.78],[1.99,-.78],[1.99,.78],[-1.99,.78]]) {
      path.lineTo(...project(base.transformPoint({x,y,z})));
    }
    path.closePath();
    return path;
  }
  const top=face(0), bottom=face(-.27);
  const sockets=[bottleHome,capHome].map(({x,z},index)=>{
    const rim=new Path2D();
    const r=(index?capRadius:bottleRadius)+.17;
    for(let a=0;a<=2*Math.PI;a+=.14) {
      rim.lineTo(...project(view.transformPoint({x:x+r*Math.sin(a),z:z+r*Math.cos(a),y:floorY})));
    }
    rim.closePath();
    return rim;
  });
  return (ctx,state)=>{
    sockets.forEach((rim,i)=>{
      const height=i?state.cap.y-capHeight/2:state.bottle.y;
      ctx.strokeStyle=height<floorY+.04?'#96f1ff':'#305cbd';
      ctx.lineWidth=2;
      ctx.stroke(rim);
      ctx.fillStyle='#7486a8';
      ctx.fill(rim);
    });
    ctx.fillStyle='#becdeb';
    ctx.fill(top);
    ctx.fillStyle='#2d405f';
    ctx.fill(bottom);
  };
}

function renderFrame(canvas,mesh) {
  const ctx=canvas.getContext('2d');
  const arms=[arm(-1),arm(1)], deck=platform();
  const r=bottleRadius,h=capHeight/2;
  const bottle=sample([[0,.32],[.03,r],[1.19,r],[1.34,.213],[1.37,.239],[1.41,.215],[1.78,.215],[1.78,.16]]);
  const lid=sample([[-h,capRadius],[h-.02,capRadius],[h,.27],[h,0]]);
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
      let red=intensity*.78, green=intensity*.94, blue=intensity+34;
      if(points===bottle) {
        const label = y>.445 && y<1.15;
        const horizontal = x>.032 && x<.218 && y>.96 && y<1.03;
        const vertical = x>.094 && x<.16 && y>.89 && y<1.11;
        const ink=z>0 && (horizontal || vertical || (y>.48 && y<.61 && x<.24 && x>-.06 && Math.sin(x*92)>0));
        const l = ink ? 18 : (label ? 176 : y<.445 ? 42 : 87) + .36*intensity;
        red=l*.89;green=l;blue=l+(ink?22:label?14:107);
      }
      if(points===lid) {
        const mark=z>.14 && x>-.15 && x<-.065;
        red=mark?198:21+intensity*.28;
        green=mark?232:59+intensity*.42;
        blue=189+.4*intensity;
      }
      for(let row=-1; row<=1; row++) for(let col=-1;col<=1;col++){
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
    const state=vialCycle(phase);
    rgba.fill(0);
    depth.fill(-Infinity);
    for(const {move,links} of arms) {
      move(state);
      for(let i=0;i<links.length;i++) drawLink(mesh[i],links[i]);
    }
    const matrix=p=>view.translate(p.x,p.y,p.z).rotateSelf(0,p.angle*degrees,0);
    drawLink(bottle,matrix(state.bottle));
    drawLink(lid,matrix(state.cap));
    ctx.putImageData(image,0,0);
    ctx.globalCompositeOperation='destination-over';
    deck(ctx,state);
    for(const {plate} of arms) {
      ctx.fillStyle='#b2caff';
      ctx.fill(plate);
      ctx.translate(0,6);
      ctx.fillStyle='#263e68';
      ctx.fill(plate);
      ctx.translate(0,-6);
    }
    ctx.globalCompositeOperation='source-over';
    return state.phase;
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
  const finish=host.closest('.hero-camera') ? vialClock() : null;
  const play=host.querySelector('.scene-play');
  host.querySelector('.factory-viewport').append(canvas);
  const printing=matchMedia('print');
  let visible=false, paused=false, frame=0, elapsed=0, last;
  const timeline=finish && attachTimeline(host, t => {
    paused=true;
    finish.seek(t);
    paint(t);
    sync();
  });
  function paint(t) {
    const phase=draw(t);
    timeline?.(t,phase);
    if(host.dataset.phase!==phase) host.dataset.phase=phase;
  }
  paint(startPhase);
  function tick(time) {
    if(last===undefined) last=time;
    if(time-last>=32) {
      const delta=Math.min(time-last,80);
      elapsed+=delta;
      last=time;
      paint(finish ? finish(delta,window.scrollY/Math.max(1,window.innerHeight)) : (startPhase+elapsed/cycleMs)%1);
    }
    if(finish?.parked) sync();
    else frame=requestAnimationFrame(tick);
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
    const playing=active && !paused && !finish?.parked;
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
