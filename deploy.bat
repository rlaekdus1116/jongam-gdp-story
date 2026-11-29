@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === 종암 GDP 스토리 배포 ===
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [!] 이 컴퓨터에 Node.js가 없어요. https://nodejs.org 에서 LTS를 설치한 뒤 이 파일을 다시 실행해 주세요.
  start https://nodejs.org/ko
  pause
  exit /b 1
)
echo Firebase 로그인 확인 중... (처음이면 브라우저가 열려요. 구글 계정으로 로그인해 주세요)
call npx -y firebase-tools@latest login
echo.
echo 배포 중... (1~3분)
call npx -y firebase-tools@latest deploy --only firestore:rules,hosting --project jongam-gdp-story --non-interactive
if errorlevel 1 (
  echo.
  echo [!] 배포 실패 - 위 빨간 글씨를 캡처해서 Claude에게 보내 주세요.
  pause
  exit /b 1
)
echo.
echo 끝! Claude에게 '끝'이라고 알려 주세요.  https://jongam-gdp-story.web.app
pause
