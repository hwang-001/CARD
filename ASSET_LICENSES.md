# 에셋 출처 및 권리

| 게임 파일 | 사용자가 제공한 ZIP 내 원본 |
| --- | --- |
| `assets/characters/murang.webp` | `한국세무금융고등학교 캐릭터-27.png` |
| `assets/characters/murang-heart.webp` | `한국세무금융고등학교 캐릭터-30.png` |
| `assets/characters/serang-cheer.webp` | `한국세무금융고등학교 캐릭터-36.png` |
| `assets/characters/serang-run.webp` | `한국세무금융고등학교 캐릭터-38.png` |
| `assets/characters/serang-music.webp` | `한국세무금융고등학교 캐릭터-39.png` |
| `assets/characters/school-crest.webp` | 학교 로고 ZIP의 원형 교표 `한국세무금융고등학교-37.png` |

캐릭터는 `세랑이 무랑이 전체 이미지.zip`, 교표는 `학교 로고 파일.zip`을 사용했습니다. 원본의 투명 여백을 자르고 캐릭터를 표시 크기에 맞춰 비율을 유지하며 축소한 뒤 무손실 WebP로 인코딩했습니다. 원형 교표는 원본의 색상과 형태를 유지하고 투명 여백만 잘랐습니다. 학교 캐릭터 및 교표의 권리는 각 권리자에게 있습니다.

- `js/ui/graphics.js` 및 `js/ui/thumbnails.js`는 게임을 위해 만든 SVG 아이콘과 그래픽을 포함합니다.
- `js/core/audio.js`는 Web Audio API로 효과음, 건반 음, 배경 음악을 생성합니다.
- 글꼴은 운영체제와 기기에서 제공하는 글꼴을 사용합니다.

## v0.3 오디오

- 악기 샘플 제공자는 FluidR3 GM SoundFont의 Frank Wen과 기여자입니다. Benjamin Gleitzman과 기여자가 MIDI.js용으로 렌더링한 MP3의 고정 리비전을 사용했습니다. 배포처가 명시한 라이선스는 [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/)입니다. [샘플 원본과 출처](https://github.com/gleitz/midi-js-soundfonts/tree/044fab8e1456bfafc5776e86dfd6bb8697149aef)
- `assets/audio/instruments/`의 피아노, 실로폰, 마림바, 나일론 어쿠스틱 기타, 오르골, 글로켄슈필은 각 음의 앞뒤와 음량을 정리해 악기별 MP3로 묶었습니다.
- `assets/audio/music/`의 12개 트랙은 FluidR3 음과 자체 타악기를 사용해 이 버전용으로 작곡·편곡한 반복 트랙입니다. `scripts/render_audio.py`에 편곡과 샘플 처리 방법이 포함되어 있습니다.
- 메뉴, 단계 전환, 입력 및 판정 효과음은 `js/core/audio.js`의 Web Audio 합성으로 제작했습니다. 게임 실행 중 모든 음원은 현재 배포의 상대 경로에서 가져옵니다. [배포용 크레딧](./assets/audio/NOTICE.txt)
