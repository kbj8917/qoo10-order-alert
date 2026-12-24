"""투구 단위 자료(2023~2026)에서 선수별 강한 코스, 상황별 성적, 타석·투구 습관을 뽑아 js/data-splits.js 를 만든다.
자료: Hugging Face 의 slothman3878/kbo_playbyplay (CC BY 4.0)
사용법: python3 -I tools/build_splits.py <kbo_pbp_YYYY.parquet 폴더>"""
import sys, re, os
import numpy as np, pandas as pd
SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
OUT, PLY = HERE + '/../js/data-splits.js', HERE + '/../js/data-players.js'
W = {2023: .45, 2024: .65, 2025: .85, 2026: 1.0}
WOBA = {'walk': .69, 'hit_by_pitch': .72, 'single': .89, 'double': 1.27, 'triple': 1.62, 'home_run': 2.05}
TB = {'single': 1, 'double': 2, 'triple': 3, 'home_run': 4}
COLS = ['game_pk', 'at_bat_number', 'pitch_number', 'inning', 'inning_topbot', 'batter', 'pitcher', 'balls', 'strikes', 'on_2b', 'on_3b', 'home_score', 'away_score', 'pitch_result', 'pitch_type', 'plate_x', 'plate_z', 'sz_top', 'sz_bot', 'release_pos_x', 'stand', 'events']
KIND = {m[1]: ('P' if m[2][0] in 'SR' and m[2][:2] in ('SP', 'RP', 'CP') else 'B') for m in re.finditer(r'\{"id":"(\d+)".*?"ps":"([^"]+)"', open(PLY, encoding='utf-8').read())}

fr = []
for y in W:
    d = pd.read_parquet(f'{SRC}/kbo_pbp_{y}.parquet', columns=COLS); d['y'] = y; d['w'] = W[y]; fr.append(d)
d = pd.concat(fr, ignore_index=True).sort_values(['game_pk', 'at_bat_number', 'pitch_number'], kind='stable').reset_index(drop=True)
d['batter'] = d.batter.astype(str); d['pitcher'] = d.pitcher.astype(str)
hand = d.groupby('pitcher').release_pos_x.median(); d['ph'] = np.where(d.pitcher.map(hand) > 0, 'L', 'R')
# 존 좌표: 게임과 같은 -1~1 (포수가 보는 왼쪽 -, 높은 쪽 +)
d['x'] = d.plate_x / .83; d['z'] = (d.plate_z - (d.sz_top + d.sz_bot) / 2) / ((d.sz_top - d.sz_bot) / 2 + .12)
d['sw'] = d.pitch_result.isin(list('SFHVW')); d['wh'] = d.pitch_result.isin(list('SVW')); d['has'] = d.x.notna(); d['inz'] = d.has & (d.x.abs() <= 1) & (d.z.abs() <= 1); d['fb'] = d.pitch_type.isin(['FF', 'SI', 'FC'])
d['last'] = False; d.loc[d.groupby(['game_pk', 'at_bat_number'], sort=False).tail(1).index, 'last'] = True
pa = d[d['last'] & d.events.notna() & (d.events != 'sac_bunt')].copy(); e = pa.events
pa['v'] = e.map(WOBA).fillna(0.0); pa['np'] = pa.pitch_number
pa['risp'] = pa.on_2b.notna() | pa.on_3b.notna(); pa['late'] = (pa.inning >= 7) & ((pa.home_score - pa.away_score).abs() <= 2)
pa['tto'] = pa.groupby(['game_pk', 'pitcher', 'batter']).cumcount() + 1; pa['bf'] = pa.groupby(['game_pk', 'pitcher']).cumcount() + 1; side = ['game_pk', 'inning_topbot']
pa['start'] = pa.groupby(side).pitcher.transform('first') == pa.pitcher
# 대타: 팀의 첫 아홉 타석에 없던 타자가 그 경기에 처음 선 타석
first9 = pa[pa.groupby(side).cumcount() < 9].groupby(side).batter.agg(set); k = list(zip(pa.game_pk, pa.inning_topbot)); pa['pin'] = [b not in first9[i] for i, b in zip(k, pa.batter)]; pa['pin'] &= pa.groupby(['game_pk', 'batter']).cumcount() == 0

