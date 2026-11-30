import assert from 'node:assert/strict';
const base=process.env.TEST_BASE||'http://127.0.0.1:5173/api/room',tokens=Array.from({length:4},()=>crypto.randomUUID());
async function call(i,b){const res=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':tokens[i]},body:JSON.stringify(b)});return {status:res.status,...await res.json()};}
const r=await call(0,{action:'create',name:'P1'}),id=r.id;
assert.ok(id);
const readRoom=async i=>(await fetch(base+'?id='+id,{headers:{'X-Player-Token':tokens[i]}})).json();
const joined=await call(1,{action:'join',id,name:'P2'});
assert.equal(joined.started,false);
const ready={action:'ready',id,round:1,pair:joined.pair};
await Promise.all([call(0,ready),call(1,ready)]);
const [host,j]=await Promise.all([readRoom(0),readRoom(1)]);
const picks=[host.players[0].candidates.slice(0,3),j.players[1].candidates.slice(0,3)];
const guests=await Promise.all([call(2,{action:'join',id,name:'P3',seat:'play'}),call(3,{action:'join',id,name:'P4',seat:'watch'})]);
assert.ok(guests.every(g=>g.status===200&&g.me===-1));
const audience=await readRoom(2);
assert.deepEqual(audience.players.map(p=>p.name),['P1','P2']);
assert.deepEqual(audience.players.map(p=>p.candidates),[[],[]]);
assert.equal(audience.members.length,4);
const queuedMember=guests[0].member, watchingMember=guests[1].member;
assert.ok(audience.members.every(person=>person.avatar===null&&person.shirt==='blue'));
assert.equal((await call(2,{action:'setAvatar',id,avatar:0})).members[queuedMember].avatar,0);
assert.equal((await call(3,{action:'setAvatar',id,avatar:6})).members[watchingMember].avatar,6);
assert.equal((await call(2,{action:'setAvatarShirt',id,shirt:'purple'})).members[queuedMember].shirt,'purple');
assert.equal((await call(2,{action:'setAvatarShirt',id,shirt:'__proto__'})).status,400);
const look={avatar:0,shirt:'purple',hat:'ears',pattern:'stripes',pose:'peace',face:'sleepy',base:'neon'};
assert.equal((await call(2,{action:'setAvatarLook',id,look:{...look,pose:'__proto__'}})).status,400);
assert.equal((await call(2,{action:'setAvatarLook',id,look})).status,200);
assert.equal((await call(2,{action:'applaud',id,round:1})).status,409);
assert.equal((await call(3,{action:'setAvatar',id,avatar:-1})).status,400);
const avatars=await readRoom(0);
assert.equal(avatars.members[queuedMember].avatar,0);
for(const [field,value] of Object.entries(look)) assert.equal(avatars.members[queuedMember][field],value);
assert.equal(avatars.members[watchingMember].pose,'stand');
assert.equal(avatars.members[watchingMember].avatar,6);
assert.equal((await call(3,{action:'setAvatar',id,avatar:null})).members[watchingMember].avatar,null);
assert.equal((await call(2,{action:'pick',id,round:1,picks:picks[0]})).status,403);
assert.equal(host.mode,'open');
assert.equal(host.players[1].candidates.length,5);
assert.deepEqual(j.players[0].candidates,host.players[0].candidates);
assert.deepEqual(audience.queue,[audience.members.findIndex(p=>p.name==='P3')]);
assert.equal((await call(0,{action:'seat',id,round:1,seat:'watch'})).status,409);
assert.equal((await call(0,{action:'moveToSpectators',id,round:1,target:1})).status,409);
await call(0,{action:'pick',id,round:1,picks:picks[0]});
const selectingOpponent=await readRoom(1);
assert.equal(selectingOpponent.players[0].ready,true);
assert.equal(selectingOpponent.players[0].picks,null);
const watchingDraft=await readRoom(2);
assert.deepEqual(watchingDraft.players.map(p=>p.ready),[true,false]);
assert.deepEqual(watchingDraft.players.map(p=>p.picks),[null,null]);
assert.deepEqual(watchingDraft.players.map(p=>p.candidates),[[],[]]);
assert.deepEqual(watchingDraft.drafts,[]);
await call(1,{action:'pick',id,round:1,picks:picks[1]});
const publicPicks=await readRoom(2);
assert.deepEqual(publicPicks.players.map(p=>p.picks),picks);
assert.deepEqual(publicPicks.drafts[0].candidates,publicPicks.players.map(p=>p.candidates));
assert.ok(publicPicks.players.every(p=>p.candidates.length===5));
const clap={action:'applaud',id,round:1};
assert.equal((await call(0,clap)).status,403);
const applause=(await call(3,clap)).applause;
assert.equal(applause.member,watchingMember);
assert.deepEqual((await readRoom(0)).applause,applause);
assert.deepEqual((await call(3,clap)).applause,applause);
assert.equal((await call(2,clap)).applause.member,queuedMember);


const game=(battle,winner,remaining,entryId=crypto.randomUUID())=>({action:'match',relay:true,id,entryId,round:1,battle,winner,remaining});
assert.equal((await call(2,game(1,0,2))).status,403);
const first=game(1,0,2);let out=await call(0,first);assert.equal(out.status,200);assert.deepEqual(out.matches[0].fighters,[picks[0][0],picks[1][0]]);assert.deepEqual(out.matches[0].startingStocks,[3,3]);
assert.equal((await call(1,game(1,1,1))).status,409);
assert.equal((await call(0,game(2,0,3))).status,400);
out=await call(0,game(2,1,1));assert.equal(out.status,200);assert.deepEqual(out.matches[1].fighters,[picks[0][0],picks[1][1]]);assert.deepEqual(out.matches[1].startingStocks,[2,3]);
assert.equal((await call(0,{...first,winner:1,remaining:2})).status,409);
assert.equal((await call(0,{...first,relay:false,winner:1,stocks:[0,2],fighters:[picks[0][0],picks[1][0]]})).status,400);
for(const battle of [3,4]){out=await call(0,game(battle,1,1));assert.equal(out.status,200);assert.deepEqual(out.matches.at(-1).startingStocks,[3,1]);}
assert.equal((await call(0,game(5,1,1))).status,409);
assert.equal((await call(0,{action:'again',id,round:1})).status,400);

const last=out.matches.at(-1);
const pending=await call(0,{action:'setMode',id,mode:'secret'});
assert.equal(pending.mode,'open');
assert.equal(pending.nextMode,'secret');
const changed=await call(0,{action:'seat',id,round:1,seat:'watch'});
assert.equal(changed.status,200);
assert.equal(changed.round,2);
assert.equal(changed.me,-1);
assert.equal(changed.started,false);
assert.equal(changed.mode,'secret');
assert.deepEqual(changed.players.map(p=>p.name),['P2','P3']);
assert.deepEqual(changed.matches.at(-1).pair,[0,1]);
assert.equal((await call(0,{...game(4,1,1,last.id)})).status,403);
assert.deepEqual((await readRoom(2)).players.map(p=>p.candidates),[[],[]]);

const left=await call(1,{action:'seat',id,round:2,seat:'watch'});
assert.equal(left.players.length,1);
assert.deepEqual(left.players.map(p=>p.name),['P3']);
const seated=await call(3,{action:'seat',id,round:2,seat:'play'});
assert.deepEqual(seated.players.map(p=>p.name),['P3','P4']);
assert.equal(seated.started,false);
assert.equal((await call(2,{action:'ready',id,round:2,pair:changed.pair})).status,409);
const firstReady=await call(2,{action:'ready',id,round:2,pair:seated.pair});
assert.equal(firstReady.started,false);
const started=await call(3,{action:'ready',id,round:2,pair:seated.pair});
assert.equal(started.started,true);
assert.deepEqual(started.players.map(p=>p.candidates.length),[0,5]);
assert.deepEqual((await readRoom(0)).players.map(p=>p.candidates),[[],[]]);
assert.equal((await call(3,{action:'seat',id,round:2,seat:'watch'})).status,409);
console.log('PASS open draft privacy, spectator entry, ordered seating, ready checks, record permissions and historical pair identity');

assert.equal((await call(0,{action:'seat',id,round:2,seat:'play'})).queue.length,1);
assert.equal((await call(3,{action:'leave',id})).status,409);
assert.equal((await call(3,{action:'leave',id,confirmed:true})).joined,false);
assert.equal((await readRoom(3)).joined,false);
assert.equal((await call(3,{action:'comment',id,entryId:crypto.randomUUID(),text:'Left'})).status,403);
const promoted=await readRoom(0);
assert.equal(promoted.round,3);
assert.equal(promoted.interruptedRound,2);
assert.equal(promoted.started,false);
assert.deepEqual(promoted.players.map(p=>p.name),['P3','P1']);
assert.equal(promoted.members[queuedMember].avatar,0);
for(const [field,value] of Object.entries(look)) assert.equal(promoted.members[queuedMember][field],value);
assert.deepEqual(promoted.matches.at(-1).pair,[0,1]);
const rejoined=await call(3,{action:'join',id,seat:'watch'});
assert.equal(rejoined.joined,true);
assert.equal(rejoined.member,seated.member);
assert.equal(rejoined.me,-1);
assert.equal(rejoined.members.length,4);
assert.equal((await call(3,{action:'leave',id})).joined,false);
assert.equal((await readRoom(0)).round,3);
console.log('PASS confirmed departure, queued promotion, rejoin and preserved history');

await call(3,{action:'join',id,seat:'play'});
await call(0,{action:'ready',id,round:3,pair:promoted.pair});
const move={action:'moveToSpectators',id,round:3,target:promoted.pair[0]};
assert.equal((await call(3,move)).status,403);
assert.equal((await call(0,{...move,round:2})).status,409);
const moved=await call(0,move);
assert.equal(moved.status,200);
assert.deepEqual(moved.players.map(p=>p.name),['P1','P4']);
assert.equal(moved.queue.length,0);
assert.ok(moved.players.every(p=>!p.again));
const spectator=await readRoom(2);
assert.equal(spectator.joined,true);
assert.equal(spectator.me,-1);
assert.equal((await call(0,move)).status,409);
console.log('PASS host moves a seated player before the draw and promotes the next waiting player');

const round3={id,round:3};
await Promise.all([0,3].map(i=>call(i,{...round3,action:'ready',pair:moved.pair})));
const nextAction={...round3,action:'nextMatch',pair:moved.pair};
assert.equal((await call(0,nextAction)).status,409);
for(const i of [0,3]){
 const state=await readRoom(i);
 const ownPicks=state.players[state.me].candidates.slice(0,3);
 assert.equal((await call(i,{...round3,action:'pick',picks:ownPicks})).status,200);
}
for(let battle=1;battle<=3;battle++){
 const record=await call(0,{...round3,action:'match',relay:true,entryId:crypto.randomUUID(),battle,winner:0,remaining:3});
 assert.equal(record.status,200);
 assert.equal(record.finished,battle===3);
}
assert.equal((await call(2,nextAction)).status,403);
const firstConfirmation=await call(0,nextAction);
assert.equal(firstConfirmation.round,3);
assert.equal(firstConfirmation.finished,true);
assert.deepEqual(firstConfirmation.nextMatch,{pair:moved.pair,confirmed:[moved.pair[0]]});
assert.deepEqual((await readRoom(3)).nextMatch,firstConfirmation.nextMatch);
assert.deepEqual((await call(0,nextAction)).nextMatch,firstConfirmation.nextMatch);
const advanced=await call(3,nextAction);
assert.equal(advanced.round,4);
assert.equal(advanced.reveal,false);
assert.equal(advanced.finished,false);
assert.equal(advanced.started,true);
assert.equal(advanced.players[advanced.me].candidates.length,5);
assert.deepEqual(advanced.pair,moved.pair);
assert.equal(advanced.nextMatch,null);
assert.equal((await call(0,nextAction)).round,4);
assert.equal(advanced.matches.filter(m=>m.round===3).length,3);
assert.deepEqual(advanced.drafts[0],publicPicks.drafts[0]);
console.log('PASS next match waits for both players, repeated confirmation, current pairing and history');

const otherRoom=(await call(1,{action:'create',name:'Other host'})).id;
const otherJoin=await call(0,{action:'join',id:otherRoom});
const other={id:otherRoom,round:1};
await call(1,{...other,action:'ready',pair:otherJoin.pair});
const otherStarted=await call(0,{...other,action:'ready',pair:otherJoin.pair});
for(const i of [1,0]){
 const seat=i===1?0:1;
 await call(i,{...other,action:'pick',picks:otherStarted.players[seat].candidates.slice(0,3)});
}
await call(0,{...other,action:'match',relay:true,entryId:crypto.randomUUID(),battle:1,winner:1,remaining:2});
const getStats=async token=>(await fetch(base+'?stats=personal',{headers:{'X-Player-Token':token}})).json();
const total=await getStats(tokens[0]);
assert.equal(total.roomCount,2);
assert.equal(total.pools.length,3);
assert.equal(total.games.length,8);
assert.ok(total.games.some(g=>g.perspective===1&&g.winner===1&&g.taken[1]===3));
const watcher=await getStats(tokens[2]);
assert.equal(watcher.games.length,0);
assert.deepEqual(await getStats(crypto.randomUUID()),{pools:[],games:[],roomCount:0,rooms:[]});
assert.equal(total.rooms.length,2);
for(const [roomId,count] of [[id,7],[otherRoom,1]]){
 const room=total.rooms.find(room=>room.id===roomId);
 assert.equal(room.gameCount,count);
 assert.equal(total.games.slice(room.gameStart,room.gameStart+room.gameCount).length,count);
 assert.equal(room.poolCount,roomId===id?2:1);
}
assert.ok(total.rooms.every(room=>Number.isFinite(room.createdAt)));
console.log('PASS draft history and personal statistics across rooms, excluding spectated games');

const viewResponse=await fetch(base+'?id='+otherRoom,{headers:{'X-Player-Token':tokens[0]}});
const revision=viewResponse.headers.get('X-Room-Revision');
assert.ok(revision);
const unchanged=await fetch(base+'?id='+otherRoom,{headers:{'X-Player-Token':tokens[0],'X-Room-Revision':revision}});
assert.equal(unchanged.status,304);
assert.equal(await unchanged.text(),'');

assert.equal((await call(0,{action:'enableOverlay',id:otherRoom})).status,403);
const enabled=await call(1,{action:'enableOverlay',id:otherRoom});
assert.ok(enabled.overlayKey);
const stream=async key=>fetch(base+'?overlay=1&id='+otherRoom,{headers:{'X-Overlay-Key':key}});
assert.equal((await stream('invalid')).status,403);
const streamData=await (await stream(enabled.overlayKey)).json();
assert.equal(streamData.picks.length,2);
assert.deepEqual(streamData.comments,[]);
const flying={action:'comment',id:otherRoom,entryId:crypto.randomUUID(),text:'配信コメント確認'};
assert.equal((await call(0,flying)).status,200);
assert.equal((await call(0,flying)).status,200);
const shown=(await (await stream(enabled.overlayKey)).json()).comments;
assert.equal(shown.length,1);
assert.deepEqual(shown[0],{id:flying.entryId,text:flying.text,createdAt:shown[0].createdAt});
assert.equal('drafts' in streamData,false);
assert.equal((await call(0,{action:'join',id:otherRoom})).overlayKey,undefined);

const transfer=await call(0,{action:'issueStatsCode'});
assert.equal((await call(0,{action:'claimStatsCode',code:transfer.code})).status,409);
assert.equal((await call(2,{action:'claimStatsCode',code:transfer.code})).status,200);
assert.equal((await call(3,{action:'claimStatsCode',code:transfer.code})).status,409);
const combined=await getStats(tokens[2]);
assert.equal(combined.games.length,total.games.length);
assert.ok(combined.games.every(g=>g.opponent&&g.positions.length===2));
console.log('PASS conditional updates, protected streaming view, opponent and position data, one-time stats linking');

await call(2,{action:'join',id:otherRoom,seat:'play'});
assert.equal((await call(0,{action:'setRotation',id:otherRoom,rotation:'winner'})).status,403);
assert.equal((await call(1,{action:'setRotation',id:otherRoom,rotation:'winner'})).rotation,'winner');
for(let battle=2;battle<=3;battle++){
 assert.equal((await call(0,{...other,action:'match',relay:true,entryId:crypto.randomUUID(),battle,winner:1,remaining:2})).status,200);
}
const rotateAction={...other,action:'nextMatch',pair:[1,2]};
assert.equal((await call(1,rotateAction)).status,403);
assert.equal((await call(3,rotateAction)).status,403);
const waitingForWinner=await call(2,rotateAction);
assert.equal(waitingForWinner.round,1);
assert.deepEqual(waitingForWinner.nextMatch,{pair:[1,2],confirmed:[2]});
const changedRotation=await call(1,{action:'setRotation',id:otherRoom,rotation:'both'});
assert.deepEqual(changedRotation.nextMatch,{pair:[2,0],confirmed:[]});
assert.equal((await call(2,rotateAction)).status,409);
const restoredRotation=await call(1,{action:'setRotation',id:otherRoom,rotation:'winner'});
assert.deepEqual(restoredRotation.nextMatch,{pair:[1,2],confirmed:[]});
const rotationConfirmations=await Promise.all([call(0,rotateAction),call(2,rotateAction)]);
assert.ok(rotationConfirmations.every(r=>r.status===200));
const rotated=rotationConfirmations.find(r=>r.round===2);
assert.ok(rotated);
assert.equal(rotated.started,true);
assert.deepEqual(rotated.pair,[1,2]);
assert.deepEqual(rotated.queue,[0]);
const hiddenStream=await (await stream(enabled.overlayKey)).json();
assert.deepEqual(hiddenStream.picks,[[],[]]);
console.log('PASS winner stays, queued promotion and unrevealed streaming privacy');

const room2={id:otherRoom,round:2};
const setLoserRule=await call(1,{action:'setRotation',id:otherRoom,rotation:'loser'});
assert.equal(setLoserRule.rotation,'loser');
assert.equal((await call(1,{...room2,action:'seat',seat:'watch'})).queue.length,0);
for(const i of [0,2]){
 const view=await call(i,{action:'join',id:otherRoom});
 const picks=view.players[view.me].candidates.slice(0,3);
 assert.equal((await call(i,{...room2,action:'pick',picks})).status,200);
}
let finished2;
for(let battle=1;battle<=3;battle++){
 finished2=await call(0,{...room2,action:'match',relay:true,entryId:crypto.randomUUID(),battle,winner:0,remaining:3});
 assert.equal(finished2.status,200);
}
assert.deepEqual(finished2.nextMatch,{pair:[1,2],confirmed:[]});
assert.equal((await call(1,{...room2,action:'seat',seat:'play'})).status,200);
const queued2=await call(3,{action:'join',id:otherRoom,seat:'play'});
assert.deepEqual(queued2.queue,[0,3]);
const loserAction={...room2,action:'nextMatch',pair:[2,0]};
assert.equal((await call(0,loserAction)).status,403);
const loserConfirmed=await call(2,loserAction);
assert.equal(loserConfirmed.round,2);
assert.deepEqual(loserConfirmed.nextMatch,{pair:[2,0],confirmed:[2]});
const loserStays=await call(1,loserAction);
assert.equal(loserStays.status,200);
assert.equal(loserStays.round,3);
assert.deepEqual(loserStays.pair,[2,0]);
assert.deepEqual(loserStays.queue,[3,1]);
console.log('PASS loser stays, winner joins queue tail, empty queue and two-player confirmation');

const preMatch=(await call(0,{action:'create',name:'Ready host'})).id;
const pre=(i,action,extra={})=>call(i,{id:preMatch,round:1,action,...extra});
assert.deepEqual((await pre(1,'join',{name:'Ready guest',seat:'play'})).pair,[0,1]);
const waitChoice={seat:'queue'};
const wentToQueue=await pre(0,'seat',waitChoice);
assert.deepEqual(wentToQueue.pair,[1]);
assert.deepEqual(wentToQueue.queue,[0]);
assert.deepEqual((await pre(0,'seat',waitChoice)).queue,[0]);
assert.equal((await pre(3,'join',{name:'Next',seat:'watch'})).status,200);
assert.deepEqual((await pre(3,'seat',waitChoice)).queue,[0,2]);
assert.deepEqual((await pre(3,'seat',{seat:'watch'})).queue,[0]);

assert.deepEqual((await pre(2,'join',{name:'Replacement',seat:'play'})).pair,[1,3]);
assert.deepEqual((await pre(3,'seat',waitChoice)).queue,[0,2]);
await pre(2,'ready',{pair:[1,3]});
const promotedFromQueue=await pre(1,'seat',waitChoice);
assert.deepEqual(promotedFromQueue.pair,[3,0]);
assert.deepEqual(promotedFromQueue.queue,[2,1]);
assert.deepEqual(promotedFromQueue.players.map(player=>player.again),[false,false]);
assert.equal((await pre(2,'ready',{pair:[1,3]})).status,409);
await pre(2,'ready',{pair:[3,0]});
assert.equal((await pre(0,'ready',{pair:[3,0]})).started,true);
assert.equal((await pre(2,'seat',waitChoice)).status,409);
console.log('PASS leave for queue during ready check, promote in order, and reject after the draw');

const nextSeatRoom=(await call(0,{action:'create',name:'Next seat host'})).id;
const transition=(i,action,extra={})=>call(i,{id:nextSeatRoom,round:1,action,...extra});
await transition(1,'join',{name:'Player',seat:'play'});
await transition(2,'join',{name:'Scheduled next',seat:'play'});
await transition(3,'join',{name:'Replacement',seat:'play'});
await transition(0,'setRotation',{rotation:'winner'});
for(const i of [0,1])await transition(i,'ready',{pair:[0,1]});
for(const i of [0,1]){
 const view=await transition(i,'join');
 await transition(i,'pick',{picks:view.players[view.me].candidates.slice(0,3)});
}
assert.equal((await transition(2,'nextSeat',{pair:[0,2],seat:'watch'})).status,409);
let nextSeatResult;
for(let battle=1;battle<=3;battle++){
 nextSeatResult=await transition(0,'match',{relay:true,entryId:crypto.randomUUID(),battle,winner:0,remaining:3});
}
assert.deepEqual(nextSeatResult.nextMatch.pair,[0,2]);
assert.equal((await transition(1,'nextSeat',{pair:[0,2],seat:'watch'})).status,403);
assert.equal((await transition(0,'nextMatch',{pair:[0,2]})).status,200);
const newPair=await transition(2,'nextSeat',{pair:[0,2],seat:'queue'});
assert.equal(newPair.round,2);
assert.equal(newPair.setup,true);
assert.equal(newPair.started,false);
assert.deepEqual(newPair.pair,[0,3]);
assert.deepEqual(newPair.queue,[1,2]);
assert.equal(newPair.nextMatch,null);
assert.equal(newPair.matches.length,3);
assert.equal(newPair.drafts[0].round,1);
assert.equal((await transition(0,'nextSeat',{pair:[0,2],seat:'watch'})).status,409);
for(const i of [0,3])await transition(i,'ready',{round:2,pair:[0,3]});
for(const i of [0,3]){
 const view=await transition(i,'join');
 await transition(i,'pick',{round:2,picks:view.players[view.me].candidates.slice(0,3)});
}
for(let battle=1;battle<=3;battle++)await transition(0,'match',{round:2,relay:true,entryId:crypto.randomUUID(),battle,winner:0,remaining:3});
const watchNext=await transition(0,'nextSeat',{round:2,pair:[0,1],seat:'watch'});
assert.deepEqual(watchNext.pair,[1,2]);
assert.deepEqual(watchNext.queue,[3]);
assert.equal(watchNext.me,-1);
assert.equal(watchNext.matches.length,6);
console.log('PASS next pair can move to queue or spectators, with history preserved and new ready checks');

const soloRoom=(await call(0,{action:'create',name:'Solo'})).id;
const soloMove=await call(0,{id:soloRoom,round:1,action:'seat',seat:'queue'});
assert.deepEqual(soloMove.pair,[]);
assert.deepEqual(soloMove.queue,[0]);
console.log('PASS moving directly to the queue with one occupied seat');

const predictionRoom=(await call(0,{action:'create',name:'Host'})).id;
const predict=(i,action,extra={})=>call(i,{id:predictionRoom,round:1,action,...extra});
await predict(1,'join',{name:'Opponent',seat:'play'});
await predict(2,'join',{name:'Viewer A',seat:'watch'});
await predict(3,'join',{name:'Viewer B',seat:'play'});
assert.equal((await predict(0,'setAnnouncement',{text:'前半戦',visible:true})).status,200);
assert.equal((await predict(2,'join')).announcement.text,'前半戦');
assert.equal((await predict(0,'transferHost',{target:2})).host,2);
assert.equal((await predict(0,'setMode',{mode:'secret'})).status,403);
assert.equal((await predict(2,'setAnnouncement',{text:'前半戦',visible:false})).status,200);
assert.equal((await predict(0,'join')).announcement,null);
for(const i of [0,1])await predict(i,'ready',{pair:[0,1]});
assert.equal((await predict(0,'vote',{pick:0})).status,403);
assert.equal((await predict(3,'vote',{pick:1})).status,403);
assert.equal((await predict(2,'vote',{pick:0})).status,200);
assert.equal((await predict(2,'vote',{pick:1})).status,409);
await predict(3,'seat',{seat:'watch'});
assert.equal((await predict(3,'vote',{pick:1})).status,200);
assert.deepEqual((await predict(0,'join')).prediction.tally,{});
for(const i of [0,1]){
 const view=await predict(i,'join');
 await predict(i,'pick',{picks:view.players[view.me].candidates.slice(0,3)});
}
assert.equal((await predict(2,'vote',{pick:0})).status,409);
let predictionResult;
for(let battle=1;battle<=3;battle++)predictionResult=await predict(0,'match',{relay:true,entryId:crypto.randomUUID(),battle,winner:0,remaining:3});
assert.deepEqual(predictionResult.prediction.scores,[{member:2,points:2,hits:1,misses:0},{member:3,points:-1,hits:0,misses:1}]);
assert.deepEqual(predictionResult.prediction.tally,{0:1,1:1});
assert.equal((await predict(2,'reaction',{entryId:crypto.randomUUID(),text:'ナイス！'})).status,200);
console.log('PASS spectator predictions, scoring, privacy, host handoff, announcements and reactions');

const quoteText='語録テスト';
assert.equal((await predict(0,'setQuotes',{text:quoteText})).status,403);
assert.deepEqual((await predict(2,'setQuotes',{text:quoteText+'\n'+quoteText})).quotes,[quoteText]);
assert.deepEqual((await predict(3,'join')).quotes,[quoteText]);
assert.equal((await predict(3,'reaction',{entryId:crypto.randomUUID(),text:quoteText})).status,200);
assert.equal((await predict(1,'reaction',{entryId:crypto.randomUUID(),text:'草'})).status,200);
console.log('PASS quote registration, deduplication, and shared room reactions');
