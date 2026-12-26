"""메이저리그 30개 구단 선수의 실제 성적 → 게임용 능력치(1~20) → js/data-mlb.js

사용법: python3 -I tools/build_mlb.py <자료 폴더> [출력 js]
자료 폴더: nd/(Dugout Nightly 2026 시즌 표, CC BY 4.0), lah/(Lahman 2024~2025, CC BY-SA 3.0),
          b/bio.json·sel.json(Chadwick 명부와 Lahman 으로 만든 신상과 명단), sc/s2425.parquet(statcast 2024~2025, MIT)
능력치는 KBO 평균을 10으로 놓은 같은 눈금이다. 메이저리그 평균이 어디쯤인지(OFS)는 두 리그를 오간 선수들의 성적 변화를 보고 어림한 값이다.
"""
import sys, os, json, math, random, re, collections
import numpy as np, pandas as pd

D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[2] if len(sys.argv) > 2 else HERE + '/../js/data-mlb.js'
nd = lambda f: pd.read_csv(f'{D}/nd/{f}.csv')
logit = lambda p: math.log(p / (1 - p))
clamp = lambda x, a, b: max(a, min(b, x))
r1 = lambda x: round(x, 1)

LG = dict(K=.1944, BB=.0935, HBP=.0147, HRC=.0350, BIP=.3159, XB=.1897, T3=.0170)
KS = dict(con=.115, eye=.105, hit=.0208, gap=.075, kidx=.085, ctl=.100, mov=.050, pbip=.008)
OFS = dict(con=2.5, eye=.95, pow=3.3, gap=1.1, hit=-.2, kidx=5.6, ctl=2.9, mov=4.6, fld=2.5, arm=1.8)
W = {2026: 1.0, 2025: .55, 2024: .3}
AVGF = {'C': 10.8, '1B': 9.6, '2B': 11.4, '3B': 10.6, 'SS': 12.4, 'LF': 9.4, 'CF': 12.8, 'RF': 10.4, 'DH': 7}
ARM = {'SS': 12, 'CF': 10, '2B': 10, '3B': 12, 'C': 11, 'RF': 12, 'LF': 9, '1B': 9, 'DH': 8}
SPD = {'CF': 14.2, 'SS': 13, '2B': 12.4, '3B': 10, 'RF': 11.4, 'LF': 11.4, '1B': 7.4, 'C': 6.6, 'DH': 7.5}
IDS = {'AZ': 'ARI', 'KC': 'KCR', 'SD': 'SDP', 'SF': 'SFG', 'TB': 'TBR'}
LAHT = {'NYA': 'NYY', 'NYN': 'NYM', 'LAN': 'LAD', 'CHA': 'CWS', 'CHN': 'CHC', 'SLN': 'STL', 'SDN': 'SDP', 'SFN': 'SFG', 'KCA': 'KCR', 'TBA': 'TBR', 'WAS': 'WSH', 'ANA': 'LAA', 'OAK': 'ATH', 'FLO': 'MIA', 'ML4': 'MIL'}
sc = lambda v: v if v <= 16 else 16 + 4.5 * (1 - math.exp(-(v - 16) / 5))   # 위쪽은 완만하게 눌러 20을 넘지 않게 한다


def pow_from(hrc):
    x = math.log(hrc / LG['HRC']); return 10 + (x / .118 if x >= 0 else x / .24)


def rng_for(key): return random.Random('fc27m:' + str(key))


bio = json.load(open(f'{D}/b/bio.json')); sel = json.load(open(f'{D}/b/sel.json'))
FIX = {681320: dict(bt='L', th='L'), 687282: dict(bt='L', th='R'), 689818: dict(bt='R', th='R'), 800600: dict(bt='L', th='L'), 808825: dict(bt='L', th='L'), 694249: dict(bt='S', th='R')}
sel['LAD']['sp'][5] = 660271   # 투수 오타니
# 2027 시즌을 KBO 에서 뛰는 선수(수아레스 두산, 로렌젠 KT, 줄리엔 NC)를 빼고 2026년에 다음으로 많이 나온 선수를 넣는다
for T, k, a, b, o in [('ATH', 'rp', 660761, 688297, dict(en='Chris Roycroft', by=1997, h=203, w=104, bt='R', th='R', lah='roycrch01')), ('TOR', 'sp', 547179, 453286, dict(en='Max Scherzer', by=1984, h=190, w=94, bt='R', th='R', lah='scherma01')),
                      ('COL', 'b', 666397, 691182, dict(en='Adael Amador', by=2003, h=180, w=91, bt='S', th='R', lah='amadoad01'))]:
    sel[T][k].remove(a); sel[T][k].append(b); bio[str(b)] = o

