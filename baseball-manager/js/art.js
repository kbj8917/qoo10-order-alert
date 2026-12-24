/* SVG 그림: 모자, 등번호 유니폼, 아이콘. 실제 구단 로고·얼굴은 쓰지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, A = FC.Art = {}, esc = FC.esc;
  const T = id => FC.TEAMS[id] || FC.TEAMS.FA;
  A.shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = x => Math.max(0, Math.min(255, Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

  A.cap = (id, s = 36) => {
    const t = T(id), d = A.shade(t.c, -.28), l = A.shade(t.c, .16);
    return `<svg class="cap" width="${s}" height="${Math.round(s * .82)}" viewBox="0 0 50 41" aria-hidden="true"><path d="M7 28C6 12 14 3 25 3s19 9 18 25z" fill="${t.c}"/><path d="M25 3c11 0 19 9 18 25h-9C35 15 31 6 25 3z" fill="${d}"/><path d="M13 10c3-4 7-6 11-6-5 3-8 8-9 14z" fill="${l}" opacity=".55"/><path d="M6.5 27c7-3.5 30-3.5 37 0 3.5 6-5 12-18.5 12S3 33 6.5 27z" fill="${t.c2}"/><path d="M5.8 31c5 5.5 33 5.5 38.4 0-1 5-8.5 8-19.2 8S6.8 36 5.8 31z" fill="${A.shade(t.c2, -.32)}"/><circle cx="25" cy="3.4" r="1.7" fill="${t.c2}"/><text x="25" y="24" text-anchor="middle" font-family="Graduate,Georgia,serif" font-size="17" fill="#fff" stroke="${d}" stroke-width=".6">${t.cap}</text></svg>`;
  };
  /* 뒷모습 초상: 모자, 유니폼, 이름, 등번호 */
  A.back = (p, s = 120, o = {}) => {
    const t = T(p.t), n = esc(p.n), w = p.n.length, fs = w > 5 ? 9 : w > 4 ? 11 : w > 3 ? 12.5 : 14.5, dk = A.shade(t.c, -.25);
    return `<svg class="back" width="${s}" height="${s}" viewBox="0 0 120 120" role="img" aria-label="${n} ${p.no == null ? '' : p.no}번 유니폼"><rect width="120" height="120" fill="${t.c}"/><path d="M0 84h120v36H0z" fill="${dk}"/><path d="M0 83h120v2.4H0z" fill="#F4D23E"/>
<path d="M50 40h20v16H50z" fill="#D9A27C"/><path d="M50 47h20v5c-6 4-14 4-20 0z" fill="#B97F5C"/><circle cx="43.5" cy="37" r="2.8" fill="#D9A27C"/><circle cx="76.5" cy="37" r="2.8" fill="#C58C67"/><path d="M44.5 32h31c0 6-1.5 9.5-5 12.5h-21c-3.5-3-5-6.5-5-12.5z" fill="#26201E"/><path d="M42 33C41 16 49 7 60 7s19 9 18 26c-10-3-26-3-36 0z" fill="${A.shade(t.c, .1)}" stroke="${t.c2}" stroke-width=".8"/><path d="M52 33c1-5 4-7 8-7s7 2 8 7c-5-1-11-1-16 0z" fill="#1E1B1A"/><path d="M51 33h18v3H51z" fill="${t.c2}"/><circle cx="60" cy="7.6" r="1.8" fill="${t.c2}"/>
<path d="M50 50c5 4 15 4 20 0 12 3 25 7 31 13 6 7 9 21 11 37l-16 5-4-15v30H28V90l-4 15-16-5c2-16 5-30 11-37 6-6 19-10 31-13z" fill="#fff"/><path d="M70 50c12 3 25 7 31 13 6 7 9 21 11 37l-16 5-4-15v30H74c6-20 6-44-4-70z" fill="#E7E9EC"/><path d="M50 50c5 4 15 4 20 0l2 .6c-6 6-18 6-24 0z" fill="${t.c}"/><path d="M9.6 92 25 97l-1 5.4L8.6 97zM110.4 92 95 97l1 5.4 15.4-5.4z" fill="${t.c}"/>
<text x="60" y="68" text-anchor="middle" font-family="'Black Han Sans',Pretendard,sans-serif" font-size="${fs}" fill="${t.c}">${n}</text><text x="60" y="${107}" text-anchor="middle" font-family="Graduate,Georgia,serif" font-size="${String(p.no == null ? '' : p.no).length > 2 ? 30 : 38}" fill="${t.c}">${p.no == null ? '' : p.no}</text></svg>`;
  };
  A.num = p => { const t = T(p.t); return `<span class="num" style="background:${t.c};color:${t.ink}">${p.no == null ? '-' : p.no}</span>`; };

  /* 24×24 선 아이콘 */
  const I = {
    home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', squad: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5M15.5 11a3 3 0 1 0-1-5.8M17 14c3 .4 5 2.5 5 6', line: 'M12 3 21 12 12 21 3 12zM12 8.5 15.5 12 12 15.5 8.5 12z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', table: 'M4 20V10M10 20V4M16 20v-7M21 20H3', train: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10', market: 'M4 8h13l-3-3M20 16H7l3 3', club: 'M3 20h18M5 20V9l7-5 7 5v11M10 20v-6h4v6', mail: 'M3 6h18v13H3zM3 7l9 7 9-7', hist: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8', set: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 12l2-1-1-3-2.2.3-1.6-1.6L16.5 4l-3-1-1.5 2-1.5-2-3 1 .3 2.7-1.6 1.6L4 8l-1 3 2 1-2 1 1 3 2.2-.3 1.6 1.6L7.5 20l3 1 1.5-2 1.5 2 3-1-.3-2.7 1.6-1.6L20 16l1-3z',
    find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21', eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', menu: 'M4 6h16M4 12h16M4 18h16', drag: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
    play: 'M7 4v16l13-8z', ff: 'M3 5v14l9-7zM12 5v14l9-7z', skip: 'M4 5v14l11-7zM18 5v14', pause: 'M8 5v14M16 5v14', next: 'M5 12h13M13 6l6 6-6 6', back: 'M19 12H6M11 6l-6 6 6 6', x: 'M6 6l12 12M18 6 6 18', up: 'M12 19V6M6 11l6-6 6 6', dn: 'M12 5v13M6 13l6 6 6-6', more: 'M5 12h.01M12 12h.01M19 12h.01', bat: 'M4 20l3-3M6 15l9-10c1.5-1.5 4-1 5 0s1.5 3.5 0 5L10 19z', ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 5.5c3 3.5 3 9.5 0 13M18 5.5c-3 3.5-3 9.5 0 13', star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z', heal: 'M12 5v14M5 12h14', swap: 'M7 4v14l-3-3M17 20V6l3 3', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', plus: 'M12 5v14M5 12h14', chk: 'M5 13l4 4L19 7', q: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5h.01', snd: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6', mute: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5', bolt: 'M13 3 5 14h6l-1 7 8-11h-6z'
  };
  A.i = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n] || I.more}"/></svg>`;

  /* 별점 */
  A.stars = v => { let o = ''; for (let i = 1; i <= 5; i++) { const f = v >= i ? 1 : v >= i - .5 ? .5 : 0; o += `<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.6l-5.9 3.2 1.2-6.7L2.5 9.5l6.6-.9z" fill="var(--line)"/>${f ? `<path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.6l-5.9 3.2 1.2-6.7L2.5 9.5l6.6-.9z" fill="var(--star)" ${f < 1 ? 'style="clip-path:inset(0 50% 0 0)"' : ''}/>` : ''}</svg>`; } return `<span class="stars" role="img" aria-label="별 ${v}개">${o}</span>`; };

  /* 능력 방사형 도표. rows: [[이름, 값(1~20)]...] */
  A.radar = (rows, s = 220, col = 'var(--ac)') => {
    const n = rows.length, c = 110, R = 74, pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; }, poly = r => rows.map((_, i) => pt(i, r).map(x => x.toFixed(1)).join()).join(' ');
    return `<svg class="radar" width="${s}" height="${s}" viewBox="0 0 220 220" role="img" aria-label="${rows.map(x => x[0] + ' ' + Math.round(x[1])).join(', ')}">${[.25, .5, .75, 1].map(k => `<polygon points="${poly(R * k)}" fill="${k === 1 ? 'var(--sf2)' : 'none'}" stroke="var(--line)"/>`).reverse().join('')}<polygon points="${poly(R * .5)}" fill="none" stroke="var(--mut)" stroke-dasharray="3 3" opacity=".7"/><polygon points="${rows.map((x, i) => pt(i, R * Math.max(.05, x[1] / 20)).map(v => v.toFixed(1)).join()).join(' ')}" fill="${col}" fill-opacity=".3" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>${rows.map((x, i) => { const [a, b] = pt(i, R + 17); return `<text x="${a.toFixed(1)}" y="${(b + 4).toFixed(1)}" text-anchor="middle" font-size="13" fill="var(--ink)">${x[0]}</text>`; }).join('')}</svg>`;
  };
  /* 작은 꺾은선 */
  A.spark = (v, w = 260, h = 60, o = {}) => { if (v.length < 2) return ''; const lo = o.lo != null ? o.lo : Math.min(...v), hi = o.hi != null ? o.hi : Math.max(...v), x = i => i / (v.length - 1) * w, y = z => h - (z - lo) / ((hi - lo) || 1) * h, d = v.map((z, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(z).toFixed(1)).join(''); return `<svg class="spark" viewBox="0 -3 ${w} ${h + 6}" preserveAspectRatio="none" aria-hidden="true">${o.mid != null ? `<path d="M0 ${y(o.mid)}H${w}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>` : ''}<path d="${d}" fill="none" stroke="${o.c || 'var(--ac)'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
})(typeof window !== 'undefined' ? window : globalThis);
