"use strict";

const $ = (id) => document.getElementById(id);
const yearSelect = $("year");
const input = $("country-search");
const matchList = $("matches");
const chart = $("chart");
const quickCountries = $("quick-countries");
const nameOverrides = {
  KOR:"대한민국", USA:"미국", GBR:"영국", RUS:"러시아", VNM:"베트남",
  HKG:"홍콩", MAC:"마카오", PRK:"북한", TWN:"대만", XKX:"코소보",
  CIV:"코트디부아르", SWZ:"에스와티니", WBG:"팔레스타인 서안·가자 지구",
  ARE:"아랍에미리트", EGY:"이집트", IRN:"이란"
};
const aliases = {
  KOR:"한국 남한 Republic of Korea South Korea", USA:"America United States of America",
  GBR:"UK United Kingdom Britain UnitedKingdom Great Britain", CHN:"PRC 중화인민공화국",
  CZE:"Czech Republic 체코공화국", TLS:"동티모르", TUR:"터키 Turkey", MMR:"버마 Burma",
  VNM:"Viet Nam", PRK:"조선민주주의인민공화국 조선 North Korea DPRK", TWN:"타이완 대만 Taiwan Chinese Taipei",
  DEU:"Deutschland", NLD:"Holland", CIV:"아이보리코스트", SWZ:"스와질란드", WBG:"팔레스타인",
  COD:"콩고민주공화국 민주콩고 DR Congo", COG:"콩고공화국 Republic of Congo",
  MNG:"몽고", ARE:"UAE 아랍 에미리트 연합", MEX:"멕시코", PHL:"필리핀"
};
const normalize = (value) => value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu,"");
const localNames = new Intl.DisplayNames(["ko"], {type:"region",fallback:"none"});
const territories = new Map(GDP_DATA.concat([["TWN","TW","Taiwan",null,null]]).map(([code, iso, english, first, second]) => {
  const name = nameOverrides[code] || localNames.of(iso) || english;
  const flag = /^[A-Z]{2}$/.test(iso) ? [...iso].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("") : "";
  const keys = [name,english,code,iso,...(aliases[code] || "").split(" ")].filter(Boolean).map(normalize);
  return [code,{code, name, flag, keys, values:{"2024":first,"2025":second}}];
}));

