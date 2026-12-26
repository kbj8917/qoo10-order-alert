# 풀카운트 27

실제 KBO와 메이저리그 구단, 선수로 즐기는 야구 시뮬레이션 게임입니다. 축구 게임 FM처럼 구단을 운영하는 감독 모드와, 한 선수의 커리어를 직접 뛰는 선수 모드가 있습니다.

비공식 팬메이드 게임입니다. KBO, 메이저리그, 각 구단, 선수와 관련이 없습니다.

## 실행

`index.html`을 브라우저로 열면 됩니다. 설치나 빌드가 필요 없습니다.

## 모드

- **감독 모드**: 10개 구단 중 하나를 맡습니다. 1군 엔트리, 타순, 수비 위치, 선발 로테이션, 불펜 보직, 훈련과 특훈, 전력 분석, 스카우트를 정하고 경기 중에 투수 교체, 대타, 번트, 도루를 지시합니다. 작전마다 득점과 승률이 어떻게 바뀌는지 보여 줍니다. 트레이드, FA, 외국인 선수, 신인 드래프트, 계약 연장, 군 입대, 구단 시설, 기자회견까지 여러 시즌이 이어집니다.
- **선수 모드**: 신인을 만들거나 실제 선수로 시작합니다. 포수 뒤 시점에서 조준하고 타이밍을 맞춰 직접 치고, 마운드에서는 구종과 코스를 골라 던집니다. 훈련, 특수능력, 감독의 신뢰, 라이벌, 2군, FA, 상무 입대, 명예의 전당이 있습니다.
- **바로 타석에 서기**: 9회말 2사 만루에서 바로 시작합니다.
- **친선 경기**: KBO 10개 구단과 메이저리그 30개 구단 가운데 두 팀을 골라 직접 치고 던지거나, 지휘하거나, 관전합니다.
- **홈런 더비**: 아웃 일곱 개 전에 담장을 넘기는 토너먼트입니다. 황금 공은 두 배로 셉니다.
- **도장깨기**: 세 명씩 나오는 후보에서 드림팀 열한 명을 뽑아 여덟 구단의 홈구장을 차례로 찾아갑니다. 이길 때마다 보상을 고릅니다.
- **선수 사진 넣기**: 처음 화면의 "선수 사진"에서 구단을 고르면 선수들이 한 화면에 나옵니다. 한 명을 고르고 사진을 고르거나 붙여넣거나 끌어다 놓으면 바로 들어가고, 사진이 없는 다음 선수로 넘어갑니다. 여러 장이나 폴더, zip째 넣으면 파일이나 폴더의 이름(선수 이름이나 KBO 선수 번호)으로 선수를 찾고, 한 선수의 사진이 여러 장이면 얼굴이 가장 크게 나온 것을 씁니다. 얼굴은 저절로 가운데에 맞춥니다. 넣은 사진은 선수 카드, 라인업, 선발 소개, 중계 자막, 구장 전광판에 나옵니다. 사진은 그 기기에만 저장되며, 3D로 움직이는 선수의 얼굴은 가상 인물이라 바뀌지 않습니다.
- **명장면 도전**: 승부가 갈리는 열다섯 장면에서 별을 모읍니다.
- **기록실**: 직접 친 타석과 던진 타석의 최고 기록을 모읍니다. 업적 51개를 이루면 방망이와 타구 궤적 색이 열립니다.

경기는 3D 야구장에서 중계 화면으로 진행되고, 캐스터와 해설의 음성이 함께 나옵니다. 그래픽을 쓸 수 없는 기기에서는 2D로 바뀝니다.

## 저장

하루가 지날 때마다 브라우저에 자동으로 저장합니다. 설정에서 저장 코드를 만들면 다른 기기로 옮길 수 있습니다.

## 자료

