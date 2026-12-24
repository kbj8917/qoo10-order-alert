# 쓰인 자료와 이용 조건

이 폴더에는 다른 사람이 만든 자료를 고쳐 쓴 파일이 들어 있습니다. 파일마다 아래 조건이 따로 붙습니다.

## 사람 모형 — Microsoft Rocketbox (MIT)

- 쓰인 곳: `m3/h-*.js`, `m3/m-body.js`, `m3/m-gear.js`, `m3/m-park.js`(관중 그림)
- 원본: https://github.com/microsoft/Microsoft-Rocketbox , 변환본 https://github.com/ch-bas/rocketbox-threejs
- 바꾼 점: 머리, 몸, 옷을 야구 유니폼에 맞게 다시 만들고 뼈대와 텍스처를 새로 짰습니다.

```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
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

## 유니폼 글자의 바탕 글꼴 (SIL Open Font License 1.1)

- 쓰인 곳: `js/g4-word.js`
- Oleo Script, Lobster, Yesteryear, Graduate, Alfa Slab One — https://github.com/google/fonts
- 글자 모양을 새로 고쳐 그린 것이며 구단의 공식 로고 파일은 쓰지 않았습니다.

## 그 밖의 자료

- three.js r160 (MIT), `js/lib/three.min.js`
- 선수 기록: KBO Play-by-Play, https://huggingface.co/datasets/slothman3878/kbo_playbyplay (CC BY 4.0)
- 소리: FSD50K의 CC0 녹음, https://zenodo.org/records/4060432
- 합성 음성: Supertonic 3, https://huggingface.co/Supertone/supertonic-3 (OpenRAIL-M). 합성 음성이라는 표시를 함께 두어야 합니다.
