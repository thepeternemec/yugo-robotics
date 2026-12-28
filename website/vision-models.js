// Sample the contours of each concept in object space. The same set of points
// is reused across all three views so a change of industry needs no new assets.
const {sin, cos, sqrt, abs, pow, PI} = Math;
const tau=2*PI;
const mix=(a,b,t)=>a+(b-a)*t;
const count=65536;

function surface() {
  const points=[];
  function dot(x,y,z,tone) { points.push([x,y,z,tone]); }
  function grid(n,m,fn) {
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)fn(i/n,j/m);
  }
  function project(yaw,tilt) {
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
    for(const p of points) {
      const [x,y,z]=p, d=z*cos(yaw)-x*sin(yaw);
      p[0]=x*cos(yaw)+z*sin(yaw);
      p[1]=y*cos(tilt)-d*sin(tilt);
      p[2]=d*cos(tilt)+y*sin(tilt);
      l=Math.min(l,p[0]); r=Math.max(r,p[0]); b=Math.min(b,p[1]); t=Math.max(t,p[1]);
    }
    const scale=Math.min(2.07/(r-l),.84/(t-b));
    points.sort((a,b)=>a[0]-b[0]);
    const cloud=new Float32Array(count*4);
    for(let i=0;i<count;i++) {
      const [x,y,z,tone]=points[Math.floor(i*points.length/count)];
      cloud[i*4]=(x-(r+l)/2)*scale;
      cloud[i*4+1]=(y-(b+t)/2)*scale;
      cloud[i*4+2]=z*scale;
      cloud[i*4+3]=tone;
    }
    return cloud;
  }
  return {grid,dot,project};
}

// Smooth longitudinal sections through the hood, cabin and rear deck.
function section(stations,x) {
  let i=0;
  while(i<stations.length-2 && x>stations[i+1][0])i++;
  const a=stations[Math.max(i-1,0)], b=stations[i], c=stations[i+1], d=stations[Math.min(i+2,stations.length-1)];
  const span=c[0]-b[0], u=(x-b[0])/span;
  return b.slice(1).map((v,k)=>{
    const j=k+1;
    const m=span*(c[j]-a[j])/(c[0]-a[0]), n=span*(d[j]-b[j])/(d[0]-b[0]);
    return mix(v,c[j],u*u*(3-2*u))+u*(1-u)*((1-u)*m-u*n);
  });
}

function coupe() {
  const {dot,grid,project}=surface();
  // x, half-width, shoulder, centre height
  const body=[
    [-2.4,.74,.51,.55],[-2.25,.87,.62,.65],[-1.95,.965,.79,.74],
    [-1.52,1,.87,.78],[-.99,.968,.84,.86],[-.30,.951,.86,1.30],
    [.17,.955,.88,1.39],[.78,.975,.916,1.34],[1.54,1.01,.966,1.04],
    [1.97,.975,.91,.94],[2.30,.91,.855,.89]
  ];
  for(let i=0;i<=288;i++) {
    const x=mix(-2.4,2.3,i/288), [w,side,roof]=section(body,x);
    const wheel=Math.min(abs(x+1.49),abs(x-1.48));
    const arch=wheel<.466 ? .397+sqrt(.466**2-wheel**2):.145;
    // Curved bodywork, lower sill, and wheel openings.
    for(let j=0;j<=46;j++) {
      const u=j/46, y=mix(.14,side,u);
      if(y<arch)continue;
      const z=w-.048*sin(PI*u)-.062*pow(1-u,7)+.035*pow(Math.max(0,1-wheel/.56),3);
      let tone=.46+.25*cos(u*PI*2)+.18*(1-u);
      if(j<4 || abs(x+.56)<.012 || abs(x-.93)<.01 || abs(x-.23)<.009)tone=.98;
      if(j===39 || j===40)tone=.12;
      if(j===44&&((x>.012&&x<.17)||(x>.68&&x<.84)))tone=.98;
      dot(x,y,z,tone);
      if(x<-2.18||x>2.08)dot(x,y,-z,.58);
    }
    for(let j=-80;j<=80;j++){
      const u=j/80, v=abs(u), cabin=roof-side>.056;
      const crown=1-.12*v*v-.88*pow(v,6);
      const y=side+(roof-side)*crown+.012*(1-v);
      const front=x<-.225+.19*v*v;
      const glass=cabin&&((front||x>1.01)&&v<.77||v>.76&&v<.973&&!front&&x<1.38&&abs(x-.24)>.038);
      let tone=glass ? .795-.23*v+.08*sin(4*x):.23+.24*v+.085*cos(12*v);
      if(cabin&&(abs(v-.76)<.015||v>.973))tone=.96;
      if(cabin&&v>.755&&abs(x-.24)<.052)tone=.99;
      if(!cabin&&v>.68&&v<.73)tone=.82;
      if(x<-1.87&&v>.65&&v<.95&&abs(x+2.35-.41*(v-.65))<.054)tone=.05;
      dot(x,y,w*u,tone);
    }
  }
  // Front fascia, narrow lamps and intake.
  grid(122,38,(u,v)=>{
    const z=(u-.5)*1.48, a=abs(z);
    const x=-2.4-.047*sin(PI*v)+.074*pow(a/.74,4);
    const light=v>.73 && v<.86 && a>.34;
    const vent=v<.5 && v>.11 && (a<.45||a>.54);
    dot(x,.14+(.41-.04*pow(a/.74,6))*v,z,light ? .07:vent ? .985:.57+.14*cos(8*v));
  });
  for(const x of [-1.49,1.48]){
    const height=.418;
    grid(154,22,(u,v)=>{
      const a=tau*u,r=.313+.105*v;
      dot(x+r*cos(a),height+r*sin(a),.99+.024*sin(PI*v),.96-.19*v);
    });
    grid(154,15,(u,v)=>{
      const a=tau*u;
      dot(x+.418*cos(a),height+.418*sin(a),.99-.29*v,.94);
      if(v<.21 && sin(a)>-.54)dot(x+.458*cos(a),height+.458*sin(a),.99-.02*v,.75);
    });
    grid(124,23,(u,v)=>{
      const a=u*tau,r=.31*v;
      const spoke=abs(sin(5*(a-.5*v)))<.21;
      dot(x+r*cos(a),height+r*sin(a),spoke?1.002:.953, v>.93||spoke ? .26:v<.24 ? .8:.88);
    });
  }
  return project(.57,.235);
}

