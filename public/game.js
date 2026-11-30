(() => {
"use strict";
const $ = id => document.getElementById(id);
const points = 100;
const decisions = GDP_GAME_DECISIONS;
const zones = GDP_GAME_ZONES;
const SAVE = "gdp-adventure-v1";
const RULES = [
  "올해인지, 국내에서 생산했는지 확인한다",
  "이번에 재화나 서비스가 새로 생겼는지 확인한다",
  "최종 용도와 중복 계산 여부를 확인한다",
  "누구에게 제공했고 통계에서 파악할 수 있는지 확인한다",
  "생산 가치와 환경 상태를 따로 살펴본다"
];
const roomPattern = /^[A-Z0-9]{4,16}$/;
const nickPattern = /^[\p{L}\p{N} _-]{1,12}$/u;
const held = new Set();
const dialog = $("game-dialog");
const board = $("game-ending");
let play = null, x = 26, py = 0, vy = 0, jumps = 0, stand = null, dropT = 0, offGround = false, direction = 1, near = null;
let audio = null, sounds = read("gdp-sounds") !== false, conveyor = null, lastHint = 0, boardBusy = false;
let teacher = read("gdp-game-teacher");
const TEACHER_MODE = new URLSearchParams(location.search).get("view")==="teacher";
let combatTime=0, attackCooldown=0, swing=0, shots=[], sparks=[], hazards=[], enemyMotion={};
let invincible=0, guardTimer=0, respawnTimer=0, attackChain=0, lastAttack=-10, hurtFlash=0, bufferedAttack=null;
const SCHOOL_ENEMIES=[
 {name:"급식 대장",icon:"school-lunch"},
 {name:"지각 알람",icon:"school-clock"},
 {name:"매점 봉지",icon:"school-snack"},
 {name:"숙제 폭탄",icon:"school-homework"},
 {name:"농구부 주장",icon:"school-ball"},
 {name:"시험지 야차",icon:"school-exam"}
];
const PATTERN_TIPS={
 rush:"빨간 예고 뒤에 돌진! 점프하거나 방어한 뒤 반격해.",
 wave:"바닥으로 종소리가 퍼져. 점프로 넘거나 방어해.",
 throw:"과자를 두 번 던져. 방어하고 가까이 붙어서 공격해.",
 rain:"바닥 표시에 종이가 떨어져. 표시 밖으로 움직여!",
 bounce:"공이 튀어 와. 거리를 조절하고 방어해.",
 leap:"몸을 웅크리면 곧 뛰어들어! 옆으로 피하고 착지 순간을 노려.",
 mix:"돌진·파동·종이 비·도약을 번갈아 써. 공격 직후가 반격 기회!"
};
// 구역마다 새로 얻는 무기. 그 구역의 기록을 하나 해결해야 손에 들어온다.
const WEAPONS=[
 {name:"J 지팡이",kind:"bolt",range:112,cool:.3,vert:44,power:1,tip:"마법 구슬을 쏘는 기본 지팡이"},
 {name:"벨 부메랑",kind:"boomerang",range:138,cool:.34,vert:52,power:1,tip:"멀리 날아가는 자전거 벨 부메랑"},
 {name:"스패너 해머",kind:"slam",range:66,cool:.42,vert:38,power:2,tip:"짧지만 묵직한 한 방"},
 {name:"바게트 대검",kind:"slash",range:80,cool:.24,vert:44,power:1,tip:"빠르게 연속으로 베는 대검"},
 {name:"빗자루 창",kind:"thrust",range:108,cool:.22,vert:34,power:1,tip:"길게 찌르는 가장 빠른 창"},
 {name:"계산기 캐논",kind:"beam",range:156,cool:.3,vert:70,power:2,tip:"위아래 어디든 닿는 광선포"}
];
// 구역별 지형: 발판(plats) · 상자(items) · 몬스터 배치. h는 바닥에서의 높이(px).
const LEVELS=[
 {gate:870,card:{x:128,h:0},star:{x:384,h:98},potion:{x:560,h:0},
  plats:[{x:232,w:54,h:26},{x:300,w:56,h:52}],
  items:[{x:180,h:0},{x:328,h:52}],
  enemies:[{x:470,h:0,pattern:"rush"},{x:650,h:0,move:"ambush",pattern:"rush"},{x:780,h:0,elite:true,pattern:"rush"}]},
 {gate:985,card:{x:128,h:0},star:{x:484,h:134},potion:{x:610,h:0},
  plats:[{x:205,w:50,h:26},{x:268,w:48,h:52},{x:204,w:48,h:80},{x:326,w:130,h:84}],
  items:[{x:170,h:0},{x:228,h:80},{x:446,h:84}],
  enemies:[{x:372,h:84,move:"patrol",range:36,pattern:"wave"},{x:545,h:0,pattern:"wave"},{x:715,h:0,move:"ambush",pattern:"leap"},{x:868,h:0,elite:true,pattern:"wave"}]},
 {gate:1095,card:{x:128,h:0},star:{x:412,h:128},potion:{x:626,h:40},
  plats:[{x:198,w:48,h:22,move:{axis:"y",range:50,speed:1.25}},{x:262,w:92,h:74},{x:372,w:44,h:74,move:{axis:"x",range:66,speed:1.05}},{x:500,w:84,h:74},{x:602,w:50,h:40}],
  items:[{x:165,h:0},{x:306,h:74},{x:542,h:74},{x:706,h:0}],
  enemies:[{x:330,h:0,pattern:"throw"},{x:770,h:0,move:"ambush",pattern:"throw"},{x:890,h:0,pattern:"leap"},{x:1012,h:0,elite:true,pattern:"throw"}]},
 {gate:925,card:{x:128,h:0},star:{x:362,h:136},potion:{x:640,h:0},
  plats:[{x:194,w:38,h:40},{x:256,w:34,h:84},{x:318,w:32,h:84,move:{axis:"x",range:44,speed:1.15}},{x:428,w:76,h:84}],
  items:[{x:466,h:84}],
  enemies:[{x:560,h:0,pattern:"rain"},{x:705,h:0,move:"ambush",pattern:"rain"},{x:825,h:0,elite:true,pattern:"leap"}]},
 {gate:1050,card:{x:128,h:0},star:{x:456,h:104},potion:{x:666,h:50},
  plats:[{x:190,w:82,h:34},{x:302,w:70,h:66},{x:410,w:58,h:40},{x:506,w:92,h:78},{x:640,w:52,h:50}],
  items:[{x:160,h:0},{x:338,h:66},{x:560,h:78}],
  enemies:[{x:232,h:34,move:"patrol",range:26,pattern:"bounce"},{x:440,h:0,pattern:"leap"},{x:765,h:0,move:"ambush",pattern:"bounce"},{x:880,h:0,pattern:"leap"},{x:985,h:0,elite:true,pattern:"bounce"}]},
 {gate:1145,card:{x:128,h:0},star:{x:302,h:116},potion:{x:700,h:0},
  plats:[{x:194,w:44,h:36},{x:262,w:40,h:70,move:{axis:"x",range:54,speed:1.3}},{x:388,w:46,h:92},{x:468,w:40,h:54,move:{axis:"y",range:34,speed:1.5}},{x:544,w:84,h:60}],
  items:[{x:160,h:0},{x:411,h:92},{x:588,h:60}],
  enemies:[{x:340,h:0,pattern:"mix"},{x:765,h:0,move:"ambush",pattern:"leap"},{x:885,h:0,move:"ambush",pattern:"rain"},{x:1045,h:0,boss:true,pattern:"mix"}]}
];
const GRAVITY=560,JUMP=200,AIR_JUMP=185;
function enemySpecs(zone=play.zone){
 return LEVELS[zone].enemies.map((e,i)=>({key:zone+":"+i,max:e.boss?100:e.elite?36+zone*6:24+zone*4,boss:!!e.boss,elite:!!e.elite,range:0,move:"stay",...e,...SCHOOL_ENEMIES[zone],tip:PATTERN_TIPS[e.pattern]}));
}
function damage(key){return play.battles?.[key]||0;}
function charge(){return play.energy||0;}
function armed(){return zoneIds().some(completed);}
function weapon(){return WEAPONS[play.zone];}
function enemiesDone(){return enemySpecs().every(e=>damage(e.key)>=e.max);}
function kills(){let n=0;for(let z=0;z<zones.length;z++)for(const e of enemySpecs(z))if(damage(e.key)>=e.max)n++;return n;}
function toStart(px=26){x=px;py=0;vy=0;stand=null;jumps=0;dropT=0;offGround=false;}
function ensureAdventure(){
 play.battles ||= {};play.minis ||= {};play.avatar ||= read("gdp-avatar")||"girl";play.hp=Number.isFinite(play.hp)?Math.min(5,Math.max(1,play.hp)):5;play.energy ||=0;
 if(play.combatVersion!==4){
  // 지형과 몬스터 배치가 바뀌었으므로 지난 구역은 완료로, 현재 구역은 처음부터 다시 싸운다.
  play.battles={};
  for(let z=0;z<zones.length;z++){
   for(const e of enemySpecs(z))play.battles[e.key]=z<play.zone||play.ending?e.max:0;
   if(z<play.zone||play.ending)play.minis[z]=true;
  }
  play.combatVersion=4;
 }
 attackCooldown=0;swing=0;shots=[];sparks=[];hazards=[];enemyMotion={};guardTimer=0;invincible=1;respawnTimer=0;bufferedAttack=null;
}
function motion(e){return enemyMotion[e.key] ||= {x:e.x,y:e.h,phase:"idle",t:0,cycle:0,dir:-1,aim:0,vx:0,hidden:e.move==="ambush"&&damage(e.key)===0};}
function homeX(e){return e.move==="patrol"?e.x+Math.sin(combatTime*1.3+e.x)*e.range:e.x+Math.sin(combatTime*2)*5;}
function guarding(){return held.has("guard")||guardTimer>0;}
function liveEnemies(){return enemySpecs().filter(e=>damage(e.key)<e.max&&!motion(e).hidden).map(e=>{const m=motion(e);return {...e,hp:e.max-damage(e.key),x:m.x,y:m.y,phase:m.phase,t:m.t,pattern:m.pattern||e.pattern,aim:m.aim};});}
function block(){if(!started()||dialog.open||respawnTimer)return;guardTimer=.7;held.delete("right");held.delete("left");chime([350,520]);}
function attack(special=false){
 if(!started()||dialog.open||respawnTimer)return;
 if(!armed()){celebrate("이 구역의 기록을 하나 해결하면 「"+weapon().name+"」을(를) 얻어!");return;}
 if(attackCooldown>0){bufferedAttack={special:!!special};return;}
 if(special&&charge()<2){note("스킬 에너지가 부족해.");return;}
 // Attack cancels guard and turns toward the nearest reachable opponent.
 guardTimer=0;held.delete("guard");
 const w=weapon(),range=w.range+(special?58:0),reach=w.vert+(special?16:0);
 const target=liveEnemies().filter(e=>e.phase!=="drop"&&Math.abs(e.x-x)<=range&&Math.abs(e.y-py)<=reach).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];
 if(target)direction=target.x<x?-1:1;
 const chain=combatTime-lastAttack<1.05?attackChain%3+1:1;attackChain=chain;lastAttack=combatTime;
 swing=.32;attackCooldown=special?w.cool+.35:w.cool;
 // Missing with a skill never strands the player with an empty meter.
 if(special&&target){play.energy-=2;save();}
 const handY=149-py-22;
 shots.push({kind:w.kind,dir:direction,fromX:x+direction*9,fromY:handY,toX:target?target.x:x+direction*Math.min(range,special?150:100),toY:target?149-target.y-24:handY,t:0,duration:w.kind==="slam"||w.kind==="slash"?.16:special?.3:.22,target:target?.key,power:special?w.power+3:chain===3?w.power+1:w.power,special,chain});
 chime(special?[520,780,1040]:chain===3?[660,990]:[550,740]);update();
 if(!target)note("좀 더 가까이!");
}

function hitEnemy(key,amount,shot){
 const e=enemySpecs().find(e=>e.key===key);if(!e||damage(key)>=e.max)return;
 const m=motion(e),counter=m.phase==="recover",guarded=e.boss&&m.phase==="windup";
 const power=guarded&&!shot.special?0:counter?amount+1:amount;
 if(power){play.battles[key]=Math.min(e.max,damage(key)+power);play.energy=Math.min(8,charge()+.5);}
 const won=damage(key)>=e.max;
 sparks.push({x:m.x,y:149-m.y-33,t:0,killed:won,label:won?"승리!":guarded&&!power?"방어 중":counter?"반격! -"+power:"명중! -"+power});
 if(won){chime([784,988,1319]);celebrate(e.name+" 클리어! · XP +8");note(enemiesDone()?"이번 구역 전투 끝! 남은 기록과 개념 카드를 확인해.":"승리! 다음 구역으로 가기 전에 남은 기록도 챙겨.");}
 else {chime([392,660]);note(power?e.name+" 체력 "+(e.max-damage(key))+" · 공격 예고를 보고 피하거나 방어해.":"야차가 방어 중이야. 공격 직후 빈틈을 노려!");}
 save();update();
}
function hurt(sourceX,label){
 if(invincible>0||respawnTimer)return;
 if(guarding()){
  invincible=.35;play.energy=Math.min(8,charge()+1);sparks.push({x,y:110-py,t:0,label:"BLOCK!"});note("방어 성공! 에너지 +1 · 이제 반격!");chime([440,880]);update();return;
 }
 play.hp=Math.max(0,play.hp-1);invincible=1.35;hurtFlash=.25;
 x=Math.max(16,Math.min(zoneLayout().width-16,x+(x<sourceX?-20:20)));
 if(stand!==null){stand=null;jumps=1;}
 sparks.push({x,y:110-py,t:0,label:"-1 HP"});chime([220,165]);
 note(label+"에 맞았어! 남은 체력 "+play.hp+" · H 방어 / Space 점프");
 if(play.hp===0){respawnTimer=1.2;celebrate("잠깐 쉬고 다시 도전! 푼 문제와 전투 기록은 그대로야.");}
 save();update();
}
function enemyAttack(e,m){
 const dir=m.dir,base=m.y;
 if(m.pattern==="wave")hazards.push({kind:"wave",x:m.x,y:145,base,vx:dir*120,age:0,life:4,source:m.x});
 if(m.pattern==="throw")for(let i=0;i<2;i++)hazards.push({kind:"snack",x:m.x-dir*i*25,y:124-i*7,base,vx:dir*(110+i*15),age:-i*.25,life:4,source:m.x});
 if(m.pattern==="rain")for(const offset of [-25,0,25])hazards.push({kind:"rain",x:m.aim+offset,y:34,base:0,vx:0,age:0,life:1.5,source:m.x,wait:.55});
 if(m.pattern==="bounce")hazards.push({kind:"ball",x:m.x,y:134,base,vx:dir*110,age:0,life:4,source:m.x});
 if(m.pattern==="leap")m.vx=Math.max(-165,Math.min(165,(m.aim-m.x)/.7));
}
function combatTick(dt){
 if(dialog.open||document.hidden||window.GDPPaused)return false;
 combatTime+=dt;attackCooldown=Math.max(0,attackCooldown-dt);swing=Math.max(0,swing-dt);invincible=Math.max(0,invincible-dt);guardTimer=Math.max(0,guardTimer-dt);hurtFlash=Math.max(0,hurtFlash-dt);
 if(armed()&&!respawnTimer&&attackCooldown===0&&(bufferedAttack||held.has("attack"))){const pending=bufferedAttack;bufferedAttack=null;attack(!!pending?.special);}
 if(respawnTimer){respawnTimer=Math.max(0,respawnTimer-dt);if(!respawnTimer){play.hp=5;toStart(65);hazards=[];invincible=2;save();update();}return false;}
 for(const e of enemySpecs()){
  if(damage(e.key)>=e.max)continue;
  const m=motion(e);
  // 기습형: 가까이 오기 전에는 보이지 않다가 머리 위에서 뛰어내린다.
  if(m.hidden){
   if(Math.abs(x-e.x)<76&&Math.abs(py-e.h)<70||x>e.x-40){m.hidden=false;m.phase="drop";m.t=0;m.y=e.h+178;chime([880,660,880]);celebrate("⚠ "+e.name+" 기습!");}
   continue;
  }
  m.t+=dt;
  if(m.phase==="drop"){
   if(m.t>.5){
    m.y=Math.max(e.h,m.y-430*dt);
    if(m.y<=e.h){m.phase="recover";m.t=.5;sparks.push({x:m.x,y:149-e.h-10,t:0,label:"쿵!"});chime([150,110]);if(Math.abs(x-m.x)<26&&Math.abs(py-e.h)<22)hurt(m.x,e.name+"의 기습");}
   }
   continue;
  }
  if(m.phase==="idle"){
   m.x+=(homeX(e)-m.x)*Math.min(1,dt*6);
   if(Math.abs(x-m.x)>165){m.t=0;}
   else if(m.t>(e.boss?.7:.95)){m.phase="windup";m.t=0;m.dir=x<m.x?-1:1;m.aim=x;m.pattern=e.pattern==="mix"?["rush","wave","rain","leap"][m.cycle%4]:e.pattern;}
  }else if(m.phase==="windup"&&m.t>(e.boss?.6:.8)){
   m.phase="attack";m.t=0;enemyAttack(e,m);chime([180+play.zone*35]);
  }else if(m.phase==="attack"){
   if(m.pattern==="rush")m.x=Math.max(e.x-70,Math.min(e.x+70,m.x+m.dir*190*dt));
   if(m.pattern==="leap"){m.x=Math.max(Math.max(20,e.x-120),Math.min(e.x+120,m.x+m.vx*dt));m.y=e.h+Math.sin(Math.PI*Math.min(1,m.t/.7))*46;}
   if(m.t>(m.pattern==="leap"?.7:.42)){m.y=e.h;m.phase="recover";m.t=0;m.cycle++;}
  }else if(m.phase==="recover"){
   if(m.pattern!=="leap")m.x+=(homeX(e)-m.x)*Math.min(1,dt*5);
   if(m.t>.95){m.phase="idle";m.t=0;}
  }
  if(Math.abs(m.x-x)<18&&Math.abs(m.y-py)<26)hurt(m.x,e.name);
 }
 for(const hazard of hazards){
  hazard.age+=dt;if(hazard.age<0)continue;
  if(hazard.kind==="rain"){if(hazard.age>hazard.wait)hazard.y+=220*dt;}
  else {hazard.x+=hazard.vx*dt;if(hazard.kind==="ball")hazard.y=137-Math.abs(Math.sin(hazard.age*7))*27;}
  const playerY=149-py-19;
  if(Math.abs(hazard.x-x)<13&&Math.abs(hazard.y-hazard.base-playerY)<(hazard.kind==="wave"?22:20))hurt(hazard.source,hazard.kind==="wave"?"종소리 파동":"몬스터 공격");
 }
 hazards=hazards.filter(h=>h.age<h.life&&h.y<170&&h.x>0&&h.x<zoneLayout().width);
 for(const shot of shots){shot.t+=dt;if(shot.t>=shot.duration&&!shot.finished){shot.finished=true;if(shot.target)hitEnemy(shot.target,shot.power,shot);}}
 shots=shots.filter(shot=>!shot.finished);sparks.forEach(s=>s.t+=dt);sparks=sparks.filter(s=>s.t<.75);
 const active=liveEnemies().find(e=>Math.abs(e.x-x)<150);
 $("game-danger").textContent=active?(active.phase==="windup"?"공격 예고! "+active.tip:active.phase==="recover"?"빈틈! 지금 반격해":"상대 · "+active.name+" · "+active.tip):"이동 ←→/AD · 점프 ↑/W/Space(2단) · F 공격 · Q 스킬 · H 방어";
 return true;
}

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function save() {
  if (play) {
    play.x = Math.round(x);
    write(SAVE, play);
  }
}
function getId() {
  const key = "gdp-game-participant";
  const prior = read(key);
  if (prior) return prior;
  const value = crypto.randomUUID();
  write(key,value);
  return value;
}
function started() { return play && !$("game-playing").hidden && !$("game").hidden; }
function zoneIds() {
  return decisions.flatMap((item,id) => item.zone === play.zone ? [id] : []);
}
function completed(id) { return !!play.resolved[id]; }
function xp() { return Object.keys(play.resolved).length * 18 + Object.keys(play.runes).length * 12 + Object.keys(play.stars || {}).length * 10 + kills()*8; }
function score() { return Object.entries(play.answers).filter(([id,answer]) => decisions[id].answer === answer).length * points; }
function recordsDone() { return !!play.runes[play.zone] && zoneIds().every(completed); }
function miniNeeded(){return [1,3,4].includes(play.zone)&&!play.minis?.[play.zone];}
function missionDone() { return recordsDone() && enemiesDone() && !miniNeeded(); }
function platsAt(time){
  return LEVELS[play.zone].plats.map(p=>{
    const swing=p.move?(Math.sin(time*p.move.speed)+1)/2*p.move.range:0;
    return {x:p.x+(p.move?.axis==="x"?swing:0),w:p.w,h:p.h+(p.move?.axis==="y"?swing:0),moving:p.move?.axis||""};
  });
}
function zoneLayout() {
  const level=LEVELS[play.zone];
  const isMini = play.zone === 3;
  const ids = zoneIds();
  const gateX = level.gate;
  return {map:zones[play.zone].map, width:gateX+70, plats:platsAt(combatTime), objects:[
    {kind:"npc", x:49, h:0},
    ...(!play.bag ? [{kind:"bag",x:101,h:0,ready:true}] : []),
    ...(!play.runes[play.zone] ? [{kind:"card",...level.card}] : []),
    ...(!play.stars?.[play.zone] ? [{kind:"star",...level.star}] : []),
    ...(!play.loot[play.zone] ? [{kind:"potion",...level.potion}] : []),
    ...(isMini ? [{kind:"item",id:ids.find(id=>!completed(id)),...level.items[0],mini:true,done:ids.every(completed)}]
      : ids.map((id,i)=>({kind:"item",id,...level.items[i],done:completed(id)}))),
    {kind:"gate",x:gateX,h:0,ready:missionDone(),label:recordsDone()&&enemiesDone()&&miniNeeded()?(play.zone===4?"종 치기":"퀴즈"):""}
  ]};
}
function physics(dt){
  const now=platsAt(combatTime),before=platsAt(combatTime-dt);
  if(stand!==null){
    const p=now[stand],q=before[stand];
    x+=p.x-q.x;py=p.h;
    if(x<p.x-5||x>p.x+p.w+5){stand=null;vy=0;jumps=1;}
  }
  if(stand===null&&(py>0||vy>0)){
    const prev=py;vy-=GRAVITY*dt;py+=vy*dt;
    if(vy<=0&&dropT<=0)for(const [i,p] of now.entries()){
      if(prev>=before[i].h-1.5&&py<=p.h&&x>=p.x-5&&x<=p.x+p.w+5){py=p.h;vy=0;stand=i;jumps=0;offGround=true;break;}
    }
    if(stand===null&&py<=0){py=0;vy=0;jumps=0;offGround=false;}
  }
  dropT=Math.max(0,dropT-dt);
}
function world(dt) {
  const running=combatTick(dt);
  if(running||(!window.GDPPaused&&!dialog.open&&!document.hidden))physics(dt);
  const layout=zoneLayout();
  const riding=play.mounted&&play.riding!==false&&!offGround;
  const speed=(riding&&py===0?128:82)*(guarding()?.4:1);
  const step=Number(held.has("right"))-Number(held.has("left"));
  if (!dialog.open && !respawnTimer && step && !window.GDPPaused) {
    direction=step;
    x=Math.max(13,Math.min(layout.width-13,x+step*dt*speed));
  }
  const star=layout.objects.find(obj=>obj.kind==="star");
  if(star&&Math.abs(star.x-x)<14&&star.h>=py-2&&star.h<=py+44){
    (play.stars ||= {})[play.zone]=true;
    save();update();celebrate("점프 별 획득 · XP +10");chime([587,784,988]);
  }
  const objects=layout.objects.filter(obj=>obj.kind!=="star" && Math.abs(obj.h-py)<12 && Math.abs(obj.x-x)<=23);
  const adjacent=objects.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0] || null;
  if (near?.kind!==adjacent?.kind || near?.x!==adjacent?.x) {
    $("game-interact").textContent=({npc:"말 걸기",bag:"수첩 줍기",card:"개념 줍기",potion:"포션 줍기",item:"조사하기",gate:"이동하기"})[adjacent?.kind] || "조사";
    $("game-inspect").textContent=$("game-interact").textContent;
  }
  near=adjacent;
  return {...layout,x,direction,near:adjacent,enemies:liveEnemies(),shots,sparks,hazards,swing,weapon:armed()?play.zone:-1,avatar:play.avatar,guarding:guarding(),invincible,hurtFlash,moving:!!step,mounted:riding,bell:play.bell,
    floorY:149-py,jump:0,airborne:stand===null&&py>0};
}
createGDPMap($("game-canvas"),world,started);
function chime(notes=[392,523]) {
  if (!sounds) return;
  try {
    audio ||= new AudioContext();
    if (audio.state==="suspended") audio.resume().catch(()=>{});
    for (const [i,note] of notes.entries()) {
      const osc=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime+i*.095;
      osc.type="triangle"; osc.frequency.value=note;
      gain.gain.setValueAtTime(.09,now); gain.gain.exponentialRampToValueAtTime(.001,now+.24);
      osc.connect(gain).connect(audio.destination); osc.start(now); osc.stop(now+.25);
    }
  } catch {}
}
let toastTimer, displayedLevel=0;
const toast=document.createElement("div");toast.className="game-loot-toast";toast.setAttribute("role","status");$("game").append(toast);
function celebrate(message){if(dialog.open){$("game-note").textContent=message;return;}toast.textContent=message;toast.classList.remove("visible");void toast.offsetWidth;toast.classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("visible"),2800);}
function note(message) { $("game-note").textContent=message; if(["좀 더 가까이!","스킬 에너지가 부족해."].includes(message))celebrate(message); }