// OECD annual average, expressed in Korean won per US dollar.
const wonPerDollar = {"2024":1363.53,"2025":1421.78};
const number = new Intl.NumberFormat("ko-KR");
const decimals = new Intl.NumberFormat("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2});
const wonPerJo = 1e12;
const joPerGyeong = 10_000;
const axisMaxJo = 5 * joPerGyeong;

function formatWon(value) {
  const roundedJo = Math.round(value / wonPerJo);
  if (roundedJo >= joPerGyeong) {
    const gyeong = Math.floor(roundedJo / joPerGyeong);
    const jo = roundedJo % joPerGyeong;
    return number.format(gyeong) + "경" + (jo ? " " + number.format(jo) + "조" : "") + " 원";
  }
  if (roundedJo >= 100) return number.format(roundedJo) + "조 원";
  const eok = Math.round(value / 1e8);
  const jo = Math.floor(eok / 10_000);
  const remainder = eok % 10_000;
  if (jo) return number.format(jo) + "조" + (remainder ? " " + number.format(remainder) + "억" : "") + " 원";
  if (eok) return number.format(eok) + "억 원";
  return number.format(Math.round(value / 1e4)) + "만 원";
}
let year = yearSelect.value;
let selected = "KOR";
let ranking = [];
let position = new Map();
let matches = [];
let activeMatch = -1;

function makeOption(territory, index) {
  const item = document.createElement("li");
  item.id = "match-" + index;
  item.dataset.country = territory.code;
  item.setAttribute("role","option");
  item.setAttribute("aria-selected","false");
  const name = document.createElement("span");
  name.textContent = territory.flag + " " + territory.name;
  const detail = document.createElement("small");
  detail.textContent = position.has(territory.code) ? position.get(territory.code) + "위" : "자료 없음";
  item.append(name,detail);
  return item;
}

function setMatches(open) {
  activeMatch = -1;
  matchList.hidden = !open;
  input.setAttribute("aria-expanded",String(open));
  input.removeAttribute("aria-activedescendant");
}

function renderMatches() {
  const query = normalize(input.value.trim());
  if (!query) {
    setMatches(false);
    return;
  }
  const scores = (item) => {
    if (item.keys.includes(query)) return 0;
    if (item.keys.some((key) => key.startsWith(query))) return 1;
    if (item.keys.some((key) => key.includes(query))) return 2;
    return 3;
  };
  matches = [...territories.values()].map((item) => ({item,score:scores(item)}))
    .filter((result) => result.score < 3)
    .sort((a,b) => a.score - b.score || a.item.name.localeCompare(b.item.name,"ko"))
    .slice(0,10).map(({item}) => item);
  matchList.replaceChildren(...matches.map(makeOption));
  if (!matches.length) {
    const message = document.createElement("li");
    message.textContent = "검색 결과가 없어. 이름을 다시 확인해 봐.";
    message.setAttribute("role","status");
    matchList.append(message);
  }
  setMatches(true);
}

function renderSelected() {
  for (const btn of document.querySelectorAll("#chart [data-country], #quick-countries [data-country]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.country === selected));
  }
  const {name, flag, values} = territories.get(selected);
  const value = values[year];
  const alternate = year === "2025" ? "2024" : "2025";
  const note = values[alternate] !== null
    ? alternate + "년에 자료가 있어. 위의 기준 연도를 바꿔 봐."
    : "세계은행 WDI에 이 연도의 금액이 없어 순위를 매길 수 없어.";
  const detail = $("country-detail");
  detail.innerHTML = '<p class="detail-name"><span class="flag" aria-hidden="true"></span><span></span></p>';
  detail.querySelector(".flag").textContent = flag;
  detail.querySelector(".detail-name span:last-child").textContent = name;
  if (value === null) {
    detail.insertAdjacentHTML("beforeend", '<p class="detail-metrics"><strong>자료 없음</strong></p><p class="detail-note">' + note + '</p>');
    return;
  }
  const converted = formatWon(value * wonPerDollar[year]);
  detail.insertAdjacentHTML("beforeend", '<p class="detail-metrics"><strong>' + position.get(selected) + '위</strong><strong>약 ' + converted + '</strong></p><p class="detail-note">' + year + '년 평균 환율 · 1달러 = ' + decimals.format(wonPerDollar[year]) + '원</p>');
}

function chooseCountry(code, fromSearch = false) {
  selected = code;
  input.value = fromSearch ? territories.get(code).name : "";
  setMatches(false);
  renderSelected();
}

function renderRanking() {
  year = yearSelect.value;
  ranking = [...territories.values()].filter(({values}) => values[year] !== null)
    .sort((a,b) => b.values[year] - a.values[year] || a.code.localeCompare(b.code));
  position = new Map(ranking.map(({code},i) => [code,i+1]));
  const top = ranking.slice(0,10);
  chart.replaceChildren();
  for (const [index, country] of top.entries()) {
    const won = country.values[year] * wonPerDollar[year];
    const jo = won / wonPerJo;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "bar-row";
    row.dataset.country = country.code;
    row.setAttribute("aria-label", (index+1) + "위 " + country.name + " " + formatWon(won));
    row.innerHTML = '<span class="bar-rank">' + (index+1) + '</span><span class="bar-name"><span class="flag" aria-hidden="true"></span><span></span></span><span class="track" aria-hidden="true"><span class="bar"></span></span><span class="bar-value">' + number.format(Math.round(jo)) + '</span>';
    row.querySelector(".flag").textContent = country.flag;
    row.querySelector(".bar-name span:last-child").textContent = country.name;
    row.querySelector(".bar").style.width = (jo / axisMaxJo * 100) + "%";
    chart.append(row);
  }
  const ticks = document.createElement("div");
  ticks.className = "ticks";
  ticks.setAttribute("aria-hidden","true");
  ticks.innerHTML = '<span class="tick-track">' + Array.from({length:6},(_,i) => '<span>' + (i ? i + '경' : '0') + '</span>').join("") + '</span>';
  chart.append(ticks);
  $("coverage").textContent = year + "년 자료가 있는 " + ranking.length + "개 국가·지역 기준";
  renderSelected();
  if (!matchList.hidden) renderMatches();
}

for (const area of [chart,quickCountries]) {
  area.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-country]");
    if (btn) chooseCountry(btn.dataset.country);
  });
}
yearSelect.addEventListener("change",renderRanking);
input.addEventListener("input",renderMatches);
input.addEventListener("focus",renderMatches);
input.addEventListener("keydown",(event) => {
  if (event.isComposing) return;
  if (event.key === "Escape") setMatches(false);
  if (["ArrowDown","ArrowUp"].includes(event.key)) {
    event.preventDefault();
    if (matchList.hidden) renderMatches();
    if (!matches.length || matchList.hidden) return;
    const direction = event.key === "ArrowDown" ? 1 : -1;
    activeMatch = activeMatch < 0 ? (direction > 0 ? 0 : matches.length-1) : (activeMatch + direction + matches.length) % matches.length;
    for (const [index,row] of [...matchList.children].entries()) row.setAttribute("aria-selected",String(index === activeMatch));
    const row = $("match-" + activeMatch);
    input.setAttribute("aria-activedescendant",row.id);
    row.scrollIntoView({block:"nearest"});
  }
  if (event.key === "Enter" && !matchList.hidden && matches.length) {
    event.preventDefault();
    chooseCountry(matches[Math.max(0,activeMatch)].code,true);
  }
  if (event.key === "Tab") setMatches(false);
});
matchList.addEventListener("pointerdown",(event) => event.preventDefault());
matchList.addEventListener("click",(event) => {
  const option = event.target.closest("[data-country]");
  if (option) chooseCountry(option.dataset.country,true);
});
document.addEventListener("pointerdown",(event) => {
  if (!event.target.closest(".search-box")) setMatches(false);
});

