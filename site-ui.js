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

// Replay the original animated header mark after the independent opening splash.
// All generated SVG references are namespaced so they cannot collide with the splash.
(() => {
  const brand = document.querySelector('nav.primary .brand');
  const opening = document.getElementById('fw-splash');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!brand || !opening || location.hash || motion.matches) return;
  const base = brand.querySelector('svg.fw');
  if (!base) return;

  const prefix = 'fw-header-';
  const wrap = document.createElement('span');
  wrap.className = 'brand-motion';
  base.parentNode.insertBefore(wrap, base);
  wrap.append(base);
  const overlay = document.createElement('span');
  overlay.className = 'brand-animation';
  overlay.setAttribute('aria-hidden', 'true');
  wrap.append(overlay);

  let started = false, disposed = false, frameId = 0, observer;
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (observer) observer.disconnect();
    if (frameId) cancelAnimationFrame(frameId);
    motion.removeEventListener('change', onMotionChange);
    overlay.remove();
  }
  function onMotionChange() {
    if (motion.matches) dispose();
  }
  motion.addEventListener('change', onMotionChange);
  function start() {
    if (started || disposed || !overlay.isConnected) return;
    if (motion.matches) { dispose(); return; }
    started = true;
    const H = 700, mid = 329, sw = 72, gap = 64;
    const widths = {F:380, I:sw, N:450, U:450};
    const seq = ['F','I','N','U','F','F'];
    const positions = [];
    let W = 0;
    seq.forEach(letter => { positions.push(W); W += widths[letter] + gap; });
    W -= gap;

    function path(letter, width) {
      const a = sw / 2;
      if (letter === 'F') return 'M'+a+' '+(H-a)+'V'+a+'M'+a+' '+a+'H'+(width-a)+'M'+a+' '+mid+'H'+(width*.78-a);
      if (letter === 'I') return 'M'+a+' '+a+'V'+(H-a);
      if (letter === 'N') return 'M'+a+' '+(H-a)+'V'+a+'L'+(width-a)+' '+(H-a)+'V'+a;
      const r = (width-2*a)/2;
      return 'M'+a+' '+a+'V'+(H-a-r)+'A'+r+' '+r+' 0 0 0 '+(width-a)+' '+(H-a-r)+'V'+a;
    }

    let backs = '', finals = '', defs = '';
    const stroke = ' fill="none" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round"';
    seq.forEach((letter, i) => {
      const width = widths[letter], d = path(letter, width), clipId = prefix+'clip-'+i;
      defs += '<clipPath id="'+clipId+'"><rect id="'+prefix+'rise-'+i+'" x="-10" y="'+H+'" width="'+(width+20)+'" height="0"/></clipPath>';
      backs += '<g transform="translate('+positions[i]+')"><path d="'+d+'"'+stroke+' stroke="#2F363F" opacity=".75"/><path d="'+d+'"'+stroke+' stroke="#C9972F" clip-path="url(#'+clipId+')"/></g>';
      let letterFinal = '<path d="'+d+'"'+stroke+' stroke="#2F363F"/>';
      if (letter === 'U') {
        const r = (width-2*sw)/2, cy = H-sw-r, uClip = prefix+'u-clip';
        defs += '<clipPath id="'+uClip+'"><rect id="'+prefix+'u-rise" x="0" y="'+H+'" width="'+width+'" height="'+H+'"/></clipPath>';
        letterFinal = '<path d="M'+sw+' '+(mid-1)+'V'+cy+'A'+r+' '+r+' 0 0 0 '+(width-sw)+' '+cy+'V'+(mid-1)+'Z" fill="#C9972F" clip-path="url(#'+uClip+')"/>'+letterFinal;
      }
      finals += '<g transform="translate('+positions[i]+')">'+letterFinal+'</g>';
    });
    const viewBox = '-10 -10 '+(W+20)+' '+(H+20);
    overlay.innerHTML = '<svg viewBox="'+viewBox+'" aria-hidden="true"><defs>'+defs+'</defs>'+backs+'</svg><svg viewBox="'+viewBox+'" aria-hidden="true" style="opacity:0">'+finals+'</svg>';
    const backSvg = overlay.children[0], finalSvg = overlay.children[1];
    const lifts = [.1,.28,.46,.64,.82,1];
    const ease = t => t < .5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;
    const clamp = x => Math.max(0, Math.min(1, x));
    // The outer splash has already used today's full play; the original short sequence is 1.7s.
    const T = {s:.05, st:.1, d:.4, x:.9, xd:.25, q:1.1, qd:.4, end:1.7};
    const startAt = performance.now();
    function frame(now) {
      frameId = 0;
      if (disposed) return;
      if (!overlay.isConnected) { dispose(); return; }
      if (motion.matches) { dispose(); return; }
      const t = (now-startAt)/1000;
      for (let i=0;i<6;i++) {
        const h=(H+20)*lifts[i]*ease(clamp((t-(T.s+i*T.st))/T.d));
        const rise=document.getElementById(prefix+'rise-'+i);
        if (rise) { rise.setAttribute('y',H+10-h); rise.setAttribute('height',h); }
      }
      const colour=ease(clamp((t-T.x)/T.xd));
      backSvg.style.opacity=1-colour;
      finalSvg.style.opacity=colour;
      const fill=ease(clamp((t-T.q)/T.qd));
      const uRise=document.getElementById(prefix+'u-rise');
      if (uRise) uRise.setAttribute('y',H-(H-mid)*fill);
      if (t<T.end) frameId = requestAnimationFrame(frame);
      else dispose();
    }
    frameId = requestAnimationFrame(frame);
  }

  observer = new MutationObserver(() => {
    if (document.getElementById('fw-splash')) return;
    observer.disconnect();
    start();
  });
  observer.observe(document.documentElement, {childList:true, subtree:true});
})();
