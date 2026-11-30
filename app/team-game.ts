import {playableFighterCount} from './fighters';
import {shuffled} from './mini-game-rules';

export type TeamMode='singles'|'doubles'|'bingo';
export const teamModes:Record<TeamMode,string>={singles:'団体戦（1on1）',doubles:'チーム対戦（2on2）',bingo:'チームビンゴ'};
export type TeamSide=0|1;
export type TeamRecord={
  id:string;winner:TeamSide;players:[number[],number[]];fighters:[number[],number[]];author:number;created:number;
};
export type TeamSession={
  id:string;mode:TeamMode;names:[string,string];target:number;phase:'setup'|'playing'|'finished';
  teams:Record<number,TeamSide>;board:number[];records:TeamRecord[];winner:TeamSide|null;
};
export type TeamGame={current:TeamSession;history:TeamSession[]};
type Member={name:string;left?:boolean};

export function newTeamGame():TeamGame{
  return {current:{id:crypto.randomUUID(),mode:'singles',names:['赤チーム','青チーム'],target:3,
    phase:'setup',teams:{},board:[],records:[],winner:null},history:[]};
}

export function bingoLines(board:number[],marked:Set<number>){
  const lines:number[][]=[];
  if(board.length!==25)return lines;
  for(let i=0;i<5;i++){
    lines.push(Array.from({length:5},(_,j)=>i*5+j));
    lines.push(Array.from({length:5},(_,j)=>j*5+i));
  }
  lines.push([0,6,12,18,24],[4,8,12,16,20]);
  return lines.filter(line=>line.every(cell=>marked.has(board[cell])));
}

export function teamProgress(game:TeamSession){
  const scores:[number,number]=[0,0];
  const marked:[Set<number>,Set<number>]=[new Set(),new Set()];
  for(const record of game.records){
    scores[record.winner]++;
    if(game.mode==='bingo')marked[record.winner].add(record.fighters[record.winner][0]);
  }
  const lines=[bingoLines(game.board,marked[0]),bingoLines(game.board,marked[1])];
  return {scores,marked,lines};
}

const validSide=(side:unknown):side is TeamSide=>side===0||side===1;
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
const present=(members:Member[],member:unknown):member is number=>typeof member==='number'&&Number.isInteger(member)&&member>=0&&!!members[member]&&!members[member].left;

