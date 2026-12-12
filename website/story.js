/* Landing-only enhancement: copy the illustrative policy without a backend. */
(() => {
  // Feature split: the accordion changes the product visual.
  const featureSection = document.querySelector('[data-feature-section]');
  if (featureSection) {
    const tabs = [...featureSection.querySelectorAll('[data-feature-tab]')];
    const panels = [...featureSection.querySelectorAll('[data-feature-panel]')];
    const stage = featureSection.querySelector('#feature-stage');
    function selectFeature(tab, focus = false) {
      if (!tab) return;
      const key = tab.dataset.featureTab;
      tabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle('active', selected);
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
        const plus = item.querySelector('.cx-feature-plus');
        if (plus) plus.textContent = selected ? '−' : '+';
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.featurePanel !== key;
      });
      if (stage) stage.setAttribute('aria-labelledby', 'feature-tab-' + key);
      if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectFeature(tab));
      tab.addEventListener('keydown', (event) => {
        let next = index;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        selectFeature(tabs[next], true);
      });
    });
    selectFeature(tabs[0]);
  }

  const button = document.querySelector('[data-copy-code]');
  if (!button) return;
  const legacyCopy = (text) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  };
  button.addEventListener('click', async () => {
    const source = document.querySelector('#policy-code');
    if (!source) return;
    const text = source.innerText;
    let copied = legacyCopy(text);
    if (!copied && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    button.textContent = copied ? 'Copied' : 'Copy';
    button.setAttribute('aria-live', 'polite');
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 1600);
  });
})();

// Print the footer wordmark as a grid of dots that dissolve into the page.
(() => {
  const canvas = document.querySelector('#halftone');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const wordmark = document.querySelector('.footer-lead .brand').textContent.trim();
  const mask = document.createElement('canvas');
  const ink = mask.getContext('2d', { willReadFrequently: true });
  function render() {
    const w = canvas.clientWidth;
    const h = Math.round(w / 6);
    if (!w) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mask.width = w;
    mask.height = h;
    ink.font = '650 100px Geist, sans-serif';
    ink.letterSpacing = '-6px';
    const scale = (0.96 * w) / ink.measureText(wordmark).width;
    ink.scale(scale, scale);
    ink.fillText(wordmark, (0.015 * w) / scale, (h * 0.74) / scale);
    const alpha = ink.getImageData(0, 0, w, h).data;
    const pitch = Math.max(2, Math.round(w / 265));
    ctx.fillStyle = '#c9cbd0';
    ctx.beginPath();
    for (let y = 0; y < h; y += pitch) {
      const r = pitch * 0.45 * (1 - (y / h) ** 2);
      for (let x = 0; x < w; x += pitch) {
        if (alpha[(y * w + x) * 4 + 3] < 100) continue;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }
  const observer = new ResizeObserver(render);
  observer.observe(canvas);
  document.fonts.ready.then(render);
})();
