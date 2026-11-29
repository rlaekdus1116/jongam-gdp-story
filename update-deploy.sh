#!/bin/bash
# GitHub에 올라간 최신 코드를 받아서 Firebase에 배포한다. (맥 터미널에 한 줄만 붙여넣기)
# curl -fsSL https://raw.githubusercontent.com/rlaekdus1116/jongam-gdp-story/main/update-deploy.sh | bash
set -e
cd ~/Downloads
echo "▶ 최신 코드 받는 중..."
curl -fsSL -o gdp-latest.zip https://github.com/rlaekdus1116/jongam-gdp-story/archive/refs/heads/main.zip
rm -rf jongam-gdp-story-main && unzip -oq gdp-latest.zip
cd jongam-gdp-story-main
if command -v firebase >/dev/null 2>&1; then FB=firebase; else FB="npx -y firebase-tools@latest"; fi
echo "▶ Firebase 배포 중... (1~3분)"
$FB deploy --only firestore:rules,hosting --project jongam-gdp-story --non-interactive
echo
echo "✅ 끝! Claude에게 '끝'이라고 알려 주세요. https://jongam-gdp-story.web.app"
