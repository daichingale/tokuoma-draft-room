import {shuffled} from './mini-game-rules';

type Role='人狼'|'占い師'|'村人';
type Phase='lobby'|'day'|'vote'|'night'|'result';
type Message={member:number;text:string;day:number;night:boolean};
type Player={member:number;role:Role;alive:boolean;vote?:number;target?:number;reading?:{target:number;wolf:boolean;day:number}};
export type WolfGame={
  id:string;phase:Phase;day:number;deadline:number;players:Player[];messages:Message[];
  events:string[];winner?:'村人'|'人狼';
};

const duration={day:120_000,vote:45_000,night:60_000};
function enter(game:WolfGame,phase:'day'|'vote'|'night',now:number){
  game.phase=phase;
  game.deadline=now+duration[phase];
}

function finished(game:WolfGame){
  const alive=game.players.filter(player=>player.alive);
  const wolves=alive.filter(player=>player.role==='人狼').length;
  if(wolves>0&&wolves<alive.length-wolves)return false;
  game.winner=wolves===0?'村人':'人狼';
  game.phase='result';
  game.deadline=0;
  return true;
}

function tally(targets:number[]){
  const counts=new Map<number,number>();
  for(const target of targets)counts.set(target,(counts.get(target)??0)+1);
  const highest=Math.max(...counts.values());
  return [...counts].filter(([,count])=>count===highest).map(([target])=>target);
}

export function wolfDeparture(game:WolfGame|undefined,member:number,name:string){
  const player=game?.players.find(item=>item.member===member);
  if(!game||!player||game.phase==='result')return;
  if(game.phase==='lobby'){game.players=game.players.filter(item=>item!==player);return;}
  if(!player.alive)return;
  player.alive=false;
  game.events.push(name+'さんが退室しました。');
  finished(game);
}