function update() {
  const z=zones[play.zone];
  const level=1+Math.floor(xp()/66);
  if(displayedLevel && level>displayedLevel){celebrate("LEVEL UP! · Lv. "+level);chime([523,659,784,1047]);}
  displayedLevel=level;
  $("game-hp").textContent="HP "+"♥".repeat(play.hp)+"♡".repeat(5-play.hp);
  $("game-zone").textContent=z.name;
  $("game-chapter").textContent=(play.zone+1)+" / "+zones.length+" 구역 · 조사원 모험";
  $("game-level").textContent="Lv. "+(1+Math.floor(xp()/66))+" · "+xp()+" XP";
  $("game-score").textContent="첫 판단 "+score()+"점";
  $("game-power").textContent=armed()?weapon().name+" · 에너지 "+Math.floor(charge()):"무기 없음 · 기록 해결 필요";
  $("game-attack").classList.toggle("is-unarmed",!armed());$("game-skill").disabled=!armed();
  $("game-enemies").textContent="승리 "+enemySpecs().filter(e=>damage(e.key)>=e.max).length+" / "+enemySpecs().length;
  $("game-attack").setAttribute("aria-label","공격 · F");
  renderCollection();
  const pending=zoneIds().filter(id=>!completed(id)).length;
  $("game-task").style.setProperty("--quest-progress",Math.round((zoneIds().length-pending+(play.runes[play.zone]?1:0))/(zoneIds().length+1)*100)+"%");
  $("game-task").textContent=!play.bag ? "다연쌤 옆의 조사 수첩을 주워 봐."
    : !play.runes[play.zone] ? "반짝이는 개념 카드를 주워 봐."
    : pending ? (play.zone===3?"분류기 카드 ":"조사 기록 ")+pending+"개 남았어."
    : !enemiesDone()?"F 콤보 · Q 스킬 · H 방어로 승리해 봐!"
    : miniNeeded()?"포털에서 남은 활동에 도전해!"
    : "오른쪽 포털이 열렸어 · "+z.exit;
}
let feedbackSequence=0;
function autoAfter(action,delay=1100){const sequence=feedbackSequence;setTimeout(()=>{if(sequence===feedbackSequence&&dialog.open&&!$("game").hidden)action();},delay);}
function show(title, content) {
  feedbackSequence++;
  held.clear();bufferedAttack=null;toast.classList.remove("visible");
  dialog.replaceChildren();
  const header=document.createElement("div");header.className="game-dialog-header";
  const close=button("닫기",()=>dialog.close());close.className="button game-x";
  const head=document.createElement("h3");head.id="game-dialog-title";head.textContent=title;header.append(head,close);
  const body=document.createElement("div");body.className="game-dialog-body";
  if(title.includes("다연쌤")){const portrait=document.createElement("img");portrait.src="/assets/teacher-v2.webp";portrait.alt="다연쌤";portrait.className="game-npc-portrait";body.append(portrait);}
  for(const element of content)body.append(element);
  dialog.append(header,body);
  if(!dialog.open)dialog.showModal();head.tabIndex=-1;head.focus();
}

