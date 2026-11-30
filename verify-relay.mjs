import assert from 'node:assert/strict';
import {relayState,roundStreaks,selectionPools} from './app/relay.ts';
const choices=[[1,2,3],[4,5,6]];
const make=(id,winner,stocks,fighters)=>({id,round:1,relay:true,choices,winner,stocks,fighters});
const a=make('a',0,[2,0],[1,4]);let s=relayState(choices,[a]);assert.deepEqual(s.fighters,[1,5]);assert.deepEqual(s.stocks,[2,3]);
const b=make('b',1,[0,1],[1,5]);s=relayState(choices,[a,b]);assert.deepEqual(s.fighters,[2,5]);assert.deepEqual(s.stocks,[3,1]);
const c=make('c',1,[0,1],[2,5]);s=relayState(choices,[a,b,c]);assert.deepEqual(s.fighters,[3,5]);assert.deepEqual(s.stocks,[3,1]);
const d=make('d',1,[0,1],[3,5]);s=relayState(choices,[a,b,c,d]);assert.equal(s.finished,true);assert.equal(s.winner,1);
assert.deepEqual(s.taken,[[5,0,0],[1,8,null]]);
console.log('PASS per-fighter stocks across carried stocks, losses, and unused fighters');
assert.throws(()=>relayState(choices,[a,make('bad',0,[3,0],[1,5])]));assert.throws(()=>relayState(choices,[make('bad',0,[1,0],[2,4])]));
console.log('PASS ordered fighters, stock carry, full stocks for new fighter, final result, invalid stock and fighter rejection');

for(const choices of [[],[[]],[[],[]],[[1,2,3]],[[1,2,3],[]]]){const waiting=relayState(choices,[]);assert.equal(waiting.finished,false);assert.equal(waiting.winner,null);assert.deepEqual(waiting.fighters,[null,null]);}
console.log('PASS empty, solo, and waiting-for-opponent render states');

const past=[a,b];
const draft={round:2,pair:[1,0],picks:choices,candidates:[[1,2,3,7,8],[4,5,6,9,10]]};
assert.deepEqual(selectionPools([draft],past,0),[
 {candidates:[4,5,6,9,10],picks:[4,5,6]},
 {candidates:[],picks:[1,2,3]},
]);
assert.equal(selectionPools([{...draft,round:1}],past).length,2);
assert.deepEqual(selectionPools([],past,2),[]);
console.log('PASS selection recovery, deduplication, and candidate coverage');

const rounds=[
 {round:3,pair:[2,3],winner:0},
 {round:1,pair:[0,1],winner:0},
 {round:2,pair:[1,0],winner:1},
 {round:4,pair:[2,0],winner:null},
 {round:5,pair:[2,0],winner:1},
 {round:6,pair:[0,1],winner:1},
];
const streaks=roundStreaks(rounds);
assert.deepEqual(streaks.get(2),[{member:0,outcome:'win',count:2},{member:1,outcome:'loss',count:2}]);
assert.equal(streaks.has(4),false);
assert.deepEqual(streaks.get(5),[{member:0,outcome:'win',count:3},{member:2,outcome:'loss',count:1}]);
assert.deepEqual(streaks.get(6),[{member:1,outcome:'win',count:1},{member:0,outcome:'loss',count:1}]);
assert.equal(roundStreaks(rounds.map(r=>r.round===2?{...r,winner:0}:r)).get(5)[0].count,1);
console.log('PASS round streaks count each finished round once, survive opponent changes and skip unfinished rounds');
