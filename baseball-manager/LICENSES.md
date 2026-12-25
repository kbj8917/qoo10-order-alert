# 쓰인 자료와 이용 조건

이 폴더에는 다른 사람이 만든 자료를 고쳐 쓴 파일이 들어 있습니다. 파일마다 아래 조건이 따로 붙습니다.

## 사람 모형 — Microsoft Rocketbox (MIT)

- 쓰인 곳: `m3/m-body.js`(몸과 손), `m3/m-cloth.js`(옷을 재단할 때 쓴 몸의 바탕), `m3/m-fold.js`(같은 몸 위에서 계산한 옷 주름), `m3/p-b.js`(그 몸을 미리 그려 둔 초상)
- 원본: https://github.com/microsoft/Microsoft-Rocketbox , 변환본 https://github.com/ch-bas/rocketbox-threejs
- 바꾼 점: 몸과 옷을 야구 유니폼에 맞게 다시 만들고 뼈대와 텍스처를 새로 짰습니다.

```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## 얼굴의 바탕 모형 — ICT-FaceKit (MIT)

- 쓰인 곳: `m3/m-head.js`, `m3/h-n*.js` (머리와 목의 점 배치, 표정, 이와 혀), `m3/p-*.js` (그 머리를 미리 그려 둔 초상)
- 원본: https://github.com/USC-ICT/ICT-FaceKit (USC Institute for Creative Technologies)
- 바꾼 점: 점 수를 줄이고 그림판(UV)을 새로 짰으며, 목과 머리통을 게임의 몸과 모자에 맞추고 지어낸 얼굴 그림에 맞춰 모양을 바꿨습니다.
- 얼굴 그림은 모두 이미지 생성 모델로 지어낸 사람입니다. 실제 사람의 사진은 쓰지 않았습니다.
- 만들 때 쓴 도구(파일에는 들어 있지 않음): MediaPipe Face Landmarker·Selfie Segmenter (Google, Apache-2.0), meshoptimizer (Arseny Kapoulkine, MIT)

```
MIT License

Copyright (c) 2020 USC Institute for Creative Technologies

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 넣은 사진에서 얼굴 자리 찾기 — pico (MIT)

- 쓰인 곳: `m3/s-find.js`(찾는 데 쓰는 자료 `facefinder`), `js/pics.js`의 얼굴 찾기(방법을 보고 새로 씀)
- 원본: https://github.com/nenadmarkus/pico (Nenad Markuš)
- 얼굴이 사진의 어디에 있는지만 찾습니다. 누구인지는 알아보지 않으며, 사진은 기기 밖으로 나가지 않습니다.

