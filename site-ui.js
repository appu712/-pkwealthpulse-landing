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