#!/usr/bin/env python3
"""유니폼에 넣는 글자와 숫자를 도형으로 만든다 → js/g4-word.js
   python build_word.py <글꼴 폴더> <결과 파일> [미리보기 png]
   - 각진 글자(TIGERS, TWINS, Giants, DINOS, KT WIZ, KIWOOM, 모자 글자, 숫자)는 여기서 선과 다각형으로 직접 그린다.
   - 필기체·아치 글자는 SIL OFL 글꼴의 윤곽을 바탕으로 굵기와 기울기를 바꿔 쓴다(Oleo Script, Lobster, Yesteryear, Graduate).
   구단의 공식 로고 파일은 쓰지 않는다. 대문자 높이 1000, 아래로 갈수록 y가 커진다."""
import sys, json, math
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon, LineString, MultiPolygon, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, transform
from shapely.affinity import translate, scale, rotate, skew
FD, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
def L(w, *p, cap=2, join=2): return LineString(p).buffer(w / 2, cap_style=cap, join_style=join, mitre_limit=5)
def P(*p): return Polygon(p)
def U(*a): return unary_union(a)
def ch(x0, y0, x1, y1, c): return P((x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c))
def star(x, y, r, k=.24, sx=1): return P(*[(x + math.cos(math.pi / 4 * i) * (r if i % 2 == 0 else r * k * 1.42) * sx, y + math.sin(math.pi / 4 * i) * (r if i % 2 == 0 else r * k * 1.42)) for i in range(8)])
# ---------- 각진 대문자 (높이 100) ----------
def block(w=25):
    c = 9; h = w / 2; G = {}
    G['T'] = (U(P((-3, 100), (75, 100), (75, 76), (0, 76)), box(36 - h, 0, 36 + h, 80)), 72)
    G['I'] = (box(0, 0, w, 100), w)
    G['G'] = (U(ch(0, 0, 72, 100, c).difference(ch(w, w * .94, 72 - w, 100 - w * .94, 4)).difference(box(40, 52, 80, 66)), box(40, 34, 72, 53)), 72)
    G['E'] = (U(box(0, 0, w, 100), box(0, 77, 62, 100), box(0, 39, 56, 61), box(0, 0, 63, 23)), 62)
    G['R'] = (U(box(0, 0, w, 100), ch(0, 40, 72, 100, c).difference(ch(w, 61, 72 - w, 79, 3)), box(0, 77, 40, 100), box(0, 40, 40, 61), P((34, 44), (60, 44), (77, 0), (49, 0))), 74)
    G['S'] = (L(w * .94, (66, 66), (66, 84), (62, 88.2), (17, 88.2), (12, 83), (12, 61), (18, 55), (56, 45), (60, 39), (60, 17), (55, 11.8), (13, 11.8), (9, 16), (9, 34)), 72)
    G['N'] = (U(box(0, 0, w * .94, 100), box(78 - w * .94, 0, 78, 100), P((0, 100), (28, 100), (78, 0), (50, 0))), 78)
    G['W'] = (U(P((0, 100), (25, 100), (43, 0), (18, 0)), P((18, 0), (43, 0), (66, 92), (46, 92)), P((46, 92), (66, 92), (94, 0), (69, 0)), P((69, 0), (94, 0), (112, 100), (87, 100))), 112)
    G['K'] = (U(box(0, 0, w, 100), P((w - 4, 38), (w - 4, 64), (50, 100), (80, 100), (44, 56), (80, 0), (50, 0), (28, 40))), 78)
    G['O'] = (ch(0, 0, 76, 100, c + 5).difference(ch(w, w * .94, 76 - w, 100 - w * .94, 6)), 76)
    G['M'] = (U(box(0, 0, w * .92, 100), box(98 - w * .92, 0, 98, 100), P((0, 100), (27, 100), (60, 22), (38, 22)), P((98, 100), (71, 100), (38, 22), (60, 22))), 98)
    return G
def layout(items, sp=8):
    x = 0; o = []
    for it in items:
        if isinstance(it, (int, float)): x += it; continue
        g, a = it; o.append(translate(g, x, 0)); x += a + sp
    return o, x - sp