- 선수 기록은 공개 데이터셋 [KBO Play-by-Play](https://huggingface.co/datasets/slothman3878/kbo_playbyplay)(CC BY 4.0)의 2023~2026 시즌 자료를 다시 집계해 만들었습니다. KBO 공식 기록과 조금 다를 수 있습니다.
- 2027 시즌 소속은 2026년 12월까지 보도된 이적을 반영했습니다.
- 메이저리그 선수는 [Dugout Nightly](https://dugoutnightly.com)(CC BY 4.0)의 2026 기록, [Lahman Baseball Database](https://sabr.org/lahman-database/)(CC BY-SA 3.0)의 2024~2025 기록과 신상, [Chadwick Register](https://github.com/chadwickbureau/register)(ODC-BY 1.0), [Statcast 투구 자료](https://huggingface.co/datasets/Jensen-holm/statcast-era-pitches)(MIT)를 다시 집계해 만들었습니다. `js/data-mlb.js`는 CC BY-SA 3.0입니다. KBO와의 수준 차이는 추정한 값입니다.
- 등번호, 나이, 수비와 주력, 잠재력, 구종 구성, 일부 연봉, 군 복무 여부는 추정값이거나 게임을 위한 설정입니다. 실제와 다를 수 있습니다.
- 신인, 새 외국인 선수, 감독과 구단 직원은 모두 가상 인물입니다.
- 선수와 관중의 얼굴, 구장 밖 풍경과 나무, 광고판의 사진은 모두 이미지 생성 모델(FLUX.2 [klein] 4B)로 지어낸 그림입니다. 선수 얼굴은 지어낸 사람의 얼굴이며 실제 선수의 사진을 쓰거나 본뜨지 않았습니다. 널리 알려진 얼굴형, 체격, 피부 톤, 수염, 머리 모양, 안경, 장비 색 같은 특징만 대략 맞췄고 일부는 추정입니다. KBO 유니폼은 2026 시즌 영상을 보며 색과 배치를 맞춰 새로 그렸고, 메이저리그 유니폼과 야구장은 색과 특징만 살려 단순하게 만들었습니다. 구단 로고 파일과 후원사 표시는 쓰지 않았습니다.
- 머리 모형은 [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit)(MIT), 몸 모형은 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)(MIT)를 고쳐 만들었습니다. 하늘·흙·잔디의 바탕은 Poly Haven과 ambientCG의 CC0 자료입니다. 자세한 조건은 [LICENSES.md](LICENSES.md)에 있습니다.
- 투구와 타격 동작은 [The OpenBiomechanics Project](https://openbiomechanics.org)(Driveline Baseball)의 기록을 바꾼 것입니다. **CC BY-NC-SA 4.0이라 비영리로만 쓸 수 있고**, 원본에는 프로 스포츠 단체와 금융 분석 회사 관계자의 사용을 막는 조건이 더 붙어 있습니다. 전문은 [LICENSES.md](LICENSES.md)에 있습니다.
- 달리기와 걷기 등은 [CMU 모션캡처 자료](http://mocap.cs.cmu.edu)를 바꾼 것입니다.
- 관중과 타구 소리는 [FSD50K](https://zenodo.org/records/4060432)에 실린 CC0 녹음을 편집했습니다. 녹음한 이는 eeease, djnicke, benfree, FoolBoyMedia, jasinski, HowardV, phmiller42, blaukreuz, casemundy, Anthousai, newagesoup, stomachache, SoundCollectah입니다.
- 캐스터, 해설, 심판, 관중이 외치는 이름은 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3)로 만든 **합성 음성**이며 실제 인물의 목소리가 아닙니다. 이 음성을 쓸 때는 합성 음성이라는 표시를 함께 두어야 합니다(OpenRAIL-M).
- 3D 그림에는 [three.js](https://threejs.org) r160(MIT)을 씁니다.

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `js/util.js` `js/ratings.js` | 난수, 날짜, 한국어 조사, 능력치 계산 |
| `js/data-teams.js` `js/data-players.js` | 구단, 구장, 선수 자료 |
| `js/data-mlb-teams.js` `js/data-mlb.js` | 메이저리그 구단과 선수 자료(만들어진 파일) |
| `js/engine.js` `js/squad.js` `js/text.js` | 타석 단위 경기 시뮬레이션, 선수 기용, 중계 문장 |
| `js/league.js` `js/market.js` `js/names.js` | 일정, 순위, 포스트시즌, 성장, 이적 시장, 가상 인물 |
| `js/atbat.js` `js/career.js` | 투구 하나하나의 계산, 선수 모드 커리어 |
| `js/data-splits.js` `js/traits.js` `js/depth.js` | 코스별·상황별 기록, 특수능력, 특훈·분석·스카우트·시설 |
| `js/advice.js` `js/cast.js` | 작전별 기대 득점과 승률, 캐스터와 해설의 말 |
| `js/g4-*.js` `m3/` | 사람 모형, 유니폼, 장비, 동작, 구장, 후처리와 그 자료(만들어진 파일) |
| `js/data-looks.js` | 선수별 키, 체격, 피부 톤, 수염, 안경 같은 특징 |
| `js/g3-*.js` `js/lib/three.min.js` | 3D 무대, 카메라, 타구와 수비 연출, 선수 사진 |
| `js/art.js` `js/field.js` `js/duel.js` | 모자와 유니폼, 2D 야구장과 타석 화면 |
| `js/sound.js` `js/voice.js` `snd/` | 소리 재생, 묶음 속 조각의 위치(만들어진 파일), MP3 묶음 |
| `js/save.js` | 브라우저·계정 저장, 저장 코드 |
| `js/ui*.js` `js/charts.js` `js/main.js` `css/` | 화면과 도표 |
| `js/who.js` | 이름으로 선수 찾기. 사진 파일의 이름과 찾기 칸에 함께 쓰며, 영어 이름과 여러 표기, 구단 이름, 선수 번호까지 알아봅니다 |
| `js/pics.js` `m3/s-find.js` | 사용자가 넣은 선수 사진의 보관과 자리 맞추기, 사진에서 얼굴 자리를 찾는 자료([pico](https://github.com/nenadmarkus/pico), MIT) |
| `js/g4-plate.js` `m3/p-*.js` | 3D를 쓸 수 없을 때의 선수 초상. 미리 그려 둔 얼굴에 구단 옷과 모자를 입힙니다. 머리색이나 수염이 그 얼굴 그림과 눈에 띄게 다른 선수는 얼굴을 따로 그려 둡니다 |
| `tools/` | 선수 자료를 만드는 스크립트와 엔진 검증 |

엔진이 실제 리그 평균에 맞는지 확인하려면 `node tools/sim-check.js 5`를 실행합니다.

얼굴이나 셰이더, 선수의 머리·수염(`js/data-feat.js`, `js/data-looks.js`)을 바꿨다면 `node tools/plates.cjs . <작업 폴더>`를 끝날 때까지(종료 코드 0) 되풀이해 `m3/p-*.js`를 다시 만듭니다. Playwright와 Chromium이 있어야 합니다.
