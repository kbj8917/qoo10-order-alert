"""시즌 기록 + 로스터 메타데이터 → 게임용 능력치(1~20) → js/data-players.js

사용법: python3 -I build_players.py <stats.pkl> <roster_2027.txt> <출력 js>
능력치 ↔ 기록 변환식은 js/ratings.js 와 같은 상수를 쓴다(역변환 관계).
"""
import sys, math, pickle, random, re, json, collections

STATS, ROSTER, OUT = sys.argv[1:4]
S = pickle.load(open(STATS, 'rb'))
W = {2026: 1.0, 2025: .6, 2024: .35, 2023: .2}
PF_HR = dict(HT=1.04, OB=.72, KT=.98, SS=1.48, LG=.74, SK=1.42, LT=.82, NC=1.15, HH=.92, WO=.86)

logit = lambda p: math.log(p / (1 - p))
clamp = lambda x, a, b: max(a, min(b, x))

# --- js/ratings.js 와 공유하는 상수 -----------------------------------------
LG = dict(K=.1944, BB=.0935, HBP=.0147, HRC=.0350, BIP=.3159, XB=.1897, T3=.0170)
KS = dict(con=.115, eye=.105, hit=.0208, gap=.075, kidx=.085, ctl=.100, mov=.050, pbip=.008)


def pow_from(hrc):
    x = math.log(hrc / LG['HRC'])
    return 10 + (x / .118 if x >= 0 else x / .24)


# 시즌별 리그 평균
LGY = {}
for y, o in S.items():
    c = collections.Counter()
    for v in o['bat'].values(): c.update(v)
    con = c['PA'] - c['SO'] - c['BB'] - c['HBP'] - c['SH']
    hits = c['H1'] + c['H2'] + c['H3']
    LGY[y] = dict(K=c['SO'] / c['PA'], BB=c['BB'] / c['PA'], HBP=c['HBP'] / c['PA'], HRC=c['HR'] / con, BIP=hits / (con - c['HR']), XB=c['H2'] / hits, T3=c['H3'] / hits)
    print(y, {k: round(v, 4) for k, v in LGY[y].items()})


def odds_norm(rate, y, k):
    """그 해 리그 평균 대비 로짓 차이를 2026 기준으로 옮긴다"""
    return logit(clamp(rate, .001, .999)) - logit(LGY[y][k]) + logit(LG[k])


names = collections.defaultdict(lambda: collections.defaultdict(dict))   # name -> code -> {year: team}
for y, o in S.items():
    for kind, m in (('B', o['mb']), ('P', o['mp'])):
        for code, v in m.items(): names[v[0]][code].setdefault(kind, {})[y] = v[1]

PCODE = {'직구': 'FF', '투심': 'SI', '싱커': 'SI', '커터': 'FC', '슬라이더': 'SL', '스위퍼': 'ST', '커브': 'CU', '체인지업': 'CH', '포크': 'FS', '스플리터': 'FS', '너클볼': 'KN'}


def rng_for(key):
    return random.Random('fc27:' + key)


def entry_year(code):
    d = {'5': 2020, '6': 2010, '7': 2000}.get(code[0])
    return d + int(code[1]) if d and code[1].isdigit() else None