const LESSON_KEY="gdp-lesson-progress-v1";
function storedJSON(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}}
const PRACTICE_WRONG_WAIT=7000;
let lesson=storedJSON(LESSON_KEY,{practiceAnswers:{},practiceSolved:[],practiceIndex:0,gameComplete:false});
lesson.practiceAnswers ||= {};lesson.practiceSolved ||= [];
function saveLesson(){try{localStorage.setItem(LESSON_KEY,JSON.stringify(lesson));}catch{}}
function unlockNav(page){for(const link of document.querySelectorAll('nav a'))if(link.dataset.page===page){link.classList.toggle('is-locked',false);link.setAttribute('aria-label',link.textContent.trim().replace(/ ·$/,''));}}
function practiceComplete(){return PRACTICE.every((_,i)=>lesson.practiceSolved.includes(i));}
function gameComplete(){return !!lesson.gameComplete||storedJSON("gdp-adventure-v1",{}).ending===true;}
const TEACHER_VIEW=new URLSearchParams(location.search).get('view')==='teacher';
// 교사가 반 전체를 이동시키면 그 활동까지 잠금이 풀린다.
function classUnlocked(stage){let max=0;try{max=Number(localStorage.getItem('gdp-class-unlock'))||0;}catch{}return max>=stage;}
function canGame(){return TEACHER_VIEW||practiceComplete()||classUnlocked(2);}
function canQuiz(){return TEACHER_VIEW||gameComplete()||classUnlocked(3);}
window.GDPLesson={canEnterGame:canGame,completeGame(){lesson.gameComplete=true;saveLesson();unlockNav("quiz");},canEnterQuiz:canQuiz,route:()=>route()};
const filters = ["전체",...new Set(PRACTICE.map(([topic]) => topic))];
let selectedFilter = filters[0];
let practiceIndex = Math.max(0,Math.min(PRACTICE.length-1,Number(lesson.practiceIndex)||0));
const practiceAnswers = new Map(PRACTICE.flatMap((item,i)=>Object.hasOwn(lesson.practiceAnswers,i)?[[item,lesson.practiceAnswers[i]]]:[]));
let popupTimer=0;
const answerPopup=$("answer-popup");
function cancelFeedback(){clearTimeout(popupTimer);popupTimer=0;if(answerPopup.open)answerPopup.close();}
let waitTimer=0;
function answerNotice(right,reason="",retry=null,waitUntil=0){
 cancelFeedback();clearInterval(waitTimer);const content=answerPopup.querySelector(".answer-popup-content");content.replaceChildren();answerPopup.className=right?"answer-right":"answer-wrong";
 const icon=document.createElement("div");icon.className="answer-mark";icon.textContent=right?"✓":"✕";icon.setAttribute("aria-hidden","true");
 const title=document.createElement("h3");title.id="answer-popup-title";title.textContent=right?"정답이에요!":"오답이에요";content.append(icon,title);
 if(reason){const text=document.createElement("p");text.textContent=reason;content.append(text);}
 if(retry){const button=document.createElement("button");button.className="button primary";button.textContent="다시 풀기";button.onclick=()=>{if(Date.now()<waitUntil)return;clearInterval(waitTimer);cancelFeedback();retry();};
  // 찍기 방지: 틀리면 해설을 읽는 동안 정해진 시간 뒤에만 다시 풀 수 있다.
  if(waitUntil>Date.now()){
   const tip=document.createElement("p");tip.className="answer-wait";tip.textContent="찍으면 손해! 해설을 읽고 다시 풀어 봐.";content.append(tip);
   const tick=()=>{const left=Math.ceil((waitUntil-Date.now())/1000);if(left>0){button.disabled=true;button.textContent=left+"초 뒤 다시 풀기";}else{clearInterval(waitTimer);button.disabled=false;button.textContent="다시 풀기";}};
   tick();waitTimer=setInterval(tick,250);
  }
  content.append(button);}
 answerPopup.showModal();
 if(right)popupTimer=setTimeout(()=>{cancelFeedback();document.querySelector('.page-panel:not([hidden]) [data-question]')?.focus();},900);
}
answerPopup.addEventListener("cancel",event=>{event.preventDefault();if(answerPopup.className==="answer-wrong"&&!answerPopup.querySelector("button:disabled")){cancelFeedback();}});
function progress(index,length,caption) {
 return '<div class="progress-info"><strong>'+(index+1)+' / '+length+'</strong><span>'+caption+'</span></div><div class="progress-track" aria-hidden="true"><span style="width:'+((index+1)/length*100)+'%"></span></div>';
}
function choices(answer,correct) {
 return '<div class="choices" role="group" aria-label="한국 GDP 포함 여부">'+[true,false].map(option=>'<button type="button" class="choice'+(answer===option?' is-selected':'')+(correct===option?' is-correct':'')+'" data-answer="'+option+'"'+(answer===undefined?'':' disabled')+'>'+(option?'포함돼':'포함되지 않아')+'</button>').join('')+'</div>';
}
function question(text,topic) {
 return '<div class="question"><p class="question-label">올해 한국 GDP에 들어갈까?'+(topic?' · '+topic:'')+'</p><p tabindex="-1" data-question>'+text+'</p></div>';
}
function practiceItems(){return PRACTICE.filter(([topic])=>selectedFilter==='전체'||selectedFilter===topic);}
function renderPractice(focus) {
 const body=$("practice-body"),items=practiceItems();
 if(practiceComplete()){
  unlockNav("game");body.innerHTML='<div class="practice-complete"><h3 tabindex="-1" data-question>사례 분류 완료!</h3><p>GDP의 기준을 익혔어. 이제 마을에서 생산 기록을 찾아보자.</p><a class="button primary" href="#game">마을 탐험 시작</a><details class="practice-review"><summary>사례와 해설 다시 보기</summary>'+PRACTICE.map(([,text,correct,reason],i)=>'<details><summary>'+(i+1)+'. '+(lesson.practiceAnswers[i]===correct?'첫 답 정답':'다시 풀어 완료')+' · '+text+'</summary><p>'+(correct?'포함돼. ':'포함되지 않아. ')+reason+'</p></details>').join('')+'</details></div>';
  if(focus)body.querySelector('[data-question]')?.focus();return;
 }
 practiceIndex=Math.min(practiceIndex,items.length-1);
 const item=items[practiceIndex],[topic,text,correct,reason]=item,id=PRACTICE.indexOf(item),solved=lesson.practiceSolved.includes(id);
 body.innerHTML='<div class="filter" role="group" aria-label="사례 주제">'+filters.map((label,i)=>'<button type="button" data-filter="'+i+'" aria-pressed="'+(label===selectedFilter)+'">'+label+'</button>').join('')+'</div>'+progress(practiceIndex,items.length,'완료 '+lesson.practiceSolved.length+' / '+PRACTICE.length+'개')+question(text,topic)+choices(solved?correct:undefined,solved?correct:undefined)
 +(solved?'<div class="feedback"><strong>확인한 사례</strong> '+reason+'</div>':'')
 +'<div class="activity-nav"><button type="button" class="button" data-step="-1"'+(practiceIndex===0?' disabled':'')+'>이전 사례</button>'+(solved?'<button type="button" class="button" data-step="1">다음 사례</button>':'')+'</div>';
 if(focus)body.querySelector(focus)?.focus();
}
function advancePractice(){
 const items=practiceItems();let next=items.findIndex((item,i)=>i>practiceIndex&&!lesson.practiceSolved.includes(PRACTICE.indexOf(item)));
 if(next<0)next=items.findIndex(item=>!lesson.practiceSolved.includes(PRACTICE.indexOf(item)));
 if(next<0&&!practiceComplete()){selectedFilter='전체';practiceIndex=PRACTICE.findIndex((_,i)=>!lesson.practiceSolved.includes(i));}
 else if(next>=0)practiceIndex=next;
 lesson.practiceIndex=selectedFilter==='전체'?practiceIndex:PRACTICE.indexOf(practiceItems()[practiceIndex]);saveLesson();renderPractice('[data-question]');
}
$("practice-body").addEventListener("click",event=>{
 const filter=event.target.closest('[data-filter]'),step=event.target.closest('[data-step]'),choice=event.target.closest('[data-answer]');
 if(filter){cancelFeedback();selectedFilter=filters[Number(filter.dataset.filter)];practiceIndex=0;renderPractice();}
 if(step){cancelFeedback();if(Number(step.dataset.step)>0)advancePractice();else{practiceIndex=Math.max(0,practiceIndex-1);renderPractice('[data-question]');}}
 if(choice){
  const item=practiceItems()[practiceIndex],id=PRACTICE.indexOf(item),answer=choice.dataset.answer==='true';
  if(lesson.practiceSolved.includes(id))return;
  // 새로고침으로 기다림을 건너뛰지 못하게 남은 시간을 저장해 둔다.
  if(Date.now()<(lesson.practiceWaitUntil||0)){answerNotice(false,lesson.practiceWaitReason||"",()=>renderPractice('[data-question]'),lesson.practiceWaitUntil);return;}
  if(!practiceAnswers.has(item)){practiceAnswers.set(item,answer);lesson.practiceAnswers[id]=answer;}
  const right=answer===item[2];if(right){lesson.practiceSolved.push(id);saveLesson();advancePractice();answerNotice(true);}
  else{lesson.practiceWaitUntil=Date.now()+PRACTICE_WRONG_WAIT;lesson.practiceWaitReason=item[3];saveLesson();answerNotice(false,item[3],()=>renderPractice('[data-question]'),lesson.practiceWaitUntil);}
 }
});

