import { track } from './track.js';
import { quoteForm } from './form.js';
import { samples } from './samples.js';
const $ = (i) => document.getElementById(i), root = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => u * u * (3 - 2 * u);
quoteForm(track);
let covered = false, wake = () => {};
samples((on) => { covered = on; if (!on) wake(); });

// ---- menu on small screens
const links = $('links'), burger = $('burger'), menu = (o) => { links.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); };
burger.onclick = () => menu(!links.classList.contains('open')); links.addEventListener('click', () => menu(false)); addEventListener('click', (e) => { if (!e.target.closest('nav')) menu(false); });

// ---- dates on the sample schedule
const DAYS = 182, START = Date.UTC(2027, 2, 1), fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dateOf = (d) => fmt.format(START + Math.round(d) * 864e5), dayOf = (d) => 'Day ' + Math.max(1, Math.round(d)) + ' of ' + DAYS;

// ---- service tabs: which stop is on screen, and jumping straight to one
// Phones get their own layout (see the end of style.css): the scene is pinned under the menu and the text scrolls below it.
const handset = matchMedia('(max-width:700px)'), NAV = 64, BAR = 52;
const stops = [...document.querySelectorAll('.ch')], tabs = [...document.querySelectorAll('.tabs a')], stage = $('stage'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let stop = -1;
function where() { const top = stage.offsetHeight + NAV, line = handset.matches ? top + (innerHeight - top) * 0.45 : innerHeight * 0.55; let c = 0; stops.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) c = i; }); return c; }
function mark() { const c = where(); if (c === stop) return; stop = c; const id = stops[c].dataset.scene; tabs.forEach((a) => { const on = a.dataset.t === id; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); $('where').textContent = c ? c + ' of ' + tabs.length : 'Services'; $('prev').disabled = c === 0; $('next').disabled = c === stops.length - 1; }
const jump = (el) => window.scrollTo({ top: el.offsetTop + el.offsetParent.offsetTop + (handset.matches ? -stage.offsetHeight - NAV : 2), behavior: 'instant' });
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'), el = a && stops.find((s) => s.id && '#' + s.id === a.getAttribute('href')); if (el) { e.preventDefault(); jump(el); mark(); track('tour_stop_picked', { service: el.id }); } });
$('prev').onclick = () => { jump(stops[Math.max(0, stop - 1)]); mark(); }; $('next').onclick = () => { jump(stops[Math.min(stops.length - 1, stop + 1)]); mark(); };
addEventListener('scroll', mark, { passive: true }); mark();

// ---- the live jobsite
async function boot() {
  const c = document.createElement('canvas').getContext('webgl2'); if (!c) { root.classList.add('nogl'); return; } c.getExtension('WEBGL_lose_context')?.loseContext();
  const { Jobsite, POSES, PHONE, mix } = await import('./scene.js');
  const phone = Math.min(innerWidth, innerHeight) < 700 || (navigator.deviceMemory || 8) < 4, J = new Jobsite($('site'), { low: phone });
  const tags = [...$('tags').children].map((e) => ({ e, p: Jobsite.LABELS[e.dataset.p], k: e.dataset.p, g: e.dataset.g, w: 0, h: 0, last: -1 })), tally = $('tally').querySelectorAll('b');
  const base = J.dpr, poses = (p) => (handset.matches && PHONE[p]) || POSES[p]; let wasHand = false, wasExp = false, stack = false;
  let clock = 0, last = 0, exp = null, on = true, slow = 0, frames = 0, queued = false;
  const size = () => { const hand = handset.matches, w = stage.clientWidth, h = stage.clientHeight - (hand && !exp ? BAR : 0), flat = !hand && w > h && h < 500; if (hand !== wasHand || !!exp !== wasExp) { wasHand = hand; wasExp = !!exp; J.dpr = hand && !exp ? Math.min(devicePixelRatio || 1, 2.5) : base; } J.resize(w, h); const tall = w <= 1000 || w <= h; stack = hand || flat; if (exp && hand) J.C.setViewOffset(w, h, 0, h * 0.13, w, h); J.view = hand ? { sx: 0, sy: 0 } : flat ? { sx: 0.22, sy: 0 } : tall ? { sx: 0, sy: -0.17 } : { sx: 0.17, sy: -0.03 }; tags.forEach((q) => { q.w = q.e.offsetWidth; q.h = q.e.offsetHeight; }); };
  new ResizeObserver(size).observe(stage); size(); document.fonts?.ready.then(size);
  const kick = () => { last = 0; if (!queued) { queued = true; requestAnimationFrame(loop); } }; wake = kick;
  new IntersectionObserver((e) => { on = e[0].isIntersecting; if (on) kick(); }).observe(stage);

  // each stop: what the scene does while you stay on it (s = seconds since arriving)
  let mode4 = 'logistics', picked4 = false, fixed = false, fixedAt = 0, touchedFix = false, dusk = true, sunU = 1;
  const drift = (p, s) => (still ? poses(p)[1] : mix(...poses(p), 1 - Math.exp(-s / 9)));
  const scenes = {
    // the opening: the job builds itself from where the still image is, finishes at dusk, rewinds and goes again
    hero(s) { if (still) return poses('hero')[0]; const L = 34, u = s < 13 ? s : ((s - 13) % L) + 13, d = u < 9 ? 88 + (u / 9) * 94 : u < 13 ? 182 : u < 15.5 ? 182 - ease((u - 13) / 2.5) * 180 : u < 38 ? 2 + ((u - 15.5) / 22.5) * 180 : 182; const late = u < 13 ? clamp((d - 88) / 94, 0, 1) : u < 15.5 ? 1 - ease((u - 13) / 2.5) : clamp((d - 88) / 94, 0, 1); const o = mix(...poses('hero'), ease(late)); o.day = d; return o; },
    logistics(s) { if (mode4 === 'logistics') return drift('logistics', s); const u = still ? 0.6 : clamp(s / 15, 0, 1), o = mix(...poses('sequence'), ease(u)); o.day = 45 + 91 * u; return o; },
    coordination(s) { const o = drift('coordination', s), k = clamp((clock - fixedAt) / 1.6, 0, 1); o.fix = still ? +fixed : fixed ? k : 1 - k; return o; },
    plan: (s) => drift('plan', s), layout: (s) => drift('layout', s),
    models(s) { const o = drift('models', s); o.az = 172 - 150 * (1 - sunU); o.el = -2.2 + 42 * (1 - sunU); return o; },
  };
  const id = () => stops[stop].dataset.scene, key = () => (id() === 'logistics' ? mode4 : id());
  let cur = scenes[id()](0), from = null, at = key(), t0 = 0, move = 1, dipping = 0;
  const green = (f) => { if (green.v !== f) { green.v = f; tags.forEach((q) => { if (q.g === 'coordination') q.e.classList.toggle('ok', f); }); } };
  const setFix = (f) => { if (fixed === f) return; fixed = f; fixedAt = clock; $('fixit').textContent = f ? 'Show the clashes again' : 'Fix the clashes'; tally[0].textContent = f ? 0 : 3; tally[1].textContent = f ? 3 : 0; if (!handset.matches) green(f); };
  const TXT = { logistics: $('p4').textContent, sequence: "Green is today's work. Your schedule plays like a movie, so when two crews land in the same bay in the same week, you can see it." };
  const set4 = (m) => { mode4 = m; $('p4').textContent = TXT[m]; $('sw4').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === m)); };
  $('sw4').onclick = (e) => { const m = e.target.dataset.m; if (m) { picked4 = true; if (m === mode4) t0 = clock; set4(m); } };
  $('fixit').onclick = () => { touchedFix = true; setFix(!fixed); };
  $('swS').onclick = (e) => { const m = e.target.dataset.s; if (m) { dusk = m === 'dusk'; $('swS').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === m)); } };

  // on phones, labels that would land on each other are stacked instead
  const clear = (placed, x, y, q) => { y = clamp(y, handset.matches ? 6 : 96, J.h - q.h - (handset.matches ? 6 : 58)); for (let n = 0; n < 6; n++) { const hit = placed.find((b) => x < b.x + b.w + 4 && b.x < x + q.w + 4 && y < b.y + b.h + 4 && b.y < y + q.h + 4); if (!hit) break; y = hit.y + hit.h + 5; } placed.push({ x, y, w: q.w, h: q.h }); return y; };

  function loop(now) {
    queued = false; if (covered || (!on && !exp) || document.hidden) return; queued = true; requestAnimationFrame(loop);
    const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(raw, 0.05); last = now; clock += dt;
    if (++frames > 20 && raw < 0.5) { slow = slow * 0.95 + raw * 0.05; if (slow > 0.034 && J.dpr > (wasHand && !exp ? 1.55 : 0.9) && frames > 70) { J.dpr = Math.max(wasHand && !exp ? 1.5 : 0.85, J.dpr * 0.8); size(); frames = 20; slow = 0.02; } }
    if (exp) { exp(dt); J.render(); return; }
    // moving between stops: fly there, or a quick dip to dark when going in or out of the building
    if (key() !== at) { const into = POSES[key()][0].inside !== POSES[at][0].inside; if (into && !still) { if (!dipping) { dipping = clock; $('dip').classList.add('on'); } } else { from = still ? null : cur; at = key(); t0 = clock; move = still ? 1 : 0; } if (dipping && clock - dipping > 0.24) { at = key(); t0 = clock; move = 1; dipping = 0; } if (at === 'coordination' && t0 === clock) { touchedFix = false; setFix(false); fixedAt = -9; } }
    else if (dipping) dipping = 0;
    if (!dipping) $('dip').classList.remove('on');
    const s = clock - t0, tick = still ? 0 : clock; sunU += ((dusk ? 1 : 0) - sunU) * (still ? 1 : 1 - Math.exp(-dt * 2.2));
    if (at === 'logistics' && id() === 'logistics' && !picked4 && !still && s > 7) set4('sequence');
    if (at === 'coordination' && !touchedFix && s > 3.2) setFix(true);
    const sc = at === 'sequence' ? 'logistics' : at , goal = at !== key() ? cur : scenes[sc](at === 'hero' ? s : Math.max(0, s - 1.7));
    if (move < 1) { move = Math.min(1, move + dt / 1.9); cur = mix(from, goal, ease(move)); } else cur = goal;
    J.apply(cur, tick); if (handset.matches) green(cur.fix > 0.7 && at === 'coordination'); stage.style.setProperty('--sc', sc === 'hero' ? move : 0);
    const k = Math.round(cur.day * 2); if (k !== loop.k) { loop.k = k; $('hDate').textContent = dateOf(cur.day); $('hDay').textContent = dayOf(cur.day); } $('clock').classList.toggle('off', !(at === 'hero' || at === 'logistics' || at === 'sequence'));
    const o = dipping ? 0 : clamp(((still ? 9 : s) - (at === 'coordination' ? 0.3 : 1.8)) / 0.4, 0, 1);
    const placed = [];
    for (const q of tags) { const a = q.g === at ? o : 0; if (a < 0.01) { if (q.last !== 0) q.e.style.opacity = q.last = 0; continue; } const p = J.project(q.p), x = clamp(p.x - q.w / 2, 8, J.w - q.w - 8), y0 = q.g === 'layout' ? p.y - q.h - 18 : q.k === 'c3' ? p.y - 46 : q.k === 'c2' ? p.y + 26 : p.y - q.h / 2, y = stack && p.ok ? clear(placed, x, y0, q) : y0; q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; q.e.style.opacity = q.last = p.ok ? a : 0; }
    J.render(); if (!root.classList.contains('live')) root.classList.add('live');
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // ---- take the controls
  const day = $('cDay'), sun = $('cSun'), log = $('cLog'), play = $('cPlay'); let playing = false, opener = null;
  const sunAt = (v) => { const u = v / 100; return [-8 + u * 184, -3 + Math.sin(Math.PI * clamp(u, 0, 1)) * 58]; }, clockAt = (v) => { const m = Math.round((6 + v / 100 * 14.2) * 4) * 15, h = Math.floor(m / 60); return ((h + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  const setPlay = (p) => { playing = p; play.textContent = p ? 'Pause' : 'Play'; };
  const open = (e) => { opener = e.currentTarget; track('controls_opened'); root.classList.add('exp'); $('ctl').hidden = false; day.value = J.day > 175 ? 0 : J.day; sun.value = 22; log.checked = false; setPlay(!still); if (handset.matches) J.resize(innerWidth, innerHeight); J.explore(true); $('cX').focus(); exp = (dt) => { if (playing) { day.value = +day.value + dt * 7; if (+day.value >= DAYS) setPlay(false); } const d = +day.value, [az, el] = sunAt(+sun.value); $('cDate').textContent = dateOf(d) + ', ' + dayOf(d).toLowerCase(); $('cSunT').textContent = 'Time of day: ' + clockAt(+sun.value); J.apply({ day: d, inside: 0, az, el, log: log.checked ? 1 : 0, fix: 1 }, clock); }; requestAnimationFrame(size); kick(); };
  const close = () => { exp = null; J.explore(false); root.classList.remove('exp'); $('ctl').hidden = true; requestAnimationFrame(size); opener?.focus({ preventScroll: true }); };
  $('take').onclick = open; $('cX').onclick = close; play.onclick = () => { if (+day.value >= DAYS) day.value = 0; setPlay(!playing); }; day.oninput = () => setPlay(false); addEventListener('keydown', (e) => { if (e.key === 'Escape' && exp) close(); });
  window.__J = J;
}
const start = () => boot().catch((e) => { console.error(e); root.classList.add('nogl'); });
if (document.readyState === 'complete') start(); else addEventListener('load', start);