# ---------- 이름, 등번호, 생김새 ----------
names = {}; cur = None; buf = []
for ln in open(HERE + '/mlb_names.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln[0] == '#': continue
    if ln[0] == '[': cur = ln[1:-1]; names[cur] = []; continue
    names[cur].append([x.strip() for x in ln.split(',')])
extra = {}
for ln in open(HERE + '/mlb_extra.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln[0] in '#[': continue
    for c in ln.split('|'):
        a = c.split(); o = dict(no=None if a[1] == '-' else int(a[1]))
        for x in a[2:]:
            if x[0] in 'WLTDA' and x[1:].isdigit(): o['look'] = x[0]; o['beard'] = int(x[1:]) / 10
            elif x == 'g': o['g'] = 1
            elif x[0] == 'h': o['head'] = x[1:]
            else: o[x[0]] = float(x[1:])
        extra[int(a[0])] = o

# ---------- 성적 표 ----------
B26, P26 = nd('batting').set_index('player_id'), nd('pitching').set_index('player_id')
bs, ps = nd('batting-splits'), nd('pitching-splits')
HB = bs[bs.split_type == 'bases'].groupby('player_id').hbp.sum(); HP = ps[ps.split_type == 'bases'].groupby('player_id').hbp.sum()
LB, LP = pd.read_csv(f'{D}/lah/Batting.csv'), pd.read_csv(f'{D}/lah/Pitching.csv')
LB, LP = LB[LB.yearID.isin([2024, 2025])], LP[LP.yearID.isin([2024, 2025])]
PEO = pd.read_csv(f'{D}/lah/People.csv', dtype=str, encoding='utf-8', encoding_errors='replace').set_index('playerID')


def bat_row(pid, y):
    if y == 2026:
        if pid not in B26.index: return None
        r = B26.loc[pid]; return dict(t=IDS.get(r.team, r.team), G=r.g, PA=r.pa, AB=r.ab, R=r.r, H=r.h, D=r.d2, T=r.d3, HR=r.hr, RBI=r.rbi, BB=r.bb, HBP=int(HB.get(pid, 0)), SO=r.so, SB=r.sb)
    q = LB[(LB.playerID == bio[str(pid)].get('lah')) & (LB.yearID == y)]
    if not len(q): return None
    s = q[['G', 'AB', 'R', 'H', '2B', '3B', 'HR', 'RBI', 'SB', 'BB', 'SO', 'HBP', 'SH', 'SF']].fillna(0).sum(); t = q.sort_values('stint').iloc[-1].teamID
    pa = s.AB + s.BB + s.HBP + s.SH + s.SF
    return None if pa < 1 else dict(t=LAHT.get(t, t), G=s.G, PA=pa, AB=s.AB, R=s.R, H=s.H, D=s['2B'], T=s['3B'], HR=s.HR, RBI=s.RBI, BB=s.BB, HBP=s.HBP, SO=s.SO, SB=s.SB)


def pit_row(pid, y):
    if y == 2026:
        if pid not in P26.index: return None
        r = P26.loc[pid]; o = int(r.ip) * 3 + round((r.ip % 1) * 10)
        return dict(t=IDS.get(r.team, r.team), G=r.g, GS=r.gs, W=r.w, L=r.l, SV=r.sv, HD=r.hld, O=o, H=r.h, HR=r.hr, BB=r.bb, HBP=int(HP.get(pid, 0)), SO=r.so, R=None, ER=r.er, BF=r.bf)
    q = LP[(LP.playerID == bio[str(pid)].get('lah')) & (LP.yearID == y)]
    if not len(q): return None
    s = q[['W', 'L', 'G', 'GS', 'SV', 'IPouts', 'H', 'ER', 'HR', 'BB', 'SO', 'HBP', 'BFP', 'R']].fillna(0).sum(); t = q.sort_values('stint').iloc[-1].teamID
    return None if s.BFP < 1 else dict(t=LAHT.get(t, t), G=s.G, GS=s.GS, W=s.W, L=s.L, SV=s.SV, HD=None, O=s.IPouts, H=s.H, HR=s.HR, BB=s.BB, HBP=s.HBP, SO=s.SO, R=s.R, ER=s.ER, BF=s.BFP)


LGY = {}
for y in W:
    if y == 2026: c = dict(PA=B26.pa.sum(), SO=B26.so.sum(), BB=B26.bb.sum(), HBP=HB.sum(), HR=B26.hr.sum(), H=B26.h.sum(), D=B26.d2.sum(), T=B26.d3.sum(), SH=0)
    else:
        q = LB[LB.yearID == y].fillna(0); c = dict(PA=(q.AB + q.BB + q.HBP + q.SH + q.SF).sum(), SO=q.SO.sum(), BB=q.BB.sum(), HBP=q.HBP.sum(), HR=q.HR.sum(), H=q.H.sum(), D=q['2B'].sum(), T=q['3B'].sum(), SH=q.SH.sum())
    con = c['PA'] - c['SO'] - c['BB'] - c['HBP'] - c['SH']; h = c['H'] - c['HR']
    LGY[y] = dict(K=c['SO'] / c['PA'], BB=c['BB'] / c['PA'], HBP=c['HBP'] / c['PA'], HRC=c['HR'] / con, BIP=h / (con - c['HR']), XB=c['D'] / h, T3=c['T'] / h)
    print(y, {k: round(float(v), 4) for k, v in LGY[y].items()})
M = LGY[2026]
pf = nd('park-factors').set_index('team'); PFH = {IDS.get(t, t): float(v) for t, v in pf.season_hr_factor.items()}

# ---------- 수비와 주루 ----------
fl = nd('fielding'); FL = {}
for (pid, pos), g in fl.groupby(['player_id', 'position']): FL.setdefault(int(pid), {})[pos] = dict(o=int(g.outs_played.sum()), r=float(g.fielding_runs.sum()), ar=float(g.arm_runs.sum()), ao=float(g.arm_opportunities.sum()), sa=float(g.steal_attempts_against.sum()), cs=float(g.caught_stealing_above_avg.sum()))
SBP = float(B26.sb.sum() / B26.pa.sum())  # 리그 타석당 도루
br = nd('baserunning').groupby('player_id')[['steal_opportunities', 'sb', 'extra_base_opportunities', 'extra_bases_taken']].sum(); SBR = br.sb.sum() / br.steal_opportunities.sum(); EBR = br.extra_bases_taken.sum() / br.extra_base_opportunities.sum(); print('도루', round(SBR, 4), '추가 진루', round(EBR, 4))


def positions(pid):
    f = {k: v for k, v in FL.get(pid, {}).items() if k != 'P'}; dh = f.pop('DH', dict(o=0))['o']; t = sum(v['o'] for v in f.values())
    a = [k for k, v in sorted(f.items(), key=lambda z: -z[1]['o']) if v['o'] >= max(90, .06 * t)][:3]
    if not a and t: a = [max(f, key=lambda k: f[k]['o'])]
    if not a or (dh > 6 * t and t < 260): a = ['DH']
    return a


# 자료에 드러나지 않거나 표가 이상한 선수의 자리
POSX = {660271: ['DH'], 547180: ['1B'], 656941: ['DH', 'LF']}


def batter(pid, R):
    rows = [(y, bat_row(pid, y)) for y in W]; rows = [(y, r) for y, r in rows if r]
    nk = nc = nb = nh = 0; K = BB = HBP = HR = BIP = XB = TT = 0
    for y, r in rows:
        w, L = W[y], LGY[y]; con = r['PA'] - r['SO'] - r['BB'] - r['HBP']; h = r['H'] - r['HR']
        K += w * (r['SO'] - r['PA'] * L['K']); BB += w * (r['BB'] - r['PA'] * L['BB']); HBP += w * (r['HBP'] - r['PA'] * L['HBP']); nk += w * r['PA']
        HR += w * r['HR'] / ((1 + PFH.get(r['t'], 1)) / 2) / L['HRC']; nc += w * con
        BIP += w * (h - (con - r['HR']) * L['BIP']); nb += w * (con - r['HR']); XB += w * (r['D'] - h * L['XB']); nh += w * h; TT += w * r['T']
    low = clamp(1 - nk / 420, 0, 1)
    k = (M['K'] * nk + K + (M['K'] + .035 * low) * 90) / (nk + 90); bb = (M['BB'] * nk + BB + (M['BB'] - .014 * low) * 130) / (nk + 130); hbp = (M['HBP'] * nk + HBP + M['HBP'] * 250) / (nk + 250)
    hrc = (HR * M['HRC'] + M['HRC'] * (1 - .35 * low) * 110) / (nc + 110); b = (M['BIP'] * nb + BIP + (M['BIP'] - .012 * low) * 420) / (nb + 420); xs = (M['XB'] * nh + XB + M['XB'] * 110) / (nh + 110)
    a = dict(con=10 + OFS['con'] - (logit(k) - logit(M['K'])) / KS['con'], eye=10 + OFS['eye'] + (logit(bb) - logit(M['BB'])) / KS['eye'], hit=10 + OFS['hit'] + (logit(b) - logit(M['BIP'])) / KS['hit'], gap=10 + OFS['gap'] + (logit(xs) - logit(M['XB'])) / KS['gap'])
    x = math.log(max(hrc, .004) / M['HRC']); a['pow'] = pow_from(LG['HRC'] * math.exp(.118 * OFS['pow'] + x))
    n = clamp(1 - nk / 200, 0, 1)
    for t in ('con', 'eye', 'pow', 'hit', 'gap'): a[t] += clamp(R.gauss(0, .7), -1.3, 1.3) * n
    for t in ('con', 'eye', 'pow', 'hit', 'gap'): a[t] = sc(a[t])
    a['hb'] = clamp(hbp / LG['HBP'], .35, 3)
    ps_ = POSX.get(pid) or positions(pid); p0 = ps_[0]; e = extra.get(pid, {})
    q = br.loc[pid] if pid in br.index else None; so, sb, eo, et = (q.steal_opportunities, q.sb, q.extra_base_opportunities, q.extra_bases_taken) if q is not None else (0, 0, 0, 0)
    sr = (sb + SBR * 60) / (so + 60); er = (et + EBR * 60) / (eo + 60); tr = (TT + M['T3'] * 60) / (nh + 60)
    spd = SPD[p0] * .7 + 3.3 + clamp((sr - SBR) * 34, -1.4, 3) + clamp((er - EBR) * 22, -2, 2) + clamp((tr - M['T3']) * 60, -1.2, 1.8)
    a['spd'] = e.get('s', clamp(spd, 2.5, 17.8)); rt = (sum(W[y] * r['SB'] for y, r in rows) + SBP * 150) / (nk + 150); a['stl'] = clamp(12.5 + math.log(max(rt * 600, 1.2) / 21) / .14, 2.5, 19.5 if a['spd'] > 7 else 11)  # 3년 타석당 도루. 게임 안에서 600타석에 21·exp(.14(도루−12.5))개를 훔친다
    f = FL.get(pid, {}).get(p0); fr = f['r'] * f['o'] / (f['o'] + 900) / max(900, f['o']) * 3900 if f and p0 != 'DH' else 0
    a['fld'] = e.get('f', sc(AVGF[p0] + OFS['fld'] + clamp(fr * .30, -4.2, 4.6)) if p0 != 'DH' else 8.5)
    am = ARM[p0] + OFS['arm'] + R.gauss(0, .7)
    if f and p0 in ('LF', 'CF', 'RF') and f['ao'] > 20: am += clamp(f['ar'] / f['ao'] * 160, -3, 4)
    if f and p0 == 'C' and f['sa'] > 15: am += clamp(f['cs'] / f['sa'] * 26, -3.4, 4.6)
    a['arm'] = e.get('a', clamp(am, 5, 19)); a['bnt'] = clamp(8.5 + (1.5 if a['spd'] > 15 else 0) - (1.5 if a['pow'] > 15 else 0) + R.gauss(0, 1.4), 3, 15)
    age = 2027 - bio[str(pid)]['by']; a['men'] = clamp(11 + R.gauss(0, .8) + min(3.5, max(0, age - 25) * .32), 9.5, 18.5)
    gm = max([r['G'] for y, r in rows if y >= 2025] or [20]); a['sta'] = clamp(7 + gm / 162 * 11 + R.gauss(0, .8), 6, 19)
    if any(x in ps_ for x in ('LF', 'RF')) and len(ps_) < 3 and p0 in ('LF', 'RF', 'CF'): ps_ = ps_ + [x for x in ('LF', 'RF') if x not in ps_][:1]
    keys = ['con', 'hit', 'pow', 'gap', 'eye', 'spd', 'stl', 'fld', 'arm', 'bnt', 'men', 'sta']
    hist = [[y, r['t']] + [int(r[z]) for z in ('G', 'PA', 'AB', 'R', 'H', 'D', 'T', 'HR', 'RBI', 'BB', 'HBP', 'SO', 'SB')] for y, r in sorted(rows) if r['PA'] >= 5]
    return [r1(clamp(a[z], 1, 20)) for z in keys] + [round(a['hb'], 2)], ps_, hist, nk


PC = {'FF': 'FF', 'FA': 'FF', 'SI': 'SI', 'FC': 'FC', 'SL': 'SL', 'SV': 'SL', 'ST': 'ST', 'CU': 'CU', 'KC': 'CU', 'CS': 'CU', 'CH': 'CH', 'SC': 'CH', 'FS': 'FS', 'FO': 'FS', 'KN': 'KN'}
ar = nd('pitch-arsenal'); ar['c'] = ar.pitch.map(PC); ar = ar[ar.c.notna()]
WH = {c: float((g.whiff_pct * g.pitches).sum() / g.pitches.sum()) for c, g in ar.groupby('c')}; XW = float((ar.xwoba * ar.pitches).sum() / ar.pitches[ar.xwoba.notna()].sum()); print('헛스윙', {k: round(v, 3) for k, v in WH.items()}, 'xwOBA', round(XW, 3))
rel = nd('reliever-usage').groupby('player_id').pitches_per_appearance.mean()


def pitcher(pid, R, role):
    rows = [(y, pit_row(pid, y)) for y in W]; rows = [(y, r) for y, r in rows if r]
    nk = nc = nb = 0; K = BB = HR = BIP = 0
    for y, r in rows:
        w, L = W[y], LGY[y]; con = r['BF'] - r['SO'] - r['BB'] - r['HBP']; h = r['H'] - r['HR']
        K += w * (r['SO'] - r['BF'] * L['K']); BB += w * (r['BB'] - r['BF'] * L['BB']); nk += w * r['BF']; HR += w * r['HR'] / ((1 + PFH.get(r['t'], 1)) / 2) / L['HRC']; nc += w * con
        BIP += w * (h - (con - r['HR']) * L['BIP']); nb += w * (con - r['HR'])
    low = clamp(1 - nk / 300, 0, 1)
    k = (M['K'] * nk + K + (M['K'] - .012 * low) * 110) / (nk + 110); bb = (M['BB'] * nk + BB + (M['BB'] + .012 * low) * 150) / (nk + 150); hrc = (HR * M['HRC'] + M['HRC'] * (1 + .08 * low) * 500) / (nc + 500); bip = (M['BIP'] * nb + BIP + M['BIP'] * 1300) / (nb + 1300)
    kidx = 10 + OFS['kidx'] + (logit(k) - logit(M['K'])) / KS['kidx']; ctl = sc(10 + OFS['ctl'] - (logit(bb) - logit(M['BB'])) / KS['ctl']); mov = sc(10 + OFS['mov'] - math.log(hrc / M['HRC']) / KS['mov'] - (logit(bip) - logit(M['BIP'])) / .035)
    g = ar[ar.player_id == pid]; mix = {}
    for r in g.itertuples():
        o = mix.setdefault(r.c, [0, 0, 0, 0]); n = r.pitches; o[1] = (o[1] * o[0] + r.velo * 1.609344 * n) / (o[0] + n); o[2] += (r.whiff_pct if r.whiff_pct == r.whiff_pct else WH[r.c]) * n; o[3] += (r.xwoba if r.xwoba == r.xwoba else XW) * n; o[0] += n
    tot = sum(o[0] for o in mix.values()) or 1; mix = {c: o for c, o in mix.items() if o[0] / tot >= .03}; tot = sum(o[0] for o in mix.values()) or 1
    z = {c: (o[2] / o[0] - WH[c]) * o[0] / (o[0] + 160) / .055 + (XW - o[3] / o[0]) * o[0] / (o[0] + 300) / .06 for c, o in mix.items()}
    if not mix: v = 150 + R.gauss(0, 2); mix = {'FF': [50, v, 0, 0], 'SL': [28, v - 13, 0, 0], 'CH': [22, v - 13.5, 0, 0]}; tot = 100; z = dict.fromkeys(mix, 0)
    fb = [mix[c] for c in ('FF', 'SI') if c in mix] or list(mix.values()); vel = sum(o[0] * o[1] for o in fb) / sum(o[0] for o in fb)
    vmx = float(P26.loc[pid].max_velo) * 1.609344 if pid in P26.index and P26.loc[pid].max_velo > 60 else vel + 5
    X = (kidx - .20 * clamp(10 + (vel - 144.5) / 1.1, 1, 20)) / .80; F = ('FF', 'SI', 'FC'); av = lambda s: sum(z[c] * mix[c][0] for c in s) / max(1, sum(mix[c][0] for c in s))
    d = clamp((av([c for c in mix if c in F]) - av([c for c in mix if c not in F])) * .9 + R.gauss(0, .3), -2.2, 2.2); stf, brk = sc(X + d), sc(X - d * .45 / .35)
    main = max((r for y, r in rows if y >= 2025), key=lambda r: r['O'], default=rows[0][1] if rows else dict(GS=0, G=1, O=3))
    if role == 'SP': ips = main['O'] / 3 / max(1, main['GS']) if main['GS'] >= max(3, main['G'] * .5) else 4.7; sta = clamp(12 + (ips - 5.0) * 4 + R.gauss(0, .4), 10, 18)
    else: sta = clamp(4 + (float(rel.get(pid, 16)) - 14) * .16 + R.gauss(0, .5), 3, 11)
    gm = max([r['G'] for y, r in rows if y >= 2025] or [20]); rec = clamp(8 + (gm / 8 if role != 'SP' else 3) + R.gauss(0, .8), 6, 18); sv = max([r['SV'] for y, r in rows] or [0])
    age = 2027 - bio[str(pid)]['by']; hand = bio[str(pid)]['th']; men = clamp(11 + R.gauss(0, .8) + min(2.6, max(0, age - 25) * .25) + min(3, sv * .08), 9.5, 19)
    si = mix['SI'][0] / tot if 'SI' in mix else 0; gb = float(P26.loc[pid].gb_pct) if pid in P26.index and P26.loc[pid].bf >= 120 and P26.loc[pid].gb_pct == P26.loc[pid].gb_pct else .43 + .13 * si
    rep = {c: [round(100 * o[0] / tot), r1(o[1]), int(clamp(round((stf if c in F else brk) + clamp(z[c] * 1.5, -3.5, 3.5) + R.gauss(0, .5)), 4, 20))] for c, o in sorted(mix.items(), key=lambda t: -t[1][0])}
    a = [r1(clamp(v, 1, 20)) for v in (stf, brk, ctl, mov, sta, men, rec, clamp(9.8 + R.gauss(0, 1.8) + (2 if hand == 'L' else 0), 4, 18), clamp(11.5 + R.gauss(0, 1.8), 5, 18))] + [r1(vel), round(vmx), round(clamp(gb, .30, .64), 3)]
    hist = [[y, r['t']] + [None if r[q] is None else int(r[q]) for q in ('G', 'GS', 'W', 'L', 'SV', 'HD', 'O', 'H', 'HR', 'BB', 'HBP', 'SO', 'R', 'ER')] for y, r in sorted(rows) if r['O'] >= 3]
    return a, rep, hist, nk, vel


# ---------- 생김새 ----------
CTRY = {'Japan': 'A', 'South Korea': 'A', 'Taiwan': 'A', 'China': 'A'}; LATIN = {'D.R.': 'DDTTT', 'Venezuela': 'TTTL', 'Cuba': 'DTTL', 'P.R.': 'TTL', 'Mexico': 'TTL', 'Colombia': 'TDL', 'Panama': 'DTT', 'Curaçao': 'D', 'Nicaragua': 'T', 'Honduras': 'T', 'Bahamas': 'D', 'Peru': 'L', 'Brazil': 'L'}
HEAD = {'A': ['k6', 'k2', 'k9', 'k4', 'k12', 'k11', 'k1', 'k10', 'k3', 'k5', 'k8', 'k7'], 'W': ['f7', 'f12', 'f8', 'f5', 'f7', 'f12'], 'L': ['f6', 'f14', 'f8', 'f6'], 'T': ['f9', 'f14', 'f6', 'f1', 'f9'], 'D': ['f2', 'f11', 'f2', 'f11', 'f9']}
seenG = collections.Counter()


def look(pid, R, isP):
    b = bio[str(pid)]; e = extra.get(pid, {}); c = PEO.birthCountry.get(b.get('lah') or '', None); age = 2026 - b['by']; g = e.get('look')
    if not g:
        g = CTRY.get(c) or (R.choice(LATIN[c]) if c in LATIN else None)
        if not g: g = 'L' if re.search(r'(ez|os|as|ia|ado|ero|ino|uño|eño|ini|elli|ucci)$', b['en'].replace(' Jr.', '').split()[-1]) and c in ('USA', None) else 'W'
    bd = e.get('beard'); bd = bd if bd is not None else R.choice([0, 0, .2, .3, .3, .4, .5, .6, .7] if age >= 25 else [0, 0, 0, .2, .3])
    h = e.get('head'); cm, kg = b.get('h') or R.choice([183, 185, 188, 190]), b.get('w') or R.choice([88, 93, 98, 102])
    if not h:
        ls = HEAD[g]
        if g == 'W' and bd >= .7 and R.random() < .55: h = 'f4'
        elif g == 'W' and age >= 34 and R.random() < .7: h = 'f15'
        elif g == 'A' and kg / (cm / 100) ** 2 > 28.5: h = 'k7'
        elif g in 'LT' and bd >= .4 and R.random() < .4: h = R.choice(['f3', 'f13'])
        else: h = ls[seenG[g] % len(ls)]; seenG[g] += 1
    return [cm, kg, h, round(0 if h in ('f1', 'f3', 'f4', 'f13') and bd < .8 else bd, 2), g] + ([1] if e.get('g') else [])


# ---------- 선수 만들기 ----------
out = []; warn = []; used = {}
for T in sel:
    t = IDS.get(T, T); L = names[T]; grp = [(sel[T]['b'], 'B'), (sel[T]['sp'], 'SP'), (sel[T]['rp'], 'RP')]
    sv = {i: (P26.loc[i].sv if i in P26.index else 0) for i in sel[T]['rp']}; cp = max(sv, key=sv.get)
    for (ids, kd), nm in zip(grp, L):
        if len(ids) != len(nm): warn.append(f'이름 수가 다름 {T} {kd} {len(ids)} {len(nm)}')
        for i, n in zip(ids, nm):
            b = dict(bio[str(i)], **FIX.get(i, {})); bio[str(i)] = b; full, _, sh = n.partition('='); fam = full[0] == '^'; full = full.lstrip('^'); w = full.split(' ')
            sh = sh or (w[0] if fam else w[-1]); R = rng_for(f'{i}{kd[0]}'); e = extra.get(i, {}); p = dict(id=f'm{i}' + ('p' if i == 660271 and kd != 'B' else ''), n=sh, fn=full, en=b['en'], t=t, no=e.get('no'), by=b['by'])
            if kd == 'B': p['a'], pos, p['h'], nk = batter(i, R); p['ps'] = '/'.join(pos); p['bt'] = {'B': 'S'}.get(b.get('bt'), b.get('bt')) or 'R'; p['th'] = b.get('th') or 'R'
            else:
                role = 'SP' if kd == 'SP' else 'CP' if i == cp and sv[i] >= 8 else 'RP'; p['a'], p['rep'], p['h'], nk, vel = pitcher(i, R, role[:2] if role == 'SP' else 'RP'); p['ps'] = role; p['th'] = b.get('th') or 'R'; p['bt'] = {'B': 'S'}.get(b.get('bt'), b.get('bt')) or p['th']
                if e.get('v'): p['ang'] = int(e['v'])
            p['lk'] = look(i, rng_for(f'lk{i}'), kd != 'B'); p['nk'] = round(nk)
            if i in used and i != 660271: warn.append(f'중복 {b["en"]} {used[i]} {t}')
            used[i] = t; out.append(p)

# 한 구단 안에서 부르는 이름이 겹치면 온 이름을 쓴다. 등번호는 겹치지 않게 채운다
for t in dict.fromkeys(p['t'] for p in out):
    q = [p for p in out if p['t'] == t]; c = collections.Counter(p['n'] for p in q if not p['id'].endswith('p'))
    for p in q:
        if c[p['n']] > 1: warn.append(f'같은 이름 {t} {p["fn"]} {p["en"]}'); p['n'] = p['fn'].replace(' ', '')
    seen = {}; R = rng_for('no' + t)
    for p in q:
        if p['no'] is None: continue
        if p['no'] in seen and p['id'].rstrip('p') != seen[p['no']]: warn.append(f'번호 겹침 {t} {p["en"]} {p["no"]}'); p['no'] = None
        else: seen[p['no']] = p['id'].rstrip('p')
    hi = [n for n in range(28, 79) if n not in seen]; lo = [n for n in range(1, 56) if n not in seen]; R.shuffle(hi); R.shuffle(lo)
    for p in q:
        if p['no'] is None: s = hi if 'rep' in p else lo; n = s.pop(); hi = [x for x in hi if x != n]; lo = [x for x in lo if x != n]; p['no'] = n
print('\n'.join(warn)); print(len(out), '명')

# ---------- 강한 코스와 습관(2024~2025 투구 자료), 상황별 성적(2026) ----------
SP = {}
if os.path.exists(f'{D}/sc/s2425.parquet'):
    KIND = {}
    for p in out: KIND.setdefault(int(p['id'].strip('mp')), set()).add('P' if 'rep' in p else 'B')
    WOBA = {'walk': .69, 'hit_by_pitch': .72, 'single': .89, 'double': 1.27, 'triple': 1.62, 'home_run': 2.05}
    d = pd.read_parquet(f'{D}/sc/s2425.parquet').sort_values(['game_pk', 'at_bat_number', 'pitch_number'], kind='stable').reset_index(drop=True); d['w'] = d.game_year.map({2024: .7, 2025: 1.0}); d['ph'] = d.p_throws
    d['x'] = d.plate_x / .83; d['z'] = (d.plate_z - (d.sz_top + d.sz_bot) / 2) / ((d.sz_top - d.sz_bot) / 2 + .12); q = d.description
    WHF = ['swinging_strike', 'swinging_strike_blocked', 'foul_tip', 'missed_bunt']; d['wh'] = q.isin(WHF); d['fo'] = q.isin(['foul', 'foul_bunt']); d['sw'] = d.wh | d.fo | (q == 'hit_into_play'); d['has'] = d.x.notna(); d['inz'] = d.has & (d.x.abs() <= 1) & (d.z.abs() <= 1); d['fb'] = d.pitch_type.isin(['FF', 'SI', 'FC'])
    d['last'] = False; d.loc[d.groupby(['game_pk', 'at_bat_number'], sort=False).tail(1).index, 'last'] = True
    pa = d[d['last'] & d.events.notna() & (d.events != 'sac_bunt') & (d.events != 'truncated_pa')].copy(); pa['v'] = pa.events.map(WOBA).fillna(0.0); pa['np'] = pa.pitch_number; pa['risp'] = pa.on_2b.notna() | pa.on_3b.notna(); pa['late'] = (pa.inning >= 7) & ((pa.home_score - pa.away_score).abs() <= 2)
    pa['tto'] = pa.groupby(['game_pk', 'pitcher', 'batter']).cumcount() + 1; pa['bf'] = pa.groupby(['game_pk', 'pitcher']).cumcount() + 1; side = ['game_pk', 'inning_topbot']; pa['start'] = pa.groupby(side).pitcher.transform('first') == pa.pitcher

    def split(who, cond, base, K):
        q = pa if base is None else pa[base]; c = cond[q.index]; g = lambda t: (t.assign(s=t.w * t.v).groupby(who)[['s', 'w']].sum(), t.groupby(who).size()); (A, na), (B, nb) = g(q[c]), g(q[~c]); la, lb = A.s.sum() / A.w.sum(), B.s.sum() / B.w.sum(); r = {}
        for i in A.index.intersection(B.index):
            if na[i] >= 25 and nb[i] >= 60: n = na[i] * nb[i] / (na[i] + nb[i]); r[i] = ((A.s[i] / A.w[i] - la) - (B.s[i] / B.w[i] - lb)) * n / (n + K)
        return r

    def rate(t, who, col, K):
        g = t.assign(s=t.w * t[col].astype(float)).groupby(who)[['s', 'w']].sum(); m = g.s.sum() / g.w.sum(); n = t.groupby(who).size(); return {i: (g.s[i] + m * K) / (g.w[i] + K) for i in g.index if n[i] >= 40}

    def zs(r, kind):
        v = np.array([x for i, x in r.items() if kind in KIND.get(i, ())]); m, s = v.mean(), v.std(); return {i: (x - m) / s for i, x in r.items()}
    two = d[d.strikes == 2]; two = two.assign(o=two['last'] & (two.events == 'strikeout')); fp = d[(d.balls == 0) & (d.strikes == 0)]; fp = fp.assign(st=~fp.description.isin(['ball', 'blocked_ball', 'hit_by_pitch', 'pitchout'])); sw = d[d.sw]; ou = d[d.has & ~d.inz]; zin = d[d.inz]; loc = d[d.has]; f1 = pa[(pa.balls == 0) & (pa.strikes == 0)]
    val = lambda t: np.where(t.wh, -.13, np.where(t.fo, -.035, t.events.map(WOBA).fillna(0.0) - .27)); bad = d[d.sw & d.has & ~d.inz]; bad = bad.assign(val=val(bad)); sv = sw.assign(val=val(sw))
    vl = {}; [vl.update(split('batter', pa.ph == 'L', pa.stand == s, 160)) for s in 'RL']; pl = {}; [pl.update(split('pitcher', pa.stand == 'L', pa.ph == h, 180)) for h in 'LR']; fbv, brv = rate(sv[sv.fb], 'batter', 'val', 160), rate(sv[~sv.fb], 'batter', 'val', 160)
    BZ = [zs(x, 'B') if x else {} for x in [split('batter', pa.risp, None, 160), split('batter', pa.late, None, 160), vl, rate(f1, 'batter', 'v', 60), rate(bad, 'batter', 'val', 90), rate(pa, 'batter', 'np', 60), {}, {i: fbv[i] - brv[i] for i in fbv if i in brv}]]
    PZ = [zs(x, 'P') for x in [split('pitcher', pa.risp, None, 180), pl, split('pitcher', pa.tto >= 3, pa.start, 140), split('pitcher', pa.inning == 1, pa.start, 140), split('pitcher', pa.bf <= 2, ~pa.start, 120)]]
    BR = [rate(zin, 'batter', 'sw', 40), rate(ou, 'batter', 'sw', 40), rate(sw, 'batter', 'wh', 40), rate(fp, 'batter', 'sw', 30), rate(two, 'batter', 'o', 60)]; PR = [rate(loc, 'pitcher', 'inz', 60), rate(ou, 'pitcher', 'sw', 60), rate(sw, 'pitcher', 'wh', 50), rate(fp, 'pitcher', 'st', 40), rate(two, 'pitcher', 'o', 60)]
    s = sv[sv.has & (sv.x.abs() < 1.5) & (sv.z.abs() < 1.5)].copy(); s['cell'] = np.clip(np.floor((1 - s.z) * 1.5), 0, 2).astype(int) * 3 + np.clip(np.floor((s.x + 1) * 1.5), 0, 2).astype(int); HOT = {}
    for sd in 'RL':
        t = s[s.stand == sd]; base = (t.w * t.val).groupby(t.cell).sum() / t.w.groupby(t.cell).sum(); t = t.assign(e=t.val - t.cell.map(base)); lg = (base - base.mean()).values
        for b, u in t.groupby('batter'):
            if len(u) < 200 or 'B' not in KIND.get(b, ()): continue
            own, v = np.average(u.e, weights=u.w), np.zeros(9)
            for c, g in u.groupby('cell'): v[c] = (np.average(g.e, weights=g.w) - own) * g.w.sum() / (g.w.sum() + 40)
            z = v / .034 + lg / .075; z = np.clip(z - z.mean(), -1, 1); HOT[(b, sd)] = ''.join(chr(97 + int(round((x + 1) * 10))) for x in z)
    # 투구 자료의 릴리스 높이로 옆구리·언더 투수를 가려낸다
    rz = d.groupby('pitcher').release_pos_z.median()
    for p in out:
        i = int(p['id'].strip('mp'))
        if 'rep' in p and i in rz.index and not p.get('ang') and rz[i] < 4.6: p['ang'] = 2 if rz[i] < 3.6 else 1; print('낮은 팔', p['en'], round(float(rz[i]), 2))

    def tb(df, who):
        r = {}
        for q in df.itertuples():
            k = {'vs_lhp': 0, 'vs_rhp': 1, 'vs_lhb': 0, 'vs_rhb': 1, 'risp': 2, 'high_leverage': 3}.get(q.split)
            if k is not None: n = q.pa if who == 'B' else q.bf; r.setdefault(q.player_id, [''] * 4)[k] = f'{int(n)},{round(q.avg * 1000) if q.avg == q.avg else 0},{round((q.obp + q.slg) * 1000) if q.slg == q.slg else 0},{int(q.hr)}'
        return r
    BT, PT = tb(bs, 'B'), tb(ps, 'P'); num = lambda t, i, f: ','.join('' if i not in x or not np.isfinite(x[i]) else str(int(round(x[i] * f))) for x in t)
    for p in out:
        i = int(p['id'].strip('mp'))
        f = [HOT.get((i, 'R'), ''), HOT.get((i, 'L'), ''), num(BZ, i, 10), num(BR, i, 1000), ';'.join(BT.get(i, []))] if 'rep' not in p else ['', '', num(PZ, i, 10), num(PR, i, 1000), ';'.join(PT.get(i, []))]
        x = '|'.join(f)
        if re.search(r'\d', x) or f[0] or f[1]: SP[p['id']] = x

L = []
for p in out:
    o = {k: p[k] for k in ('id', 'n', 'fn', 'en', 't', 'no', 'ps', 'by', 'bt', 'th', 'a', 'ang', 'rep', 'h', 'lk', 'nk') if p.get(k) not in (None, '', [], {})}
    if o['fn'] == o['n']: del o['fn']
    L.append(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('/* 메이저리그 30개 구단 선수. tools/build_mlb.py 가 만든 파일입니다. 직접 고치지 마세요.\n'
            '   2026 성적·구종·수비·주루·상황별 성적: Dugout Nightly, https://dugoutnightly.com (CC BY 4.0)\n'
            '   2024~2025 성적과 신상: Lahman Baseball Database, SABR (CC BY-SA 3.0) · 선수 번호: Chadwick Baseball Bureau Register\n'
            '   강한 코스와 습관: 2024~2025 투구 자료 Jensen-holm/statcast-era-pitches (MIT)\n'
            '   이 파일은 Lahman 자료를 가공한 내용이 들어 있어 CC BY-SA 3.0 조건을 따릅니다. */\n')
    f.write('window.FC_MLB=[\n' + ',\n'.join(L) + '\n];\n'); f.write('window.FC_SPLITS_M={\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in SP.items()) + '\n};\n')
print(os.path.getsize(OUT), 'bytes', len(SP), '명 상황 자료')
json.dump(out, open(f'{D}/w/out.json', 'w'), ensure_ascii=False)
