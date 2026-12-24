/* 가상 선수 생성: 드래프트 신인, 새 외국인·아시아쿼터. 실존 인물이 아닙니다. */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp } = FC, Rt = FC.Rt;
  const SUR = { 김: 21, 이: 15, 박: 8.5, 최: 4.7, 정: 4.3, 강: 2.4, 조: 2.1, 윤: 2, 장: 2, 임: 1.7, 한: 1.5, 오: 1.5, 서: 1.5, 신: 1.5, 권: 1.4, 황: 1.4, 안: 1.4, 송: 1.4, 전: 1.1, 홍: 1.1, 유: 1, 고: .9, 문: .9, 양: .9, 손: .9, 배: .8, 백: .7, 허: .7, 남: .5, 심: .5, 노: .5, 하: .4, 곽: .4, 성: .4, 차: .4, 주: .4, 우: .4, 구: .4, 민: .3, 진: .3, 나: .3, 지: .3, 엄: .3, 변: .3, 채: .2, 원: .2, 천: .2, 방: .2, 공: .2, 현: .2, 함: .2, 여: .1, 추: .1, 도: .1, 석: .1, 선: .1, 설: .1, 마: .1, 길: .1, 표: .1, 명: .1, 기: .1, 반: .1 };
  const GIV = '도윤 서준 시우 민준 지호 예준 주원 하준 지후 준서 건우 우진 현우 선우 서진 연우 유준 정우 승우 승현 시윤 준우 지환 승민 지우 유찬 윤우 민재 이준 시온 은우 동현 재윤 민성 태윤 성민 준혁 지훈 찬우 승준 윤호 태민 태현 도현 현준 재원 지성 한결 은찬 도훈 재현 성현 규민 민규 태양 동하 승호 시현 재민 주환 경민 상현 영민 준호 세준 현서 수호 태경 범준 강민 원준 진우 기현 종현 성준 형준 우빈 율 산 건 찬 솔 해성 하람 다온 로운 단우 라온 태오 시후 리안 태이 지율 이안 도겸 태훈 용준 병찬 대현 상우 정민 정훈 창민 희찬 효준 광민 민석 민혁 민찬 준영 진혁 진호 재혁 재준 석현 석훈 선호 성훈 세훈 시원 영준 영찬 예성 예찬 인호 인성 원빈 유빈 윤재 윤성 은성 은호'.split(' ');
  const HS = '덕수고 서울고 장충고 충암고 휘문고 배명고 신일고 경기고 청원고 선린인터넷고 인천고 제물포고 동산고 유신고 야탑고 안산공고 부천고 대전고 북일고 세광고 청주고 광주일고 진흥고 광주동성고 전주고 군산상일고 효천고 경남고 부산고 부경고 개성고 부산공고 경북고 대구고 상원고 포항제철고 경주고 마산고 용마고 김해고 물금고 강릉고 비봉고 율곡고 소래고 라온고 도개고 공주고'.split(' ');
  const UN = '고려대 연세대 한양대 성균관대 중앙대 경희대 건국대 동국대 단국대 인하대 원광대 동의대 경성대 영남대 동아대 홍익대'.split(' ');
  const FA_ = '매컬리 브래넌 콜린스 헤이워드 델라크루즈 오르테가 그랜트 윈슬로 카바예로 링컨 매켄지 발데스 휘틀리 하퍼필드 스톤 라이더 버넷 애시퍼드 로메로 킨슬리 데이비스 마로네 피어슨 홀랜드 바레라 캘러한 엘리엇 포스터 가르시아 해리스 잭슨 켈러 로페스 모랄레스 네빌 올슨 파커 퀸 라모스 샌더스 톰슨 우드 메이필드 배러토 듀란 에스트라다 프리먼 기븐스 허드슨 존스턴 레나드 미첼 노리스 페레이라 랜들 솔리스 트래비스 비야누에바 워커 산체스 블랙웰 크로퍼드 디아스 웨버 더들리'.split(' ');
  const JP = '오카다 하야시 모리타 이시이 나카노 마쓰다 고바야시 요시다 야마자키 이노우에 기무라 시미즈 아베 하세가와 후지모토 다케우치 미우라 가네코 후쿠다 니시무라'.split(' ');
  const TW = '천위안 린즈하오 왕쥔카이 황위천 쉬웨이룬 장즈한 우셴청 차이쥔위 류청엔 궈톈신'.split(' ');
  const AU = '머피 켈리 도일 해밀턴 캐시디 러브 웨스트 번스 커닝햄 매크래'.split(' ');
  const N = FC.Nm = {};
  let seq = 0;
  N.id = S => 'x' + ((S.nid = (S.nid || 0) + 1)).toString(36);
  N.ko = (R, used) => { for (let i = 0; i < 40; i++) { const n = R.w(SUR) + R.pick(GIV); if (!used || !used.has(n)) { if (used) used.add(n); return n; } } return R.w(SUR) + R.pick(GIV); };

  const REPS = [
    { FF: 55, SL: 25, CU: 12, CH: 8 }, { FF: 50, SL: 28, FS: 22 }, { FF: 48, SI: 10, SL: 22, CH: 20 }, { SI: 48, SL: 24, CH: 20, CU: 8 }, { FF: 44, FC: 18, CU: 18, CH: 20 }, { FF: 52, ST: 24, FS: 16, CU: 8 }, { FF: 46, SL: 20, CU: 20, FS: 14 }
  ];
  N.rep = (R, a, ang) => {
    const base = ang ? { SI: 46, SL: 32, CH: 22 } : R.pick(REPS), o = {};
    const dv = { FF: 0, SI: -1.5, FC: -5, SL: -11, ST: -14, CU: -24, CH: -14, FS: -13 };
    for (const c in base) o[c] = [Math.round(base[c] * R.f(.85, 1.15)), Math.round((a.vel + dv[c] + R.g(0, 1.5)) * 10) / 10, Math.round(clamp((['FF', 'SI', 'FC'].includes(c) ? a.stf : a.brk) + R.g(0, 1.2), 3, 20))];
    return o;
  };
  /* 빈 선수. o: {S,R,n,t,pos,by,ov,pot,fr} */
  N.make = o => {
    const R = o.R, k = o.pos === 'SP' || o.pos === 'RP' || o.pos === 'CP' ? 'P' : 'B', th = o.th || (R.p(k === 'P' ? .28 : (['LF', 'RF', 'CF', '1B'].includes(o.pos) ? .3 : .02)) ? 'L' : 'R');
    const p = { id: N.id(o.S), n: o.n, t: o.t || null, no: o.no || 0, k, ps: o.ps || [o.pos], by: o.by, bt: o.bt || (k === 'P' ? th : th === 'L' ? 'L' : R.p(.36) ? 'L' : R.p(.02) ? 'S' : 'R'), th, a: {}, real: 0, fr: o.fr || 0, h: [], svc: 0, mil: o.fr ? 0 : 1, cond: 0, fat: 0, mor: 65, inj: null, frm: 0, tr: 0, ct: { s: .33, y: 1 } };
    const a = p.a;
    if (k === 'P') {
      p.ang = !o.fr && R.p(.1) ? (R.p(.8) ? 1 : 2) : 0;
      Object.assign(a, { sta: R.g(o.pos === 'SP' ? 13.6 : 8.2, 1.4), men: R.g(10.5, 1.4), rec: R.g(10.5, 2), hld: R.g(10, 2), fld: R.g(10, 2), vel: R.g(p.ang ? 139 : o.fr ? 150 : 145, 2.6), gb: R.f(.38, .52) });
      p.rep = {}; Rt.fit(p, o.ov, R); a.vel = clamp(a.vel + (a.stf - 10) * .8, 130, 159); a.vmx = a.vel + R.f(3, 5.5); p.rep = N.rep(R, a, p.ang);
      a.vel = FC.r1(a.vel); a.vmx = FC.r1(a.vmx); a.gb = FC.r2(a.gb); Rt.fit(p, o.ov, R);
    } else {
      const F = { C: [10.5, 12.5, 6.5], SS: [12, 12.5, 12.5], '2B': [11.2, 10.5, 12], '3B': [10.6, 12.5, 9.5], '1B': [9.8, 10, 7], LF: [9.4, 10, 11], CF: [12.6, 11, 15], RF: [10.4, 12, 11.5], DH: [7, 9, 7] }[o.pos];
      Object.assign(a, { fld: R.g(F[0], 1.6), arm: R.g(F[1], 1.7), spd: R.g(F[2], 2), bnt: R.g(9, 2), men: R.g(10.5, 1.4), sta: R.g(12, 2), hb: FC.r2(R.f(.6, 1.5)) });
      a.stl = clamp(a.spd - 1.5 + R.g(0, 1.8), 1, 20); Rt.fit(p, o.ov, R);
    }
    for (const x in a) if (x !== 'vel' && x !== 'vmx' && x !== 'gb' && x !== 'hb') a[x] = FC.r1(clamp(a[x], 1, 20));
    p.ov = Rt.ov(p); p.pot = Math.round(clamp(Math.max(o.pot || p.ov, p.ov), 20, 99));
    return p;
  };
  /* 드래프트 후보군 */
  N.draftClass = (S, y, n = 125) => {
    const R = FC.R, used = new Set(Object.values(S.pl).map(p => p.n)), out = [];
    const strong = R.f(.85, 1.2);
    for (let i = 0; i < n; i++) {
      const uni = R.p(.17), pos = R.w({ SP: 34, RP: 14, C: 7, SS: 12, '2B': 6, '3B': 8, '1B': 4, CF: 8, LF: 4, RF: 6 });
      const q = Math.pow(1 - i / n, 1.7) * strong;
      const ov = clamp(33 + q * 17 + R.g(0, 3) + (uni ? 5 : 0), 26, 62), pot = clamp(47 + q * 34 + R.g(0, 7) - (uni ? 6 : 0), ov + 2, 98);
      const ps = pos === 'SP' ? ['SP', 'RP'] : pos === 'RP' ? ['RP'] : pos === 'SS' && R.p(.5) ? ['SS', '2B'] : pos === 'CF' && R.p(.5) ? ['CF', 'LF'] : [pos];
      const p = N.make({ S, R, n: N.ko(R, used), pos, ps, by: y + 1 - (uni ? 23 : 19) - (R.p(.1) ? 1 : 0), ov, pot });
      p.sch = R.pick(uni ? UN : HS); p.dy = y + 1;
      /* 스카우트 평가: 실제와 오차가 있다 */
      p.sc = { o: Math.round(p.ov + R.g(0, 2.6)), p: Math.round(clamp(p.pot + R.g(0, 7), p.ov + 1, 99)) };
      out.push(p);
    }
    return out.sort((a, b) => (b.sc.p * .72 + b.sc.o * .5) - (a.sc.p * .72 + a.sc.o * .5));
  };
  /* 외국인 시장 */
  N.foreign = (S, kind, o = {}) => {
    const R = FC.R, used = new Set(Object.values(S.pl).map(p => p.n)); (S.fm || []).forEach(p => used.add(p.n));
    const list = kind === 2 ? R.w([[JP, 6], [TW, 2], [AU, 2]]) : FA_;
    let n = R.pick(list); for (let i = 0; i < 60 && used.has(n); i++) n = R.pick(list);
    if (used.has(n)) n = R.pick(FA_) + ' ' + 'ABCDEJLMR'[R.i(0, 8)];
    const pos = o.pos || (kind === 2 ? R.w({ SP: 4, RP: 5, SS: 1, CF: 1 }) : R.w({ SP: 60, '1B': 13, LF: 9, RF: 9, CF: 5, '3B': 4 }));
    const ov = clamp(kind === 2 ? R.g(65, 5) : R.g(75, 6.5), kind === 2 ? 55 : 60, kind === 2 ? 80 : 93);
    const p = N.make({ S, R, n, pos, ps: pos === 'LF' ? ['LF', 'RF', '1B'] : pos === 'RF' ? ['RF', 'LF'] : [pos], by: S.y - R.i(26, 33), ov, pot: ov, fr: kind });
    p.nat = kind === 2 ? (list === JP ? '일본' : list === TW ? '대만' : '호주') : R.w({ 미국: 6, 도미니카공화국: 2, 베네수엘라: 2, 쿠바: 1, 캐나다: 1, 푸에르토리코: 1 });
    p.sc = { o: Math.round(clamp(p.ov + R.g(0, 5.5), 50, 95)) };
    const usd = kind === 2 ? clamp(R.g(15, 3), 8, 20) : clamp(Math.round((p.sc.o - 58) * 5 + R.g(8, 14)), 25, 100);
    p.ask = { usd: Math.round(usd), s: FC.r1(usd * .147) }; /* 만 달러, 억원 */
    p.tr = 5; p.ct = { s: p.ask.s, y: 1 };
    return p;
  };
})(typeof window !== 'undefined' ? window : globalThis);