def batter_attrs(code, meta, R):
    acc = collections.Counter(); wpa = 0
    x = dict(K=0, BB=0, HBP=0)
    hr = bip = xb = 0; nk = nc = nb = nh = 0
    games = []
    for y in W:
        v = S[y]['bat'].get(code)
        if not v or not v.get('PA'): continue
        w = W[y]; pa = v['PA']; g = v.get
        team = S[y]['mb'][code][1]
        con = pa - g('SO', 0) - g('BB', 0) - g('HBP', 0) - g('SH', 0)
        L = LGY[y]
        x['K'] += w * (g('SO', 0) - pa * L['K']); x['BB'] += w * (g('BB', 0) - pa * L['BB']); x['HBP'] += w * (g('HBP', 0) - pa * L['HBP'])
        nk += w * pa
        pf = (1 + PF_HR[team]) / 2
        hr += w * (g('HR', 0) / pf) / L['HRC']; nc += w * con
        h = g('H1', 0) + g('H2', 0) + g('H3', 0)
        bip += w * (h - (con - g('HR', 0)) * L['BIP']); nb += w * (con - g('HR', 0))
        xb += w * (g('H2', 0) - h * L['XB']); nh += w * h
        acc['SH'] += w * g('SH', 0); wpa += w * pa
        games.append((y, g('G', 0)))
    a = {}
    # 표본이 적을수록 '1.5군 평균'으로 회귀
    low = clamp(1 - nk / 350, 0, 1)
    pri = dict(K=LG['K'] + .042 * low, BB=LG['BB'] - .017 * low, HRC=LG['HRC'] * (1 - .52 * low), BIP=LG['BIP'] - .022 * low, XB=LG['XB'])
    k = (LG['K'] * nk + x['K'] + pri['K'] * 90) / (nk + 90)
    bb = (LG['BB'] * nk + x['BB'] + pri['BB'] * 130) / (nk + 130)
    hbp = (LG['HBP'] * nk + x['HBP'] + LG['HBP'] * 250) / (nk + 250)
    hrc = (hr * LG['HRC'] + pri['HRC'] * 110) / (nc + 110)
    b = (LG['BIP'] * nb + bip + pri['BIP'] * 420) / (nb + 420)
    xs = (LG['XB'] * nh + xb + pri['XB'] * 110) / (nh + 110)
    a['con'] = 10 - (logit(k) - logit(LG['K'])) / KS['con']
    a['eye'] = 10 + (logit(bb) - logit(LG['BB'])) / KS['eye']
    a['pow'] = pow_from(max(hrc, .003))
    a['hit'] = 10 + (logit(b) - logit(LG['BIP'])) / KS['hit']
    a['gap'] = 10 + (logit(xs) - logit(LG['XB'])) / KS['gap']
    a['hb'] = clamp(hbp / LG['HBP'], .4, 3)
    n = clamp(1 - nk / 200, .12, 1)
    for t in ('con', 'eye', 'pow', 'hit', 'gap'): a[t] += clamp(R.gauss(0, .75), -1.4, 1.4) * n
    best = max([g for y, g in games if y >= 2024] or [20])
    a['sta'] = clamp(7 + best / 144 * 11 + R.gauss(0, 1), 6, 19)
    a['bnt'] = clamp(8 + min(8, 260 * acc['SH'] / max(60, wpa)) + R.gauss(0, 1.2), 3, 19)
    return a, nk