```
The MIT License

Copyright (c) 2013 Nenad Markus

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## 투구·타격 동작 — The OpenBiomechanics Project (CC BY-NC-SA 4.0 + 추가 제한)

- 쓰인 곳: `m3/m-mot.js`
- 만든 곳: Driveline Baseball Research and Development, Kyle Boddy. *The OpenBiomechanics Project (OBP)*, https://openbiomechanics.org , https://github.com/drivelineresearch/openbiomechanics
- 라이선스: https://creativecommons.org/licenses/by-nc-sa/4.0/
- 바꾼 점: 동작 기록(C3D)을 이 게임의 뼈대에 맞게 바꾸고 속도와 자세를 다듬었습니다. `m3/m-mot.js`도 같은 조건(CC BY-NC-SA 4.0)으로 배포합니다.
- **상업적으로 쓸 수 없습니다.** 원본에는 다음 제한이 더 붙어 있습니다.

> Any employee or contractor employed by, associated with, or a significant shareholder of a professional sports organization or financial analysis firm is forbidden to use The OpenBiomechanics Project data for any use whatsoever.

## 걷기·달리기 등 일반 동작 — CMU Graphics Lab Motion Capture Database

- 쓰인 곳: `m3/m-mot.js`의 일부
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- BVH 변환: Bruce Hahne (cgspeed). 받은 곳: https://github.com/una-dinosauria/cmu-mocap

## 야구 글러브 — kaymanv, "Baseball Glove FBX Hp" (CC BY 4.0)

- 쓰인 곳: `m3/m-gtx.js`의 글러브(몸통과 끈)
- 원본: https://sketchfab.com/3d-models/e7c74c594c4044c5aac71dd3c19fb6e5 , 라이선스: https://creativecommons.org/licenses/by/4.0/
- 바꾼 점: 손 모양에 맞게 휘고 면 수를 줄였으며, 굴곡과 그늘을 그림으로 구웠습니다. 웹(그물) 세 가지는 새로 만들었습니다.
- 모자, 헬멧, 보호대, 신발, 미트, 마스크, 허리띠, 방망이, 공은 이 게임을 위해 직접 만든 형상이며 실제 상표를 쓰지 않습니다. 장비에 적힌 후원사와 상표(BARAM 등)는 지어낸 것입니다.

## 지어낸 얼굴·관중·풍경·광고 그림 — FLUX.2 [klein] 4B (Apache-2.0)

- 쓰인 곳: `m3/h-*.js`(선수와 심판의 얼굴 살결), `m3/p-*.js`(그 얼굴로 미리 그려 둔 초상), `m3/m-crowd.js`(관중과 응원단), `m3/s-bg-*.js`(구장 밖 풍경), `m3/s-trees.js`(나무와 야자수), `m3/s-ads.js`(광고판 사진)
- Images generated with FLUX.2 [klein] 4B (Black Forest Labs, Apache-2.0): https://huggingface.co/black-forest-labs/FLUX.2-klein-4B . 돌린 것은 Intel의 int8 변환본(https://huggingface.co/OpenVINO/FLUX.2-klein-4B-int8-ov , Apache-2.0)이고, 글을 읽는 모델은 Qwen3-4B(Apache-2.0)입니다.
- 그림에 나오는 사람과 장소, 물건은 모두 지어낸 것입니다. 실제 선수, 관중, 구장의 사진을 넣어 만들지 않았고, 광고의 상호는 이 게임에만 있는 이름입니다.
- 모델 라이선스: https://www.apache.org/licenses/LICENSE-2.0 (모델 파일은 들어 있지 않습니다)

## 하늘 사진 (`m3/s-day*.js`, `m3/s-dusk*.js`, `m3/s-night.js`) — Poly Haven (CC0 1.0)

- "Kloofendal 48d Partly Cloudy", "Kloofendal 38d Partly Cloudy", "Kloppenheim 06", "Belfast Sunset", "Evening Road 01"의 하늘 부분(pure sky), https://polyhaven.com/hdris
- 바꾼 점: 하늘만 남겨 줄이고 밝기를 게임에 맞췄습니다.

## 유니폼 글자의 바탕 글꼴 (SIL Open Font License 1.1)

- 쓰인 곳: `js/g4-word.js`
- Oleo Script, Lobster, Yesteryear, Graduate, Alfa Slab One, Damion, Sancreek, New Rocker, Fugaz One — https://github.com/google/fonts
- 라이선스 전문: https://openfontlicense.org . 글꼴 파일은 들어 있지 않습니다.
- 글자 모양을 새로 고쳐 그린 것이며 구단의 공식 로고 파일은 쓰지 않았습니다.

## 그라운드 표면 (`m3/m-ground.js`) — 모두 CC0 1.0

- 흙의 잔무늬와 높낮이: Poly Haven "Baseball Playground"(Guillaume Monsergent, https://polyhaven.com/a/baseball_playground), "Red Sand"(Rohit Seervi, https://polyhaven.com/a/red_sand), "Damp Sand"(eye-candy.xyz, https://polyhaven.com/a/damp_sand). 받은 곳: https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k
- 잔디의 잔무늬: ambientCG "Grass005"(https://ambientcg.com/view?id=Grass005), "Grass008"(https://ambientcg.com/view?id=Grass008). 받은 곳: https://huggingface.co/datasets/nyuuzyou/ambientcg
- 바꾼 점: 빛과 그림자를 걷어 내고 무늬가 이어지게 다시 짜서 흙 고르개 자국, 스파이크 자국, 흙덩이를 얹었습니다. 타석·마운드·누 둘레의 자국, 석회 줄, 잔디 잎, 인조잔디 글자, 흙먼지 덩이는 직접 만들었습니다.
- 라이선스: https://creativecommons.org/publicdomain/zero/1.0/

## 메이저리그 선수 기록 (`js/data-mlb.js`는 CC BY-SA 3.0)

- 2026 성적, 구종, 수비, 주루, 상황별 성적: Dugout Nightly, https://dugoutnightly.com (CC BY 4.0). 받은 곳: https://huggingface.co/datasets/nightlydata/mlb-analytics-open-data
- 2024~2025 성적과 신상: Lahman Baseball Database, Society for American Baseball Research, https://sabr.org/lahman-database/ (CC BY-SA 3.0)
- 선수 번호 연결: Chadwick Baseball Bureau Register, https://github.com/chadwickbureau/register (ODC-BY 1.0)
- 코스별 강약과 투구 습관: 2024~2025 투구 자료, https://huggingface.co/datasets/Jensen-holm/statcast-era-pitches (MIT)
- 바꾼 점: 시즌 기록을 다시 집계해 능력치로 바꾸고 이름을 한글로 옮겼습니다. Lahman 자료를 가공한 내용이 들어 있으므로 `js/data-mlb.js`는 같은 조건(CC BY-SA 3.0)으로 배포합니다. 만드는 스크립트는 `tools/build_mlb.py`입니다.

## 그 밖의 자료

- three.js r160 (MIT), `js/lib/three.min.js`
- 선수 기록: KBO Play-by-Play, https://huggingface.co/datasets/slothman3878/kbo_playbyplay (CC BY 4.0)
- 소리: FSD50K의 CC0 녹음, https://zenodo.org/records/4060432
- 합성 음성: Supertonic 3, https://huggingface.co/Supertone/supertonic-3 (OpenRAIL-M). 합성 음성이라는 표시를 함께 두어야 합니다.
