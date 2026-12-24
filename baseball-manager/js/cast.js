/* 중계 멘트. 캐스터(0)는 장면을 전하고 해설(1)은 까닭을 말한다. 투구 위치·구종·타구 속도 같은 실제 값을 보고 고른다 */
(function (root) {
  'use strict';
  const FC = root.FC, { josa, tpl } = FC, Tx = FC.Tx, C = FC.Cast = {}, last = {};
  /* 같은 말이 잇따라 나오지 않게 고른다 */
  const pick = (k, L) => { if (!L || !L.length) return ''; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && last[k] === L[i]) i = (i + 1) % L.length; last[k] = L[i]; return L[i]; };
  const chance = p => Math.random() < p;
  const S = {
    open: ['안녕하십니까. {city}에서 {a|과/와} {h}의 경기를 전해 드립니다.', '{a|과/와} {h}, 두 팀이 {city}에서 만났습니다.', '여기는 {city}입니다. {a|과/와} {h}의 경기, 곧 시작합니다.'],
    sp: ['선발은 {a} {pa}, {h} {ph}입니다.', '{a|은/는} {pa}, {h|은/는} {ph|을/를} 선발로 냈습니다.'],
    lead: ['{t}의 {i}회{hf} 공격입니다. {d}점 앞서 있습니다.', '{i}회{hf}, {d}점을 앞선 {t}의 공격입니다.'],
    trail: ['{t}의 {i}회{hf} 공격입니다. {d}점을 따라가야 합니다.', '{i}회{hf}, {d}점 뒤진 {t}의 공격입니다.'],
    even: ['{i}회{hf}, {t}의 공격입니다. 점수는 {s} 대 {s}.', '{t}의 {i}회{hf} 공격입니다. 여전히 팽팽합니다.'],
    late: ['{i}회{hf}입니다. 이제 아웃카운트 하나하나가 무겁습니다.', '{i}회{hf}, 승부가 갈릴 시간입니다.'],
    up: ['{o}번 타자 {b}.', '타석에 {b}.', '{b|이/가} 들어섭니다.'],
    up1: ['{b}, 오늘 {ab}타수 {hh}안타입니다.', '{o}번 {b}, 오늘 안타 {hh}개가 있습니다.'],
    up0: ['{b}, 오늘은 아직 안타가 없습니다.', '{o}번 {b}. 앞선 타석에서는 물러났습니다.'],
    upr: ['{on}, {b|이/가} 타석에 들어섭니다.', '주자는 {on}. 타석에 {b}.'],
    upl: ['만루입니다. 타석에 {b}!', '피할 곳이 없습니다. 만루에서 {b}!'],
    uph: ['{b}의 타석입니다. 시즌 홈런 {hr}개.', '한 방이 있는 타자입니다. {o}번 {b}.'],
    L: ['스트라이크.', '스트라이크입니다.', '꽉 찬 공, 스트라이크.'], S: ['헛스윙!', '방망이가 돕니다.', '배트가 따라가지 못합니다.'], B: ['볼.', '볼입니다.', '조금 빠졌습니다.', '골라냅니다.'], F: ['파울.', '파울입니다.', '걷어 냅니다. 파울.'], H: ['몸에 맞았습니다!'],
    full: ['풀카운트입니다.', '풀카운트. 다음 공이 승부입니다.', '볼 셋, 스트라이크 둘. 풀카운트!'],
    KS: ['헛스윙 삼진!', '삼진 아웃! 방망이가 허공을 가릅니다.', '삼진! 돌려세웠습니다!'], KL: ['서서 삼진!', '스트라이크 아웃! 꼼짝 못 합니다!', '루킹 삼진!'],
    BB: ['볼넷입니다.', '볼 네 개, 걸어 나갑니다.'], IBB: ['고의4구로 거릅니다.'],
    cHR: ['잘 맞았습니다! 큽니다!', '쳤습니다! 높이, 멀리!', '큰 타구! 뒤로, 뒤로 갑니다!'], cL: ['날카롭습니다!', '강한 타구!', '잘 맞혔습니다!'], cG: ['땅볼입니다.', '구르는 타구.', '굴렀습니다.'], cF: ['높이 떴습니다.', '외야로 뻗습니다.', '들어 올린 타구.'], cP: ['내야에 떴습니다.', '빗맞았습니다. 높이 떴습니다.'], cB: ['번트를 댑니다!', '번트!'],
    gap: ['{gap}! 빠져나갑니다!', '{gap|을/를} 가릅니다!', '{gap}, 아무도 없습니다!'], line: ['{line|을/를} 타고 빠집니다!'], thr: ['외야로 빠져나갑니다!', '내야를 뚫었습니다!', '막지 못합니다! 안타!'], fall: ['{f} 앞에 떨어집니다!', '안타입니다!'],
    over: ['넘어갔습니다! 홈런!', '담장 밖으로! 홈런입니다!', '사라졌습니다! 홈런!'],
    catch: ['{f|이/가} 잡아냅니다.', '{f} 글러브에 들어갑니다.', '{f} 아웃.'], dive: ['몸을 날립니다! 잡았습니다!', '이걸 잡아냅니다! 다이빙 캐치!'], wall: ['담장 앞에서 잡습니다!', '펜스 바로 앞! 잡아냅니다!'], err: ['놓쳤습니다! 공이 빠집니다!', '글러브에서 튕겨 나옵니다!'],
    out1: ['1루에서 아웃.', '1루에 던져 아웃.', '여유 있게 아웃.'], safe1: ['1루에서 세이프!', '발이 빨랐습니다! 세이프!'], dp: ['2루 아웃, 1루까지! 병살입니다!', '두 명을 한꺼번에! 더블 플레이!'], home1: ['홈에서 아웃! 막아 냅니다!', '홈 승부, 아웃!'], home0: ['홈에서 세이프! 들어왔습니다!'], sb: ['2루를 훔쳤습니다!', '세이프! 도루 성공!'], cs: ['잡았습니다! 도루 실패!', '포수 송구, 아웃!'], go: ['뜁니다!', '주자 출발합니다!'],
    run: ['홈인!', '주자 홈으로 들어옵니다!', '점수가 납니다!'], walk: ['끝났습니다! 끝내기!', '경기를 끝냅니다! 끝내기입니다!'],
    end: ['경기 끝났습니다. {w|이/가} {x} 대 {y}로 이겼습니다.', '경기 종료. {w}의 {x} 대 {y} 승리입니다.'], tie: ['경기 끝났습니다. {x} 대 {y} 무승부입니다.'],
    /* 해설 */
    aKv: ['{v}km가 찍혔습니다. 힘으로 눌렀네요.', '저 구속이면 알고도 못 칩니다.'], aKo: ['존에서 빠져나가는 {pt}입니다. 손이 나갈 수밖에 없어요.', '{pt|이/가} 마지막에 뚝 떨어졌습니다.', '볼인데도 따라 나오게 만들었습니다.'], aKm: ['앞에 {p0|을/를} 보여 준 게 통했습니다. 타이밍이 늦었어요.', '볼 배합이 좋았습니다. {p0} 다음에 {pt}였어요.'], aKl: ['노리던 공이 아니었던 모양입니다.', '코스가 워낙 좋았습니다. 칠 수가 없는 공이에요.'], aKi: ['제구가 살아 있습니다.', '오늘 삼진 {so}개째입니다.'],
    aHm: ['가운데로 몰린 {pt}였습니다. 놓칠 타자가 아니죠.', '실투예요. {pt|이/가} 한가운데로 들어왔습니다.'], aHl: ['낮은 {pt|을/를} 걷어 올렸습니다. 기술로 넘긴 타구예요.', '낮은 공이었는데 퍼 올렸습니다.'], aHi: ['몸쪽 공을 팔을 접어 돌려 냈습니다.', '몸쪽을 노리고 있었네요.'], aHo: ['바깥쪽 공인데도 힘을 실었습니다.', '바깥쪽을 끝까지 따라가서 쳤어요.'], aHv: ['타구 속도가 시속 {ev}km입니다. 맞는 순간 넘어가는 공이었어요.', '비거리 {m}m입니다. 어느 구장이라도 넘어갑니다.'],
    aOp: ['욕심내지 않고 밀어 쳤습니다. 좋은 타격이에요.', '결대로 밀었습니다.'], aPu: ['앞에서 잘 맞혔습니다. 당겨 친 타구예요.'], aWk: ['빗맞았는데 코스가 좋았습니다.', '운도 따랐습니다.'], aHd: ['시속 {ev}km, 아주 강한 타구였습니다.', '정확히 맞혔습니다. 타구 속도 {ev}km예요.'],
    aDP: ['투수가 가장 바라던 결과입니다.', '낮은 공으로 땅볼을 끌어냈습니다.', '내야 호흡이 좋았습니다.'], aE: ['서두를 필요가 없는 타구였는데요.', '실책은 점수보다 분위기가 더 아픕니다.'], aBB: ['선두 타자 볼넷은 늘 조심해야 합니다.', '승부를 너무 어렵게 가져갔습니다.'], aBf: ['풀카운트에서 잘 골라냈습니다.', '끝까지 참았습니다. 좋은 눈이에요.'], aFD: ['조금만 더 뻗었으면 넘어갔습니다.', '방망이 끝에 걸렸습니다. 아까운 타구예요.'], aLO: ['잘 맞았는데 정면이었습니다.', '운이 없었습니다. 타구는 좋았어요.'], aTi: ['투구 수가 {np}개입니다. 공이 조금 높아지고 있어요.', '{np}개를 넘기면서 구속이 떨어졌습니다.'], aSB: ['투수 동작을 완전히 빼앗았습니다.', '출발이 좋았습니다.'], aCS: ['포수 송구가 정확했습니다.', '공이 빨랐어요. 주자가 무리했습니다.'], aSF: ['꼭 필요한 뜬공입니다. 제 몫을 했어요.'], aRun: ['이 한 점이 큽니다.', '분위기가 넘어오고 있습니다.'], aBt: ['번트를 정확히 굴렸습니다.'], aBig: ['이런 순간에 해 주는 선수가 있어야 이깁니다.']
  };
  C.pick = (k, v) => { const s = pick(k, S[k]); return s && v ? tpl(s, v) : s; };
  const PN = c => FC.PITCH[c] ? FC.PITCH[c].n : '직구';
  const base = z => ({ f: Tx.FN[z.f] || '', gap: Math.abs(z.ang || 0) < 7 ? '중견수 뒤' : (z.ang || 0) < 0 ? '좌중간' : '우중간', line: (z.ang || 0) < 0 ? '3루 선상' : '1루 선상' });
  /* 경기 화면의 사건 → 자막. 돌려주는 값 [말하는 사람, 문장, 힘줌] */
  C.show = (kind, d, q) => {
    const ev = d && d.ev, z = ev && ev.z, k = ev && ev.k, E = d && d.E;
    switch (kind) {
      case 'contact': return z.bnt || k === 'SH' || z.k === 'FCB' ? [0, C.pick('cB')] : k === 'HR' || (z.bt === 'F' && E && E.v > 156 && z.dist > 104) ? [0, C.pick('cHR'), 1] : [0, C.pick(z.bt === 'L' ? 'cL' : z.bt === 'G' ? (E && E.v > 150 ? 'cL' : 'cG') : z.bt === 'P' ? 'cP' : 'cF')];
      case 'land': return k === '2B' || k === '3B' ? [0, C.pick(Math.abs(z.ang) > 35 ? 'line' : 'gap', base(z)), 1] : k === '1B' ? [0, C.pick(z.bt === 'G' ? 'thr' : 'fall', base(z)), 1] : null;
      case 'over': return [0, C.pick('over'), 2];
      case 'catch': return d.err ? [0, C.pick('err'), 1] : [0, C.pick(d.dive ? 'dive' : d.wall ? 'wall' : 'catch', base(z)), d.dive || d.wall ? 1 : 0];
      case 'bobble': return [0, C.pick('err'), 1];
      case 'judge': return d.b === 4 ? [0, C.pick(d.out ? 'home1' : 'home0'), 1] : null;
      case 'go': return [0, C.pick('go'), 1];
      case 'call': return q ? (q.b === 3 && q.s === 2 && q.r !== 'S' && q.r !== 'L' || (q.b === 3 && q.s === 2) ? [0, C.pick('full'), 1] : [0, C.pick(q.r === 'L' ? 'L' : q.r === 'S' ? 'S' : 'B')]) : null;
      case 'foul': return q && q.b === 3 && q.s === 2 ? [0, C.pick('full'), 1] : [0, C.pick('F')];
    }
    return null;
  };
  /* 타석이 끝난 뒤 해설. 할 말이 없으면 null */
  C.after = (g, ev, seq, E, st) => {
    const z = ev.z, k = ev.k, q = seq[seq.length - 1], p0 = seq.length > 1 ? seq[seq.length - 2] : null, L = g.eN && g.pl(ev.top ? g.a : g.h, ev.b).bt === 'L', v = { pt: q ? PN(q.c) : '', v: q ? q.v : 0, p0: p0 ? PN(p0.c) : '', ev: E ? Math.round(E.v) : 0, m: z.dist, np: st.np, so: st.so }, s = (K, o) => [1, C.pick(K, v), 0];
    if (k === 'K') { if (!q || z.bnt) return null; if (st.so >= 5 && chance(.4)) return [1, `오늘 삼진 ${st.so}개째입니다.`]; if (q.v >= 151 && chance(.7)) return s('aKv'); if (z.look) return s('aKl'); if (Math.abs(q.x) > 1.02 || Math.abs(q.y) > 1.02) return s('aKo'); if (p0 && p0.c !== q.c && chance(.7)) return s('aKm'); return chance(.4) ? s('aKi') : null; }
    if (k === 'HR') { const inside = q && (L ? q.x > .45 : q.x < -.45), outside = q && (L ? q.x < -.45 : q.x > .45); if (E && (E.v > 172 || z.dist > 132) && chance(.6)) return s('aHv'); return q ? s(q.y < -.5 ? 'aHl' : inside ? 'aHi' : outside ? 'aHo' : 'aHm') : null; }
    if (k === '1B' || k === '2B' || k === '3B') { const pull = L ? (z.ang || 0) > 14 : (z.ang || 0) < -14, opp = L ? (z.ang || 0) < -12 : (z.ang || 0) > 12; if (ev.runs.length && g.inn >= 7 && chance(.5)) return s('aBig'); if (E && E.v > 160 && chance(.75)) return s('aHd'); if (z.bnt) return s('aBt'); if (z.bt === 'P' || (E && E.v < 118)) return s('aWk'); if (opp && z.bt !== 'G') return s('aOp'); return pull && chance(.5) ? s('aPu') : null; }
    if (k === 'DP' || k === 'LDP') return s('aDP'); if (k === 'E') return s('aE'); if (k === 'BB') return q && q.b >= 4 && q.s === 2 ? s('aBf') : ev.out0 === 0 && !ev.bases0 && chance(.7) ? s('aBB') : null; if (k === 'SF') return s('aSF'); if (k === 'SH') return s('aBt');
    if (k === 'O' && z.bt === 'F' && z.dist > g.fence(z.ang) - 10) return s('aFD'); if (k === 'O' && z.bt === 'L') return s('aLO'); if (st.np > st.lim * .88 && chance(.18)) return s('aTi'); return null;
  };
  /* 타자 소개 */
  C.up = (o, b, t, on, n) => { const v = { o, b: b.n, ab: t.AB, hh: t.H, on, hr: b.s ? b.s.HR : 0 }; return [0, C.pick(n === 3 ? 'upl' : n && chance(.6) ? 'upr' : t.H && chance(.7) ? 'up1' : t.AB >= 2 && !t.H && chance(.5) ? 'up0' : b.s && b.s.HR >= 15 && chance(.5) ? 'uph' : 'up', v), n === 3 ? 1 : 0]; };
  C.half = g => { const s = g.bat, d = s.r - s.opp.r, v = { t: FC.TEAMS[s.id] ? FC.TEAMS[s.id].n : '', i: g.inn, hf: g.top ? '초' : '말', d: Math.abs(d), s: s.r }; return [0, C.pick(g.inn >= 9 && Math.abs(d) <= 3 && chance(.6) ? 'late' : d > 0 ? 'lead' : d < 0 ? 'trail' : 'even', v)]; };
})(typeof window !== 'undefined' ? window : globalThis);