let quizItems = [];
let quizAnswers = [];
let quizResolved = [];
let quizIndex = 0;
let quizPhase = "intro";
let quizRoom = "";
let quizNickname = "";
let participantId = "";
let pendingScore = null;
let leaderboardRoom = "";
let boardRequest = 0;

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length-1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [shuffled[i],shuffled[j]] = [shuffled[j],shuffled[i]];
  }
  return shuffled;
}

function getParticipantId() {
  if (participantId) return participantId;
  try {
    participantId = localStorage.getItem("gdp-quiz-participant") || crypto.randomUUID();
    localStorage.setItem("gdp-quiz-participant",participantId);
  } catch {
    participantId = crypto.randomUUID();
  }
  return participantId;
}

function quizFeedback(answer, correct, reason) {
  const right = answer === correct;
  const label = right ? "정답!" : "오답 · 정답은 ‘" + (correct ? "포함돼" : "포함되지 않아") + "’";
  return '<div class="feedback' + (right ? "" : " wrong") + '" tabindex="-1" data-feedback><strong>' + label + '</strong><p>' + reason + '</p></div>';
}

const QUIZ_KEY="gdp-quiz-progress-v1";
function saveQuiz(){
 try{localStorage.setItem(QUIZ_KEY,JSON.stringify({items:quizItems.map(item=>QUIZ.indexOf(item)),answers:quizAnswers,resolved:quizResolved,index:quizIndex,phase:quizPhase,room:quizRoom,nickname:quizNickname,pending:pendingScore}));}catch{}
}
function restoreQuiz(){
 const saved=storedJSON(QUIZ_KEY,null);
 if(!saved||!Array.isArray(saved.items)||saved.items.some(i=>!QUIZ[i]))return;
 quizItems=saved.items.map(i=>QUIZ[i]);quizAnswers=saved.answers||[];quizResolved=saved.resolved||[];
 quizIndex=Math.min(Number(saved.index)||0,quizItems.length);quizPhase=saved.phase||"intro";
 quizRoom=saved.room||"";quizNickname=saved.nickname||"";pendingScore=saved.pending||null;
 // 답을 고른 뒤 해설 창에서 새로고침했다면 다음 문제로 넘어간 상태로 이어 간다.
 if(quizPhase!=="intro"&&quizResolved[quizIndex]&&quizIndex<quizItems.length)quizIndex++;
 if(quizPhase!=="intro"&&quizIndex>=quizItems.length&&!/complete/.test(quizPhase))quizPhase=quizPhase==="review"?"review-complete":"complete";
}
function getMissedItems() {
  return quizItems.filter((item,i) => item[2] !== quizAnswers[i]);
}

