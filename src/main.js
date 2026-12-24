import { track } from './track.js';
import { quoteForm } from './form.js';
const $ = (i) => document.getElementById(i), root = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
quoteForm(track);

// ---- schedule strip
const DAYS = 182, START = Date.UTC(2027, 2, 1), fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dateOf = (d) => fmt.format(START + Math.round(d) * 864e5), dayOf = (d) => 'Day ' + Math.max(1, Math.round(d)) + ' of ' + DAYS;
const ACT = [['Excavation', 3, 28, 0], ['Foundations', 17, 40, 1], ['Structure', 42, 100, 2], ['Glass', 70, 134, 0], ['Rooftop units', 124, 136, 1], ['Sitework', 146, 180, 2]];
const g = $('gantt'); g.innerHTML = ACT.map(([n, a, b, r]) => `<div style="left:${a / DAYS * 100}%;width:${(b - a) / DAYS * 100}%;top:${r * 16}px"><i></i></div><span style="${b > 170 ? `right:calc(${100 - a / DAYS * 100}% + 7px)` : `left:calc(${b / DAYS * 100}% + 7px)`};top:${r * 16}px">${n}</span>`).join('') + '<u></u>';
const bars = [...g.querySelectorAll('div')], head = g.querySelector('u'); let shown = '';
function hud(d) { const k = Math.round(d * 4); if (k === shown) return; shown = k; $('hDate').textContent = dateOf(d); $('hDay').textContent = dayOf(d); head.style.left = d / DAYS * 100 + '%'; bars.forEach((b, i) => { const u = clamp((d - ACT[i][1]) / (ACT[i][2] - ACT[i][1]), 0, 1); b.firstChild.style.width = u * 100 + '%'; b.className = u > 0 && u < 1 ? 'on' : ''; }); }
hud(88);

// ---- the live jobsite
const chapters = [...document.querySelectorAll('.ch')], stage = $('stage'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function where() { let t = 0; for (let i = 0; i < chapters.length; i++) { const r = chapters[i].getBoundingClientRect(); if (r.top <= 1 || i === 0) t = i + clamp(-r.top / r.height, 0, 1); } return Math.min(t, 5.5); }
async function boot() {
  const c = document.createElement('canvas').getContext('webgl2'); if (!c) { root.classList.add('nogl'); return; } c.getExtension('WEBGL_lose_context')?.loseContext();
  const { Jobsite, sample } = await import('./scene.js');
  const phone = Math.min(innerWidth, innerHeight) < 700 || (navigator.deviceMemory || 8) < 4, J = new Jobsite($('site'), { low: phone });
  const tags = [...$('tags').children].map((e) => ({ e, p: Jobsite.LABELS[e.dataset.p], g: e.dataset.g, w: 0, last: -1 })), tally = $('tally').querySelectorAll('b');
  let t = where(), clock = 0, last = 0, exp = null, on = true, slow = 0, frames = 0, fixed = null;
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; J.resize(w, h); const tall = w <= 1000 || w <= h; J.view = tall ? { sx: 0, sy: -0.17 } : { sx: 0.17, sy: -0.03 }; tags.forEach((q) => (q.w = q.e.offsetWidth)); };
  new ResizeObserver(size).observe(stage); size(); document.fonts?.ready.then(size);
  new IntersectionObserver((e) => { on = e[0].isIntersecting; if (on) { last = 0; requestAnimationFrame(loop); } }).observe(stage);
  let queued = false;
  function loop(now) {
    queued = false; if ((!on && !exp) || document.hidden) return; if (!queued) { queued = true; requestAnimationFrame(loop); }
    const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(raw, 0.05); last = now; if (!still) clock += dt;
    if (++frames > 20 && raw < 0.5) { slow = slow * 0.95 + raw * 0.05; if (slow > 0.034 && J.dpr > 0.9 && frames > 70) { J.dpr = Math.max(0.85, J.dpr * 0.8); size(); frames = 20; slow = 0.02; } }
    if (exp) { exp(dt); J.render(); return; }
    const want = where(); t = still ? Math.round(want * 2) / 2 : t + (want - t) * (1 - Math.exp(-dt * 6)); if (Math.abs(want - t) < 0.0005) t = want;
    const s = sample(t), ends = Math.max(1 - clamp((t - 0.35) / 0.3, 0, 1), clamp((t - 4.75) / 0.25, 0, 1)); stage.style.setProperty('--sc', ends.toFixed(3));
    J.apply(s, clock); hud(s.day);
    const f = s.fix > 0.55; if (f !== fixed) { fixed = f; tally[0].textContent = f ? 0 : 3; tally[1].textContent = f ? 3 : 0; tags.forEach((q) => { if (q.g === 'mep') q.e.classList.toggle('ok', f); }); }
    const oL = clamp(s.log * 2 - 1, 0, 1), oM = clamp((t - 3.93) / 0.06, 0, 1) * clamp((4.56 - t) / 0.06, 0, 1);
    for (const q of tags) { const o = q.g === 'log' ? oL : oM; if (o < 0.01) { if (q.last !== 0) { q.e.style.opacity = q.last = 0; } continue; } const p = J.project(q.p), x = clamp(p.x - q.w / 2, 8, J.w - q.w - 8), y = q.p === Jobsite.LABELS.c3 ? p.y - 46 : q.p === Jobsite.LABELS.c2 ? p.y + 26 : p.y - 14; q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; q.e.style.opacity = q.last = p.ok ? o : 0; }
    J.render(); if (!root.classList.contains('live')) root.classList.add('live');
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; requestAnimationFrame(loop); } });

  // ---- take the controls
  const day = $('cDay'), sun = $('cSun'), log = $('cLog'), play = $('cPlay'); let playing = false, from = null;
  const sunAt = (v) => { const u = v / 100; return [-8 + u * 184, -3 + Math.sin(Math.PI * clamp(u, 0, 1)) * 58]; }, clockAt = (v) => { const m = Math.round((6 + v / 100 * 14.2) * 4) * 15, h = Math.floor(m / 60); return ((h + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  const setPlay = (p) => { playing = p; play.textContent = p ? 'Pause' : 'Play'; };
  const open = (e) => { from = e.currentTarget; track('controls_opened'); root.classList.add('exp'); $('ctl').hidden = false; day.value = J.day > 175 ? 0 : J.day; sun.value = 22; log.checked = false; setPlay(!still); J.explore(true); $('cX').focus(); exp = (dt) => { if (playing) { day.value = +day.value + dt * 7; if (+day.value >= DAYS) setPlay(false); } const d = +day.value, [az, el] = sunAt(+sun.value); $('cDate').textContent = dateOf(d) + ', ' + dayOf(d).toLowerCase(); $('cSunT').textContent = 'Time of day: ' + clockAt(+sun.value); J.apply({ t: 9, day: d, az, el, log: log.checked ? 1 : 0, fix: 1 }, clock); }; requestAnimationFrame(size); if (!on) requestAnimationFrame(loop); };
  const close = () => { exp = null; J.explore(false); root.classList.remove('exp'); $('ctl').hidden = true; requestAnimationFrame(size); from?.focus({ preventScroll: true }); };
  $('take').onclick = $('take2').onclick = open; $('cX').onclick = close; play.onclick = () => { if (+day.value >= DAYS) day.value = 0; setPlay(!playing); }; day.oninput = () => setPlay(false); addEventListener('keydown', (e) => { if (e.key === 'Escape' && exp) close(); });
  window.__J = J;
}
const start = () => boot().catch((e) => { console.error(e); root.classList.add('nogl'); });
if (document.readyState === 'complete') start(); else addEventListener('load', start);
