// Phone menu in the header of the service pages. Add a page by adding a .lk link inside <nav class="lks">.
(() => { const b = document.getElementById('burger'), n = document.getElementById('lks'); if (!b || !n) return;
  const set = (o) => { n.classList.toggle('open', o); b.setAttribute('aria-expanded', o); };
  b.onclick = () => set(!n.classList.contains('open')); n.addEventListener('click', () => set(false));
  addEventListener('click', (e) => { if (!e.target.closest('header')) set(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); }); })();
