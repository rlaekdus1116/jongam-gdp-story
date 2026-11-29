import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {readFileSync} from 'node:fs';
import {doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection} from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-gdp',
  firestore: {rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080},
});
const quizKey = [true,false,false,true,true,false,true,false,true,false];
const gameKey = [0,1,0,1,0,1,0,0,1,0,1,0,1,0,1,0,1,0,2,2];
const A = env.authenticatedContext('alice').firestore();
const B = env.authenticatedContext('bob').firestore();
const T = env.authenticatedContext('teacher').firestore();
const anon = env.unauthenticatedContext().firestore();
let pass = 0, fail = 0;
async function t(name, p) { try { await p; pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } }

const q = (db, room, uid) => doc(db, 'gdp_rooms', room, 'scores', uid);
// quiz scores
await t('quiz 만점 첫 제출 허용', assertSucceeds(setDoc(q(A,'ABCD','alice'), {nickname:'다연', answers:quizKey, score:10})));
await t('quiz 중복 제출(덮어쓰기) 거부', assertFails(setDoc(q(A,'ABCD','alice'), {nickname:'다연', answers:quizKey, score:10})));
await t('quiz 수정 거부', assertFails(updateDoc(q(A,'ABCD','alice'), {score:10})));
await t('quiz 삭제 거부', assertFails(deleteDoc(q(A,'ABCD','alice'))));
await t('남의 uid로 제출 거부', assertFails(setDoc(q(A,'ABCD','bob'), {nickname:'x', answers:quizKey, score:10})));
await t('점수 조작 거부', assertFails(setDoc(q(B,'ABCD','bob'), {nickname:'b', answers:quizKey.map(x=>!x), score:10})));
await t('quiz 0점 정상 제출 허용', assertSucceeds(setDoc(q(B,'ABCD','bob'), {nickname:'b', answers:quizKey.map(x=>!x), score:0})));
await t('추가 필드 거부', assertFails(setDoc(q(T,'ABCD','teacher'), {nickname:'t', answers:quizKey, score:10, x:1})));
await t('별명 13자 거부', assertFails(setDoc(q(T,'ABCD','teacher'), {nickname:'가'.repeat(13), answers:quizKey, score:10})));
await t('빈 별명 거부', assertFails(setDoc(q(T,'ABCD','teacher'), {nickname:'', answers:quizKey, score:10})));
await t('잘못된 반 코드 거부', assertFails(setDoc(q(T,'abcd','teacher'), {nickname:'t', answers:quizKey, score:10})));
await t('답안 개수 오류 거부', assertFails(setDoc(q(T,'ABCD','teacher'), {nickname:'t', answers:quizKey.slice(1), score:9})));
await t('비로그인 제출 거부', assertFails(setDoc(q(anon,'ABCD','x'), {nickname:'t', answers:quizKey, score:10})));
await t('순위표 조회(로그인) 허용', assertSucceeds(getDocs(collection(A,'gdp_rooms','ABCD','scores'))));
await t('순위표 조회(비로그인) 거부', assertFails(getDocs(collection(anon,'gdp_rooms','ABCD','scores'))));
// game scores
await t('게임 만점 제출 허용', assertSucceeds(setDoc(q(A,'ADVENTURE:ABCD','alice'), {nickname:'다연', answers:gameKey, score:2000})));
await t('게임 점수 조작 거부', assertFails(setDoc(q(B,'ADVENTURE:ABCD','bob'), {nickname:'b', answers:gameKey.map(()=>2), score:2000})));
await t('게임 정상 부분점수 허용', assertSucceeds(setDoc(q(B,'ADVENTURE:ABCD','bob'), {nickname:'b', answers:gameKey.map(()=>2), score:200})));
await t('게임 범위 밖 답 거부', assertFails(setDoc(q(T,'ADVENTURE:ABCD','teacher'), {nickname:'t', answers:gameKey.map(()=>3), score:0})));
await t('게임 중복 제출 거부', assertFails(setDoc(q(A,'ADVENTURE:ABCD','alice'), {nickname:'다연', answers:gameKey, score:2000})));
// classes / hints
const c = (db, r) => doc(db, 'gdp_classes', r);
await t('교사 반 생성 허용', assertSucceeds(setDoc(c(T,'GDPAB12CD34'), {owner:'teacher', serial:0, hint:-1})));
await t('다른 owner로 생성 거부', assertFails(setDoc(c(A,'GDPXX12CD34'), {owner:'teacher', serial:0, hint:-1})));
await t('형식 틀린 반 코드 생성 거부', assertFails(setDoc(c(T,'ABCD'), {owner:'teacher', serial:0, hint:-1})));
await t('반 덮어쓰기(재생성) 거부', assertFails(setDoc(c(A,'GDPAB12CD34'), {owner:'alice', serial:0, hint:-1})));
await t('교사 힌트 전송 허용', assertSucceeds(updateDoc(c(T,'GDPAB12CD34'), {hint:2, serial:1})));
await t('학생 힌트 전송 거부', assertFails(updateDoc(c(A,'GDPAB12CD34'), {hint:1, serial:2})));
await t('serial 건너뛰기 거부', assertFails(updateDoc(c(T,'GDPAB12CD34'), {hint:1, serial:5})));
await t('힌트 범위 밖 거부', assertFails(updateDoc(c(T,'GDPAB12CD34'), {hint:5, serial:2})));
await t('owner 변경 거부', assertFails(updateDoc(c(T,'GDPAB12CD34'), {owner:'alice', hint:1, serial:2})));
await t('학생 힌트 읽기 허용', assertSucceeds(getDoc(c(A,'GDPAB12CD34'))));
await t('반 목록 나열 거부', assertFails(getDocs(collection(A,'gdp_classes'))));
await t('반 삭제 거부', assertFails(deleteDoc(c(T,'GDPAB12CD34'))));
// 전체 이동 · 멈춤
await t('새 형식 반 생성 허용', assertSucceeds(setDoc(c(T,'GDPNEW12345'), {owner:'teacher', serial:0, hint:-1, stage:0, move:0, pause:false})));
await t('생성 시 stage 조작 거부', assertFails(setDoc(c(T,'GDPBAD12345'), {owner:'teacher', serial:0, hint:-1, stage:3, move:0, pause:false})));
await t('교사 전체 이동 허용', assertSucceeds(updateDoc(c(T,'GDPNEW12345'), {stage:2, move:1})));
await t('구형 반(필드 없음)에서도 이동 허용', assertSucceeds(updateDoc(c(T,'GDPAB12CD34'), {stage:3, move:1})));
await t('학생 전체 이동 거부', assertFails(updateDoc(c(A,'GDPNEW12345'), {stage:3, move:2})));
await t('move 건너뛰기 거부', assertFails(updateDoc(c(T,'GDPNEW12345'), {stage:3, move:5})));
await t('없는 활동으로 이동 거부', assertFails(updateDoc(c(T,'GDPNEW12345'), {stage:4, move:2})));
await t('교사 전체 멈춤 허용', assertSucceeds(updateDoc(c(T,'GDPNEW12345'), {pause:true})));
await t('학생 멈춤 해제 거부', assertFails(updateDoc(c(A,'GDPNEW12345'), {pause:false})));
await t('멈춤 값 형식 오류 거부', assertFails(updateDoc(c(T,'GDPNEW12345'), {pause:'yes'})));
await t('힌트와 이동 동시 전송 허용', assertSucceeds(updateDoc(c(T,'GDPNEW12345'), {hint:1, serial:1, stage:1, move:2})));
await t('이동하며 힌트 serial 조작 거부', assertFails(updateDoc(c(T,'GDPNEW12345'), {hint:1, serial:9, stage:2, move:3})));
await t('이동 시 owner 탈취 거부', assertFails(updateDoc(c(T,'GDPNEW12345'), {owner:'alice', stage:2, move:3})));
console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
