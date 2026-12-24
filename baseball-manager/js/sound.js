/* 효과음: 파일 없이 브라우저에서 만들어 낸다 */
(function (root) {
  'use strict';
  const FC = root.FC, N = FC.Snd = { on: true, x: null, buf: null };
  const go = () => { if (!N.on) return null; try { N.x = N.x || new (root.AudioContext || root.webkitAudioContext)(); if (N.x.state === 'suspended') N.x.resume().catch(() => { }); if (!N.buf) { const n = N.x.sampleRate * 2, b = N.x.createBuffer(1, n, N.x.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; } N.buf = b; } return N.x; } catch (e) { return null; } };
  const noise = (dur, f, q, vol, at = 0, rise = .004, f2) => { const c = go(); if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = N.buf; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.linearRampToValueAtTime(f2, t + dur); b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const tone = (f, dur, vol, type = 'triangle', at = 0, f2) => { const c = go(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02); };
  N.bat = (q = 0) => { noise(.09, 1700 + q * 500, 1.2, .8); tone(420 + q * 160, .07, .35, 'triangle', 0, 180); };
  N.mitt = () => { noise(.07, 520, 1.4, .55); tone(150, .06, .3, 'sine', 0, 70); };
  N.whiff = () => noise(.16, 900, .9, .16, 0, .05, 2400);
  N.cheer = (k = 1) => { noise(1.1 + k, 950, .5, .16 * k, 0, .25, 1250); noise(1.3 + k, 1900, .8, .06 * k, .08, .3); };
  N.sigh = () => noise(.9, 620, .7, .1, 0, .12, 380);
  N.ok = () => { tone(660, .09, .12); tone(990, .13, .12, 'triangle', .07); };
  N.wake = go;
})(typeof window !== 'undefined' ? window : globalThis);