export function wolfAction(game:WolfGame|undefined,member:number,host:boolean,body:Record<string,unknown>,name:(id:number)=>string,now=Date.now()):
  {game:WolfGame|null}|{error:string}{
  const action=body.action;
  if(action==='wolfCreate'){
    if(!host)return {error:'村を開けるのは部屋主です。'};
    if(game&&game.phase!=='result')return {error:'進行中の村があります。'};
    return {game:{id:crypto.randomUUID(),phase:'lobby',day:0,deadline:0,players:[],messages:[],events:[]}};
  }
  if(!game||body.gameId!==game.id)return {error:'村の状態が変わりました。'};
  const me=game.players.find(player=>player.member===member);
  if(action==='wolfClose')return host?{game:null}:{error:'村を閉じられるのは部屋主です。'};
  if(action==='wolfJoin'&&game.phase==='lobby'){
    if(!me&&game.players.length>=10)return {error:'村は10人で満員です。'};
    if(!me)game.players.push({member,role:'村人',alive:true});
    return {game};
  }
  if(action==='wolfLeave'&&game.phase==='lobby'){
    game.players=game.players.filter(player=>player.member!==member);
    return {game};
  }
  if(action==='wolfStart'&&game.phase==='lobby'){
    if(!host||game.players.length<4)return {error:'4人以上が参加すると部屋主が開始できます。'};
    const deck:Role[]=['人狼','占い師'];
    if(game.players.length>=7)deck.push('人狼');
    const roles=shuffled([...deck,...Array<Role>(game.players.length-deck.length).fill('村人')]);
    game.players.forEach((player,index)=>{player.role=roles[index];});
    game.day=1;
    enter(game,'day',now);
    return {game};
  }
  if(game.phase==='lobby'||game.phase==='result')return {error:'今はこの操作を行えません。'};
  if(body.phase!==game.phase||body.day!==game.day)return {error:'次のフェーズに切り替わりました。'};
  const alive=game.players.filter(player=>player.alive);
  if(action==='wolfChat'){
    const text=typeof body.text==='string'?body.text.trim():'';
    if(now>=game.deadline||!me?.alive||(game.phase!=='day'&&(game.phase!=='night'||me.role!=='人狼')))return {error:'今は発言できません。'};
    if(!text||text.length>180)return {error:'1〜180文字で入力してください。'};
    game.messages=[...game.messages,{member,text,day:game.day,night:game.phase==='night'}].slice(-100);
    return {game};
  }

  if(action==='wolfPick'){
    if(!me?.alive||now>=game.deadline)return {error:'受付を締め切りました。'};
    const target=alive.find(player=>player.member===body.target&&player.member!==member);
    if(!target)return {error:'生存中の相手を選んでください。'};
    if(game.phase==='vote'&&me.vote===undefined)me.vote=target.member;
    else if(game.phase==='night'&&me.target===undefined&&me.role!=='村人'&&
      (me.role!=='人狼'||target.role!=='人狼'))me.target=target.member;
    else return {error:'選択を受け付けられません。'};
  }else if(action==='wolfAdvance'){
    if(game.phase==='day'){
      if(!host&&now<game.deadline)return {error:'話し合いの時間が残っています。'};
      enter(game,'vote',now);
      return {game};
    }
    if(now<game.deadline)return {error:'受付中です。'};
  }else return {error:'操作を確認してください。'};

  const eligible=alive.filter(player=>game.phase==='vote'||player.role!=='村人');
  const field=game.phase==='vote'?'vote':'target';
  if(now<game.deadline&&eligible.some(player=>player[field]===undefined))return {game};

  const livingTargets=(actors:Player[])=>actors.flatMap(player=>{
    const target=player[field];
    return target!==undefined&&alive.some(item=>item.member===target)?[target]:[];
  });
  if(game.phase==='vote'){
    const leaders=tally(livingTargets(alive));
    if(leaders.length===1){
      alive.find(player=>player.member===leaders[0])!.alive=false;
      game.events.push('第'+game.day+'日：'+name(leaders[0])+'さんが投票で追放されました。');
    }else game.events.push('第'+game.day+'日：最多票が同数か投票なしのため、追放なし。');
    for(const player of game.players)delete player.vote;
    if(!finished(game))enter(game,'night',now);
  }else{
    const leaders=tally(livingTargets(alive.filter(player=>player.role==='人狼')));
    const attacked=leaders[0];
    if(attacked!==undefined){
      alive.find(player=>player.member===attacked)!.alive=false;
      game.events.push('第'+game.day+'夜：'+name(attacked)+'さんが人狼に襲われました。');
    }else game.events.push('第'+game.day+'夜：襲撃はありませんでした。');
    for(const player of alive){
      const target=game.players.find(other=>other.member===player.target);
      if(player.role==='占い師'&&target)player.reading={target:target.member,wolf:target.role==='人狼',day:game.day};
    }
    for(const player of game.players)delete player.target;
    if(!finished(game)){game.day++;enter(game,'day',now);}
  }
  return {game};
}

export function wolfView(game:WolfGame|undefined,member:number){
  if(!game)return null;
  const me=game.players.find(player=>player.member===member);
  const isWolf=me?.role==='人狼';
  const revealed=game.phase==='result';
  return {
    id:game.id,phase:game.phase,day:game.day,deadline:game.deadline,events:game.events,winner:game.winner,
    messages:game.messages.filter(message=>!message.night||revealed||isWolf),
    players:game.players.map(({member:player,alive,role})=>({member:player,alive,
      role:game.phase!=='lobby'&&(revealed||player===member||(isWolf&&role==='人狼'))?role:undefined})),
    self:me&&game.phase!=='lobby'?{alive:me.alive,role:me.role,reading:me.reading,picked:game.phase==='vote'?me.vote!==undefined:me.target!==undefined}:null,
    submitted:game.phase==='vote'?game.players.filter(player=>player.alive&&player.vote!==undefined).length:undefined,
  };
}
export type WolfView=NonNullable<ReturnType<typeof wolfView>>;
