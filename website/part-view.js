// A section through each race, revolved around the axle. Draw the point cloud
// locally, without another WebGL context, model download or video decoder.
(() => {
  const panel = document.querySelector('[data-part-view]');
  const canvas = panel?.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const {width:w, height:h} = canvas;
  const tau = Math.PI * 2;
  const cos = Math.cos, sin = Math.sin;
  const scale = w * .423;
  const tilt = .58, rise = Math.sqrt(1 - tilt*tilt), roll = -.32;
  const c = cos(roll), s = sin(roll);
  let frame, depth, rimPixels, rimDepth, surface, balls;
  let visible = false, rotation = 0, last = 0, timer;

  function race(profile, n) {
    const points = [];
    for (let k=1; k<profile.length; k++) {
      const [r, z] = profile[k-1], [radius, top] = profile[k];
      const dr = radius-r, dz = top-z, length = Math.hypot(dr, dz);
      const rows = Math.ceil(length * 78);
      for (let row=0; row<rows; row++) {
        const a = r+dr*row/rows, b = z+dz*row/rows;
        for (let i=0; i<n; i++) {
          const x = cos(i*tau/n), y = sin(i*tau/n);
          points.push(a*x,a*y,b,x*dz/length,y*dz/length,-dr/length,row ? .85 : 1.4);
        }
      }
    }
    return new Float32Array(points);
  }

  function build() {
    frame = ctx.createImageData(w,h);
    depth = new Float32Array(w*h);
    // Cache the fixed outer race, including which moving points it occludes.
    depth.fill(-2);
    const rim = race([[.84,-.176],[.98,-.176],[1,-.15],[1,.15],[.978,.176],
      [.947,.176],[.943,.17],[.936,.176],[.866,.176],[.839,.15],[.839,-.176]], 488);
    project(rim,0);
    rimPixels = frame.data.slice();
    rimDepth = depth.slice();
    surface = race([[.37,-.15],[.39,-.176],[.54,-.176],[.564,-.15],[.564,.15],
      [.54,.176],[.422,.176],[.417,.17],[.41,.176],[.391,.176],[.37,.15],[.37,-.15]], 280);
    const points = [];
    for (let i=0; i<12; i++) {
      const x = .702*cos(tau*i/12), y = .702*sin(tau*i/12);
      for (let lat=1; lat<24; lat++) {
        const polar = Math.PI*lat/24;
        const count = Math.ceil(62*sin(polar));
        for (let j=0; j<count; j++) {
          const nx = sin(polar)*cos(tau*j/count), ny = sin(polar)*sin(tau*j/count), nz=cos(polar);
          points.push(x+.137*nx,y+.137*ny,.137*nz,nx,ny,nz,1.22);
        }
      }
    }
    balls = new Float32Array(points);
  }

  function project(points, angle) {
    const u = cos(angle), v = sin(angle), pixels = frame.data;
    for (let i=0; i<points.length; i+=7) {
      const nx = u*points[i+3]-v*points[i+4], ny = v*points[i+3]+u*points[i+4], nz = points[i+5];
      const facing = ny*rise+nz*tilt;
      if (facing<0) continue;
      const x = u*points[i]-v*points[i+1], y = v*points[i]+u*points[i+1], z = points[i+2];
      const vertical = y*tilt-z*rise;
      const px = Math.round(w/2+scale*(x*c-vertical*s));
      const py = Math.round(h/2+scale*(x*s+vertical*c));
      const d = y*rise+z*tilt;
      const light = Math.max(0, .38-.45*nx+.3*ny+.55*nz);
      const intensity = Math.min(1, (.13 + light*.55 + .3*Math.pow(facing,10)) * points[i+6]);
      const index = py*w+px;
      for (let j=0;j<4;j++) {
        const p = index + (j&1) + (j>1 ? w : 0);
        if (depth[p] > d) continue;
        depth[p] = d;
        pixels[p*4] = 14 + 206*intensity*intensity;
        pixels[p*4+1] = 57 + 185*intensity;
        pixels[p*4+2] = 148 + 130*intensity;
        pixels[p*4+3] = 140 + 185*intensity;
      }
    }
  }

  function render() {
    frame.data.set(rimPixels);
    depth.set(rimDepth);
    project(surface,rotation);
    project(balls,rotation*.4);
    ctx.putImageData(frame,0,0);
  }

  function tick(now) {
    if (now-last >= 48) {
      rotation += Math.min(80,now-last)*.00026;
      last = now;
      render();
    }
    timer = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(timer);
    if (!visible || document.hidden) return;
    if (!frame) { build(); render(); }
    if (panel.hasAttribute('data-playing')) {
      last = performance.now();
      timer = requestAnimationFrame(tick);
    }
  }
  panel.hidden = false;
  new MutationObserver(sync).observe(panel, {attributes:true, attributeFilter:['data-playing']});
  document.addEventListener('visibilitychange',sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; sync(); }).observe(panel);
  } else { visible = true; sync(); }
})();