function para(text,cls) {
  const p=document.createElement("p"); p.textContent=text;
  if(cls) p.className=cls;
  return p;
}
function button(label,action,primary=false) {
  const b=document.createElement("button");b.type="button";b.className="button"+(primary?" primary":"");b.textContent=label;b.onclick=action;return b;
}
function group(nodes) {
  const box=document.createElement("div");box.className="game-pick";box.append(...nodes);return box;
}
function begin(room="",nickname="") {
  if(window.GDPLesson&&!window.GDPLesson.canEnterGame()){location.hash="#practice";return;}
  if(room)window.GDPClass?.join(room);
  play={zone:0,room,nickname,answers:{},resolved:{},retry:{},runes:{},loot:{},stars:{},talked:{},potions:0,bag:false,mounted:false,bell:false,ending:false};
  play.avatar=document.querySelector("input[name=avatar]:checked")?.value||"girl";write("gdp-avatar",play.avatar);
  toStart(26); near=null; lastHint=0;ensureAdventure();
  displayedLevel=1;chime([392,523,659,784]);save(); showPlay(); npc();
}
function showPlay() {
  document.body.classList.toggle("game-playing-mode",!play.ending);
  ensureAdventure();
  $("game-intro").hidden=true; board.hidden= !play.ending;
  $("game-playing").hidden=!!play.ending;
  if(play.ending){ending();return;}
  $("game-broadcast").hidden=true;
  update(); note("반짝이는 물건 가까이에서 조사 버튼을 눌러.");
}
function npc() {
  const z=zones[play.zone];
  const message=missionDone()?z.finish:z.story;
  const healed=play.hp<5;if(healed){play.hp=5;update();}
  play.talked[play.zone]=true; save();
  show("다연쌤 · 종암 GDP 스토리",[para(message,"game-clue"),...(!armed()&&!missionDone()?[para((play.zone?"지난 구역 무기는 여기 몬스터에게 통하지 않아. ":"")+"이 구역의 기록을 하나 해결하면 새 무기 「"+weapon().name+"」을(를) 얻어! 높은 발판은 점프 중에 한 번 더 눌러 2단 점프로 올라가.","game-reward")]:[]),...(healed?[para("잠깐 쉬고 체력을 모두 회복했어.","game-reward")]:[]),button("알겠어",()=>dialog.close(),true)]);
}
function renderCollection(){
 const notebook=$("game-notebook");notebook.disabled=!play.bag;notebook.textContent=play.bag?"수첩 "+Object.keys(play.resolved).length+"/20":"수첩";
 const shelf=$("game-card-shelf");shelf.replaceChildren();
 for(let i=0;i<zones.length;i++){
  const seen=!!play.cardRead?.[i],chip=button(String(i+1).padStart(2,"0"),()=>openCard(i));chip.className="game-concept-chip"+(seen?" is-read":"");chip.disabled=!play.runes[i];chip.setAttribute("aria-label","개념 카드 "+(i+1)+(seen?" · 확인 완료":""));chip.setAttribute("title",GDP_GAME_CARDS[i].title);shelf.append(chip);
 }
}
function openCard(i,step=0){
 if(!play.runes[i])return;
 const card=GDP_GAME_CARDS[i],steps=GDP_CARD_STEPS[i],entry=steps[step];
 const pager=document.createElement("div");pager.className="concept-pager";pager.setAttribute("aria-label","개념 항목");
 steps.forEach((part,j)=>{const tab=button(String(j+1),()=>openCard(i,j));tab.className="concept-step-tab";tab.setAttribute("aria-label",(j+1)+". "+part[0]);tab.setAttribute("aria-pressed",String(step===j));pager.append(tab);});
 const eyebrow=para(card.title+" · "+(step+1)+"/"+steps.length,"concept-eyebrow");
 const heading=document.createElement("h4");heading.className="concept-heading";heading.textContent=entry[0];
 const example=para(entry[2],"concept-example");
 show("개념 카드 "+String(i+1).padStart(2,"0"),[eyebrow,pager,heading,para(entry[1],"concept-rule"),example,button(step<steps.length-1?"다음 항목":"확인 완료",()=>{
   (play.cardSteps ||= {})[i+":"+step]=true;
   if(steps.every((_,j)=>play.cardSteps[i+":"+j]))(play.cardRead ||= {})[i]=true;
   save();renderCollection();if(step<steps.length-1)openCard(i,step+1);else dialog.close();
 },true)]);
}