function startQuiz(items, mode) {
  cancelFeedback();quizItems = shuffle(items);
  quizAnswers = [];quizResolved = [];
  quizIndex = 0;
  quizPhase = mode;
  renderQuiz("[data-question]");
}

function renderQuiz(focus) {
  saveQuiz();
  const body = $("quiz-body");
  if (quizPhase === "intro") {
    body.innerHTML = '<div class="quiz-intro"><h3>시간이 남으면 도전!</h3><p>' + QUIZ.length + '문제 · 답을 고르면 바로 해설을 볼 수 있어.</p>'
      + '<form id="quiz-entry"><div class="quiz-fields"><label>반 코드<input id="quiz-room" placeholder="예: 203A" maxlength="16" autocomplete="off"></label><label>별명<input id="quiz-nickname" placeholder="예: 모찌" maxlength="12" autocomplete="off"></label></div>'
      + '<p class="quiz-entry-note">같은 반 코드를 쓰면 첫 점수가 같은 순위표에 올라가. 별명은 순위표에 보여.</p><p class="quiz-entry-error" role="alert"></p>'
      + '<div class="quiz-actions"><button class="button primary" type="submit">추가 퀴즈 시작</button><button type="button" class="button" data-quiz="solo">혼자 풀기</button><button type="button" class="button" data-quiz="board">순위표 보기</button></div></form></div>';
    $("quiz-room").value = quizRoom || (window.GDPClass?.room?.() || "");
    $("quiz-nickname").value = quizNickname;
  } else if (quizPhase === "complete" || quizPhase === "review-complete") {
    const missed = getMissedItems().length;
    body.innerHTML = '<div class="quiz-result"><h3 tabindex="-1" data-score>' + quizItems.length + '문제 중 ' + (quizItems.length - missed) + '문제 정답!</h3>'
      + '<p>' + (missed ? "틀린 문제를 다시 풀어 봐." : "모든 문제를 맞혔어!") + '</p><div class="quiz-actions">'
      + (missed ? '<button type="button" class="button primary" data-quiz="retry">틀린 문제만 다시 풀기 (' + missed + '개)</button>' : '')
      + '<button type="button" class="button" data-quiz="intro">퀴즈 처음으로</button></div><div class="quiz-review">'
      + quizItems.map(([,text,correct,reason],i) => '<details><summary>' + (i+1) + '. ' + (quizAnswers[i] === correct ? "정답" : "오답") + ' · ' + text + '</summary><p>내 답 ' + (quizAnswers[i] ? "포함돼" : "포함되지 않아") + ' · 정답 ' + (correct ? "포함돼" : "포함되지 않아") + '</p><p>' + reason + '</p></details>').join("")
      + '</div></div>';
  } else {
    const [,text] = quizItems[quizIndex];
    body.innerHTML = progress(quizIndex,quizItems.length,quizPhase === "review" ? "틀린 문제 다시 풀기" : "추가 퀴즈 · 선택")+question(text)+choices(undefined);

  }
  if (focus) body.querySelector(focus)?.focus();
}

