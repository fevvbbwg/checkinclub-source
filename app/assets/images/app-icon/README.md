# CheckInClub 앱 아이콘 — 픽셀

**AI 감독관의 도트 하나 = 아이콘의 픽셀 하나.** 이 원칙으로 격자를 정했습니다.

감독관 도트맵(`pixelMaps.ts` 의 `coach`)이 10×10 이므로 아이콘 격자는 **16×16**.
감독관이 폭의 62%를 차지해 주인공이 되고, 1024 = 16 × 64 라 확대가 정확히 떨어집니다.

```bash
python3 assets/images/app-icon/pixel_icon.py
```

파일 이름이 그대로라 `app.json` 은 손대지 않아도 됩니다.

## 왜 원본을 축소하지 않았나

처음엔 원본 벡터 아이콘을 64칸으로 축소해 픽셀화하고 그 위에 감독관을 4배로
확대해 얹었습니다. 그러니 **감독관의 픽셀 한 칸이 깃발의 네 칸**이 되어
한 그림 안에 픽셀 크기가 두 가지가 됐습니다.

해결은 반대 방향이었습니다 — 캐릭터를 잘게 그리는 게 아니라,
**깃발을 캐릭터 해상도에 맞춰 다시 그리는 것.**
그래서 체커는 칸 하나가 체크 하나입니다 (8 × 3칸 + 장대).

## 구성 (16 × 16 격자)

```
장대        x1,  y1~7
체커 깃발   x2~9, y1~3   칸 하나 = 체크 하나
감독관      x3~12, y6~15  10×10 도트맵 그대로
배경        크림 #F4EDDF + 모서리 블룸
```

## 굽는 파일

```
ios/icon-1024.png                RGB (알파 없음 — App Store 심사 조건)
android/adaptive-foreground.png  투명, 안전 영역 66% 안
android/adaptive-background.png  단색 #F4EDDF
android/adaptive-monochrome.png  실루엣
android/playstore-512.png
web/favicon-16 · 32 · 48
web/apple-touch-icon-180
web/pwa-192 · 512
splash-mark.png                  감독관만, 투명
```

## 주의

- **iOS 아이콘에 알파 채널이 있으면 App Store 가 거절합니다.** 스크립트가 RGB 로 저장합니다.
- 안드로이드 적응형 전경은 바깥 34% 가 잘리므로 안전 영역 안에만 담습니다.
- `checker.py` · `icon-master.svg` · `source-vector-1024.png` 는 이전 벡터 버전입니다.
  지금은 쓰지 않지만 되돌릴 때를 위해 남겨 뒀습니다.
