// Regenerate the lightweight hero model after changing yam-v1.bin.
// I2RT YAM v1 © I2RT Robotics, MIT license in website/assets/yam-license.txt.
const fs = require('node:fs');
const assets = __dirname + '/../website/assets/';
const data = new Int16Array(fs.readFileSync(assets + 'yam-v1.bin').buffer);
const bytes = [];
let pos = 0;
for (const x0 of [0,0,.2,-2.44,.01,.68,1.106,1.106,1.106]) {
  const count = data[pos++], indices = data[pos++];
  const y0 = x0 === 0 ? 0 : (x0 === .2 || x0 === -2.44 ? 1.135 : 1.735);
  const vertices = Array.from({length:count}, () =>
    [data[pos++]/4000-x0, data[pos++]/4000-y0, data[pos++]/4000]);
  const cells = new Map();
  // Split each triangle on its longest edge, then average the samples in each voxel.
  function sample(a,b,c,normal) {
    const d = (u,v) => (u[0]-v[0])**2 + (u[1]-v[1])**2 + (u[2]-v[2])**2;
    const ab = d(a,b), bc = d(b,c), ca = d(c,a);
    const longest = Math.max(ab,bc,ca);
    if (longest > .056**2) {
      if (longest === bc) [a,b,c] = [b,c,a];
      else if (longest === ca) [a,b,c] = [c,a,b];
      const mid = a.map((v,i) => (v+b[i])/2);
      sample(a,mid,c,normal);
      sample(mid,b,c,normal);
      return;
    }
    const p = a.map((v,i) => (v+b[i]+c[i])/3);
    const key = p.map(v=>Math.round(v/.078)).join(',');
    if (!cells.has(key)) cells.set(key,[0,0,0,0,0,0,0]);
    const cell = cells.get(key);
    for(let i=0;i<3;i++){cell[i]+=p[i]; cell[3+i]+=normal[i];}
    cell[6]++;
  }
  for (let i=0; i<indices; i+=3) {
    const a=vertices[data[pos++]], b=vertices[data[pos++]], c=vertices[data[pos++]];
    const [x,y,z]=b.map((v,j)=>v-a[j]), [u,v,w]=c.map((v,j)=>v-a[j]);
    const n=[y*w-z*v,z*u-x*w,x*v-y*u];
    const len=Math.hypot(...n);
    if (len) sample(a,b,c,n.map(r=>r/len));
  }
  bytes.push(cells.size & 255,cells.size >> 8);
  for(const [x,y,z,nx,ny,nz,n] of cells.values()) {
    // Three 8-bit positions plus one byte for azimuth and elevation of the normal.
    const az=Math.round(Math.atan2(ny,nx)*16/Math.PI)&31;
    const el=Math.round((Math.atan2(nz,Math.hypot(nx,ny))/Math.PI+.5)*7);
    bytes.push(...[x,y,z].map(v=>Math.round(v*40/n)+128),az | el<<5);
  }
}
if(bytes.some(b=>b<0||b>255)||pos!==data.length) throw Error('Unexpected mesh format');
fs.writeFileSync(assets+'arm-points.bin',Buffer.from(bytes));
