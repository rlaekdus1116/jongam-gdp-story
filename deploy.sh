#!/bin/bash
# 종암 GDP 스토리 — 규칙 검증 + Firebase 배포 + GitHub 업로드
# 터미널에서:  bash ~/Downloads/jongam-gdp-story/deploy.sh
set -u
cd "$(dirname "$0")" || exit 1
PROJECT=jongam-gdp-story
REPO=https://github.com/rlaekdus1116/jongam-gdp-story.git
ok(){ printf "\n✅ %s\n" "$1"; }
warn(){ printf "\n⚠️  %s\n" "$1"; }

# 0. Firebase CLI
if command -v firebase >/dev/null 2>&1; then FB=firebase; else FB="npx -y firebase-tools@latest"; fi
$FB projects:list >/dev/null 2>&1 || { echo "Firebase 로그인이 필요해요. 브라우저가 열리면 로그인해 주세요."; $FB login || exit 1; }

# 1. Firestore 규칙 실제 검증 (에뮬레이터 · Java 필요)
RULES=skip
if command -v java >/dev/null 2>&1 && java -version >/dev/null 2>&1; then
  echo "▶ Firestore 규칙 검증 중 (처음엔 1~2분 걸려요)..."
  ( cd tests && npm install --silent >/dev/null 2>&1 && npx firebase emulators:exec --only firestore --project demo-gdp "node rules.test.mjs ../firestore.rules" ) > rules-test.log 2>&1
  if grep -q " 0 failed" rules-test.log; then RULES=pass; ok "규칙 검증 통과 ($(grep -o '[0-9]* passed' rules-test.log))"
  else RULES=fail; grep -E "FAIL|passed" rules-test.log; warn "규칙 검증 실패 — 배포를 멈출게요. rules-test.log 내용을 Claude에게 보내 주세요."; exit 1; fi
else
  warn "Java가 없어 로컬 에뮬레이터 검증은 건너뛰어요. (배포 후 Claude가 실제 서버에서 규칙을 검증해요)"
fi

# 2. Firebase 배포 (규칙 + 호스팅)
echo "▶ Firebase 배포 중..."
$FB deploy --only firestore:rules,hosting --project "$PROJECT" --non-interactive || { warn "Firebase 배포 실패 — 위 오류를 Claude에게 보내 주세요."; exit 1; }
ok "Firebase 배포 완료: https://$PROJECT.web.app"

# 3. GitHub 업로드
if command -v git >/dev/null 2>&1 && git --version >/dev/null 2>&1; then
  [ -d .git ] || git init -q -b main
  git config user.name >/dev/null || git config user.name "rlaekdus1116"
  git config user.email >/dev/null || git config user.email "rlaekdus1116@users.noreply.github.com"
  git add -A && git commit -qm "종암 GDP 스토리 · Firebase 배포 버전" 2>/dev/null
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "$REPO"
  if git push -u origin main --force; then ok "GitHub 업로드 완료: ${REPO%.git}"
  else warn "GitHub 업로드 실패 — 로그인 창이 뜨면 로그인 후 이 스크립트를 다시 실행하거나, Claude에게 알려 주세요."; fi
else
  warn "git이 없어 GitHub 업로드를 못 했어요. Claude에게 알려 주세요."
fi
printf "\n끝! Claude에게 '끝'이라고 알려 주세요. (규칙 검증: %s)\n" "$RULES"
