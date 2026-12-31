import { seam, weldAngle, crown, sprayX, assemblyPose, half } from './job-paths.js';

// Same orthographic cameras as the studio. Project the tool and workpiece
// independently so depth changes and finger travel survive the small viewport.
function camera(x,y,z) {
  const horizontal = Math.hypot(x,z), distance = Math.hypot(x,y,z);
  const c=z/horizontal, s=x/horizontal, up=horizontal/distance, tilt=y/distance;
  return (x,y,z=0) => [c*x-s*z, tilt*(s*x+c*z)-up*y];
}
const weldView = camera(-530,610,1800);
const motorView = camera(310,910,1760);
const contact = time => weldView(...seam(weldAngle(time)));

// Precompute the screen-space dot pattern and soft edges once per size.
function raster(w,h,pitch) {
  const mask=document.createElement('canvas'), cell=document.createElement('canvas');
  mask.width=w; mask.height=h;
  cell.width=cell.height=pitch;
  const dot=cell.getContext('2d'), ctx=mask.getContext('2d');
  dot.fillStyle='#030713c4';
  dot.fillRect(0,0,pitch,pitch);
  dot.globalCompositeOperation='destination-out';
  dot.beginPath();
  dot.arc(pitch/2,pitch/2,pitch*.344,0,Math.PI*2);
  dot.fillStyle='black';
  dot.fill();
  ctx.fillStyle=ctx.createPattern(cell,'repeat');
  ctx.fillRect(0,0,w,h);
  const focus=ctx.createRadialGradient(w*.48,h*.53,w*.08,w*.48,h*.53,w*.55);
  focus.addColorStop(0,'#0001');
  focus.addColorStop(.82,'#000f');
  ctx.globalCompositeOperation='destination-in';
  ctx.fillStyle=focus;
  ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  for(const [x,y] of [[w,0],[0,h]]) {
    const fade=ctx.createLinearGradient(0,0,x,y);
    for(const t of [0,.025,.13,.87,.975,1]) {
      fade.addColorStop(t, t===0 || t===1 ? '#030405' : t===.13 || t===.87 ? '#03040500' : '#030405ef');
    }
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,w,h);
  }
  return mask;
}

