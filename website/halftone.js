// Both studio close-ups and the opening duet use the same light-dependent dots.
export const halftone = `
  vec3 halftone(vec2 grid, float light) {
    float radius = .115 + .335 * sqrt(light);
    float d = length(fract(grid) - .5);
    float aa = .55 * fwidth(grid.x);
    float point = 1. - smoothstep(radius - aa, radius + aa, d);
    vec3 ink = mix(vec3(.24, .45, .90), vec3(.91, .96, 1.), light);
    ink *= smoothstep(.005, .17, light) * (.5 + .85 * light);
    return point * ink;
  }
`;