def pitcher_attrs(code, meta, R, role):
    nk = nc = 0; K = BB = HR = 0; roles = []
    bipd = nb = 0
    for y in W:
        v = S[y]['pit'].get(code)
        if not v or not v.get('BF'): continue
        w = W[y]; g = v.get; bf = v['BF']; team = S[y]['mp'][code][1]; L = LGY[y]
        con = bf - g('SO', 0) - g('BB', 0) - g('HBP', 0) - g('SH', 0)
        K += w * (g('SO', 0) - bf * L['K']); BB += w * (g('BB', 0) - bf * L['BB']); nk += w * bf
        HR += w * g('HR', 0) / ((1 + PF_HR[team]) / 2) / L['HRC']; nc += w * con
        h = g('H1', 0) + g('H2', 0) + g('H3', 0)
        bipd += w * (h - (con - g('HR', 0)) * L['BIP']); nb += w * (con - g('HR', 0))
        roles.append((y, g('G', 0), g('GS', 0), g('OUTS', 0), g('NP', 0), g('SV', 0), g('HLD', 0)))
    low = clamp(1 - nk / 260, 0, 1)
    k = (LG['K'] * nk + K + (LG['K'] - .016 * low) * 110) / (nk + 110)
    bb = (LG['BB'] * nk + BB + (LG['BB'] + .016 * low) * 150) / (nk + 150)
    hrc = (HR * LG['HRC'] + LG['HRC'] * (1 + .10 * low) * 500) / (nc + 500)
    bip = (LG['BIP'] * nb + bipd + LG['BIP'] * 1300) / (nb + 1300)
    kidx = 10 + (logit(k) - logit(LG['K'])) / KS['kidx']
    ctl = 10 - (logit(bb) - logit(LG['BB'])) / KS['ctl']
    mov = 10 - math.log(hrc / LG['HRC']) / KS['mov'] - (logit(bip) - logit(LG['BIP'])) / .035
    # 구종
    rep, vel, vmax, rz, rx = {}, 0, 0, 5.7, -1
    for y in sorted(W):
        m = S[y]['mp'].get(code)
        if not m: continue
        _, _, rx_, rz_, vm, mix = m
        tot = sum(n for n, _ in mix.values())
        if tot < 25 and rep: continue
        rep = {}
        for n, (cnt, v) in mix.items():
            c = PCODE.get(n)
            if not c or cnt / tot < .035: continue
            o = rep.get(c, [0, 0]); o[1] = (o[1] * o[0] + v * cnt) / (o[0] + cnt); o[0] += cnt; rep[c] = o
        fb = [rep[c] for c in ('FF', 'SI') if c in rep] or list(rep.values())
        if fb: vel = sum(a * b for a, b in fb) / sum(a for a, b in fb)
        vmax, rz, rx = vm or vel + 4, rz_, rx_
    vr = 10 + (vel - 144.5) / 1.1
    X = (kidx - .20 * vr) / .80
    tot = sum(v[0] for v in rep.values()) or 1
    fbs = sum(rep[c][0] for c in ('FF', 'SI', 'FC') if c in rep) / tot
    d = clamp((fbs - .52) * 7 + R.gauss(0, .6), -2.6, 2.6)
    a = dict(stf=X + d, brk=X - d * .45 / .35, ctl=ctl, mov=mov, vel=vel, vmx=vmax)
    y6 = roles[0] if roles else (2026, 10, 0, 30, 0, 0, 0)
    main = max(roles, key=lambda r: r[3] * W[r[0]]) if roles else y6
    if role == 'SP':
        ips = main[3] / 3 / max(1, main[2]) if main[2] >= max(3, main[1] * .5) else 4.6
        a['sta'] = clamp(12 + (ips - 5.0) * 4 + R.gauss(0, .5), 10, 18.5)
    else:
        ppg = main[4] / max(1, main[1])
        a['sta'] = clamp(4 + (ppg - 14) * .16 + R.gauss(0, .5), 3, 12)
    if 'x' in meta: a['sta'] = meta['x']
    g_ = max([r[1] for r in roles if r[0] >= 2025] or [20])
    a['rec'] = clamp(8 + (g_ / 8 if role != 'SP' else 3) + R.gauss(0, 1), 6, 18)
    sv = max([r[5] for r in roles] or [0])
    a['_sv'] = sv
    q = {}
    for c, (n, v) in rep.items():
        base = a['stf'] if c in ('FF', 'SI', 'FC') else a['brk']
        q[c] = [round(100 * n / tot), round(v, 1), clamp(round(base + R.gauss(0, 1.1) + (n / tot - .25) * 5), 3, 20)]
    ang = 0 if rz >= 4.95 else (1 if rz >= 3.8 else 2)
    si = rep.get('SI', [0])[0] / tot
    a['gb'] = clamp(.44 + .13 * si + (.05 if ang else 0) + (mov - 10) * .006, .32, .62)
    return a, nk, q, ang, ('L' if rx > 0 else 'R')


