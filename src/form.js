const $ = (i) => document.getElementById(i), MAIL = 'jonesbimsol@gmail.com';
const SV = ['4D logistics pilot', 'BIM coordination', 'BIM execution plan', 'Layout verification', '3D model and renders', 'Not sure yet'];
export function quoteForm(track) {
  const box = $('svcs'), form = $('qf'), picked = new Set(); let started = false, text = '';
  const draw = () => { [...box.children].forEach((b) => b.setAttribute('aria-pressed', picked.has(b.textContent))); };
  SV.forEach((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.onclick = () => { picked.has(s) ? picked.delete(s) : picked.add(s); draw(); begin(); }; box.append(b); }); draw();
  const begin = () => { if (!started) { started = true; track('quote_started'); } };
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-svc]'); if (a) { picked.add(a.dataset.svc); draw(); } });
  form.addEventListener('input', begin);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const bad = (id, m) => { $('err').textContent = m; $(id).focus(); };
    if (!$('nm').value.trim()) return bad('nm', 'Add your name so we know who to reply to.'); if (!$('co').value.trim()) return bad('co', 'Add your company name.'); if (!/^\S+@\S+\.\S+$/.test($('em').value.trim())) return bad('em', 'Check the email address. We send the proposal there.');
    $('err').textContent = ''; if ($('hp').value) return;
    const v = (i) => $(i).value.trim(), data = { Services: [...picked].join(', ') || 'Not specified', Name: v('nm'), Company: v('co'), email: v('em'), Phone: v('ph') || '-', 'Project type': v('pt'), Timing: v('st'), Project: v('ms') || '-' };
    text = Object.entries(data).map(([k, x]) => (k === 'email' ? 'Email' : k) + ': ' + x).join('\n'); $('send').disabled = true; $('send').textContent = 'Sending...'; let ok = false;
    try { const r = await fetch('https://formsubmit.co/ajax/' + MAIL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...data, _subject: 'Quote request: ' + data.Company, _template: 'table', _captcha: 'false' }) }), j = await r.json(); ok = r.ok && String(j.success) === 'true'; } catch { ok = false; }
    track(ok ? 'quote_submitted' : 'quote_send_failed', { services: data.Services, project_type: data['Project type'], timing: data.Timing });
    form.hidden = true; $('done').hidden = false;
    if (ok) { $('dh').textContent = 'Your request is in.'; $('dp').textContent = `We'll reply to ${data.email} within one business day.`; }
    else { $('dh').textContent = 'One more step: send it by email'; $('dp').textContent = `The form couldn't send this from here. Your details are ready to go to ${MAIL}.`; $('dt').hidden = $('da').hidden = false; $('dt').textContent = text; $('dm').href = `mailto:${MAIL}?subject=${encodeURIComponent('Quote request: ' + data.Company)}&body=${encodeURIComponent(text)}`; }
    $('done').focus();
  });
  $('dc').onclick = async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select the text above'; } };
}