function notebook(){
 if(!play?.bag)return;
 const content=[para("GDP 판단 기준 · 올해 / 국내 / 새로 생산 / 최종 재화와 서비스","game-clue")];
 const ids=Object.keys(play.answers).map(Number);
 if(!ids.length)content.push(para("아직 조사한 기록이 없어. 상자를 열어 판단하면 여기 쌓여."));
 for(const id of ids){
  const q=decisions[id],attempts=play.attempts?.[id]||[],reasons=attempts.filter(a=>a.kind==="reason"),detail=document.createElement("details"),summary=document.createElement("summary");
  const first=play.answers[id]===q.answer;
  summary.textContent=String(id+1).padStart(2,"0")+" · "+q.title+" · "+(completed(id)?(attempts.some(a=>!a.right)||!first?"재도전 완료":"정답 완료"):"다시 풀기");
  detail.append(summary,para("첫 판단 · "+(first?"정답":"오답")+" / 내 답: "+options(q)[play.answers[id]],first?"game-correct":"game-incorrect"),para("첫 이유 · "+(reasons.length?(reasons[0].right?"정답":"오답"):"미응답")));
  if(completed(id))detail.append(para("최종 판단·이유 · 모두 정답","game-correct"));
  detail.append(para("맞는 판단 · "+options(q)[q.answer]),para(q.reason),button(completed(id)?"기록 다시 보기":"이 문제 다시 풀기",()=>inspect(id)));content.push(detail);
 }
 for(const [key,list] of Object.entries(play.quizAttempts||{})){
  const name=key.startsWith("classify")?"분류 퀴즈 "+(Number(key.split(":")[1])+1):"장부 계산 퀴즈 "+(Number(key.split(":")[1])+1);
  content.push(para(name+" · 첫 답 "+(list[0]?"정답":"오답")+" · 현재 "+(list.at(-1)?"정답":"다시 풀기"),list.at(-1)?"game-correct":"game-incorrect"));
 }
 show("조사 수첩 · "+Object.keys(play.resolved).length+" / 20 완료",content);
}
function stash(){
 if(!play)return;
 const content=[para("체력 "+play.hp+"/5 · 힌트 포션 "+play.potions+"개","game-clue"),button("조사 수첩 펼치기",notebook,true),button("회복 포션 사용",()=>{if(play.potions){play.potions--;play.hp=5;save();update();stash();chime([523,784]);}})];
 for(let i=0;i<zones.length;i++)if(play.runes[i])content.push(button("개념 카드 · "+GDP_GAME_CARDS[i].title,()=>openCard(i)));
 content.push(para(armed()?weapon().name+" 장착 · "+weapon().tip+" / 스킬 에너지 "+Math.floor(charge()):"이 구역의 기록을 하나 해결하면 「"+weapon().name+"」을(를) 얻어."));
 for(let z=0;z<play.zone;z++)content.push(para("지난 구역 무기 · "+WEAPONS[z].name+" (이 구역 몬스터에게는 통하지 않아)"));
 if(play.mounted)content.push(button(play.riding===false?"자전거 타기":"자전거에서 내리기",()=>{play.riding=play.riding===false;save();update();dialog.close();}));
 show("가방 · 아이템과 개념 카드",content);
}

