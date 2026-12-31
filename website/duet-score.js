// Both renderers use the same physical joint angles and timing.
export const cycleMs = 24200;
const length=2.64, forearm=Math.hypot(2.45,.6), bias=Math.atan2(.6,2.45);
export function solveJoints(r,h,pitch,open,apply) {
  const cos=(r*r+h*h-length*length-forearm*forearm)/(2*length*forearm);
  const a=Math.acos(Math.max(-1,Math.min(1,cos)));
  const b=Math.atan2(h,r)+Math.atan2(forearm*Math.sin(a),length+forearm*Math.cos(a));
  apply(b-Math.PI,Math.PI-a-bias,pitch-b+a+bias,.24+.154*open);
}

const half=cycleMs/2000;
const mix=(a,b,u)=>a+(b-a)*u;
function ease(t,a,b) {
  const x = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*x*(x*(6*x-15)+10);
}
// Settle at the next supported endpoint during the landing close-up.
// Reverse scrolling resumes the cycle without jumping between poses.
export function duetClock(initial) {
  let seconds = cycleMs*initial/1000, anchor, stop, speed = 1, manual = false;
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
    // Ease into the close-up instead of cutting directly to triple speed.
    if (anchor === undefined) {
      speed += (1-speed)*(1-Math.exp(-7*dt));
      seconds += speed*dt;
    }
    else {
      const target = mix(anchor,stop,ease(zoom,.08,.54));
      const lead = Math.max(0,target-seconds);
      const pace = 1 + 2.45*Math.tanh(lead*.65);
      speed += (pace-speed)*(1-Math.exp(-6*dt));
      seconds = Math.min(stop,seconds + dt*speed);
      if (seconds === stop) speed = 1;
    }
    advance.parked = anchor !== undefined && seconds >= stop;
    return (seconds/(2*half))%1;
  }
  advance.seek = fraction => {
    speed = 1;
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

// Solve each arm from its tool position and wrist orientation.
export function driveTool(pose,side,p,offset=1.766) {
  const {tilt,angle}=p;
  const sin=Math.sin(tilt), cos=Math.cos(tilt);
  const dx=p.x-side*3.99-offset*sin*Math.cos(angle);
  const dz=p.z+1.23+offset*sin*Math.sin(angle);
  const yaw=-Math.atan2(dz,dx), a=angle-yaw;
  const pitch=Math.atan2(-cos,Math.cos(a)*sin);
  const bank=Math.asin(Math.sin(a)*sin);
  // Project the part axis onto the wrist's local YZ plane after banking.
  const roll=Math.atan2(-Math.sin(a)*cos,Math.cos(a));
  const r=Math.hypot(dx,dz)-.2-.67*Math.cos(pitch);
  const h=p.y+offset*cos-1.135-.67*Math.sin(pitch);
  const wrist=p.wrist ?? (roll+(p.spin ?? 0));
  pose(yaw,r,h,pitch,wrist,(p.gap-.24)/.154,bank);
  return wrist;
}
