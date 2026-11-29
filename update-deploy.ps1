# GitHub 최신 코드를 받아서 Firebase에 배포한다. (윈도우 PowerShell에 한 줄만 붙여넣기)
# irm https://raw.githubusercontent.com/rlaekdus1116/jongam-gdp-story/main/update-deploy.ps1 | iex
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[!] Node.js가 없어요. 열리는 사이트에서 LTS를 설치한 뒤 이 줄을 다시 붙여넣어 주세요." -ForegroundColor Yellow
  Start-Process 'https://nodejs.org/ko'
  return
}
Set-Location (Join-Path $env:USERPROFILE 'Downloads')
Write-Host '▶ 최신 코드 받는 중...'
Invoke-WebRequest 'https://github.com/rlaekdus1116/jongam-gdp-story/archive/refs/heads/main.zip' -OutFile 'gdp-latest.zip' -UseBasicParsing
if (Test-Path 'jongam-gdp-story-main') { Remove-Item -Recurse -Force 'jongam-gdp-story-main' }
Expand-Archive 'gdp-latest.zip' -DestinationPath . -Force
Set-Location 'jongam-gdp-story-main'
$ErrorActionPreference = 'Continue'
Write-Host '▶ Firebase 로그인 확인 중 (처음이면 브라우저가 열려요. 구글 계정으로 로그인해 주세요)'
& npx.cmd -y firebase-tools@latest login
Write-Host '▶ 배포 중... (1~3분)'
& npx.cmd -y firebase-tools@latest deploy --only firestore:rules,hosting --project jongam-gdp-story --non-interactive
if ($LASTEXITCODE -ne 0) { Write-Host '[!] 배포 실패 - 위 빨간 글씨를 캡처해서 Claude에게 보내 주세요.' -ForegroundColor Red; return }
Write-Host ''
Write-Host "✅ 끝! Claude에게 '끝'이라고 알려 주세요. https://jongam-gdp-story.web.app" -ForegroundColor Green
