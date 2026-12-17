(() => {
  const nav = document.querySelector('nav.primary');
  if (!nav) return;
  const panel = nav.querySelector('.nl');
  const guides = nav.querySelector('.hg');
  const key = nav.querySelector('.menu-key');
  const compact = matchMedia('(max-width:1240px)');
  function setMenu(open) {
    panel.classList.toggle('expanded', open);
    key.setAttribute('aria-expanded', String(open));
    if (open && guides) guides.open = false;
  }
  key.onclick = () => setMenu(!panel.classList.contains('expanded'));
  function dismiss(event) {
    if (!key.contains(event.target) && (!panel.contains(event.target) || event.type === 'click')) setMenu(false);
    if (guides && !guides.contains(event.target)) guides.open = false;
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (panel.classList.contains('expanded')) { setMenu(false); key.focus(); }
    if (guides?.open) { guides.open = false; guides.querySelector('summary').focus(); }
  });
  compact.addEventListener('change', () => setMenu(false));
})();
// Same U geometry and one-shot hover dip as FINUFF's desktop wordmark.
// Only enhance static marks. The splash and form progress have their own fills.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  function svgNode(tag, attributes) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function liquidPath(t) {
    const dip = Math.sin(Math.PI * Math.min(t / 0.9, 1));
    const level = 329 + 70 * dip;
    const amplitude = 14 * dip;
    let path = 'M110 740';
    for (let x = 110; x <= 340; x += 8) {
      const y = level + amplitude * Math.sin(x * 0.032 + t * 10);
      path += 'L' + x + ' ' + y.toFixed(1);
    }
    return path + 'L340 740Z';
  }

  document.querySelectorAll('svg.fw').forEach((svg, index) => {
    const gold = svg.querySelector('g[transform="translate(1150)"] > path[fill="var(--ind)"]');
    if (!gold || svg.querySelector('.fw-uhit')) return;
    const rest = gold.getAttribute('d');
    const clip = svgNode('clipPath', {id: 'fw-dip-' + index});
    clip.append(svgNode('path', {d: 'M110 0V475A115 115 0 0 0 340 475V0Z'}));
    const hit = svgNode('rect', {class: 'fw-uhit', width: 450, height: 700, fill: 'transparent'});
    gold.parentNode.append(clip, hit);
    let frame = 0;
    hit.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || reduced.matches || frame || document.getElementById('fw-splash')) return;
      const start = performance.now();
      gold.setAttribute('clip-path', 'url(#' + clip.id + ')');
      function paint(now) {
        const t = Math.max(0, now - start) / 1000;
        if (t >= 0.9 || reduced.matches) {
          gold.setAttribute('d', rest);
          gold.removeAttribute('clip-path');
          frame = 0;
          return;
        }
        gold.setAttribute('d', liquidPath(t));
        frame = requestAnimationFrame(paint);
      }
      paint(start);
    });
  });
})();
