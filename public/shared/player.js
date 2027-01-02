// Self-playing film with a live panel, shared by the service pages.
// window.PLAYER = {
//   src: { p: 'film-p.mp4', l: 'film-l.mp4' }, poster: { p, l },   p = phone crop, l = wide
//   marks: [[sec, 'label', 'bad' | 'ok']],                         ticks on the drag bar
//   onTime(t),                                                     update #panel and #cap
//   draw(cx, at, t, view, px)                                      optional: paint over the video; at(u, v) = picture fraction -> canvas pixels
// }
// Any element with data-go="12.5" jumps to that second.
{
const P = window.PLAYER, $ = (i) => document.getElementById(i), box = $('play'), v = $('vid'), cv = $('ov'), cx = cv.getContext('2d'), pp = $('pp'), seek = $('seek'), pic = v.parentElement, track = (...a) => window.track?.(...a);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, narrow = matchMedia('(max-width:760px)'), fmt = (s) => `0:${String(Math.floor(s)).padStart(2, '0')}`;
let view = '', want = !calm, seen = true, held = false, blobbed = {}, last = -1, W = 0, H = 0, dur = P.len || 36, resume = 0;
const say = () => { const on = !v.paused; pp.textContent = on ? 'Pause' : 'Play'; box.classList.toggle('on', on); };
const play = () => v.play().catch(() => say()), sync = () => { if (want && seen && !held) play(); else v.pause(); };
function use(k) { if (k === view) return; view = k; resume = v.currentTime || 0; v.poster = P.poster[k]; v.src = blobbed[k] || P.src[k]; v.load(); }
// some hosts can't jump around inside a video file; then fetch it whole and play the copy
async function whole() { const k = view; if (blobbed[k]) return; blobbed[k] = P.src[k]; try { const r = await fetch(P.src[k]); if (!r.ok) return; blobbed[k] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); if (k === view) { resume = v.currentTime || 0; v.src = blobbed[k]; v.load(); } } catch { /* the still picture stays */ } }
v.addEventListener('loadedmetadata', () => { dur = v.duration || dur; seek.max = dur; if (!v.seekable.length || v.seekable.end(0) < dur - 1) return whole(); if (resume) v.currentTime = resume; sync(); });
v.addEventListener('error', whole); v.addEventListener('play', say); v.addEventListener('pause', say);
function size() { const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(pic.clientWidth * k), h = Math.round(pic.clientHeight * k); if (w !== W || h !== H) { cv.width = W = w; cv.height = H = h; } last = -1; }
function paint(t) {
  if (!held) seek.value = t; seek.style.setProperty('--k', t / dur); $('clock').textContent = `${fmt(t)} / ${fmt(dur)}`; seek.setAttribute('aria-valuetext', fmt(t)); P.onTime?.(t);
  cx.clearRect(0, 0, W, H); if (P.draw && v.videoWidth) { const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, [fx, fy] = (getComputedStyle(v).objectPosition || '50% 50%').split(' ').map((s) => parseFloat(s) / 100), x = (W - w) * fx, y = (H - h) * fy; P.draw(cx, (a, b) => [x + a * w, y + b * h], t, view, W / (pic.clientWidth || 1)); }
}
let shown = 0; if (v.requestVideoFrameCallback) { const f = (_, m) => { shown = m.mediaTime; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); }
function tick() { const t = v.requestVideoFrameCallback && !v.seeking && !held ? shown : v.currentTime; if (Math.abs(t - last) > 0.004) { last = t; paint(t); } requestAnimationFrame(tick); }
const jump = (t) => { v.currentTime = t; if (!v.requestVideoFrameCallback) shown = t; };
pp.onclick = () => { want = v.paused; sync(); track('film_toggled', { playing: want }); }; pic.addEventListener('click', () => pp.click());
seek.addEventListener('input', () => { held = true; v.pause(); jump(+seek.value); paint(+seek.value); }); seek.addEventListener('change', () => { held = false; sync(); });
box.addEventListener('click', (e) => { const a = e.target.closest('[data-go]'); if (a) { jump(+a.dataset.go); want = true; sync(); track('film_jumped', { to: a.textContent.trim().slice(0, 40) }); } });
$('marks').replaceChildren(...(P.marks || []).map(([t, label, kind]) => { const i = document.createElement('i'); i.style.left = (t / dur) * 100 + '%'; i.className = kind || ''; i.title = label; return i; }));
new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.25 }).observe(pic); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
new ResizeObserver(size).observe(pic); const pick = () => use(narrow.matches ? 'p' : 'l'); narrow.addEventListener('change', pick); seek.max = dur; size(); pick(); paint(0); say(); requestAnimationFrame(tick);
}
