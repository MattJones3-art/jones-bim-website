// The 4D page: a schedule that runs in step with the video, with two problems flagged and fixed.
{
const $ = (i) => document.getElementById(i), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
// video second -> film position, the same path the video was made with (vid.py)
const SEG = [[0.4, 6.4, 2.5, 24.6, 0.15, 0.25], [9.6, 11.8, 24.6, 27.2, 0.3, 0.3], [11.8, 20.4, 27.2, 60.6, 0.12, 0.2], [24, 27, 60.6, 67.2, 0.25, 0.2], [27, 33, 67.2, 100, 0.15, 0.35]];
const ramp = (u, a, b) => { const k = 1 / (1 - a / 2 - b / 2); return u < a ? (k * u * u) / (2 * a) : u > 1 - b ? 1 - (k * (1 - u) ** 2) / (2 * b) : k * (u - a / 2); };
const film = (t) => { let y = SEG[0][2]; for (const [s, e, a, b, p, q] of SEG) { if (t >= e) y = b; else if (t > s) return a + (b - a) * ramp((t - s) / (e - s), p, q); } return y; };
const week = (t) => clamp((film(t) - 6) / 75) * 40;
// the schedule, in weeks from March 1, 2027. go = the video second where the work shows best
const ROWS = [['Clear and grade', 0, 4, 2.6], ['Footings and slab', 4, 11, 4.2], ['Crane on site', 9, 32, 11.6], ['Steel and decks', 11, 23.5, 6.9], ['Brick and glass', 20, 32, 17], ['Rooftop units', 32.5, 35, 20.8], ['Paving and planting', 34, 40, 28.6]];
const win = (t, a, b) => ease((t - a) / 0.6) - ease((t - b) / 0.6), W0 = -0.4, W1 = 43.4, pct = (w) => ((w - W0) / (W1 - W0)) * 100;
const day = (w, back = 0) => new Date(Date.UTC(2027, 2, 1 + Math.round(w * 7) - back)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
function plan(t) { // where every bar sits at this moment, problems and fixes included
  const a = win(t, 7.3, 10.1), b = win(t, 21.2, 24.1), pulled = ease((t - 24.1) / 0.6);
  return ROWS.map(([, s, e], i) => { const late = i === 3 || i === 4 || i === 6 ? a : 0; if (i === 2) return [s, e + a]; if (i === 5) return [s + a - 3.2 * pulled, e + a - 3.2 * pulled]; if (i === 6) return [s + late + 2 * b, e + late + 2 * b]; return [s + late, e + late]; });
}
const CAP = [[0, 6.5, 'Your schedule builds the job.', ''], [6.7, 9.7, 'Problem: steel is out of the crane\u2019s reach.', 'bad'], [10.7, 13, 'Fixed: stack moved 39 feet, week saved.', 'ok'], [13.3, 20.2, 'Steel, brick and glass, on your dates.', ''], [20.6, 24, 'Problem: crane leaves before the rooftop units.', 'bad'], [24.8, 27.6, 'Fixed: units set 3 weeks sooner.', 'ok'], [30, 99, 'Two problems solved before day one.', '']];
const panel = $('panel'), months = [['Mar', 0], ['May', 8.7], ['Jul', 17.4], ['Sep', 26.3], ['Nov', 35]];
panel.innerHTML = `<div class="top"><p><span id="wk"></span></p><p class="fin">Finish <b id="fin"></b> <em id="slip"></em></p></div><div class="gt"><div class="hd"><span>Activity</span><span class="d">Finish</span><span class="tl">${months.map(([m, w]) => `<i style="left:${pct(w)}%">${m}</i>`).join('')}</span></div>${ROWS.map(([n, , , go]) => `<button type="button" class="row" data-go="${go}"><span>${n}</span><span class="d"></span><span class="tl"><i class="bar"><b></b></i></span></button>`).join('')}<u id="dd"></u></div>`;
const rows = [...panel.querySelectorAll('.row')].map((r) => ({ r, d: r.querySelectorAll('.d'), bar: r.querySelector('.bar'), done: r.querySelector('.bar b') })), cap = $('cap'), dd = $('dd'), put = (el, s) => { if (el.textContent !== s) el.textContent = s; };
let R = null; fetch('over.json').then((r) => r.json()).then((j) => { R = j; }).catch(() => {});
window.PLAYER = {
  src: { p: 'film-p.mp4', l: 'film-l.mp4' }, poster: { p: 'img/poster-p.webp', l: 'img/poster-l.webp' }, len: 36,
  marks: [[6.7, 'Steel past the crane\u2019s reach', 'bad'], [10.7, 'Fixed', 'ok'], [20.6, 'Crane leaves before the rooftop units', 'bad'], [24.8, 'Fixed', 'ok']],
  onTime(t) {
    const w = week(t), P = plan(t), c = CAP.find(([a, b]) => t >= a && t < b), bad = (t > 6.7 && t < 10.5) ? 3 : t > 20.6 && t < 24.4 ? 5 : -1, ok = t >= 10.7 && t < 13 ? 3 : t >= 24.8 && t < 27.6 ? 5 : -1, end = P[6][1], slip = end - 40;
    put(cap, c ? c[2] : ''); cap.className = 'cap ' + (c ? c[3] : '');
    rows.forEach((o, i) => { const [s, e] = P[i]; o.bar.style.left = pct(s) + '%'; o.bar.style.width = pct(e) - pct(s) + '%'; o.done.style.width = clamp((w - s) / (e - s)) * 100 + '%'; put(o.d[0], day(e, 3)); o.r.className = `row${i === bad ? ' bad' : ''}${bad === 5 && i === 2 ? ' why' : ''}${i === ok ? ' ok' : ''}${w > s && w < e ? ' act' : ''}`; });
    panel.style.setProperty('--dd', pct(w) / 100); put($('wk'), film(t) < 6 ? 'Before day one' : w >= 40 ? 'Week 40' : `Week ${Math.max(1, Math.ceil(w))}`);
    put($('fin'), day(end, 3)); put($('slip'), slip > 0.5 ? `${Math.round(slip)} week${Math.round(slip) > 1 ? 's' : ''} late` : ok > -1 ? 'back on time' : ''); panel.classList.toggle('late', slip > 0.05); panel.classList.toggle('good', ok > -1 && slip <= 0.05);
  },
  draw(cx, at, t, v, px) {
    const o = R?.[v]; if (!o) return; const k = t * R.fps, a = Math.floor(k), A = o[a], B = o[a + 1] || A; if (!A) return; const u = k - a, mix = (p, q) => at(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u), line = (pts, shut) => { cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(...p) : cx.moveTo(...p)); if (shut) cx.closePath(); };
    const stroke = (col) => { cx.strokeStyle = '#fff'; cx.lineWidth = 6.5 * px; cx.stroke(); cx.strokeStyle = col; cx.lineWidth = 3.5 * px; cx.stroke(); }; cx.save(); cx.lineJoin = 'round';
    if (A.r) { // crane reach and the steel stack
      const go = ease((t - 6.5) / 0.9), gone = 1 - ease((t - 12.4) / 0.6), ok = t > 11.1; if (go <= 0 || gone <= 0) return cx.restore(); cx.globalAlpha = gone;
      const pts = A.r.map((p, i) => p && B.r[i] && mix(p, B.r[i])), n = pts.length, cut = []; for (let i = 0; i <= n * go; i++) if (pts[i % n]) cut.push(pts[i % n]); line(cut); if (go >= 1) { cx.fillStyle = 'rgba(255,212,0,.13)'; cx.fill(); }
      cx.strokeStyle = 'rgba(20,24,29,.55)'; cx.lineWidth = 6 * px; cx.stroke(); cx.setLineDash([14 * px, 8 * px]); cx.strokeStyle = '#ffd400'; cx.lineWidth = 3.5 * px; cx.stroke(); cx.setLineDash([]);
      cx.globalAlpha = gone * ease((t - 7) / 0.4); line(A.s.map((p, i) => mix(p, B.s[i])), 1); cx.fillStyle = ok ? 'rgba(46,190,96,.22)' : 'rgba(230,30,16,.34)'; cx.fill(); stroke(ok ? '#16803c' : '#e01e10');
    } else if (A.u) { // where the rooftop units go
      const ok = t > 24.5, al = ease((t - 20.6) / 0.5) * (1 - ease((t - 27.2) / 0.6)); cx.globalAlpha = al; A.u.forEach((q, n) => { const p = q.map((c, i) => mix(c, B.u[n][i])); [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5]].forEach((f) => { line(f.map((i) => p[i]), 1); cx.fillStyle = ok ? 'rgba(46,190,96,.1)' : 'rgba(230,30,16,.2)'; cx.fill(); }); cx.beginPath(); [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([i, j]) => { cx.moveTo(...p[i]); cx.lineTo(...p[j]); }); cx.strokeStyle = ok ? '#1fae55' : '#ff2a18'; cx.lineWidth = 2 * px; cx.stroke(); });
    }
    cx.restore();
  },
};
}
