import * as T from './assets/three.module.min.js';

// Keep the original lighting in a single reusable buffer. The full-screen pass
// reads it once for the continuous image and once at each dot's centre.
export function createField(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  });
  const size = new T.Vector2();
  const uniforms = {
    imageMap: {value: target.texture},
    viewSize: {value: size},
    focus: {value: new T.Vector2()},
    clock: {value: 0}
  };
  const screen = new T.Scene();
  const camera = new T.Camera();
  const pass = new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D imageMap;
      uniform vec2 viewSize, focus;
      uniform float clock;
      const vec3 luma = vec3(.2126, .7152, .0722);
      const vec3 black = vec3(.012, .016, .020);
      vec3 studio(vec2 uv) {
        vec3 rgb = toneMapping(texture2D(imageMap, uv).rgb);
        return linearToOutputTexel(vec4(rgb, 1.)).rgb;
      }
      void main() {
        vec3 raw = studio(coord);
        float y = dot(luma, raw);
        vec3 metal = mix(y * vec3(.79, .89, 1.10), raw, .46);

        // A fixed raster, with the size and colour of each point driven by
        // the metal passing beneath it. Only the periphery fully resolves to dots.
        float pitch = clamp(viewSize.x / 138., 2.85, 4.35);
        vec2 grid = (coord - .5) * viewSize / pitch;
        vec2 sampleUV = (floor(grid) + .5) * pitch / viewSize + .5;
        vec3 sampleColor = studio(sampleUV);
        float light = dot(sampleColor, luma);
        float radius = .115 + .335 * sqrt(light);
        float d = length(fract(grid) - .5);
        float aa = .55 * fwidth(grid.x);
        float point = 1. - smoothstep(radius - aa, radius + aa, d);
        vec3 ink = mix(vec3(.24, .45, .90), vec3(.91, .96, 1.), light);
        ink *= smoothstep(.005, .17, light) * (.5 + .85 * light);

        float r = length((coord - focus) * vec2(1.12, .91));
        float wave = .5 + .5 * cos(10. * coord.x - 6. * coord.y - 1.45 * clock);
        float dissolve = smoothstep(.125, .53, r + .085 * wave);
        float edge = max(abs(coord.x - .5), abs(coord.y - .5));
        float field = max(.77 * dissolve, smoothstep(.34, .48, edge));
        vec3 color = mix(metal, point * ink, field);
        gl_FragColor = vec4(black + color * (1. - smoothstep(.393, .485, edge)), 1.);
      }`
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), pass);
  quad.frustumCulled = false;
  screen.add(quad);

  return {
    resize(width, height) {
      size.set(width, height);
      target.setSize(renderer.domElement.width, renderer.domElement.height);
    },
    render(shot, job, time) {
      uniforms.focus.value.set(job === 'weld' ? .42 : .5, job === 'weld' ? .405 : .49);
      uniforms.clock.value = time;
      renderer.setRenderTarget(target);
      renderer.render(shot.scene, shot.camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    }
  };
}
