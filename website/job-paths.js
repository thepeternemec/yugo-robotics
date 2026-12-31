// Coordinates and timing shared by the 3D studio and its orthographic mobile view.
export const rootX = -176, axisY = -204, mainR = 128, branchR = 113;
export function seam(a) {
  const h = branchR * Math.cos(a);
  return [rootX + Math.sqrt(mainR * mainR - h * h), axisY + h, branchR * Math.sin(a)];
}
export const weldAngle = t => .62 + .525 * Math.cos(t * 1.08 + .85);
export const crown = x => -77 - .00036 * (x - 295) ** 2;
export const sprayX = t => -103 + Math.sin(t * 1.21) * 120;

export const seat = -151, half = 25, cycle = 5.3;
const fitted = seat + half;
function step(t, start, end) {
  const x = Math.min(1, Math.max(0, (t-start)/(end-start)));
  return x*x*x*(x*(x*6 - 15) + 10);
}

export function assemblyPose(time) {
  const t = time % cycle;
  const approach = 92, clearance = 450, pitch = 795;
  const down = approach + (fitted-approach)*step(t,.12,1.64);
  const spread = 28*(step(t,1.81,2.25) - step(t,3.46,3.82));
  const retract = step(t,2.34,3.42);
  const arrive = step(t,4.23,cycle);
  const index = step(t,3.33,4.53);
  const height = down + (clearance-fitted)*retract - (clearance-approach)*arrive;
  return {t, down, spread, height, motorX:-pitch*index, nextX:pitch*(1-index)};
}
