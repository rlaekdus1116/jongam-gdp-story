import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {getAuth, signInAnonymously} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {getFirestore, doc, collection, getDoc, getDocs, setDoc, updateDoc, onSnapshot} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const hints = [
  "돈을 낸 날과 실제로 생산한 날을 비교해 봐.",
  "상자의 생산지 라벨을 먼저 확인해.",
  "이번 거래에서 새롭게 제공된 서비스가 있었는지 생각해 봐.",
  "누가 무엇을 하려고 샀는지 주문서를 확인해.",
  "생산 기록과 하천 지도가 각각 무엇을 보여 줘?"
];
const quizKey = [true,false,false,true,true,false,true,false,true,false];
const gameKey = [0,1,0,1,0,1,0,0,1,0,1,0,1,0,1,0,1,0,2,2];
let session;
async function connect() {
  if (!session) session = (async () => {
    if (!firebaseConfig.projectId || !firebaseConfig.apiKey) throw new Error("Firebase 프로젝트 연결이 아직 완료되지 않았어.");
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    await auth.authStateReady();
    const user = auth.currentUser || (await signInAnonymously(auth)).user;
    return {db:getFirestore(app), uid:user.uid};
  })();
  return session;
}
function validRoom(room) {return /^[A-Z0-9]{4,16}$/.test(room || "");}
function validate(entry, game) {
  const key = game ? gameKey : quizKey;
  if (!validRoom(entry.room) || typeof entry.nickname !== "string" || !/^[\p{L}\p{N} _-]{1,12}$/u.test(entry.nickname) || !entry.nickname.trim() ||
    !Array.isArray(entry.answers) || entry.answers.length !== key.length ||
    !entry.answers.every(x => game ? Number.isInteger(x) && x >= 0 && x <= 2 : typeof x === "boolean")) throw new Error("반 코드와 별명을 확인해 주세요.");
  return key.reduce((score,answer,i) => score + (answer === entry.answers[i] ? (game ? 100 : 1) : 0),0);
}
async function leaderboard(url, entry) {
  const {db,uid} = await connect();
  const game = url.searchParams.get("track") === "game";
  const room = entry?.room || url.searchParams.get("room");
  if (!validRoom(room)) throw new Error("반 코드를 확인해 주세요.");
  const group = game ? "ADVENTURE:" + room : room;
  const scores = collection(db,"gdp_rooms",group,"scores");
  if (entry) {
    const score = validate(entry,game);
    // Firestore 규칙에서 첫 기록 생성만 허용한다. 이미 제출했다면 그대로 둔다.
    const personal=doc(scores,uid);
    if (!(await getDoc(personal)).exists()) {
      try {await setDoc(personal,{nickname:entry.nickname.trim(),answers:entry.answers,score});}
      catch (error) {if (error.code !== "permission-denied") throw error;}
    }
  }
  const snapshot = await getDocs(scores);
  const ranked = snapshot.docs.map(item=>({uid:item.id,...item.data()}))
    .sort((a,b)=>b.score-a.score || a.nickname.localeCompare(b.nickname,"ko"));
  const rankOf = row => 1 + ranked.filter(other=>other.score>row.score).length;
  const own = ranked.find(row=>row.uid===uid);
  return {rows:ranked.slice(0,10).map(({nickname,score})=>({nickname,score,rank:rankOf({score})})),
    own:own ? {nickname:own.nickname,score:own.score,rank:rankOf(own)} : null};
}
async function gameClass(url, data) {
  const {db,uid} = await connect();
  if (!data) {
    const room=url.searchParams.get("room");
    if (!validRoom(room)) throw new Error("반 코드를 확인해 주세요.");
    const snapshot=await getDoc(doc(db,"gdp_classes",room));
    const state=snapshot.data();
    return {serial:state?.serial || 0,text:hints[state?.hint] || ""};
  }
  if (data.action === "create") {
    const room="GDP"+crypto.randomUUID().slice(0,8).toUpperCase();
    await setDoc(doc(db,"gdp_classes",room),{owner:uid,serial:0,hint:-1,stage:0,move:0,pause:false});
    return {room,token:crypto.randomUUID()};
  }
  if (data.action === "move" || data.action === "pause") {
    if (!validRoom(data.room)) throw new Error("반 코드를 확인해 주세요.");
    const ref=doc(db,"gdp_classes",data.room);
    if (data.action === "pause") {await updateDoc(ref,{pause:!!data.pause});return {sent:true};}
    if (![1,2,3].includes(data.stage)) throw new Error("이동할 활동을 확인해 주세요.");
    const snapshot=await getDoc(ref);
    await updateDoc(ref,{stage:data.stage,move:(snapshot.data()?.move || 0)+1});
    return {sent:true};
  }
  if (data.action !== "hint" || !validRoom(data.room) || !Number.isInteger(data.hint) || !hints[data.hint]) throw new Error("반 코드와 힌트를 확인해 주세요.");
  const ref=doc(db,"gdp_classes",data.room);
  const snapshot=await getDoc(ref);
  await updateDoc(ref,{hint:data.hint,serial:(snapshot.data()?.serial || 0)+1});
  return {sent:true};
}
// 반 상태(교사 힌트·전체 이동·멈춤)를 실시간으로 받는다. 변경이 있을 때만 읽기가 발생한다.
async function watchClass(room, callback) {
  if (!validRoom(room)) throw new Error("반 코드를 확인해 주세요.");
  const {db} = await connect();
  return onSnapshot(doc(db,"gdp_classes",room), snapshot => {
    if (!snapshot.exists()) {callback(null);return;}
    const state=snapshot.data();
    callback({serial:state.serial || 0,text:hints[state.hint] || "",stage:state.stage || 0,move:state.move || 0,pause:!!state.pause});
  }, () => callback(null));
}
window.GDPFirebase = {watchClass, request:async (path,data=null) => {
  const url=new URL(path,location.origin);
  if (url.pathname === "/api/leaderboard") return leaderboard(url,data);
  if (url.pathname === "/api/game-class") return gameClass(url,data);
  throw new Error("지원하지 않는 요청이에요.");
}};
