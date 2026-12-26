/* 이름으로 선수 찾기: 사진 파일의 이름과 찾기 칸에 적은 글.
   온 이름이 적혀 있으면 그 선수다. 외국 선수는 성만 적힌 때가 많으므로 성으로도 찾되, 성 앞에 다른 이름이 적혀 있으면
   게임에 없는 사람으로 보고 아무도 고르지 않는다. 이름이 같은 선수는 구단, 태어난 해, 등번호로 가린다 */
(function (root) {
  'use strict';
  const FC = root.FC, Who = FC.Who = {};

  /* ---------- 글 다듬기 ---------- */
  const EXT = /\.(jpe?g|jfif|png|gif|webp|avif|bmp|heic|heif|tiff?|svg|zip)$/;
  const norm = s => String(s).normalize('NFC').toLowerCase().replace(EXT, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{N}/\\]+/gu, ' ').trim(), flat = s => norm(s).replace(/ /g, '');
  /* 외국 이름은 한글로 적는 법이 여럿이다: 로페스·로페즈, 곤살레스·곤잘레스, 앤드루·앤드류, 매슈·매튜, 셔저·슈어저, 매클레인·맥클레인 */
  const SA = '즈잘류튜듀쥬죠쵸츄쟈져챠쯔셔쉐쉬', SB = '스살루슈두주조초추자저차츠서셰시', SR = new RegExp(`[${SA}]`, 'g'), soft = s => s.replace(/슈어/g, '셔').replace(/맥(?=[카-킿])/g, '매').replace(SR, c => SB[SA.indexOf(c)]);
  const ko = c => c >= '가' && c <= '힣', KO = /^[가-힣]+$/, cut = (s, c) => s.split(c).join('|');
  /* 쉼표·괄호·따옴표는 이름을 가르는 자리다: '역전승, 네일' 의 역전승은 네일의 이름이 아니다. 밑줄과 붙임표는 띄어쓰기로 본다(제임스_네일) */
  const PAUSE = /[,()[\]{}<>'"“”‘’「」『』《》〈〉【】·…!?~:;|+=&#@]+/g;
  /* 이름이 아닌 말: 앞뒤에 붙어 있어도 이름으로 읽지 않는다 */
  const NOISE = soft([
    '귀여운|잘생긴|멋진|멋있는|예쁜|웃는|젊은|어린|새로운|최고의?|근황|모습|장면|순간|시절|레전드|굿즈|사인볼?|싸인|팬아트|일러스트|스티커|잠금화면|폰배경|등번호|배번|프로필|프사(?!진)|사진|이미지|증명|얼굴|헤드샷|포토카드|포토|포카|누끼|움?짤|캡[처쳐]|스크린샷|다운로드|복사본|사본|원본|최종|편집|보정|수정[됨본]|크기변환|고해상도|고화질|배경화면|배경|최신|무제|제목 없음|그림|나무위키|위키백과|네이버|인스타그램|인스타|홈페이지|공식|뉴스|기사|직찍|정면|측면',
    '선수|투수|타자|포수|내야수|외야수|유격수|[일이삼]루수|루수|좌익수|중견수|우익수|지명타자|선발|불펜|마무리|좌완|우완|외국인|외인|용병|아시아쿼터|신인왕?|감독|코치|에이스|거포|슬러거|간판|주장|캡틴|괴물|천재|슈퍼스타|이도류',
    '메이저리그|메이저|엠엘비|크보|프로야구|야구|리그|국가대표|대표팀|올스타전|올스타|골든글러브|사이영상?|월드시리즈|한국시리즈|시리즈|포스트시즌|플레이오프|와일드카드|개막전?|시범|데뷔전?|경기|시즌|유니폼|한국|일본|미국|대만|호주|쿠바|도미니카|베네수엘라',
    '도루 ?저지율?|점프 ?캐치|홈 ?승부|하이파이브|투구|투런포?|스리런포?|만루포?|솔로포?|(?:결승|역전|동점|쐐기|선제)[타포]?|적시타|끝내기|호투|역투|완투승?|완봉승?|무실점|승리|패전|수비|주루|송구|세[리레]머니|인터뷰|훈련|스프링캠프|캠프|입단식?|재계약|계약|영입|이적|입국|출국|콜업|말소|복귀전?|부상|수훈|타석|마운드|더그아웃|덕아웃|응원가?|(?:홈런|타격|도루|다승|타점|출루|장타|세이브|홀드|안타|득점|탈삼진|삼진)왕?'
  ].join('|'));
  /* 영어 파일 이름에 흔히 붙는 말 */
  const EN = new Set('profile photo photos pic pics picture pictures image images img dsc headshot headshots portrait player players card cards photocard copy of the crop cropped resize resized edit edited final new old latest hd uhd fhd wallpaper background bg removebg rmbg preview transparent screenshot kakaotalk download downloads mlb kbo mvp wbc allstar star world series baseball pitcher catcher hitter outfielder infielder shortstop starter closer rookie ace no num number team official site com www http https namu wiki naver google getty instagram insta twitter fb line at temp tmp untitled unnamed received mmexport export capture screen shot snapshot camera thumb thumbnail main front side face head body full half jr sr ii iii iv'.split(' '));
  /* 이름 바로 뒤에 오면 그 사람은 선수가 아니다: 이호준 감독, 김현수 기자. '김도영 감독과', '김도영 기자회견' 은 선수다 */
  const JOB = '(?:감독|코치|단장|해설위원|해설|기자|심판(?! ?(?:판정|항의|합의))|아나운서|치어리더)(?:님|이|은|의)?(?![가-힣])';
  /* 이름 뒤에 오면 그 사람은 맞은편 선수다: 김도영, 류현진 상대로 홈런 */
  const FOE = '(?:을|를)? ?(?:상대|에게|한테|공을|의 공)';
  /* 숫자 뒤에 오면 등번호가 아닌 말: 9회, 5타점, 28일, 10호 */
  /* 선수 번호 곁에 올 수 있는 말 */
  const NUM = new Set('kbo player players profile headshot person people face head portrait card id no num number copy of full half web large small medium big thumb default hd x w h 선수 프로필 사진 복사본 사본'.split(' '));
  const STAT = '(?:회|호|이닝|안타|루타|타수|타점|득점|볼넷|삼진|탈삼진|도루|승|패|세|홀드|홈런|점|일|월|년|구|경기|위|차|연|시|분|초|개|장|만|억|x|k|kg|cm|kb|mb|px)';

  /* ---------- 구단 ---------- */
  /* 등록된 이름(KIA, 타이거즈 …)과 약칭에 더할 다른 이름 */
  const ALT = Object.fromEntries('HT 기아 tigers|SS samsung lions|LG 엘지 twins|KT 케이티 ktwiz wiz|OB doosan bears|SK 쓱 landers|LT lotte giants|NC 엔씨 dinos|HH hanwha eagles|WO 넥센 nexen kiwoom heroes|BAL orioles|BOS redsox|NYY yankees|TBR rays|TOR bluejays|CWS whitesox|CLE guardians|DET tigers|KCR royals|MIN twins|HOU astros|LAA angels|ATH athletics|SEA mariners|TEX rangers|ATL braves|MIA marlins|NYM mets|PHI phillies|WSH nationals|CHC cubs|CIN reds|MIL brewers|PIT pirates|STL cardinals|ARI diamondbacks|COL rockies|LAD dodgers|SDP padres|SFG giants'.split('|').map(x => { const [k, ...v] = x.split(' '); return [k, v]; }));
  /* [글자, 구단들], 긴 것부터. 한 이름을 두 구단이 쓰기도 한다(자이언츠). city 는 도시 이름, en 은 영어로 적은 이름과 약칭 */
  let CN = null; const clubs = () => {
    if (CN) return CN; const m = new Map(), city = new Set();
    for (const [id, t] of Object.entries(FC.TEAMS)) { if (id === 'FA') continue; if (t.city) city.add(soft(flat(t.city))); for (const x of [t.full, t.nick, t.n, t.ab, id, ...(ALT[id] || [])]) { const q = x ? soft(flat(x)) : ''; if (q) m.set(q, (m.get(q) || new Set()).add(id)); } }
    CN = [...m].sort((a, b) => b[0].length - a[0].length); CN.ko = CN.map(x => x[0]).filter(x => x.length > 1 && /[가-힣]/.test(x)); CN.city = [...city].filter(x => !m.has(x)); CN.en = new Set(CN.map(x => x[0]).filter(x => /^[a-z]+$/.test(x))); return CN;
  };
  const kbo = t => FC.TID.includes(t);
  /* 글(폴더 이름까지)에 적힌 구단. 긴 이름부터 찾아 지워 가므로 SSG 속의 SS 를 삼성으로 읽지 않는다. 두세 글자 영어 약칭은 따로 떨어져 있을 때만 구단이다 */
  const told = (path, name) => { const C = new Set(), w = norm(path).split(/[ /\\]+/); let y = cut(soft(flat(path)), name); for (const [c, id] of clubs()) { if (/^[a-z]{2,3}$/.test(c) ? !w.includes(c) && !new RegExp(`(^|[^a-z])${c}([^a-z]|$)`).test(y) : !y.includes(c)) continue; for (const x of id) C.add(x); y = cut(y, c); } return C; };
  /* 성 바로 앞에 적힌 우리 구단: '두산 투수 알칸타라' 의 두산. '두산 상대로 역투한 네일' 처럼 사이에 다른 말이 있으면 그 선수의 구단이라고 보지 않는다 */
  const lead = (s, q, K) => { const i = s.indexOf(q); let y = i < 0 ? '' : s.slice(0, i).replace(K.noise, x => K.keep.has(x) ? x : ' ').replace(/[\d ]+번? *$/, '').trim(); const h = y && clubs().find(([c, id]) => y.endsWith(c) && [...id].every(kbo) && !(/^[a-z]/.test(c) && /[a-z]$/.test(y.slice(0, -c.length)))); return h ? h[1] : null; };

  /* ---------- 선수를 부르는 이름 ---------- */
  /* 우리 리그 외국인 선수의 온 이름: 명단에는 등록된 이름만 있으므로 찾을 때만 쓴다 */
  const FULL = new Map('53123 오스틴 딘/Austin Dean|53375 아리엘 후라도/Ariel Jurado|54400 르윈 디아즈/Lewin Diaz|54529 빅터 레이예스/Victor Reyes|54640 제임스 네일/James Naile|54843 시라카와 케이쇼/Keisho Shirakawa|54944 맷 데이비슨/Matt Davidson|55130 앤더스 톨허스트/Anders Tolhurst|55633 아담 올러/Adam Oller|56002 데이비스 대니엘/Davis Daniel|56034 샘 힐리어드/Sam Hilliard|56168 존 케네디/John Kennedy|56212 타카다 타쿠토/Takuto Takada|56305 케스턴 히우라/Keston Hiura|56348 가나쿠보 유토/Yuto Kanakubo|56464 잭 오러클린/Jack O\'Loughlin|56503 이이무라 쇼타/Shota Iimura|56523 제레미 비슬리/Jeremy Beasley|56531 엘빈 로드리게스/Elvin Rodriguez|56626 해럴드 카스트로/Harold Castro|56719 왕옌청/Wang Yen-Cheng|56801 페드로 아빌라/Pedro Avila|56911 토다 나츠키/Natsuki Toda|69045 라울 알칸타라/Raul Alcantara|n1082 타일러 로클리어/Tyler Locklear|n1084 호세 수아레스/Jose Suarez|n1085 스펜서 비벤스/Spencer Bivens|n1138 마이클 로렌젠/Michael Lorenzen|n1141 루이스 소프/Lewis Thorpe|n1196 브라이언 마타/Bryan Mata|n1246 트리스탄 벡/Tristan Beck|n1284 리스 하인즈/Rece Hinds|n1310 라이언 리차드슨/Lyon Richardson|n1314 이와시타 다이키/Daiki Iwashita|n1415 에드워드 줄리엔/Edouard Julien|n1440 제이슨 알렉산더/Jason Alexander|n1475 스튜어트 페어차일드/Stuart Fairchild|n1497 트로이 왓슨/Troy Watson|n1498 제시 숄턴스/Jesse Scholtens'.split('|').map(x => { const i = x.indexOf(' '); return [x.slice(0, i), x.slice(i + 1).split('/')]; }));
  /* 흔히 쓰는 다른 표기 가운데 소리를 견주어서는 이을 수 없는 것. 성은 맨 뒤의 말이고, 앞에 있으면 * 를 붙인다 */
  const ALSO = new Map(`Matt Olson:맷 올센|Ozzie Albies:오지 알비에스|Zac Gallen:잭 갈렌|Brandon Pfaadt:브랜든 파드/브랜든 파트|Jackson Holliday:잭슨 할러데이/잭슨 할리데이|Samuel Basallo:사무엘 바살로|Adley Rutschman:애들리 러츠먼/애들리 루치먼|Garrett Crochet:개릿 크로셋|Pete Crow-Armstrong:피트 크로우_암스트롱|Kevin Gausman:케빈 고스먼|Elly De La Cruz:엘리 데_라_크루스/엘리 델라크루스|Tanner Bibee:태너 비비|Kyle Manzardo:카일 만자르도|Ezequiel Tovar:에세키엘 토바|Spencer Torkelson:스펜서 토르켈슨/스펜서 토켈슨|Kenley Jansen:켄리 얀센|Jack Flaherty:잭 플래어티|Jeremy Peña:제러미 페나|Vinnie Pasquantino:비니 파스쿠안티노|Jac Caglianone:잭 캐글리오니/잭 카글리아노네/잭 칼리아논/잭 캘리언|Nolan Schanuel:놀런 샤누엘|Tommy Edman:토미 현수 에드먼|Andy Pages:앤디 파제스/앤디 페이지스|Emmet Sheehan:에밋 시한/에밋 시헌|Jakob Marsee:제이컵 마르시|Max Meyer:맥스 메이어|Jacob Misiorowski:제이컵 미시오로우스키/제이컵 미지오로우스키/제이컵 미저로우스키|Brice Turang:브라이스 튜랑/브라이스 터랭|Jake Bauers:제이크 바우어스|Luke Keaschall:루크 키스칼|Marcus Semien:마커스 세미엔|Brett Baty:브렛 배티/브렛 바티|Nolan McLean:놀런 매클린/놀런 맥린|Sean Manaea:숀 마네아/숀 마나에아|Max Fried:맥스 프라이드|Cam Schlittler:캠 슐리틀|Paul Goldschmidt:폴 골드슈미츠|Ryan McMahon:라이언 맥마흔/라이언 맥마한|Kyle Schwarber:카일 슈바버/카일 슈워버|Zack Wheeler:잭 윌러|Jesús Luzardo:헤수스 러자르도|Alec Bohm:알렉 보옴|Paul Skenes:폴 스케네스|Brandon Lowe:브랜던 로우|Josh Lowe:조시 로우|Nathaniel Lowe:너새니얼 로우/네이트 로우|Spencer Horwitz:스펜서 호르위츠/스펜서 호로위츠|Xander Bogaerts:산더르 보하르츠|Walker Buehler:워커 뷰엘러|Ramón Laureano:라몬 라우레아노|Cal Raleigh:칼 랄리|Brendan Donovan:브렌던 도노반|Willy Adames:윌리 아담스|Marcelo Mayer:마르셀로 마이어|JJ Wetherholt:JJ 웨더홀|Nolan Gorman:놀런 고르먼/놀런 고만|Shane McClanahan:셰인 매클라나한|Jacob deGrom:제이컵 드그롬|Nathan Eovaldi:네이선 이오발디/네이선 에오발디|Josh Jung:조시 정/조시 융|Jack Leiter:잭 레이터|Joc Pederson:작 페더슨/작 피더슨|Bo Bichette:보 비쳇/보 비셋|Corbin Carroll:코빈 캐롤|Francisco Lindor:프란시스코 린도어|Max Scherzer:맥스 슈저|Alejandro Kirk:알레한드로 키르크|Jameson Taillon:제임슨 테일런|Andrés Giménez:안드레스 지메네스|Zack Littell:잭 리틀|Luis Robert Jr.:루이스 로베르트|Luis Castillo:루이스 카스틸로|Lucas Erceg:루커스 에르세그|Nick Kurtz:닉 쿠르츠|Jackson Jobe:잭슨 잡|Hao-Yu Lee:하오위 리|Kai-Wei Teng:카이웨이 덩|Ha-Seong Kim:하성 킴|Hyeseong Kim:혜성 킴|Jung Hoo Lee:정후 리|Jack O'Loughlin:잭 오로린/잭 오로클린/잭 오로플린|Edouard Julien:에두아르 줄리앙/에두아르 쥘리앵|Wang Yen-Cheng:왕얀청/왕옌쳉|Natsuki Toda:*도다 나쓰키|Takuto Takada:*다카다 다쿠토|Yuto Kanakubo:*카나쿠보 유토|Keisho Shirakawa:*시라카와 게이쇼|Keston Hiura:케스턴 휴라|Anders Tolhurst:앤더스 톨러스트|Jesse Scholtens:제시 숄튼스/제시 스콜텐스`.split('|').map(x => { const [k, v] = x.split(':'); return [k, v.split('/')]; }));
  /* 한 이름을 여러 가지로 적는 것: 성이 같을 때 이 가운데 하나면 같은 사람으로 본다 */
  const GIV = new Map(); '개릿 게릿 개럿 게럿 가렛 게렛 개렛 게리트|재런 자렌 제런 자런|요르단 요단|이사악 아이작 이삭|살바도르 살비|세이비어 재비어 자비에르 하비에르|유리 에우리|숀 션|엘리엇 헬리엇 엘리오트 헬리오트|메이신 마신|재러드 자레드 제러드 재레드|에우헤니오 유제니오 에우제니오|호안 요안 조안 요한|조나탄 조너선 조나단 조나선|매슈 맷|돌턴 달튼 달턴 돌튼|브렌던 브렌단 브랜든 브랜던|헤랄도 제랄도 헤라르도|이언 이안|크리스천 크리스티안 크리스찬|제이컵 제이콥|앤서니 안소니 앤소니|사무엘 새뮤얼 새뮤엘|오지 아지|프람베르 프람버 프램버|주니오르 주니어'.split('|').forEach((g, i) => g.split(' ').forEach(x => GIV.set(x, i)));
  /* 전에 뛴 우리 구단: '두산 알칸타라', 'NC 페디' 는 그 선수의 예전 사진이다 */
  const PAST = new Map(Object.entries({ 69045: 'KT OB', 54944: 'NC', 53375: 'WO', 54843: 'SK OB', 'Erick Fedde': 'NC', 'Kyle Hart': 'NC', 'Drew Anderson': 'SK', 'Brooks Raley': 'LT', 'Merrill Kelly': 'SK', 'Albert Suárez': 'SS', 'Robert Stock': 'OB' }).map(([k, v]) => [k, v.split(' ')]));
  const mine = (p, C) => C.has(p.t) || (PAST.get(String(p.id)) || PAST.get(p.en) || []).some(t => C.has(t));
  const JR = /^(주니어|jr|sr|ii|iii|iv)$/, NC = new WeakMap();
  /* 낱글자로 풀기. 위트·윗, 블레이크·블레익, 필리프·필립은 같은 글자가 되게 받침으로 모은다 */
  const jamo = s => s.normalize('NFD').replace(/([\u1161-\u1175])([\u110f-\u1111])\u1173/g, (_, v, c) => v + { '\u110f': '\u11a8', '\u1110': '\u11ba', '\u1111': '\u11b8' }[c]);
  /* 어떤 낱글자가 들었는지 세 수에 담는다. 한쪽에만 있는 낱글자의 수(lack)는 두 이름이 적어도 그만큼 다르다는 뜻이라, 견주기 전에 거르는 데 쓴다 */
  const mask = s => { const m = [0, 0, 0]; for (const c of s) { const n = c.charCodeAt(0); if (n < 0x1113) m[0] |= 1 << n - 0x1100; else if (n < 0x1176) m[1] |= 1 << n - 0x1161; else m[2] |= 1 << n - 0x11a8; } return m; };
  const bits = v => { let n = 0; for (; v; v &= v - 1) n++; return n; }, lack = (a, b) => bits(a[0] & ~b[0]) + bits(a[1] & ~b[1]) + bits(a[2] & ~b[2]);
  /* 영어 머리글자로 된 이름은 한글로도 적는다: CJ·씨제이 */
  const LET = { a: '에이', b: '비', c: '씨', d: '디', j: '제이', k: '케이', l: '엘', m: '엠', p: '피', r: '알', t: '티' }, spell = s => s.replace(/(^|[^a-z])([abcdjklmprt])[. ]?([abcdjklmprt])\.?(?= ?[가-힣])/g, (_, h, a, b) => h + LET[a] + LET[b]);
  /* 선수 한 명의 이름들.
     full 온 이름(성과 이름의 차례를 바꾼 것, '주니어'를 뺀 것까지) [글자, 다듬은 글자, 띄어쓰기까지 볼 때의 꼴]
     two  두 글자뿐인 우리 이름 [글자, 꼴]
     han  한글 온 이름의 낱글자 {q, l: 이름 쪽 낱글자의 수, back: 성을 먼저 적은 것, tail: 성의 낱글자, sur: 성, m: 거르개}
     last 성(우리 리그 외국인 선수는 등록된 이름), first 성이 아닌 쪽, eng 영어 성, ini 영어 이름의 첫 글자, any 온 이름을 모르는 외국인 선수(새로 온 가상의 선수) */
  const names = p => {
    const key = `${p.id}|${p.n}|${p.fn || ''}|${p.en || ''}`, o0 = NC.get(p); if (o0 && o0.key === key) return o0;
    const z = FULL.get(String(p.id)), k = z && z[0].includes(p.n) ? z : [], fn = p.fn || k[0], en = p.en || k[1], n = flat(p.n), own = !fn && !p.fr, F = new Map(), H = new Map(), first = [], last = own ? [] : [soft(n)];
    /* 세 글자 이름은 김도영·김 도영·김 도 영 으로 적는다. '김도 영' 은 아니다(최정 원본 속의 최정원) */
    const one = q => { const w = soft(q); F.set(q, w.length === 3 ? new RegExp(`${w}|(?:^|[^가-힣])${w[0]} (?:${w[1]} ${w[2]}|${w[1]}${w[2]})`) : null); };
    const add = (x, sur, giv) => {
      const w = norm(x).split(' '); if (w.length < 2) { if (KO.test(w[0]) && w[0].length > 2) one(w[0]); return; }
      for (const u of [w, w.filter((y, i) => !i || !JR.test(y))]) for (const i of [0, 1, u.length - 1]) {
        const v = u.slice(i).concat(u.slice(0, i)), q = v.join(''); if (!KO.test(q)) { F.set(q, null); continue; }
        /* 콜 영, 팀 힐 처럼 짧은 이름은 낱말로 서 있을 때만: 이재영 콜업, 대표팀 힐리어드 */
        F.set(q, sur.length < 2 || q.length < 4 ? new RegExp(`(^|[^가-힣])${v.map(soft).join(' ?')}[이가은는의을를과와님]?(?![가-힣])`) : null);
        if (i < 2) { const r = v.map(y => jamo(soft(y))).join(''); H.set(r, { q: r, l: jamo(soft(q.replace(sur, ''))).length, back: i, tail: jamo(soft(sur)), sur: soft(sur), m: mask(r) }); }
      }
      for (const y of giv) if (KO.test(y) && !first.includes(soft(y))) first.push(soft(y));
    };
    const given = x => { const w = norm(x).split(' '), i = w.findIndex(y => soft(y) === soft(n)); return i > 0 ? w.slice(0, i) : []; };
    if (fn) { add(fn, n, given(fn)); const s = spell(norm(fn)); if (s !== norm(fn)) add(s, n, given(s)); }
    for (const x of ALSO.get(en) || []) { const w = x.split(' '), i = w.findIndex(y => y[0] === '*'), s = (i < 0 ? w[w.length - 1] : w[i].slice(1)).replace(/_/g, ' '), y = spell(norm(x.replace(/[*_]/g, ' '))); if (w.length > 1) add(y, flat(s), i < 0 ? w.slice(0, -1) : []); if (!last.includes(soft(s))) last.push(soft(s)); }
    const e = en ? norm(en).split(' ').filter((y, i) => !i || !JR.test(y)) : []; if (en) add(en, '', []);
    if (own && n.length > 2) one(n);
    const w = soft(n), o = {
      key, raw: n, last, first, any: !fn && p.fr, tail: jamo(w), full: [...F].map(([q, r]) => [q, soft(q), r]), han: [...H.values()], jr: /주니어/.test(fn || '') || /\bjr\b/i.test(en || ''),
      eng: e.length > 1 ? [...new Set([e.slice(1).join(''), e[e.length - 1]])] : [], ini: e.length > 1 ? e[0][0] : '',
      two: own && w.length === 2 ? [w, new RegExp(`(^|[^가-힣])${w}([이의을과님]|은(?= ))?(?![가-힣]| [가-힣](?![가-힣]))|(^|[^가-힣 ] ?|[가-힣]{2} )${w[0]} ${w[1]}(?![가-힣]| [가-힣](?![가-힣]))`)] : null
    };
    NC.set(p, o); return o;
  };
  /* 선수들 전체에서: first 외국 선수의 이름(성이 아닌 쪽), last 성, han 한글 온 이름을 길이로 나눈 것,
     risk 선수 이름 속에 들어 있는 구단 이름(페레스 속의 레즈), keep 이름이 아닌 말이 들어 있는 선수 이름(콘포토 속의 포토) */
  const KN = new WeakMap(), kin = a => {
    let o = KN.get(a); if (o) return o; const first = new Set(), last = new Set(), han = new Map(), W = new Set(), N = new RegExp(NOISE, 'g');
    for (const p of a) { const m = names(p); m.first.forEach(x => first.add(x)); m.last.forEach(x => last.add(x)); for (const h of m.han) { const l = h.q.length; if (!han.has(l)) han.set(l, []); han.get(l).push([p, h]); } for (const x of soft(norm(p.fn || p.n)).split(' ').concat(m.last)) W.add(x); }
    const w = [...W], keep = new Set(w.filter(x => x.length > 1 && x.replace(N, '') !== x));
    o = { first, last, han, keep, noise: new RegExp([...[...keep].sort((x, y) => y.length - x.length), NOISE].join('|'), 'g'), risk: new Set(clubs().ko.filter(c => ['레스', '레이스', '위스'].includes(c) || w.some(x => x !== c && x.includes(c)))) }; KN.set(a, o); return o;
  };

  /* ---------- 견주기 ---------- */
  /* 두 이름의 다른 정도. 받침은 1, 모음은 가까운 소리끼리 1(아쿠나·아쿠냐) 먼 소리는 2.5(타일러·테일러), 첫소리는 비슷한 소리끼리만 1 이고 나머지는 3(톰슨·존슨). k 를 넘으면 그만 센다 */
  const VW = new Map(Object.entries({ ㅣㅢㅟ: [0, 0], ㅔㅖㅚㅞ: [1, .3], ㅐㅒㅙ: [1.6, .5], ㅏㅑㅘ: [3, 1.2], ㅓㅕㅝ: [2, 2], ㅗㅛ: [1.3, 3], ㅜㅠ: [.3, 3], ㅡ: [.4, 2] }).flatMap(([k, v]) => [...k].map(c => [String.fromCharCode(c.charCodeAt(0) - 0x314f + 0x1161), v])));
  const far = (a, b) => { const x = VW.get(a), y = VW.get(b); return !x !== !y || x && Math.hypot(x[0] - y[0], x[1] - y[1]) > 1.85 ? 2.5 : 1; };
  const HEAD = c => c < '\u1113', GR = { ᄀ: 1, ᄁ: 1, ᄏ: 1, ᄃ: 2, ᄄ: 2, ᄐ: 2, ᄇ: 3, ᄈ: 3, ᄑ: 3, ᄉ: 4, ᄊ: 4, ᄌ: 4, ᄍ: 4, ᄎ: 4, ᄋ: 5, ᄅ: 5 }, swap = (a, b) => a === b ? 0 : HEAD(a) !== HEAD(b) ? 2 : HEAD(a) && !(GR[a] && GR[a] === GR[b]) ? 3 : far(a, b), drop = c => HEAD(c) && c !== 'ᄋ' ? 2 : 1;
  const gap = (a, b, k) => { if (Math.abs(a.length - b.length) > k) return 99; let p = [0]; for (const c of b) p.push(p[p.length - 1] + drop(c)); for (let i = 1; i <= a.length; i++) { const q = [p[0] + drop(a[i - 1])]; let m = q[0]; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + drop(a[i - 1]), q[j - 1] + drop(b[j - 1]), p[j - 1] + swap(a[i - 1], b[j - 1])); if (q[j] < m) m = q[j]; } if (m > k) return 99; p = q; } return p[b.length]; };
  /* 성 앞에 와도 다른 사람의 이름일 수 없는 말: 역투하는, 마운드에서, 40번, 2026년, 복귀한. 한 글자는 거의 이름이고(멜, 잭) 이름이 아닌 것만 ONE 에 적었다 */
  const PRE = /^우리$|[는은을를의와과]$|에서$|\d[가-힣]{1,3}$|[가-힣]{2}[한된]$|[가-힣][하였았었이치잡웃뛰]던$/, ONE = '첫승새전현위및더내또올총약각한두세그이저본앞뒤옆밖속중후대점회등외홈', JO = /^(이|가|은|는|의|을|를|과|와|도|에게|한테|까지|부터|님|씨|형|옹|좌)(?![가-힣])/;
  /* t 안에 낱말로 서 있는 성 q. 조사가 붙어도 된다(네일이, 네일의). pre: 바로 앞에 적힌 다른 이름, tail: 바로 뒤의 우리말. glue 이면 앞에 이름이 붙어 있어도 된다(제임스네일) */
  const word = (t, q, K, glue) => {
    for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + 1)) {
      const end = t.slice(i + q.length); let b = i; while (b && ko(t[b - 1])) b--; if (ko(end[0] || '') && !(q.length > 1 && JO.test(end)) || b < i && !(glue && i - b > 1)) continue;
      const m = b < i ? null : /(\|?)([가-힣\d]+) $/.exec(t.slice(0, i)), w = m && !(m[1] && m[2].length < 2) ? m[2] : '';
      return { pre: b < i ? t.slice(b, i) : w && ko(w[w.length - 1]) && !PRE.test(w) && (w.length > 1 || K.first.has(w) || !ONE.includes(w)) ? w : '', tail: (/^ ([가-힣]+)/.exec(end) || [])[1] };
    }
    return null;
  };
  /* 구단·도시·이름이 아닌 말을 지운 글. 선수 이름 속에 들어 있는 구단 이름은 따로 떨어져 있을 때만 지운다 */
  const bare = (s, K) => { const one = c => { s = s.split(' ').map(x => x === c ? '|' : x).join(' '); }; for (const c of clubs().ko) if (K.risk.has(c)) one(c); else s = cut(s, c); clubs().city.forEach(one); return s.replace(K.noise, x => K.keep.has(x) ? x : '|'); };
  /* 한글로 적는 법이 조금 다른 온 이름: 로널드 아쿠나, 코빈 캐롤, 무키 배츠. [선수, 적힌 글자, 다른 정도] */
  const near = (t, K) => {
    let best = 99, r = [];
    for (const run of spell(t).match(/[가-힣]+(?: [가-힣]+)*/g) || []) {
      const w = run.split(' '), J = w.map(jamo);
      for (let i = 0; i < w.length; i++) for (let n = w.length > 1 ? 2 : 1; n < 5 && i + n <= w.length; n++) {
        const x = w.slice(i, i + n).join(''), j = J.slice(i, i + n).join(''), z = w[i + n - 1]; if (j.length < 6 || K.last.has(x)) continue; const mj = mask(j);
        for (let l = j.length - 3; l <= j.length + 3; l++) for (const [p, h] of K.han.get(l) || []) {
          if (h.back && n < 2 || lack(mj, h.m) > 3 || lack(h.m, mj) > 3) continue; const e = j.endsWith(h.tail);
          /* 짧은 이름은 성과 이름 가운데 한쪽이 꼭 같을 때만 다른 쪽이 조금 달라도 된다 */
          const k = j.length < 9 ? +(n > 1 && (e ? h.sur.length > 1 || h.l > 4 : h.sur.length > 1 && j.startsWith(h.q.slice(0, h.l)))) : l < 12 ? (h.l > 4 && e ? 2 : 1) : l < 18 ? 2 : 3, g = gap(j, h.q, k);
          if (g > k || g > best || g > 1 && n > 1 && !h.back && K.last.has(z) && !h.sur.endsWith(z)) continue; if (g < best) { best = g; r = []; } r.push([p, x, g]);
        }
      }
    }
    return r;
  };
  /* 성은 같고 이름의 앞머리가 같은 사람: 크리스티안·크리스천 옐리치, 마이클·마이켈 가르시아 */
  const akin = (w, L) => L.reduce((m, f) => { if (w === f || GIV.has(w) && GIV.get(w) === GIV.get(f)) return 0; let c = 0; while (c < w.length && c < f.length && w[c] === f[c]) c++; const g = gap(jamo(w), jamo(f), 2); return Math.min(m, w.length > 1 && f.length > 1 && (c > 1 || c && g < 3) ? Math.min(g, 9) : 99); }, 99);
  /* 글에 적힌 이름들. 더 긴 이름 속에 든 것(이정훈 속의 이정)은 빼고, 서로 다른 사람이 둘 이상이면 two 를 붙인다 */
  const gather = (L, y) => {
    const W = new Map(), r = []; for (const [p, w] of L) { if (!W.has(w)) W.set(w, []); W.get(w).push(p); }
    const y0 = y; for (const w of [...W.keys()].sort((a, b) => b.length - a.length || y0.indexOf(a) - y0.indexOf(b))) { if (r.length && !y.includes(w)) continue; y = cut(y, w); const s = W.get(w); if (r.length && !s.some(p => r.includes(p))) r.two = true; for (const p of s) if (!r.includes(p)) r.push(p); if (!r.name) r.name = w; }
    return r;
  };
  /* 성이 같은 이름난 옛 선수 */
  const GONE = /^(이치로|히데키|가즈히로|카즈히로)/;
  /* 우리 성: 이 글자로 시작하는 짧은 낱말은 게임에 없는 우리 선수의 이름일 수 있다 */
  const KSUR = '김이박최정강조윤장임한오서신권황안송전홍유류고문양손배백허남심노하곽성차주우구민진나지엄변채원천방공현함여추도석선설마길표명기반라왕금옥육인맹제모탁국어은편용봉사부가복태목형피두감음빈동온호범좌팽승간견당';
  /* 흔한 낱말이기도 한 성은 구단까지 적혀 있을 때만 받는다: story, stock, 인스타 스토리 */
  const PLAIN = new Set('봄 스토리 black brown gray green king hill may rice bell story stock call burns butler baker hurt house hart jump junk lord marsh mead miles painter cease crews france fry fried festa rave ray rocker rushing sale singer springs steer straw tong walls ward weathers weaver wells wood young early elder hall'.split(' '));

  /* 파일 이름 file(폴더까지 적힌 이름 path)에 적힌 선수를 a 에서 찾는다. 돌려주는 것: 가장 알맞은 선수부터.
     여럿이면 끝내 가리지 못한 것이고, two 가 붙어 있으면 서로 다른 선수가 둘 이상 적힌 것이다 */
  Who.match = (file, a, path = file) => {
    const raw = String(file), z = flat(raw), zs = soft(z), s = soft(norm(raw)), K = kin(a), t = bare(raw.normalize('NFC').split(PAUSE).map(x => soft(norm(x))).filter(Boolean).join(' | '), K);
    const id = n => { const p = a.find(x => String(x.id).replace(/\D/g, '') === n); return p ? [p] : []; }, num = /^m?(\d{5,7})$/.exec(z); if (num) { const r = id(num[1]); if (r.length) return r; }
    const L = [], same = new Set(); let r, kind = 3;
    /* 온 이름 */
    const job = w => new RegExp(`${[...w].join(' ?')} ?${JOB}`).test(soft(raw.normalize('NFC')));
    for (const p of a) { const m = names(p); for (const [q, w, rx] of m.full) if (zs.includes(w) && (!rx || rx.test(s) || rx.test(t)) && !(KO.test(w) && job(w))) { L.push([p, w]); if (z.includes(q)) same.add(p); } if (m.two && m.two[1].test(t) && !job(m.two[0])) { L.push([p, m.two[0]]); same.add(p); } }
    if (!L.length) { kind = 2; for (const [p, x] of near(t, K)) L.push([p, x]); }
    /* 성만 적힌 외국 선수. 앞에 다른 이름이 있거나(파빈 스미스), 뒤에 성이 따로 있으면(라이언 와이스) 다른 사람이다 */
    if (!L.length) {
      const C = told(path, '~'), A = [], rest = t.replace(/\d+번?|\|/g, ' ').split(' ').filter(x => !EN.has(x) && !clubs().en.has(x)).join(''); kind = 1;
      for (const p of a) { const m = names(p); for (const q of m.last) {
        const h = word(t, q, K, m.any); if (!h) continue; if (h.pre && !m.any) { const g = akin(h.pre, m.first); if (g < 99) A.push([p, flat(q), g]); continue; }
        if (!m.any && h.tail && (K.last.has(h.tail) || GONE.test(h.tail) || K.first.has(q) && !(kbo(p.t) && C.has(p.t)))) continue;
        if ((q.length < 2 && rest !== q || PLAIN.has(q)) && !C.has(p.t)) continue; L.push([p, flat(q)]); if (z.includes(m.raw)) same.add(p);
      } }
      if (!L.length && A.length) { const n = Math.min(...A.map(x => x[2])); kind = 2; for (const x of A) if (x[2] === n) L.push(x); }
    }
    /* 이름이라고는 한 낱말뿐인 글: 띄어 적거나(네 일) 조금 다르게 적은 성(아쿠나, 트라웃), 영어로 적은 성(ohtani, a_judge) */
    if (!L.length) {
      const w = t.replace(/[\d|]+/g, ' ').trim().split(/ +/).filter(x => !clubs().en.has(x) && !JR.test(x)), x = w.join(''), C = told(path, '~'); kind = 1;
      if (KO.test(x) && x.length > 1) { let b = 99; const u = K.first.has(x) || w.length > 1 ? -1 : x.length < 3 ? 0 : 1; for (const p of a) for (const q of names(p).last) { if (q.length < 2 || PLAIN.has(q) && !mine(p, C)) continue; const j = jamo(x), k = q === x ? 0 : u < 1 ? u : mine(p, C) || j.length > 11 ? 2 : x.length > 3 || j.length > 4 && !KSUR.includes(x[0]) ? 1 : 0, g = k < 0 ? 99 : gap(j, jamo(q), k); if (g > k || g > b) continue; if (g < b) { b = g; L.length = 0; } L.push([p, x]); } }
      else if (/^[a-z ]+$/.test(w.join(' '))) { const v = w.filter(x => !EN.has(x)), y = v.join(''); if (y.length > 1) for (const p of a) { const m = names(p); for (const q of m.eng) if (y === q ? !PLAIN.has(q) || mine(p, C) : y === m.ini + q) { L.push([p, y]); same.add(p); } } }
    }
    r = gather(L, zs);
    if (r.two) { const q = L.filter(x => !new RegExp([...x[1]].join(' ?') + FOE).test(s)); if (q.length && q.length < L.length) r = gather(q, zs); }
    /* 온 이름 하나와 우리 리그 외국인 선수의 이름: 네일과 하이파이브하는 김도영 */
    if (kind > 2 && r.length && !r.two) { const y = cut(t, r.name); if (a.some(p => p.fr && kbo(p.t) && !r.includes(p) && names(p).last.some(q => { const h = q.length > 1 && !r.name.includes(q) && word(y, q, K); return h && !h.pre && !new RegExp(q + FOE).test(s); }))) r.two = true; }
    if (!r.length) {
      /* 선수 번호가 든 이름: 52605 (1), kbo_52605, 660271_headshot. 다섯 자리는 사진기가 매긴 번호일 수도 있어 다른 말이 없을 때만 */
      const y = norm(raw), m = /(?:^|\D)([4-9]\d{4,5})(?:\D|$)/.exec(y), q = m && (m[1].length > 5 || (y.match(/[a-z가-힣]+/g) || []).every(x => NUM.has(x) || clubs().en.has(x) || clubs().ko.includes(x))) ? id(m[1]) : []; if (q.length) return q;
      /* 파일 이름에 아무 말도 없으면 폴더의 이름으로: 김도영/1.jpg */
      const v = String(path).split(/[/\\]/), up = v[v.length - 2]; return up && flat(up).replace(/\d/g, '').length > 1 && !(t.match(/[a-z가-힣]{2,}|[가-힣]/g) || []).some(x => !EN.has(x) && !clubs().en.has(x)) ? Who.match(up, a, v.slice(0, -1).join('/')) : [];
    }
    if (r.two) return r;
    const C = told(path, r.name), B = kind < 3 ? lead(s, r.name, K) : null;
    /* 온 이름은 메이저리그에 있지만 글에는 우리 구단이 적혀 있으면, 그 구단에 있는 같은 성의 외국인 선수 */
    if (C.size && !r.some(p => C.has(p.t))) { const l = new Set(r.map(p => soft(flat(p.n)))), q = a.filter(x => x.fr && C.has(x.t) && names(x).last.some(y => l.has(y))); if (q.length) r = q; }
    /* 성만 적혀 있고 우리 구단이 함께 적혀 있는데 그 구단에 그런 선수가 없으면 지금은 떠난 선수다: KT 로하스, 두산 어빈 */
    if (kind < 2 && (B && !r.some(p => mine(p, B)) || C.size && [...C].every(kbo) && !r.some(p => kbo(p.t) || mine(p, C)))) return [];
    if (r.length > 1) {
      const n = soft(norm(raw.replace(/\(\d\)|copy[ _-]*\d+|\d{2,4}([ ._-])\d{1,2}\1\d{1,2}/g, ' '))).replace(new RegExp([...r.name].join(' ?'), 'g'), '|'), y = norm(path), J = /주니어|\bjr\b/.test(s);
      const sc = p => (mine(p, C) ? 4 : 0) + (p.by && new RegExp(`(^|\\D)${p.by}(?=\\D|$|\\d{4}(?:\\D|$))`).test(y) ? 3 : 0) + (same.has(p) ? 2.5 : 0) + (p.no != null && new RegExp(`(^|\\D)${p.no}(?!\\d| ?${STAT})`).test(n) ? 2 : 0) + (J && names(p).jr ? 1.5 : 0), b = r.map(p => [sc(p), p]), m = Math.max(...b.map(x => x[0]));
      /* 끝내 가리지 못하면 우리 리그 선수부터, 그다음은 능력치가 높은 선수부터(구원 투수는 조금 뒤로) */
      const w = p => (kbo(p.t) ? 200 : 0) + (p.ov || 0) - (p.ps && p.ps[0] === 'RP' ? 20 : 0); r = b.filter(x => x[0] === m).map(x => x[1]).sort((x, y) => w(y) - w(x));
      if (r.some(p => soft(p.n) !== soft(r[0].n))) r.two = true;
    }
    return r;
  };

  /* ---------- 찾기 칸 ---------- */
  /* 적은 글이 이름(온 이름, 영어 이름)에 들어 있는지 */
  Who.has = (p, text) => { const q = soft(flat(text)), m = names(p); return !!q && (soft(m.raw).includes(q) || m.full.some(x => x[1].includes(q))); };
  /* 적은 글이 이름·별명·연고지에 들어 있는 구단들: 기아, 엘지, 쓱, 광주 */
  Who.teams = text => { const q = soft(flat(text)), o = new Set(); if (q) { for (const [c, id] of clubs()) if (c.includes(q)) for (const x of id) o.add(x); for (const [id, t] of Object.entries(FC.TEAMS)) if (t.city && soft(flat(t.city)).includes(q)) o.add(id); } return o; };
  /* 이름에 적은 글이 들어 있는 선수들. 아무도 없으면 구단과 함께 적은 이름(기아 김도영), 영어 첫 글자와 성(A.Judge), 적는 법이 조금 다른 이름(아쿠나 → 아쿠냐)의 차례로 찾는다. or 는 이름 말고도 받아 줄 조건 */
  Who.find = (a, text, or) => {
    let r = a.filter(p => Who.has(p, text) || or && or(p)); const q = soft(flat(text)); if (r.length || q.length < 2) return r;
    const C = new Set(), y = soft(norm(text)).split(' ').map(x => { const h = clubs().find(([c]) => x === c || ko(c[0]) && x.startsWith(c)); if (!h) return x; h[1].forEach(i => C.add(i)); return x.slice(h[0].length); }).join('');
    if (C.size && y) { r = a.filter(p => C.has(p.t) && Who.has(p, y)); if (r.length) return r; }
    if (/^[a-z]{3,}$/.test(q)) return a.filter(p => { const m = names(p); return m.eng.some(x => (m.ini + x).startsWith(q)); });
    if (!KO.test(q) || q.length < 3) return r; const j = jamo(q), k = j.length < 12 ? 1 : j.length < 18 ? 2 : 3;
    const g = p => { const m = names(p); return Math.min(...[m.tail, ...m.first.map(jamo), ...m.han.map(x => x.q)].map(x => gap(j, x, k))); }, b = a.map(p => [g(p), p]), n = Math.min(...b.map(x => x[0])); return n > k ? [] : b.filter(x => x[0] === n).map(x => x[1]);
  };
})(typeof window !== 'undefined' ? window : globalThis);