function interact() {
  if (!started()||dialog.open) return;
  if(!near){note("캐릭터를 물건이나 다연쌤 가까이 옮겨 봐.");return;}
  const obj=near;
  if(obj.kind==="npc"){npc();return;}
  if(obj.kind==="bag"){
    play.bag=true; chime(); save(); update(); notebook(); return;
  }
  if(!play.bag&&!TEACHER_MODE){note("먼저 광장의 조사 수첩을 주워.");return;}
  if(obj.kind==="card"){
    play.runes[play.zone]=true; save(); update(); chime([466,622,784]);
    play.energy=Math.min(8,charge()+2);save();update();openCard(play.zone);return;
  }
  if(obj.kind==="potion"){
    play.loot[play.zone]=true;play.potions++;save();chime([523,659,784]);
    note("힌트 포션 +1 · 조사 중 단서 하나를 더 확인할 수 있어.");return;
  }
  if(obj.kind==="gate"){
    if(TEACHER_MODE){show("교사 모드 · 바로 통과",[para("교사 화면에서는 문제·몬스터와 상관없이 다음 구역으로 넘어갈 수 있어요.","game-clue"),button(zones[play.zone].exit,advance,true),button("여기서 계속 둘러보기",()=>dialog.close())]);return;}
    if(recordsDone()&&enemiesDone()&&miniNeeded()){startMini();return;}
    if(!missionDone()){
      for(const e of enemySpecs()){const m=motion(e);if(m.hidden&&damage(e.key)<e.max){m.hidden=false;m.phase="drop";m.t=0;m.y=e.h+178;}}
      const left=enemySpecs().filter(e=>damage(e.key)<e.max);
      show("다음 구역으로 가려면",[para(recordsDone()?"기록은 모두 확인했어. 남은 몬스터 "+left.length+"마리("+left.map(e=>e.name).join(", ")+")를 물리쳐!":"개념 카드와 상자를 모두 조사하고 학교 몬스터와의 대결에서 승리해야 해."),
        button("구역 입구로 돌아가기",()=>{toStart(26);near=null;held.clear();save();dialog.close();},true),
        button("여기서 계속 탐험",()=>dialog.close())]);return;
    }
    show("다연쌤 · 종암 GDP 스토리",[para(zones[play.zone].finish,"game-clue"),button(zones[play.zone].exit,advance,true)]);
    return;
  }
  if(obj.mini && obj.done){note("분류기 기록을 모두 고쳤어.");return;}
  conveyor=obj.mini ? obj.id : null;
  inspect(obj.id);
}
function advance() {
  dialog.close();
  if(play.zone===zones.length-1){
    play.ending=true;save();showPlay();chime([392,523,659,784]);return;
  }
  play.zone++;toStart(26);near=null;conveyor=null;ensureAdventure();save();update();chime([392,523,784]);
  note("새 구역에 도착했어. 다연쌤에게 말을 걸어 봐.");
  celebrate("새로운 지역 · "+zones[play.zone].name);
  npc();
}
let miniRun=0,stopMini=()=>{};
function miniWin(title){
 if(play.minis[play.zone])return;
 play.minis[play.zone]=true;play.potions+=2;play.energy=Math.min(8,charge()+2);save();update();chime([523,659,784,1047]);
 show(title+" · 완료!",[result("정답이에요! · 활동 완료",true),para("회복/힌트 포션 +2 · 스킬 에너지 +2","game-reward")]);autoAfter(()=>dialog.close(),1200);
}
function recordQuiz(key,right){((play.quizAttempts ||= {})[key] ||= []).push(right);save();}
function startMini(){
 stopMini();const run=++miniRun;
 if(play.zone===1){
  const cards=[
   ["올해 국내에서 만들어 학생에게 판 새 체육복",true,"올해 국내에서 새로 만든 최종 재화야."],
   ["작년에 산 체육복을 친구에게 중고로 판매",false,"올해 새 체육복이 생산된 건 아니야."],
   ["올해 국내 세탁소에 맡긴 체육복 세탁 서비스",true,"올해 국내에서 새로 제공한 서비스야."],
   ["올해 받은 용돈을 아직 쓰지 않은 상태",false,"돈의 이전 자체로 새 재화나 서비스가 생기지 않아."],
   ["외국 회사가 올해 한국 공장에서 만든 새 운동화",true,"회사 국적과 관계없이 한국에서 생산했어."],
   ["한국 회사가 외국 공장에서 만든 새 운동화",false,"이번 생산은 한국 밖에서 이루어졌어."]
  ];let index=0;const start=performance.now();
  function next(){if(run!==miniRun)return;if(index===cards.length){miniWin("분류 퀴즈");return;}
   const [text,yes,reason]=cards[index];show("분류 퀴즈 "+(index+1)+"/6",[para("각 문제를 맞히면 다음 문제로 넘어가."),para(text,"game-clue"),group([true,false].map(choice=>button(choice?"담기":"두고 가기",()=>{
    const right=choice===yes;recordQuiz("classify:"+index,right);show(right?"정답이에요!":"퀴즈 오답",[result(right?"정답 · 다음 문제로 갈 수 있어":"오답 · 이 문제를 다시 풀어야 해",right),para("내 답 · "+(choice?"담기":"두고 가기")),para("맞는 답 · "+(yes?"담기":"두고 가기"),"game-clue"),para(reason),...(right?[]:[button("이 문제 다시 풀기",next,true)])]);if(right)autoAfter(()=>{index++;next();},900);chime(right?[659,784]:[294,220]);
   })))]);
  }next();return;
 }
 if(play.zone===3){
  const rounds=[
   {items:[["완성된 빵",30000,true],["빵에 이미 들어간 밀가루",10000,false],["올해 만든 새 오븐",50000,true]],reason:"빵값에 포함된 밀가루 값은 또 더하지 않아."},
   {items:[["중고 자전거",40000,false],["올해 수리 서비스",15000,true],["올해 만든 새 자전거",200000,true]],reason:"중고 물건 값은 빼고 새 수리 서비스와 새 자전거를 더해."},
   {items:[["올해 생산한 재고 책상",80000,true],["작년 생산한 책상",70000,false],["올해 제공한 배달 서비스",10000,true]],reason:"올해 만든 재고와 올해 제공한 서비스는 포함해."}
  ];let index=0;
  function next(){if(run!==miniRun)return;if(index===rounds.length){miniWin("장부 계산 퀴즈");return;}const round=rounds[index],selected=new Set(),sum=para("선택 합계 · 0원","game-reward");const choices=round.items.map(([label,value],i)=>{const b=button(label+" · "+value.toLocaleString()+"원",()=>{if(selected.has(i))selected.delete(i);else selected.add(i);b.setAttribute("aria-pressed",String(selected.has(i)));sum.textContent="선택 합계 · "+[...selected].reduce((n,j)=>n+round.items[j][1],0).toLocaleString()+"원";});b.setAttribute("aria-pressed","false");return b;});
   const feedback=para("");show("장부 계산 퀴즈 "+(index+1)+"/3",[para("올해 한국 GDP에 더할 기록을 모두 골라 봐.","game-clue"),group(choices),sum,feedback,button("장부 확인",()=>{
    const right=round.items.every((item,i)=>selected.has(i)===item[2]);recordQuiz("ledger:"+index,right);
    if(right){chime([659,784]);show("정답이에요!",[result("포함할 기록을 정확히 골랐어",true),sum]);autoAfter(()=>{index++;next();},900);}
    else {feedback.className="game-incorrect";feedback.setAttribute("role","status");feedback.textContent="✕ 오답 · "+round.reason+" 다시 고른 뒤 확인해.";chime([294,220]);}
   },true)]);
  }next();return;
 }
 // Bell timing is the action minigame; the classification activities are quizzes.
 let hits=0,phase=0,alive=true,lastTap=-Infinity,animation=0;
 const stage=document.createElement("div");stage.className="bell-stage";
 const bell=document.createElement("img");bell.src="/assets/school-bell.webp";bell.alt="보랏빛 리본을 단 황금 학교 종";
 const progress=para("○ ○ ○","bell-progress");stage.append(bell,progress);
 const status=para("초록 구간에서 종 치기를 눌러!","game-clue"),bar=document.createElement("div"),marker=document.createElement("i");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 bar.className="game-timing-bar";bar.setAttribute("aria-label","초록 구간에 맞추는 타이밍 게이지");bar.append(marker);
 const tap=button("종 치기",()=>{
  const now=performance.now();if(now-lastTap<450)return;lastTap=now;
  bell.className="";void bell.offsetWidth;bell.className="bell-strike";
  const right=phase>=.35&&phase<=.65;
  if(right){hits++;status.className="game-correct";status.textContent="✓ 성공 · "+hits+" / 3";progress.textContent=Array.from({length:3},(_,i)=>i<hits?"●":"○").join(" ");chime([784,988,1319]);}
  else{status.className="game-incorrect";status.textContent="✕ 타이밍 실패 · 초록 구간을 기다려 봐";chime([294]);}
  if(hits>=3){alive=false;cleanup();miniWin("종 치기");}
 },true);tap.className+=" bell-tap";
 const key=e=>{if(e.code==="Space"&&dialog.open&&alive){e.preventDefault();if(!e.repeat)tap.onclick();}};
 function cleanup(){window.removeEventListener("keydown",key);cancelAnimationFrame(animation);alive=false;}
 stopMini=cleanup;show("종 치기 · 타이밍 게임",[stage,status,bar,tap]);window.addEventListener("keydown",key);
 const start=performance.now();function frame(now){if(run!==miniRun||!dialog.open||!alive){cleanup();return;}phase=(Math.sin((now-start)/550)+1)/2;marker.style.left=(phase*100)+"%";bar.setAttribute("aria-valuetext",phase>=.35&&phase<=.65?"지금!":"기다려");animation=requestAnimationFrame(frame);}animation=requestAnimationFrame(frame);
}

