# qoo10-order-alert

Qoo10 Japan 신규 주문 → 텔레그램 알림 (표준 라이브러리만 사용, GitHub Actions 5분 간격).

## 실행
```
python qoo10_alert.py            # 1회 확인 (Actions)
python qoo10_alert.py --loop     # 계속 실행 (PC)
python qoo10_alert.py --test     # API 연결 테스트 (더미 알림 전송)
python qoo10_alert.py --probe    # 배송/클레임 API 점검 (건수만 출력, 개인정보 없음)
```

> 이전에는 alert.yml이 `python qoo10_alert.txt`를 실행했다. 지금은 `python qoo10_alert.py`를 실행하고, 중복 구현이던 `qoo10_alert.txt`는 제거했다.

## 알림 종류
- 🛒 **신규 주문**: 요약(상품·옵션별 발주 수량) + 건별 카드(상품 사진). 1·2(미처리) 상태만 대상.
- 💳 **결제완료 (발주 가능!)**: 1(배송대기) → 2(배송요청) 전환 시.
- ❌ **주문 취소/클레임**: 직전 1·2였던 주문이 조회 목록에서 사라지고 `ShippingBasic.GetClaimInfo_v2`로 취소/반품이 확인될 때(클레임 API 장애 시 판정 보류, lookback 밖 자연 만료는 추적만 종료).

## 카드 구성
- 상품/옵션 한글 번역(+원문), 수량, 금액, 수령인(구매자와 다를 때), 📝 배송메모, 상태
- 금액: `금액: ¥2,158 + 배송 ¥590` — 물건 대금(수량 합계, 판매자 할인 반영)과 고객 결제 배송비를 나눠 표기
- 💰 예상정산·마진: 시트 `buy_krw` + 주문 엔화 금액 → `정산 = (물건 대금 total + 고객 결제 배송비 ShippingRate) × (1 − 수수료율) × 환율`, `마진 = 정산 − buy_krw × 수량 − 국제배송비 × 수량`
  - 정산 기준을 `total`만으로 잡으면 고객이 낸 배송비가 빠져 주문마다 마진이 과소 계상된다(실측 187/195건 `ShippingRate` 590~1,230엔). 시트 `마진 리스팅` N열 수식 `(판매가 M + 고객 결제 배송비 E)`와 같은 기준으로 맞췄다.
  - Qoo10 `total` = `orderPrice(단가) × orderQty − discount(판매자 할인)` = **수량 합계 금액**(고객 배송비 미포함). 따라서 `total`에 수량을 다시 곱하지 않고, 매입가·국제배송비에만 수량을 곱한다. `Cart_Discount_Qoo10`(큐텐 부담 쿠폰)은 `total`에 반영되지 않는다.
  - 국제배송비가 반영된 경우: `순마진 약 X원 (물건 ¥1,998+배송 ¥590 · 해외배송 4,990원 · 수수료 16%·환율 8.37)`
  - 시트/설정에 국제배송비가 없어 0원인 경우: `해외배송비 제외 마진 약 X원 (물건 ¥1,998+배송 ¥590 · 수수료 16%·환율 8.37)` — 해외배송비를 빼면 적자인 주문을 흑자로 오해하지 않게 '순마진'이라 쓰지 않는다
  - 시트가 계산한 `margin_krw`가 함께 내려오면 줄 끝에 `· 시트 마진 Z원` 추가
  - 수수료율: `listing.fee_rate`/`qoo10_fee_rate` → `QOO10_FEE_RATE` → 10% (16·0.16 표기 모두 허용)
  - 국제배송비: `listing.shipping_krw`/`intl_ship_krw`/`delivery_krw` → `QOO10_INTL_SHIP_KRW` → 0원 (단가 기준 × 수량)
  - 현재 Apps Script `doGet`은 `row`/`ko_title`/`url`/`buy_krw`만 내려주므로 배송비는 0(미포함)으로 표기된다. 시트 K열(해외배송비)·N/P열(최종이익)을 `shipping_krw`/`margin_krw`로 함께 내려주도록 Apps Script를 확장하면 그때부터 `순마진`·`시트 마진`이 자동으로 붙는다.
- 🔗 매입처 · 최저가 · 큐텐상품 하이퍼링크 (텔레그램 HTML 모드, 실패 시 평문 폴백)
- 사진 캡션 1024자 제한: 넘치면 제목/옵션을 줄여 사진이 탈락하지 않게 함
- HTML 이스케이프는 `format_order` 안에서 한 번만 한다(`status_line`은 원문으로 넘긴다) — 이중 `&amp;` 없음
- ❌ 취소/클레임 카드: `itemTitle`/`ItemName`/`GoodsName`, `option`/`OptionName`, `orderQty`/`Qty`/`Quantity`, `total`/`TotalPrice`/`ClaimPrice`, `orderDate`/`ClaimDate`, `claimReason`/`CancelReason` 등 필드명 차이를 흡수한다. claim API가 `orderNo`만 돌려줘도 `헤더 → 주문번호 → 클레임 상태` 3줄로 깔끔하게 렌더링된다.

## 단위 테스트
```
python3 -m unittest discover -s tests -t .     # 표준 라이브러리 unittest만 사용
```
- `tests/test_margin.py`: 정산 기준(물건+고객배송비), 수량 합계 `total`, 수수료율 표기, 해외배송비 미포함 라벨, 카드 금액 줄, 캡션 1024자 제한.

## 상태 파일 `seen_orders.json`
```json
{"seen": ["주문번호", ...], "statuses": {"주문번호": "1"}, "dates": {"주문번호": "주문일시"}, "claims": {"주문번호": "3"}}
```
- `seen`만 있는 구버전 캐시는 현재 조회 상태로 조용히 초기화한다(중복 알림 없음).
- 캐시가 아예 없으면(최초/캐시 만료) 최근 15분 주문만 신규로 알린다.

## 환경변수
`QOO10_SAK` 또는 `QOO10_API_KEY`+`QOO10_USER_ID`+`QOO10_PASSWORD`, `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID`,
`SHEET_WEBHOOK_URL`(마진/매입처 시트), `DISCORD_WEBHOOK_URL`(선택), `LOOKBACK_DAYS`(기본 3), `QOO10_STATUSES`(기본 `1,2,3,4,5`), `STATE_FILE`(기본 `seen_orders.json`),
`QOO10_FEE_RATE`(큐텐 수수료율, 기본 `0.10`), `QOO10_INTL_SHIP_KRW`(국제배송비 원, 기본 `0` = 미포함 표기).