def env(gs, W, f):
    return [transform(lambda x, y, z=None: tuple(zip(*[f(a, b, W) for a, b in zip(x, y)])) if hasattr(x, '__len__') else f(x, y, W), g.segmentize(6)) for g in gs]
WORDS = {}
def word(k, gs, inline=None, extra=None): WORDS[k] = (U(*gs), U(*inline) if inline else None, extra or {})
B = block(25)
# TIGERS: 양 끝이 크고 가운데가 낮은 나비넥타이꼴, T와 S 끝이 뾰족하다
T = U(P((-20, 104), (72, 100), (72, 76), (49, 76), (49, 0), (23, 0), (23, 76), (1, 76)))
S = U(L(23.5, (62, 86.5), (17, 88.2), (12, 83), (12, 61), (18, 55), (56, 45), (60, 39), (60, 17), (55, 11.8), (13, 11.8), (9, 16), (9, 34)), P((40, 100), (96, 104), (74, 76), (40, 76)))
gs, W = layout([(T, 71), B['I'], B['G'], B['E'], B['R'], (S, 72)], 7)
def bow(m, p, b): return lambda x, y, W: (x, y * (m + (1 - m) * abs(max(-1, min(1, 2 * x / W - 1))) ** p) - b * (1 - (2 * x / W - 1) ** 2))
word('TIGERS', env(gs, W, bow(.74, 1.5, 5)))
# TWINS: 굵은 획, 끝이 아래로 처진 뾰족한 갈고리
T = U(P((-10, 100), (84, 100), (80, 62), (68, 76), (49.5, 76), (49.5, 0), (24.5, 0), (24.5, 76), (6, 76), (-6, 62)))
I_ = P((-4, 100), (29, 100), (25, 84), (25, 0), (0, 0), (0, 84))
N_ = U(P((-6, 100), (28, 100), (84, 0), (52, 0)), P((0, 90), (24, 80), (24, 0), (0, 0)), P((60, 100), (90, 100), (84, 84), (84, 0), (60, 20)))
W_ = U(P((-6, 100), (28, 100), (42, 34), (54, 76), (72, 76), (84, 34), (96, 100), (128, 100), (120, 86), (100, 0), (78, 0), (63, 42), (48, 0), (24, 0), (4, 86)))
S = U(L(24, (62, 87), (17, 88), (12, 83), (12, 61), (18, 55), (56, 45), (60, 39), (60, 17), (55, 12), (13, 12)), P((40, 100), (84, 100), (80, 62), (68, 76), (40, 76)), P((30, 0), (-12, 0), (-8, 38), (4, 24), (30, 24)))
gs, W = layout([(T, 84), 6, (W_, 126), (I_, 25), 4, (N_, 90), 8, (S, 72)], 10); word('TWINS', env(gs, W, bow(.80, 1.6, 4)))
# Giants: 두 줄이 지나가는 각진 글자
def slant(g, d): return skew(g, xs=d, origin=(0, 0))
def strokes(lt, w, sp, d, inline=None, join=2):
    x = 0; o = []; n = []
    for ls, a in lt:
        for q in ls: q = [(px + x, py) for px, py in q]; o.append(L(w, *q, join=join)); n += [L(inline, *q, join=2)] if inline else []
        x += a + sp
    return [slant(U(*o), d)], [slant(U(*n), d)] if inline else None, x - sp
