# Find It! — 5세 아이를 위한 AR 영어 찾기 놀이 (웹 프로토타입)

휴대폰 카메라로 집 안을 비추며 "Can you find a cup?" 같은 미션을 해결하는 영어 학습 웹앱입니다.
설치 없이 휴대폰 브라우저에서 바로 실행돼요.

## 놀이 흐름
1. 미션 카드(이모지와 영어 단어)와 함께 원어민 음성으로 미션을 들려줘요.
2. **물건 미션**: 카메라에 목표 물건이 잡히면 반짝이는 테두리가 생기고, 0.7초 동안 계속 비추면 성공해요.
3. **색깔 미션**: 화면 가운데 원 안에 그 색 물건을 비추면 진행 링이 차오르고, 다 차면 성공해요.
4. 성공하면 효과음, 폭죽, ⭐ 보상과 함께 단어를 한 번 더 또박또박 읽어줘요. 5개를 성공하면 라운드가 끝나요.
5. 화면에 보이는 다른 물건의 라벨을 **탭하면** 그 단어를 읽어줘요(자유 탐색).
6. 15초 동안 못 찾으면 다시 안내해요(최대 2번). 집에 없는 물건이면 ⏭️ 버튼으로 다른 미션으로 바꿀 수 있어요.

## 실행
카메라 API는 **https 또는 localhost**에서만 동작합니다.

```bash
# PC에서 확인 (localhost)
python3 -m http.server 8000      # 또는 npx serve .
# → http://localhost:8000
```

**휴대폰에서 테스트하는 방법** (https 필요):
- Android: USB로 연결한 뒤 Chrome `chrome://inspect` → Port forwarding으로 `8000 → localhost:8000`을 설정하고, 폰에서 `http://localhost:8000`을 열어요.
- iOS/공통: Cloudflare Tunnel(`cloudflared tunnel --url http://localhost:8000`)처럼 https 터널을 쓰거나 정적 호스팅(GitHub Pages, Netlify 등)에 올려요.

`?model=mobilenet_v2`를 붙이면 더 정확하지만 느린 인식 모델을 써요(기본값은 `lite_mobilenet_v2`).

## 구조
| 파일 | 역할 |
|---|---|
| `js/app.js` | 상태 머신(start → mission → success → done), 카메라, 렌더 루프, AR 오버레이 그리기 |
| `js/missions.js` | 미션 데이터(물건 14개, 색 4개), 라운드 구성, 영어 문장 |
| `js/detector.js` | TensorFlow.js COCO-SSD 사물 인식 |
| `js/color.js` | 화면 중앙 HSV 분석으로 색 판정 |
| `js/speech.js` | Web Speech API 음성 출력 (en-US, 느리고 밝은 톤) |
| `js/effects.js` | 효과음(WebAudio)과 폭죽 |

튜닝 값(유지 시간, 인식 점수 기준, 색 비율 등)은 `js/app.js` 맨 위 상수에 모여 있어요.

## 개인정보
카메라 영상은 모두 기기 안(브라우저)에서 처리되고 서버로 전송되지 않아요. 별 개수만 `localStorage`에 저장해요.

## 알려진 한계와 다음 단계
- COCO-SSD는 80개 클래스만 인식해요. 크레용, 양말, 신발처럼 아이에게 친숙한 단어를 넣으려면 Teachable Machine 등으로 만든 커스텀 모델이 필요해요.
- 색 판정은 조명에 민감해요(따뜻한 전등 아래에서 노랑과 빨강이 흔들릴 수 있어요). `color.js`의 hue 범위로 조정할 수 있어요.
- 지금은 카메라 화면 위에 2D로 겹치는 오버레이예요. 다음 단계로 WebXR hit-test(Android Chrome)로 찾은 물건 옆에 3D 캐릭터를 세우거나, 반응이 좋으면 Unity와 AR Foundation으로 네이티브 앱을 만들 수 있어요.
- 녹음한 원어민 음성, 보호자용 학습 기록 화면, 난이도(단어에서 문장 미션으로) 확장을 검토해 볼 만해요.