FIELD = {'SS': (11, 12), 'CF': (12, 10), '2B': (11, 10), '3B': (10, 12), 'C': (10, 11), 'RF': (10, 12), 'LF': (9, 9), '1B': (9, 9), 'DH': (6, 8)}
out = []; used = set(); cur = None; warn = []
for raw in open(ROSTER, encoding='utf-8'):
    line = raw.strip()
    if not line or line[0] == '#': continue
    if line[0] == '[': cur = line[1:-1]; continue
    tk = line.split()
    nm, code = (tk[0].split('@') + [None])[:2]
    no = None if tk[1] == '-' else int(tk[1])
    pos = tk[2].split(','); isP = pos[0] in ('SP', 'RP', 'CP')
    by = None if tk[3] == '-' else int(tk[3])
    opt = {}
    ct = None; flags = []; own = None; thr = bats = None
    for t in tk[4:]:
        if t in ('F', 'Q', 'M', 'R'): flags.append(t)
        elif t == 'TL': thr = 'L'
        elif t in ('BL', 'BR', 'BS'): bats = t[1]
        elif t.startswith('g='): own = t[2:]
        elif t[0] == 'c' and '/' in t: v = t[1:].split('/'); ct = [float(v[0]), int(v[1])]
        elif re.fullmatch(r'[stfaboPDx]\d+', t): opt[t[0]] = int(t[1:])
        else: warn.append(f'옵션? {nm} {t}')
    kind = 'P' if isP else 'B'
    real = code != 'R'
    if code in (None, '-'):
        cand = [c for c, k in names[nm].items() if kind in k]
        if len(cand) > 1:
            byteam = [c for c in cand if own in names[nm][c][kind].values() or cur in names[nm][c][kind].values()]
            recent = [c for c in (byteam or cand) if 2026 in names[nm][c][kind]]
            warn.append(f'동명이인 {cur} {nm} {cand} → {recent or byteam}')
            cand = recent[:1] or byteam[:1] or cand[:1]
        if cand: code = cand[0]
        else:
            warn.append(f'기록 없음 {cur} {nm}'); real = False; code = None
    key = code if real and code else f'{cur}{nm}'
    if key in used: warn.append(f'중복 {cur} {nm} {key}')
    used.add(key)
    R = rng_for(key)
    if by is None: e = entry_year(code) if code else 2026; by = e - 20
    p = dict(id=key if real else 'n' + str(1000 + len(out)), n=nm, t=cur, no=no, ps=pos, by=by, fl=''.join(flags), P=opt.get('P'), o=opt.get('o'), ct=ct, D=opt.get('D'), own=own)
    hist = []
    if isP:
        role = 'SP' if pos[0] == 'SP' else 'RP'
        if real:
            a, nk, rep, ang, hand = pitcher_attrs(code, opt, R, role)
        else:
            hand = thr or 'R'; ang = 0; nk = 0
            v = 143.5 + ((opt.get('o') or 50) - 50) * .22 + R.gauss(0, 1.6)
            a = dict(stf=10, brk=10, ctl=10, mov=10, vel=v, vmx=v + 4.5, sta=13.5 if role == 'SP' else 6, rec=11, gb=.44, _sv=0)
            rep = {'FF': [48, round(v, 1), 11], 'SL': [24, round(v - 13, 1), 10], 'CU': [14, round(v - 25, 1), 9], 'CH' if R.random() < .5 else 'FS': [14, round(v - 13.5, 1), 10]}
        age = 2027 - by
        a['men'] = clamp(10 + R.gauss(0, .8) + min(2.5, max(0, age - 25) * .25) + min(3, a.pop('_sv') * .09), 9, 19)
        a['hld'] = clamp(9.5 + R.gauss(0, 2) + (2 if hand == 'L' else 0) - (1.5 if ang == 2 else 0), 3, 18)
        a['fld'] = clamp(10 + R.gauss(0, 2), 4, 18)
        p['bt'] = 'R' if hand == 'R' else 'L'; p['th'] = hand; p['ang'] = ang; p['rep'] = rep
        keys = ['stf', 'brk', 'ctl', 'mov', 'sta', 'men', 'rec', 'hld', 'fld']
        p['a'] = [round(clamp(a[k], 1, 20), 1) for k in keys] + [round(a['vel'], 1), round(a['vmx']), round(a['gb'], 3)]
        if real:
            for y in sorted(W):
                v = S[y]['pit'].get(code)
                if v:
                    g = v.get; h = g('H1', 0) + g('H2', 0) + g('H3', 0) + g('HR', 0)
                    hist.append([y, S[y]['mp'][code][1], g('G', 0), g('GS', 0), g('W', 0), g('L', 0), g('SV', 0), g('HLD', 0), g('OUTS', 0), h, g('HR', 0), g('BB', 0), g('HBP', 0), g('SO', 0), g('R', 0), g('ER', 0)])
    else:
        if real:
            a, nk = batter_attrs(code, opt, R)
            ys = [y for y in S if code in S[y]['stand']]
            if not ys: warn.append(f'타석 정보 없음 {cur} {nm} {code}')
            st = S[max(ys)]['stand'][code] if ys else {'R': 1}
            tot = sum(st.values()); mn = min(st.get('L', 0), st.get('R', 0))
            hand = 'S' if mn > .12 * tot and tot > 60 else ('L' if st.get('L', 0) > st.get('R', 0) else 'R')
            hand = bats or hand
        else:
            hand = bats or 'R'; nk = 0
            a = dict(con=10, eye=10, pow=10, hit=10, gap=10, hb=1, sta=13, bnt=9)
        f0, a0 = FIELD[pos[0]]
        spd = opt.get('s', {'CF': 14, 'SS': 12, '2B': 11, '3B': 9, 'RF': 10, 'LF': 10, '1B': 6, 'C': 5, 'DH': 5}[pos[0]])
        a['spd'] = spd; a['stl'] = opt.get('t', clamp(spd - 4 + R.gauss(0, .8), 2, 18))
        a['fld'] = opt.get('f', f0); a['arm'] = opt.get('a', a0)
        if 'b' in opt: a['bnt'] = opt['b']
        age = 2027 - by
        a['men'] = clamp(10 + R.gauss(0, .8) + min(3.5, max(0, age - 25) * .3), 9, 19)
        p['bt'] = hand; p['th'] = thr or 'R'
        keys = ['con', 'hit', 'pow', 'gap', 'eye', 'spd', 'stl', 'fld', 'arm', 'bnt', 'men', 'sta']
        p['a'] = [round(clamp(a[k], 1, 20), 1) for k in keys] + [round(a['hb'], 2)]
        if real:
            for y in sorted(W):
                v = S[y]['bat'].get(code)
                if v and v.get('PA'):
                    g = v.get; h = g('H1', 0) + g('H2', 0) + g('H3', 0) + g('HR', 0)
                    hist.append([y, S[y]['mb'][code][1], g('G', 0), g('PA', 0), g('AB', 0), g('R', 0), h, g('H2', 0), g('H3', 0), g('HR', 0), g('RBI', 0), g('BB', 0), g('HBP', 0), g('SO', 0)])
    p['h'] = hist; p['nk'] = round(nk)
    out.append(p)