export function changeTeamGame(state:TeamGame|undefined,member:number,host:boolean,body:Record<string,unknown>,members:Member[]):
  {game:TeamGame}|{error:string}{
  if(body.action==='teamCreate'){
    if(!host)return {error:'部屋主がチームの会を開けます。'};
    return state?{game:state}:{game:newTeamGame()};
  }
  if(!state||body.session!==state.current.id)return {error:'チームの状態が変わりました。最新の画面を確認してください。'};
  const game=state.current;
  const action=body.action;
  if(action==='teamNext'){
    if(!host||game.phase!=='finished')return {error:'終了後に部屋主が次の対戦を準備できます。'};
    if(state.history.length>=10)return {error:'この部屋は10回の会までです。新しい部屋を作ってください。'};
    const next=newTeamGame().current;
    next.names=game.names.slice() as [string,string];next.mode=game.mode;next.target=game.target;
    next.teams=Object.fromEntries(Object.entries(game.teams).filter(([id])=>present(members,Number(id))));
    state.history.push(game);state.current=next;
    return {game:state};
  }
  if(action==='teamSettings'){
    if(!host||game.phase!=='setup')return {error:'準備中に部屋主がルールを変更できます。'};
    if(body.mode!=='singles'&&body.mode!=='doubles'&&body.mode!=='bingo')return {error:'対戦形式を選んでください。'};
    if(!Array.isArray(body.names)||body.names.length!==2||!body.names.every(name=>typeof name==='string'&&name.trim().length>=1&&name.trim().length<=20))return {error:'チーム名は1〜20文字で入力してください。'};
    if(typeof body.target!=='number'||!Number.isInteger(body.target)||body.target<1||body.target>(body.mode==='bingo'?5:20))return {error:'勝利条件を確認してください。'};
    game.mode=body.mode;game.names=body.names.map(name=>name.trim()) as [string,string];game.target=body.target;
    return {game:state};
  }
  if(action==='teamJoin'){
    if(game.phase!=='setup')return {error:'チームは準備中に変更できます。'};
    const target=body.member??member;
    if(!present(members,target)||target!==member&&!host)return {error:'自分のチームを選んでください。部屋主は参加者を移動できます。'};
    if(body.side!==null&&!validSide(body.side))return {error:'チームか観戦を選んでください。'};
    if(body.side===null)delete game.teams[target];else game.teams[target]=body.side;
    return {game:state};
  }
  if(action==='teamShuffle'){
    if(!host||game.phase!=='setup')return {error:'準備中に部屋主がチーム分けできます。'};
    const ids=members.flatMap((person,id)=>!person.left&&(body.everyone===true||game.teams[id]!==undefined)?[id]:[]);
    game.teams=Object.fromEntries(shuffled(ids).map((id,index)=>[id,index%2 as TeamSide]));
    return {game:state};
  }
  if(action==='teamStart'){
    if(!host||game.phase!=='setup')return {error:'部屋主が準備中に開始できます。'};
    game.teams=Object.fromEntries(Object.entries(game.teams).filter(([id])=>present(members,Number(id))));
    const required=game.mode==='doubles'?2:1;
    if([0,1].some(side=>Object.values(game.teams).filter(team=>team===side).length<required))return {error:'各チームに'+required+'人以上入ってください。'};
    game.phase='playing';
    if(game.mode==='bingo')game.board=shuffled(Array.from({length:playableFighterCount},(_,id)=>id)).slice(0,25);
    return {game:state};
  }
  if(action==='teamUndo'){
    if(!host||!game.records.length||body.entryId!==game.records.at(-1)?.id)return {error:'部屋主が最後の結果を取り消せます。'};
    game.records.pop();game.phase='playing';game.winner=null;
    return {game:state};
  }
  if(action==='teamFinish'){
    if(!host||game.phase!=='playing'||body.confirmed!==true)return {error:'部屋主が終了を確認してください。'};
    game.phase='finished';game.winner=null;
    return {game:state};
  }
  if(action!=='teamRecord')return {error:'操作を確認してください。'};
  if(!validId(body.entryId))return {error:'結果を入力し直してください。'};
  const existing=game.records.find(record=>record.id===body.entryId);
  if(existing){
    return existing.author===member&&existing.winner===body.winner&&JSON.stringify(existing.players)===JSON.stringify(body.players)&&JSON.stringify(existing.fighters)===JSON.stringify(body.fighters)
      ?{game:state}:{error:'同じ記録が別の内容で送信されました。'};
  }
  if(game.phase!=='playing'||!validSide(body.winner))return {error:'対戦中に勝ったチームを選んでください。'};
  if(game.records.length>=100)return {error:'この会は100戦までです。部屋主が終了して次の会を開いてください。'};
  if(body.battle!==game.records.length+1)return {error:'次の試合に進みました。結果を確認して入力し直してください。'};
  const players=body.players,fighters=body.fighters;
  const size=game.mode==='doubles'?2:1;
  if(!Array.isArray(players)||players.length!==2||!players.every((ids,side)=>Array.isArray(ids)&&ids.length===size&&
      ids.every(id=>present(members,id)&&game.teams[id]===side))||new Set(players.flat()).size!==size*2)return {error:'各チームの対戦者を選んでください。'};
  if(!host&&!players.flat().includes(member))return {error:'この試合の対戦者か部屋主が結果を記録できます。'};
  if(!Array.isArray(fighters)||fighters.length!==2||!fighters.every(ids=>Array.isArray(ids)&&ids.length===size&&ids.every(id=>
      Number.isInteger(id)&&id>=0&&id<playableFighterCount&&(game.mode!=='bingo'||game.board.includes(id)))))return {error:'使用キャラを選んでください。ビンゴでは盤のキャラを使います。'};
  if(game.mode==='bingo'&&teamProgress(game).marked[body.winner].has(fighters[body.winner][0]))return {error:'勝ったキャラのマスは開いています。別のキャラを選んでください。'};
  game.records.push({id:body.entryId,winner:body.winner,players:players as TeamRecord['players'],fighters:fighters as TeamRecord['fighters'],author:member,created:Date.now()});
  const progress=teamProgress(game);
  if((game.mode==='bingo'?progress.lines[body.winner].length:progress.scores[body.winner])>=game.target){
    game.phase='finished';game.winner=body.winner;
  }
  return {game:state};
}
