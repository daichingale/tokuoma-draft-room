import {updateGameRoomDetails,type GameRoomDetails} from '../../game-room-code';
import {env} from 'cloudflare:workers';
import {applauseMessages} from '../../gacha-catalog';
import {entranceEvents,equippedReward,ownedQuote} from '../gacha/store';
import {reactions,readQuotes} from '../../reactions';
import {avatarLook,readAvatarLook,type AvatarLook} from '../../avatar-style';

import {isOmayowaMainFighter} from '../../omayowa/main-fighters';

type Member={token:string;name:string;look?:AvatarLook;mainFighters?:number[];pointName?:string;lastReaction?:number};
type Lobby=GameRoomDetails & {entrances?:Awaited<ReturnType<typeof entranceEvents>>;archiveOf?:string;archives?:{id:string;day:string}[];quotes?:string[];reactions?:{id:string;text:string;createdAt:number;player:string;style?:string;quote?:boolean}[];announcement?:{text:string;visible:boolean};members:Member[];seats:string[];queue:string[];titles:Record<string,string>};
export type OmayowaBoardRow={name:string;owner:string;lobby:string};
const empty:Lobby={members:[],seats:[],queue:[],titles:{}};
export function readLobby(value:string):Lobby {
  return {...empty,...JSON.parse(value)};
}
export function lobbyView(lobby:Lobby,token:string|null){
  return {
    titles:lobby.titles,
    myName:lobby.members.find(member=>member.token===token)?.name??null,
    pointNames:Object.fromEntries(lobby.members.map(member=>[member.name,member.pointName??member.name])),
    myPointName:lobby.members.find(member=>member.token===token)?.pointName??'',
    mains:Object.fromEntries(lobby.members.map(member=>[member.name,member.mainFighters?.filter(isOmayowaMainFighter)??[]])),
    myMains:lobby.members.find(member=>member.token===token)?.mainFighters?.filter(isOmayowaMainFighter)??[],
    looks:Object.fromEntries(lobby.members.map(member=>[member.name,avatarLook(member.look??{})])),
    myLook:avatarLook(lobby.members.find(member=>member.token===token)?.look??{}),
    joined:lobby.members.some(member=>member.token===token),
    queuePosition:token?lobby.queue.indexOf(token)+1:0,
    seats:lobby.seats.map(seat=>lobby.members.find(member=>member.token===seat)!.name),
    queue:lobby.queue.map(seat=>lobby.members.find(member=>member.token===seat)!.name),
    spectators:lobby.members.filter(member=>!lobby.seats.includes(member.token)&&!lobby.queue.includes(member.token)).map(member=>member.name),
    seat:token&&lobby.seats.includes(token)?'play':token&&lobby.queue.includes(token)?'queue':'watch',
  };
}

