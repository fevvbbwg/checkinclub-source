# CheckInClub · 공개 코드

[화면과 사용 흐름을 먼저 보기](https://github.com/fevvbbwg/checkinclub-portfolio) · [사용자 앱 상세 설명](https://github.com/fevvbbwg/checkinclub-portfolio/blob/main/USER_APP.md)

CheckInClub의 **사용자 앱, 백엔드, 관리자 웹** 코드를 한곳에서 볼 수 있도록 정리한 공개 스냅샷입니다. 실제 개발 저장소의 과거 커밋 기록과 로컬 자격 증명은 포함하지 않았습니다. 아래 원본 기준 커밋에, 로컬 시연에서 확인한 코스 생성 시간 제한과 체크인용 오늘 할 일 생성 수정도 반영했습니다.

| 폴더 | 역할 | 원본 기준 커밋 |
| --- | --- | --- |
| [`app/`](app/) | Expo · React Native 사용자 앱 | `f4503d9` |
| [`backend/`](backend/) | Spring Boot API와 데이터 저장 | `695375c` |
| [`admin/`](admin/) | Next.js 관리자 웹 | `058c3df` |

## 서비스가 이어지는 방식

```mermaid
flowchart LR
    U[사용자 앱] -->|목표·체크인·크루·신고| B[Spring Boot API]
    B --> D[(PostgreSQL)]
    A[관리자 웹] -->|조회·운영 조치| B
    B -->|변경 알림 SSE| A
    A -->|최신 데이터 재조회| B
```

- **앱:** 목표 문장과 기간을 입력하고, 실행할 일을 체크인하며 기록과 크루 활동을 확인합니다.
- **백엔드:** 사용자와 관리자 요청에 권한을 검사하고, 같은 원본 데이터를 저장·조회합니다.
- **관리자 웹:** 신고·회원 요청·체크인·크루 현황을 모아 운영자가 확인하고 처리하게 합니다.

화면별 설명과 실제 시연 캡처는 [포트폴리오](https://github.com/fevvbbwg/checkinclub-portfolio)에 정리했습니다.

## 로컬에서 살펴보기

### 사용자 앱

```bash
cd app
npm ci
# .env.example을 참고해 로컬 .env 설정
npx expo start
```

Android 에뮬레이터에서는 호스트 PC 서버 주소로 `10.0.2.2`를 사용합니다. Firebase `google-services.json`과 EAS 프로젝트 연결 정보는 이 공개 사본에 없습니다. 실제 기기 푸시 빌드에는 별도 설정이 필요합니다.

### 백엔드

```powershell
cd backend
.\gradlew.bat test
.\gradlew.bat bootRun --args='--spring.profiles.active=local'
```

Java 21과 PostgreSQL이 필요합니다. `src/main/resources/application*.yml`의 환경 변수는 개인 로컬 값 없이 참조만 남겼습니다. DB, JWT, OAuth, 메일, 이미지 저장, AI 연동에 필요한 값은 자신의 환경에서 설정해야 합니다.

### 관리자 웹

```bash
cd admin
npm ci
# .env.local에 NEXT_PUBLIC_API_BASE_URL=http://localhost:8082 설정
npm run dev
```

관리자 로그인과 데이터 조회에는 백엔드, DB, 관리자 계정이 필요합니다.

## 공개 사본의 범위

- 원본 저장소의 **현재 코드 스냅샷**입니다. 개발용 Git 기록, `.env`, Firebase 서비스 설정 파일, IDE 설정과 로컬 로그는 싣지 않았습니다.
- 공개 전 설정 파일의 기본 자격 증명 값을 환경 변수 참조로 바꾸고, 코드의 알려진 비밀 키 형식을 검사했습니다.
- 이번 시연에서는 Android 에뮬레이터에서 로그인·목표 저장·AI 코스 후보 생성과 선택·행동 체크인 완료·크루 표시를 확인했습니다. 데이터가 쌓인 리포트와 관리자 화면의 같은 시점 자동 갱신 장면은 이번에 촬영하지 않았습니다.
- 이 저장소는 코드 열람용입니다. 외부 서비스 자격 증명이 없는 상태에서 모든 기능이 바로 실행되는 예제는 아닙니다.
