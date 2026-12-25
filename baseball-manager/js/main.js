/* 시작 */
(function () {
  'use strict';
  const FC = window.FC, U = FC.UI, A = U.act, ti = A.title;
  A.title = async () => { U.G = null; if (U.S && U.S.mode === 'fr') { U.S = null; U.close(); return U.go('title'); } return ti(); };
  const start = async d => {
    U.go('title'); FC.Sv.init(); /* 페이지가 새 판으로 바뀌면 하던 게임을 이어서 연다 */
    if (d && d.code) { try { U.open(await FC.Sv.unpack(d.code)); if (d.v && U.views[d.v] && !['match', 'pre', 'post'].includes(d.v)) U.go(d.v); } catch (e) { /* 처음 화면에 머문다 */ } }
  };
  /* 초상에 그릴 선수: 지금 게임, 외국인 시장, 드래프트 후보, 만들고 있는 선수, 미리보기 순으로 찾는다 */
  const inList = (a, id) => Array.isArray(a) ? a.find(x => x && x.id === id) : a && a[id];
  FC.Face.init(id => { const S = U.S, f = x => x && x.pl[id]; return f(S) || (S && (inList(S.fm, id) || (S.draft && inList(S.draft.cls, id)))) || (U.mk && U.mk[id]) || f(U._pv); });
  const hot = window.claude && window.claude.hot;
  try { if (hot && hot.snapshot) hot.snapshot(() => U.S && U.S.mode !== 'fr' && FC.Sv.last && FC.Sv.last.id === U.S.id ? { code: FC.Sv.last.code, v: U.v } : {}); } catch (e) { /* 지원하지 않는 환경 */ }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  /* 화면을 떠날 때 저장하고, 돌아왔을 때 다른 탭이나 기기에서 더 진행한 저장이 있으면 묻는다 */
  let told = 0; document.addEventListener('visibilitychange', async () => {
    const S = U.S, V = FC.Sv; if (!S || S.mode === 'fr' || U.G) return; if (document.visibilityState === 'hidden') return V.leave(S).catch(() => { });
    const c = await V.peek(S.id).catch(() => null), at = V.seen[S.id]; if (!c || !at || c.at < at + 1500 || c.at === told || U.S !== S || U.G || document.visibilityState === 'hidden') return; told = c.at;
    if (await U.ask('다른 곳에서 더 진행한 저장이 있습니다', '다른 탭이나 기기에서 이 게임을 더 진행했습니다. 이 화면으로 계속하면 그 진행을 덮어쓰게 됩니다.', [['이 화면으로 계속', 0], ['새 저장 불러오기', 1, 'p']])) U.act.load(S.id);
  });
})();