function options(q) { return q.options||["장부에 담기","두고 가기"]; }
function afterRecord(id) {
  if(conveyor!==null) {
    const next=zoneIds().find(item=>!completed(item));
    if(next!==undefined){
      conveyor=next;
      return button("벨트에서 다음 카드 받기",()=>inspect(next),true);
    }
  }
  return button("탐험 계속하기",()=>dialog.close(),true);
}
function logAttempt(id,kind,right,selected){
 const list=((play.attempts ||= {})[id] ||= []);list.push({kind,right,selected});save();
}
function result(text,right){return para((right?"✓ ":"✕ ")+text,right?"game-correct":"game-incorrect");}
function inspect(id) {
 const q=decisions[id],clue=para(q.clue,"game-clue");
 if(completed(id)){show(q.title,[result("판단·이유 확인 완료",true),clue,para(q.reason),afterRecord(id)]);return;}
 const potions=button("힌트 포션 사용 ("+play.potions+"개)",()=>{if(!play.potions)return;play.potions--;save();potions.disabled=true;potions.textContent="포션 사용 완료";clue.after(para(q.hint,"game-reward"));chime();});potions.disabled=!play.potions;
 show(q.title,[clue,para(q.options?"단서를 보고 답을 골라.":"이 가치를 올해 한국 GDP에 넣을까?"),...(Object.hasOwn(play.answers,id)?[para("재도전 · 판단과 이유를 모두 맞혀야 완료돼.")]:[]),group(options(q).map((label,index)=>button(label,()=>{
  if(!Object.hasOwn(play.answers,id))play.answers[id]=index;
  const right=index===q.answer;logAttempt(id,"judgment",right,index);
  if(right){pickReason(id,index);return;}
  play.combo=0;play.retry[id]="judgment";save();chime([294,220]);
  show("판단 오답",[result("오답 · 아직 완료되지 않았어",false),para("내 답 · "+options(q)[index]),para("맞는 판단 · "+options(q)[q.answer],"game-clue"),para(q.reason),button("판단 다시 고르기",()=>inspect(id),true)]);
 }))),potions]);
}
function reasonChoices(id){
 const choices=[{text:GDP_REASON_CHOICES[id],right:true},...GDP_REASON_DISTRACTORS[id].map(text=>({text,right:false}))];
 const shift=(id+1)%3;return choices.slice(shift).concat(choices.slice(0,shift));
}
function pickReason(id,selected) {
 const q=decisions[id];
 if(selected!==q.answer){inspect(id);return;}
 show("어떤 기준으로 판단했어?",[result("판단 정답 · 이유도 골라 봐",true),para(q.clue,"game-clue"),para("내 판단 · "+options(q)[selected]),group(reasonChoices(id).map((choice,index)=>button(choice.text,()=>{
  logAttempt(id,"reason",choice.right,index);
  if(choice.right){(play.verified ||= {})[id]=true;resolve(id,!play.attempts[id].some(a=>!a.right));return;}
  play.combo=0;play.retry[id]="reason";save();chime([294,220]);
  show("이유 오답",[result("판단은 정답 / 이유는 오답",false),para("내 이유 · "+choice.text),para("맞는 이유 · "+q.reason,"game-clue"),para("이유를 맞혀야 조사 완료야."),button("이유 다시 고르기",()=>pickReason(id,selected),true)]);
 })))]);
}
function resolve(id,first) {
 const q=decisions[id];
 if(completed(id)||!play.verified?.[id])return;
 const newWeapon=q.zone===play.zone&&!armed();
 if(first){play.combo=(play.combo||0)+1;play.bestCombo=Math.max(play.bestCombo||0,play.combo);}else play.combo=0;
 if(first&&play.combo%3===0){play.potions++;celebrate(play.combo+" COMBO! · 힌트 포션 +1");}
 play.resolved[id]=true;play.energy=Math.min(8,charge()+2);delete play.retry[id];
 if(q.reward==="bike")play.mounted=true;if(q.reward==="bell")play.bell=true;
 save();update();chime(first?[523,659,784]:[440,587]);
 const reward=q.reward==="bike"?"코랄 자전거 획득! 앉아서 타고 달려 보자.":q.reward==="bell"?"딸랑이 종 획득!":"조사 기록 +1 · XP +18";
  show("정답이에요!",[result(first?"판단과 이유 모두 정답":"재도전 정답 · 조사 완료",true),para(reward,"game-reward"),...(newWeapon?[para("새 무기 「"+weapon().name+"」 획득! · "+weapon().tip+" · 공격 F · 스킬 Q","game-reward")]:[])]);
  autoAfter(()=>{if(conveyor!==null){const next=zoneIds().find(item=>!completed(item));if(next!==undefined){conveyor=next;inspect(next);return;}}dialog.close();},newWeapon||q.reward?1500:1000);
}
function jump() {
  if(stand!==null||py===0){vy=JUMP;stand=null;jumps=1;if(py===0)py=.01;chime([330,660]);}
  else if(jumps<2){vy=AIR_JUMP;jumps=2;chime([440,880]);sparks.push({x,y:149-py,t:.45,label:"2단!"});}
}
function drop() {
  if(stand===null)return;
  stand=null;vy=0;jumps=1;dropT=.28;
}
function act(action) {
  if(!started()||dialog.open||respawnTimer)return;
  if(action==="climb"||action==="jump")jump();
  if(action==="drop")drop();
  if(action==="interact")interact();
  if(action==="attack")attack();
  if(action==="skill")attack(true);
  if(action==="guard")block();
  if(action==="notebook")notebook();
}
window.addEventListener("keydown",event=>{
  if(!started()||dialog.open||/INPUT|SELECT|TEXTAREA/.test(event.target.tagName))return;
  const action={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"jump",ArrowDown:"drop",KeyA:"left",KeyD:"right",KeyW:"jump",KeyS:"drop",KeyE:"interact",KeyF:"attack",KeyQ:"skill",KeyG:"skill",KeyH:"guard",ShiftLeft:"guard",KeyB:"notebook",Space:"jump"}[event.code];
  if(!action)return;
  event.preventDefault();
  if(action==="left"||action==="right") held.add(action);
  else if(action==="guard"){held.add("guard");if(!event.repeat)block();}
  else if(action==="attack"){held.add("attack");if(!event.repeat)attack(false);}
  else if(!event.repeat)act(action);
});
window.addEventListener("keyup",event=>{
  if(event.code==="KeyF"){held.delete("attack");}
  if(event.code==="KeyH"||event.code==="ShiftLeft")held.delete("guard");
  if(["ArrowLeft","ArrowRight","KeyA","KeyD"].includes(event.code)){held.delete(event.code==="ArrowLeft"||event.code==="KeyA"?"left":"right");if(started())save();}
});
window.addEventListener("blur",()=>{held.clear();bufferedAttack=null;if(started())save();});
document.addEventListener("visibilitychange",()=>{if(document.hidden){held.clear();bufferedAttack=null;if(play)save();}});
for(const element of document.querySelectorAll(".game-controls [data-move]")){
  const move=element.dataset.move;
  let pointerActive=false,pointerStart=0;
  const nudge=()=>{direction=move==="left"?-1:1;const layout=zoneLayout();x=Math.max(13,Math.min(layout.width-13,x+direction*17));};
  const stop=()=>{held.delete(move);if(pointerActive&&started()&&!dialog.open&&Math.abs(x-pointerStart)<2)nudge();pointerActive=false;if(started())save();};
  element.addEventListener("pointerdown",event=>{if(!started()||dialog.open)return;event.preventDefault();pointerActive=true;pointerStart=x;direction=move==="left"?-1:1;element.setPointerCapture(event.pointerId);held.add(move);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])element.addEventListener(type,stop);
  element.addEventListener("click",event=>{
    if(event.detail===0&&started()&&!dialog.open){nudge();save();}
  });
}
for(const element of document.querySelectorAll(".game-controls [data-action]")){
  element.addEventListener("click",()=>act(element.dataset.action));
}
$("game-bag").onclick=stash;
$("game-attack").onclick=event=>{if(event.detail===0)attack(false);};
$("game-attack").addEventListener("pointerdown",event=>{if(!started()||dialog.open)return;event.preventDefault();$("game-attack").setPointerCapture(event.pointerId);held.add("attack");attack(false);});
for(const name of ["pointerup","pointercancel","lostpointercapture"])$("game-attack").addEventListener(name,()=>held.delete("attack"));
$("game-skill").onclick=()=>attack(true);
$("game-guard").onclick=block;
$("game-jump").onclick=()=>act("jump");
$("game-notebook").onclick=notebook;
$("game-inspect").onclick=interact;
const gameRoot=$("game");
function fullscreenState(){const full=document.fullscreenElement===gameRoot||gameRoot.classList.contains("game-fullscreen");$("game-fullscreen").textContent=full?"전체화면 닫기":"전체화면";$("game-fullscreen").setAttribute("aria-pressed",String(full));}
$("game-fullscreen").onclick=async()=>{
  if(document.fullscreenElement===gameRoot){await document.exitFullscreen();}
  else if(gameRoot.classList.contains("game-fullscreen")){gameRoot.classList.remove("game-fullscreen");}
  else {try{if(!gameRoot.requestFullscreen)throw Error();await gameRoot.requestFullscreen();}catch{gameRoot.classList.add("game-fullscreen");}}
  fullscreenState();
};
document.addEventListener("fullscreenchange",fullscreenState);
window.addEventListener("keydown",e=>{if(e.key==="Escape"&&gameRoot.classList.contains("game-fullscreen")){gameRoot.classList.remove("game-fullscreen");fullscreenState();}});

