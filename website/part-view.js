// Orthographic point cloud of the simulated pick-and-place cell. The code
// highlighter, grid cursor and arm all use the same time in skill-grid.js.
(() => {
  const panel = document.querySelector('[data-part-view]');
  const canvas = panel?.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  // Limit the backing buffers and vertex count on small screens.
  const compact = matchMedia('(max-width: 680px)').matches;
  if (compact) { canvas.width = 640; canvas.height = 400; }
  const w = canvas.width, h = canvas.height, scale = w / 512;
  const tilt = .4, rise = Math.sqrt(1 - tilt * tilt);
  const upper = 133, lower = 140;
  const base = [-70, 0, 0], shoulder = [-70, 0, 49];
  const feed = [0, 146, 0], check = [-160, 112, 0], pack = [160, 112, 0];
  const up = [0,0,1], across = [1,0,0];
  const {cos, sin, hypot} = Math;
  const silver = [177,205,252], steel = [75,103,156], dark = [37,53,85];
  const blue = [73,125,244], mint = [146,245,222];
  let image, depth, fixed, fixedDepth, links, joint, wrist, tool, finger, rail, bearing;

  // Sample each lathed surface once in its own joint frame.
  function lathe(profile, spacing = 1.24) {
    if (compact) spacing *= 1.28;
    const cloud = [];
    for (let k=1; k<profile.length; k++) {
      const [z,r] = profile[k-1], [top,radius,color] = profile[k];
      const dz = top-z, dr = radius-r, length = hypot(dz,dr);
      const rows = Math.ceil(length/spacing);
      for (let j=0; j<rows; j++) {
        const a = r + dr*j/rows, b = z + dz*j/rows;
        const count = Math.ceil(2*Math.PI*a/spacing);
        for (let i=0; i<count; i++) {
          const angle = 2*Math.PI*(i + .5*(j%2))/count;
          const x = cos(angle), y = sin(angle);
          cloud.push(x*a,y*a,b,x*dz/length,y*dz/length,-dr/length,...color);
        }
      }
    }
    return new Float32Array(cloud);
  }

  // Orient the local Z axis along the link. Depth testing hides the rear
  // surfaces, even when the wrist crosses the pedestal or the jaws close.
  function draw(cloud, origin, axis=up) {
    const [ox,oy,oz] = origin;
    const [a,b,c] = axis;
    const radial = hypot(a,b);
    const u = radial ? b/radial : 1, v = radial ? -a/radial : 0;
    const pixels = image.data;
    for (let i=0; i<cloud.length; i+=9) {
      const nx = u*cloud[i+3] - v*c*cloud[i+4] + a*cloud[i+5];
      const ny = v*cloud[i+3] + u*c*cloud[i+4] + b*cloud[i+5];
      const nz = -radial*cloud[i+4] + c*cloud[i+5];
      const facing = ny*rise+nz*tilt;
      if (facing < 0) continue;
      const x = ox + u*cloud[i] - v*c*cloud[i+1] + a*cloud[i+2];
      const y = oy + v*cloud[i] + u*c*cloud[i+1] + b*cloud[i+2];
      const z = oz - radial*cloud[i+1] + c*cloud[i+2];
      const px = Math.round(w/2+x*scale), py = Math.round((205+y*tilt-z*rise)*scale);
      if (py<0 || py>=h-1 || px<0 || px>=w-1) continue;
      const d = y*rise + z*tilt;
      const light = .33 + .74*Math.max(0, -.46*nx+.4*ny+.8*nz);
      const rim = 1-facing;
      const edge = 83*rim*rim + 48*Math.max(0, nx*.84 + nz*.45 - .56);
      const p = py*w + px;
      for (let j=0;j<4;j++) {
        const index = p + (j&1) + (j>1 ? w : 0);
        if (depth[index] > d) continue;
        depth[index] = d;
        pixels[4*index] = light*cloud[i+6]+edge*.72;
        pixels[4*index+1] = light*cloud[i+7]+edge*.88;
        pixels[4*index+2] = light*cloud[i+8]+edge+10;
        pixels[4*index+3] = 255;
      }
    }
  }

  function build() {
    image = ctx.createImageData(w,h);
    depth = new Float32Array(w*h).fill(-500);
    draw(lathe([[0,37],[5,37,dark],[7,35,silver],[7,28,steel],[9,27,dark],
      [11,27,blue],[25,27,steel],[30,22,silver],[37,18,steel],[37,0,dark]]),base);
    for (const [pos, color] of [[feed,silver],[check,mint],[pack,blue]]) {
      draw(lathe([[0,40],[6,40,dark],[8,40,color],[11,40,steel],[12,39,silver],
        [12,34,steel],[12,32,color],[12,0,dark]],1.45), pos);
    }
    fixed = image.data.slice();
    fixedDepth = depth.slice();
    links = [upper,lower].map((length,i) => lathe([[0,14],[18,14,dark],[21,16,steel],
      [25,16,silver],[29,16,blue],[length-30,12,i ? steel : silver],
      [length-26,12,steel],[length-24,12,silver],[length-21,10,dark],[length,10,steel]]));
    joint = lathe([[-22,0],[-22,10,steel],[-22,15,silver],[-18,19,steel],
      [-12,19,dark],[-10,19,blue],[13,19,steel],[15,19,dark],[18,19,steel],
      [21,16,silver],[21,12,dark],[22,11,blue],[22,8,blue],[22,0,dark]]);
    wrist = lathe([[-14,0],[-14,9,steel],[-11,13,silver],[9,13,steel],
      [13,10,silver],[13,7,blue],[14,6,dark],[14,0,steel]]);
    tool = lathe([[-37,0],[-37,16,dark],[-31,16,steel],[-30,15,silver],
      [-30,10,dark],[-26,10,blue],[-23,10,steel],[-21,9,silver],[-6,9,dark]]);
    rail = lathe([[-33,0],[-33,4,silver],[33,4,steel],[33,0,silver]]);
    finger = lathe([[-14,0],[-14,3,steel],[3,3,silver],[3,0,steel]],.94);
    bearing = lathe([[0,10],[0,20,steel],[1,21,silver],[10,21,silver],
      [12,19,silver],[12,16,steel],[10,15,dark],[10,12,silver],[12,12,steel],
      [12,9,silver],[11,8,silver],[1,8,dark],[0,10,steel]],.86);
  }

  const ease = t => t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
  panel.drawCycle = (t, inspect) => {
    if (!image) build();
    image.data.set(fixed);
    depth.set(fixedDepth);
    const dest = inspect ? check : pack;
    const move = ease((t-.31)/.24) - ease((t-.81)/.19);
    const lift = 42*(1 - ease(t/.1) + ease((t-.16)/.14)
      - ease((t-.55)/.12) + ease((t-.72)/.09));
    const grip = ease((t-.1)/.06) - ease((t-.67)/.05);
    const x = dest[0]*move, y = feed[1] + (dest[1]-feed[1])*move;
    const hand = [x,y,75+lift];

    // Solve the elbow-up configuration in the rotating shoulder plane.
    const dx = x-shoulder[0], dz = hand[2]-shoulder[2];
    const radius = hypot(dx,y), reach = hypot(radius,dz);
    const along = (upper**2 - lower**2 + reach**2)/(2*reach);
    const height = Math.sqrt(Math.max(0,upper**2 - along**2));
    const offset = (along*radius-height*dz)/reach;
    const elbow = [shoulder[0]+dx*offset/radius, y*offset/radius,
      shoulder[2]+(along*dz + height*radius)/reach];
    const axle = [y/radius,-dx/radius,0];
    draw(links[0],shoulder,elbow.map((n,i)=>(n-shoulder[i])/upper));
    draw(links[1],elbow,hand.map((n,i)=>(n-elbow[i])/lower));
    draw(joint, shoulder, axle);
    draw(joint, elbow, axle);
    draw(wrist, hand, axle);
    draw(tool, hand);
    draw(rail, [x,y,34+lift], across);
    for (const side of [-1,1]) {
      const gap = side*(31-7*grip);
      draw(finger,[x+gap,y,31+lift]);
    }
    if (t<.67) draw(bearing, [x,y,12+(t<.16 ? 0 : lift)]);
    else draw(bearing, [dest[0],dest[1],12]);
    if (t>.83) draw(bearing,[0,feed[1],12]);
    ctx.putImageData(image,0,0);
  };
  panel.hidden = false;
})();
