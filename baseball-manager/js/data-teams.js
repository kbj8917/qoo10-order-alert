/* 구단·구장·감독 정보. 색상은 화면 구분용으로 고른 값이며 공식 CI가 아닙니다. */
(function (root) {
  'use strict';
  const FC = root.FC = root.FC || {};
  /* c 담장(주색) c2 보조색 ink 주색 위 글자색 al/ad 밝은·어두운 화면 강조색 cap 모자 글자 */
  FC.TEAMS = {
    HT: { id: 'HT', n: 'KIA', full: 'KIA 타이거즈', nick: '타이거즈', city: '광주', cap: 'T', c: '#C4082B', c2: '#1B1B1D', ink: '#FFFFFF', al: '#B80727', ad: '#FF6B7E', park: 'GWJ', mgr: '이범호', exp: 3, sup: 210, fan: 90, last: 3 },
    SS: { id: 'SS', n: '삼성', full: '삼성 라이온즈', nick: '라이온즈', city: '대구', cap: 'SL', c: '#0B56B0', c2: '#C9CED6', ink: '#FFFFFF', al: '#0B56B0', ad: '#6FB0FF', park: 'DGU', mgr: '박진만', exp: 1, sup: 220, fan: 88, last: 2, champ: true },
    LG: { id: 'LG', n: 'LG', full: 'LG 트윈스', nick: '트윈스', city: '서울', cap: 'T', c: '#A3123F', c2: '#26262A', ink: '#FFFFFF', al: '#A3123F', ad: '#FF7D9E', park: 'JAM', mgr: '염경엽', exp: 2, sup: 220, fan: 92, last: 4 },
    KT: { id: 'KT', n: 'KT', full: 'KT 위즈', nick: '위즈', city: '수원', cap: 'K', c: '#24262B', c2: '#E3132B', ink: '#FFFFFF', al: '#C4102A', ad: '#FF6D79', park: 'SUW', mgr: '이강철', exp: 2, sup: 185, fan: 62, last: 1 },
    OB: { id: 'OB', n: '두산', full: '두산 베어스', nick: '베어스', city: '서울', cap: 'D', c: '#1D2450', c2: '#D8203A', ink: '#FFFFFF', al: '#2A357A', ad: '#9FB0FF', park: 'JAM', mgr: '김원형', exp: 3, sup: 200, fan: 86, last: 5 },
    SK: { id: 'SK', n: 'SSG', full: 'SSG 랜더스', nick: '랜더스', city: '인천', cap: 'L', c: '#B5162B', c2: '#F2B632', ink: '#FFFFFF', al: '#B5162B', ad: '#FF7A75', park: 'INC', mgr: '이숭용', exp: 4, sup: 215, fan: 76, last: 6 },
    LT: { id: 'LT', n: '롯데', full: '롯데 자이언츠', nick: '자이언츠', city: '부산', cap: 'G', c: '#12305B', c2: '#E2483D', ink: '#FFFFFF', al: '#1B4B8C', ad: '#82B8F2', park: 'BUS', mgr: '이동욱', exp: 4, sup: 190, fan: 95, last: 7 },
    NC: { id: 'NC', n: 'NC', full: 'NC 다이노스', nick: '다이노스', city: '창원', cap: 'D', c: '#2C5688', c2: '#C2A27C', ink: '#FFFFFF', al: '#2C5688', ad: '#8CC0F5', park: 'CHW', mgr: '이호준', exp: 5, sup: 165, fan: 56, last: 8 },
    HH: { id: 'HH', n: '한화', full: '한화 이글스', nick: '이글스', city: '대전', cap: 'E', c: '#D9500B', c2: '#25282E', ink: '#FFFFFF', al: '#B8430A', ad: '#FF9A5C', park: 'DAJ', mgr: '류지현', exp: 4, sup: 225, fan: 94, last: 9 },
    WO: { id: 'WO', n: '키움', full: '키움 히어로즈', nick: '히어로즈', city: '서울', cap: 'K', c: '#6E1130', c2: '#C9A7AF', ink: '#FFFFFF', al: '#7E1638', ad: '#F08BA9', park: 'GOC', mgr: '설종진', exp: 7, sup: 120, fan: 50, last: 10 }
  };
  FC.TID = ['HT', 'SS', 'LG', 'KT', 'OB', 'SK', 'LT', 'NC', 'HH', 'WO'];
  /* 리그 색: 자유계약·올스타 */
  FC.TEAMS.FA = { id: 'FA', n: '무소속', full: '자유계약', nick: '', city: '', cap: '-', c: '#4A5560', c2: '#9AA5AF', ink: '#FFFFFF', al: '#4A5560', ad: '#B4C0CA' };

  /* 파크팩터: 2024~2026 홈/원정 비율을 평균 쪽으로 조금 당긴 값
     hr 홈런, h 인플레이 안타, xb 장타, run 표시용. l/c 좌우·중앙 거리(m), w 담장 높이(m) */
  FC.PARKS = {
    GWJ: { id: 'GWJ', n: '광주-기아 챔피언스필드', s: '광주', cap: 20500, hr: 1.04, h: .993, xb: .99, l: 99, c: 121, w: 2.4 },
    DGU: { id: 'DGU', n: '대구 삼성 라이온즈파크', s: '대구', cap: 24000, hr: 1.46, h: 1.012, xb: .99, l: 99.5, c: 122.5, w: 3.6 },
    JAM: { id: 'JAM', n: '잠실 올림픽주경기장 대체구장', s: '잠실', cap: 18000, hr: .98, h: .995, xb: 1.0, l: 95, c: 124, w: 4.2 },
    SUW: { id: 'SUW', n: '수원 KT위즈파크', s: '수원', cap: 18700, hr: .98, h: 1.02, xb: 1.0, l: 98, c: 120, w: 4 },
    INC: { id: 'INC', n: '인천 SSG랜더스필드', s: '문학', cap: 23000, hr: 1.41, h: .975, xb: .90, l: 95, c: 120, w: 2.4 },
    BUS: { id: 'BUS', n: '부산 사직야구장', s: '사직', cap: 22700, hr: .82, h: 1.045, xb: 1.17, l: 95.8, c: 121, w: 4.8 },
    CHW: { id: 'CHW', n: '창원NC파크', s: '창원', cap: 18000, hr: 1.14, h: .985, xb: 1.0, l: 101, c: 122, w: 3.3 },
    DAJ: { id: 'DAJ', n: '대전 한화생명 볼파크', s: '대전', cap: 17000, hr: .92, h: 1.033, xb: 1.01, l: 99, c: 122, w: 2.4, rw: 8 },
    GOC: { id: 'GOC', n: '고척스카이돔', s: '고척', cap: 16000, hr: .86, h: .963, xb: .97, l: 99, c: 122, w: 4, dome: true }
  };
  /* 우천 확률(월별). 돔구장은 0 */
  FC.RAIN = { 3: .03, 4: .05, 5: .05, 6: .08, 7: .15, 8: .11, 9: .08, 10: .03 };

  FC.POS = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', SP: '선발', RP: '구원', CP: '마무리' };
  FC.POSN = { P: 1, C: 2, '1B': 3, '2B': 4, '3B': 5, SS: 6, LF: 7, CF: 8, RF: 9 };
  FC.FPOS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  FC.PITCH = {
    FF: { n: '직구', c: '#E2464B', mx: 0, my: .0 }, SI: { n: '투심', c: '#F08A3C', mx: .55, my: -.35 }, FC: { n: '커터', c: '#B4573A', mx: -.3, my: -.2 },
    SL: { n: '슬라이더', c: '#D9B53A', mx: -.75, my: -.55 }, ST: { n: '스위퍼', c: '#C79B1B', mx: -1.35, my: -.35 }, CU: { n: '커브', c: '#3E8FD0', mx: -.6, my: -1.5 },
    CH: { n: '체인지업', c: '#3FA66A', mx: .6, my: -.9 }, FS: { n: '포크', c: '#4DB0AE', mx: .1, my: -1.25 }, KN: { n: '너클볼', c: '#8A93A0', mx: .2, my: -1 }
  };
  /* 드림 / 나눔 올스타 */
  FC.ALLSTAR = { DR: ['SS', 'LT', 'OB', 'SK', 'KT'], NA: ['HT', 'LG', 'HH', 'NC', 'WO'] };
})(typeof window !== 'undefined' ? window : globalThis);
