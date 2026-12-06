# CheckInClub 픽셀 아이콘 팩

레퍼런스 시트의 **분류 체계**를 따르되, 스타일은 프로젝트의 픽셀 정체성으로 그렸습니다.
(레퍼런스는 글로시·그라데이션이라 그대로 쓰면 앱과 따로 놉니다.)

## 새로 그리지 않은 것

일반 UI 아이콘 — 설정 · 삭제 · 필터 · 정렬 · 업로드 · 다운로드 · 검색 …

이미 해결돼 있습니다.
- `@expo/vector-icons` 를 **65개 파일**에서 쓰는 중
- `pixelMaps.ts` 에 **33개** (home · people · flag · coach · check · fire · star · trophy · target · cal · chart · bell · comment · timer · bolt · heart · plus · play · pause …)

그래서 여기에는 **그 둘 다에 없으면서 이 서비스에만 필요한 것**만 담았습니다.

## 담긴 것

| 묶음 | 파일 | 메모 |
|---|---|---|
| 차량 레벨 4단계 | `car-lv1` ~ `car-lv4` | 앱의 차량 진화 시스템용. 기존엔 `car` 하나뿐이었습니다 |
| 카테고리 7종 | `cat-study` `cat-exercise` `cat-health` `cat-hobby` `cat-money` `cat-social` `cat-etc` | 건강 · 관계는 기존 `sprout` · `people` 재사용 |
| 레이스 상태 4종 | `race-start` `race-finish` `race-done` `race-todo` | 출발선 · 결승선 · 완료 · 미완료 |
| 크루 상태 3종 | `crew-open` `crew-full` `crew-racing` | 색만이 아니라 **모양으로도** 구분 (십자 · 꽉참 · 삼각형) |
| 배너 스티커 6종 | `banner-*` | 픽셀 폰트 + 기존 아이콘. 완료 모달 · 공유 이미지용 |

```
banner-race-start   RACE START!    깃발  레드
banner-pace-up      PACE UP!       번개  블루
banner-level-up     LEVEL UP!      별    옐로
banner-perfect      PERFECT!       체크  그린
banner-keep-going   KEEP GOING!    불꽃  레드
banner-you-win      YOU WIN!       트로피 옐로
```

## 차량 레벨

```
Lv.1  탈탈 카트      모래색 · 작고 낡음
Lv.2  씽씽 경차      기존 car 그대로 (브랜드 레드)
Lv.3  질주 스포츠카   낮고 길게 · 노란 스트라이프
Lv.4  음속 로켓카     뒤에 불꽃
```

## 규격

- `.svg` — 픽셀 하나 = `<rect>` 하나, `shape-rendering="crispEdges"`
- `.png` — 10~16배 래스터
- 색은 `pixelMaps.ts` 의 `PAL` 을 그대로 씁니다
- 확대·축소는 **정수 배율**로
