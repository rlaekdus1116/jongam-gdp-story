"use strict";
// 반 연결: 학생은 반 코드(링크·QR·직접 입력)로 연결되고, 교사는 반 전체를 한 번에 이동·멈춤할 수 있다.
(() => {
  const TEACHER = new URLSearchParams(location.search).get("view") === "teacher";
  const ROOM_KEY = "gdp-class-room", UNLOCK_KEY = "gdp-class-unlock", MOVE_KEY = "gdp-class-move:";
  const STAGES = {1:["practice","1. 사례 분류"],2:["game","2. 마을 탐험"],3:["quiz","3. 추가 퀴즈"]};
  const valid = room => /^[A-Z0-9]{4,16}$/.test(room || "");
  const get = key => {try {return localStorage.getItem(key);} catch {return null;}};
  const set = (key, value) => {try {localStorage.setItem(key, value);} catch {}};
  const readJSON = key => {try {return JSON.parse(localStorage.getItem(key));} catch {return null;}};
  const el = (tag, cls, text) => {const node = document.createElement(tag); if (cls) node.className = cls; if (text != null) node.textContent = text; return node;};
  const firebase = () => new Promise(resolve => {const check = () => window.GDPFirebase ? resolve(window.GDPFirebase) : setTimeout(check, 80); check();});

  const bar = el("div", "class-bar frame");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", TEACHER ? "교사용 반 관리" : "반 연결");
  document.querySelector(".site-header").after(bar);

  // 전체 멈춤 화면
  // 모달 dialog로 띄워야 게임 문제 창·전체 화면 위에도 덮인다.
  const pauseCover = el("dialog", "class-pause");
  pauseCover.addEventListener("cancel", event => event.preventDefault());
  pauseCover.setAttribute("aria-label", "선생님이 잠시 멈췄어요");
  pauseCover.append(el("div", "class-pause-hand", "✋"), el("strong", "", "선생님이 잠시 멈췄어요"), el("p", "", "화면을 내려놓고 앞을 봐 주세요."));
  document.body.append(pauseCover);
  function setPause(on) {
    if (TEACHER) return;
    window.GDPPaused = !!on;
    if (on) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (!pauseCover.open) pauseCover.showModal();
    } else if (pauseCover.open) pauseCover.close();
    document.body.classList.toggle("class-paused", !!on);
  }

  let toastTimer = 0;
  const toast = el("p", "class-toast");
  toast.setAttribute("role", "status");
  toast.hidden = true;
  document.body.append(toast);
  function showToast(text) {
    toast.textContent = text; toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => {toast.hidden = true;}, 5000);
  }

  let room = null, stop = null, state = null;

  // ---------- 학생 ----------
  function prefill() {
    if (!room) return;
    for (const id of ["game-room", "quiz-room"]) {const input = document.getElementById(id); if (input && !input.value) input.value = room;}
  }
  window.addEventListener("hashchange", () => setTimeout(prefill, 50));
  function renderStudent(message = "") {
    if (room) {
      prefill();
      const leave = el("button", "class-link", "연결 끊기");
      leave.type = "button";
      leave.onclick = () => {stop?.(); stop = null; room = null; set(ROOM_KEY, ""); setPause(false); renderStudent();};
      bar.replaceChildren(el("span", "class-chip", "🔗 " + room + " 반 연결됨"), el("span", "class-help", message || "선생님이 이동시키면 화면이 함께 넘어가요."), leave);
      return;
    }
    const form = el("form", "class-join");
    const input = el("input");
    input.placeholder = "선생님이 알려 준 반 코드"; input.maxLength = 16; input.autocomplete = "off"; input.setAttribute("aria-label", "반 코드");
    const go = el("button", "button primary", "반 연결");
    form.append(el("span", "class-help", "반 코드를 넣으면 선생님과 함께 진행해요."), input, go);
    if (message) form.append(el("span", "class-error", message));
    form.onsubmit = event => {event.preventDefault(); join(input.value);};
    bar.replaceChildren(form);
  }
  function onStudentState(next) {
    if (!next) {const bad = room; stop?.(); stop = null; room = null; set(ROOM_KEY, ""); renderStudent(bad + " 반을 찾을 수 없어요. 코드를 다시 확인해 줘."); return;}
    state = next;
    window.dispatchEvent(new CustomEvent("gdp-class", {detail: next}));
    setPause(next.pause);
    const key = MOVE_KEY + room, seen = Number(get(key) || 0);
    if (next.move > seen && STAGES[next.stage]) {
      set(key, String(next.move));
      set(UNLOCK_KEY, String(Math.max(Number(get(UNLOCK_KEY) || 0), next.stage)));
      const [page, label] = STAGES[next.stage];
      if (location.hash !== "#" + page) location.hash = page; else window.GDPLesson?.route?.();
      window.GDPLesson?.route?.();
      showToast("선생님이 모두를 「" + label + "」(으)로 이동시켰어요");
    }
  }
  async function join(value, quiet = false) {
    const next = String(value || "").trim().toUpperCase();
    if (!valid(next)) {if (!quiet) renderStudent("반 코드는 영문·숫자 4~16자예요."); return false;}
    if (room === next && stop) return true;
    stop?.(); stop = null; room = next; set(ROOM_KEY, next); renderStudent("연결 중…");
    try {
      const api = await firebase();
      if (room !== next) return false;
      stop = await api.watchClass(next, onStudentState);
      if (room === next) renderStudent();
      return true;
    } catch {
      room = null; set(ROOM_KEY, ""); renderStudent("연결하지 못했어요. 인터넷을 확인하고 다시 시도해 줘.");
      return false;
    }
  }

  // ---------- 교사 ----------
  const qrDialog = el("dialog", "class-qr-dialog");
  document.body.append(qrDialog);
  function studentLink(code) {return location.origin + "/?room=" + encodeURIComponent(code);}
  function openQR(code) {
    const qr = qrcode(0, "M"); qr.addData(studentLink(code)); qr.make();
    const box = el("div", "class-qr");
    box.innerHTML = qr.createSvgTag({cellSize: 8, margin: 2, scalable: true});
    const close = el("button", "button primary", "닫기"); close.type = "button"; close.onclick = () => qrDialog.close();
    qrDialog.replaceChildren(el("h2", "", "휴대폰·태블릿 카메라로 찍어 입장"), box, el("p", "class-qr-code", code), el("p", "class-help", studentLink(code)), close);
    qrDialog.showModal();
  }
  async function command(data, done) {
    const teacher = readJSON("gdp-game-teacher");
    try {
      const api = await firebase();
      await api.request("/api/game-class", {...data, room: teacher.room});
      if (done) showToast(done);
    } catch {showToast("보내지 못했어요. 이 반을 만든 브라우저인지 확인해 주세요.");}
  }
  function renderTeacher(message = "") {
    const teacher = readJSON("gdp-game-teacher");
    if (!teacher?.room) {
      const create = el("button", "button primary", "새 반 코드 만들기"); create.type = "button";
      create.onclick = async () => {
        create.disabled = true;
        try {
          const api = await firebase();
          const made = await api.request("/api/game-class", {action: "create"});
          set("gdp-game-teacher", JSON.stringify(made));
          window.dispatchEvent(new Event("gdp-teacher-changed"));
          renderTeacher(); watchTeacher();
        } catch {create.disabled = false; renderTeacher("반 코드를 만들지 못했어요. 다시 시도해 주세요.");}
      };
      bar.replaceChildren(el("strong", "class-title", "교사용"), el("span", "class-help", message || "반 코드를 만들면 학생 입장 QR과 전체 이동 기능을 쓸 수 있어요. 교사 화면은 잠금 없이 모든 활동에 바로 들어가요."), create);
      return;
    }
    const code = teacher.room;
    const top = el("div", "class-row");
    const qrButton = el("button", "button primary", "입장 QR 크게 보기"); qrButton.type = "button"; qrButton.onclick = () => openQR(code);
    const copy = el("button", "button", "학생 링크 복사"); copy.type = "button";
    copy.onclick = async () => {try {await navigator.clipboard.writeText(studentLink(code)); showToast("학생 입장 링크를 복사했어요.");} catch {showToast(studentLink(code));}};
    const reset = el("button", "class-link", "다른 반 시작"); reset.type = "button";
    reset.onclick = () => {
      if (!confirmReset()) return;
      stop?.(); stop = null; set("gdp-game-teacher", "null"); window.dispatchEvent(new Event("gdp-teacher-changed")); renderTeacher();
    };
    top.append(el("strong", "class-title", "교사용"), el("span", "class-chip", "반 코드 " + code), qrButton, copy, reset);
    const moves = el("div", "class-row");
    moves.append(el("span", "class-help", "모두 이동:"));
    for (const [stage, [, label]] of Object.entries(STAGES)) {
      const b = el("button", "button" + (state?.stage === Number(stage) ? " is-current" : ""), label); b.type = "button";
      b.onclick = () => command({action: "move", stage: Number(stage)}, "모든 학생을 「" + label + "」(으)로 이동시켰어요.");
      moves.append(b);
    }
    const paused = !!state?.pause;
    const pause = el("button", "button " + (paused ? "primary" : "class-stop"), paused ? "▶ 다시 시작" : "✋ 모두 멈춤"); pause.type = "button";
    pause.onclick = () => command({action: "pause", pause: !paused}, paused ? "학생 화면을 다시 풀었어요." : "모든 학생 화면을 멈췄어요.");
    moves.append(pause);
    const info = el("p", "class-help", message || (state ? (paused ? "지금 학생 화면이 멈춰 있어요." : "학생은 QR이나 링크로 들어오면 자동으로 이 반에 연결돼요.") : "반 상태를 불러오는 중…"));
    bar.replaceChildren(top, moves, info);
  }
  function confirmReset() {return window.confirm("새 반을 시작하면 지금 반 코드는 이 화면에서 사라져요. 계속할까요?");}
  async function watchTeacher() {
    const teacher = readJSON("gdp-game-teacher");
    if (!teacher?.room) return;
    stop?.(); stop = null;
    try {
      const api = await firebase();
      stop = await api.watchClass(teacher.room, next => {state = next; renderTeacher(next ? "" : "반 정보를 찾을 수 없어요. 다른 반을 시작해 주세요.");});
    } catch {renderTeacher("반 정보를 불러오지 못했어요.");}
  }

  window.GDPClass = {join: code => TEACHER ? Promise.resolve(false) : join(code, true), room: () => room, teacher: TEACHER};
  if (TEACHER) {
    bar.classList.add("is-teacher");
    window.addEventListener("gdp-teacher-changed", () => {state = null; renderTeacher(); watchTeacher();});
    renderTeacher(); watchTeacher();
  } else {
    const fromLink = new URLSearchParams(location.search).get("room");
    const saved = get(ROOM_KEY);
    if (fromLink && valid(fromLink.toUpperCase())) {
      history.replaceState(null, "", location.pathname + location.hash);
      join(fromLink, true);
    } else if (valid(saved)) join(saved, true);
    else renderStudent();
  }
})();