async function renderBoard(room, submission = null) {
  const request = ++boardRequest;
  const board = $("quiz-board");
  leaderboardRoom = room;
  board.hidden = false;
  board.innerHTML = '<div class="card-heading"><h3>반 퀴즈 순위</h3><button type="button" class="button" data-refresh>새로고침</button></div><p class="board-status" role="status">순위표 불러오는 중…</p>';
  const status = board.querySelector(".board-status");
  try {
    const params = new URLSearchParams({room,participant:getParticipantId()});
    for(let i=0;!window.GDPFirebase&&i<150;i++)await new Promise(r=>setTimeout(r,100));
    const data = await window.GDPFirebase.request("/api/leaderboard?" + params, submission);
    if (submission && pendingScore === submission) pendingScore = null;
    if (request !== boardRequest) return;
    status.textContent = room + "반 · 첫 점수 기준 · 동점은 공동 순위";
    if (data.own) {
      const personal = document.createElement("p");
      personal.className = "board-personal";
      personal.textContent = "내 첫 기록  " + data.own.rank + "위 · " + data.own.score + " / " + QUIZ.length + "점";
      board.append(personal);
    }
    if (!data.rows.length) {
      const empty = document.createElement("p");
      empty.textContent = "아직 기록이 없어.";
      board.append(empty);
      return;
    }
    const list = document.createElement("ul");
    list.className = "board-list";
    for (const row of data.rows) {
      const item = document.createElement("li");
      for (const text of [row.rank + "위",row.nickname,row.score + "점"]) {
        const value = document.createElement("span");
        value.textContent = text;
        item.append(value);
      }
      list.append(item);
    }
    board.append(list);
  } catch {
    if (request !== boardRequest) return;
    status.textContent = submission ? "점수를 저장하지 못했어. 새로고침을 눌러 다시 시도해 봐." : "순위표를 불러오지 못했어. 다시 시도해 봐.";
  }
}

