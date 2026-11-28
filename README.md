# qoo10-order-alert

Qoo10 Japan 신규 주문 → 텔레그램 알림 (표준 라이브러리만 사용, GitHub Actions 5분 간격).

## 실행
```
python qoo10_alert.py            # 1회 확인 (Actions)
python qoo10_alert.py --loop     # 계속 실행 (PC)
python qoo10_alert.py --test     # API 연결 테스트 (더미 알림 전송)
python qoo10_alert.py --probe    # 배송/클레임 API 점검 (건수만 출력, 개인정보 없음)
```

> `qoo10_alert.txt`는 예전 workflow(`python qoo10_alert.txt`) 호환용 진입점이다. 실제 코드는 `qoo10_alert.py`.
> workflow를 `python qoo10_alert.py`로 바꾸려면 GitHub App에 `workflows` 쓰기 권한이 필요하다.

## 알림 종류
- 🛒 **신규 주문**: 요약(상품·옵션별 발주 수량) + 건별 카드(상품 사진). 1·2(미처리) 상태만 대상.
- 💳 **결제완료 (발주 가능!)**: 1(배송대기) → 2(배송요청) 전환 시.
- ❌ **주문 취소/클레임**: 직전 1·2였던 주문이 조회 목록에서 사라지고 `ShippingBasic.GetClaimInfo_v2`로 취소/반품이 확인될 때(클레임 API 장애 시 판정 보류, lookback 밖 자연 만료는 추적만 종료).

## 카드 구성
- 상품/옵션 한글 번역(+원문), 수량, 금액, 수령인(구매자와 다를 때), 📝 배송메모, 상태
- 💰 예상정산·순마진: 시트 `buy_krw` + 주문 엔화 금액 → `total × 0.9 × 환율(JPY→KRW)` − `buy_krw × 수량` (수수료 10% 가정)
- 🔗 매입처 · 최저가 · 큐텐상품 하이퍼링크 (텔레그램 HTML 모드, 실패 시 평문 폴백)
- 사진 캡션 1024자 제한: 넘치면 제목/옵션을 줄여 사진이 탈락하지 않게 함

## 상태 파일 `seen_orders.json`
```json
{"seen": ["주문번호", ...], "statuses": {"주문번호": "1"}, "dates": {"주문번호": "주문일시"}, "claims": {"주문번호": "3"}}
```
- `seen`만 있는 구버전 캐시는 현재 조회 상태로 조용히 초기화한다(중복 알림 없음).
- 캐시가 아예 없으면(최초/캐시 만료) 최근 15분 주문만 신규로 알린다.

## 환경변수
`QOO10_SAK` 또는 `QOO10_API_KEY`+`QOO10_USER_ID`+`QOO10_PASSWORD`, `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID`,
`SHEET_WEBHOOK_URL`(마진/매입처 시트), `DISCORD_WEBHOOK_URL`(선택), `LOOKBACK_DAYS`(기본 3), `QOO10_STATUSES`(기본 `1,2,3,4,5`), `STATE_FILE`(기본 `seen_orders.json`).
