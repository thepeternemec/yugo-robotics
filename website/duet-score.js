// Both renderers use the same physical joint angles and timing.
export const startPhase = .258, cycleMs = 8550;
const length=2.64, forearm=Math.hypot(2.45,.6), bias=Math.atan2(.6,2.45);
export function solveJoints(r,h,pitch,open,apply) {
  const cos=(r*r+h*h-length*length-forearm*forearm)/(2*length*forearm);
  const a=Math.acos(Math.max(-1,Math.min(1,cos)));
  const b=Math.atan2(h,r)+Math.atan2(forearm*Math.sin(a),length+forearm*Math.cos(a));
  apply(b-Math.PI,Math.PI-a-bias,pitch-b+a+bias,.24+.154*open);
}

// Three phrases match the cadence of the headline. Each beat specifies
// fingertip distance from centre, height, depth, then pitch, bank and roll
// in degrees. The second arm takes a different path in the middle phrase.
const score = [
  [ .44,1.67,1.36, 57,  3,  10],
  [ .91,2.52, .66, 54, -3,  72],
  [2.28,2.76, .69, 64, -4, 137],
  [3.19,1.91,1.60, 84, 19, 181],
  [2.85, .91,2.15, 96, 25, 217],
  [1.71, .66,1.81, 76,  8, 262],
  [ .46,1.61,1.14, 53, -3, 340],
  [1.05,2.52, .28, 44,  3, 372],

  [2.47,2.14, .71, 66, 17, 320],
  [2.90,1.22,1.72, 90, 25, 211],
  [1.69, .65,1.90, 79, 10, 108],
  [ .54,1.27,1.18, 53, -8,  32],
  [ .81,2.47, .28, 37, -2, -14],
  [2.17,2.86, .23, 45, 10, -98],
  [3.16,2.03,1.24, 78, 20,-202],
  [2.71, .96,2.22, 94, 18,-302],

  [1.36,1.10,1.73, 72,  6,-350],
  [ .68,1.98, .51, 45, -5,-288],
  [1.55,2.93, .12, 45,  3,-183],
  [2.77,2.69, .69, 70, 19, -80],
  [3.04,1.77,1.58, 88, 25,   5],
  [2.14,1.49,1.97, 88,  8, 118],
  [1.41,1.07,1.55, 74, -7, 217],
  [ .71, .76, .93, 61, -9, 130]
];

// Same entrance and exit velocity, with a counterpoint through the middle.
const answer = [
  [1.02,1.92,1.45, 69, -1, 314],
  [1.32, .91,1.96, 81,  9, 218],
  [2.69, .86,1.44, 85, 22, 118],
  [3.12,1.89, .78, 85, 20,  39],
  [2.59,2.62, .21, 53, 14, -44],
  [1.35,2.36, .65, 50, -2,-139],
  [ .52,1.49,1.45, 51, -5,-234],
  [1.04, .63,1.77, 65, 11,-299],
  [2.15, .81,1.28, 78, 12,-345]
];

const rad = Math.PI / 180;
export function performer(pose,side) {
  const keys=score.slice(), n=keys.length, v=new Float64Array(6);
  if(side>0)keys.splice(7,answer.length,...answer);
  return t=>{
    const beat=t*n, i=Math.floor(beat), f=beat-i;
    const a=keys[(i+n-1)%n], b=keys[i%n], c=keys[(i+1)%n], d=keys[(i+2)%n];
    for(let j=0;j<v.length;j++){
      const m=(c[j]-a[j])/2, k=(d[j]-b[j])/2, delta=c[j]-b[j];
      v[j]=b[j]+f*(m+f*(3*delta-2*m-k+f*(m+k-2*delta)));
    }
    const open=.58-.42*Math.cos(beat*Math.PI/2);
    const x=side*v[0], y=v[1], z=v[2], pitch=-rad*v[3], bank=side*rad*v[4];
    // Solve back from the fingertips, allowing for the lateral wrist offset.
    const dx=x-side*3.99, dz=z+1.23;
    const offset=-(2.565-.67)*Math.sin(bank);
    const reach=.67+(2.565-.67)*Math.cos(bank);
    const radial=Math.sqrt(dx*dx+dz*dz-offset*offset);
    const yaw=Math.atan2(offset,radial)-Math.atan2(dz,dx);
    pose.dance(yaw,radial-.2-reach*Math.cos(pitch),y-1.135-reach*Math.sin(pitch),
      pitch,bank,side*rad*v[5],open);
  };
}
