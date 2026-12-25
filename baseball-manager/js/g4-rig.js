/* 뼈대 계산: 전역 회전으로 저장한 자세 → 관절 위치 → 스킨 행렬. 손 IK, 자세 섞기, 클립 재생 */
(function () {
  const FC = window.FC, G = FC.G4 = FC.G4 || {};
  const NB = 56, MAIN = 22;
  const B = G.B = { PEL: 0, SP: 1, SP1: 2, SP2: 3, NK: 4, HD: 5, LCL: 6, LUA: 7, LFA: 8, LHA: 9, RCL: 10, RUA: 11, RFA: 12, RHA: 13, LTH: 14, LCA: 15, LFO: 16, LTO: 17, RTH: 18, RCA: 19, RFO: 20, RTO: 21, LF: 22, RF: 37, LSW: 52, RSW: 53, LTW: 54, RTW: 55 };
  /* --- 작은 수학 (배열+자리) --- */
  const Q = G.Q = {
    mul(o, i, a, j, b, k) { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; },
    mulc(o, i, a, j, b, k) { Q.mul(o, i, a, j, [-b[k], -b[k + 1], -b[k + 2], b[k + 3]], 0); },          // a·b⁻¹
    cmul(o, i, a, j, b, k) { Q.mul(o, i, [-a[j], -a[j + 1], -a[j + 2], a[j + 3]], 0, b, k); },          // a⁻¹·b
    rot(o, i, q, j, x, y, z) { const qx = q[j], qy = q[j + 1], qz = q[j + 2], qw = q[j + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[i] = x + qw * tx + qy * tz - qz * ty; o[i + 1] = y + qw * ty + qz * tx - qx * tz; o[i + 2] = z + qw * tz + qx * ty - qy * tx; },
    ax(x, y, z, a) { const l = Math.hypot(x, y, z) || 1, s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; },
    arc(ax, ay, az, bx, by, bz) { let l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l; const d = ax * bx + ay * by + az * bz; if (d < -.9999) { const t = Math.abs(ax) < .9 ? [0, -az, ay] : [az, 0, -ax]; return Q.nz([...t, 0]); } return Q.nz([ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx, 1 + d]); },
    nz(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; },
    nl(o, i, a, j, b, k, t) { const d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], s = d < 0 ? -t : t, u = 1 - t; let x = a[j] * u + b[k] * s, y = a[j + 1] * u + b[k + 1] * s, z = a[j + 2] * u + b[k + 2] * s, w = a[j + 3] * u + b[k + 3] * s; const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; },
    sl(o, i, a, j, b, k, t) { let d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], s = 1; if (d < 0) { d = -d; s = -1; } if (d > .9985) return Q.nl(o, i, a, j, b, k, t); const th = Math.acos(d), n = 1 / Math.sin(th), u = Math.sin((1 - t) * th) * n, v = Math.sin(t * th) * n * s; o[i] = a[j] * u + b[k] * v; o[i + 1] = a[j + 1] * u + b[k + 1] * v; o[i + 2] = a[j + 2] * u + b[k + 2] * v; o[i + 3] = a[j + 3] * u + b[k + 3] * v; },
    frame(ax, ay, az, bx, by, bz) { // 열 [a, b', a×b'] → 쿼터니언
      let l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; let d = ax * bx + ay * by + az * bz; bx -= ax * d; by -= ay * d; bz -= az * d; l = 1 / (Math.hypot(bx, by, bz) || 1); bx *= l; by *= l; bz *= l; const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      return Q.fromM(ax, bx, cx, ay, by, cy, az, bz, cz);
    },
    fromM(a, b, c, d, e, f, g, h, i) { const t = a + e + i; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s]; } return Q.nz(q); }
  };
  let R = null, PAR = null, OFF = null, L = {}; // 바인드 위치, 부모, 부모에서의 거리
  G.initRig = function (body) {
    if (R) return; const m = body.meta, n = m.bones.length; R = new Float32Array(NB * 3); PAR = new Int8Array(NB).fill(-1);
    for (let i = 0; i < n; i++) { R.set(m.pos[i], i * 3); PAR[i] = m.parent[i]; }
    for (const [i, p, t] of [[52, 6, 7], [53, 10, 11], [54, 8, 8], [55, 12, 12]]) { R.set(R.subarray(t * 3, t * 3 + 3), i * 3); PAR[i] = p; }
    OFF = new Float32Array(NB * 3); for (let i = 1; i < NB; i++) { const p = PAR[i]; if (p >= 0) for (let k = 0; k < 3; k++) OFF[i * 3 + k] = R[i * 3 + k] - R[p * 3 + k]; }
    const len = i => Math.hypot(OFF[i * 3], OFF[i * 3 + 1], OFF[i * 3 + 2]); L = { ua: len(8), fa: len(9), th: len(15), ca: len(16) };
    G.R = R; G.OFF = OFF; G.LEN = L; buildHands(); buildRef();
  };
  /* 바인드 기준 프레임(팔·다리·손) */
  const RF = {}; G.RF = RF;
  function v(i) { return [OFF[i * 3], OFF[i * 3 + 1], OFF[i * 3 + 2]]; }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }; G.cross = cross; G.nrm = nrm;
  function buildRef() {
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const ua = v(B[s + 'FA']), fa = v(B[s + 'HA']), e = nrm(cross(ua, fa)), f0 = B[s + 'F'], h = v(f0 + 6), i1 = v(f0 + 3), i4 = v(f0 + 12), lt = [i1[0] - i4[0], i1[1] - i4[1], i1[2] - i4[2]];
      const ph = 14 * Math.PI / 180, lat = [Math.cos(ph), 0, -k * Math.sin(ph)], th = v(B[s + 'CA']), ca = v(B[s + 'FO']);
      const a = nrm(h), lx = nrm(lt), d0 = lx[0] * a[0] + lx[1] * a[1] + lx[2] * a[2], l = nrm([lx[0] - a[0] * d0, lx[1] - a[1] * d0, lx[2] - a[2] * d0]), dn = cross(a, l).map(x => x * (s === 'L' ? -1 : 1)); // dn=손등
      RF[s] = { ua, fa, e, h, l, dn, lat, th, ca, ax: nrm(fa), grip: [a[0] * .083 - dn[0] * .026, a[1] * .083 - dn[1] * .026, a[2] * .083 - dn[2] * .026], uaI: inv(Q.frame(...ua, ...e)), faI: inv(Q.frame(...fa, ...e)), haI: inv(Q.frame(...a, ...l)), thI: inv(Q.frame(-th[0], -th[1], -th[2], ...lat)), caI: inv(Q.frame(-ca[0], -ca[1], -ca[2], ...lat)) };
    }
  }
  const inv = q => [-q[0], -q[1], -q[2], q[3]];
  /* --- 손 모양: 손가락 관절을 손바닥 쪽으로 구부린다 --- */
  const HP = G.HP = {};
  function buildHands() {
    const shape = { open: [4, 6, 5, 3, .1], rest: [16, 22, 14, 6, .35], fist: [72, 88, 50, 0, .95], bat: [58, 82, 46, 0, .85], ball: [20, 34, 22, 9, .6], spread: [-4, 5, 4, 12, 0], point: [74, 88, 50, 0, .9, 1], glove: [22, 24, 16, 7, .3], two: [74, 88, 50, 0, .9, 2] };
    /* 손가락마다 다른 굽힘(검지 → 새끼, 관절 셋): 힘을 뺀 손은 새끼로 갈수록 더 말린다. loose 는 달릴 때의 느슨한 주먹 */
    shape.loose = [48, 62, 34, 1, .72]; shape.rest2 = [20, 24, 14, 3, .30]; const PF = { rest: [[13, 19, 10], [20, 27, 15], [27, 32, 18], [31, 33, 18]], rest2: [[22, 26, 13], [27, 32, 17], [31, 34, 19], [33, 34, 19]], loose: [[42, 56, 30], [50, 64, 36], [56, 68, 38], [58, 68, 38]], glove: [[20, 22, 14], [23, 25, 16], [26, 27, 18], [28, 28, 18]] }; shape.rest[3] = 3;
    for (const s of ['L', 'R']) {
      const f0 = B[s + 'F'], h = nrm(v(f0 + 6)), i1 = v(f0 + 3), i4 = v(f0 + 12), lt = nrm([i1[0] - i4[0], i1[1] - i4[1], i1[2] - i4[2]]), sg = s === 'L' ? 1 : -1; let dn = nrm(cross(h, lt)); if (s === 'L') dn = dn.map(x => -x);
      for (const k in shape) {
        const [a, b, c, sp, th, ext] = shape[k], o = new Float32Array(15 * 4); // 손 기준 지역 회전(누적)
        for (let f = 0; f < 5; f++) {
          let q = [0, 0, 0, 1];
          for (let j = 0; j < 3; j++) {
            let r;
            if (f === 0) { const t = th * [48, 34, 40][j]; const d = nrm(v(f0 + 1)); const axT = nrm([dn[0] * .55 + h[0] * .35 * sg * -1, dn[1] * .55 + h[1] * .35 * sg * -1, dn[2] * .55 + h[2] * .35 * sg * -1]); r = Q.ax(...cross(d, nrm([-dn[0] * .6 - lt[0] * .75, -dn[1] * .6 - lt[1] * .75, -dn[2] * .6 - lt[2] * .75])), t * Math.PI / 180); }
            else { const straight = ext && f <= ext, g = straight ? [6, 6, 4][j] : PF[k] ? PF[k][f - 1][j] : [a, b, c][j] * (1 + (f - 2.5) * .03); const axf = lt.map(x => x * (s === 'L' ? 1 : -1)); r = Q.ax(...axf, -g * Math.PI / 180); if (j === 0) { const sd = Q.ax(...dn, (2.5 - f) * sp * Math.PI / 180 * (s === 'L' ? -1 : 1)); const t = [0, 0, 0, 1]; Q.mul(t, 0, sd, 0, r, 0); r = t; } }
            const t = [0, 0, 0, 1]; Q.mul(t, 0, q, 0, r, 0); q = t; o.set(q, (f * 3 + j) * 4);
          }
        }
        HP[s + k] = o;
      }
    }
  }
  G.rebuildHands = buildHands;
  /* --- 자세 --- */
  class Pose {
    constructor() { this.q = new Float32Array(MAIN * 4); for (let i = 0; i < MAIN; i++) this.q[i * 4 + 3] = 1; this.pel = new Float32Array([0, .895, 0]); this.bp = new Float32Array(3); this.bq = new Float32Array([0, 0, 0, 1]); this.bat = 0; this.bl = this.br = 1; }
    copy(o) { this.q.set(o.q); this.pel.set(o.pel); this.bp.set(o.bp); this.bq.set(o.bq); this.bat = o.bat; this.bl = o.bl; this.br = o.br; return this; }
    mix(o, t) { if (t <= 0) return this; if (t >= 1) return this.copy(o); for (let i = 0; i < MAIN; i++) Q.nl(this.q, i * 4, this.q, i * 4, o.q, i * 4, t); for (let k = 0; k < 3; k++) this.pel[k] += (o.pel[k] - this.pel[k]) * t; if (o.bat && this.bat) { for (let k = 0; k < 3; k++) this.bp[k] += (o.bp[k] - this.bp[k]) * t; Q.sl(this.bq, 0, this.bq, 0, o.bq, 0, t); } else if (o.bat) { this.bp.set(o.bp); this.bq.set(o.bq); this.bat = 1; } return this; }
    /* 일부 뼈만 (상체 겹치기) */
    mixSome(o, t, list) { for (const i of list) Q.nl(this.q, i * 4, this.q, i * 4, o.q, i * 4, t); return this; }
    /* 왼손잡이용 좌우 뒤집기 (x=0 기준) */
    mirror() {
      const q = this.q, sw = (a, b) => { for (let k = 0; k < 4; k++) { const t = q[a * 4 + k]; q[a * 4 + k] = q[b * 4 + k]; q[b * 4 + k] = t; } };
      for (let i = 0; i < 4; i++) { sw(6 + i, 10 + i); sw(14 + i, 18 + i); } for (let i = 0; i < MAIN; i++) { q[i * 4 + 1] *= -1; q[i * 4 + 2] *= -1; } this.pel[0] *= -1; this.bp[0] *= -1; this.bq[1] *= -1; this.bq[2] *= -1; return this;
    }
    /* 수직축 회전 + 이동 (전역) */
    place(yaw, x, y, z) { const r = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], q = this.q; for (let i = 0; i < MAIN; i++) Q.mul(q, i * 4, r, 0, q, i * 4); Q.rot(this.pel, 0, r, 0, this.pel[0], this.pel[1], this.pel[2]); this.pel[0] += x; this.pel[1] += y; this.pel[2] += z; if (this.bat) { Q.rot(this.bp, 0, r, 0, this.bp[0], this.bp[1], this.bp[2]); this.bp[0] += x; this.bp[1] += y; this.bp[2] += z; Q.mul(this.bq, 0, r, 0, this.bq, 0); } return this; }
    turn(i, q) { Q.mul(this.q, i * 4, q, 0, this.q, i * 4); }
  }
  G.Pose = Pose;
  /* --- 뼈대 하나(선수 한 명) --- */
  const NZ = new Float32Array(4);
  class Rig {
    constructor() { this.q = new Float32Array(NB * 4); this.p = new Float32Array(NB * 3); this.hl = 'Lrest'; this.hr = 'Rrest'; this.hlq = new Float32Array(60); this.hrq = new Float32Array(60); this.k = 1; this.fresh = true; this.m = new Float32Array(NB * 16); for (let i = 0; i < NB; i++) this.m[i * 16 + 15] = 1; }
    /* 자세 → 전역 위치. s=키 배율, 원점(ox,oy,oz) 기준으로 확대 */
    fk(P, s, ox = 0, oy = 0, oz = 0) {
      const q = this.q, p = this.p; this.s = s; q.set(P.q); p[0] = ox + (P.pel[0] - ox) * s; p[1] = oy + (P.pel[1] - oy) * s; p[2] = oz + (P.pel[2] - oz) * s;
      for (let i = 1; i < MAIN; i++) this.child(i);
    }
    child(i) { const a = PAR[i], j = i * 3, s = this.s; Q.rot(this.p, j, this.q, a * 4, OFF[j] * s, OFF[j + 1] * s, OFF[j + 2] * s); this.p[j] += this.p[a * 3]; this.p[j + 1] += this.p[a * 3 + 1]; this.p[j + 2] += this.p[a * 3 + 2]; }
    at(i, o) { o = o || [0, 0, 0]; const p = this.p; o[0] = p[i * 3]; o[1] = p[i * 3 + 1]; o[2] = p[i * 3 + 2]; return o; }
    /* 뼈 i에 붙은 점(바인드 기준 오프셋) */
    pt(i, x, y, z, o) { o = o || [0, 0, 0]; const s = this.s; Q.rot(o, 0, this.q, i * 4, x * s, y * s, z * s); o[0] += this.p[i * 3]; o[1] += this.p[i * 3 + 1]; o[2] += this.p[i * 3 + 2]; return o; }
    /* 팔 IK: 손목을 (x,y,z)로. pole=팔꿈치가 향할 점. hq를 주면 손 회전 고정 */
    arm(side, tx, ty, tz, w = 1, hq = null, pole = null) {
      if (w <= 0) return; const c = side === 'L' ? B.LUA : B.RUA, f = c + 1, h = c + 2, r = RF[side], s = this.s, p = this.p, q = this.q; const S = this.at(c), H = this.at(h), E = this.at(f);
      if (w < 1) { tx = H[0] + (tx - H[0]) * w; ty = H[1] + (ty - H[1]) * w; tz = H[2] + (tz - H[2]) * w; }
      const l1 = L.ua * s, l2 = L.fa * s; let dx = tx - S[0], dy = ty - S[1], dz = tz - S[2], D = Math.hypot(dx, dy, dz) || 1e-6; const m = (l1 + l2) * .9985; const ux = dx / D, uy = dy / D, uz = dz / D; if (D > m) D = m; if (D < .12 * s) D = .12 * s;
      const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a)); const P0 = pole || E; let px = P0[0] - S[0], py = P0[1] - S[1], pz = P0[2] - S[2]; const d = px * ux + py * uy + pz * uz; px -= ux * d; py -= uy * d; pz -= uz * d; let pl = Math.hypot(px, py, pz); if (pl < 1e-4) { px = 0; py = -1; pz = -.3; const d2 = px * ux + py * uy + pz * uz; px -= ux * d2; py -= uy * d2; pz -= uz * d2; pl = Math.hypot(px, py, pz); } px /= pl; py /= pl; pz /= pl;
      const ex = ux * a + px * hh, ey = uy * a + py * hh, ez = uz * a + pz * hh, gx = ux * D - ex, gy = uy * D - ey, gz = uz * D - ez;
      const nx = ey * gz - ez * gy, ny = ez * gx - ex * gz, nz = ex * gy - ey * gx; let n = Math.hypot(nx, ny, nz) / (l1 * l2); const oe = [0, 0, 0]; Q.rot(oe, 0, q, c * 4, ...r.e); const k = Math.min(1, Math.max(0, (n - .08) / .2)), nl = n * l1 * l2 || 1, e = [nx / nl * k + oe[0] * (1 - k), ny / nl * k + oe[1] * (1 - k), nz / nl * k + oe[2] * (1 - k)];
      const old = [q[h * 4], q[h * 4 + 1], q[h * 4 + 2], q[h * 4 + 3]], of = [q[f * 4], q[f * 4 + 1], q[f * 4 + 2], q[f * 4 + 3]];
      Q.mul(q, c * 4, Q.frame(ex, ey, ez, ...e), 0, r.uaI, 0); Q.mul(q, f * 4, Q.frame(gx, gy, gz, ...e), 0, r.faI, 0);
      if (hq) { if (w >= 1) { q[h * 4] = hq[0]; q[h * 4 + 1] = hq[1]; q[h * 4 + 2] = hq[2]; q[h * 4 + 3] = hq[3]; } else Q.sl(q, h * 4, old, 0, hq, 0, w); }
      else { const rel = [0, 0, 0, 1]; Q.cmul(rel, 0, of, 0, old, 0); Q.mul(q, h * 4, q, f * 4, rel, 0); }
      this.child(f); this.child(h);
    }
    /* 다리 IK: 발목을 목표로, 발 회전 유지 */
    leg(side, tx, ty, tz, w = 1, fq = null) {
      if (w <= 0) return; const c = side === 'L' ? B.LTH : B.RTH, f = c + 1, h = c + 2, r = RF[side], s = this.s, q = this.q; const S = this.at(c), E = this.at(f), H = this.at(h); tx = H[0] + (tx - H[0]) * w; ty = H[1] + (ty - H[1]) * w; tz = H[2] + (tz - H[2]) * w;
      const l1 = L.th * s, l2 = L.ca * s; let dx = tx - S[0], dy = ty - S[1], dz = tz - S[2], D = Math.hypot(dx, dy, dz) || 1e-6; const ux = dx / D, uy = dy / D, uz = dz / D; D = Math.min(D, (l1 + l2) * .9992); D = Math.max(D, .2 * s); const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a)); let px = E[0] - S[0], py = E[1] - S[1], pz = E[2] - S[2]; const lt = [0, 0, 0]; Q.rot(lt, 0, q, c * 4, ...r.lat); { const fx = lt[1] * -uz + lt[2] * uy, fy = lt[2] * -ux + lt[0] * uz, fz = lt[0] * -uy + lt[1] * ux; px += fx * .08; py += fy * .08; pz += fz * .08; } const d = px * ux + py * uy + pz * uz; px -= ux * d; py -= uy * d; pz -= uz * d; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
      const ex = ux * a + px * hh, ey = uy * a + py * hh, ez = uz * a + pz * hh, gx = ux * D - ex, gy = uy * D - ey, gz = uz * D - ez; const lc = [0, 0, 0]; Q.rot(lc, 0, q, f * 4, ...r.lat);
      Q.mul(q, c * 4, Q.frame(-ex, -ey, -ez, ...lt), 0, r.thI, 0); Q.mul(q, f * 4, Q.frame(-gx, -gy, -gz, ...lc), 0, r.caI, 0); if (fq) { if (w >= 1) q.set(fq, h * 4); else Q.sl(q, h * 4, q, h * 4, fq, 0, w); }
      this.child(f); this.child(h); this.child(h + 1);
    }
    /* 관절 하나를 돌리고 자식 위치를 다시 계산 */
    turn(i, r) { for (let j = i; j < MAIN; j++) { let a = j; while (a > i) a = PAR[a]; if (a === i) Q.mul(this.q, j * 4, r, 0, this.q, j * 4); } for (let j = i + 1; j < MAIN; j++) { let a = j; while (a > i) a = PAR[a]; if (a === i) this.child(j); } }
    /* 손가락 목표 모양: 부드럽게 바꾼다 */
    hands(l, r, dt) { this.hl = 'L' + l; this.hr = 'R' + r; const k = this.fresh ? 1 : 1 - Math.exp(-(dt || .016) * 16), a = HP[this.hl], b = HP[this.hr]; for (let i = 0; i < 15; i++) { Q.nl(this.hlq, i * 4, k < 1 ? this.hlq : a, i * 4, a, i * 4, k); Q.nl(this.hrq, i * 4, k < 1 ? this.hrq : b, i * 4, b, i * 4, k); } this.fresh = false; }
    /* 손가락·비틀림 뼈까지 채우고 스킨 행렬을 만든다 */
    finish(far) {
      const q = this.q, p = this.p, m = this.m, s = this.s;
      /* 멀리 있는 사람도 손가락을 편 채로 굳어 있지 않게 같은 손 모양을 쓴다 */
      for (const [h, f0, hq] of [[B.LHA, B.LF, this.hlq], [B.RHA, B.RF, this.hrq]]) for (let i = 0; i < 15; i++) { Q.mul(q, (f0 + i) * 4, q, h * 4, hq, i * 4); this.child(f0 + i); }
      for (const [sd, sw, tw, cl, ua] of [['L', B.LSW, B.LTW, B.SP2, B.LUA], ['R', B.RSW, B.RTW, B.SP2, B.RUA]]) {
        const r = RF[sd], d = [0, 0, 0], e = [0, 0, 0]; Q.rot(d, 0, q, cl * 4, ...r.ua); Q.rot(e, 0, q, ua * 4, ...r.ua); Q.mul(q, sw * 4, Q.arc(...d, ...e), 0, q, cl * 4); for (let k = 0; k < 3; k++) p[sw * 3 + k] = p[ua * 3 + k];
        // 전완 비틀림: 손의 회전에서 전완축 성분만
        Q.cmul(NZ, 0, q, (ua + 1) * 4, q, (ua + 2) * 4); const a = r.ax, t = NZ[0] * a[0] + NZ[1] * a[1] + NZ[2] * a[2]; let w = NZ[3], an = 2 * Math.atan2(t, w); if (an > Math.PI) an -= 2 * Math.PI; if (an < -Math.PI) an += 2 * Math.PI; an = Math.max(-1.9, Math.min(1.9, an)); Q.mul(q, tw * 4, q, (ua + 1) * 4, Q.ax(...a, an), 0); for (let k = 0; k < 3; k++) p[tw * 3 + k] = p[(ua + 1) * 3 + k];
      }
      for (let i = 0; i < NB; i++) {
        const a = i * 4, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], o = i * 16, r0 = R[i * 3], r1 = R[i * 3 + 1], r2 = R[i * 3 + 2];
        const m0 = (1 - 2 * (y * y + z * z)) * s, m1 = 2 * (x * y + z * w) * s, m2 = 2 * (x * z - y * w) * s, m4 = 2 * (x * y - z * w) * s, m5 = (1 - 2 * (x * x + z * z)) * s, m6 = 2 * (y * z + x * w) * s, m8 = 2 * (x * z + y * w) * s, m9 = 2 * (y * z - x * w) * s, m10 = (1 - 2 * (x * x + y * y)) * s;
        m[o] = m0; m[o + 1] = m1; m[o + 2] = m2; m[o + 4] = m4; m[o + 5] = m5; m[o + 6] = m6; m[o + 8] = m8; m[o + 9] = m9; m[o + 10] = m10; m[o + 12] = p[i * 3] - (m0 * r0 + m4 * r1 + m8 * r2); m[o + 13] = p[i * 3 + 1] - (m1 * r0 + m5 * r1 + m9 * r2); m[o + 14] = p[i * 3 + 2] - (m2 * r0 + m6 * r1 + m10 * r2);
      }
    }
    /* 옷 주름용 굽힘 정도 0..1 */
    bends(o) {
      const q = this.q, c = [0, 0, 0], d = [0, 0, 0], ang = (a, b, r) => { Q.rot(c, 0, q, a * 4, ...r); Q.rot(d, 0, q, b * 4, ...r); return Math.acos(Math.max(-1, Math.min(1, (c[0] * d[0] + c[1] * d[1] + c[2] * d[2]) / (r[0] * r[0] + r[1] * r[1] + r[2] * r[2])))); }, dn = [0, -1, 0], cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
      o[0] = cl(ang(14, 15, dn) / 1.25 * .7 + ang(0, 14, dn) / 1.15 * .45); o[1] = cl(ang(18, 19, dn) / 1.25 * .7 + ang(0, 18, dn) / 1.15 * .45); o[2] = cl(ang(0, 3, [0, 1, 0]) / .5); o[3] = cl(ang(3, 7, RF.L.ua) / 1.2); o[4] = cl(ang(3, 11, RF.R.ua) / 1.2);
    }
  }
  G.Rig = Rig;
  /* --- 클립: 60fps int16 --- */
  class Clip {
    constructor(name, meta, q, p, b) { this.name = name; Object.assign(this, meta); this.Q = q; this.P = p; this.BT = b; this.fps = this.fps || 60; this.n = q.length / (MAIN * 4); this.dur = (this.n - 1) / this.fps; }
    sample(t, o) {
      const n = this.n; let f = t * this.fps; if (this.loop) { const c = this.loop * this.fps; f = ((f % c) + c) % c; } f = Math.max(0, Math.min(n - 1.0001, f)); const i = f | 0, u = f - i, j = Math.min(n - 1, i + 1), A = this.Q, a = i * 88, b = j * 88, q = o.q, k = 1 / 32767;
      for (let m = 0; m < 88; m += 4) { TA[0] = A[a + m] * k; TA[1] = A[a + m + 1] * k; TA[2] = A[a + m + 2] * k; TA[3] = A[a + m + 3] * k; TB[0] = A[b + m] * k; TB[1] = A[b + m + 1] * k; TB[2] = A[b + m + 2] * k; TB[3] = A[b + m + 3] * k; Q.sl(q, m, TA, 0, TB, 0, u); }
      const P = this.P, s = 1 / 8000; for (let c = 0; c < 3; c++) o.pel[c] = (P[i * 3 + c] * (1 - u) + P[j * 3 + c] * u) * s;
      if (this.BT) { const T = this.BT, x = i * 7, y = j * 7; for (let c = 0; c < 3; c++) o.bp[c] = (T[x + c] * (1 - u) + T[y + c] * u) * s; for (let c = 0; c < 4; c++) { TA[c] = T[x + 3 + c] * k; TB[c] = T[y + 3 + c] * k; } Q.sl(o.bq, 0, TA, 0, TB, 0, u); o.bat = 1; } else o.bat = 0;
      return o;
    }
  }
  const TA = new Float32Array(4), TB = new Float32Array(4); G.Clip = Clip;
  G.NB = NB; G.MAIN = MAIN; G.PAR = () => PAR;
})();
