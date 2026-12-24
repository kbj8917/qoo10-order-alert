"""투구 단위 데이터(parquet)에서 시즌별 타자·투수 기록을 재집계한다.

사용법: python3 -I season_stats.py <parquet 폴더> <출력 pickle>
승/패/세이브/홀드와 자책점은 공식 기록 규칙을 근사해 계산하므로 공식 기록과 조금 다를 수 있다.
"""
import sys, collections, pickle
import pandas as pd

SRC, OUT = sys.argv[1], sys.argv[2]
YEARS = (2023, 2024, 2025, 2026)
NOT_AB = {'walk', 'hit_by_pitch', 'sac_fly', 'sac_bunt', 'catcher_interference'}
FASTBALLS = {'직구', '투심', '싱커'}


def new_b():
    return collections.Counter()


def isn(x):
    return x is None or x != x


def run(year):
    df = pd.read_parquet(f'{SRC}/kbo_pbp_{year}.parquet')
    df = df.sort_values(['game_pk', 'at_bat_number', 'pitch_number'], kind='stable')
    bat, pit = collections.defaultdict(new_b), collections.defaultdict(new_b)
    meta_b, meta_p = {}, {}
    stand = collections.defaultdict(collections.Counter)
    pa = df.groupby(['game_pk', 'at_bat_number'], sort=False).tail(1)
    for r in df[['batter', 'stand']].value_counts().items():
        stand[r[0][0]][r[0][1]] += r[1]
    for gpk, g in pa.groupby('game_pk', sort=False):
        order = {'home': [], 'away': []}       # 등판 순서
        info = {}                              # 투수별 경기 정보
        seen_b = set()
        lead_owner = None                      # 현재 리드 팀과 승/패 투수
        win = lose = None
        half = None
        resp = {}
        roe = set()
        rec_outs = 0
        home, away = g.home_team.iloc[0], g.away_team.iloc[0]
        hs = as_ = 0
        for r in g.itertuples():
            top = r.inning_topbot == 'top'
            fs, bs = ('home', 'away') if top else ('away', 'home')
            ft, bt = (home, away) if top else (away, home)
            if (r.inning, top) != half:
                half = (r.inning, top)
                resp, roe, rec_outs = {}, set(), 0
            p, b = r.pitcher, r.batter
            if not order[fs] or order[fs][-1] != p:
                if p not in info:
                    my, op = (hs, as_) if fs == 'home' else (as_, hs)
                    runners = sum(not isn(x) for x in (r.on_1b, r.on_2b, r.on_3b))
                    info[p] = dict(side=fs, outs=0, enter=my - op, runners=runners, lost=False, first=not order[fs])
                    order[fs].append(p)
            P, B = pit[p], bat[b]
            meta_b[b] = (r.batter_name, bt); meta_p[p] = (r.pitcher_name, ft)
            if b not in seen_b:
                seen_b.add(b); B['G'] += 1
            e = r.events
            outs = r.post_outs - r.outs_when_up
            info[p]['outs'] += outs; P['OUTS'] += outs
            if isinstance(e, str):
                B['PA'] += 1; P['BF'] += 1
                if e not in NOT_AB: B['AB'] += 1
                key = {'single': 'H1', 'double': 'H2', 'triple': 'H3', 'home_run': 'HR', 'walk': 'BB', 'hit_by_pitch': 'HBP',
                       'strikeout': 'SO', 'sac_fly': 'SF', 'sac_bunt': 'SH', 'double_play': 'GDP', 'field_error': 'ROE'}.get(e)
                if key: B[key] += 1; P[key] += 1
            before = [x for x in (r.on_3b, r.on_2b, r.on_1b) if not isn(x)]
            after = {x for x in (r.post_on_3b, r.post_on_2b, r.post_on_1b) if not isn(x)}
            for x in before: resp.setdefault(x, p)
            if e == 'field_error' or (e == 'fielders_choice' and r.post_outs == r.outs_when_up): roe.add(b)
            resp[b] = p
            gone = [x for x in before + [b] if x not in after]
            if e == 'home_run': scored = before + [b]
            else: scored = [x for x in gone if x != b][:r.runs_scored] if r.runs_scored else []
            if len(scored) < r.runs_scored: scored += [b] * (r.runs_scored - len(scored))
            # 실책 출루와 아웃 없는 야수선택(대부분 송구 실책)은 재구성 이닝에서 아웃으로 친다
            miss = e == 'field_error' or (e == 'fielders_choice' and outs == 0)
            rec_outs += outs + (1 if miss else 0)
            for i, x in enumerate(scored):
                q = resp.get(x, p)
                pit[q]['R'] += 1
                if x not in roe and rec_outs < 3 + (outs if e != 'home_run' else 0) and not (e == 'field_error' and r.outs_when_up + 1 >= 3): pit[q]['ER'] += 1
                bat[x]['R'] += 1
            if r.runs_scored and e not in ('double_play', 'field_error', 'strikeout') and isinstance(e, str): B['RBI'] += r.runs_scored
            # 리드 변화 → 승패 투수
            old = hs - as_
            hs, as_ = r.post_home_score, r.post_away_score
            new = hs - as_
            sign = lambda v: (v > 0) - (v < 0)
            if sign(new) != sign(old):
                if new == 0:
                    lead_owner = win = lose = None
                else:
                    lead_owner = 'home' if new > 0 else 'away'
                    other = 'away' if lead_owner == 'home' else 'home'
                    win = order[lead_owner][-1] if order[lead_owner] else None
                    lose = resp.get(scored[-1], p) if scored else p
                    if win is None: win = 'PENDING'
        # 경기 종료
        for s in ('home', 'away'):
            for q in order[s]:
                pit[q]['G'] += 1
                if info[q]['first']: pit[q]['GS'] += 1
        if hs != as_:
            ws = 'home' if hs > as_ else 'away'
            wl = order[ws]
            if win == 'PENDING' or win is None: win = wl[0]
            if info[win]['first'] and info[win]['outs'] < 15 and len(wl) > 1:
                rel = [q for q in wl if not info[q]['first']]
                win = max(rel, key=lambda q: info[q]['outs'])
            pit[win]['W'] += 1
            if lose: pit[lose]['L'] += 1
            fin = wl[-1]
            margin = abs(hs - as_)
            f = info[fin]
            if fin != win and f['outs'] >= 1 and ((0 < f['enter'] <= 3 and f['outs'] >= 3) or (0 < f['enter'] <= f['runners'] + 2) or (f['enter'] > 0 and f['outs'] >= 9)):
                pit[fin]['SV'] += 1
            for i, q in enumerate(wl[:-1]):
                f = info[q]
                if q == win or f['first'] or f['outs'] < 1: continue
                nxt = info[wl[i + 1]]
                if (0 < f['enter'] <= 3 or 0 < f['enter'] <= f['runners'] + 2) and nxt['enter'] > 0: pit[q]['HLD'] += 1
        ls = 'away' if hs > as_ else 'home'
        if hs != as_:
            for i, q in enumerate(order[ls][:-1]):
                f = info[q]
                if f['first'] or f['outs'] < 1: continue
                nxt = info[order[ls][i + 1]]
                if (0 < f['enter'] <= 3 or 0 < f['enter'] <= f['runners'] + 2) and nxt['enter'] > 0: pit[q]['HLD'] += 1
    # 구종/구속
    d = df[df._naver_pitch_name.notna()]
    mix = d.groupby(['pitcher', '_naver_pitch_name']).agg(n=('release_speed_kmh', 'size'), v=('release_speed_kmh', 'mean'))
    rep = collections.defaultdict(dict)
    for (p, n), r in mix.iterrows(): rep[p][n] = (int(r.n), float(r.v))
    rel = df.groupby('pitcher')[['release_pos_x', 'release_pos_z']].mean()
    vmax = d[d._naver_pitch_name.isin(FASTBALLS)].groupby('pitcher').release_speed_kmh.quantile(.99)
    npt = df[df.pitch_number > 0].groupby('pitcher').size()
    for p in pit:
        pit[p]['NP'] = int(npt.get(p, 0))
        meta_p[p] = meta_p[p] + (float(rel.release_pos_x.get(p, 0)), float(rel.release_pos_z.get(p, 0)), float(vmax.get(p, 0)), rep.get(p, {}))
    return dict(bat={k: dict(v) for k, v in bat.items()}, pit={k: dict(v) for k, v in pit.items()}, mb=meta_b, mp=meta_p, stand={k: dict(v) for k, v in stand.items()})


