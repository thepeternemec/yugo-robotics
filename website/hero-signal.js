// Decide before importing Three.js or allocating a GPU context. X sometimes
// supplies only the standard mobile WebView UA, or a t.co referrer.
window.yugoScenes = (() => {
  const ua = navigator.userAgent;
  const compact = matchMedia('(pointer: coarse), (max-width: 600px)').matches;
  const embedded = /\bTwitter\b|TwitterAndroid|TwitteriPhone|\bX for (iPhone|iPad|Android)\b/i.test(ua)
    || /iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)
    || /Android.*;\s*wv\b/.test(ua)
    || compact && /^https?:\/\/(?:[\w.-]+\.)?(?:t\.co|x\.com|twitter\.com)(?:\/|$)/i.test(document.referrer);
  const network = navigator.connection;
  let lite = embedded || !!network?.saveData || /^(slow-)?[23]g$/.test(network?.effectiveType)
    || navigator.deviceMemory <= 2 || !window.WebGL2RenderingContext
    || !window.IntersectionObserver || !window.ResizeObserver;
  const host = document.querySelector('[data-factory-scene]');
  if (compact && host?.hasAttribute('data-compact-pixels')) lite = true;
  const poster = host?.querySelector('.factory-fallback');
  const scenes = {
    compact,
    get lite() { return lite; },
    canRender(canvas) {
      if (lite || !canvas) return false;
      // Use the real canvas, never allocate a throwaway context to probe support.
      const studio = canvas.classList.contains('job-motion');
      try {
        return !!canvas.getContext('webgl2', {
          alpha: !studio, antialias: !studio && !compact, powerPreference: 'low-power'
        });
      } catch { return false; }
    }
  };

  async function loadCover() {
    if (!poster || lite) return;
    // Safari doesn't expose Network Information. Let the poster paint first
    // and switch to the point model if the image takes several seconds.
    if (!poster.complete) await new Promise(resolve => {
      const timer = setTimeout(finish,2400);
      function finish() {
        clearTimeout(timer);
        poster.removeEventListener('load',finish);
        poster.removeEventListener('error',finish);
        resolve();
      }
      poster.addEventListener('load',finish);
      poster.addEventListener('error',finish);
    });
    const timing = performance.getEntriesByName(poster.currentSrc).pop();
    if (!poster.complete || timing?.duration > 2400 || !scenes.canRender(host.querySelector('canvas'))) {
      lite = true;
      return;
    }
    await new Promise(requestAnimationFrame);
    return import('./factory-3d.js?v=precision-5');
  }
  // Recovery reuses the cover's decoded geometry and stays readable if it failed.
  scenes.recovery = async host => {
    const factory = await scenes.cover;
    if (!factory?.studioModels || !scenes.canRender(host.querySelector('canvas'))) {
      host.dataset.render = 'fallback';
      return;
    }
    try {
      const skills = await import('./recovery-3d.js?v=1');
      factory.initializeFactory(host, {models:factory.studioModels, skills, studioFinish:true});
    } catch {
      host.dataset.render = 'fallback';
    }
  };
  scenes.cover = loadCover().catch(() => undefined);
  // Embedded browsers keep their WebGL guard. Only load the small point
  // renderer if the cover is actually on screen and motion is welcome.
  if (poster && host.hasAttribute('data-duet') && window.DOMMatrix && window.IntersectionObserver) {
    scenes.cover.then(factory => {
      if (factory?.studioModels) return;
      lite = true;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      let visible = false;
      const near = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        start();
      });
      function start() {
        if (!visible || document.hidden || (reduced.matches && !host.matches('#architecture [data-duet-editor]'))) return;
        near.disconnect();
        reduced.removeEventListener('change',start);
        document.removeEventListener('visibilitychange',start);
        import('./duet-pixels.js?v=precision-5').then(m => m.playPixels(host,reduced))
          .catch(() => { /* Keep the accessible poster on a failed download. */ });
      }
      reduced.addEventListener('change',start);
      document.addEventListener('visibilitychange',start);
      near.observe(host);
    });
  }
  return scenes;
})();

// Keep the example transition independent of the WebGL renderer.
(() => {
  const word = document.querySelector('[data-hero-rotator]');
  if (!word || !window.IntersectionObserver) return;
  const words = [word.textContent, 'Change a rule', 'Sync two arms', 'Adapt a skill'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, visible = false, timer;
  function rotate() {
    index = (index + 1) % words.length;
    word.textContent = words[index];
    const timing = {duration: 360, easing: 'cubic-bezier(.15,.7,.25,1)'};
    word.animate?.([{transform:'translateY(.2em)', opacity:.65}, {transform:'translateY(0)', opacity:1}], timing);
  }
  function sync() {
    clearInterval(timer);
    if (visible && !document.hidden && !reduced.matches) timer = setInterval(rotate, 2850);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(word.parentElement);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();

(() => {
  const flow = document.querySelector('.software-flow');
  if (flow && window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      flow.classList.toggle('in-view', entry.isIntersecting);
    }).observe(flow);
  }
})();

// Read from the same timeline as the code panel, including user-edited spacing.
// Only mirror an instruction on a step or parameter change, never per frame.
(() => {
  const preview = document.querySelector('[data-hero-line]');
  const source = document.querySelector('#precision-program .duet-source');
  if (!preview || !source) return;
  const refresh = () => {
    const current = source.querySelector('.current');
    if (!current || preview.textContent === current.textContent) return;
    preview.replaceChildren(...Array.from(current.childNodes, node =>
      node.nodeName === 'I' ? node.cloneNode(true) : document.createTextNode(node.textContent)
    ));
  };
  new MutationObserver(refresh).observe(source, {
    attributes: true, attributeFilter: ['class'], childList: true, subtree: true
  });
  refresh();
})();
