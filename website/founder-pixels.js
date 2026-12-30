// A single low-resolution layer per portrait. Keep the original for detail and print.
for (const photo of document.querySelectorAll('#founders .portrait img')) {
  function addPixels() {
    if (!photo.naturalWidth) return;
    const pixels = document.createElement('canvas');
    pixels.width = 72;
    pixels.height = Math.round(pixels.width * photo.naturalHeight / photo.naturalWidth);
    const ctx = pixels.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, 0, 0, pixels.width, pixels.height);
    pixels.setAttribute('aria-hidden', 'true');
    photo.after(pixels);
  }
  if (photo.complete) addPixels();
  else photo.addEventListener('load', addPixels, { once: true });
}
