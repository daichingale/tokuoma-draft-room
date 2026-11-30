import assert from 'node:assert/strict';

const base=process.env.TEST_BASE||'http://127.0.0.1:5173/api/omayowa';
const owner=crypto.randomUUID(),viewer=crypto.randomUUID();
async function write(token,body){
  return fetch(base,{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':token},body:JSON.stringify(body)});
}
const created=await write(owner,{action:'create',name:'テスト番付'});
assert.equal(created.status,200);
const {id}=await created.json();
const day='2026-11-09';
async function read(token,date=day){
  const res=await fetch(base+'?'+new URLSearchParams({id,day:date}),{headers:{'X-Player-Token':token}});
  return {status:res.status,...await res.json()};
}
const entry=crypto.randomUUID();
const add={action:'add',id,entry,day,player:'Tsk’n',source:'天夢',points:5,note:'連敗を止めた'};
assert.equal((await read(viewer)).editable,false);
assert.equal((await write(viewer,add)).status,403);
assert.equal((await write(owner,{...add,day:'2026-02-30'})).status,400);
assert.equal((await write(owner,add)).status,200);
assert.equal((await write(owner,add)).status,200);
const listed=await read(viewer);
assert.equal(listed.entries.length,1);
assert.deepEqual({...listed.entries[0],created:undefined},{id:entry,player:'Tsk’n',source:'天夢',points:5,note:'連敗を止めた',created:undefined,mainFighter:null});
assert.deepEqual((await read(viewer,'2026-11-10')).entries,[]);
const undo={action:'undo',id,entry};
assert.equal((await write(viewer,undo)).status,403);
assert.equal((await write(owner,undo)).status,200);
assert.equal((await write(owner,add)).status,200);
assert.deepEqual((await read(owner)).entries,[]);
const equivalent=()=>({...add,entry:crypto.randomUUID()});
const submissions=[equivalent(),equivalent()];
const duplicateResponses=await Promise.all(submissions.map(payload=>write(owner,payload)));
assert.deepEqual(duplicateResponses.map(response=>response.status).sort(),[200,409]);
const duplicateIndex=duplicateResponses.findIndex(response=>response.status===409);
assert.equal((await duplicateResponses[duplicateIndex].json()).duplicate,true);
assert.equal((await read(owner)).entries.length,1);
const confirmed={...submissions[duplicateIndex],confirmDuplicate:true};
assert.equal((await write(owner,confirmed)).status,200);
assert.equal((await write(owner,confirmed)).status,200);
assert.equal((await read(owner)).entries.length,2);
for(const payload of submissions)assert.equal((await write(owner,{...undo,entry:payload.entry})).status,200);

console.log('PASS board sharing, date isolation, named points, duplicate protection and undo');

const start={action:'startMatch',id,entry:crypto.randomUUID(),day,first:'天夢',second:'Tsk’n'};
assert.equal((await write(viewer,start)).status,403);
assert.equal((await write(owner,{...start,second:' 天夢 '})).status,400);
const simultaneous=await Promise.all([
  write(owner,start),
  write(owner,{...start,entry:crypto.randomUUID(),first:'おケイ'}),
]);
assert.deepEqual(simultaneous.map(res=>res.status).sort(),[200,409]);
const active=(await read(viewer,'2026-11-10')).activeMatch;
assert.ok(active);
assert.equal(active.day,day);
assert.equal(active.second,'Tsk’n');
assert.deepEqual((await read(viewer)).matches,[]);
const finish={action:'finishMatch',id,entry:active.id,winner:1,stocks:2};
assert.equal((await write(viewer,finish)).status,403);
assert.equal((await write(owner,{...finish,stocks:4})).status,400);
assert.equal((await write(owner,finish)).status,200);
assert.equal((await write(owner,finish)).status,200);
assert.equal((await write(owner,{...finish,winner:0})).status,409);
const result=await read(viewer);
assert.equal(result.activeMatch,null);
assert.deepEqual(result.matches,[{...active,winner:1,stocks:2,heldAfter:null,lossFlags:0}]);
assert.deepEqual(result.entries,[]);
assert.deepEqual((await read(viewer,'2026-11-10')).matches,[]);
const restart={...start,entry:crypto.randomUUID()};
assert.equal((await write(owner,restart)).status,200);
assert.equal((await write(owner,{action:'cancelMatch',id,entry:restart.entry})).status,200);
assert.equal((await read(viewer)).activeMatch,null);
assert.equal((await read(viewer)).matches.length,1);
console.log('PASS live matchup sharing, concurrent start protection, result history and cancellation');

const organizer=crypto.randomUUID(),rival=crypto.randomUUID(),waiter=crypto.randomUUID(),spectator=crypto.randomUUID();
const fresh=await write(organizer,{action:'create',name:'入室テスト',player:'天夢'});
assert.equal(fresh.status,200);
const {id:lobbyId}=await fresh.json();
const lobbyAction=(token,action,fields={})=>write(token,{id:lobbyId,action,...fields});
const getLobby=async token=>{
  const response=await fetch(base+'?'+new URLSearchParams({id:lobbyId,day}),{headers:{'X-Player-Token':token}});
  return (await response.json()).lobby;
};
assert.deepEqual((await getLobby(organizer)).seats,['天夢']);
assert.equal((await lobbyAction(rival,'join',{player:'おケイ',seat:'play'})).status,200);
assert.equal((await lobbyAction(waiter,'join',{player:'Tsk’n',seat:'play'})).status,200);
assert.equal((await lobbyAction(spectator,'join',{player:'のこ',seat:'watch'})).status,200);
const {looks,myLook,mains,myMains,pointNames,myPointName,titles,queuePosition,myName,...positions}=await getLobby(waiter);
assert.deepEqual(positions,{joined:true,seat:'queue',seats:['天夢','おケイ'],queue:['Tsk’n'],spectators:['のこ']});
assert.equal(queuePosition,1);
assert.equal((await lobbyAction(spectator,'seat',{seat:'queue'})).status,200);
assert.equal((await getLobby(spectator)).queuePosition,2);
assert.equal((await lobbyAction(spectator,'seat',{seat:'watch'})).status,200);
assert.equal((await getLobby(spectator)).seat,'watch');
assert.equal((await getLobby(spectator)).queuePosition,0);

assert.deepEqual(looks['Tsk’n'],myLook);
const outfit={avatar:10,shirt:'purple',hat:'ears',pattern:'stripes',pose:'peace',face:'sleepy',base:'neon'};
assert.equal((await lobbyAction(waiter,'setAvatarLook',{look:outfit})).status,200);
assert.deepEqual((await getLobby(spectator)).looks['Tsk’n'],outfit);
const match={entry:crypto.randomUUID(),day,first:'天夢',second:'おケイ'};
assert.equal((await lobbyAction(waiter,'startMatch',match)).status,403);
assert.equal((await lobbyAction(rival,'startMatch',{...match,second:'のこ'})).status,409);
assert.equal((await lobbyAction(rival,'startMatch',match)).status,200);
assert.equal((await lobbyAction(rival,'leave')).status,409);
assert.equal((await lobbyAction(rival,'seat',{seat:'queue'})).status,409);
assert.equal((await lobbyAction(spectator,'setTitle',{player:'天夢',title:'幽閉王'})).status,403);
assert.equal((await lobbyAction(organizer,'setTitle',{player:'天夢',title:'幽閉王'})).status,200);
assert.equal((await getLobby(spectator)).titles['天夢'],'幽閉王');
assert.equal((await lobbyAction(organizer,'setTitle',{player:'天夢',title:''})).status,200);
assert.deepEqual((await getLobby(spectator)).titles,{});
assert.equal((await lobbyAction(spectator,'finishMatch',{entry:match.entry,winner:1,stocks:null})).status,403);
assert.equal((await lobbyAction(rival,'finishMatch',{entry:match.entry,winner:1,stocks:null})).status,200);
assert.deepEqual((await getLobby(waiter)).seats,['天夢','Tsk’n']);
assert.deepEqual((await getLobby(waiter)).queue,['おケイ']);
assert.equal((await lobbyAction(rival,'finishMatch',{entry:match.entry,winner:1,stocks:null})).status,200);
assert.equal((await lobbyAction(rival,'seat',{seat:'watch'})).status,200);
assert.deepEqual((await getLobby(waiter)).seats,['天夢','Tsk’n']);
assert.deepEqual((await getLobby(waiter)).queue,[]);
assert.equal((await getLobby(waiter)).seat,'play');
assert.deepEqual((await getLobby(waiter)).myLook,outfit);
assert.equal((await lobbyAction(rival,'leave')).status,200);
assert.equal((await getLobby(rival)).joined,false);
console.log('PASS lobby creation, join, seat permissions, waiting order, promotion and departure');


const scoring={entry:crypto.randomUUID(),day,player:'天夢',source:'おケイ',points:5,note:'連敗ストップ'};
assert.equal((await lobbyAction(spectator,'add',scoring)).status,200);
const editScoring={...scoring,points:8,before:scoring};
assert.equal((await lobbyAction(waiter,'edit',editScoring)).status,200);
assert.equal((await lobbyAction(spectator,'edit',{...editScoring,points:6})).status,409);
const revised=await fetch(base+'?'+new URLSearchParams({id:lobbyId,day}));
assert.equal((await revised.json()).entries[0].points,8);
assert.equal((await lobbyAction(rival,'undo',{entry:scoring.entry})).status,403);
assert.equal((await lobbyAction(spectator,'undo',{entry:scoring.entry})).status,200);
console.log('PASS shared points editing, conflict protection, and saved avatars');

assert.equal((await lobbyAction(organizer,'setMainFighter',{fighter:10,enabled:true})).status,200);
assert.equal((await lobbyAction(organizer,'setMainFighter',{fighter:17,enabled:true})).status,200);
assert.equal((await lobbyAction(organizer,'setMainFighter',{fighter:10,enabled:true})).status,200);
assert.deepEqual((await getLobby(spectator)).mains['天夢'],[10,17]);
const bonus={...scoring,entry:crypto.randomUUID(),mainFighter:10};
assert.equal((await lobbyAction(spectator,'add',{...bonus,mainFighter:6})).status,400);
assert.equal((await lobbyAction(spectator,'add',bonus)).status,200);
const readScore=async ()=>{
  const res=await fetch(base+'?'+new URLSearchParams({id:lobbyId,day}));
  return (await res.json()).entries[0];
};
const doubled=await readScore();
assert.equal(doubled.points,10);
assert.equal(doubled.mainFighter,10);
assert.equal((await lobbyAction(organizer,'setMainFighter',{fighter:10,enabled:false})).status,200);
assert.equal((await lobbyAction(spectator,'edit',{...bonus,points:7,before:doubled})).status,200);
const corrected=await readScore();
assert.equal(corrected.points,14);
assert.equal((await lobbyAction(spectator,'edit',{...bonus,points:7,mainFighter:null,before:corrected})).status,200);
assert.equal((await readScore()).points,7);
assert.equal((await readScore()).mainFighter,null);
console.log('PASS multiple declared mains, verified double points and editing a past multiplier');

const liveBoard=async(date=day)=>{
  const res=await fetch(base+'?'+new URLSearchParams({id:lobbyId,day:date}));
  return res.json();
};
assert.equal((await lobbyAction(organizer,'setPointName',{pointName:'天'})).status,200);
assert.equal((await getLobby(spectator)).pointNames['天夢'],'天');
for(let n=0;n<2;n++){
  const entry=crypto.randomUUID();
  assert.equal((await lobbyAction(waiter,'startMatch',{entry,day,first:'天夢',second:'Tsk’n'})).status,200);
  assert.equal((await lobbyAction(waiter,'finishMatch',{entry,winner:1,stocks:n===1?3:2})).status,200);
}
const held=await liveBoard();
assert.deepEqual(held.counters,[{player:'天夢',count:3,points:6}]);
assert.equal(held.entries.length,1);
assert.deepEqual((await liveBoard('2026-11-10')).counters,[]);
assert.equal((await lobbyAction(waiter,'seat',{seat:'watch'})).status,200);
assert.equal((await lobbyAction(spectator,'seat',{seat:'play'})).status,200);
const released=crypto.randomUUID();
assert.equal((await lobbyAction(organizer,'startMatch',{entry:released,day,first:'天夢',second:'のこ'})).status,200);
const release={entry:released,winner:0,stocks:1};
const finishes=await Promise.all([lobbyAction(organizer,'finishMatch',release),lobbyAction(spectator,'finishMatch',release)]);
assert.ok(finishes.every(res=>res.status===200));
const transferred=await liveBoard();
assert.deepEqual(transferred.counters,[]);
assert.equal(transferred.entries.length,2);
const award=transferred.entries.find(e=>e.id==='match:'+released);
assert.deepEqual([award.player,award.source,award.points],['のこ','天',6]);
assert.equal((await lobbyAction(waiter,'edit',{entry:award.id,day,player:award.player,source:award.source,points:4,note:award.note,before:award})).status,200);
console.log('PASS named held streaks, opponent rotation, automatic transfer and concurrent result retries');

for(let n=0;n<2;n++){
  const entry=crypto.randomUUID();
  assert.equal((await lobbyAction(organizer,'startMatch',{entry,day,first:'天夢',second:'のこ'})).status,200);
  assert.equal((await lobbyAction(organizer,'finishMatch',{entry,winner:0,stocks:n===1?3:null})).status,200);
}
assert.deepEqual((await liveBoard()).counters,[{player:'のこ',count:3,points:6}]);
const close={day,entry:crypto.randomUUID()};
assert.equal((await lobbyAction(spectator,'closeDay',close)).status,403);
assert.equal((await lobbyAction(organizer,'closeDay',close)).status,200);
assert.equal((await lobbyAction(organizer,'closeDay',close)).status,200);
const closed=await liveBoard();
assert.equal(closed.final.phase,'closed');
assert.deepEqual(closed.counters,[]);
assert.deepEqual(closed.entries.filter(e=>e.id.startsWith('close:')).map(e=>[e.player,e.source,e.points]),[['のこ','のこ',6]]);
assert.equal((await lobbyAction(organizer,'add',{...scoring,entry:crypto.randomUUID()})).status,409);
assert.equal((await lobbyAction(organizer,'beginBump',{...close,chicken:'のこ'})).status,200);
assert.equal((await liveBoard()).final.stake,10);
const declined=crypto.randomUUID();
assert.equal((await lobbyAction(spectator,'inviteBump',{day,entry:declined,target:'天夢'})).status,200);
assert.equal((await lobbyAction(organizer,'answerBump',{day,entry:declined,decision:'decline'})).status,200);
assert.equal((await liveBoard()).activeMatch,null);
for(const winner of [0,1,0]){
  const entry=crypto.randomUUID();
  assert.equal((await lobbyAction(spectator,'inviteBump',{day,entry,target:'天夢'})).status,200);
  assert.equal((await liveBoard()).activeMatch,null);
  assert.equal((await liveBoard()).final.invite,null);
  assert.equal((await lobbyAction(waiter,'answerBump',{day,entry,decision:'accept'})).status,409);
  assert.equal((await lobbyAction(organizer,'answerBump',{day,entry,decision:'accept'})).status,200);
  assert.equal((await liveBoard()).activeMatch.kind,'bump');
  assert.equal((await lobbyAction(organizer,'finalizeDay',close)).status,409);
  assert.equal((await lobbyAction(organizer,'finishMatch',{entry,winner,stocks:null})).status,200);
}
assert.equal((await lobbyAction(organizer,'finalizeDay',close)).status,200);
const finalized=await liveBoard();
assert.equal(finalized.final.phase,'final');
assert.equal(finalized.entries.filter(e=>e.player==='のこ').reduce((sum,e)=>sum+e.points,0),10);
assert.deepEqual(finalized.entries.filter(e=>e.note==='BUMP OF CHICKEN').map(e=>[e.player,e.source,e.points]),[['天夢','のこ',10],['天夢','のこ',10]]);
assert.equal((await lobbyAction(organizer,'inviteBump',{day,entry:crypto.randomUUID(),target:'天夢'})).status,409);
const skip={day:'2026-11-10',entry:crypto.randomUUID()};
assert.equal((await lobbyAction(organizer,'closeDay',skip)).status,200);
assert.equal((await lobbyAction(organizer,'finalizeDay',skip)).status,200);
assert.equal((await liveBoard(skip.day)).final.phase,'final');
console.log('PASS daily close, idempotent counter settlement, repeat BUMP challenges, skip and final result');

assert.equal((await lobbyAction(waiter,'seat',{seat:'queue'})).status,200);
assert.equal((await lobbyAction(organizer,'seat',{seat:'queue'})).status,200);
assert.deepEqual((await getLobby(organizer)).seats,['のこ','Tsk’n']);
assert.deepEqual((await getLobby(organizer)).queue,['天夢']);
assert.equal((await getLobby(organizer)).seat,'queue');
console.log('PASS moving directly from an idle match seat to the back of the queue');

const announced={text:'あと2戦で締め',visible:true};
assert.equal((await lobbyAction(organizer,'setAnnouncement',announced)).status,200);
assert.deepEqual((await liveBoard()).announcement,announced);
assert.equal((await lobbyAction(waiter,'transferHost',{target:'天夢'})).status,403);
assert.equal((await lobbyAction(organizer,'transferHost',{target:'Tsk’n'})).status,200);
assert.equal((await lobbyAction(organizer,'setAnnouncement',{...announced,visible:false})).status,403);
assert.equal((await lobbyAction(waiter,'setAnnouncement',{...announced,visible:false})).status,200);
assert.equal((await liveBoard()).announcement,null);
const react={entry:crypto.randomUUID(),text:'BUMPきた！'};
assert.equal((await lobbyAction(waiter,'reaction',react)).status,200);
assert.equal((await lobbyAction(waiter,'reaction',react)).status,200);
assert.equal((await lobbyAction(waiter,'reaction',{...react,entry:crypto.randomUUID()})).status,429);
console.log('PASS host handoff, hidden announcements and preset reactions');

const specialOwner=crypto.randomUUID(),specialGuest=crypto.randomUUID();
const specialBoard=(await (await write(specialOwner,{action:'create',name:'倍率の確認',player:'A'})).json()).id;
const special=(action,fields={},token=specialOwner)=>write(token,{id:specialBoard,day,action,...fields});
const readSpecial=async(date=day)=>(await fetch(base+'?'+new URLSearchParams({id:specialBoard,day:date}))).json();
assert.equal((await special('join',{player:'B',seat:'play'},specialGuest)).status,200);
async function finishSpecial(flags={},date=day){
  const entry=crypto.randomUUID();
  assert.equal((await special('startMatch',{entry,first:'A',second:'B',day:date})).status,200);
  assert.equal((await special('finishMatch',{entry,winner:1,stocks:2,jv3:true,day:date})).status,400);
  assert.equal((await special('finishMatch',{entry,winner:1,stocks:2,day:date,...flags})).status,200);
}
await finishSpecial();
await finishSpecial({loserNess:true});
assert.deepEqual((await readSpecial()).counters,[{player:'A',count:2,points:4}]);
await finishSpecial({stocks:3,jv3:true});
assert.equal((await readSpecial()).counters[0].points,500000000);
await finishSpecial({stocks:3,jv3:true,loserNess:true});
const huge='500000001000000000';
assert.deepEqual((await readSpecial()).counters,[{player:'A',count:4,points:huge}]);
assert.equal((await readSpecial()).matches[0].lossFlags,3);
await finishSpecial({winner:0});
assert.equal((await readSpecial()).entries[0].points,huge);
assert.equal((await special('closeDay',{entry:crypto.randomUUID()})).status,200);
assert.equal((await special('beginBump',{entry:crypto.randomUUID(),chicken:'B'})).status,200);
assert.equal((await readSpecial()).final.stake,huge);
const bump=crypto.randomUUID();
assert.equal((await special('inviteBump',{entry:bump,target:'A'})).status,200);
assert.equal((await special('answerBump',{entry:bump,decision:'accept'})).status,200);
assert.equal((await special('finishMatch',{entry:bump,winner:0,stocks:null})).status,200);
assert.equal((await readSpecial()).entries.find(e=>e.note==='BUMP OF CHICKEN').points,huge);
const nextDay='2026-11-11';
await finishSpecial({},nextDay);
await finishSpecial({stocks:3,jv3:true,loserNess:true},nextDay);
await finishSpecial({stocks:3,jv3:true,loserNess:true},nextDay);
assert.equal((await special('closeDay',{day:nextDay,entry:crypto.randomUUID()})).status,200);
assert.equal((await readSpecial(nextDay)).entries[0].points,'2000000001000000000');
console.log('PASS Ness, JV3, combined multipliers, validation, and exact huge points through transfers, settlement and BUMP');
assert.equal((await lobbyAction(organizer,'setQuotes',{text:'語録テスト'})).status,403);
assert.equal((await lobbyAction(waiter,'setQuotes',{text:'語録テスト'})).status,200);
assert.deepEqual((await liveBoard()).quotes,[]);
assert.equal((await lobbyAction(organizer,'reaction',{entry:crypto.randomUUID(),text:'語録テスト'})).status,200);
console.log('PASS private room quotes and sending a registered quote');