// Axial sections of a turbofan. Twisting the blade sections gives each blade
// a distinct leading edge and a concave pressure surface.
function turbine() {
  const {dot,grid,project}=surface();
  function shell(x0,x1,r0,r1,steps,shade) {
    grid(276,steps,(u,v)=>{
      const a=tau*u,r=mix(r0,r1,v);
      dot(mix(x0,x1,v),r*sin(a),r*cos(a),shade-.16*sin(a)+.045*sin(3*a));
    });
  }
  shell(-1.55,-1.23,1.05,1.18,19,.33);
  shell(-1.23,-.52,1.18,1.15,32,.37);
  shell(-.52,-.43,1.15,1.13,5,.88);
  shell(-.43,.05,1.13,1.06,22,.68);
  shell(.05,.35,1.06,.79,15,.34);
  shell(.35,1.49,.72,.56,40,.76);
  shell(1.49,1.65,.56,.63,8,.35);
  shell(1.65,2.07,.63,.53,17,.59);
  shell(2.07,2.46,.37,.11,10,.88);
  for(let i=0;i<8;i++)shell(.39+i*.14,.45+i*.14,.79-i*.019,.79-i*.019,4,i%2 ? .39:.49);
  // Rolled inlet lip and inner wall.
  shell(-1.55,-1.54,1.05,.97,7,.25);
  shell(-1.54,-1.24,.97,.94,12,.91);
  for(let i=0;i<22;i++) {
    grid(51,16,(u,v)=>{
      const angle=tau*(i+.98*v)/22+.47*u*u-.17*u;
      const r=.18+.775*u;
      dot(-1.38+.12*v+.045*sin(PI*u),r*sin(angle),r*cos(angle),.07+.95*v-.075*cos(4*angle));
    });
  }
  grid(96,28,(u,v)=>{
    const r=.206*sqrt(1-v*v), a=tau*u;
    dot(-1.31-.38*v,r*sin(a),r*cos(a),.75-.28*v-.2*sin(a));
  });
  return project(.91,.24);
}

function vials() {
  const {dot,grid,project}=surface();
  for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
    const raised=(i===1 && j===0);
    const x=i*.76,z=j*.77,y=raised ? .80:0;
    const bands=[[0,.22],[.055,.265],[.96,.265],[1.09,.154],[1.195,.154],[1.21,.231],[1.43,.231],[1.47,.202]];
    for(let k=0;k<bands.length-1;k++){
      const [lo,r]=bands[k], [hi,s]=bands[k+1];
      grid(66,Math.ceil((hi-lo)*30),(u,v)=>{
        const h=mix(lo,hi,v), a=u*tau, radius=mix(r,s,v);
        const shade=k>=5 ? .84:k===1&&h>.65 ? .12:.46;
        dot(x+radius*cos(a),y+h,z+radius*sin(a),shade+.14*cos(2*a)+(k===5 ? .12*cos(24*a):0));
      });
    }
    grid(57,9,(u,v)=>{
      dot(x+.202*v*cos(u*tau),y+1.47,z+.202*v*sin(u*tau),v>.72 ? .23:.67);
    });
  }
  for(const h of [0,.48]) {
    grid(182,6,(u,v)=>{
      for(const z of [-1.15,1.15])dot(3.83*(u-.5),h+.125*v,z,.66+.18*v);
    });
    grid(108,6,(u,v)=>{
      for(const x of [-1.915,1.915])dot(x,h+.125*v,2.3*(u-.5),.66+.18*v);
    });
    grid(165,96,(u,v)=>{
      const x=3.83*(u-.5), z=2.30*(v-.5);
      if(Math.hypot(x-.76*Math.round(x/.76),z-.77*Math.round(z/.77))>.32)dot(x,h+.125,z,.35);
    });
  }
  return project(.47,.26);
}

for(const build of [coupe,turbine,vials]) {
  const shape=build();
  self.postMessage(shape,[shape.buffer]);
}
self.close();