out = {y: run(y) for y in YEARS}
pickle.dump(out, open(OUT, 'wb'))
for y in YEARS:
    o = out[y]
    P = sorted(o['pit'].items(), key=lambda kv: -kv[1].get('W', 0))[:6]
    print(y, 'W ', [(o['mp'][k][0], v.get('W', 0), v.get('L', 0), round(27 * v.get('ER', 0) / max(1, v['OUTS']), 2)) for k, v in P])
    P = sorted(o['pit'].items(), key=lambda kv: -kv[1].get('SV', 0))[:6]
    print(y, 'SV', [(o['mp'][k][0], v.get('SV', 0)) for k, v in P])
    P = sorted(o['pit'].items(), key=lambda kv: -kv[1].get('HLD', 0))[:6]
    print(y, 'HD', [(o['mp'][k][0], v.get('HLD', 0)) for k, v in P])
    B = sorted(o['bat'].items(), key=lambda kv: -kv[1].get('RBI', 0))[:6]
    print(y, 'RBI', [(o['mb'][k][0], v.get('RBI', 0)) for k, v in B])
    B = sorted(o['bat'].items(), key=lambda kv: -kv[1].get('R', 0))[:6]
    print(y, 'R', [(o['mb'][k][0], v.get('R', 0)) for k, v in B])