Gi = [([[(86, 104), (32, 104), (12, 86), (12, 24), (25, 11), (68, 11), (68, 52), (40, 52)]], 80), ([[(11, 0), (11, 72)]], 22), ([[(4, 61), (57, 61), (57, 0)], [(57, 35), (20, 35), (11, 28), (11, 18), (20, 11), (57, 11)]], 68), ([[(11, 0), (11, 61), (46, 61), (57, 51), (57, 0)]], 68), ([[(24, 98), (24, 20), (33, 11), (52, 11)], [(-8, 61), (50, 61)]], 54), ([[(88, 61), (20, 61), (11, 54), (11, 43), (20, 36), (48, 36), (57, 28), (57, 19), (48, 11), (0, 11)]], 72)]
o, n, _ = strokes(Gi, 22, 7, 13, 4.2); word('GIANTS', o, n)
# DINOS: 왼쪽 위가 트인 D, 점 없는 i, 끝이 길게 빠진 S
Di = [([[(-16, 97), (54, 97), (70, 82), (70, 25), (54, 11.5), (12, 11.5), (12, 68)]], 82), ([[(11.5, 0), (11.5, 73)]], 23), ([[(11.5, 0), (11.5, 61.5), (46, 61.5), (57, 51), (57, 0)]], 68), ([[(34, 11.5), (47, 11.5), (57, 21), (57, 52), (47, 61.5), (21, 61.5), (11.5, 52), (11.5, 21), (21, 11.5), (34, 11.5)]], 68), ([[(94, 91), (24, 91), (12, 80), (12, 62), (24, 52), (48, 52), (60, 42), (60, 22), (48, 11.5), (-2, 11.5)]], 78)]
o, n, W = strokes(Di, 23, 7, 14); word('DINOS', env(o, W, lambda x, y, W: (x, y - 7 * (1 - (2 * x / W - 1) ** 2))))
# KT WIZ: 위로 올라가는 가는 글자, 붉은 별, 밑줄
K = U(P((0, 104), (20, 98), (20, 4), (10, -6), (0, 6)), P((18, 40), (18, 58), (44, 102), (68, 106), (36, 52), (72, -4), (46, 0)))
T = U(P((54, 107), (107, 101), (104, 83), (92, 85), (92, 12), (82, 0), (72, 14), (72, 87), (61, 88)))
Wz = P((114, 108), (134, 100), (141, 38), (152, 74), (164, 74), (175, 38), (182, 100), (204, 104), (192, 10), (178, -4), (168, 4), (158, 40), (148, 4), (138, -4), (124, 10))
I_ = P((211, 84), (231, 78), (231, 6), (221, -4), (211, 8)); Z = P((238, 88), (296, 92), (262, 20), (300, 22), (292, 0), (236, 0), (270, 72), (244, 70))
und = P((96, -20), (300, -12), (288, -26), (112, -30)); word('KTWIZ', [K, T, Wz, I_, Z, und], None, {'star': star(221, 108, 17, .26, .78)})
# KIWOOM: 앞으로 달리는 굵은 글자, K의 다리와 팔이 길다
k = 25; Kw = U(P((-9, 100), (k, 100), (k, 0), (0, 0), (0, 88)), P((k - 6, 34), (k - 6, 58), (64, 100), (104, 100), (56, 54), (98, 0), (62, 0), (38, 40)))
gs, W = layout([(Kw, 90), (box(0, 0, 25, 84), 25), (scale(B['W'][0], 1, .84, origin=(0, 0)), 112), (scale(B['O'][0], 1.04, .84, origin=(0, 0)), 79), (scale(B['O'][0], 1.04, .84, origin=(0, 0)), 79), (scale(B['M'][0], 1.04, .84, origin=(0, 0)), 102)], 6)
word('KIWOOM', [slant(g, 14) for g in gs])
# ---------- 모자 글자 ----------
horn = P((0, 100), (100, 100), (106, 60), (92, 60), (84, 77), (63, 77), (63, 22), (72, 13), (80, 13), (80, 0), (20, 0), (20, 13), (28, 13), (37, 22), (37, 77), (16, 77), (8, 60), (-6, 60)); word('cT', [horn])
word('cG', [slant(U(L(23, *Gi[0][0][0])), 8)], [slant(L(4.6, *Gi[0][0][0]), 8)])
word('cD', [slant(L(25, (-12, 92), (50, 92), (68, 76), (68, 28), (50, 12.5), (13, 12.5), (13, 64)), 10)])
word('cK', [slant(Kw, 12)])
Lx = slant(U(P((0, 104), (30, 104), (28, 26), (62, 26), (74, 0), (-6, 0), (0, 12))), 10); word('cL', [Lx], None, {'star': star(66, 32, 26, .22)})
word('cKT', [P((0, 92), (15, 100), (15, 26), (50, 4), (85, 26), (85, 100), (100, 92), (100, 16), (50, -16), (0, 16)), P((26, 98), (40, 92), (40, 62), (60, 98), (76, 94), (56, 62), (76, 34), (62, 28), (50, 46), (40, 58), (40, 24), (26, 32))])
# ---------- 글꼴 윤곽 ----------
class Font:
    def __init__(s, f, bold=0, sk=0, sx=1):
        s.f = TTFont(FD + f); s.g = s.f.getGlyphSet(); s.m = s.f.getBestCmap(); s.b = bold; s.sk = sk; s.sx = sx; s.dot = f[:4] == 'Grad'; s.k = 100 / s.cap()
    def raw(s, c):
        p = DecomposingRecordingPen(s.g); s.g[s.m[ord(c)]].draw(p); R = []; cur = None; pts = []
        for op, a in p.value:
            if op == 'moveTo': pts = [a[0]]
            elif op == 'lineTo': pts.append(a[0])
            elif op == 'qCurveTo':
                q = list(a); p0 = pts[-1]
                if q[-1] is None: q = q[:-1]; e = ((q[-1][0] + q[0][0]) / 2, (q[-1][1] + q[0][1]) / 2); pts = pts or [e]; q.append(e)
                for i in range(len(q) - 1):
                    c1 = q[i]; e = q[i + 1] if i == len(q) - 2 else ((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2)
                    for t in (.25, .5, .75, 1): pts.append(tuple((1 - t) ** 2 * p0[j] + 2 * t * (1 - t) * c1[j] + t * t * e[j] for j in (0, 1)))
                    p0 = e
            elif op == 'curveTo':
                p0 = pts[-1]; a1, a2, e = a
                for t in (.167, .333, .5, .667, .833, 1): pts.append(tuple((1 - t) ** 3 * p0[j] + 3 * t * (1 - t) ** 2 * a1[j] + 3 * t * t * (1 - t) * a2[j] + t ** 3 * e[j] for j in (0, 1)))
            elif op in ('closePath', 'endPath'):
                if len(pts) > 2: R.append(pts)
        Q = [(Polygon(r).buffer(0), Polygon(r).exterior.is_ccw) for r in R]; main = max(Q, key=lambda t: t[0].area)[1]  # 가장 큰 윤곽과 감긴 방향이 같으면 더하고 다르면 뺀다
        return U(*[q for q, a in Q if a == main]).difference(U(*[q for q, a in Q if a != main]))
    def cap(s): return s.raw('E').bounds[3]
    def glyph(s, c):
        g = scale(s.raw('O' if c == '0' and s.dot else c), s.k * s.sx * (.94 if c == '0' and s.dot else 1), s.k, origin=(0, 0)); g = g.buffer(s.b, join_style=1 if s.sk is None else 2, mitre_limit=2.5) if s.b else g
        return (skew(g, xs=s.sk, origin=(0, 0)) if s.sk else g), s.f['hmtx'][s.m[ord(c)]][0] * s.k * s.sx
    def text(s, t, tr=0, ad={}):
        x = 0; o = []
        for i, c in enumerate(t):
            g, a = s.glyph(c); o.append(translate(g, x, 0)); x += a + tr + ad.get(t[i:i + 2], 0)
        return o, x - tr
oleo = Font('OleoB.ttf', .7); lob = Font('Lobster.ttf', .9); yes = Font('Yesteryear.ttf', 2.2); grad = Font('Graduate.ttf', 4.2, 0, .94)
gs, W = oleo.text('Lions', -1.5); word('LIONS', gs)
gs, W = oleo.text('Landers', -1.2); word('LANDERS', gs, None, {'line': P((2, -20), (150, -26), (W - 22, -12), (150, -18), (0, -11)), 'star': star(W - 22, -14, 15, .24, 1.25)})
gs, W = lob.text('Bears', 0); word('BEARS', gs)
gs, W = yes.text('Eagles', 1.5); word('EAGLES', gs)
gs, W = grad.text('EAGLES', 5)
def arch(R, d=0):  # 글자마다 돌려서 아치 위에 놓는다
    def f(gs, W):
        o = []
        for g in gs: b = g.bounds; cx = (b[0] + b[2]) / 2; a = (cx - W / 2) / R; o.append(translate(rotate(translate(g, -cx, 0), -math.degrees(a), origin=(0, 0)), W / 2 + math.sin(a) * R, math.cos(a) * R - R))
        return o
    return f
word('EAGLESa', arch(620)(gs, W))
fl = Font('Lobster.ttf', 1.4); S_, _ = fl.glyph('S'); L_, _ = fl.glyph('L'); L_ = translate(L_, 60, -30); word('cSL', [S_], None, {'top': L_}); BB_ = U(S_, L_).bounds; word('cE', [yes.glyph('E')[0]]); word('cDs', [Font('Alfa.ttf', 0, 8).glyph('D')[0]])
# ---------- 숫자 ----------
def digits(w=24):
    a = w / 2; X = 66 - a; T_ = 100 - a; M = 51; c = 9; D = {}
    D['0'] = ch(0, 0, 66, 100, 13).difference(ch(w, w * .95, 66 - w, 100 - w * .95, 5)); D['1'] = U(box(22, 0, 22 + w, 100), P((4, 74), (4, 90), (24, 100), (24, 78)), box(6, 0, 62, 17))
    D['2'] = U(L(w, (a, 68), (a, T_ - 6), (a + 6, T_), (X - 7, T_), (X, T_ - 7), (X, 62), (X - 3, 56), (a, 28), (a, 12)), box(0, 0, 66, w * .9)); D['3'] = U(L(w, (a, 70), (a, T_ - 6), (a + 6, T_), (X - 7, T_), (X, T_ - 7), (X, 60), (X - 7, M), (24, M)), L(w, (24, M), (X - 7, M), (X, 43), (X, a + 7), (X - 7, a), (a + 6, a), (a, a + 6), (a, 30)))
    D['4'] = U(box(38, 0, 38 + w, 100), P((38, 100), (30, 100), (0, 42), (0, 20), (72, 20), (72, 40), (24, 40), (44, 80))); D['5'] = U(box(0, 100 - w * .92, 63, 100), box(0, 46, w, 100), L(w, (a, 52), (18, 58), (X - 7, 58), (X, 50), (X, a + 7), (X - 7, a), (a + 6, a), (a, a + 6), (a, 28)))
    D['6'] = U(L(w, (X, 72), (X, T_ - 6), (X - 6, T_), (a + 7, T_), (a, T_ - 7), (a, a + 7), (a + 7, a), (X - 7, a), (X, a + 7), (X, 46), (X - 7, 53), (a, 53))); D['7'] = U(box(0, 100 - w * .92, 68, 100), P((42, 80), (68, 80), (68, 78), (42, 0), (15, 0)))
    D['8'] = U(ch(0, 0, 66, 58, 12).difference(ch(w, w * .88, 66 - w, 58 - w * .8, 4)), ch(2, 42, 64, 100, 12).difference(ch(2 + w, 42 + w * .8, 64 - w, 100 - w * .88, 4))); D['9'] = rotate(D['6'], 180, origin=(33, 50))
    return {k: (v, 66 if k != '1' else 62) for k, v in D.items()}
# ---------- 내보내기 ----------
def path(g, tol=.35):
    if g is None: return ''
    g = g.simplify(tol); ps = list(g.geoms) if hasattr(g, 'geoms') else [g]; o = []
    for p in ps:
        if p.is_empty or p.area < 1.5: continue
        p = orient(p)
        for r in [p.exterior, *p.interiors]:
            c = [(round(x * 10), round(-y * 10)) for x, y in r.coords[:-1]]; s = 'M%d %dl' % c[0]; px, py = c[0]; q = []
            for x, y in c[1:]: q.append('%d %d' % (x - px, y - py)); px, py = x, y
            o.append(s + ' '.join(q).replace(' -', '-') + 'z')
    return ''.join(o)
W_ = {}
for k, (g, n, e) in WORDS.items(): b = BB_ if k == 'cSL' else g.bounds; W_[k] = dict(b=[round(b[0] * 10), round(-b[3] * 10), round(b[2] * 10), round(-b[1] * 10)], d=path(g), **({'n': path(n)} if n else {}), **{a: path(z) for a, z in e.items()})
def alpha(f, cs): return {c: [round(f.glyph(c)[1] * 10), path(f.glyph(c)[0])] for c in cs}
A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; dg = digits(); AL = {'c': {c: [round(a * 10) + 70, path(g)] for c, (g, a) in dg.items()}, 'b': alpha(grad, A + '0123456789'), 's': alpha(lob, A + A.lower())}
# 메이저리그 구단용: 이음 필기체(d), 굵은 필기체(o), 서부 활자(x), 고딕(g), 둥근 굵은 글자(f)
need = lambda *w: ''.join(sorted(set(''.join(w)) - {' '}))
AL['d'] = alpha(Font('Damion.ttf', 3.1), need('Dodgers', 'Royals', 'Braves', 'Mets', 'Phillies', 'Cardinals', 'Athletics', 'Nationals', 'Atlanta', 'Kansas City', 'Chicago', 'Tampa Bay'))
AL['o'] = alpha(oleo, need('Orioles', 'Marlins', 'Rays')); AL['x'] = alpha(Font('Sancreek.ttf', .8), need('REDSOXBOSTONPNYALF')); AL['g'] = alpha(Font('NewRocker.ttf', 1.0), 'DSox'); AL['f'] = alpha(Font('Fugaz.ttf', .5, -9), need('Blue Jays'))
AL['b'].update({'-': [460, path(box(6, 36, 40, 58))], '.': [300, path(box(4, 0, 26, 22))]})
wish = Point(0, 0).buffer(50, 48).difference(scale(Point(4, 0).buffer(27, 48), 1.05, 1.12)); wish = U(wish.difference(P((18, -24), (80, -24), (80, 24), (18, 24))), P((18, 40), (58, 22), (44, 8), (30, 20)), P((18, -40), (58, -22), (44, -8), (30, -20))); AL['x']['C'] = [1000, path(translate(wish, 50, 50))]
js = "/* 유니폼 글자 도형. tools/build_word.py 로 만든 파일이다(직접 고치지 않는다). 필기체와 아치 글자의 바탕: Oleo Script, Lobster, Yesteryear, Graduate, Alfa Slab One, Damion, Sancreek, New Rocker, Fugaz One (SIL OFL 1.1) */\n(function(){const G=window.FC.G4=window.FC.G4||{};G.WD=" + json.dumps(W_, separators=(',', ':')) + ";\nG.AL=" + json.dumps(AL, separators=(',', ':')) + ";})();\n"
open(OUT, 'w').write(js); print(len(js), 'bytes', {k: v['b'] for k, v in W_.items()})
if len(sys.argv) > 3:
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1500, 1500), '#fff'); d = ImageDraw.Draw(im); y = 10; x = 10
    def dr(g, x, y, s, col):
        for p in (list(g.geoms) if hasattr(g, 'geoms') else [g]):
            d.polygon([(x + a * s, y - b * s) for a, b in p.exterior.coords], fill=col)
            for r in p.interiors: d.polygon([(x + a * s, y - b * s) for a, b in r.coords], fill='#fff')
    for k, (g, n, e) in WORDS.items():
        b = g.bounds; s = 1.15 if k[0] != 'c' else 1.0; w = (b[2] - b[0]) * s + 40
        if x + w > 1490: x = 10; y += 175
        dr(g, x - b[0] * s + 10, y + 125, s, '#123'); n and dr(n, x - b[0] * s + 10, y + 125, s, '#f88'); [dr(z, x - b[0] * s + 10, y + 125, s, '#c22') for z in e.values()]; x += w
    x = 10; y += 175
    for c, (g, a) in dg.items(): dr(g, x, y + 125, 1.15, '#123'); x += a * 1.15 + 12
    x = 10; y += 150
    for c in '0123456789KIWOMEAGL': g, a = grad.glyph(c); dr(g, x, y + 100, .9, '#123'); x += a * .9
    im.crop((0, 0, 1500, y + 130)).save(sys.argv[3])
