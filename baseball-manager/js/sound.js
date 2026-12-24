/* 소리
   관중·타구 소리는 실제 녹음, 중계와 심판은 합성 음성이다. snd/ 아래 MP3 묶음에 들어 있고,
   어느 자리에 무엇이 있는지는 voice.js 에 적혀 있다. 묶음은 프레임 크기가 일정해서
   통째로 풀지 않고 필요한 조각만 잘라 그때그때 푼다. */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp } = FC, VC = FC.VC || {};
  const N = FC.Snd = { on: true, vo: true, cr: 1, x: null };
  /* 묶음마다 [표본율, 프레임 표본 수, 프레임 바이트] */
  const RF = [32000, 1152, 288], RV = [24000, 576, 120], fmt = f => f === 'fx' ? RF : RV;
  const D = {}, NF = new Map(); let PF = new Set();
  for (const f in VC) { D[f] = new Map(VC[f].split('|').map(s => { const [k, a, n] = s.split(' '); return [k, [+a, +n]]; })); if (f[0] === 'n') for (const k of D[f].keys()) { const l = NF.get(k); if (l) l.push(f); else NF.set(k, [f]); } }
  /* 이름이 여러 구단 묶음에 있으면 지금 경기하는 구단의 것을 쓴다 */
  const nf = k => { const l = NF.get(k); return l && (l.find(f => PF.has(f)) || l[0]); };
  const LOCAL = root.location && root.location.protocol === 'file:', key = N.key = x => x.replace(/[\s.,?]/g, ''), rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.floor(Math.random() * a.length)];
  const secs = (f, k) => { const e = D[f] && D[f].get(k), [r, n] = fmt(f); return e ? e[1] * n / r : 0; };

  /* ---------- 장치 ---------- */
  let X = null, out, bus = {}, FXB = {}, lp = null;
  const live = () => N.on && X && X.state !== 'closed';
  function boot() {
    if (X || LOCAL) return; const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    try {
      X = N.x = new AC(); out = X.createGain(); const c = X.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 3; c.attack.value = .004; c.release.value = .18; out.gain.value = .9; out.connect(c).connect(X.destination);
      for (const k of ['crowd', 'fx', 'voice']) { bus[k] = X.createGain(); bus[k].connect(out); } bus.duck = X.createGain(); bus.duck.connect(bus.crowd); N.sync();
    } catch (e) { X = null; }
  }
  N.wake = () => { boot(); if (X && X.state === 'suspended' && N.on) X.resume().catch(() => { }); if (N.on) fxs(); };
  N.sync = () => { if (LOCAL) { if (!N.on) lstop(); return; } if (!X) return; bus.crowd.gain.value = N.cr; bus.voice.gain.value = N.vo ? 1 : 0; out.gain.cancelScheduledValues(X.currentTime); out.gain.setTargetAtTime(N.on ? .9 : 0, X.currentTime, .05); if (!N.vo) hush(.05); if (N.on) N.wake(); };
  if (root.document) document.addEventListener('visibilitychange', () => { if (X) { if (document.hidden) X.suspend().catch(() => { }); else if (N.on) X.resume().catch(() => { }); } });

  /* ---------- 묶음 받기와 조각 풀기 ---------- */
  const files = {}, cache = new Map();
  const load = f => files[f] || (files[f] = root.fetch(`snd/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null).then(b => { if (!b) setTimeout(() => { delete files[f]; }, 15000); return b; }));
  const lead = b => { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * .12); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > .004) return Math.max(0, i / b.sampleRate - .003); return .046; };
  async function clip(f, k) {
    const id = f + ' ' + k; let c = cache.get(id); if (c) { cache.delete(id); cache.set(id, c); return c; } const e = D[f] && D[f].get(k); if (!e || !X) return null;
    const b = await load(f); if (!b) return null; const [r, n, z] = fmt(f);
    c = X.decodeAudioData(b.slice(e[0] * z, Math.min(b.byteLength, (e[0] + e[1] + 3) * z))).then(a => ({ a, t: lead(a), d: e[1] * n / r })).catch(() => null);
    cache.set(id, c); if (cache.size > 70) cache.delete(cache.keys().next().value); return c;
  }
  let fxp = null; const fxs = () => fxp || (LOCAL || !X || !D.fx ? null : (fxp = Promise.all([...D.fx.keys()].map(async k => { const c = await clip('fx', k); if (c) { FXB[k] = c; cache.delete('fx ' + k); } })).then(() => { if (!Object.keys(FXB).length) fxp = null; else if (N.bed) N.crowd(N.bed[0], N.bed[1]); })));
  const play = (c, o = {}) => {
    if (!live() || !c) return null; const s = X.createBufferSource(), g = X.createGain(), t = o.at || X.currentTime, r = o.r || 1; s.buffer = c.a; s.playbackRate.value = r; g.gain.value = o.g == null ? 1 : o.g; let e = s.connect(g);
    if (o.lp) { const q = X.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; e = e.connect(q); } if (o.p && X.createStereoPanner) { const p = X.createStereoPanner(); p.pan.value = o.p; e = e.connect(p); } e.connect(bus[o.bus || 'fx']); s.start(t, c.t, o.loop ? undefined : c.d + .05); return { s, g, end: t + c.d / r };
  };
  const fx = (k, o) => { if (LOCAL) return lplay('fx', k, (o && o.g) || 1); fxs(); return play(FXB[k], o); };
  const tone = (f, d, v, at = 0, f2, ty = 'sine') => { if (!live()) return; const t = X.currentTime + at, o = X.createOscillator(), g = X.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(bus.fx); o.start(t); o.stop(t + d + .02); };

  /* ---------- 관중 ---------- */
  /* lv: 들어찬 정도 0–1, heat: 경기가 달아오른 정도 0–1 */
  N.crowd = (lv, heat = 0) => {
    N.bed = [lv, heat]; if (LOCAL) return lbed(); if (!live()) return; if (!FXB.low) { fxs(); return; }
    if (!lp) { lp = {}; for (const k of ['low', 'high']) { const c = FXB[k]; if (!c) continue; const g = X.createGain(); g.gain.value = .0001; g.connect(bus.duck); lp[k] = g; for (const p of [-.65, .65]) { const s = X.createBufferSource(), e = X.createGain(); s.buffer = c.a; s.loop = true; s.loopStart = c.t; s.loopEnd = c.t + c.d; s.playbackRate.value = p < 0 ? .985 : 1.02; e.gain.value = .75; let q = s.connect(e); if (X.createStereoPanner) { const w = X.createStereoPanner(); w.pan.value = p; q = q.connect(w); } q.connect(g); s.start(0, c.t + Math.random() * c.d); (lp.s = lp.s || []).push(s); } } }
    base(.9);
  };
  const base = (tc, up = 0) => { if (!lp || !lp.low || !N.bed) return; const [l, h] = N.bed, t = X.currentTime; lp.low.gain.setTargetAtTime(.28 + .5 * l, t, tc); lp.high.gain.setTargetAtTime(Math.max(up, l * (.05 + .42 * h * h)), t, tc); };
  let sw = 0; const swell = (v, s) => { if (!lp) return; base(.12, v * (N.bed ? .35 + .65 * N.bed[0] : 1)); clearTimeout(sw); sw = setTimeout(() => { if (X) base(1.3); }, s * 1000); };
  N.stop = () => { N.rally(); hush(.1); N.bed = null; if (LOCAL) return lstop(); if (lp) { const l = lp; lp = null; for (const k of ['low', 'high']) if (l[k]) l[k].gain.setTargetAtTime(0, X.currentTime, .25); setTimeout(() => (l.s || []).forEach(s => { try { s.stop(); } catch (e) { } }), 1500); } };
  const full = () => N.bed ? .3 + .7 * N.bed[0] : .8;
  N.cheer = (k = 1) => { const c = k >= 1.25 ? 'cheer3' : k >= .65 ? 'cheer2' : 'cheer1'; fx(c, { g: clamp(k >= 1.25 ? k * .85 : k, .25, 1.5) * full(), r: rnd(.96, 1.05), bus: 'duck' }); if (k >= .65) swell(clamp(k * .55, .2, 1), k >= 1.25 ? 5 : 2.2); };
  N.sigh = (k = .5) => fx('aww', { g: clamp(k * 1.5, .2, 1.1) * full(), r: rnd(.95, 1.05), bus: 'duck' });
  N.sigh2 = () => { if (Math.random() < .55) fx('ooh', { g: .4 * full(), r: rnd(.98, 1.1), bus: 'duck' }); };
  N.boom = () => { fx('fire', { g: .9, r: rnd(.9, 1.1), p: rnd(-.5, .5) }); };

  /* ---------- 타구와 공 ---------- */
  N.bat = (q = 0) => { const k = q <= -.5 ? 'foul' : q < 0 ? 'bat1' : q < .42 ? 'bat2' : 'bat3'; if (fx(k, { g: k === 'bat3' ? 1.15 : k === 'bat2' ? 1 : .85, r: rnd(.96, 1.05) }) && q >= .42) tone(150, .09, .22, 0, 70); };
  N.mitt = (v = 135) => fx(v >= 148 ? 'mitt3' : v >= 130 ? 'mitt2' : 'mitt1', { g: clamp(.55 + (v - 120) / 60, .4, 1.1), r: rnd(.95, 1.06) });
  N.whiff = () => fx('whiff', { g: .8, r: rnd(.92, 1.1) });
  N.perfect = () => { tone(1318, .5, .13); tone(1976, .62, .1, .02); tone(2637, .4, .05, .04); };
  N.tick = (k = .5) => tone(700 + 500 * k, .05, .06 + .06 * k, 0, 0, 'triangle');
  N.ok = () => { tone(660, .09, .1, 0, 0, 'triangle'); tone(990, .14, .1, .07, 0, 'triangle'); };
  /* 심판. q: 공 하나의 결과 {r,s,b} 또는 {out:1}·{safe:1} */
  N.call = async q => {
    if (!N.on || !q) return; const k = q.out ? one(['OUT', 'OUT2']) : q.safe ? one(['SAFE', 'SAFE2']) : q.r === 'B' ? 'BALL' : q.r === 'F' ? 'FOUL' : q.r === 'L' || q.r === 'S' ? (q.s >= 3 ? one(['SK', 'SK2']) : one(['ST', 'ST2'])) : null; if (!k || k === 'BALL' && Math.random() < .4) return;
    const g = q.out || q.safe ? .8 : k === 'BALL' ? .4 : q.r === 'S' ? .5 : q.s >= 3 ? 1 : .8, w = q.out || q.safe ? .12 : .24; if (LOCAL) return setTimeout(() => lplay('g', k, g), w * 1000); if (!live()) return; const at = X.currentTime + w, c = await clip('g', k); if (c) play(c, { g, at: Math.max(at, X.currentTime), r: rnd(.97, 1.03), p: .08 });
  };

  /* ---------- 응원: 북과 박수 위에 이름을 외친다 ---------- */
  /* o: {n: 타자 이름, home: 홈 팀인가, hot: 0–2, k: 외칠 말} */
  let rl = null, rt = 0; const B = 60 / 116, BAR = B * 4;
  const DR = [[0, 1, 2, 2.5, 3], [0, .5, 1, 2, 2.5, 3], [2, 2.5, 3]], CY = [['d0', 'n', '', '', 'd0', ''], ['d0', 'n', 'd0', 'h', 'd0', 'n', '', ''], ['d1', 'n', 'd1', 'h', 'd1', 'n', 'd1', 'h2']];
  N.rally = o => {
    if (!o) { rl = null; clearInterval(rt); rt = 0; return; } if (LOCAL || !live()) return; const same = rl && rl.home === o.home;
    const nm = '@' + (o.n || ''), f = nf(nm); rl = Object.assign({ i: 0, t: same ? rl.t : X.currentTime + .25 }, o, { f }); if (f) clip(f, nm); clip('g', '@안타'); if (!rt) rt = setInterval(beat, 150); beat();
  };
  async function shout(f, k, at, g, p) { const c = await clip(f, k); if (c && rl) play(c, { at: Math.max(at, X.currentTime + .01), g, p, bus: 'duck' }); }
  function beat() {
    if (!rl || !live() || X.state !== 'running') return; if (rl.t < X.currentTime - .1) rl.t = X.currentTime + .08; if (rl.t > X.currentTime + .4) return;
    const o = rl, c = CY[o.hot || 0], s = c[o.i++ % c.length], t = o.t, p = o.home ? .32 : -.32, g = full() * (o.home ? 1 : .6) * (.62 + .19 * (o.hot || 0)); o.t += BAR; if (!s) return;
    const dr = (P, v) => P.forEach((b, i) => { const at = t + b * B; play(FXB[i % 2 && P.length > 3 ? 'drum2' : 'drum'], { at, g: .5 * g * v, p: p * .7, bus: 'duck', r: rnd(.99, 1.01) }); play(FXB.clap, { at: at + .006, g: .5 * g * v, p, bus: 'duck', r: rnd(.94, 1.06) }); });
    if (s[0] === 'd') return dr(DR[+s[1]], 1); dr(DR[2], .85); if (s === 'n' && !o.k) { if (o.f) shout(o.f, '@' + o.n, t, .8 * g, p); else shout('g', '@안타', t, .8 * g, p); } else shout('g', '@' + (o.k || (s === 'h2' ? '홈런' : '안타')), t, .8 * g, p);
  }

  /* ---------- 중계 ---------- */
  let cur = null, sn = 0;
  const LEAD = new Set(['타석에', '이번타자는', '마운드에']);
  const name = k => { const b = k.replace('!', ''), f = nf(k) || nf(b); if (f) return [[f, NF.has(k) ? k : b]]; for (const n of [1, 2]) { const a = '_' + b.slice(0, n), c = '=' + b.slice(n); if (NF.has(a) && NF.has(c)) return [[nf(a), a], [nf(c), c]]; } return null; };
  N.has = n => !!name(n);
  /* 문장 → [묶음, 열쇠, 뒤에 쉬는 시간] 목록 */
  const parts = x => {
    const f = x[0] ? 'a' : 'c', r = []; if (!D[f]) return r;
    for (const s of x[1].split('¦')) { const k = key(s), e = s.trim().slice(-1), w = e === ',' ? .07 : /[.!?]/.test(e) ? .16 : .02, L = D[f].has(k) ? [[f, k]] : NF.has(k) ? [[nf(k), k]] : /^[가-힣]{1,9}!?$/.test(k) ? name(k) : null; if (!L) { const p = r[r.length - 1]; if (p && LEAD.has(p[1])) r.pop(); continue; } L.forEach((q, i) => r.push([q[0], q[1], i < L.length - 1 ? -.03 : w])); }
    return r;
  };
  N.parts = parts; N.dur = x => N.on && N.vo && (X || LOCAL) && x ? parts(x).reduce((a, p) => a + secs(p[0], p[1]) + p[2], 0) : 0;
  const hush = d => { sn++; if (!cur) return; const c = cur; cur = null; if (LOCAL) { clearTimeout(c.w); if (c.e) c.e.pause(); return; } if (!X) return; for (const s of c.src || []) { s.g.gain.setTargetAtTime(0, X.currentTime, d / 3); try { s.s.stop(X.currentTime + d + .05); } catch (e) { } } duck(0); };
  const duck = v => { const t = X.currentTime; bus.duck.gain.cancelScheduledValues(t); bus.duck.gain.setTargetAtTime(v ? .55 : 1, t, v ? .06 : .35); };
  N.hush = () => hush(.12);
  /* 앞으로 몇 초 더 말하는지 */
  N.left = () => cur ? Math.max(0, cur.end - (X ? X.currentTime : performance.now() / 1000)) : 0;
  /* 지금 이 말을 꺼낼 수 있는지. 앞말이 끝나 가거나 더 큰 장면이면 된다 */
  N.can = x => { const l = N.left(); return l <= .12 || !cur || (x[2] || 0) > cur.lv || (x[2] || 0) === cur.lv && l <= .8; };
  N.say = async x => {
    if (!N.on || !N.vo || !x || !x[1] || (root.document && document.hidden)) return; if (!LOCAL && !live()) return; const P = parts(x); if (!P.length) return;
    if (!N.can(x)) return; const lv = x[2] || 0, l = N.left(); if (l > .12 && cur && lv > cur.lv) hush(.07);
    const T = () => X ? X.currentTime : performance.now() / 1000, my = ++sn, me = { lv, src: [], end: T() + Math.min(l, .8) + N.dur(x) }, st = cur && l > .12 ? cur.end : 0; if (LOCAL) { cur = me; let t = Math.max(0, st - T()); const go = i => { if (my !== sn || i >= P.length) return; me.w = setTimeout(() => { if (my !== sn) return; me.e = lplay(P[i][0], P[i][1], 1); t = secs(P[i][0], P[i][1]) + P[i][2]; go(i + 1); }, Math.max(0, t) * 1000); }; go(0); return; }
    const old = cur; cur = me; const C = await Promise.all(P.map(p => clip(p[0], p[1]))); if (my !== sn || !live()) { if (cur === me) cur = old; return; }
    let t = Math.max(st + .08, X.currentTime + .02); duck(1); C.forEach((c, i) => { if (!c) return; const s = play(c, { at: t, g: 1, bus: 'voice' }); if (s) { me.src.push(s); t = s.end + P[i][2]; } }); me.end = t; setTimeout(() => { if (cur === me) { cur = null; duck(0); } }, Math.max(0, t - X.currentTime) * 1000 + 60);
  };
  /* 경기에 쓸 묶음을 미리 받는다. L: 부를 이름들, M: 경기하는 구단 */
  N.prep = async (L, M) => { if (M) PF = new Set(M.map(t => 'n-' + t)); if (LOCAL && N.on) return lprep(['fx', 'g', 'c', 'a', ...new Set((L || []).flatMap(n => (name(n) || []).map(q => q[0])))].slice(0, 9)); if (LOCAL || !N.on || !root.fetch) return; await load('fx'); if (!N.vo) return; await load('g'); await load('c'); const F = new Map(); for (const n of L || []) for (const q of name(n) || []) F.set(q[0], (F.get(q[0]) || 0) + 1); for (const [f] of [...F].sort((a, b) => b[1] - a[1]).slice(0, 5)) await load(f); await load('a'); };

  /* ---------- 파일로 바로 연 경우: 브라우저가 묶음을 읽지 못하게 막으므로 audio 요소로 자리를 찾아 튼다 ---------- */
  const els = {}; let ln = 0, lb = null;
  function lplay(f, k, g) { const e = D[f] && D[f].get(k); if (!N.on || !e) return null; const [r, n] = fmt(f), id = f + (f === 'fx' ? ln++ % 5 : 0), a = els[id] || (els[id] = new Audio(`snd/${f}.mp3`)); a.volume = clamp(g * (f === 'fx' ? .6 : .9), 0, 1); try { a.currentTime = e[0] * n / r + .04; } catch (x) { } clearTimeout(a.w); const my = a.n = (a.n || 0) + 1; a.play().then(() => { if (a.n === my) a.w = setTimeout(() => a.pause(), e[1] * n / r * 1000 + 30); }, () => { }); return a; }
  /* 첫 마디가 늦지 않게 미리 열어 둔다 */
  const lprep = L => { for (const f of L) { const id = f + 0; if (!els[id]) { const a = els[id] = new Audio(`snd/${f}.mp3`); a.preload = 'auto'; a.load(); } } };
  function lbed() { const e = D.fx && D.fx.get('low'); if (!N.on || !e) return; const [r, n] = RF, s = e[0] * n / r + .06, d = e[1] * n / r - .1; if (!lb) { lb = new Audio('snd/fx.mp3'); lb.t = setInterval(() => { if (lb && (lb.currentTime > s + d || lb.currentTime < s - .2)) lb.currentTime = s; }, 60); try { lb.currentTime = s; } catch (x) { } } lb.volume = clamp((.12 + .2 * N.bed[0]) * N.cr, 0, 1); lb.play().catch(() => { }); }
  function lstop() { if (lb) { clearInterval(lb.t); lb.pause(); lb = null; } for (const k in els) els[k].pause(); }
})(typeof window !== 'undefined' ? window : globalThis);
