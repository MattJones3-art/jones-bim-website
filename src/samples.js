// Samples open on top of the page. "Back to website", Escape and the browser's own Back button all close them.
const $ = (i) => document.getElementById(i), root = document.documentElement;
export function samples(onChange) {
  const over = $('over'), body = $('oB'); let from = null, open = false;
  const V = { viewer: ['Sample 3D model, fictional project', () => { const f = document.createElement('iframe'); f.src = 'demo/harbor-point.html'; f.title = 'Sample 3D model'; body.replaceChildren(f); }],
    sheets: ['Sample logistics sheets, fictional project', () => body.replaceChildren(...[1, 2, 3, 4, 5, 6].map((n) => { const i = new Image(1700, 1100); i.loading = n > 2 ? 'lazy' : 'eager'; i.alt = 'Logistics sheet ' + n + ' of 6'; i.src = `demo/sheet-${n}.jpg`; return i; }))] };
  const show = (k, el) => { from = el; open = true; $('oT').textContent = V[k][0]; over.hidden = false; root.style.overflow = 'hidden'; V[k][1](); body.scrollTop = 0; $('oX').focus(); onChange(true); try { location.hash = 'sample-' + k; } catch { /* fine without history */ } };
  const hide = () => { if (!open) return; open = false; over.hidden = true; body.replaceChildren(); root.style.overflow = ''; onChange(false); from?.focus({ preventScroll: true }); if (location.hash.startsWith('#sample-')) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* same */ } };
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-open]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); show(a.dataset.open, a); } });
  $('oX').onclick = hide; addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); }); addEventListener('hashchange', () => { if (!location.hash.startsWith('#sample-')) hide(); });
}
