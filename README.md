# 종암 GDP 스토리

Firebase Hosting + Firebase Authentication(익명) + Cloud Firestore 버전. 화면과 진행 상태는 기존 사이트와 동일하며 순위표 및 교사 힌트만 Firestore에 저장합니다.

## 현재 연결

- Firebase 프로젝트: `jongam-gdp-story` (Firestore 위치: asia-northeast3 서울, 익명 로그인 사용)
- 학생용 주소: https://jongam-gdp-story.web.app
- 교사용 주소: https://jongam-gdp-story.web.app/?view=teacher#game
- 배포: `bash deploy.sh` (규칙 검증 → `firebase deploy --only firestore:rules,hosting` → GitHub push)
- 규칙 테스트: `cd tests && npm install && npm test` (Java 필요, 32개 항목)

## 새 프로젝트 연결

1. Firebase 콘솔에서 프로젝트와 웹 앱을 만들고 Cloud Firestore 및 Authentication의 익명 로그인을 켭니다.
2. `public/firebase-config.js`에 웹 앱 설정을 넣습니다. API 키는 공개 웹 설정 값이며 관리자 인증 정보가 아닙니다.
3. `.firebaserc`에 프로젝트 ID를 지정합니다: `{"projects":{"default":"프로젝트_ID"}}`
4. `firebase deploy --only firestore:rules,hosting`을 실행합니다.

Cloud Functions를 사용하지 않으므로 별도의 유료 Blaze 요금제 없이 구성할 수 있습니다. 교사 힌트 수정은 반을 만든 익명 로그인 계정에만 허용됩니다. 브라우저 데이터를 지우면 그 계정의 교사 관리 권한은 복구할 수 없으므로 교사용 브라우저를 유지해 주세요. 학생 기록은 브라우저의 익명 로그인 계정마다 반별 첫 제출만 허용합니다.

현재 Sites 링크에서 만든 반 코드와 점수는 별도의 데이터베이스에 있어 새 Firebase 프로젝트로 자동 이전되지 않습니다. 새 수업의 반 코드는 새 링크의 교사용 화면에서 생성해야 합니다.
