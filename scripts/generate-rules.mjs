import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const root=new URL('../',import.meta.url);
const source=(file,expr)=>runInNewContext(readFileSync(new URL('public/'+file,root),'utf8')+'\n'+expr);
const quiz=source('cases.js','QUIZ.map(item=>item[2])');
const game=source('game-data.js','GDP_GAME_DECISIONS.map(item=>item.answer)');
const client=readFileSync(new URL('public/firebase-api.js',root),'utf8');
if(!client.includes('const quizKey = '+JSON.stringify(quiz)) || !client.includes('const gameKey = '+JSON.stringify(game))) throw Error('Client and case answer keys differ');
function score(key,points){return key.map((value,i)=>`(a[${i}] == ${value} ? ${points} : 0)`).join(' +\n        ');}
const rules=`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function classHintOk(changed, next, prev) {
      return !changed.hasAny(['hint','serial'])
        || (next.hint is int && next.hint >= 0 && next.hint < 5 && next.serial == prev.serial + 1);
    }
    function classMoveOk(changed, next, prev) {
      return !changed.hasAny(['stage','move'])
        || (next.stage is int && next.stage >= 1 && next.stage <= 3 && next.move == prev.get('move', 0) + 1);
    }
    function validRoom(room) { return room.matches('^[A-Z0-9]{4,16}$'); }
    function validAnswers(a, game) {
      return a is list && a.size() == (game ? ${game.length} : ${quiz.length})
        && (game ? ${game.map((_,i)=>`a[${i}] is int && a[${i}] >= 0 && a[${i}] <= 2`).join(' &&\n          ')}
        : ${quiz.map((_,i)=>`a[${i}] is bool`).join(' &&\n          ')});
    }
    function quizScore(a) { return ${score(quiz,1)}; }
    function gameScore(a) { return ${score(game,100)}; }
    match /gdp_rooms/{room}/scores/{userId} {
      allow get, list: if signedIn() && (validRoom(room) || room.matches('^ADVENTURE:[A-Z0-9]{4,16}$'));
      allow create: if signedIn() && request.auth.uid == userId
        && (validRoom(room) || room.matches('^ADVENTURE:[A-Z0-9]{4,16}$'))
        && request.resource.data.keys().hasOnly(['nickname','answers','score'])
        && request.resource.data.keys().hasAll(['nickname','answers','score'])
        && request.resource.data.nickname is string
        && request.resource.data.nickname.size() >= 1 && request.resource.data.nickname.size() <= 12
        && validAnswers(request.resource.data.answers,room.matches('^ADVENTURE:[A-Z0-9]{4,16}$'))
        && request.resource.data.score == (room.matches('^ADVENTURE:[A-Z0-9]{4,16}$') ? gameScore(request.resource.data.answers) : quizScore(request.resource.data.answers));
      allow update, delete: if false;
    }
    match /gdp_classes/{room} {
      allow get: if signedIn() && validRoom(room);
      allow list: if false;
      allow create: if signedIn() && room.matches('^GDP[A-Z0-9]{8}$')
        && request.resource.data.keys().hasOnly(['owner','serial','hint','stage','move','pause'])
        && request.resource.data.keys().hasAll(['owner','serial','hint'])
        && request.resource.data.owner == request.auth.uid
        && request.resource.data.serial == 0 && request.resource.data.hint == -1
        && request.resource.data.get('stage',0) == 0 && request.resource.data.get('move',0) == 0
        && request.resource.data.get('pause',false) == false;
      allow update: if signedIn() && resource.data.owner == request.auth.uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['hint','serial','stage','move','pause'])
        && classHintOk(request.resource.data.diff(resource.data).affectedKeys(), request.resource.data, resource.data)
        && classMoveOk(request.resource.data.diff(resource.data).affectedKeys(), request.resource.data, resource.data)
        && (!request.resource.data.diff(resource.data).affectedKeys().hasAny(['pause']) || request.resource.data.pause is bool);
      allow delete: if false;
    }
  }
}
`;
writeFileSync(new URL('firestore.rules',root),rules);
console.log('Generated validated Firestore score rules');
