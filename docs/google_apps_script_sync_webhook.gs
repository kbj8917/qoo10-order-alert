/**
 * 큐텐 자동연동 웹훅 (무신사 · 올리브영 → '마진 리스팅' 시트)
 *
 * 기존 주문 알림/페이지 갈이용 웹훅(AKfycbyGUJj4…)과 **별개 프로젝트**로 배포한다.
 * 그래야 새 기능이 주문 알림에 영향을 주지 않는다.
 *
 * 배포 방법
 *   1) script.google.com → 새 프로젝트 → 이름: "큐텐 자동연동 웹훅"
 *   2) 이 파일 내용 전체를 Code.gs 에 붙여넣고 저장(Ctrl+S)
 *   3) 배포 → 새 배포 → 유형: 웹 앱
 *        설명: v1
 *        다음 사용자 인증 정보로 실행: 나
 *        액세스 권한이 있는 사용자: 모든 사용자
 *   4) 웹 앱 URL(.../exec)을 복사 → GitHub Secrets 의 SHEET_SYNC_WEBHOOK_URL 에 등록
 *
 * 지원 액션
 *   GET  ?action=rows&mall=musinsa|olive_young&status=판매중[,판매중 (품절)]
 *        → 행 목록(A,B,C,D,E,F,G,H,I,J,K,M,R,T,U,Y,AA + row)
 *   POST {action:"sync", updates:[{row, set:{I,M,R,AA}, ensure_j:true}]}
 *        → 셀 값 반영(수식이 사는 H·T·U 열은 쓰지 않는다)
 *
 * 안전 원칙
 *   - 쓰기 가능 열은 I(9)·J(10)·M(13)·R(18)·AA(27) 뿐이다.
 *   - set 값이 "=" 로 시작하는 수식은 무시한다(수식 주입 금지).
 *   - J 열은 수식이 비어 있을 때만 표준 수식으로 복구한다(직접 입력값은 보존).
 */

var SS_ID = '1rdTk4RShQoEXTD9mN-2RqKPXKjlakR3OwH9bIcsfPeY';
var SYNC_WRITABLE = { 9: 'I', 10: 'J', 13: 'M', 18: 'R', 27: 'AA' };
var HOSTS = { musinsa: ['musinsa.com'], olive_young: ['oliveyoung.co.kr'], oliveyoung: ['oliveyoung.co.kr'] };

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SpreadsheetApp.openById(SS_ID);
  return ss.getSheetByName('마진 리스팅') || ss.getSheets()[0];
}

function doGet(e) {
  try {
    var p = (e && e.parameter) ? e.parameter : {};
    var action = String(p.action || 'rows');
    if (action === 'ping') return out_({ ok: true, pong: new Date().toISOString(), version: 'v1' });
    if (action !== 'rows') return out_({ ok: false, error: '알 수 없는 action: ' + action });

    var mall = String(p.mall || '').toLowerCase();
    var hosts = HOSTS[mall];
    if (!hosts) return out_({ ok: false, error: 'mall 파라미터가 필요합니다(musinsa|olive_young)' });

    var wanted = String(p.status || '판매중').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var wantSet = {};
    for (var i = 0; i < wanted.length; i++) wantSet[wanted[i]] = true;

    var sh = sheet_();
    var last = sh.getLastRow();
    if (last < 2) return out_({ ok: true, rows: [] });

    var vals = sh.getRange(2, 1, last - 1, 27).getValues();
    var order = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O',
                 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA'];
    var keep = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'M', 'R', 'T', 'U', 'Y', 'AA'];
    var idx = {};
    for (var k = 0; k < keep.length; k++) idx[keep[k]] = order.indexOf(keep[k]);

    var rows = [];
    for (var r = 0; r < vals.length; r++) {
      var v = vals[r];
      if (!wantSet[String(v[20] || '').trim()]) continue;              // U열 큐텐 판매상태
      var urls = (String(v[7] || '') + ' ' + String(v[16] || '') + ' ' + String(v[24] || '')).toLowerCase();
      var hit = false;
      for (var h = 0; h < hosts.length; h++) { if (urls.indexOf(hosts[h]) >= 0) { hit = true; break; } }
      if (!hit) continue;
      var o = { row: r + 2 };
      for (var q = 0; q < keep.length; q++) o[keep[q]] = v[idx[keep[q]]];
      rows.push(o);
    }
    return out_({ ok: true, mall: mall, count: rows.length, rows: rows });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (String(payload.action || '') !== 'sync') return out_({ ok: false, error: 'action=sync 만 지원합니다' });
    var updates = payload.updates || [];
    if (!updates.length) return out_({ ok: true, updated: 0, failed: 0 });

    var sh = sheet_();
    var last = sh.getLastRow();
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    var updated = 0, failed = 0, errors = [];
    try {
      for (var i = 0; i < updates.length; i++) {
        var u = updates[i] || {};
        var row = Number(u.row);
        if (!row || row < 2 || row > last) { failed++; errors.push('row 범위 밖: ' + u.row); continue; }
        var set = u.set || {};
        try {
          for (var colKey in set) {
            var up = String(colKey).toUpperCase();
            var col = up === 'AA' ? 27 : (up.length === 1 ? up.charCodeAt(0) - 64 : 0);
            if (!SYNC_WRITABLE[col]) { errors.push('쓸 수 없는 열: ' + colKey); continue; }
            var val = set[colKey];
            if (val === null || val === undefined || val === '') continue;
            if (typeof val === 'string' && val.charAt(0) === '=') continue;
            sh.getRange(row, col).setValue(val);
          }
          if (u.ensure_j) {
            var jc = sh.getRange(row, 10);
            if (!jc.getFormula()) {
              jc.setFormula('=IF(ISNUMBER(I' + row + '),I' + row + '*0.9,IF(R' + row + '="","",R' + row + '))');
            }
          }
          updated++;
        } catch (err) {
          failed++;
          errors.push('row ' + row + ': ' + String(err));
        }
      }
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return out_({ ok: true, updated: updated, failed: failed, errors: errors.slice(0, 20) });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}
