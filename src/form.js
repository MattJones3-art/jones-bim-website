const $ = (i) => document.getElementById(i), MAIL = 'jonesbimsol@gmail.com';
const SV = ['4D logistics pilot', 'BIM coordination', 'BIM execution plan', 'Layout verification', '3D model and renders', 'Not sure yet'];
export function quoteForm(track) {
  const box = $('svcs'), form = $('qf'), picked = new Set(); let started = false, text = '';
  const draw = () => { [...box.children].forEach((b) => b.setAttribute('aria-pressed', picked.has(b.textContent))); };
  SV.forEach((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.onclick = () => { picked.has(s) ? picked.delete(s) : picked.add(s); draw(); begin(); }; box.append(b); }); draw();
  const begin = () => { if (!started) { started = true; track('quote_started'); } };
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-svc]'); if (a) { picked.add(a.dataset.svc); draw(); } });
  if (new URLSearchParams(location.search).get('job') === 'home') $('pt').value = 'Custom residential'; // came from /homes/
  form.addEventListener('input', begin);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const bad = (id, m) => { $('err').textContent = m; $(id).focus(); };
    if (!$('nm').value.trim()) return bad('nm', 'Add your name so we know who to reply to.'); if (!$('co').value.trim()) return bad('co', 'Add your company name.'); if (!/^\S+@\S+\.\S+$/.test($('em').value.trim())) return bad('em', 'Check the email address. We send the proposal there.');
    $('err').textContent = '';
    const v = (i) => $(i).value.trim(), services = [...picked].join(', ') || 'Not specified', where = v('em'); $('sv').value = services;
    text = [['Services', services], ['Name', v('nm')], ['Company', v('co')], ['Email', where], ['Phone', v('ph') || '-'], ['Project type', v('pt')], ['Timing', v('st')], ['Project', v('ms') || '-']].map((r) => r.join(': ')).join('\n'); $('send').disabled = true; $('send').textContent = 'Sending...'; let ok = false;
    // Netlify stores the request and emails it. Anywhere else (a preview copy) the visitor gets the email fallback.
    if ((window.JBS?.hosts || []).includes(location.hostname)) try { ok = (await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() })).ok; } catch { ok = false; }
    track(ok ? 'quote_submitted' : 'quote_send_failed', { services, project_type: v('pt'), timing: v('st') });
    form.hidden = true; $('done').hidden = false;
    if (ok) { $('dh').textContent = 'Your request is in.'; $('dp').textContent = `We'll reply to ${where} within one business day.`; }
    else { $('dh').textContent = 'One more step: send it by email'; $('dp').textContent = `The form couldn't send this from here. Your details are ready to go to ${MAIL}.`; $('dt').hidden = $('da').hidden = false; $('dt').textContent = text; $('dm').href = `mailto:${MAIL}?subject=${encodeURIComponent('Quote request: ' + v('co'))}&body=${encodeURIComponent(text)}`; }
    $('done').focus();
  });
  $('dc').onclick = async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select the text above'; } };
}