# 등번호 정리: 겹치거나 비어 있으면 남는 번호
for t in dict.fromkeys(p['t'] for p in out):
    seen = set(); R = rng_for('no' + t)
    ps = [p for p in out if p['t'] == t]
    for p in ps:
        if p['no'] is not None:
            if p['no'] in seen: warn.append(f"번호 중복 {t} {p['n']} {p['no']}"); p['no'] = None
            else: seen.add(p['no'])
    free = [n for n in range(1, 100) if n not in seen]; R.shuffle(free)
    for p in ps:
        if p['no'] is None: p['no'] = free.pop()

lines = []
for p in out:
    d = dict(id=p['id'], n=p['n'], t=p['t'], no=p['no'], ps='/'.join(p['ps']), by=p['by'], bt=p['bt'], th=p['th'], a=p['a'])
    for k in ('fl', 'P', 'o', 'ct', 'D', 'own', 'ang', 'rep', 'h'):
        if p.get(k): d[k] = p[k]
    d['nk'] = p['nk']
    lines.append(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('/* tools/build_players.py 가 만든 파일입니다. 직접 고치지 마세요.\n'
            '   2023~2026 기록: Hugging Face slothman3878/kbo_playbyplay (CC BY 4.0) 재집계 + 2027 로스터 메타데이터 */\n')
    f.write('window.FC_PLAYERS=[\n' + ',\n'.join(lines) + '\n];\n')
print('\n'.join(warn)); print(len(out), '명', collections.Counter(p['t'] for p in out))

# 로스터에 없는 2026 출장자 목록(검수용)
idx = {p['id'] for p in out}
miss = [(v[1], v[0], c, S[2026]['bat'].get(c, {}).get('PA', 0)) for c, v in S[2026]['mb'].items() if c not in idx] + [(v[1], v[0], c, S[2026]['pit'].get(c, {}).get('BF', 0)) for c, v in S[2026]['mp'].items() if c not in idx]
print('미등록 2026 출장자:', sorted(miss, key=lambda x: (x[0], -x[3])))