def split(who, cond, base, K):
    """상황 성적에서 그 밖의 성적을 빼고, 리그 평균 차이를 걷어낸 뒤 표본만큼 줄인다"""
    q = pa if base is None else pa[base]; c = cond[q.index]
    g = lambda t: (t.assign(s=t.w * t.v).groupby(who)[['s', 'w']].sum(), t.groupby(who).size())
    (A, na), (B, nb) = g(q[c]), g(q[~c]); la, lb = A.s.sum() / A.w.sum(), B.s.sum() / B.w.sum(); r = {}
    for i in A.index.intersection(B.index):
        if na[i] >= 25 and nb[i] >= 60: n = na[i] * nb[i] / (na[i] + nb[i]); r[i] = ((A.s[i] / A.w[i] - la) - (B.s[i] / B.w[i] - lb)) * n / (n + K)
    return r
def rate(t, who, col, K):
    g = t.assign(s=t.w * t[col].astype(float)).groupby(who)[['s', 'w']].sum(); m = g.s.sum() / g.w.sum(); n = t.groupby(who).size(); return {i: (g.s[i] + m * K) / (g.w[i] + K) for i in g.index if n[i] >= 40}
def zs(r, kind):
    v = np.array([x for i, x in r.items() if KIND.get(i) == kind]); m, s = v.mean(), v.std(); return {i: (x - m) / s for i, x in r.items()}

two = d[d.strikes == 2]; two = two.assign(o=two['last'] & (two.events == 'strikeout')); fp = d[(d.balls == 0) & (d.strikes == 0)]; fp = fp.assign(st=fp.pitch_result != 'B')
sw = d[d.sw]; out = d[d.has & ~d.inz]; zin = d[d.inz]; loc = d[d.has]
f1 = pa[(pa.balls == 0) & (pa.strikes == 0)]
bad = d[d.sw & d.has & ~d.inz]; val = lambda t: np.where(t.wh, -.13, np.where(t.pitch_result == 'F', -.035, t.events.map(WOBA).fillna(0.0) - .27)); bad = bad.assign(val=val(bad)); sv = sw.assign(val=val(sw))
vl = {}; [vl.update(split('batter', pa.ph == 'L', pa.stand == s, 160)) for s in 'RL']
pl = {}; [pl.update(split('pitcher', pa.stand == 'L', pa.ph == h, 180)) for h in 'LR']
fbv, brv = rate(sv[sv.fb], 'batter', 'val', 160), rate(sv[~sv.fb], 'batter', 'val', 160)
BZ = [split('batter', pa.risp, None, 160), split('batter', pa.late, None, 160), vl, rate(f1, 'batter', 'v', 60), rate(bad, 'batter', 'val', 90), rate(pa, 'batter', 'np', 60), split('batter', pa.pin, None, 60), {i: fbv[i] - brv[i] for i in fbv if i in brv}]
PZ = [split('pitcher', pa.risp, None, 180), pl, split('pitcher', pa.tto >= 3, pa.start, 140), split('pitcher', pa.inning == 1, pa.start, 140), split('pitcher', pa.bf <= 2, ~pa.start, 120)]
BZ, PZ = [zs(x, 'B') for x in BZ], [zs(x, 'P') for x in PZ]
BR = [rate(zin, 'batter', 'sw', 40), rate(out, 'batter', 'sw', 40), rate(sw, 'batter', 'wh', 40), rate(fp, 'batter', 'sw', 30), rate(two, 'batter', 'o', 60)]
PR = [rate(loc, 'pitcher', 'inz', 60), rate(out, 'pitcher', 'sw', 60), rate(sw, 'pitcher', 'wh', 50), rate(fp, 'pitcher', 'st', 40), rate(two, 'pitcher', 'o', 60)]