$("quiz-board").addEventListener("click", (event) => {
  if (event.target.closest("[data-refresh]")) {
    renderBoard(leaderboardRoom,pendingScore?.room === leaderboardRoom ? pendingScore : null);
  }
});

function readQuizEntry(needsNickname) {
  const form = $("quiz-entry");
  const room = $("quiz-room").value.trim().toUpperCase();
  const nickname = $("quiz-nickname").value.trim();
  const validRoom = /^[A-Z0-9]{4,16}$/.test(room);
  const validNick = /^[\p{L}\p{N} _-]{1,12}$/u.test(nickname);
  form.querySelector(".quiz-entry-error").textContent = !validRoom ? "반 코드를 영문이나 숫자 4~16자로 입력해 줘."
    : needsNickname && !validNick ? "별명을 1~12자로 입력해 줘." : "";
  return validRoom && (!needsNickname || validNick) ? {room, nickname} : null;
}

$("quiz-body").addEventListener("submit",(event) => {
  if (event.target.id !== "quiz-entry") return;
  event.preventDefault();
  const entry = readQuizEntry(true);
  if (!entry) return;
  quizRoom = entry.room;
  quizNickname = entry.nickname;
  boardRequest++;
  $("quiz-board").hidden = true;
  startQuiz(QUIZ,"ranked");
});

