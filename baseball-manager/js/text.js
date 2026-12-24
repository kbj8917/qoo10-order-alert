/* 중계 문장과 투구 순서 생성 */
(function (root) {
  'use strict';
  const FC = root.FC, { josa, tpl } = FC;
  const Tx = FC.Tx = {};
  const FN = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수' };
  Tx.FN = FN;
  const PN = c => FC.PITCH[c] ? FC.PITCH[c].n : '직구';

  /* ---------- 투구 순서 ---------- */
  Tx.pickPitch = (p, b, s, r) => {
    const w = [];
    for (const c in p.rep) {
      let u = p.rep[c][0]; const fb = c === 'FF' || c === 'SI';
      if (s === 2) u *= fb ? .72 : 1.35; else if (b >= 2 && b > s) u *= fb ? 1.45 : .75;
      w.push([c, u]);
    }
    return w.length ? r.w(w) : 'FF';
  };
  /* 결과에 맞는 투구 목록. x,y 는 스트라이크존 기준 -1~1 */
  Tx.seq = (p, z, r, np0, lim) => {
    const n = z.np, out = [];
    if (!n) return out;
    const k = z.k; let pre;
    const fill = (b, s, f) => { /* 볼 b, 스트라이크 s, 2스트라이크 뒤 파울 f */
      const a = r.shuffle(Array(b).fill('B').concat(Array(s).fill('S')));
      let c = 0, at = a.length;
      for (let i = 0; i < a.length; i++) if (a[i] === 'S' && ++c === 2) { at = i + 1; break; }
      for (let i = 0; i < f; i++) a.splice(r.i(at, a.length), 0, 'F');
      return a;
    };
    if (k === 'K') { const e = Math.max(0, n - 3); let b = 0; for (let i = 0; i < e; i++) if (b < 3 && r.p(.74)) b++; pre = fill(b, 2, e - b).concat(z.bnt ? 'F' : z.look ? 'L' : 'S'); }
    else if (k === 'BB') { const e = Math.max(0, n - 4), s = Math.min(2, e); pre = fill(3, s, e - s).concat('B'); }
    else { const m = n - 1; let b = 0, s = 0, f = 0; for (let i = 0; i < m; i++) { if (r.p(.47) && b < 3) b++; else if (s < 2) s++; else if (b < 3 && r.p(.4)) b++; else f++; } pre = fill(b, s, f).concat(k === 'HBP' ? 'H' : 'X'); }
    let B = 0, S = 0;
    pre.forEach((t, i) => {
      const c = Tx.pickPitch(p, B, S, r), d = p.rep[c] || [0, p.a.vel, 10];
      const tired = lim ? Math.max(0, (np0 + i) / lim - .8) * 6 : 0;
      const v = Math.round(d[1] + r.g(0, 1.2) - tired);
      let res = t, x, y;
      if (t === 'S') res = r.p(.52) ? 'L' : r.p(.55) ? 'F' : 'S';
      if (i === pre.length - 1 && t === 'S') res = 'S';
      const inz = () => { x = r.f(-.92, .92); y = r.f(-.92, .92); };
      if (res === 'B') { do { x = r.g(0, 1.15); y = r.g(-.25, 1.15); } while (Math.abs(x) < 1.06 && Math.abs(y) < 1.06); x = FC.clamp(x, -2.3, 2.3); y = FC.clamp(y, -2.3, 2.1); }
      else if (res === 'H') { x = (r.p(.5) ? 1 : -1) * 2.4; y = r.f(-.8, 1.2); }
      else if (res === 'S') { if (r.p(.55)) { x = r.g(0, .8); y = -1.25 - Math.abs(r.g(0, .3)); } else inz(); }
      else inz();
      if (res === 'B') B++; else if (res === 'S' || res === 'L') S = Math.min(3, S + 1); else if (res === 'F') S = Math.min(2, S + 1);
      out.push({ c, v, x: FC.r2(x), y: FC.r2(y), r: res, b: Math.min(B, 4), s: S });
    });
    return out;
  };
  const RN = { B: '볼', L: '스트라이크', S: '헛스윙', F: '파울', X: '타격', H: '몸에 맞는 공' };
  Tx.pitch = (q, i) => `${i + 1}구 ${PN(q.c)} ${q.v}km ${RN[q.r]}`;
  Tx.RN = RN;

  /* ---------- 타석 결과 ---------- */
  const zone = a => a < -34 ? '좌익선상' : a < -18 ? '좌측' : a < -7 ? '좌중간' : a <= 7 ? '중앙' : a <= 18 ? '우중간' : a <= 34 ? '우측' : '우익선상';
  Tx.zone = zone;
  const HRN = ['', '솔로 홈런', '투런 홈런', '쓰리런 홈런', '만루 홈런'];
  Tx.HRN = HRN;
  const T = {
    KL: ['{b|이/가} 꼼짝 못 하고 서서 삼진.', '몸쪽 꽉 찬 {pt}. 루킹 삼진입니다.', '{p|이/가} 결정구로 {b|을/를} 얼려 버립니다. 삼진.', '방망이가 나오지 않습니다. 스탠딩 삼진.'],
    KS: ['{b|이/가} 헛스윙 삼진으로 물러납니다.', '떨어지는 {pt}에 방망이가 헛돕니다. 삼진.', '{p|이/가} {b|을/를} 헛스윙 삼진으로 돌려세웁니다.', '{v}km {pt}. 배트가 따라가지 못합니다. 삼진 아웃.'],
    BB: ['{b|이/가} 볼넷으로 걸어 나갑니다.', '끝까지 골라냈습니다. 볼넷.', '제구가 흔들립니다. {b} 볼넷 출루.', '볼 네 개. {b|이/가} 1루로 걸어갑니다.'],
    IBB: ['벤치가 고의4구를 택합니다. {b|은/는} 1루로.', '승부를 피합니다. {b} 고의4구.'],
    HBP: ['몸에 맞는 공. {b|이/가} 1루로 나갑니다.', '{pt|이/가} 몸쪽으로 빠졌습니다. 사구 출루.'],
    G1: ['{hole|을/를} 빠져나가는 안타!', '땅볼이 {hole|을/를} 뚫고 외야로 흐릅니다. 안타.', '{b}의 타구가 {hole|을/를} 꿰뚫습니다.'],
    L1: ['{f} 앞에 떨어지는 깨끗한 안타!', '{b|이/가} 받아친 공, {zone} 방향 안타입니다.', '정확히 맞혔습니다. {f} 앞 안타.', '총알 같은 타구! {f} 앞에 떨어집니다.'],
    P1: ['빗맞은 타구가 {f} 앞에 뚝 떨어집니다. 안타.', '내야를 살짝 넘깁니다. 행운의 안타.'],
    I1: ['{f} 깊은 타구, 1루에서 세이프! 내야안타.', '{b|이/가} 전력 질주. 내야안타로 살아 나갑니다.'],
    BH: ['기습번트! {b|이/가} 1루에 먼저 도착합니다.', '번트 타구가 절묘하게 멈춥니다. 번트 안타.'],
    W1: ['{f} 키를 넘기는 큼지막한 타구! 안타입니다.', '{zone} 깊숙이 날아갑니다. 안타!'], /* 끝내기라 안타로만 적히는 장타 */
    D: ['{gap|을/를} 가르는 2루타!', '{zone} 담장까지 굴러갑니다. 2루타!', '{b}의 큼지막한 타구, 담장을 맞고 나옵니다. 2루타.', '{f|이/가} 쫓아가지만 키를 넘깁니다. 2루타!'],
    DL: ['{line|을/를} 타고 빠져나갑니다. 2루타!', '베이스를 스치고 지나갑니다. {b}의 2루타!'],
    T3: ['{gap} 깊숙한 곳까지! {b|이/가} 3루에 서서 들어갑니다. 3루타!', '타구가 구석으로 굴러가는 사이 {b|이/가} 3루까지! 3루타.'],
    HR: ['높이, 멀리, {zone} 담장을 넘어갑니다! {b}의 {hn}!', '{pt|을/를} 걷어 올렸습니다. 넘어갔습니다! {hn}!', '맞는 순간 알 수 있는 타구. {b|이/가} {hn|을/를} 터뜨립니다!', '{f|이/가} 고개를 들고 바라만 봅니다. {hn}!'],
    E: ['{f}의 실책. {b|이/가} 살아 나갑니다.', '{f|이/가} 타구를 놓칩니다. 실책으로 출루.', '{f}의 송구가 빗나갑니다. 실책.'],
    GO: ['{f} 땅볼 아웃.', '{f|이/가} 침착하게 처리합니다. 땅볼 아웃.', '{b}의 타구는 {f} 정면. 1루에서 아웃.', '힘없는 땅볼. {f|이/가} 잡아 1루로 던집니다.'],
    FO: ['{f} 뜬공 아웃.', '{f|이/가} 자리를 잡고 잡아냅니다.', '높이 떴습니다. {f|이/가} 처리합니다.', '{zone|으로/로} 향한 큰 타구, {f|이/가} 따라가 잡습니다.'],
    FD: ['담장 바로 앞에서 {f|이/가} 잡아냅니다! 큰 타구였습니다.', '넘어가는 줄 알았습니다. 워닝트랙에서 {f}에게 잡힙니다.'],
    LO: ['{f} 직선타 아웃. 잘 맞았지만 정면입니다.', '날카로운 타구가 {f} 글러브로 빨려 들어갑니다.'],
    PO: ['{f} 내야 뜬공.', '평범하게 떠오른 공을 {f|이/가} 처리합니다.'],
    DP: ['{f}에서 시작된 병살! 두 명이 한꺼번에 물러납니다.', '{b}의 땅볼이 병살로 이어집니다.', '2루 찍고 1루까지. 병살타입니다.'],
    LDP: ['직선타를 잡은 {f|이/가} 1루로 던져 주자까지 잡습니다. 병살!'],
    FC: ['{f|이/가} 선행 주자를 잡아냅니다. {b|은/는} 1루에.', '{f} 땅볼, 앞선 주자가 아웃됩니다.'],
    SH: ['{b|이/가} 희생번트로 주자를 보냅니다.', '번트 성공. 주자가 한 베이스씩 나아갑니다.'],
    FB: ['번트가 짧았습니다. {f|이/가} 앞선 주자를 잡아냅니다.', '번트 타구를 {f|이/가} 잡아 앞선 주자를 아웃시킵니다.'],
    BF: ['번트가 떴습니다. {f|이/가} 잡아냅니다.', '번트 실패. {f}에게 잡힙니다.'],
    BK: ['스리번트 실패. 삼진으로 기록됩니다.'],
    SF: ['{f} 깊숙한 뜬공. 3루 주자가 홈을 밟습니다. 희생플라이!', '충분한 거리입니다. {b}의 희생플라이.']
  };
  const HOLE = { LF: '3-유간', CF: '투수 옆', RF: '1-2루간' };
  Tx.pa = (g, ev, r, hrNo) => {
    const z = ev.z, k = ev.k, b = g.eN(ev.b), p = g.eN(ev.p), last = ev.seq && ev.seq[ev.seq.length - 1];
    let key;
    if (k === 'K') key = z.bnt ? 'BK' : z.look ? 'KL' : 'KS';
    else if (k === '1B') key = z.bnt ? 'BH' : z.inf ? 'I1' : z.bt === 'G' ? 'G1' : z.bt === 'P' ? 'P1' : z.dist > 82 ? 'W1' : 'L1';
    else if (k === '2B') key = Math.abs(z.ang) > 35 ? 'DL' : 'D';
    else if (k === '3B') key = 'T3';
    else if (z.k === 'FCB') key = 'FB';
    else if (k === 'O') key = z.bnt ? 'BF' : z.bt === 'G' ? 'GO' : z.bt === 'L' ? 'LO' : z.bt === 'P' ? 'PO' : (z.dist > g.fence(z.ang) - 9 ? 'FD' : 'FO');
    else key = k;
    const v = { b, p, f: FN[z.f] || '', zone: zone(z.ang || 0), hole: HOLE[z.f] || '내야', gap: (z.ang || 0) < 0 ? '좌중간' : '우중간', line: (z.ang || 0) < 0 ? '3루 선상' : '1루 선상', pt: last ? PN(last.c) : '직구', v: last ? last.v : 145, hn: HRN[Math.max(1, ev.runs.length)] };
    let s = tpl(r.pick(T[key] || T.GO), v);
    if (k === 'HR') s += ` 비거리 ${z.dist}m${hrNo ? `, 시즌 ${hrNo}호` : ''}.`;
    const out = [s];
    if (ev.oh) { const m = ev.moves.find(x => x.out && x.to === 4); if (m) out.push(ev.bases0 === 7 && m.from === 3 && ev.z.bt === 'G' ? `홈으로 던져 ${josa(g.eN(m.id), '을/를')} 포스아웃시킵니다.` : `홈 승부! ${josa(g.eN(m.id), '이/가')} 태그아웃됩니다.`); }
    if (ev.sho) out.push('뛰던 주자까지 잡힙니다. 병살이 됩니다.');
    if (ev.xe) out.push(`${FN[ev.xe]} 송구 실책이 겹치며 주자가 한 베이스 더 갑니다.`);
    if (ev.runs.length && k !== 'HR') out.push(ev.runs.length === 1 ? `${josa(g.eN(ev.runs[0]), '이/가')} 홈을 밟습니다.` : `주자 ${ev.runs.length}명이 홈으로 들어옵니다.`);
    if (ev.runs.length) out.push(Tx.swing(g, ev));
    return out;
  };
  /* 득점의 의미 */
  Tx.swing = (g, ev) => {
    const [a0, h0] = ev.sc0, [a1, h1] = ev.sc1, me = ev.top ? [a0, a1, h1] : [h0, h1, a1], T = ev.top ? g.a : g.h, nm = FC.TEAMS[T.id].n;
    const sc = `${g.a.nm || FC.TEAMS[g.a.id].n} ${a1} : ${h1} ${g.h.nm || FC.TEAMS[g.h.id].n}`;
    if (ev.walkoff) return `끝내기! ${josa(nm, '이/가')} 경기를 끝냅니다. ${sc}`;
    if (me[0] < me[2] && me[1] > me[2]) return `역전! ${sc}`;
    if (me[0] < me[2] && me[1] === me[2]) return `동점! ${sc}`;
    if (me[0] === me[2]) return `${josa(nm, '이/가')} 앞서 나갑니다. ${sc}`;
    if (me[1] < me[2]) return `${josa(nm, '이/가')} 추격합니다. ${sc}`;
    return `${josa(nm, '이/가')} 달아납니다. ${sc}`;
  };
  /* 타석 밖 사건 */
  Tx.misc = (g, e) => {
    const n = id => g.eN(id);
    switch (e.t) {
      case 'sb': return e.w ? `더블 스틸! ${josa(n(e.id), '이/가')} ${e.to}루, ${josa(n(e.w), '이/가')} ${e.to - 1}루를 훔칩니다.` : `${josa(n(e.id), '이/가')} ${e.to}루를 훔칩니다. 도루 성공!`;
      case 'cs': return `${josa(n(e.id), '이/가')} ${e.to}루를 노렸지만 태그아웃. 도루 실패.`;
      case 'wp': return `공이 뒤로 빠집니다. 폭투로 주자가 움직입니다.${e.runs.length ? ' ' + josa(n(e.runs[0]), '이/가') + ' 득점!' : ''}`;
      case 'cp': return `${FC.TEAMS[e.side].n} 투수 교체: ${n(e.out)} → ${n(e.in)}${e.forced ? ' (투구 수 한계)' : ''}`;
      case 'ph': return `${FC.TEAMS[e.side].n} 대타 ${n(e.in)} (${n(e.out)} 대신)`;
      case 'pr': return `${FC.TEAMS[e.side].n} 대주자 ${n(e.in)} (${n(e.out)} 대신)`;
      case 'df': return `${FC.TEAMS[e.side].n} 수비 교체: ${FN[e.pos] || '지명타자'} ${n(e.in)}`;
      case 'half': return `${e.inn}회${e.top ? '초' : '말'} 종료${e.r ? ` · ${e.r}득점` : ''}`;
    }
    return '';
  };
  /* 짧은 결과 표기(기록지용) */
  const SF = { P: '투', C: '포', '1B': '일', '2B': '이', '3B': '삼', SS: '유', LF: '좌', CF: '중', RF: '우' };
  Tx.short = ev => {
    const z = ev.z, k = ev.k, f = SF[z.f] || '';
    return k === 'K' ? '삼진' : k === 'BB' ? '4구' : k === 'IBB' ? '고4' : k === 'HBP' ? '사구' : k === 'HR' ? f + '홈' : k === '1B' ? (z.bnt ? '번안' : f + '안') : k === '2B' ? f + '2' : k === '3B' ? f + '3' : k === 'E' ? f + '실' : k === 'DP' || k === 'LDP' ? f + '병' : k === 'SH' ? '희번' : k === 'SF' ? f + '희비' : k === 'FC' ? '야선' : z.bt === 'G' ? f + '땅' : z.bt === 'L' ? f + '직' : f + '비';
  };
  Tx.isHit = k => k === '1B' || k === '2B' || k === '3B' || k === 'HR';
  Tx.KN = { K: '삼진', BB: '볼넷', IBB: '고의4구', HBP: '사구', HR: '홈런', '1B': '안타', '2B': '2루타', '3B': '3루타', E: '실책 출루', O: '내야 땅볼', DP: '병살타', LDP: '병살타', SH: '희생번트', SF: '희생플라이', FC: '야수선택' };
  FC.Game.prototype.eN = function (id) { return (this.h.pl[id] || this.a.pl[id] || {}).n || '선수'; };
})(typeof window !== 'undefined' ? window : globalThis);
