// The same small, indexed pixel portraits on About and the team slide.
// Sample once at display resolution, then reveal a few columns per frame.
(() => {
  const tones = ['#070b13','#121e33','#20365d','#385da4','#5984db',
                 '#84a7ee','#adc7fb','#d5e5ff','#f1f6ff'].map(hex =>
    [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)));
  const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const deck = document.body.classList.contains('pitch-page');

  function portrait(photo) {
    if (!photo.naturalWidth || !window.Path2D) return;
    const canvas = document.createElement('canvas');
    const w = canvas.width = deck ? 76 : 88;
    const h = canvas.height = deck ? 86 : 88;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const outline = photo.matches('[src$="peter-nemec.jpeg"]') &&
      document.querySelector('#peter-outline path');
    const side = h * (outline ? 1.14 : 1.08);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.translate((w - side) / 2 + (outline ? w * .015 : 0), -h * .07);
    ctx.scale(side / photo.naturalWidth, side / photo.naturalWidth);
    if (outline) ctx.clip(new Path2D(outline.getAttribute('d')));
    ctx.drawImage(photo, 0, 0);
    ctx.restore();

    const image = ctx.getImageData(0, 0, w, h);
    const data = image.data;
    const pixels = new Uint32Array(data.buffer);
    for (let i=0; i<pixels.length; i++) {
      const x = i % w, y = Math.floor(i / w), j = i * 4;
      const dither = (bayer[(y % 4) * 4 + x % 4] - 7.5) / 16;
      const luminance = (.21 * data[j] + .72 * data[j+1] + .07 * data[j+2]) / 255;
      // Preserve the eyes and hairline, with a coarser pattern on the jacket.
      const tone = luminance * (outline ? 8.9 : 8.4) + dither * (y < h * .61 ? .76 : 1.25);
      const level = Math.max(0, Math.min(tones.length - 1, Math.round(tone)));
      if (data[j+3] < 180) {
        const light = 1 - Math.hypot((x / w - .5) * 1.7, y / h - .64);
        data.set(tones[Math.max(0, Math.round(light * 2.55 + dither * 1.1))], j);
      } else {
        data.set(tones[level], j);
      }
      data[j+3] = 255;
    }
    ctx.putImageData(image,0,0);
    canvas.setAttribute('aria-hidden','true');
    photo.after(canvas);
    if (deck || reduced.matches || !window.IntersectionObserver || navigator.connection?.saveData) return;

    // One pass from a coarse mosaic to the finished portrait. No idle render loop.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const final = pixels.slice();
      const start = performance.now();
      let previous = -1;
      function resolve(now) {
        const step = Math.max(0, Math.floor((now - start) / 40));
        if (step >= 20 || reduced.matches || document.hidden) {
          pixels.set(final);
          ctx.putImageData(image,0,0);
          return;
        }
        if (step !== previous) {
          for (let i=0; i<pixels.length; i++) {
            const x = i % w, y = Math.floor(i / w);
            const edge = x + y * .24 + bayer[(y % 4) * 4 + x % 4] - step * 7;
            const size = edge > 30 ? 4 : edge > 0 ? 2 : 1;
            pixels[i] = final[i - x % size - (y % size) * w];
          }
          ctx.putImageData(image,0,0);
          previous = step;
        }
        requestAnimationFrame(resolve);
      }
      resolve(start);
    }, {threshold:.18});
    observer.observe(canvas);
  }

  for (const photo of document.querySelectorAll('#founders .portrait img')) {
    if (photo.complete) portrait(photo);
    else photo.addEventListener('load', () => portrait(photo), {once:true});
  }
})();
