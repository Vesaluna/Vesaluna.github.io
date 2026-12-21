(() => {
  const stage = document.querySelector('#stage');
  const sidebar = document.querySelector('#side-bar');
  const main = document.querySelector('#main-container');
  if (!stage || !sidebar || !main) return;

  function resize() {
    const compact = innerWidth <= 768 || innerHeight <= 600;
    main.classList.toggle('col-sm-9', !compact);
    const container = stage.getBoundingClientRect();
    sidebar.style.width = compact
      ? container.width + 'px'
      : (innerWidth - container.left - main.getBoundingClientRect().width) + 'px';
  }

  resize();
  window.addEventListener('resize', resize);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    main.classList.add('fadeInTop');
    sidebar.classList.add(innerWidth <= 768 ? 'fadeInTop' : 'fadeInRight');
  }
})();