export async function createPixels(canvas) {
  const atlas=new Image();
  atlas.src='/assets/job-layers.webp';
  await atlas.decode();
  const ctx=canvas.getContext('2d',{alpha:false});
  const particles=Array.from({length:220},(_,i)=>({
    seed:(i*.618034)%1, spread:Math.sin(i*12.32), speed:(i*.3713)%1
  }));
  // Each independently rendered layer spans 704 studio units.
  const tile=atlas.naturalWidth/3;
  function layer(id,x=0,y=0,offset=0,side=0) {
    const sx=(id%3+(side>0 ? .5 : 0))*tile;
    const sy=Math.floor(id/3)*tile, portion=side ? .5 : 1;
    ctx.drawImage(atlas,sx,sy,tile*portion,tile,x-(side>0 ? 0 : 352),y-offset-352,704*portion,704);
  }
  function glow(x,y,r,center,edge) {
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,center);
    light.addColorStop(.35,edge);
    light.addColorStop(1,'#335eff00');
    ctx.fillStyle=light;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function weld(time, tilt) {
    layer(0);
    const [x,y]=contact(time);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate((weldAngle(time)-.62)*.075 - tilt);
    layer(1,0,0,230);
    ctx.restore();
    ctx.globalCompositeOperation='lighter';
    // Launch from the torch position at emission, then let each spark fall.
    for(let i=0;i<58;i++) {
      const {seed,spread,speed}=particles[i];
      const life=.16+speed*.27, age=(time+seed)%life, f=age/life;
      const [a,b]=contact(time-age);
      const angle=.08+seed*3.35, velocity=380+630*speed;
      const vx=velocity*Math.cos(angle), vy=-velocity*Math.sin(angle);
      const u=a+vx*age, v=b+vy*age+460*age*age;
      const dt=Math.min(.024,age);
      ctx.strokeStyle=i%4 ? '#ffc290' : '#b4e5ff';
      ctx.lineWidth=2.1+spread*.6;
      ctx.globalAlpha=Math.sqrt(1-f);
      ctx.beginPath();
      ctx.moveTo(u,v);
      ctx.lineTo(u-vx*dt,v-(vy+920*age)*dt);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
    glow(x,y,60+4*Math.sin(time*16),'#ffffff','#568fffab');
    glow(x,y,20,'#ffffff','#dffaffdc');
    ctx.globalCompositeOperation='source-over';
  }

  function paint(time, tilt) {
    layer(2);
    const x=sprayX(time), y=22-crown(x);
    const nx=.52-x*.00032, k=193/Math.hypot(nx,.82,.55);
    // Pivot around the spray footprint, keeping the nozzle at a fixed distance.
    const angle=Math.atan2(nx,.82)-tilt, length=k*Math.hypot(nx,.82);
    const u=x+Math.sin(angle)*length, v=y-Math.cos(angle)*length;
    ctx.save();
    ctx.translate(u,v);
    // Positive screen rotation tips local +Y leftwards, back toward (x,y).
    ctx.rotate(angle);
    // Blue fan widens from the nozzle to the moving footprint on the panel.
    const ink=ctx.createLinearGradient(0,0,0,length);
    ink.addColorStop(0,'#a4e7ffed');
    ink.addColorStop(.35,'#408aff99');
    ink.addColorStop(.85,'#286cff55');
    ink.addColorStop(1,'#184aff00');
    ctx.fillStyle=ink;
    for(let i=1;i<=8;i++) {
      ctx.globalAlpha=.18;
      ctx.beginPath();
      ctx.moveTo(-4,0);
      ctx.lineTo(4,0);
      ctx.lineTo(i*11,length);
      ctx.lineTo(-i*11,length);
      ctx.fill();
    }
    ctx.fillStyle='#a1d9ff';
    for(const {seed,speed,spread} of particles) {
      const d=(time*(1.9+speed*1.6)+seed)%1;
      ctx.globalAlpha=(1-d)*.75;
      ctx.fillRect(spread*(4+75*d)*speed,d*length,2,2);
    }
    ctx.restore();
    ctx.globalCompositeOperation='lighter';
    glow(x,y,112,'#447aff9c','#1147ff55');
    ctx.globalCompositeOperation='source-over';
    ctx.save();
    ctx.translate(u,v);
    ctx.rotate(angle - Math.atan2(.52+103*.00032,.82));
    layer(3,0,0,216);
    ctx.restore();
  }

  const [baseX,baseY]=motorView(1,0);
  function assemble(time, yaw) {
    const {t,height,spread,down,motorX,nextX}=assemblyPose(time);
    // The seated bearing travels with its motor while the open jaws retract.
    if (t>=1.64 && t<4.53) layer(8,...motorView(motorX,0),-172);
    else layer(4);
    if (motorX<0) layer(4,...motorView(nextX,0),-172);
    if (t<1.64 || t>=4.53) {
      layer(5,...motorView(0,height));
      // Reveal the spindle through the bore as the race slides over it.
      if(t<1.64 && down < -16) {
        const [,top]=motorView(0,down+half);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-37,-6,74,Math.max(0,top+6));
        ctx.clip();
        layer(4,0,0,-172);
        ctx.restore();
      }
    }
    // Project the rotating jaw axis while keeping vertical travel straight.
    const [cx,cy]=motorView(0,height);
    const [dx,dy]=motorView(Math.cos(yaw),0,-Math.sin(yaw));
    ctx.save();
    ctx.translate(cx,cy);
    ctx.transform(dx/baseX,(dy-baseY)/baseX,0,1,0,0);
    for (const side of [-1,1]) layer(7,...motorView(side*spread,0),0,side);
    ctx.restore();
    layer(6,cx,cy,295);
  }

  const shots={weld,paint,assemble};
  let mask;
  return (job,time,width,height,angle=0) => {
    const ratio=Math.min(devicePixelRatio || 1,1.5,540/width);
    const w=Math.round(width*ratio), h=Math.round(height*ratio);
    if (!mask || canvas.width!==w || canvas.height!==h) {
      canvas.width=w; canvas.height=h;
      mask=raster(w,h,Math.max(3,Math.round(ratio*3.2)));
    }
    ctx.fillStyle='#030405';
    ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.translate(w/2,h/2);
    const scale=Math.min(w/664,h/480);
    ctx.scale(scale,scale);
    shots[job](time,angle);
    ctx.restore();
    ctx.drawImage(mask,0,0);
  };
}
