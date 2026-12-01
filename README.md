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
- 💰 예상정산·마진은 **3줄 블록**으로 보여준다: 매입가 + 주문 엔화 금액 → `정산 = (물건 대금 total + 고객 결제 배송비 ShippingRate) × (1 − 수수료율) × 환율`, `마진 = 정산 − 매입가 × 수량 − 국제배송비 × 수량`
  - 1줄(정산금액, 고객 배송비 포함·수수료 차감) `💵 예상정산: 18,193원 (물건 ¥1,998+배송 ¥590 · 수수료 16% -3,465원 · 환율 8.37)` — 고객 배송비가 0이면 `+배송` 생략
  - 2줄(내 비용) `🧾 내 비용: 19,890원 (구매 14,900원 + 국제배송 4,990원)` — 수량 2 이상이면 `구매 74,900원(14,900×5)`, 국제배송비가 추정치면 `(추정)`, 0원이면 `국제배송 미입력`
  - 3줄(차액) `📈 순마진: +3,837원 (17.7%)` / 적자면 `📉 순마진: -1,697원 (-7.8%)` — 마진율은 `margin / (물건+배송 엔화 × 환율) × 100`(정산금액 대비)
  - 시트가 계산한 `margin_krw`가 함께 내려오면 3줄 끝에 `· 시트 12,345원` 추가
  - **매입가는 '확보된 유효 가격 중 최저가'로 계산한다**(알림 발송 순간에만 조회). 후보는 ① 시트 매입가(J열) ② 시트 `상품 URL`(H/Q열)·`비교URL`(Y열)의 실시간 판매가(최대 2개) ③ 네이버 쇼핑 최저가다.
    - URL이 2개면 H/Q열에 줄바꿈·공백·쉼표로 나열하거나, Y열(`비교URL`)에 두 번째 매입처 URL을 넣으면 된다(웹훅 응답 `urls[0..1]`).
    - 각 URL은 4초 타임아웃으로 JSON-LD `price` → meta `product:price:amount` → 몰 내장 `salePrice` 순으로 읽는다. 해외 IP(GitHub Actions)에서는 403·418·429로 막히는 몰이 많고, 그때는 `URL1 차단(403)`처럼 표시하고 시트 값으로 넘어간다.
    - 실시간 값이 시트 매입가의 절반보다 싸면 다른 옵션·상품을 잘못 집은 것으로 보고 버린다(`URL1 무시(급락)`) — 잘못 낮은 매입가가 마진을 부풀려 발주 판단을 망치는 것을 막는다.
  - 카드에는 근거 한 줄이 붙는다: `🏷 최저 매입가: 7,956원 (시트 기준 · URL1 차단(403) · 네이버 미설정)`
  - **예상 해외배송비**: 시트 K열 값이 0보다 크면 그대로, 비었거나 0이면 상품명 키워드로 추정해 `국제배송 4,990원(추정)`으로 표기한다(대용량·세트 8,500 / 스킨케어·로션 6,506 / 립·틴트·아이라이너 등 소형 4,990 / 기본 5,500).
  - **네이버 쇼핑 최저가**: `NAVER_CLIENT_ID`·`NAVER_CLIENT_SECRET`가 있으면 공식 검색 API(`/v1/search/shop.json`)를 쓰고, 없거나 실패하면 키 없이 쇼핑 검색 JSON을 한 번 시도한다(클라우드 IP에서는 대개 `차단(418)`). 네이버 개발자센터의 '쇼핑' 검색 API는 2026-07-31 종료 안내가 있어 404(SE05)가 오면 종료로 보고 넘어간다.
  - 조회를 끄려면 `PRICE_LOOKUP=0`, 네이버 키 없는 폴백만 끄려면 `NAVER_SCRAPE_FALLBACK=0`.
  - 정산 기준을 `total`만으로 잡으면 고객이 낸 배송비가 빠져 주문마다 마진이 과소 계상된다(실측 187/195건 `ShippingRate` 590~1,230엔). 시트 `마진 리스팅` N열 수식 `(판매가 M + 고객 결제 배송비 E)`와 같은 기준으로 맞췄다.
  - Qoo10 `total` = `orderPrice(단가) × orderQty − discount(판매자 할인)` = **수량 합계 금액**(고객 배송비 미포함). 따라서 `total`에 수량을 다시 곱하지 않고, 매입가·국제배송비에만 수량을 곱한다. `Cart_Discount_Qoo10`(큐텐 부담 쿠폰)은 `total`에 반영되지 않는다.
  - 국제배송비가 반영된 경우: 3줄 모두 표기(위 예시). 시트/설정에 국제배송비가 없어 0원인 경우: 3줄 라벨이 `📉 해외배송비 제외 마진`으로 바뀌고 2줄에 `국제배송 미입력`이 붙는다 — 해외배송비를 빼면 적자인 주문을 흑자로 오해하지 않게 '순마진'이라 쓰지 않는다
  - 수수료율: `listing.fee_rate`/`qoo10_fee_rate` → `QOO10_FEE_RATE` → 10% (16·0.16 표기 모두 허용)
  - 국제배송비: `listing.shipping_krw`/`intl_ship_krw`/`delivery_krw` → `QOO10_INTL_SHIP_KRW` → 0원 (단가 기준 × 수량)
  - Apps Script `doGet`(v6 라이브)은 `row`/`ko_title`/`url`/`url2`/`urls`/`buy_krw`/`shipping_krw`/`margin_krw`/`fee_rate`를 내려준다. `url2`(Y열 비교URL)·`urls`는 `docs/google_apps_script_webhook.gs` 최신본을 Apps Script에 붙여 '새 버전'으로 재배포해야 실제로 내려온다(H/Q열에 URL 2개를 직접 넣으면 재배포 없이도 동작).
