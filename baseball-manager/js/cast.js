/* 중계 멘트. 캐스터(0)는 장면을 전하고 해설(1)은 까닭을 말한다. 투구 위치·구종·타구 속도 같은 실제 값을 보고 고른다 */
(function (root) {
  'use strict';
  const FC = root.FC, { tpl } = FC, Tx = FC.Tx, Tr = FC.Tr, C = FC.Cast = {}, last = {};
  /* 같은 말이 잇따라 나오지 않게, 최근에 쓴 절반은 빼고 고른다 */
  const one = L => L[Math.floor(Math.random() * L.length)];
  const pick = (k, L) => { if (!L || !L.length) return ''; const h = last[k] = last[k] || [], o = L.filter(x => !h.includes(x)), v = one(o.length ? o : L); h.push(v); while (h.length > L.length / 2) h.shift(); return v; };
  const chance = p => Math.random() < p;
  /* ¦ 는 끊어 읽는 자리. 자막에서는 지우고, 소리는 이 조각마다 녹음을 찾아 이어서 낸다 */
  const S = C.S = {
    open: ['안녕하십니까.¦{city}에서 전해 드립니다.¦원정 팀 {a},¦홈 팀 {h}의 경기입니다.', '여기는 {city}입니다.¦원정 팀 {a},¦홈 팀 {h}의 경기입니다.¦곧 시작합니다.'],
    /* 가을야구 */
    openP: ['{rn}¦{gn}차전입니다.¦원정 팀 {a},¦홈 팀 {h}의 경기입니다.'], openW: ['와일드카드 결정전입니다.¦원정 팀 {a},¦홈 팀 {h}의 경기입니다.'],
    champ: ['우승입니다!¦{w}의 우승입니다!¦한국시리즈 정상에 섰습니다!', '경기 끝났습니다!¦한국시리즈 우승입니다!¦{w}의 우승입니다!'], adv: ['경기 끝났습니다.¦{w}의 승리입니다.¦{nr}에 진출합니다!'],
    sp: ['선발 투수입니다.¦{a}¦{pa}.¦{h}¦{ph}.'],
    lead: ['{i}회{hf},¦{t}의 공격입니다.¦{d}점 앞서 있습니다.', '{i}회{hf},¦{t}의 공격입니다.¦리드를 지키고 있습니다.'],
    trail: ['{i}회{hf},¦{t}의 공격입니다.¦{d}점 뒤져 있습니다.', '{i}회{hf},¦{t}의 공격입니다.¦따라붙어야 합니다.'],
    even: ['{i}회{hf},¦{t}의 공격입니다.¦여전히 팽팽합니다.', '{i}회{hf},¦{t}의 공격입니다.¦점수는 {s} 대¦{s}.', '{i}회{hf},¦{t}의 공격입니다.¦아직 어느 쪽으로도 기울지 않았습니다.'],
    first: ['{i}회{hf},¦{t}의 공격입니다.'],
    late: ['{i}회{hf},¦이제 아웃카운트 하나하나가 무겁습니다.', '{i}회{hf},¦승부가 갈릴 시간입니다.'], mid: ['{i}회{hf},¦{t}의 공격입니다.¦경기가 후반으로 접어듭니다.'],
    fin: ['{i}회{hf},¦{t}의 마지막 공격입니다.¦{d}점 뒤져 있습니다.'],
    up: ['{o}번 타자¦{b}.', '타석에¦{b}.', '이번 타자는¦{b}.', '{b}.¦타석에 들어섭니다.'], ups: ['선두 타자¦{b}.'], upa: ['올 시즌 3할 타자입니다.¦{b}.'],
    upw: ['한 방이면 경기가 끝납니다.¦{b}.'], upw3: ['끝내기 주자가 3루에 있습니다.¦{b}.'], upt: ['동점 주자가 나가 있습니다.¦{b}.'], upv: ['역전 주자까지 나가 있습니다.¦{b}.'], upq: ['투아웃, 득점권에 주자가 있습니다.¦{b}.'],
    up1: ['{b},¦오늘 {ab}타수 {hh}안타입니다.', '{o}번 타자¦{b},¦오늘 {ab}타수 {hh}안타입니다.'],
    up0: ['{b},¦오늘은 아직 안타가 없습니다.', '{b}.¦앞선 타석에서는 물러났습니다.'],
    upr: ['주자는 {on}.¦타석에¦{b}.', '주자는 {on}.¦{o}번 타자¦{b}.'],
    upl: ['만루입니다!¦타석에¦{b}!', '피할 곳이 없습니다.¦만루입니다!¦{b}!'],
    uph: ['{b}.¦시즌 홈런 {hr}개.', '한 방이 있는 타자입니다.¦{b}.'],
    L: ['스트라이크.', '스트라이크입니다.', '꽉 찬 공, 스트라이크.'], S: ['헛스윙!', '방망이가 돕니다.', '배트가 따라가지 못합니다.'], B: ['볼.', '볼입니다.', '조금 빠졌습니다.', '골라냅니다.'], F: ['파울.', '파울입니다.', '걷어 냅니다. 파울.', '파울 라인 밖입니다.'], F2: ['또 파울. 끈질깁니다.', '계속 걷어 냅니다.', '쉽게 물러나지 않습니다.'], H: ['몸에 맞았습니다!'],
    /* 위치와 구종 */
    Lh: ['높은 쪽 스트라이크.', '높은 공을 지켜봤습니다. 스트라이크.'], Ll: ['낮은 쪽 스트라이크.', '무릎 높이, 스트라이크.'], Lo: ['바깥쪽 스트라이크.', '바깥쪽에 걸쳤습니다.'], Li: ['몸쪽 스트라이크.', '몸쪽을 찔렀습니다.'], Lm: ['한가운데 스트라이크.', '가운데로 들어온 공, 스트라이크.'],
    Bh: ['높습니다.', '높은 공, 볼.'], Bl: ['낮았습니다.', '낮게 떨어집니다. 볼.'], Bo: ['바깥쪽으로 빠집니다.', '바깥쪽 볼.'], Bi: ['몸쪽 깊었습니다.', '몸쪽 볼.'], Sp: ['{pt}에 헛스윙!'], Sl: ['떨어지는 공에 헛스윙!', '낮은 공에 방망이가 따라 나갑니다.'], Sv: ['시속 {v}km! 헛스윙!'],
    /* 볼카운트 */
    c01: ['초구 스트라이크.', '스트라이크부터 잡습니다.'], c10: ['초구는 볼입니다.', '볼로 시작합니다.'], c02: ['투 스트라이크.', '스트라이크 둘. 투수가 앞서 갑니다.'], c20: ['볼 둘.', '투 볼. 스트라이크가 필요합니다.'], c30: ['스리 볼입니다.', '볼 셋. 볼넷까지 하나 남았습니다.'], c11: ['원 볼 원 스트라이크.'], c21: ['투 볼 원 스트라이크.', '타자가 유리한 카운트입니다.'], c31: ['스리 볼 원 스트라이크.', '노려 칠 만한 카운트입니다.'], c12: ['원 볼 투 스트라이크.', '투수에게 유리한 카운트입니다.'], c22: ['투 볼 투 스트라이크.', '볼 둘, 스트라이크 둘.'],
    full: ['풀카운트입니다.', '풀카운트. 다음 공이 승부입니다.', '볼 셋, 스트라이크 둘. 풀카운트!'],
    KS: ['헛스윙 삼진!', '삼진 아웃! 방망이가 허공을 가릅니다.', '삼진! 돌려세웠습니다!', '헛스윙! 삼진으로 물러납니다.', '{b},¦헛스윙 삼진!'], KL: ['서서 삼진!', '스트라이크 아웃! 꼼짝 못 합니다!', '루킹 삼진!', '스트라이크! 삼진입니다!', '{b},¦루킹 삼진!'], K3: ['삼진으로 이닝을 마칩니다!', '세 번째 아웃도 삼진입니다!'], Kr: ['삼진! 위기를 넘깁니다!', '가장 필요할 때 삼진을 잡아냅니다!'],
    BB: ['볼넷입니다.', '볼 네 개, 걸어 나갑니다.', '볼넷을 골라냅니다.', '{b},¦볼넷으로 나갑니다.'], BBr: ['밀어내기 볼넷! 점수가 들어옵니다!'], IBB: ['고의사구로 거릅니다.'],
    cHR: ['잘 맞았습니다! 큽니다!', '쳤습니다! 높이, 멀리!', '큰 타구! 뒤로, 뒤로 갑니다!'], cL: ['날카롭습니다!', '강한 타구!', '잘 맞혔습니다!', '총알 같은 타구!'], cG: ['땅볼입니다.', '구르는 타구.', '굴렀습니다.'], cGf: ['{fi} 앞 땅볼입니다.', '{fi} 쪽으로 구릅니다.'], cF: ['높이 떴습니다.', '외야로 뻗습니다.', '들어 올린 타구.'], cFf: ['{fo} 쪽으로 높이 뜹니다.', '{fo} 쪽으로 날아갑니다.'], cPf: ['{fi|이/가} 자리를 잡습니다.'], cP: ['내야에 떴습니다.', '빗맞았습니다. 높이 떴습니다.'], cB: ['번트를 댑니다!', '번트!'],
    gap: ['{gap}! 빠져나갑니다!', '{gap|을/를} 가릅니다!', '{gap}, 아무도 없습니다!'], line: ['{line|을/를} 타고 빠집니다!'], thr: ['외야로 빠져나갑니다!', '내야를 뚫었습니다!', '막지 못합니다! 안타!'], fall: ['{f} 앞에 떨어집니다!', '안타입니다!', '{b}!¦안타입니다!'], two: ['{b}!¦2루까지 갑니다!'], tri: ['3루까지 갑니다!', '{b}!¦3루타입니다!'], hitw: ['담장을 때립니다!', '펜스 맞고 나옵니다!'],
    over: ['넘어갔습니다! 홈런!¦{b}!', '담장 밖으로! 홈런입니다!¦{b}!', '사라졌습니다! 홈런!¦{b}!'], overG: ['넘어갔습니다! 만루 홈런!¦{b}!'], overW: ['넘어갔습니다! 끝내기 홈런!¦{b}!'],
    catch: ['{f|이/가} 잡아냅니다.', '{f} 글러브에 들어갑니다.', '{f} 아웃.', '{f|이/가} 여유 있게 잡습니다.'], catch3: ['{f|이/가} 잡아 이닝이 끝납니다.', '{f} 글러브에 들어갑니다.¦이닝이 끝납니다.'], dive: ['몸을 날립니다! 잡았습니다!', '이걸 잡아냅니다! 다이빙 캐치!'], dvg: ['몸을 날려 막았습니다!', '이걸 건져 냅니다!'], dvo: ['1루에서 아웃! 대단한 수비입니다!', '아웃! 이걸 아웃으로 만듭니다!'], dvx: ['몸을 날렸지만 닿지 않습니다!', '글러브를 스치고 빠집니다!'], snd: ['홈으로 달립니다!', '3루를 돕니다! 홈까지 갑니다!'], stp: ['3루에서 멈춥니다.'], tag: ['잡는 순간 뜁니다! 홈으로!'], wall: ['담장 앞에서 잡습니다!', '펜스 바로 앞! 잡아냅니다!'], err: ['놓쳤습니다! 공이 빠집니다!', '글러브에서 튕겨 나옵니다!'], errw: ['송구가 빗나갑니다!', '악송구! 공이 뒤로 빠집니다!'],
    out1: ['1루에서 아웃.', '1루에 던져 아웃.', '여유 있게 아웃.', '송구가 먼저입니다. 아웃.'], out3: ['1루에서 아웃. 이닝이 끝납니다.', '1루에 던져 아웃.¦이닝이 끝납니다.'], safe1: ['1루에서 세이프!', '발이 빨랐습니다! 세이프!', '내야 안타입니다!'], dp: ['2루 아웃, 1루까지! 병살입니다!', '두 명을 한꺼번에! 더블 플레이!', '병살타! 흐름을 끊습니다!'], fc: ['2루에서 아웃. 타자는 살았습니다.', '앞선 주자를 잡습니다.'], home1: ['홈에서 아웃! 막아 냅니다!', '홈 승부, 아웃!'], home0: ['홈에서 세이프! 들어왔습니다!'], sb: ['2루를 훔쳤습니다!', '세이프! 도루 성공!'], sb3: ['3루까지 훔칩니다!', '세이프! 도루 성공!'], cs: ['잡았습니다! 도루 실패!', '포수 송구, 아웃!'], go: ['뜁니다!', '주자 출발합니다!'],
    run: ['홈인!', '주자 홈으로 들어옵니다!', '점수가 납니다!'], runn: ['{r}!¦홈인!'], run2: ['두 명이 들어옵니다!', '두 점을 냅니다!'], run3: ['주자들이 모두 홈으로 들어옵니다!'],
    sFst: ['{t|이/가} 먼저 점수를 냅니다!¦점수는 {x} 대¦{y}.'], sLead: ['{t|이/가} 앞서 갑니다!¦점수는 {x} 대¦{y}.'], sTie: ['동점입니다!¦점수는 {x} 대¦{y}.', '승부를 원점으로 돌립니다!¦점수는 {x} 대¦{y}.'], sRev: ['경기를 뒤집습니다!¦점수는 {x} 대¦{y}.', '역전입니다!¦점수는 {x} 대¦{y}.'], sAdd: ['{t|이/가} 달아납니다.¦점수는 {x} 대¦{y}.', '점수 차가 벌어집니다.¦점수는 {x} 대¦{y}.'], sCut: ['{t|이/가} 따라붙습니다.¦점수는 {x} 대¦{y}.', '점수 차를 좁힙니다.¦점수는 {x} 대¦{y}.'], walk: ['끝났습니다! 끝내기!', '경기를 끝냅니다! 끝내기입니다!'],
    end: ['경기 끝났습니다.¦{w}의 승리입니다.¦점수는 {x} 대¦{y}.', '경기 종료.¦{w}의 승리입니다.¦점수는 {x} 대¦{y}.'], tie: ['경기 끝났습니다.¦점수는 {x} 대¦{y}.¦무승부입니다.'],
    pit: ['투수가 바뀝니다.¦{p}.', '마운드에¦{p}.', '벤치가 움직입니다.¦마운드에¦{p}.'], pr: ['대주자가 나갑니다.¦{b}.'], wp: ['공이 뒤로 빠졌습니다!', '폭투입니다! 주자가 움직입니다!'], ph: ['대타입니다.¦{b}.'],
    /* 해설 */
    aKv: ['시속 {v}km가 찍혔습니다.¦힘으로 눌렀네요.', '저 구속이면 알고도 못 칩니다.', '힘 대 힘에서 이겼습니다.'], aKo: ['존에서 빠져나가는 {pt}입니다.¦손이 나갈 수밖에 없어요.', '{pt|이/가} 마지막에 뚝 떨어졌습니다.', '볼인데도 따라 나오게 만들었습니다.', '유인구에 방망이가 나갔어요.'], aKm: ['앞에 {p0|을/를} 보여 준 게 통했습니다.¦타이밍이 늦었어요.', '볼 배합이 좋았습니다.¦타이밍이 늦었어요.', '앞 공과 속도 차이가 컸습니다.'], aKl: ['노리던 공이 아니었던 모양입니다.', '코스가 워낙 좋았습니다. 칠 수가 없는 공이에요.', '타자가 완전히 얼어붙었네요.'], aKi: ['제구가 살아 있습니다.', '오늘 공이 아주 좋습니다.'], aKn: ['오늘 삼진 {so}개째입니다.'],
    aHm: ['가운데로 몰린 {pt}였습니다.¦놓칠 타자가 아니죠.', '실투예요.¦{pt|이/가} 한가운데로 들어왔습니다.'], aHl: ['낮은 {pt|을/를} 걷어 올렸습니다.¦기술로 넘긴 타구예요.', '낮은 공이었는데 퍼 올렸습니다.'], aHi: ['몸쪽 공을 팔을 접어 돌려 냈습니다.', '몸쪽을 노리고 있었네요.'], aHo: ['바깥쪽 공인데도 힘을 실었습니다.', '바깥쪽을 끝까지 따라가서 쳤어요.'], aHv: ['타구 속도가 시속 {ev}km입니다.¦맞는 순간 넘어가는 공이었어요.', '비거리 {m}m입니다.¦어느 구장이라도 넘어갑니다.', '맞는 순간 모두가 알았습니다.'],
    aOp: ['욕심내지 않고 밀어 쳤습니다. 좋은 타격이에요.', '결대로 밀었습니다.', '공을 끝까지 보고 쳤습니다.'], aPu: ['앞에서 잘 맞혔습니다. 당겨 친 타구예요.', '노린 공이 들어왔네요.', '방망이가 빠르게 돌았습니다.'], aWk: ['빗맞았는데 코스가 좋았습니다.', '운도 따랐습니다.', '이런 안타도 안타입니다.'], aHd: ['타구 속도가 시속 {ev}km입니다.¦아주 강한 타구였습니다.', '정확히 맞혔습니다.¦타구 속도가 시속 {ev}km입니다.', '수비가 손쓸 수 없는 타구였어요.'],
    aDv: ['저 타구를 잡아낼 줄은 몰랐습니다.', '수비 하나가 투수를 살렸습니다.', '몸을 날린 판단이 좋았습니다.'], aSn: ['과감하게 돌린 게 통했습니다.', '주루 판단이 좋았습니다.'], aSx: ['조금 무리했습니다.', '송구가 워낙 좋았습니다.'], aDP: ['투수가 가장 바라던 결과입니다.', '낮은 공으로 땅볼을 끌어냈습니다.', '내야 호흡이 좋았습니다.', '아웃카운트 두 개를 한 번에 벌었습니다.'], aE: ['서두를 필요가 없는 타구였는데요.', '실책은 점수보다 분위기가 더 아픕니다.', '이런 실책 하나가 경기를 바꿉니다.'], aBB: ['선두 타자 볼넷은 늘 조심해야 합니다.', '승부를 너무 어렵게 가져갔습니다.', '이 볼넷이 부담이 되겠습니다.'], aBf: ['풀카운트에서 잘 골라냈습니다.', '끝까지 참았습니다. 좋은 눈이에요.', '저런 볼넷은 안타만큼 값집니다.'], aFD: ['조금만 더 뻗었으면 넘어갔습니다.', '방망이 끝에 걸렸습니다. 아까운 타구예요.', '힘은 실렸는데 조금 높았습니다.'], aLO: ['잘 맞았는데 정면이었습니다.', '운이 없었습니다. 타구는 좋았어요.', '투수가 한숨 돌렸습니다.'], aTi: ['투구 수가 {nt}개를 넘겼습니다.¦공이 조금 높아지고 있어요.', '투구 수가 {nt}개를 넘겼습니다.¦구속이 떨어졌습니다.', '벤치가 움직일 때가 됐습니다.'], aSB: ['투수 동작을 완전히 빼앗았습니다.', '출발이 좋았습니다.', '발로 만든 기회입니다.'], aCS: ['포수 송구가 정확했습니다.', '공이 빨랐어요. 주자가 무리했습니다.', '무리할 필요는 없었는데요.'], aSF: ['꼭 필요한 뜬공입니다. 제 몫을 했어요.', '외야로만 보내면 되는 상황이었죠.'], aRun: ['이 한 점이 큽니다.', '분위기가 넘어오고 있습니다.'], aBt: ['번트를 정확히 굴렸습니다.', '작전 수행 능력이 좋습니다.'], aBig: ['이런 순간에 해 주는 선수가 있어야 이깁니다.', '오늘 가장 중요한 안타일 수 있습니다.', '해결사답네요.'],
    aPo: ['짧은 시리즈에서는 먼저 점수를 내는 쪽이 유리합니다.', '오늘은 불펜이 일찍 움직일 수도 있겠습니다.', '작은 실수 하나가 시리즈를 바꿀 수 있습니다.'], aKs: ['이 순간을 위해 달려온 한 해였죠.', '마지막까지 집중력을 잃지 않았습니다.', '모든 선수가 함께 만든 우승입니다.'], aUp: ['큰 경기에서 제 몫을 해 준 선수가 많았습니다.', '이제 한 단계 더 높은 무대로 갑니다.'],
    aPre: ['초반 흐름이 중요한 경기입니다.', '오늘은 선발 싸움이 되겠습니다.', '불펜까지 이어지는 승부가 될 것 같습니다.'], aEs: ['선발 투수가 경기를 만들어 줬습니다.'], aEb: ['타선이 크게 터진 경기였습니다.'], aEo: ['한 점 승부에서 집중력을 보여 줬습니다.'], aEn: ['필요한 순간마다 점수를 냈습니다.'],
    /* 선수의 특징. 열쇠는 특수능력 이름이고 끝의 _ 는 약점이다 */
    aTclu: ['득점권에서 강한 타자입니다.'], aTclu_: ['득점권에서는 고전했던 타자예요.'], aTlat: ['경기 막판 접전에서 더 무서운 타자입니다.'], aTlat_: ['접전에서는 힘을 쓰지 못했던 타자입니다.'], aTlhp: ['왼손 투수 공을 잘 치는 타자입니다.'], aTlhp_: ['왼손 투수에게는 약했던 타자입니다.'], aTfst: ['초구부터 노리는 타자예요. 첫 공을 조심해야 합니다.'], aTbad: ['볼도 안타로 만드는 타자입니다.'], aTgrd: ['쉽게 물러나지 않는 타자입니다. 투구 수가 늘어나죠.'],
    aTfbh: ['직구에 강한 타자입니다. 변화구 승부가 좋겠어요.'], aTfbh_: ['직구에 타이밍이 늦는 타자입니다.'], aTbrh: ['변화구를 잘 받아치는 타자입니다.'], aTbrh_: ['변화구에 약점이 있는 타자입니다.'], aTinr: ['몸쪽 공을 잘 치는 타자예요. 조심해야 합니다.'], aTinr_: ['몸쪽을 찌르면 어려워하는 타자입니다.'], aTotr: ['바깥쪽 공도 잘 밀어 치는 타자입니다.'], aTotr_: ['바깥쪽이 약점인 타자입니다.'], aThig: ['높은 공은 놓치지 않는 타자입니다.'], aThig_: ['높은 공에 방망이가 늦는 타자예요.'], aTlow: ['낮은 공을 잘 걷어 올리는 타자입니다.'], aTlow_: ['낮은 공에 약한 타자입니다.'],
    aTpow: ['실투 하나면 담장을 넘길 수 있는 타자입니다.'], aTcnt: ['좀처럼 삼진을 당하지 않는 타자예요.'], aTcnt_: ['헛스윙이 많은 타자예요.'], aTinf: ['발이 빠른 타자입니다. 내야 땅볼도 안심할 수 없죠.'], aTstl: ['나가면 뛰는 선수입니다. 견제가 필요해요.'], aTbnt: ['번트를 잘 대는 선수입니다.'], aTpin: ['대타로 나와 잘했던 선수입니다.'],
    aTcri: ['위기에 강한 투수입니다.'], aTcri_: ['주자가 나가면 흔들리는 투수입니다.'], aTlhb: ['왼손 타자를 잘 막는 투수입니다.'], aTlhb_: ['왼손 타자에게 약점이 있는 투수예요.'], aTtrd: ['이닝이 길어져도 힘이 떨어지지 않는 투수입니다.'], aTtrd_: ['이 투수는 타순이 세 바퀴째 도는 때가 고비입니다.'], aTone: ['1회부터 전력으로 던지는 투수입니다.'], aTone_: ['선발 투수가 1회를 잘 넘겨야 합니다.'], aTfir: ['올라오자마자 첫 타자를 잘 잡는 투수입니다.'], aTfir_: ['이 투수는 올라온 직후가 고비입니다.'],
    aTput: ['삼진이 필요할 때 결정구가 있는 투수입니다.'], aTatk: ['초구부터 스트라이크를 던지는 투수입니다.'], aTwil_: ['제구가 흔들리는 날이 있는 투수예요.'], aTgbr: ['땅볼을 잘 끌어내는 투수입니다. 병살을 노릴 수 있죠.'], aTlng_: ['이 투수는 장타를 조심해야 합니다.'], aTvel: ['이 투수의 직구는 힘이 리그에서 손꼽힙니다.'], aTsta: ['긴 이닝을 맡길 수 있는 투수입니다.'], aThld: ['주자를 잘 묶는 투수입니다.'], aThrt: ['강심장 투수입니다. 큰 경기에 어울려요.']
  };
  C.pick = (k, v) => { const s = pick(k, S[k]); return s && v ? tpl(s, v) : s; };
  const PN = c => FC.PITCH[c] ? FC.PITCH[c].n : '직구', FAST = { FF: 1, SI: 1, FC: 1 }, INF = /^(P|C|1B|2B|3B|SS)$/;
  const base = z => ({ f: Tx.FN[z.f] || '', fi: Tx.FN[z.f] || '', fo: Tx.FN[z.f] || '', gap: Math.abs(z.ang || 0) < 7 ? '중견수 뒤' : (z.ang || 0) < 0 ? '좌중간' : '우중간', line: (z.ang || 0) < 0 ? '3루 선상' : '1루 선상' });
  /* 공 하나. 볼카운트를 말하거나, 어디로 들어온 무슨 공인지 말한다. L: 왼손 타자 */
  let was = [0, 0], fouls = 0; const said = new Set();
  /* 새 경기 */
  C.start = () => { was = [0, 0]; fouls = 0; ran = null; said.clear(); };
  const one1 = (q, L) => {
    if (!q || q.s >= 3 || q.b >= 4 || q.r === 'X' || q.r === 'H') return null; const w = was; was = [q.b, q.s]; fouls = q.r === 'F' && w[1] === 2 && q.s === 2 ? fouls + 1 : 0;
    if (q.b === 3 && q.s === 2 && !(w[0] === 3 && w[1] === 2)) return [0, C.pick('full')]; if (fouls > 1 || (fouls && chance(.4))) return [0, C.pick('F2'), -1];
    if (!(q.r === 'F' && w[1] === 2) && chance(.38)) return [0, C.pick(`c${q.b}${q.s}`), -1]; const v = { pt: PN(q.c), v: q.v }, at = q.x != null; let k = q.r === 'L' || q.r === 'S' || q.r === 'F' ? q.r : 'B';
    if (at && chance(.7)) { if (k === 'B') k = q.y > 1.02 ? 'Bh' : q.y < -1.02 ? 'Bl' : (L ? q.x > 1 : q.x < -1) ? 'Bi' : Math.abs(q.x) > 1 ? 'Bo' : 'B'; else if (k === 'L') k = q.y > .6 ? 'Lh' : q.y < -.6 ? 'Ll' : (L ? q.x > .45 : q.x < -.45) ? 'Li' : Math.abs(q.x) > .45 ? 'Lo' : 'Lm'; else if (k === 'S') k = q.v >= 150 && FAST[q.c] ? 'Sv' : q.y < -1 && !FAST[q.c] ? 'Sl' : 'Sp'; }
    return [0, C.pick(k, v), -1];
  };
  /* 경기 화면의 사건 → 자막. 돌려주는 값 [말하는 사람, 문장, 힘줌(-1 끊겨도 되는 말, 1 큰 장면, 2 홈런·끝내기)]
     d: {ev 타석 결과, E 타구, L 왼손 타자, n 지금 아웃카운트, b 베이스, out …} */
  let ran = null;
  C.show = (kind, d, q) => {
    const ev = d && d.ev, z = ev && ev.z, k = ev && ev.k, E = d && d.E;
    switch (kind) {
      case 'contact': { was = [0, 0]; if (z.bnt || k === 'SH' || z.k === 'FCB') return [0, C.pick('cB')]; if (k === 'HR' || (z.bt === 'F' && E && E.v > 156 && z.dist > 104)) return [0, C.pick('cHR'), 1]; const v = base(z), inn = INF.test(z.f), o = !Tx.isHit(k) && k !== 'E';
        return [0, z.bt === 'L' || (z.bt === 'G' && E && E.v > 150) ? C.pick('cL') : z.bt === 'G' ? C.pick(o && inn && chance(.65) ? 'cGf' : 'cG', v) : z.bt === 'P' ? C.pick(o && inn && chance(.4) ? 'cPf' : 'cP', v) : C.pick(!inn && z.f && chance(.6) ? 'cFf' : 'cF', v)]; }
      case 'field': return d.dive ? [0, C.pick('dvg'), 1] : null;
      case 'miss': return [0, C.pick('dvx'), 1];
      case 'send': return [0, C.pick(d.go ? d.tag ? 'tag' : 'snd' : 'stp'), d.go ? 1 : 0];
      case 'land': { if (z && z.dvx) return null; const v = z && Object.assign(base(z), { b: d.nm || '' }); return k === '3B' && chance(.6) ? [0, C.pick('tri', v), 1] : k === '2B' && chance(.25) ? [0, C.pick('two', v), 1] : k === '2B' || k === '3B' || (k === '1B' && z.bt !== 'G' && z.dist > 82) ? [0, C.pick(Math.abs(z.ang) > 35 ? 'line' : 'gap', v), 1] : k === '1B' ? [0, C.pick(z.bt === 'G' ? 'thr' : 'fall', v), 1] : null; }
      case 'wall': return k === '2B' || k === '3B' ? [0, C.pick('hitw'), 1] : null;
      case 'over': return [0, C.pick(ev && ev.walkoff ? 'overW' : ev && ev.runs.length === 4 ? 'overG' : 'over', { b: d.nm || '' }), 2];
      case 'catch': return d.err ? [0, C.pick('err'), 1] : d.dive || d.wall ? [0, C.pick(d.dive ? 'dive' : 'wall'), 1] : [0, C.pick(d.n >= 3 ? 'catch3' : 'catch', base(z))];
      case 'bobble': return [0, C.pick(d.wide ? 'errw' : 'err'), 1];
      case 'judge': if (d.b === 4) return [0, C.pick(d.out ? 'home1' : 'home0'), 1]; if (!ev) return [0, C.pick(d.out ? 'cs' : d.b === 3 ? 'sb3' : 'sb'), 1];
        if (d.b === 1 && d.out && z.dv) return [0, C.pick('dvo'), 1]; if (d.b === 1) return !d.out ? (k === '1B' ? [0, C.pick('safe1'), 1] : null) : k === 'DP' || k === 'LDP' ? [0, C.pick('dp'), 1] : [0, C.pick(d.n >= 3 ? 'out3' : 'out1')]; return d.b === 2 && d.out && k === 'FC' ? [0, C.pick('fc')] : null;
      case 'run': if (!ev || ran === ev || ev.walkoff || /^(HR|BB|IBB|HBP)$/.test(k)) return null; ran = ev; return [0, C.pick(ev.runs.length > 2 ? 'run3' : ev.runs.length === 2 ? 'run2' : d.rn && chance(.4) ? 'runn' : 'run', { r: d.rn }), 1];
      case 'go': return [0, C.pick('go'), 1];
      case 'call': case 'foul': return one1(q, d && d.L);
    }
    return null;
  };
  /* 삼진과 볼넷. o: {n 아웃카운트, r 득점권 주자} */
  C.out = (ev, o) => { const v = { b: o.nm }; was = [0, 0]; return ev.k === 'K' ? [0, C.pick(o.n >= 3 && o.r ? 'Kr' : o.n >= 3 && chance(.6) ? 'K3' : ev.z.look ? 'KL' : 'KS', v), 1] : ev.k === 'BB' && ev.runs.length ? [0, C.pick('BBr'), 1] : [0, C.pick(ev.k === 'IBB' ? 'IBB' : ev.k === 'HBP' ? 'H' : 'BB', v)]; };
  /* 2D 화면처럼 사건을 하나씩 받지 못할 때, 타구 결과를 한마디로 */
  C.result = (ev, o) => { const k = ev.k, d = Object.assign({ ev }, o); return k === 'HR' ? C.show('over', d) : Tx.isHit(k) ? C.show('land', d) : k === 'E' ? C.show('bobble', d) : k === 'O' || k === 'SF' || k === 'DP' || k === 'LDP' || k === 'FC' ? (ev.z.bt === 'G' || k === 'DP' ? C.show('judge', Object.assign(d, { b: k === 'FC' ? 2 : 1, out: 1 })) : C.show('catch', d)) : null; };
  /* 점수가 난 뒤 */
  C.score = ev => {
    if (!ev.runs.length || ev.walkoff) return null; const [a0, h0] = ev.sc0, [a1, h1] = ev.sc1, d0 = ev.top ? a0 - h0 : h0 - a0, d1 = ev.top ? a1 - h1 : h1 - a1, K = d1 === 0 ? 'sTie' : d0 < 0 && d1 > 0 ? 'sRev' : d0 === 0 ? (a0 + h0 ? 'sLead' : 'sFst') : d0 > 0 ? 'sAdd' : 'sCut';
    return [0, C.pick(K, { t: ev.tn || '', x: Math.max(a1, h1), y: Math.min(a1, h1) }), K === 'sTie' || K === 'sRev' ? 1 : 0];
  };
  /* 타석이 끝난 뒤 해설. 할 말이 없으면 null */
  C.after = (g, ev, seq, E, st) => {
    const z = ev.z, k = ev.k, q = seq[seq.length - 1], p0 = seq.length > 1 ? seq[seq.length - 2] : null, L = g.eN && g.pl(ev.top ? g.a : g.h, ev.b).bt === 'L', v = { pt: q ? PN(q.c) : '', v: q ? q.v : 0, p0: p0 ? PN(p0.c) : '', ev: E ? Math.min(188, Math.round(E.v)) : 0, m: Math.round(z.dist), nt: Math.min(12, Math.floor((st.np || 0) / 10)) * 10, so: st.so }, s = (K, o) => [1, C.pick(K, v), 0];
    if (z.dv) return s('aDv'); if (z.snd && z.snd.go) return s(z.snd.safe ? 'aSn' : 'aSx');
    if (k === 'K') { if (!q || z.bnt) return null; if (st.so >= 5 && chance(.4)) return s('aKn'); if (q.v >= 151 && chance(.7)) return s('aKv'); if (z.look) return s('aKl'); if (Math.abs(q.x) > 1.02 || Math.abs(q.y) > 1.02) return s('aKo'); if (p0 && p0.c !== q.c && chance(.7)) return s('aKm'); return chance(.4) ? s(st.so >= 3 && chance(.5) ? 'aKn' : 'aKi') : null; }
    if (k === 'HR') { const inside = q && (L ? q.x > .45 : q.x < -.45), outside = q && (L ? q.x < -.45 : q.x > .45); if (E && (E.v > 172 || z.dist > 132) && z.dist >= 118 && z.dist <= 152 && chance(.6)) return s('aHv'); return q ? s(q.y < -.5 ? 'aHl' : inside ? 'aHi' : outside ? 'aHo' : 'aHm') : null; }
    if (k === '1B' || k === '2B' || k === '3B') { const pull = L ? (z.ang || 0) > 14 : (z.ang || 0) < -14, opp = L ? (z.ang || 0) < -12 : (z.ang || 0) > 12; if (ev.runs.length && g.inn >= 7 && chance(.5)) return s('aBig'); if (E && E.v > 160 && chance(.75)) return s('aHd'); if (z.bnt) return s('aBt'); if (z.bt === 'P' || (E && E.v < 118)) return s('aWk'); if (opp && z.bt !== 'G') return s('aOp'); return pull && chance(.5) ? s('aPu') : null; }
    if (k === 'DP' || k === 'LDP') return s('aDP'); if (k === 'E') return s('aE'); if (k === 'BB') return q && q.b >= 4 && q.s === 2 ? s('aBf') : ev.out0 === 0 && !ev.bases0 && chance(.7) ? s('aBB') : null; if (k === 'SF') return s('aSF'); if (k === 'SH') return s('aBt');
    if (k === 'O' && z.bt === 'F' && z.dist > g.fence(z.ang) - 10) return s('aFD'); if (k === 'O' && z.bt === 'L') return s('aLO'); if (st.np >= 60 && st.np > st.lim * .88 && chance(.18)) return s('aTi'); return null;
  };
  /* 타자 소개. t: 오늘 기록, on: 주자 말, n: 주자 수, x: {inn, top, out, d 공격 팀이 앞선 점수, p2 득점권, p3 3루, lead 이닝 선두} */
  C.up = (o, b, t, on, n, x = {}) => {
    const v = { o, b: b.n, ab: t.AB, hh: t.H, on, hr: b.s ? b.s.HR : 0 }, s = b.s || {}, d = x.d || 0, late = x.inn >= 9 && !x.top && d <= 0, g = (k, l = 0) => [0, C.pick(k, v), l];
    if (late && !d && x.p3 && x.out < 2) return g('upw3', 1); if (late && n + 1 > -d && (n || chance(.5))) return g('upw', 1); if (n === 3) return g('upl', 1); if (x.inn >= 7 && d < 0 && n >= -d) return g(n > -d ? 'upv' : 'upt', 1);
    if (x.out === 2 && x.p2 && chance(.5)) return g('upq'); if (n && chance(.6)) return g('upr'); if (x.lead && chance(.5)) return g('ups'); if (t.H && chance(.7)) return g('up1'); if (t.AB >= 2 && !t.H && chance(.5)) return g('up0');
    if (s.HR >= 15 && chance(.4)) return g('uph'); if (s.AB >= 60 && s.H / s.AB >= .3 && chance(.35)) return g('upa'); return g('up');
  };
  /* 그 선수의 특징 한마디. 실제 기록에서 뽑은 특수능력을 말로 푼다. pit: 투수 이야기를 할 차례 */
  C.know = (b, p, x) => {
    const L = [], who = pit => { const m = pit ? p : b, q = Tr.of(m); for (const id in q) { const l = q[id], k = 'aT' + id + (l < 0 ? '_' : ''); if (!l || !S[k] || said.has(m.id + k) || WHEN[id] && !WHEN[id](b, p, x)) continue; L.push([k, m.id + k]); } }; who(x.pit); if (!L.length) return null;
    const o = one(L); said.add(o[1]); return [1, C.pick(o[0]), -1];
  };
  const WHEN = { clu: (b, p, x) => x.p2, lat: (b, p, x) => x.inn >= 7 && Math.abs(x.d) <= 2, lhp: (b, p) => p.th === 'L', pin: (b, p, x) => x.ph, stl: (b, p, x) => !x.n, cri: (b, p, x) => x.p2, lhb: (b, p, x) => x.L, trd: (b, p, x) => x.sp, one: (b, p, x) => x.inn === 1, fir: (b, p, x) => !x.sp, sta: (b, p, x) => x.sp, hrt: (b, p, x) => x.inn >= 7 };
  C.half = g => { const s = g.bat, d = s.r - s.opp.r, v = { t: FC.TEAMS[s.id] ? FC.TEAMS[s.id].n : '', i: g.inn, hf: g.top ? '초' : '말', d: Math.abs(d), s: s.r }; was = [0, 0]; return [0, C.pick(g.inn === 1 && !s.r && !s.opp.r ? 'first' : g.inn >= 9 && d < 0 ? 'fin' : g.inn >= 9 && Math.abs(d) <= 3 && chance(.6) ? 'late' : g.inn === 7 && g.top && chance(.5) ? 'mid' : d > 0 ? 'lead' : d < 0 ? 'trail' : 'even', v)]; };
  /* 경기가 끝난 뒤 해설. w: 이긴 팀, l: 진 팀 */
  /* k: 우승이면 'ks', 다음 단계로 올라가면 'up' */
  C.wrap = (w, l, k) => { if (k) return [1, C.pick(k === 'ks' ? 'aKs' : 'aUp'), 0]; const q = w.pit[w.porder[0]], d = w.r - l.r; return [1, C.pick(q && q.O >= 18 && q.ER <= 2 ? 'aEs' : d >= 6 ? 'aEb' : d === 1 ? 'aEo' : 'aEn'), 0]; };
})(typeof window !== 'undefined' ? window : globalThis);