$("game-settings").onclick=()=>{
  const controls=document.querySelector(".game-controls");
  show("설정",[button("가방과 아이템",stash),button(sounds?"효과음 끄기":"효과음 켜기",()=>{$("game-sound").onclick();dialog.close();}),button("저장하고 나가기",()=>{dialog.close();$("game-home").onclick();}),button(controls.hidden?"터치 화살표 켜기":"터치 화살표 끄기",()=>{
    controls.hidden=!controls.hidden;write("gdp-touch-controls",!controls.hidden);dialog.close();
  }),button("구역 입구로 돌아가기",()=>{toStart(26);near=null;held.clear();save();dialog.close();})]);
};
document.querySelector(".game-controls").hidden=!read("gdp-touch-controls");
document.querySelector(".game-teacher").hidden=new URLSearchParams(location.search).get("view")!=="teacher";

$("game-sound").textContent=sounds?"소리 켬":"소리 끔";
$("game-sound").setAttribute("aria-pressed",String(sounds));
$("game-sound").onclick=()=>{
  sounds=!sounds; write("gdp-sounds",sounds); $("game-sound").textContent=sounds?"소리 켬":"소리 끔";
  $("game-sound").setAttribute("aria-pressed",String(sounds));chime();
};
$("game-home").onclick=()=>{
  document.body.classList.remove("game-playing-mode");
  save();held.clear();$("game-playing").hidden=true;$("game-intro").hidden=false;$("game-resume").hidden=false;
};
$("game-solo").onclick=()=>begin();
$("game-resume").onclick=()=>{
  play=read(SAVE);
  if(!play||!zones[play.zone]) return;
  toStart(Number(play.x)||26);near=null;conveyor=null;showPlay();
};
$("game-resume").hidden=!read(SAVE);
// 새로고침해도 하던 곳에서 바로 이어서 한다.
function autoResume(){
  if(play||location.hash!=="#game"||!read(SAVE))return;
  if(window.GDPLesson&&!window.GDPLesson.canEnterGame())return;
  $("game-resume").click();
}
setTimeout(autoResume,0);
setInterval(()=>{if(started())save();},3000);
window.addEventListener("pagehide",()=>{if(play)save();});
$("game-entry").onsubmit=event=>{
  event.preventDefault();
  const room=$("game-room").value.trim().toUpperCase(), nick=$("game-nick").value.trim();
  if(!roomPattern.test(room)||!nickPattern.test(nick)){
    $("game-entry-error").textContent="반 코드와 별명을 확인해 줘. 반 코드는 영문이나 숫자 4~16자야.";
    return;
  }
  $("game-entry-error").textContent="";
  begin(room,nick);
};
window.addEventListener("hashchange",()=>{
  held.clear();
  setTimeout(autoResume,0);
  if(location.hash==="#game"&&play&&!$("game-playing").hidden)document.body.classList.add("game-playing-mode");
  if(location.hash!=="#game"&&play){document.body.classList.remove("game-playing-mode");save();if(dialog.open)dialog.close();gameRoot.classList.remove("game-fullscreen");if(document.fullscreenElement===gameRoot)document.exitFullscreen().catch(()=>{});fullscreenState();}
});