- 🔗 매입처 · 최저가 · 큐텐상품 하이퍼링크 (텔레그램 HTML 모드, 실패 시 평문 폴백)
- 사진 캡션 1024자 제한: 넘치면 제목/옵션을 줄여 사진이 탈락하지 않게 함
- HTML 이스케이프는 `format_order` 안에서 한 번만 한다(`status_line`은 원문으로 넘긴다) — 이중 `&amp;` 없음
- ❌ 취소/클레임 카드: `itemTitle`/`ItemName`/`GoodsName`, `option`/`OptionName`, `orderQty`/`Qty`/`Quantity`, `total`/`TotalPrice`/`ClaimPrice`, `orderDate`/`ClaimDate`, `claimReason`/`CancelReason` 등 필드명 차이를 흡수한다. claim API가 `orderNo`만 돌려줘도 `헤더 → 주문번호 → 클레임 상태` 3줄로 깔끔하게 렌더링된다.

## 단위 테스트
```
python3 -m unittest discover -s tests -t .     # 표준 라이브러리 unittest만 사용
```
- `tests/test_margin.py`: 정산 기준(물건+고객배송비), 수량 합계 `total`, 3줄 마진 블록(정산·내 비용·순마진), 수수료율 표기, 해외배송비 미포함 라벨, 카드 금액 줄, 캡션 1024자 제한, URL 1~2개 파싱·최저가 선택·차단 시 시트 폴백, 예상 해외배송비 자동 추정.

## 상태 파일 `seen_orders.json`
```json
{"seen": ["주문번호", ...], "statuses": {"주문번호": "1"}, "dates": {"주문번호": "주문일시"}, "claims": {"주문번호": "3"}}
```
- `seen`만 있는 구버전 캐시는 현재 조회 상태로 조용히 초기화한다(중복 알림 없음).
- 캐시가 아예 없으면(최초/캐시 만료) 최근 15분 주문만 신규로 알린다.

## 환경변수
`QOO10_SAK` 또는 `QOO10_API_KEY`+`QOO10_USER_ID`+`QOO10_PASSWORD`, `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID`,
`SHEET_WEBHOOK_URL`(마진/매입처 시트), `DISCORD_WEBHOOK_URL`(선택), `LOOKBACK_DAYS`(기본 3), `QOO10_STATUSES`(기본 `1,2,3,4,5`), `STATE_FILE`(기본 `seen_orders.json`),
`QOO10_FEE_RATE`(큐텐 수수료율, 기본 `0.10`), `QOO10_INTL_SHIP_KRW`(국제배송비 원, 기본 `0` = 추정 사용),
`NAVER_CLIENT_ID`+`NAVER_CLIENT_SECRET`(네이버 쇼핑 최저가, 선택), `PRICE_LOOKUP`(기본 `1`, `0`이면 URL·네이버 조회 안 함),
`NAVER_SCRAPE_FALLBACK`(기본 `1`, `0`이면 키 없는 네이버 폴백 안 함), `LIVE_PRICE_TIMEOUT`(URL 조회 타임아웃 초, 기본 `4`).

> 워크플로가 `S: ${{ toJSON(secrets) }}`로 **모든** Secrets를 넘기므로, `NAVER_CLIENT_ID`·`NAVER_CLIENT_SECRET`를 저장소 Secrets에 추가하면 워크플로 수정 없이 바로 환경변수로 들어온다(추가한 실행부터 적용).