# 강한 코스: 칸마다 스윙 한 번의 값을 그 칸의 리그 평균과 비교한다. a~u = -1~1
s = sv[sv.has & (sv.x.abs() < 1.5) & (sv.z.abs() < 1.5)].copy(); s['cell'] = np.clip(np.floor((1 - s.z) * 1.5), 0, 2).astype(int) * 3 + np.clip(np.floor((s.x + 1) * 1.5), 0, 2).astype(int)
HOT = {}
for sd in 'RL':
    t = s[s.stand == sd]; base = (t.w * t.val).groupby(t.cell).sum() / t.w.groupby(t.cell).sum(); t = t.assign(e=t.val - t.cell.map(base)); lg = (base - base.mean()).values
    for b, u in t.groupby('batter'):
        if len(u) < 240 or KIND.get(b) != 'B': continue
        own, v = np.average(u.e, weights=u.w), np.zeros(9)
        for c, q in u.groupby('cell'): v[c] = (np.average(q.e, weights=q.w) - own) * q.w.sum() / (q.w.sum() + 40)
        z = v / .034 + lg / .075; z = np.clip(z - z.mean(), -1, 1); HOT[b + sd] = ''.join(chr(97 + int(round((x + 1) * 10))) for x in z)

# 화면에 보여 줄 최근 3시즌 상황별 성적: 타석, 타율, OPS, 홈런
r3 = pa[pa.y >= 2024]; ev = r3.events
r3 = r3.assign(h=ev.isin(TB), tb=ev.map(TB).fillna(0), bb=ev.isin(['walk', 'hit_by_pitch']), ab=~ev.isin(['walk', 'hit_by_pitch', 'sac_fly']), hr=ev == 'home_run')
def table(who, conds):
    r = {}
    for j, c in enumerate(conds):
        for i, g in r3[c].groupby(who)[['h', 'tb', 'bb', 'ab', 'hr']].sum().join(r3[c].groupby(who).size().rename('n')).iterrows():
            av = g.h / g.ab if g.ab else 0; op = (g.h + g.bb) / g.n + (g.tb / g.ab if g.ab else 0); r.setdefault(i, [''] * len(conds))[j] = f'{int(g.n)},{round(av * 1000)},{round(op * 1000)},{int(g.hr)}'
    return r
BT = table('batter', [r3.ph == 'L', r3.ph == 'R', r3.risp, r3.late, r3.pin]); PT = table('pitcher', [r3.stand == 'L', r3.stand == 'R', r3.risp, r3.tto >= 3, r3.late])

num = lambda t, i, f: ','.join('' if i not in x or not np.isfinite(x[i]) else str(int(round(x[i] * f))) for x in t)
L = []
for i, kd in KIND.items():
    if kd == 'B': f = [HOT.get(i + 'R', ''), HOT.get(i + 'L', ''), num(BZ, i, 10), num(BR, i, 1000), ';'.join(BT.get(i, []))]
    else: f = ['', '', num(PZ, i, 10), num(PR, i, 1000), ';'.join(PT.get(i, []))]
    x = '|'.join(f)
    if re.search(r'\d', x) or f[0] or f[1]: L.append(f'  "{i}": "{x}"')
open(OUT, 'w', encoding='utf-8').write('/* 실제 투구 자료(2023~2026)에서 뽑은 선수별 특징. tools/build_splits.py 가 만든 파일입니다.\n   자료: Hugging Face slothman3878/kbo_playbyplay (CC BY 4.0)\n   오른쪽 타석 강한 코스 | 왼쪽 타석 강한 코스 | 상황별 차이(표준편차 x10) | 스윙·투구 습관(천분율) | 최근 3시즌 상황별 [타석,타율,OPS,홈런] */\nwindow.FC_SPLITS = {\n' + ',\n'.join(L) + '\n};\n')
print(len(L), 'players', os.path.getsize(OUT), 'bytes'); print(L[0][:300])