async function api(path, data) {
  // firebase-api.js(모듈)가 늦게 뜨는 새로고침 직후에도 요청이 실패하지 않도록 기다린다.
  for(let i=0;!window.GDPFirebase&&i<150;i++)await new Promise(r=>setTimeout(r,100));
  if(!window.GDPFirebase)throw new Error("Firebase를 불러오지 못했어.");
  return window.GDPFirebase.request(path,data);
}
function scoreList(data) {
  const list=document.createElement("ul");
  for(const entry of data.rows) {
    const row=document.createElement("li");
    for(const label of [entry.rank+"위",entry.nickname,entry.score+"점"]) {
      const span=document.createElement("span");span.textContent=label;row.append(span);
    }
    list.append(row);
  }
  return list;
}
async function standings(container,room,submit) {
  if(boardBusy&&submit)return;
  if(submit)boardBusy=true;
  container.replaceChildren(para("반 순위표 불러오는 중…"));
  try {
    const participant=getId();
    const data=await api("/api/leaderboard?"+new URLSearchParams({track:"game",room,participant}),
      submit ? {room,participant,nickname:play.nickname,answers:decisions.map((_,i)=>play.answers[i])}:null);
    container.replaceChildren(para("반 순위 · "+room+" · 동점은 공동 순위"));
    if(data.own) container.append(para("내 첫 기록 "+data.own.rank+"위 · "+data.own.score+"점","game-reward"));
    container.append(data.rows.length ? scoreList(data) : para("아직 등록된 기록이 없어."));
    container.append(button("순위 새로고침",()=>standings(container,room,false)));
  } catch {
    container.replaceChildren(para(submit?"기록을 저장하지 못했어. 아래 버튼으로 다시 시도해 줘.":"순위표를 불러오지 못했어."),
      button("다시 시도",()=>standings(container,room,submit)));
  } finally {
    if(submit)boardBusy=false;
  }
}
function ending() {
  window.GDPLesson?.completeGame();
  const title=document.createElement("h2");title.textContent="종암 GDP 스토리 완주!";
  const missed=decisions.flatMap((q,i)=>play.answers[i]!==q.answer||play.attempts?.[i]?.some(a=>!a.right)?[i]:[]);
  const controls=document.createElement("div");controls.className="game-buttons";
  if(missed.length) controls.append(button("틀린 물건만 다시 분류하기 ("+missed.length+"개)",()=>review(missed),true));
  const extra=document.createElement("a");extra.href="#quiz";extra.className="button primary";extra.textContent="시간이 남으면 추가 퀴즈";controls.append(extra);
  controls.append(button("마을 입구로",()=>{
    $("game-intro").hidden=false;board.hidden=true;$("game-resume").hidden=false;
  }));
  board.replaceChildren(title,
    para("다연쌤 · GDP로 올해 국내 생산 활동의 규모를 파악할 수 있어. 하지만 GDP가 늘었다고 모두의 생활이 좋아졌다고 단정할 수는 없어. 환경 상태, 소득 분배, 삶의 질도 함께 살펴보자.","game-clue"),
    para("학교 대결 "+kills()+"승 · 첫 판단 "+score()+"점 / "+decisions.length*points+"점 · 개념 카드 "+Object.keys(play.runes).length+"장 · "+xp()+" XP","game-reward"),controls);
  if(play.room) {
    const container=document.createElement("section");container.className="game-board";board.append(container);
    standings(container,play.room,true);
  }
}
function review(ids,index=0) {
 if(index>=ids.length){show("오답 복습 완료",[result("판단과 이유를 모두 다시 맞혔어",true),button("결과로",()=>dialog.close(),true)]);return;}
 const id=ids[index],q=decisions[id];
 function reasons(){show("복습 · 판단 이유",[result("판단 정답 · 이유를 골라",true),para(q.clue,"game-clue"),group(reasonChoices(id).map(choice=>button(choice.text,()=>{
  if(choice.right){show("정답이에요!",[result("판단과 이유 모두 정답",true)]);autoAfter(()=>review(ids,index+1),900);}
  else show("복습 이유 오답",[result("이유 오답 · 다시 골라 봐",false),para(q.reason),button("이유 다시 고르기",reasons,true)]);
 })))]);}
 show("오답 복습 "+(index+1)+"/"+ids.length+" · "+q.title,[para(q.clue,"game-clue"),group(options(q).map((label,answer)=>button(label,()=>{
  if(answer===q.answer){reasons();return;}
  show("복습 판단 오답",[result("판단 오답 · 아직 완료되지 않았어",false),para(q.reason),button("이 문제 다시 풀기",()=>review(ids,index),true)]);
 })))]);
}
function renderTeacher(message="") {
  const panel=$("game-teacher");
  if(!teacher) {
    panel.replaceChildren(para(message||"반 코드를 만들면 순위표와 다연쌤 힌트를 사용할 수 있어요."),
      button("새 반 코드 만들기",async()=>{
        try {
          teacher=await api("/api/game-class",{action:"create"});
          write("gdp-game-teacher",teacher);window.dispatchEvent(new Event("gdp-teacher-changed"));
        } catch {renderTeacher("반 코드를 만들지 못했어요. 다시 시도해 주세요.");}
      },true));
    return;
  }
  const hints=["돈을 낸 날과 실제로 생산한 날을 비교해 봐.","상자의 생산지 라벨을 먼저 확인해.","이번 거래에서 새롭게 제공된 서비스가 있었는지 생각해 봐.","누가 무엇을 하려고 샀는지 주문서를 확인해.","생산 기록과 하천 지도가 각각 무엇을 보여 줘?"];
  const select=document.createElement("select");select.setAttribute("aria-label","보낼 힌트");
  hints.forEach((hint,i)=>{const option=new Option(hint,String(i));select.add(option);});
  const info=para(message||"학생에게 알려 줄 반 코드 · "+teacher.room,"game-reward");
  panel.replaceChildren(info,select,
    button("다연쌤 힌트 보내기",async()=>{
      try{
        await api("/api/game-class",{action:"hint",room:teacher.room,token:teacher.token,hint:Number(select.value)});
        info.textContent=teacher.room+"반에 힌트를 보냈어요.";
      }catch{info.textContent="힌트를 보내지 못했어요.";}
    }),
    button("반 순위표 보기",()=>{
      const container=document.createElement("div");container.className="game-board";
      show("교사용 반 순위표",[container]);standings(container,teacher.room,false);
    }),
    button("다른 반 시작",()=>{teacher=null;write("gdp-game-teacher",null);window.dispatchEvent(new Event("gdp-teacher-changed"));}));
}
if(new URLSearchParams(location.search).get("view")==="teacher") renderTeacher();
// 반 상태는 class.js가 실시간으로 받아 이벤트로 알려 준다(교사 힌트).
window.addEventListener("gdp-class",event=>{
  const data=event.detail;
  if(!started()||!data?.text||data.serial<=lastHint)return;
  lastHint=data.serial;
  $("game-broadcast").textContent="다연쌤 · "+data.text;
  $("game-broadcast").hidden=false;
  chime([659,784]);
  const serial=lastHint;
  setTimeout(()=>{if(lastHint===serial)$("game-broadcast").hidden=true;},12000);
});
window.addEventListener("gdp-teacher-changed",()=>{teacher=read("gdp-game-teacher");if(TEACHER_MODE)renderTeacher();});
})();
