(() => {
  const grid = document.querySelector('.economy-grid');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('reveal');
        observer.unobserve(entry.target);
      }
    }, {threshold: .25});
    grid.querySelectorAll('.cell-art').forEach(card => observer.observe(card));
  }
})();