$("quiz-body").addEventListener("click",(event) => {
  const action = event.target.closest("[data-quiz]")?.dataset.quiz;
  if (action === "solo") {
    boardRequest++;
    $("quiz-board").hidden = true;
    startQuiz(QUIZ,"solo");
  }
  if (action === "board") {
    const entry = readQuizEntry(false);
    if (entry) {
      quizRoom = entry.room;
      renderBoard(quizRoom,pendingScore?.room === quizRoom ? pendingScore : null);
    }
  }
  if (action === "intro") {
    quizPhase = "intro";
    renderQuiz("#quiz-room");
  }
  if (action === "retry") startQuiz(getMissedItems(),"review");
  const choice=event.target.closest('[data-answer]');
  if(choice&&!quizResolved[quizIndex]){
    const answer=choice.dataset.answer==='true',item=quizItems[quizIndex];
    if(quizAnswers[quizIndex]===undefined)quizAnswers[quizIndex]=answer;
    if(answer===item[2]){quizResolved[quizIndex]=true;advanceQuiz();answerNotice(true);}
    else answerNotice(false,item[3],()=>renderQuiz('[data-question]'));
  }
});

function advanceQuiz(){
 if(!quizResolved[quizIndex])return;
 quizIndex++;
 if(quizIndex<quizItems.length){renderQuiz('[data-question]');return;}
 if(quizPhase==='ranked'){
  const answers=Array(QUIZ.length);quizItems.forEach((item,i)=>{answers[QUIZ.indexOf(item)]=quizAnswers[i];});
  pendingScore={room:quizRoom,participant:getParticipantId(),nickname:quizNickname,answers};renderBoard(quizRoom,pendingScore);
 }
 quizPhase=quizPhase==='review'?'review-complete':'complete';renderQuiz('[data-score]');
}
function route() {
 cancelFeedback();const requested=window.location.hash.slice(1);
 let page=['ranking','practice','quiz','game'].includes(requested)?requested:'practice';
 let notice='';
 if(page==='game'&&!canGame()){page='practice';notice='먼저 사례 분류를 마치면 마을 탐험이 열려.';}
 if(page==='quiz'&&!canQuiz()){page=canGame()?'game':'practice';notice='추가 퀴즈는 마을 탐험을 마친 뒤 시간이 남으면 도전해.';}
 if(page!==requested)history.replaceState(null,'','#'+page);
 $('lesson-notice').textContent=notice;$('lesson-notice').hidden=!notice;
 for(const panel of document.querySelectorAll('.page-panel'))panel.hidden=panel.id!==page;
 for(const link of document.querySelectorAll('nav a')){
  if(link.dataset.page===page)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  const locked=link.dataset.page==='game'&&!canGame()||link.dataset.page==='quiz'&&!canQuiz();link.classList.toggle('is-locked',locked);link.setAttribute('aria-label',link.textContent.trim()+(locked?' · 앞 활동 완료 후 열림':''));
 }
 document.body.classList.toggle('game-active',page==='game');window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
renderRanking();renderPractice();restoreQuiz();renderQuiz();if(pendingScore&&quizRoom)renderBoard(quizRoom,pendingScore);route();
