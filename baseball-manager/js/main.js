/* 시작 */
(function () {
  'use strict';
  const FC = window.FC, U = FC.UI, A = U.act, ti = A.title;
  A.title = async () => { U.G = null; if (U.S && U.S.mode === 'fr') { U.S = null; U.close(); return U.go('title'); } return ti(); };
  const start = async d => {
    U.go('title'); FC.Sv.init(); /* 페이지가 새 판으로 바뀌면 하던 게임을 이어서 연다 */
    if (d && d.code) { try { U.open(await FC.Sv.unpack(d.code)); if (d.v && U.views[d.v] && !['match', 'pre', 'post'].includes(d.v)) U.go(d.v); } catch (e) { /* 처음 화면에 머문다 */ } }
  };
  FC.Face.init(id => { const f = S => S && S.pl[id]; return f(U.S) || f(U._pv); });
  const hot = window.claude && window.claude.hot;
  try { if (hot && hot.snapshot) hot.snapshot(() => U.S && U.S.mode !== 'fr' && FC.Sv.last && FC.Sv.last.id === U.S.id ? { code: FC.Sv.last.code, v: U.v } : {}); } catch (e) { /* 지원하지 않는 환경 */ }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && U.S && U.S.mode !== 'fr' && !U.G) FC.Sv.save(U.S, true); });
})();