export async function changeLobby(id:string,token:string,body:Record<string,unknown>,lookup:(id:string)=>Promise<OmayowaBoardRow|null>){
  for(let attempt=0;attempt<8;attempt++){
    const board=await lookup(id);
    if(!board)return {status:404,error:'番付が見つかりません。'};
    const lobby=readLobby(board.lobby);
    if(lobby.archiveOf)return {status:403,error:'保存済みの番付は閲覧専用です。'};
    const member=lobby.members.find(person=>person.token===token);
    const seatedBefore=new Set(lobby.seats);
    const seated=seatedBefore.has(token);
    const queued=lobby.queue.includes(token);
    if(body.action==='join'){
      if(member)return {status:200};
      const name=typeof body.player==='string'?body.player.trim():'';
      if(!name||name.length>20)return {status:400,error:'名前を1〜20文字で入力してください。'};
      if(lobby.members.some(person=>person.name===name))return {status:409,error:'同じ名前の人が入室しています。別の名前を入力してください。'};
      if(lobby.members.length>=16)return {status:409,error:'部屋は満員です。'};
      if(body.seat!=='play'&&body.seat!=='watch')return {status:400,error:'入室する席を選んでください。'};
      lobby.members.push({token,name});
    }else if(body.action==='transferHost'||body.action==='setAnnouncement'||body.action==='setQuotes'||body.action==='setGameRoomCode'){
      if(board.owner!==token)return {status:403,error:'部屋主のみ変更できます。'};
      if(body.action==='transferHost'){
        const target=lobby.members.find(person=>person.name===body.target);
        if(!target||target.token===token)return {status:400,error:'入室中の人を選んでください。'};
        const changed=await env.DB!.prepare('UPDATE omayowa_boards SET owner=? WHERE id=? AND owner=? AND lobby=?')
          .bind(target.token,id,token,board.lobby).run();
        if(changed.meta.changes)return {status:200};
        continue;
      }
      if(body.action==='setQuotes'){
        const quotes=readQuotes(body.text);
        if(!quotes)return {status:400,error:'語録は最大30件、1件40文字までです。'};
        lobby.quotes=quotes;
      }else if(body.action==='setGameRoomCode'){
        const error=updateGameRoomDetails(lobby,body.code,body.pass);
        if(error)return {status:400,error};
      }else{
        if(typeof body.text!=='string'||body.text.trim().length>160||typeof body.visible!=='boolean'){
          return {status:400,error:'お知らせは160文字以内で入力してください。'};
        }
        lobby.announcement={text:body.text.trim(),visible:body.visible&&!!body.text.trim()};
      }
    }else if(body.action==='setTitle'){
      if(board.owner!==token)return {status:403,error:'称号を編集できるのは部屋主です。'};
      const {player,title}=body;
      if(typeof player!=='string'||!lobby.members.some(person=>person.name===player)||typeof title!=='string'||title.trim().length>24){
        return {status:400,error:'入室中の人を選び、称号は24文字以内で入力してください。'};
      }
      if(title.trim())lobby.titles={...lobby.titles,[player]:title.trim()};
      else delete lobby.titles[player];
    }else if(!member){
      return {status:403,error:'先に部屋に入室してください。'};
    }else if(body.action==='seat'){
      if(body.seat!=='play'&&body.seat!=='watch'&&body.seat!=='queue'){
        return {status:400,error:'移動する席を選んでください。'};
      }
    }
    if(body.action==='reaction'&&member){
      const {entry,text}=body;
      const quote=body.card===undefined?null:await ownedQuote(token,body.card);
      if(typeof entry!=='string'||!/^[a-f0-9-]{36}$/i.test(entry)||typeof text!=='string'||(body.card!==undefined?quote?.text!==text:!reactions.has(text)&&!lobby.quotes?.includes(text))){
        return {status:400,error:'定型リアクションを選んでください。'};
      }
      if(lobby.reactions?.some(reaction=>reaction.id===entry))return {status:200};
      const now=Date.now();
      if(now-(member.lastReaction??0)<2000)return {status:429,error:'少し待ってからリアクションを送ってください。'};
      member.lastReaction=now;
      const style=applauseMessages.has(text)?(await equippedReward(token,'applause'))?.id:undefined;
      lobby.reactions=[...(lobby.reactions??[]),{id:entry,text,createdAt:now,player:member.name,style,quote:quote?true:undefined}].slice(-30);
    }
    if(body.action==='setAvatarLook'&&member){
      const look=readAvatarLook(body.look);
      if(!look)return {status:400,error:'着せ替えの設定を確認してください。'};
      member.look=look;
    }
    if(body.action==='setPointName'&&member){
      if(typeof body.pointName!=='string'||body.pointName.trim().length>12){
        return {status:400,error:'略称は12文字以内で入力してください。'};
      }
      const name=body.pointName.trim();
      if(name)member.pointName=name;else delete member.pointName;
    }
    if(body.action==='setMainFighter'&&member){
      const {fighter,enabled}=body;
      if(!isOmayowaMainFighter(fighter)||typeof enabled!=='boolean'){
        return {status:400,error:'メインキャラを確認してください。'};
      }
      const mains=new Set(member.mainFighters);
      if(enabled)mains.add(fighter);else mains.delete(fighter);
      member.mainFighters=[...mains];
    }
    if((body.action==='join'||body.action==='seat')&&body.seat==='play'&&!seated){
      if(lobby.seats.length<2){
        if(queued)lobby.queue=lobby.queue.filter(person=>person!==token);
        lobby.seats.push(token);
      }else if(!queued)lobby.queue.push(token);
    }
    const toQueue=body.action==='seat'&&body.seat==='queue';
    const leavingSeat=body.action==='leave'||(body.action==='seat'&&body.seat==='watch')||(seated&&toQueue);
    if(leavingSeat){
      lobby.seats=lobby.seats.filter(person=>person!==token);
      lobby.queue=lobby.queue.filter(person=>person!==token);
      if(body.action==='leave')lobby.members=lobby.members.filter(person=>person.token!==token);
      const next=seated&&lobby.seats.length<2?lobby.queue.shift():undefined;
      if(next)lobby.seats.push(next);
    }
    if(toQueue&&!queued)lobby.queue.push(token);
    const newcomers=lobby.members.filter(person=>lobby.seats.includes(person.token)&&!seatedBefore.has(person.token));
    if(newcomers.length){
      const entrances=await entranceEvents(newcomers);
      if(entrances.length)lobby.entrances=[...(lobby.entrances??[]),...entrances].slice(-12);
    }
    const updated=await env.DB!.prepare(
      'UPDATE omayowa_boards SET lobby=? WHERE id=? AND lobby=? AND (?=0 OR owner=?) AND (?=0 OR NOT EXISTS (SELECT 1 FROM omayowa_matches WHERE board_id=? AND winner IS NULL AND cancelled=0))'
    ).bind(JSON.stringify(lobby),id,board.lobby,body.action==='setAnnouncement'||body.action==='setTitle'||body.action==='setQuotes'||body.action==='setGameRoomCode'?1:0,token,seated&&leavingSeat?1:0,id).run();
    if(updated.meta.changes)return {status:200};
    if(seated&&leavingSeat&&await env.DB!.prepare('SELECT 1 FROM omayowa_matches WHERE board_id=? AND winner IS NULL AND cancelled=0').bind(id).first()){
      return {status:409,error:'対戦結果を記録するか、対戦を取り消してから席を移動してください。'};
    }
  }
  return {status:409,error:'席が変更されました。もう一度お試しください。'};
}
