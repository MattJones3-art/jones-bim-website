// Quote form and sample viewer, shared by the service pages. window.PAGE = { pick: 'service already picked' }
{
const $ = (i) => document.getElementById(i), MAIL = 'jonesbimsol@gmail.com', root = document.documentElement, track = (...a) => window.track?.(...a);
const SV = ['4D logistics pilot', 'BIM coordination', 'BIM execution plan', 'Layout verification', '3D model and renders', 'Not sure yet'];
const live = (window.JBS?.hosts || []).includes(location.hostname), box = $('svcs'), form = $('qf'), picked = new Set([window.PAGE?.pick].filter(Boolean)); let started = false, text = '';
const paint = () => [...box.children].forEach((b) => b.setAttribute('aria-pressed', picked.has(b.textContent))), begin = () => { if (!started) { started = true; track('quote_started'); } };
SV.forEach((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.onclick = () => { picked.has(s) ? picked.delete(s) : picked.add(s); paint(); begin(); }; box.append(b); }); paint();
form.addEventListener('input', begin);
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const v = (i) => $(i).value.trim(), bad = (id, m) => { $(id).after($('err')); $('err').textContent = m; $(id).focus(); };
  if (!v('nm')) return bad('nm', 'Add your name so we know who to reply to.'); if (!v('co')) return bad('co', 'Add your company name.'); if (!/^\S+@\S+\.\S+$/.test(v('em'))) return bad('em', 'Check the email address. We send the proposal there.');
  $('err').textContent = ''; const services = [...picked].join(', ') || 'Not specified', where = v('em'); $('sv').value = services;
  text = [['Services', services], ['Name', v('nm')], ['Company', v('co')], ['Email', where], ['Phone', v('ph') || '-'], ['Project type', v('pt')], ['Timing', v('st')], ['Project', v('ms') || '-']].map((r) => r.join(': ')).join('\n');
  let ok = false; if (live) { $('send').disabled = true; $('send').textContent = 'Sending...'; try { ok = (await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() })).ok; } catch { ok = false; } track(ok ? 'quote_submitted' : 'quote_send_failed', { services, project_type: v('pt'), timing: v('st') }); }
  form.hidden = true; $('done').hidden = false;
  if (ok) { $('dh').textContent = 'Your request is in.'; $('dp').textContent = `We'll reply to ${where} within one business day.`; }
  else if (!live) { $('dh').textContent = 'The form works.'; $('dp').textContent = 'This is a private preview, so nothing was sent. On the live site this request would land in the JBS inbox.'; }
  else { $('dh').textContent = 'One more step: send it by email'; $('dp').textContent = `The form couldn't send this. Your details are ready to go to ${MAIL}.`; $('dt').hidden = $('da').hidden = false; $('dt').textContent = text; $('dm').href = `mailto:${MAIL}?subject=${encodeURIComponent('Quote request: ' + v('co'))}&body=${encodeURIComponent(text)}`; }
  $('done').focus();
});
$('dc').onclick = async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select the text above'; } };
// Samples: <a data-open="page" data-title="..." href="x.html"> or data-open="sheets" data-src="a.jpg,b.jpg". Back button, Escape and the browser's Back all close them.
const over = $('over'); if (over) { let from = null, open = false;
  const show = (a) => { from = a; open = true; $('oT').textContent = a.dataset.title; over.hidden = false; root.style.overflow = 'hidden';
    if (a.dataset.open === 'page') { const f = document.createElement('iframe'); f.src = a.getAttribute('href'); f.title = a.dataset.title; $('oB').replaceChildren(f); }
    else $('oB').replaceChildren(...a.dataset.src.split(',').map((u, n) => { const i = new Image(1700, 1100); i.loading = n > 1 ? 'lazy' : 'eager'; i.alt = `${a.dataset.title}, page ${n + 1}`; i.src = u; return i; }));
    $('oB').scrollTop = 0; $('oX').focus(); try { history.pushState({ sample: 1 }, ''); } catch { /* fine without history */ } };
  const hide = (back) => { if (!open) return; open = false; over.hidden = true; $('oB').replaceChildren(); root.style.overflow = ''; from?.focus({ preventScroll: true }); if (!back && history.state?.sample) history.back(); };
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-open]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); show(a); } });
  $('oX').onclick = () => hide(); addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); }); addEventListener('popstate', () => hide(true)); }
}
