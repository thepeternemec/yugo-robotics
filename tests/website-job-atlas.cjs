// Bake separate moving parts from the production orthographic 3D scenes.
// Run from the repository root with the same Playwright setup as website-factory.cjs.
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server = http.createServer((req,res) => {
  const name = new URL(req.url,'http://localhost').pathname;
  if (name === '/') return res.end('<!doctype html><body></body>');
  if (!/^\/(assets\/three\.module\.min|job-[a-z-]+)\.js$/.test(name)) return res.writeHead(404).end();
  res.setHeader('content-type','text/javascript');
  fs.createReadStream('website'+name).pipe(res);
});

(async () => {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    const data=await page.evaluate(async () => {
      const T=await import('/assets/three.module.min.js');
      const {shot,environment}=await import('/job-studio.js');
      const {createAssembly}=await import('/job-assemble.js');
      const {createPaint}=await import('/job-paint.js');
      const {createWeld}=await import('/job-weld.js');
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
      renderer.setSize(528,528,false);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.05;
      const lights=environment(renderer);
      const atlas=document.createElement('canvas');
      atlas.width=atlas.height=3*528;
      const ctx=atlas.getContext('2d');
      function setup(build,time) {
        const {scene,camera,animate}=shot(build,lights);
        animate(time);
        camera.updateMatrixWorld();
        const parts=scene.children.filter(c=>!c.isLight);
        function layer(index,nodes,origin,offset=0) {
          const center=origin ? camera.worldToLocal(origin.position.clone()) : new T.Vector3();
          for(const node of parts) node.visible=nodes.includes(node);
          camera.left=center.x-352; camera.right=center.x+352;
          camera.bottom=center.y+offset-352; camera.top=center.y+offset+352;
          camera.updateProjectionMatrix();
          renderer.render(scene,camera);
          ctx.drawImage(renderer.domElement,index%3*528,Math.floor(index/3)*528);
        }
        return {parts,layer,animate};
      }
      const weld=setup(createWeld,(Math.PI/2-.85)/1.08);
      const torch=weld.parts.find(n=>n.isGroup);
      weld.layer(0,weld.parts.slice(0,weld.parts.indexOf(torch)));
      weld.layer(1,[torch],torch,230);

      const paint=setup(createPaint,0);
      const [panel,nozzle]=paint.parts;
      paint.layer(2,[panel]);
      nozzle.children.slice(1).forEach(n=>n.visible=false);
      paint.layer(3,[nozzle],nozzle,216);

      const assembly=setup(createAssembly,0);
      const [motor,,bearing,tool]=assembly.parts;
      const jaws=tool.children.filter(n=>n.isGroup && n!==tool.children[0]);
      if(jaws.length!==2) throw Error('Expected two independently moving fingers');
      assembly.layer(4,[motor],motor,-172);
      assembly.layer(5,[bearing],bearing);
      for(const n of tool.children) n.visible=!jaws.includes(n);
      assembly.layer(6,[tool],tool,295);
      for(const n of tool.children) n.visible=jaws.includes(n);
      assembly.layer(7,[tool],tool);
      assembly.animate(2);
      assembly.layer(8,[motor,bearing],motor,-172);
      return atlas.toDataURL('image/webp',.84).split(',')[1];
    });
    fs.writeFileSync('website/assets/job-layers.webp',Buffer.from(data,'base64'));
  } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exit(1)});
