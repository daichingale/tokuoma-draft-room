import {allInEvent,allInLossFactor,allInLossesRequired,allInMask,allInNewRules,allInSeat,allInStatus} from '../../omayowa/all-in';
import {advantagedSeat,doubleChance,eventLossMultiplier,handicapEvent,scoringStocks} from '../../omayowa/match-events';
import {env} from 'cloudflare:workers';
import {lossMultiplier,matchLossFlags,startingLossPoints,pointBalances,pointValue,storedPoints,visiblePoints,type Points} from '../../omayowa/points';
import {beginBump,closeDay,dayOpen,finalizeDay,restartDay,inviteBump,answerBump,type BumpInvite} from './finals';
import {isOmayowaMainFighter} from '../../omayowa/main-fighters';
import {entranceEvents} from '../gacha/store';
import {lossCounters} from './streaks';
import {changeLobby,lobbyView,readLobby,type OmayowaBoardRow} from './lobby';

const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const isId=(value:unknown):value is string=>typeof value==='string'&&uuid.test(value);
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status:number)=>json({error},status);
const trim=(value:unknown)=>typeof value==='string'?value.trim():'';
function isDay(day:unknown):day is string {
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const date=new Date(day+'T00:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().startsWith(day+'T');
}
type Match={id:string;day:string;first:string;second:string;winner:0|1|null;stocks:number|null;heldAfter:Points|null;lossFlags:number;eventFlags:number;kind:'regular'|'bump'};
const matchFields='id,day,first,second,winner,stocks,kind,created,event_flags AS eventFlags';
const allInOpen=(boardId='?',day='?')=>`NOT EXISTS (SELECT 1 FROM omayowa_matches WHERE board_id=${boardId} AND day=${day} AND winner IS NULL AND cancelled=0 AND event_flags & ${allInMask} <> 0)`;
const mutableEntry=`id NOT LIKE 'all-in:%' AND NOT EXISTS (
  SELECT 1 FROM omayowa_matches m WHERE m.board_id=e.board_id AND m.day=e.day AND m.cancelled=0 AND m.winner IS NOT NULL
  AND e.created<=m.created AND ((m.event_flags & ${allInEvent(0)} <> 0 AND m.first=e.player) OR (m.event_flags & ${allInEvent(1)} <> 0 AND m.second=e.player))
)`;
const lookup=(id:string)=>env.DB!.prepare('SELECT name,owner,lobby FROM omayowa_boards WHERE id=?').bind(id).first<OmayowaBoardRow>();

export async function GET(req:Request) {
  const query=new URL(req.url).searchParams;
  const id=query.get('id'),day=query.get('day');
  if(!isId(id)||!isDay(day))return fail('番付URLと日付を確認してください。',400);
  try {
    const board=await lookup(id);
    if(!board)return fail('番付が見つかりません。',404);
    const [entries,active,history,finals]=await env.DB!.batch([
      env.DB!.prepare('SELECT id,player,source,points,note,created,main_fighter AS mainFighter FROM omayowa_entries WHERE board_id=? AND day=? AND voided=0 ORDER BY created DESC,id DESC').bind(id,day),
      env.DB!.prepare(`SELECT ${matchFields} FROM omayowa_matches WHERE board_id=? AND winner IS NULL AND cancelled=0`).bind(id),
      env.DB!.prepare(`SELECT ${matchFields},held_after AS heldAfter,loss_flags AS lossFlags,next_opponent AS nextOpponent FROM omayowa_matches WHERE board_id=? AND day=? AND winner IS NOT NULL AND cancelled=0 ORDER BY created DESC,rowid DESC`).bind(id,day),
      env.DB!.prepare('SELECT phase,chicken,stake,invite,close_id AS closeId FROM omayowa_finals WHERE board_id=? AND day=?').bind(id,day),
    ]);
    const token=req.headers.get('X-Player-Token');
    const lobby=readLobby(board.lobby);
    const row=finals.results[0] as {phase:string;chicken:string|null;stake:Points|null;invite:string|null;closeId:string}|undefined;
    const joined=lobby.members.some(member=>member.token===token);
    const invite=row?.invite?JSON.parse(String(row.invite)) as BumpInvite:null;
    const final=row?{closeId:row.closeId,phase:row.phase,chicken:row.chicken,stake:row.stake===null?null:visiblePoints(row.stake),
      invite:invite&&(joined||board.owner===token)?{id:invite.id,target:invite.target,canAnswer:token===invite.token,
        available:lobby.members.some(member=>member.token===invite.token)}:null}:null;
    const matches=history.results as Match[];
    const counters=final?[]:[...lossCounters(matches.filter(match=>match.kind==='regular'))].filter(([,counter])=>counter.heldAfter!==null||counter.count>=2).map(([player,{count,heldAfter}])=>({player,count,points:visiblePoints(heldAfter??count)}));
    return json({name:board.name,archiveOf:lobby.archiveOf??null,archives:lobby.archives??[],hostName:lobby.members.find(member=>member.token===board.owner)?.name??null,counters,final,editable:!lobby.archiveOf&&board.owner===token,
      gameRoomCode:joined||board.owner===token?lobby.gameRoomCode??'':'',
      gameRoomPass:joined||board.owner===token?lobby.gameRoomPass??'':'',
      announcement:board.owner===token||lobby.announcement?.visible?lobby.announcement??null:null,
      reactions:joined?lobby.reactions??[]:[],entrances:joined?lobby.entrances??[]:[],quotes:joined||board.owner===token?lobby.quotes??[]:[],
      lobby:lobbyView(lobby,token),entries:(entries.results as {points:Points}[]).map(entry=>({...entry,points:visiblePoints(entry.points)})),
      activeMatch:active.results[0]??null,matches:matches.map(match=>({...match,heldAfter:match.heldAfter===null?null:visiblePoints(match.heldAfter)}))});
  }catch{
    return fail('番付を読み込めませんでした。',500);
  }
}

export async function POST(req:Request) {
  const origin=req.headers.get('origin');
  if(origin&&origin!==new URL(req.url).origin)return fail('アクセスを確認してください。',403);
  const token=req.headers.get('X-Player-Token');
  if(!isId(token))return fail('ブラウザで開き直してください。',400);
  try {
    const payload=await req.json();
    if(!payload||typeof payload!=='object'||Array.isArray(payload))return fail('入力を確認してください。',400);
    const body=payload as Record<string,unknown>;
    if(body.action==='create'){
      const name=trim(body.name);
      if(!name||name.length>40)return fail('番付名を1〜40文字で入力してください。',400);
      const player=trim(body.player);
      if(player.length>20)return fail('名前を1〜20文字で入力してください。',400);
      const id=crypto.randomUUID();
      const lobby=player?{members:[{token,name:player}],seats:[token],queue:[],entrances:await entranceEvents([{token,name:player}])}:{};
      await env.DB!.prepare('INSERT INTO omayowa_boards (id,name,owner,lobby) VALUES (?,?,?,?)').bind(id,name,token,JSON.stringify(lobby)).run();
      return json({id});
    }
    if(!isId(body.id))return fail('番付を確認してください。',400);
    if(body.action==='join'||body.action==='seat'||body.action==='leave'||body.action==='setAvatarLook'||body.action==='setMainFighter'||body.action==='setPointName'||body.action==='setTitle'||body.action==='transferHost'||body.action==='setAnnouncement'||body.action==='reaction'||body.action==='setQuotes'||body.action==='setGameRoomCode'){
      const result=await changeLobby(body.id,token,body,lookup);
      return result.status===200?json({ok:true}):fail(result.error??'席を変更できませんでした。',result.status);
    }
    const entry=body.entry;
    const storedAutoEntry=(body.action==='edit'||body.action==='undo')&&typeof entry==='string'&&entry.startsWith('match:')&&isId(entry.slice(6));
    if(!isId(entry)&&!storedAutoEntry)return fail('記録を確認してください。',400);
    const board=await lookup(body.id);
    if(!board)return fail('番付が見つかりません。',404);
    const lobby=readLobby(board.lobby);
    if(lobby.archiveOf)return fail('保存済みの番付は閲覧専用です。',403);
    const owner=board.owner===token;
    const seats=lobbyView(lobby,token).seats;
    if(body.action==='closeDay'||body.action==='beginBump'||body.action==='finalizeDay'||body.action==='restartDay'){
      if(!owner)return fail('本日の締めとBUMPの進行は部屋主が操作できます。',403);
      if(!isDay(body.day)||!isId(entry))return fail('集計日を確認してください。',400);
      if(body.action==='restartDay'){
        if(!isId(body.closeId))return fail('締めた番付を確認してください。',400);
        return await restartDay(body.id,body.day,body.closeId)?json({ok:true}):fail('最終リザルトを確定してから、もう一度お試しください。',409);
      }
      if(body.action==='closeDay'){
        const ok=await closeDay(body.id,body.day,entry,lobbyView(lobby,token).pointNames);
        return ok?json({ok:true}):fail('進行中の対戦を終えてから締めてください。',409);
      }
      if(body.action==='finalizeDay'){
        return await finalizeDay(body.id,body.day)?json({ok:true}):fail('先に本日分を締め、進行中の対戦を終えてください。',409);
      }
      const player=body.chicken;
      if(typeof player!=='string'||!lobby.members.some(member=>member.name===player))return fail('入室中の人から選んでください。',400);
      return await beginBump(body.id,body.day,player)?json({ok:true}):fail('対象者やBUMPの状態を確認してください。',409);
    }
    if(body.action==='inviteBump'||body.action==='answerBump'){
      if(!isDay(body.day))return fail('集計日を確認してください。',400);
      const member=lobby.members.find(person=>person.token===token);
      const phase=await env.DB!.prepare("SELECT chicken FROM omayowa_finals WHERE board_id=? AND day=? AND phase='bump'")
        .bind(body.id,body.day).first<{chicken:string}>();
      if(!phase)return fail('BUMPの進行を確認してください。',409);
      const canInvite=owner||member?.name===phase.chicken;
      if(body.action==='inviteBump'){
        if(!canInvite)return fail('BUMPの挑戦者か部屋主が送れます。',403);
        const target=lobby.members.find(person=>person.name===body.target);
        if(!target||target.name===phase.chicken)return fail('対戦相手を選んでください。',400);
        return await inviteBump(body.id,body.day,{id:entry,target:target.name,token:target.token},board.lobby)
          ?json({ok:true}):fail('すでに挑戦状が届いているか対戦中です。',409);
      }
      const decision=body.decision;
      if(decision!=='accept'&&decision!=='decline'&&decision!=='cancel')return fail('返答を選んでください。',400);
      if(decision==='cancel'?!canInvite:!member)return fail('挑戦状を操作できません。',403);
      return await answerBump(body.id,body.day,entry,token,decision,board.lobby)
        ?json({ok:true}):fail('挑戦状が変更されたか、自分宛てではありません。',409);
    }
    const matchAction=body.action==='startMatch'||body.action==='finishMatch'||body.action==='cancelMatch';
    const allowed=matchAction?lobby.seats.includes(token):lobby.members.some(member=>member.token===token);
    if(!owner&&!allowed){
      const member=lobby.members.find(member=>member.token===token);
      if(body.action==='finishMatch'&&member){
        const saved=await env.DB!.prepare(
          "SELECT winner,stocks,loss_flags AS lossFlags FROM omayowa_matches WHERE id=? AND board_id=? AND kind='regular' AND cancelled=0 AND (first=? OR second=?)"
        ).bind(entry,body.id,member.name,member.name).first<Match>();
        if(saved?.winner!=null&&saved.winner===body.winner&&saved.stocks===body.stocks&&saved.lossFlags===matchLossFlags(body.loserNess===true,body.jv3===true,body.loserMain===true))return json({ok:true});
      }
      return fail(matchAction?'対戦席の人か部屋主が記録できます。':'入室するとポイントを編集できます。',403);
    }
    if(body.action==='startMatch'){
      const first=trim(body.first),second=trim(body.second);
      if(!isDay(body.day)||!first||!second||first===second||first.length>20||second.length>20){
        return fail('対戦する2人を別々の名前で入力してください。',400);
      }
      if(lobby.members.length&&(seats.length!==2||seats[0]!==first||seats[1]!==second)){
        return fail('対戦席の組み合わせが変わりました。2人の名前を確認してください。',409);
      }
      const allIn=body.allIn===true;
      const mySeat=lobby.members.find(member=>member.token===token)?.name;
      const challengeSeat=allIn?(mySeat===first?0:mySeat===second?1:null):null;
      if(allIn&&challengeSeat===null)return fail('全賭けは対戦席の本人が申し込めます。',403);
      const existing=await env.DB!.prepare(`SELECT ${matchFields} FROM omayowa_matches WHERE id=? AND board_id=?`)
        .bind(entry,body.id).first<Match>();
      if(existing)return existing.day===body.day&&existing.first===first&&existing.second===second&&allInSeat(existing.eventFlags)===challengeSeat
        ?json({ok:true}):fail('対戦の申込みを確認してください。',409);
      const completedForPair=`board_id=? AND day=? AND kind='regular' AND winner IS NOT NULL AND cancelled=0
        AND (first IN (?,?) OR second IN (?,?))`;
      const pairArgs=[body.id,body.day,first,second,first,second];
      const past=await env.DB!.prepare(`
        SELECT rowid AS sequence,first,second,winner,held_after AS heldAfter,event_flags AS eventFlags FROM omayowa_matches WHERE ${completedForPair} ORDER BY rowid DESC
      `).bind(...pairArgs).all<Match&{sequence:number}>();
      const counters=lossCounters(past.results);
      const eligible=[...counters].find(([name,counter])=>(name===first||name===second)&&counter.count===10);
      const handicap=eligible?handicapEvent(eligible[0]===first?0:1):0;
      const balanceSnapshot=`SELECT json_group_array(json_array(source,points)) AS balances FROM (
        SELECT source,points FROM omayowa_entries WHERE board_id=? AND day=? AND player=? AND voided=0 ORDER BY rowid
      )`;
      let snapshot:string|null=null;
      if(challengeSeat!==null){
        const challenger=challengeSeat===0?first:second;
        const status=allInStatus(past.results,challenger);
        if(status.used||status.losses<allInLossesRequired)return fail(`全賭けは${allInLossesRequired}連敗以上で、番付1回につき1度使えます。`,409);
        snapshot=await env.DB!.prepare(balanceSnapshot).bind(body.id,body.day,challenger).first<string>('balances');
        const balances=pointBalances((JSON.parse(snapshot??'[]') as [string,Points][]).map(([source,points])=>({source,points})));
        const held=counters.get(challenger);
        if((!balances.length&&!held)||balances.some(([,points])=>points<BigInt(0)))return fail('全賭けに使える持ち点がありません。',409);
      }
      const random=Math.random()<0.08?doubleChance:0;
      const inserted=await env.DB!.prepare(`
        INSERT INTO omayowa_matches (id,board_id,day,first,second,created,event_flags)
        SELECT ?,?,?,?,?,?,? | COALESCE((
          SELECT CASE WHEN cancelled=1 THEN event_flags & 1 END FROM omayowa_matches
          WHERE board_id=? AND day=? AND kind='regular' AND ((first=? AND second=?) OR (first=? AND second=?))
          ORDER BY rowid DESC LIMIT 1
        ),?) FROM omayowa_boards
        WHERE id=? AND lobby=? AND ${dayOpen}
          AND NOT EXISTS (SELECT 1 FROM omayowa_matches WHERE ${completedForPair} AND rowid>?)
          AND (? IS NULL OR (?)=(${balanceSnapshot}))
        ON CONFLICT DO NOTHING
      `).bind(body.entry,body.id,body.day,first,second,Date.now(),handicap|(challengeSeat===null?0:allInEvent(challengeSeat)|allInNewRules),
        body.id,body.day,first,second,second,first,random,body.id,board.lobby,body.id,body.day,...pairArgs,past.results[0]?.sequence??0,snapshot,snapshot,body.id,body.day,mySeat??null).run();
      if(inserted.meta.changes)return json({ok:true});
      const prior=await env.DB!.prepare('SELECT day,first,second,event_flags AS eventFlags FROM omayowa_matches WHERE id=? AND board_id=?').bind(body.entry,body.id).first<Match>();
      return prior?.day===body.day&&prior?.first===first&&prior?.second===second&&allInSeat(prior.eventFlags)===challengeSeat
        ?json({ok:true}):fail('対戦が進行中か、席が変更されました。最新の状態を確認してください。',409);
    }
    if(body.action==='finishMatch'){
      const {winner,stocks,loserNess=false,jv3=false,loserMain=false}=body;
      if((winner!==0&&winner!==1)||(stocks!==null&&(stocks!==1&&stocks!==2&&stocks!==3))){
        return fail('勝った人と残りストックを確認してください。',400);
      }
      if(typeof loserNess!=='boolean'||typeof jv3!=='boolean'||(jv3&&stocks!==3)){
        return fail('JV3は残り3ストックのときに記録できます。',400);
      }
      if(typeof loserMain!=='boolean')return fail('負けた側のメインキャラを確認してください。',400);
      const flags=matchLossFlags(loserNess,jv3,loserMain);
      const multiplier=BigInt(lossMultiplier(stocks,flags));
      const allowedMatch='id=? AND board_id=? AND winner IS NULL AND cancelled=0 AND (?=1 OR (first=? AND second=?))';
      const matchArgs=[entry,body.id,owner?1:0,seats[0]??null,seats[1]??null];
      const active=await env.DB!.prepare(`SELECT ${matchFields} FROM omayowa_matches WHERE ${allowedMatch}`).bind(...matchArgs).first<Match>();
      if(active&&loserMain&&!lobby.members.find(member=>member.name===(winner===0?active.second:active.first))?.mainFighters?.some(isOmayowaMainFighter)){
        return fail('負けた側のメインキャラを事前に登録してください。',400);
      }
      const ticketProgress=active?env.DB!.prepare(`
        INSERT OR IGNORE INTO gacha_participation(player,mode,event)
        SELECT json_extract(member.value,'$.token'),'ranking',?
        FROM omayowa_boards board,json_each(board.lobby,'$.members') member
        WHERE board.id=? AND json_extract(member.value,'$.name') IN (?,?)
          AND (?=1 OR json_extract(member.value,'$.token') IN (SELECT value FROM json_each(board.lobby,'$.seats')))
          AND EXISTS (SELECT 1 FROM omayowa_matches WHERE ${allowedMatch})
      `).bind(entry,body.id,active.first,active.second,active.kind==='bump'?1:0,...matchArgs):null;
      if(active?.kind==='bump'){
        if(!owner)return fail('BUMPの結果は部屋主が記録できます。',403);
        const finish=env.DB!.prepare(`UPDATE omayowa_matches SET winner=?,stocks=?,loss_flags=? WHERE ${allowedMatch}`)
          .bind(winner,stocks,flags,...matchArgs);
        if(winner===0){
          const entries=await env.DB!.prepare(`
            SELECT source,points FROM omayowa_entries
            WHERE board_id=? AND day=? AND player=? AND voided=0 ORDER BY source
          `).bind(body.id,active.day,active.first).all<{source:string;points:Points}>();
          const awards=JSON.stringify(pointBalances(entries.results).map(([source,points])=>[source,storedPoints(points*multiplier)]));
          const award=env.DB!.prepare(`
            INSERT INTO omayowa_entries (id,board_id,day,player,source,points,note,created)
            SELECT ?||':'||p.key,m.board_id,m.day,m.second,json_extract(p.value,'$[0]'),
              json_extract(p.value,'$[1]'),'BUMP OF CHICKEN',?
            FROM omayowa_matches m,(SELECT key,value FROM json_each(?)) p WHERE ${allowedMatch}
          `).bind('match:'+entry,Date.now(),awards,...matchArgs);
          const [, ,saved]=await env.DB!.batch([ticketProgress!,award,finish]);
          if(saved.meta.changes)return json({ok:true});
        }else if((await env.DB!.batch([ticketProgress!,finish]))[1].meta.changes)return json({ok:true});
      }else if(active){
        const advantaged=advantagedSeat(active.eventFlags);
        if(advantaged!==null&&(jv3||(stocks===3&&winner!==advantaged))){
          return fail('1ストハンデ戦ではJV3を記録できません。2ストック開始の勝者は残り2以下を選んでください。',400);
        }
        const eventFactor=eventLossMultiplier(active.eventFlags,winner);
        const normalStocks=scoringStocks(active.eventFlags,stocks);
        const regularMultiplier=BigInt(lossMultiplier(normalStocks,flags))*BigInt(eventFactor);
        const winningPlayer=winner===0?active.first:active.second;
        const losingPlayer=winner===0?active.second:active.first;
        const past=await env.DB!.prepare(
          "SELECT first,second,winner,held_after AS heldAfter FROM omayowa_matches WHERE board_id=? AND day=? AND kind='regular' AND winner IS NOT NULL AND cancelled=0 AND (first IN (?,?) OR second IN (?,?)) AND rowid<(SELECT rowid FROM omayowa_matches WHERE id=?) ORDER BY created DESC,rowid DESC"
        ).bind(body.id,active.day,winningPlayer,losingPlayer,winningPlayer,losingPlayer,entry).all<Match>();
        const counters=lossCounters(past.results);
        const winnerCounter=counters.get(winningPlayer);
        const loserCounter=counters.get(losingPlayer);
        const count=winnerCounter?.count??0;
        const challengeSeat=allInSeat(active.eventFlags);
        const challengeLost=challengeSeat!==null&&winner!==challengeSeat;
        const heldFactor=challengeLost&&(active.eventFlags&allInNewRules)?BigInt(allInLossFactor(active.eventFlags)):BigInt(1);
        const initialPoints=startingLossPoints(normalStocks,flags,eventFactor);
        const heldAfter=loserCounter
          ?storedPoints((pointValue(loserCounter.heldAfter??loserCounter.count)*heldFactor+BigInt(1))*regularMultiplier)
          :initialPoints||null;
        const winnerHeld=winnerCounter?.heldAfter??(count>=2?count:null);
        const finish=env.DB!.prepare(`UPDATE omayowa_matches SET winner=?,stocks=?,held_after=?,loss_flags=? WHERE ${allowedMatch}`)
          .bind(winner,stocks,heldAfter,flags,...matchArgs);
        const rotationBoard=`omayowa_boards.id=? AND json_array_length(lobby,'$.seats')=2 AND json_array_length(lobby,'$.queue')>0
          AND (SELECT json_extract(value,'$.name') FROM json_each(lobby,'$.members')
               WHERE json_extract(value,'$.token')=json_extract(lobby,'$.seats[0]'))=?
          AND (SELECT json_extract(value,'$.name') FROM json_each(lobby,'$.members')
               WHERE json_extract(value,'$.token')=json_extract(lobby,'$.seats[1]'))=?`;
        const rotationArgs=[body.id,active.first,active.second];
        const recordRotation=env.DB!.prepare(`
          UPDATE omayowa_matches SET next_opponent=(
            SELECT json_extract(value,'$.name') FROM omayowa_boards,json_each(lobby,'$.members')
            WHERE ${rotationBoard} AND json_extract(value,'$.token')=json_extract(lobby,'$.queue[0]')
          ) WHERE ${allowedMatch}
        `).bind(...rotationArgs,...matchArgs);
        const nextPerson=lobby.members.find(member=>member.token===lobby.queue[0]);
        const [entrance]=nextPerson?await entranceEvents([nextPerson]):[];
        const addEntrance=entrance?env.DB!.prepare(`
          UPDATE omayowa_boards SET lobby=json_set(lobby,'$.entrances',json(
            (SELECT json_group_array(json(value)) FROM
              (SELECT key,value FROM json_each(json_insert(COALESCE(json_extract(lobby,'$.entrances'),'[]'),'$[#]',json(?)))
               ORDER BY key DESC LIMIT 12) latest ORDER BY key)
          )) WHERE ${rotationBoard} AND json_extract(lobby,'$.queue[0]')=?
            AND EXISTS (SELECT 1 FROM omayowa_matches WHERE ${allowedMatch})
        `).bind(JSON.stringify(entrance),...rotationArgs,nextPerson!.token,...matchArgs):null;
        const rotate=env.DB!.prepare(`
          UPDATE omayowa_boards SET lobby=json_set(lobby,
            '$.seats',json_array(json_extract(lobby,?),json_extract(lobby,'$.queue[0]')),
            '$.queue',json_insert(json_remove(json_extract(lobby,'$.queue'),'$[0]'),'$[#]',json_extract(lobby,?)))
          WHERE ${rotationBoard} AND EXISTS (SELECT 1 FROM omayowa_matches WHERE ${allowedMatch})
        `).bind(`$.seats[${1-winner}]`,`$.seats[${winner}]`,...rotationArgs,...matchArgs);
        const settlement=[ticketProgress!];
        if(challengeSeat!==null){
          const challenger=challengeSeat===0?active.first:active.second;
          const opponent=challengeSeat===0?active.second:active.first;
          const entries=await env.DB!.prepare(`
            SELECT source,points FROM omayowa_entries WHERE board_id=? AND day=? AND player=? AND voided=0
          `).bind(body.id,active.day,challenger).all<{source:string;points:Points}>();
          const won=!challengeLost;
          const factor=allInLossFactor(active.eventFlags);
          const adjustments=pointBalances(entries.results).flatMap(([source,points])=>won
            ?[[challenger,source,storedPoints(-points)],[opponent,source,storedPoints(points)]]
            :[[challenger,source,storedPoints(points*BigInt(factor-1))]]);
          settlement.push(env.DB!.prepare(`
            INSERT INTO omayowa_entries (id,board_id,day,player,source,points,note,created)
            SELECT ?||':'||p.key,m.board_id,m.day,json_extract(p.value,'$[0]'),json_extract(p.value,'$[1]'),
              json_extract(p.value,'$[2]'),?,?
            FROM omayowa_matches m,(SELECT key,value FROM json_each(?)) p WHERE ${allowedMatch}
          `).bind('all-in:'+entry,won?'全賭けチャレンジ · 持ち点を移動':`全賭けチャレンジ · 持ち点が${factor}倍`,Date.now(),JSON.stringify(adjustments),...matchArgs));
        }
        if(winnerHeld!==null){
          const source=lobby.members.find(member=>member.name===winningPlayer)?.pointName??winningPlayer;
          const points=storedPoints(pointValue(winnerHeld)*regularMultiplier);
          const award=env.DB!.prepare(
            `INSERT INTO omayowa_entries (id,board_id,day,player,source,points,note,created)
             SELECT ?,board_id,day,?,?,?,?,? FROM omayowa_matches WHERE ${allowedMatch}`
          ).bind('match:'+entry,losingPlayer,source,points,`${winningPlayer}の${count}連敗を止めた相手への加算`,Date.now(),...matchArgs);
          settlement.push(award);
        }
        const saved=await env.DB!.batch([...settlement,recordRotation,...(addEntrance?[addEntrance]:[]),rotate,finish]);
        if(saved.at(-1)?.meta.changes)return json({ok:true});
      }
      const prior=await env.DB!.prepare('SELECT winner,stocks,loss_flags AS lossFlags FROM omayowa_matches WHERE id=? AND board_id=? AND cancelled=0')
        .bind(body.entry,body.id).first<Match>();
      return prior?.winner===winner&&prior?.stocks===stocks&&prior.lossFlags===flags
        ?json({ok:true}):fail('対戦が終了済みか、取り消されています。画面を更新してください。',409);
    }
    if(body.action==='cancelMatch'){
      await env.DB!.prepare("UPDATE omayowa_matches SET cancelled=1 WHERE id=? AND board_id=? AND winner IS NULL AND (?=1 OR (kind='regular' AND first=? AND second=?))")
        .bind(body.entry,body.id,owner?1:0,seats[0]??null,seats[1]??null).run();
      return json({ok:true});
    }
    if(body.action==='undo'){
      const removed=await env.DB!.prepare(
        `UPDATE omayowa_entries AS e SET voided=1 WHERE id=? AND board_id=? AND NOT EXISTS (SELECT 1 FROM omayowa_finals f WHERE f.board_id=e.board_id AND f.day=e.day) AND ${mutableEntry} AND ${allInOpen('e.board_id','e.day')}`
      ).bind(body.entry,body.id).run();
      return removed.meta.changes?json({ok:true}):fail('締め済みか、全賭けに使われた記録です。',409);
    }
    if(body.action!=='add'&&body.action!=='edit')return fail('操作を確認してください。',400);
    const player=trim(body.player),source=trim(body.source),note=trim(body.note),base=body.points;
    if(!isDay(body.day)||!player||!source||player.length>20||source.length>20||note.length>80||
      typeof base!=='number'||!Number.isInteger(base)||base<1||base>999)return fail('名前・日付・ポイントを確認してください。',400);
    const mainFighter=body.mainFighter??null;
    if(mainFighter!==null){
      if(typeof mainFighter!=='number'||!Number.isInteger(mainFighter)){
        return fail('メインキャラを選んでください。',400);
      }
      const declared=isOmayowaMainFighter(mainFighter)&&lobby.members.find(member=>member.name===player)?.mainFighters?.includes(mainFighter);
      const alreadyRecorded=body.action==='edit'&&!declared&&await env.DB!.prepare(
        'SELECT 1 FROM omayowa_entries WHERE id=? AND board_id=? AND day=? AND player=? AND main_fighter=? AND voided=0'
      ).bind(body.entry,body.id,body.day,player,mainFighter).first();
      if(!declared&&!alreadyRecorded)return fail('ポイントが付く人の登録済みメインキャラを選んでください。',400);
    }
    const points=mainFighter===null?base:base*2;
    if(body.action==='edit'){
      const before=body.before as {player?:unknown;source?:unknown;points?:unknown;note?:unknown;mainFighter?:unknown}|null;
      if(!before||typeof before.player!=='string'||typeof before.source!=='string'||!(typeof before.points==='number'&&Number.isSafeInteger(before.points)||typeof before.points==='string'&&/^\d{1,10000}$/.test(before.points))||typeof before.note!=='string'||(before.mainFighter!=null&&typeof before.mainFighter!=='number')){
        return fail('修正する前の記録を確認してください。',400);
      }
      const changed=await env.DB!.prepare(
        `UPDATE omayowa_entries AS e SET player=?,source=?,points=?,note=?,main_fighter=? WHERE id=? AND board_id=? AND day=? AND voided=0 AND player=? AND source=? AND points=? AND note=? AND main_fighter IS ? AND ${dayOpen} AND ${mutableEntry} AND ${allInOpen()}`
      ).bind(player,source,points,note,mainFighter,body.entry,body.id,body.day,before.player,before.source,storedPoints(pointValue(before.points)),before.note,before.mainFighter??null,body.id,body.day,body.id,body.day).run();
      if(changed.meta.changes)return json({ok:true});
      const current=await env.DB!.prepare(
        'SELECT player,source,points,note,main_fighter AS mainFighter FROM omayowa_entries WHERE id=? AND board_id=? AND day=? AND voided=0'
      ).bind(body.entry,body.id,body.day).first<{player:string;source:string;points:number;note:string;mainFighter:number|null}>();
      return current?.player===player&&current.source===source&&current.points===points&&current.note===note&&current.mainFighter===mainFighter
        ?json({ok:true}):fail('他の参加者が記録を変更しました。履歴から開き直してください。',409);
    }
    const now=Date.now();
    const recentSamePoint="SELECT 1 FROM omayowa_entries WHERE board_id=? AND day=? AND player=? AND source=? AND points=? AND note=? AND main_fighter IS ? AND voided=0 AND created>=? AND instr(id,':')=0";
    const duplicateArgs=[body.id,body.day,player,source,points,note,mainFighter,now-45_000];
    const inserted=await env.DB!.prepare(
      `INSERT INTO omayowa_entries (id,board_id,day,player,source,points,note,created,main_fighter)
        SELECT ?,?,?,?,?,?,?,?,? WHERE ${dayOpen} AND ${allInOpen()} AND (?=1 OR NOT EXISTS (${recentSamePoint})) ON CONFLICT(id) DO NOTHING`
    ).bind(body.entry,body.id,body.day,player,source,points,note,now,mainFighter,body.id,body.day,body.id,body.day,body.confirmDuplicate===true?1:0,...duplicateArgs).run();
    if(inserted.meta.changes)return json({ok:true});
    const existing=await env.DB!.prepare('SELECT 1 FROM omayowa_entries WHERE id=? AND board_id=? AND day=?').bind(body.entry,body.id,body.day).first();
    if(existing)return json({ok:true});
    if(await env.DB!.prepare(`SELECT 1 WHERE ${dayOpen} AND EXISTS (${recentSamePoint})`).bind(body.id,body.day,...duplicateArgs).first()){
      return json({duplicate:true,error:'同じ内容のポイントが直前に記録されています。'},409);
    }
    return fail('締め済みか、全賭けチャレンジの対戦中です。',409);
  }catch{
    return fail('番付を保存できませんでした。',500);
  }
}
