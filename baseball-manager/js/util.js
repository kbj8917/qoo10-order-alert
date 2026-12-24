/* 공용 유틸리티: 난수, 날짜, 한글 조사, 표기 */
(function (root) {
  'use strict';
  const FC = root.FC = root.FC || {};

  /* ---------- 난수 ---------- */
  class Rng {
    constructor(seed) { this.s = (seed >>> 0) || 1; }
    next() {
      let t = (this.s = (this.s + 0x6D2B79F5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    f(a, b) { return a + (b - a) * this.next(); }
    i(a, b) { return Math.floor(a + (b - a + 1) * this.next()); }
    p(x) { return this.next() < x; }
    g(m, s) {
      let u = 0, v = 0;
      while (u === 0) u = this.next();
      while (v === 0) v = this.next();
      return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v);
    }
    pick(a) { return a[Math.floor(this.next() * a.length)]; }
    /* [[값, 가중치], ...] 또는 {값: 가중치} */
    w(a) {
      const e = Array.isArray(a) ? a : Object.entries(a);
      let t = 0;
      for (const x of e) t += x[1];
      let r = this.next() * t;
      for (const x of e) { r -= x[1]; if (r <= 0) return x[0]; }
      return e[e.length - 1][0];
    }
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
  }
  FC.Rng = Rng;
  FC.R = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  FC.hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- 수학 ---------- */
  FC.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  /* 홈에서 각도 a(왼쪽 -45 ~ 오른쪽 45)로 본 담장까지의 거리와 담장 높이. 좌우가 다른 구장은 r, el, er, lw 가 있다 */
  FC.fence = (p, a) => { const t = Math.min(1, Math.abs(a) / 45), R = a > 0; return p.c - (p.c - (R && p.r ? p.r : p.l)) * Math.pow(t, (R ? p.er : p.el) || 1.35); };
  FC.wallH = (p, a) => a > 20 && p.rw ? p.rw : a < (p.la || -20) && p.lw ? p.lw : p.w || 3;
  FC.lerp = (a, b, t) => a + (b - a) * t;
  FC.logit = p => Math.log(p / (1 - p));
  FC.sig = x => 1 / (1 + Math.exp(-x));
  FC.sum = (a, f) => { let t = 0; for (const x of a) t += f ? f(x) : x; return t; };
  FC.avg = (a, f) => a.length ? FC.sum(a, f) / a.length : 0;
  FC.r1 = x => Math.round(x * 10) / 10;
  FC.r2 = x => Math.round(x * 100) / 100;
  /* 꺾은선 보간: pts = [[x,y],...] */
  FC.curve = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return FC.lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };

  /* ---------- 날짜: 2027-01-01 을 0 으로 하는 일 수 ---------- */
  const EPOCH = Date.UTC(2027, 0, 1), DAY = 86400000;
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const D = FC.D = {
    of: (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY),
    date: n => new Date(EPOCH + n * DAY),
    y: n => D.date(n).getUTCFullYear(),
    m: n => D.date(n).getUTCMonth() + 1,
    d: n => D.date(n).getUTCDate(),
    wd: n => D.date(n).getUTCDay(),
    full: n => `${D.y(n)}년 ${D.m(n)}월 ${D.d(n)}일 (${WD[D.wd(n)]})`,
    md: n => `${D.m(n)}월 ${D.d(n)}일 (${WD[D.wd(n)]})`,
    s: n => `${D.m(n)}/${D.d(n)}`,
    sw: n => `${D.m(n)}/${D.d(n)} ${WD[D.wd(n)]}`,
    WD
  };

  /* ---------- 문자열 ---------- */
  FC.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* josa('김도영','이/가') → '김도영이' : 받침 유무에 따라 조사 선택 */
  const LAT = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, h: 0, i: 0, j: 0, k: 0, l: 1, m: 1, n: 1, o: 0, p: 0, q: 0, r: 1, s: 0, t: 0, u: 0, v: 0, w: 0, x: 0, y: 0, z: 0 };
  const DIG = [1, 1, 0, 1, 0, 0, 1, 1, 1, 0];
  FC.batchim = w => {
    const s = String(w).trim(), c = s.charCodeAt(s.length - 1), ch = s[s.length - 1] || '';
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28;
    if (/\d/.test(ch)) return DIG[+ch] ? (ch === '1' || ch === '7' || ch === '8' ? 8 : 1) : 0;
    const l = LAT[ch.toLowerCase()];
    return l ? (ch.toLowerCase() === 'l' ? 8 : 1) : 0;
  };
  FC.josa = (w, pair) => {
    const [a, b] = pair.split('/'), t = FC.batchim(w);
    if (a === '으로') return w + (t === 0 || t === 8 ? b : a);
    return w + (t ? a : b);
  };
  /* 템플릿: '{b|이/가} 친 공' */
  FC.tpl = (s, v) => s.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, k, j) => j ? FC.josa(v[k], j) : v[k]);

  FC.won = eok => { /* 억 단위 금액 → '12억 3,000만원' */
    const neg = eok < 0 ? '-' : '', man = Math.round(Math.abs(eok) * 10000 / 100) * 100;
    const e = Math.floor(man / 10000), m = man % 10000;
    if (!e) return neg + m.toLocaleString() + '만원';
    return neg + e.toLocaleString() + '억' + (m >= 1000 || (m && e < 10) ? ' ' + m.toLocaleString() + '만원' : '원');
  };
  FC.wonS = eok => { const x = Math.abs(eok), n = eok < 0 ? '-' : ''; return x >= 10 ? n + Math.round(x) + '억' : x >= 1 ? n + (Math.round(x * 10) / 10) + '억' : n + (Math.round(x * 100) * 100).toLocaleString() + '만'; };
  FC.avg3 = (h, ab) => ab ? (h / ab).toFixed(3).replace(/^0/, '') : '.000';
  FC.f3 = x => (isFinite(x) ? x : 0).toFixed(3).replace(/^0/, '');
  FC.ip = outs => `${Math.floor(outs / 3)}${outs % 3 ? (outs % 3 === 1 ? '⅓' : '⅔') : ''}`;
  FC.era = (er, outs) => outs ? (er * 27 / outs).toFixed(2) : er ? '99.99' : '-';
  FC.pct = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '.000';
  FC.gb = x => x === 0 ? '-' : x.toFixed(1);
  FC.sign = x => (x > 0 ? '+' : '') + x;
  FC.by = (f, desc) => (a, b) => desc ? f(b) - f(a) : f(a) - f(b);
  FC.clone = o => JSON.parse(JSON.stringify(o));
})(typeof window !== 'undefined' ? window : globalThis);
