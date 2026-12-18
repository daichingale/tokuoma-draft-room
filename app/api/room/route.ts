import {changeTeamGame,newTeamGame,type TeamGame} from '../../team-game';
import {digest} from '../../community/identity';
import type {OnlineWolfResult} from '../../mini-game-results';
import {isRoomGameKind,leaveRoomGames,roomGameAction,roomGameView,type RoomGames} from '../../room-games';
import {wolfAction,wolfDeparture,wolfView,type WolfGame} from '../../room-wolf';
import {recordComment,type CommentActivity} from './comment-activity';
import {findPlayerRooms} from './player-rooms';
import {updateGameRoomDetails,type GameRoomDetails} from '../../game-room-code';
import {isDraftMode,type DraftMode,type DraftSlots} from '../../draft-mode';
import type {Rotation} from '../../room-rotation';
import { env } from 'cloudflare:workers';
import {applauseMessages} from '../../gacha-catalog';
import {entranceEvents,equippedReward,ownedQuote} from '../gacha/store';
import {reactions,readQuotes} from '../../reactions';
import {predictionView,type Vote} from './predictions';
import { draw, playableFighterCount, dlcFighterIds, readExcludedDlc, readExcludedFighters } from '../../fighters';
import {isAvatarShirt} from '../../avatar-shirts';
import {avatarLook,readAvatarLook,type AvatarLook} from '../../avatar-style';
import type {StatsGame} from '../../room-stats';
import {relayState, selectionPools, type DraftSnapshot, type StatsPool} from '../../relay';

type Member = AvatarLook & { token: string; name: string; left?: boolean; lastClap?:number;lastReaction?:number; commentActivity?:CommentActivity };
type Player = Member & { candidates: number[]; picks: number[] | null; preview?: DraftSlots; previewVersion?:number; again: boolean };
type Comment = { id: string; author: number; text: string; createdAt: number; broadcast?: boolean; style?:string; quote?:boolean };
type Match = { jv3?:boolean; pair?: number[]; relay?:boolean; startingStocks?:number[]; id: string; author: number; round: number; winner: number | null; stocks: (number | null)[]; fighters: (number | null)[]; choices: number[][]; createdAt: number; updatedAt: number };

type NextMatchConfirmation = { round: number; pair: number[]; confirmed: number[] };
type NextSeat = 'watch' | 'queue';
type Room = GameRoomDetails & { games?:RoomGames; teamGame?:TeamGame; entrances?:Awaited<ReturnType<typeof entranceEvents>>; wolf?: WolfGame; nextSeats?: Record<number,NextSeat>; quotes?:string[]; host?:number;announcement?:{text:string;visible:boolean};votes?:Vote[]; applause?:{member:number;at:number}; nextMatch?: NextMatchConfirmation; rotation?: Rotation; overlayKey?: string; drafts?: DraftSnapshot[]; includeRandom?: boolean; nextIncludeRandom?: boolean; excludedDlc?: number[]; nextExcludedDlc?: number[]; excludedFighters?: number[]; nextExcludedFighters?: number[]; interruptedRound?: number; mode?: DraftMode; nextMode?: DraftMode; queue?: number[]; setup?: boolean; members?: Member[]; players: Player[]; round: number; mii: boolean; comments?: Comment[]; matches?: Match[] };
const capacity = 16;
const roomLifetime = 24 * 60 * 60 * 1000;
const seatedPlayer = ({ token, name }: Member): Player => ({
  token, name, candidates: [], picks: null, again: false,
});
const applyNextDraftSettings = (room: Room) => {
  if (room.nextMode) room.mode = room.nextMode;
  delete room.nextMode;
  if (room.nextIncludeRandom !== undefined) room.includeRandom = room.nextIncludeRandom;
  delete room.nextIncludeRandom;
  const nextExcluded = room.nextExcludedFighters ?? room.nextExcludedDlc;
  if (nextExcluded !== undefined) room.excludedFighters = nextExcluded;
  delete room.nextExcludedFighters;
  delete room.nextExcludedDlc;
};
const start = (room: Room) => {
  applyNextDraftSettings(room);
  room.players = room.players.map(p => ({ ...seatedPlayer(p), candidates: draw(room.includeRandom === true, room.excludedFighters ?? room.excludedDlc) }));
  room.setup = false;
  delete room.interruptedRound;
  delete room.nextMatch;
  delete room.nextSeats;
  delete room.applause;
};
const takeSeat = (room: Room, member: Member) => {
  room.players.push(seatedPlayer(member));
  room.players.forEach(p => { p.again = false; });
  room.setup = true;
};
function requestSeat(room: Room, members: Member[], queue: number[], member: number) {
  if (!queue.includes(member)) queue.push(member);
  while (room.players.length < 2 && queue.length) takeSeat(room, members[queue.shift()!]);
}
const isPlaying = (room: Room) => room.players.length === 2 && !room.setup;
function revealedDraft(room: Room, pair: number[]): DraftSnapshot | null {
  if (!isPlaying(room) || !room.players.every(p => p.picks)) return null;
  return {
    round: room.round, pair,
    candidates: room.players.map(p => p.candidates.slice()),
    picks: room.players.map(p => p.picks!.slice()),
  };
}
function visibleDrafts(room: Room, pair: number[]): DraftSnapshot[] {
  const drafts = room.drafts ?? [];
  if (drafts.some(draft => draft.round === room.round)) return drafts;
  const current = revealedDraft(room, pair);
  return current ? [...drafts, current] : drafts;
}
function saveDraft(room: Room, pair: number[]) {
  if (room.drafts?.some(draft => draft.round === room.round)) return;
  const draft = revealedDraft(room, pair);
  if (draft) (room.drafts ??= []).push(draft);
}
const currentRelay = (room: Room) => relayState(
  room.players.map(p => p.picks ?? []),
  (room.matches ?? []).filter(m => m.relay && m.round === room.round),
);
const finished = (room: Room) => currentRelay(room).finished;
const samePair = (pair: number[], submitted: unknown) => Array.isArray(submitted) &&
  submitted.length === pair.length && pair.every((member, i) => member === submitted[i]);
function planNextMatch(room: Room, pair: number[], winner: number) {
  const choices = room.nextSeats ?? {};
  const active = pair.filter(member => choices[member] === undefined);
  const waiting = (room.queue ?? []).filter(member => choices[member] === undefined);
  const deferred = [...(room.queue ?? []), ...pair].filter(member => choices[member] === 'queue');
  const rotation = waiting.length ? room.rotation ?? 'same' : 'same';
  const staying = rotation === 'same' ? active : rotation === 'both' ? [] :
    active.filter(member => member === pair[rotation === 'loser' ? 1 - winner : winner]);
  const eligible = [...waiting, ...active.filter(member => !staying.includes(member))];
  const vacancies = 2 - staying.length;
  return { pair: [...staying, ...eligible.slice(0,vacancies)], queue: [...eligible.slice(vacancies), ...deferred] };
}
function nextMatchStatus(room: Room, pair: number[], winner: number) {
  const plan = planNextMatch(room, pair, winner);
  const saved = room.nextMatch;
  const confirmed = saved?.round === room.round && samePair(plan.pair, saved.pair) ? saved.confirmed : [];
  return { ...plan, confirmed };
}
function prepareNextRound(room: Room, members: Member[], next: {pair:number[];queue:number[]}) {
  room.round++;
  room.setup = true;
  room.players = next.pair.map(index => seatedPlayer(members[index]));
  room.queue = next.queue;
  applyNextDraftSettings(room);
  delete room.nextMatch;
  delete room.nextSeats;
  delete room.applause;
}
const vacateSeat = (room: Room, members: Member[], queue: number[], seat: number) => {
  if (isPlaying(room)) {
    room.round++;
    room.setup = true;
    applyNextDraftSettings(room);
  }
  room.players.splice(seat, 1);
  room.players = room.players.map(seatedPlayer);
  const next = queue.shift();
  if (next !== undefined) takeSeat(room, members[next]);
};
const isFull = (members: Member[]) => members.filter(p => !p.left).length >= capacity;
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store' } });
const isId = (x: unknown) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x);

function appendComment(room:Room,sender:Member,entry:Comment,preset:string|null,spectating:boolean){
  const comments=room.comments??[];
  sender.commentActivity=recordComment(sender.commentActivity,
    sender.commentActivity?0:comments.filter(comment=>comment.author===entry.author).length,
    preset,spectating);
  room.comments=[...comments,entry].slice(-200);
}

function hostIndex(room: Room) {
  const members=room.members??room.players;
  const saved=room.host??0;
  return members[saved]&&!members[saved].left?saved:members.findIndex(member=>!member.left);
}

function view(room: Room, token: string) {
  const members = room.members ?? room.players;
  const member = members.findIndex(p => p.token === token && !p.left);
  const me = room.players.findIndex(p => p.token === token);
  if (member < 0) return { joined: false, full: isFull(members), spectating: room.players.length === 2 };
  const started = isPlaying(room);
  const reveal = started && room.players.every(p => p.picks);
  const pair = room.players.map(p => members.findIndex(m => m.token === p.token));
  const result = reveal ? currentRelay(room) : null;
  const next = result?.finished ? nextMatchStatus(room, pair, result.winner!) : null;
  const host=hostIndex(room);
  const drafts=visibleDrafts(room,pair);
  const canPredict=me<0&&!(room.queue??[]).includes(member)&&started;
  const prediction=predictionView(room.votes??[],drafts,room.matches??[],room.round,member,canPredict&&!reveal,result&&!result.finished?result.battle:null,canPredict);
  const live = started && room.mode === 'live';
  return {
    teamGame:room.teamGame??null, wolf: wolfView(room.wolf,member),
    joined: true, member, me, host, gameRoomCode:room.gameRoomCode??'', gameRoomPass:room.gameRoomPass??'', prediction, quotes:room.quotes??[],
    announcement:member===host||room.announcement?.visible?room.announcement??null:null,
    round: room.round, reveal, finished: result?.finished ?? false, started, setup: !!room.setup,
    mode: room.mode ?? 'secret', nextMode: room.nextMode,
    excludedFighters: room.excludedFighters ?? room.excludedDlc ?? [],
    nextExcludedFighters: room.nextExcludedFighters ?? room.nextExcludedDlc,
    excludedDlc: (room.excludedFighters ?? room.excludedDlc ?? []).filter(id=>dlcFighterIds.includes(id)),
    nextExcludedDlc: (room.nextExcludedFighters ?? room.nextExcludedDlc)?.filter(id=>dlcFighterIds.includes(id)),
    includeRandom: room.includeRandom === true, nextIncludeRandom: room.nextIncludeRandom, queue: room.queue ?? [], interruptedRound: room.setup ? room.interruptedRound : undefined, mii: true,
    members: members.map(p => ({ name: p.name, left: !!p.left, ...avatarLook(p) })),
    pair, applause:reveal&&!result?.finished?room.applause??null:null, nextMatch: next && { pair: next.pair, confirmed: next.confirmed,
      idle: !next.pair.length && !next.queue.length,
      seat: next.pair.includes(member)?'play':next.queue.includes(member)?'queue':'watch',
      position: next.queue.indexOf(member)+1, choice:room.nextSeats?.[member]??null }, rotation: room.rotation ?? 'same', overlayKey: member===host ? room.overlayKey : undefined,
    drafts,
    entrances:room.entrances??[], comments: room.comments || [], matches: room.matches || [],
    players: room.players.map((p, i) => ({ name: p.name, ready: started && !!p.picks, again: p.again, candidates: started && (i === me || reveal || live || room.mode === 'open') ? p.candidates : [], picks: started && (i === me || reveal) ? p.picks : null, preview: live&&!reveal?(p.picks??p.preview??null):null })),
  };
}

async function personalStats(token: string) {
  if (!isId(token)) return json({ error: 'ブラウザで開き直してください。' }, 400);
  const {identities,rooms:results}=await findPlayerRooms(token);
  const pools: StatsPool[] = [];
  const games: StatsGame[] = [];
  const rooms: {id:string;createdAt:number;poolStart:number;poolCount:number;gameStart:number;gameCount:number}[] = [];
  for (const row of results) {
    const room: Room = JSON.parse(row.data);
    const members = room.members ?? room.players;
    const participants = members.flatMap((p,i)=>identities.includes(p.token)?[i]:[]);
    const currentPair = room.players.map(p => members.findIndex(m => m.token === p.token));
    const poolStart = pools.length, gameStart = games.length;
    const drafts = visibleDrafts(room,currentPair);
    const names=members.map(p=>p.name);
    for(const member of participants)pools.push(...selectionPools(drafts, room.matches ?? [], member,names));
    const rounds = new Map<number,Match[]>();
    for (const match of room.matches ?? []) {
      if (!match.relay || !(match.pair ?? [0,1]).some(i=>participants.includes(i))) continue;
      const records = rounds.get(match.round);
      if (records) records.push(match);
      else rounds.set(match.round,[match]);
    }
    for (const records of rounds.values()) {
      const first = records[0];
      const pair=first.pair??[0,1];
      const events=relayState(first.choices,records).games;
      for(const perspective of [0,1] as const){
        if(!participants.includes(pair[perspective]))continue;
        const opponent=members[pair[1-perspective]]?.name;
        for(const game of events)games.push({...game,perspective,opponent});
      }
    }
    const poolCount = pools.length - poolStart, gameCount = games.length - gameStart;
    if (poolCount || gameCount) {
      rooms.push({id:row.id,createdAt:row.expires-roomLifetime,poolStart,poolCount,gameStart,gameCount});
    }
  }
  return json({pools,games,roomCount:rooms.length,rooms});
}

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  if (query.get('stats') === 'personal') return personalStats(req.headers.get('X-Player-Token') || '');
  if(query.has('overlay')){
    const row=await env.DB!.prepare('SELECT data,expires FROM rooms WHERE id=?').bind(query.get('id')).first<{data:string;expires:number}>();
    if(!row||row.expires<Date.now())return json({error:'配信用画面の期限が切れています。'},404);
    const room:Room=JSON.parse(row.data);
    const key=req.headers.get('X-Overlay-Key');
    if(!key||key!==room.overlayKey)return json({error:'配信用URLを確認してください。'},403);
    const revealed=!!revealedDraft(room,[]);
    const picks=room.players.map(p=>revealed?p.picks??[]:[]);
    const state=relayState(picks,(room.matches??[]).filter(m=>m.relay&&m.round===room.round));
    return json({round:room.round,players:room.players.map(p=>p.name),picks,
      fighters:state.fighters,stocks:state.stocks,indices:state.indices,winner:state.winner,
      comments:[...(room.comments??[]).filter(comment=>comment.broadcast).slice(-20).map(({id,text,createdAt,style,quote})=>({id,text,createdAt,style,quote})),...(room.entrances??[])]});
  }
  const game = query.get('game');
  if (game !== null && !isRoomGameKind(game)) return json({error:'ゲームを確認してください。'},400);
  const revision = req.headers.get('X-Room-Revision');
  const knownVersion = revision !== null && /^\d+$/.test(revision) ? Number(revision) : -1;
  const row = await env.DB!.prepare(
    'SELECT CASE WHEN version=? THEN NULL ELSE data END AS data, expires, version FROM rooms WHERE id=?',
  ).bind(knownVersion, query.get('id')).first<{ data: string | null; expires: number; version: number }>();
  if (!row || row.expires < Date.now()) return json({ error: '部屋が見つからないか、有効期限が切れています。' }, 404);
  const headers = { 'Cache-Control': 'no-store', 'X-Room-Revision': String(row.version) };
  if (row.data === null) return new Response(null, { status: 304, headers });
  const room:Room = JSON.parse(row.data);
  const token = req.headers.get('X-Player-Token') || '';
  if (isRoomGameKind(game)) {
    const members = room.members ?? room.players;
    const member = members.findIndex(item => item.token === token && !item.left);
    if (member < 0) return json({error:'対戦部屋に参加してから遊べます。'},403);
    return Response.json(roomGameView(room.games,game,member,members.map(item=>item.name)),{headers});
  }
  return Response.json(view(room, token), { headers });
}

export async function POST(req: Request) {
  try {
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin) return json({ error: 'アクセスを確認してください。' }, 403);
    const body = await req.json() as any;
    const token = req.headers.get('X-Player-Token') || '';
    if (!isId(token)) return json({ error: 'ブラウザで開き直してください。' }, 400);
    if(body.action==='issueStatsCode'){
      const code=crypto.randomUUID();
      const expires=Date.now()+10*60*1000;
      await env.DB!.prepare('INSERT INTO stats_transfer (code,source,expires) VALUES (?,?,?)').bind(code,token,expires).run();
      return json({code,expires});
    }
    if(body.action==='claimStatsCode'){
      if(!isId(body.code))return json({error:'引き継ぎコードを確認してください。'},400);
      const claimed=await env.DB!.prepare(
        'UPDATE stats_transfer SET claimed_by=? WHERE code=? AND source<>? AND claimed_by IS NULL AND expires>? RETURNING code',
      ).bind(token,body.code,token,Date.now()).first();
      return claimed?json({ok:true}):json({error:'コードの期限切れ、使用済み、または発行元と同じブラウザです。'},409);
    }
    const requestedAt=Date.now();
    const name = String(body.name || 'プレイヤー').trim().slice(0, 20) || 'プレイヤー';
    if (body.action === 'create') {
      const excludedFighters = body.excludedFighters !== undefined
        ? readExcludedFighters(body.excludedFighters)
        : body.excludedDlc === undefined ? [] : readExcludedDlc(body.excludedDlc);
      if (!excludedFighters) return json({ error: '抽選に使えるファイターを5体以上残してください。' }, 400);
      const id = crypto.randomUUID().replaceAll('-', '').slice(0, 24);
      const room: Room = { excludedFighters, includeRandom: body.includeRandom === true, setup: true, mode: isDraftMode(body.mode) ? body.mode : 'open', players: [{ token, name, candidates: [], picks: null, again: false }], round: 1, mii: true, comments: [], entrances:await entranceEvents([{token,name}]), matches: [] };
      if(body.teams===true)room.teamGame=newTeamGame();
      await env.DB!.prepare('INSERT INTO rooms (id,data,version,expires) VALUES (?,?,0,?)').bind(id, JSON.stringify(room), Date.now() + roomLifetime).run();
      return json({ id, ...view(room, token) });
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await env.DB!.prepare('SELECT data,version,expires FROM rooms WHERE id=?').bind(body.id)
        .first<{ data: string; version: number; expires: number }>();
      if (!row || row.expires < Date.now()) return json({ error: '部屋が見つからないか、有効期限が切れています。' }, 404);
      const room: Room = JSON.parse(row.data);
      if (body.action === 'roomGame') {
        const members = room.members ?? room.players;
        const member = members.findIndex(item => item.token === token && !item.left);
        if (member < 0) return json({error:'対戦部屋に参加してから遊べます。'},403);
        if (!isRoomGameKind(body.game)) return json({error:'ゲームを確認してください。'},400);
        const change = roomGameAction(room.games,body.game,member,body,requestedAt);
        if ('error' in change) return json({error:change.error},409);
        room.games = change.games;
        const result = await env.DB!.prepare('UPDATE rooms SET data=?,version=version+1 WHERE id=? AND version=?')
          .bind(JSON.stringify(room),body.id,row.version).run();
        if (result.meta.changes) return json(roomGameView(room.games,body.game,member,members.map(item=>item.name)));
        continue;
      }
      const wolfWasFinished=room.wolf?.phase==='result';
      const seatedBefore=new Set(room.players.map(player=>player.token));
      let completedRound:number|null=null;
      room.mii = true;
      room.comments ??= [];
      room.matches ??= [];
      const members: Member[] = room.members ??= room.players.map(({ token, name }) => ({ token, name }));
      const member = members.findIndex(p => p.token === token);
      const me = room.players.findIndex(p => p.token === token);
      const pair = room.players.map(p => members.findIndex(m => m.token === p.token));
      const queue = room.queue ??= [];
      saveDraft(room, pair);
      if (body.action === 'join') {
        if (member >= 0 && !members[member].left) return json(view(room, token));
        if (isFull(members)) return json({ error: '部屋は満員です。' }, 409);
        const joining = member >= 0 ? member : members.length;
        if (member >= 0) members[member].left = false;
        else members.push({ token, name });
        room.host=hostIndex(room);
        if (body.seat === 'play' || body.seat === 'queue' || (body.seat !== 'watch' && room.players.length < 2)) {
          requestSeat(room, members, queue, joining);
        }
      } else {
        if (body.action === 'leave') {
          if (member < 0 || members[member].left) return json(view(room, token));
          if (me >= 0 && isPlaying(room) && !finished(room)) {
            if (body.confirmed !== true) return json({ error: '途中退室の確認が必要です。' }, 409);
            room.interruptedRound = room.round;
          }
          const waiting = queue.indexOf(member);
          if (waiting >= 0) queue.splice(waiting, 1);
          if (me >= 0 && isPlaying(room) && finished(room)) {
            (room.nextSeats ??= {})[member] = 'watch';
            prepareNextRound(room, members, planNextMatch(room, pair, currentRelay(room).winner!));
          } else if (me >= 0) vacateSeat(room, members, queue, me);
          if(room.nextSeats)delete room.nextSeats[member];
          wolfDeparture(room.wolf,member,members[member].name);
          if (room.games) room.games = leaveRoomGames(room.games,member);
          members[member].left = true;
          const host=hostIndex(room);
          if(host>=0)room.host=host;
        } else if (member < 0 || members[member].left) {
          return json({ error: '先に参加してください。' }, 403);
        } else if (typeof body.action==='string'&&body.action.startsWith('team')) {
          const updated=changeTeamGame(room.teamGame,member,member===hostIndex(room),body,members);
          if('error' in updated)return json({error:updated.error},409);
          room.teamGame=updated.game;
        } else if (typeof body.action==='string'&&body.action.startsWith('wolf')) {
          const update=wolfAction(room.wolf,member,member===hostIndex(room),body,id=>members[id]?.name??'プレイヤー');
          if('error' in update)return json({error:update.error},409);
          if(update.game)room.wolf=update.game;else delete room.wolf;
        } else if (body.action === 'transferHost' || body.action === 'setAnnouncement' || body.action === 'setQuotes' || body.action === 'setGameRoomCode') {
          if (member !== hostIndex(room)) return json({error:'部屋主のみ変更できます。'},403);
          if (body.action === 'transferHost') {
            if (!Number.isInteger(body.target)||body.target===member||!members[body.target]||members[body.target].left) {
              return json({error:'入室中の人を選んでください。'},400);
            }
            room.host=body.target;
          } else if(body.action==='setGameRoomCode'){
            const error=updateGameRoomDetails(room,body.code,body.pass);
            if(error)return json({error},400);
          } else if(body.action==='setQuotes'){
            const quotes=readQuotes(body.text);
            if(!quotes)return json({error:'語録は最大30件、1件40文字までです。'},400);
            room.quotes=quotes;
          } else {
            if(typeof body.text!=='string'||body.text.trim().length>160||typeof body.visible!=='boolean'){
              return json({error:'お知らせは160文字以内で入力してください。'},400);
            }
            room.announcement={text:body.text.trim(),visible:body.visible&&!!body.text.trim()};
          }
        } else if (body.action === 'vote') {
          if(me>=0||queue.includes(member))return json({error:'観戦席の人だけが予想できます。'},403);
          const battle=body.battle;
          if(!pair.includes(body.pick))return json({error:'対戦者を選んでください。'},400);
          const votes=room.votes??=[];
          const prior=votes.find(v=>v.round===body.round&&v.battle===battle&&v.member===member);
          if(prior?.pick===body.pick)return json(view(room,token));
          const revealed=room.players.every(p=>p.picks);
          if(body.round!==room.round||!isPlaying(room))return json({error:'予想するラウンドが切り替わりました。'},409);
          if(battle===undefined){
            if(revealed)return json({error:'ラウンド予想は選出公開までです。'},409);
          }else{
            const result=currentRelay(room);
            if(!revealed||result.finished||battle!==result.battle)return json({error:'その試合の予想は締め切りました。'},409);
          }
          if(prior)return json({error:'この予想には投票済みです。'},409);
          if(votes.length>=3200)return json({error:'この部屋の予想受付は上限に達しました。'},409);
          votes.push({round:room.round,member,pick:body.pick,battle});
        } else if (body.action === 'setAvatar') {
          const avatar = body.avatar;
          if (avatar === null) delete members[member].avatar;
          else if (Number.isInteger(avatar) && avatar >= 0 && avatar < playableFighterCount) {
            members[member].avatar = avatar;
          } else return json({ error: '顔に使うファイターを選んでください。' }, 400);
        } else if (body.action === 'setAvatarShirt') {
          if (!isAvatarShirt(body.shirt)) return json({ error: '服の色を選んでください。' }, 400);
          members[member].shirt = body.shirt;
        } else if (body.action === 'setAvatarLook') {
          const look=readAvatarLook(body.look);
          if (!look) return json({ error: '着せ替えの設定を確認してください。' },400);
          Object.assign(members[member],look);
        } else if (body.action === 'applaud') {
          if (me>=0) return json({ error: '観戦中・対戦待ちの人が拍手できます。' },403);
          if (body.round!==room.round||!isPlaying(room)||!room.players.every(p=>p.picks)||finished(room)) {
            return json({ error: '対戦中に拍手できます。' },409);
          }
          const now=Date.now();
          if (now-(members[member].lastClap??0)<4000) return json(view(room,token));
          members[member].lastClap=now;
          room.applause={member,at:now};
          appendComment(room,members[member],{id:crypto.randomUUID(),author:member,text:'拍手！',createdAt:now,broadcast:true,style:(await equippedReward(token,'applause'))?.id},
            '拍手！',!queue.includes(member));
        } else if (body.action === 'setRotation') {
          if(member!==hostIndex(room))return json({error:'部屋主のみ変更できます。'},403);
          if(body.rotation!=='same'&&body.rotation!=='winner'&&body.rotation!=='loser'&&body.rotation!=='both')return json({error:'交代ルールを確認してください。'},400);
          room.rotation=body.rotation;
        } else if (body.action === 'enableOverlay') {
          if(member!==hostIndex(room))return json({error:'部屋主のみ発行できます。'},403);
          room.overlayKey??=crypto.randomUUID();
        } else if (body.action === 'setMode') {
          if (member !== hostIndex(room)) return json({ error: '公開設定を変更できるのは部屋主です。' }, 403);
          if (!isDraftMode(body.mode)) return json({ error: '公開設定を選んでください。' }, 400);
          if (isPlaying(room)) {
            if (body.mode === (room.mode ?? 'secret')) delete room.nextMode;
            else room.nextMode = body.mode;
          } else {
            room.mode = body.mode;
            delete room.nextMode;
          }
        } else if (body.action === 'setRandom') {
          if (member !== hostIndex(room)) return json({ error: '抽選設定を変更できるのは部屋主です。' }, 403);
          if (typeof body.includeRandom !== 'boolean') return json({ error: 'RANDOMの設定を確認してください。' }, 400);
          if (isPlaying(room)) {
            if (body.includeRandom === (room.includeRandom === true)) delete room.nextIncludeRandom;
            else room.nextIncludeRandom = body.includeRandom;
          } else {
            room.includeRandom = body.includeRandom;
            delete room.nextIncludeRandom;
          }
        } else if (body.action === 'setExcludedFighters' || body.action === 'setDlcFighters') {
          if (member !== hostIndex(room)) return json({ error: '抽選設定を変更できるのは部屋主です。' }, 403);
          const current = room.excludedFighters ?? room.excludedDlc ?? [];
          const pending = room.nextExcludedFighters ?? room.nextExcludedDlc ?? current;
          const dlc = body.action === 'setDlcFighters' ? readExcludedDlc(body.excludedDlc) : null;
          const excluded = body.action === 'setDlcFighters'
            ? (dlc && readExcludedFighters([...pending.filter(id=>!dlcFighterIds.includes(id)), ...dlc]))
            : readExcludedFighters(body.excludedFighters);
          if (!excluded) return json({ error: '抽選に使えるファイターを5体以上残してください。' }, 400);
          delete room.nextExcludedDlc;
          if (isPlaying(room)) {
            if (excluded.length === current.length && excluded.every(id => current.includes(id))) {
              delete room.nextExcludedFighters;
            } else {
              room.nextExcludedFighters = excluded;
            }
          } else {
            room.excludedFighters = excluded;
            delete room.nextExcludedFighters;
          }
        } else if (body.action === 'moveToSpectators') {
          if (member !== hostIndex(room)) return json({ error: '対戦者を移動できるのは部屋主です。' }, 403);
          if (body.round !== room.round || isPlaying(room)) {
            return json({ error: '対戦席から移動できるのは抽選前です。' }, 409);
          }
          const seat = pair.indexOf(body.target);
          if (seat < 0 || body.target === member) {
            return json({ error: '移動する対戦者を確認してください。' }, 409);
          }
          vacateSeat(room, members, queue, seat);
        } else if (body.action === 'seat') {
          if (body.round !== room.round) return json({ error: 'ラウンドが変わりました。席を確認してください。' }, 409);
          const seat = body.seat;
          const waiting = queue.indexOf(member);
          if ((seat === 'play' || seat === 'queue') && me < 0) {
            if (waiting >= 0 && room.players.length === 2) return json(view(room, token));
            requestSeat(room, members, queue, member);
          } else if (seat === 'queue') {
            if (isPlaying(room) && !finished(room)) {
              return json({ error: '対戦終了後に待ち列へ移れます。' }, 409);
            }
            vacateSeat(room, members, queue, me);
            queue.push(member);
          } else if (seat === 'watch') {
            if (waiting >= 0) queue.splice(waiting, 1);
            if (me >= 0) {
              if (isPlaying(room) && !finished(room)) {
                return json({ error: '対戦終了後に観戦席へ移れます。' }, 409);
              }
              vacateSeat(room, members, queue, me);
            }
          } else if (seat !== 'play') {
            return json({ error: '席を選んでください。' }, 400);
          }
        } else if (body.action === 'ready') {
          if (me < 0) return json({ error: '対戦席に入ってください。' }, 403);
          if (body.round !== room.round || !room.setup || room.players.length !== 2 ||
              !Array.isArray(body.pair) || body.pair.length !== 2 ||
              !pair.every((index, i) => index === body.pair[i])) {
            return json({ error: '現在の対戦席を確認してください。' }, 409);
          }
          room.players[me].again = true;
          if (room.players.every(p => p.again)) start(room);
        } else if (body.action === 'nextMatch' || body.action === 'nextSeat' || body.action === 'nextLobby') {
          if (body.round !== room.round) {
            if (body.action !== 'nextMatch') return json({ error: '対戦が切り替わりました。現在の席を確認してください。' }, 409);
            return json(view(room, token));
          }
          const result = currentRelay(room);
          if (!isPlaying(room) || !result.finished) {
            return json({ error: '対戦終了後に次の対戦を始められます。' }, 409);
          }
          const next = nextMatchStatus(room, pair, result.winner!);
          if (body.action === 'nextLobby') {
            if(member!==hostIndex(room))return json({error:'部屋主のみ待機に戻せます。'},403);
            if(!samePair(next.pair,body.pair))return json({error:'次の対戦席が変わりました。現在の席を確認してください。'},409);
            prepareNextRound(room, members, next);
          } else if (body.action === 'nextSeat') {
            if (body.seat !== 'watch' && body.seat !== 'queue' && body.seat !== 'auto' && body.seat !== 'play') {
              return json({ error: '移動先の席を選んでください。' }, 400);
            }
            const choices=room.nextSeats??={};
            const waiting=queue.indexOf(member);
            if(body.seat==='play'){
              if(next.pair.includes(member))return json(view(room,token));
              if(next.pair.length===2)return json({error:'次の対戦席は埋まりました。'},409);
              delete choices[member];
              if(me<0&&waiting<0)queue.push(member);
            }else if(body.seat==='auto')delete choices[member];
            else if(me>=0||(waiting>=0&&body.seat==='queue'&&next.pair.includes(member)))choices[member]=body.seat;
            else if(body.seat==='watch'){
              if(waiting>=0)queue.splice(waiting,1);
              delete choices[member];
            }else if(waiting<0)queue.push(member);
          } else {
            if (!samePair(next.pair, body.pair)) {
              return json({ error: '次の対戦者が変わりました。組み合わせを確認してください。' }, 409);
            }
            if (next.pair.length!==2||!next.pair.includes(member)) {
              return json({ error: '次の対戦者が2人そろうと確認できます。' }, 409);
            }
            if (next.confirmed.includes(member)) return json(view(room, token));
            const confirmed = [...next.confirmed, member];
            if (next.pair.every(index => confirmed.includes(index))) {
              room.round++;
              room.players = next.pair.map(index => seatedPlayer(members[index]));
              room.queue = next.queue;
              start(room);
            } else room.nextMatch = { round: room.round, pair: next.pair, confirmed };
          }
        } else if (body.action === 'comment' || body.action === 'reaction') {
          if (!isId(body.entryId) || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 500) return json({ error: 'コメントは1〜500文字で入力してください。' }, 400);
          if (room.comments.some(c => c.id === body.entryId)) return json(view(room, token));
          const quote=body.action==='reaction'&&body.card!==undefined?await ownedQuote(token,body.card):null;
          if(body.action==='reaction'){
            if(body.card!==undefined?quote?.text!==body.text:!reactions.has(body.text)&&!room.quotes?.includes(body.text))return json({error:'定型リアクションを選んでください。'},400);
            if(Date.now()-(members[member].lastReaction??0)<2000)return json({error:'少し待ってからリアクションを送ってください。'},429);
            members[member].lastReaction=Date.now();
          }
          const text=body.text.trim();
          const style=applauseMessages.has(text)?(await equippedReward(token,'applause'))?.id:undefined;
          appendComment(room,members[member],{id:body.entryId,author:member,text,createdAt:Date.now(),broadcast:true,style,quote:quote?true:undefined},
            body.action==='reaction'?text:null,me<0&&!queue.includes(member));
        } else {
          if (me < 0) return json({ error: 'この操作は対戦者のみ行えます。' }, 403);
          const player = room.players[me];
          if (body.action === 'previewPicks') {
            if (room.mode !== 'live' || !isPlaying(room) || body.round !== room.round || player.picks) {
              return json({error:'このラウンドの選出は共有できません。',previewClosed:true},409);
            }
            const slots=body.slots;
            if (!Array.isArray(slots) || slots.length!==3 || !slots.every(fighter=>fighter===null||player.candidates.includes(fighter))) {
              return json({error:'出場順を確認してください。'},400);
            }
            const selected=slots.filter(fighter=>fighter!==null);
            if(new Set(selected).size!==selected.length)return json({error:'同じキャラは複数の枠に入れられません。'},400);
            const version=player.previewVersion??0;
            if(body.baseVersion!==undefined&&body.baseVersion!==version){
              return json({error:'選出の共有内容が更新されました。',previewVersion:version},409);
            }
            if(body.baseVersion===undefined&&player.preview?.every((fighter,index)=>fighter===slots[index])){
              return json(view(room,token));
            }
            player.preview=[slots[0],slots[1],slots[2]];
            player.previewVersion=version+1;
          } else if (body.action === 'pick') {
            if (!isPlaying(room)) return json({ error: '対戦が始まると候補が配られます。' }, 409);
            if (body.round !== room.round) return json({ error: 'ラウンドが変わりました。選び直してください。' }, 409);
            if (player.picks) return json(view(room, token));
            if (!Array.isArray(body.picks) || body.picks.length !== 3 || new Set(body.picks).size !== 3 || !body.picks.every((x: any) => Number.isInteger(x) && player.candidates.includes(x))) return json({ error: '候補から3キャラ選んでください。' }, 400);
            player.picks = body.picks;
            delete player.preview;
            saveDraft(room, pair);
          } else if (body.action === 'again') {
            if (body.round !== room.round) return json(view(room, token));
            if(body.confirmed!==true)return json({error:'再抽選の注意事項を確認してから実行してください。'},400);
            if (finished(room)) return json({ error: '次の対戦へ進んでください。' }, 409);
            if (room.players.length !== 2 || !room.players.every(p => p.picks)) return json({ error: '公開後に再抽選できます。' }, 400);
            player.again = true;
            if (room.players.every(p => p.again)) {
              room.round++;
              start(room);
            }
          } else if (body.action === 'match' && body.relay === true) {
            if (!isId(body.entryId)) return json({error:'もう一度記録してください。'},400);
            const existing=room.matches.find(m=>m.id===body.entryId);
            if(existing && existing.author!==member) return json({error:'記録した本人が修正できます。'},403);
            if(existing && !existing.relay) return json({error:'旧形式の記録はこの画面から修正できません。'},409);
            if(!existing && (body.round!==room.round||room.players.length!==2||!room.players.every(p=>p.picks)))return json({error:'現在のラウンドの公開後に記録してください。'},409);
            const round=existing?.round??room.round;
            const sequence=room.matches.filter(m=>m.relay&&m.round===round);
            if(existing && sequence.at(-1)?.id!==existing.id)return json({error:'後の試合が記録されているため、この結果は修正できません。'},409);
            const choices=existing?.choices??room.players.map(p=>p.picks!.slice());
            const before=relayState(choices,existing?sequence.slice(0,-1):sequence);
            if(before.finished)return json({error:'このラウンドの対戦は終了しています。'},409);
            if(!existing && body.battle!==before.battle)return json({error:'次の試合に進みました。画面を確認して入力し直してください。'},409);
            if(body.winner!==0&&body.winner!==1)return json({error:'勝った側を選んでください。'},400);
            const remaining=body.remaining;
            if(!Number.isInteger(remaining)||remaining<1||remaining>before.stocks[body.winner])return json({error:'勝者の残りストックは1〜'+before.stocks[body.winner]+'で入力してください。'},400);
            const jv3Eligible=remaining===3&&before.stocks.every(stock=>stock===3);
            if(body.jv3!==undefined&&typeof body.jv3!=='boolean'||body.jv3===true&&!jv3Eligible){
              return json({error:'JV3は両者3ストック開始で、勝者が3ストックを残した試合に記録できます。'},400);
            }
            const jv3=jv3Eligible&&(body.jv3===true||(body.jv3===undefined&&existing?.winner===body.winner&&existing?.jv3===true));
            if(!existing&&room.matches.length>=100)return json({error:'この部屋では100戦まで記録できます。'},400);
            const match:Match={id:body.entryId,author:member,pair:existing ? existing.pair ?? [0, 1] : pair,round,relay:true,...(jv3?{jv3:true}:{}),startingStocks:before.stocks.slice(),winner:body.winner,stocks:[body.winner===0?remaining:0,body.winner===1?remaining:0],fighters:before.fighters,choices,createdAt:existing?.createdAt??Date.now(),updatedAt:Date.now()};
            if(existing){
              room.matches[room.matches.indexOf(existing)]=match;
              if(round===room.round&&(existing.winner!==match.winner||existing.stocks[body.winner]!==remaining)){
                room.votes=room.votes?.filter(v=>v.round!==round||v.battle!==before.battle+1);
              }
            }else room.matches.push(match);
            if(round===room.round&&finished(room))completedRound=round;
          } else if (body.action === 'match') {
            if (!isId(body.entryId)) return json({ error: '記録をもう一度送信してください。' }, 400);
            const existing = room.matches.find(m => m.id === body.entryId);
            if(existing?.relay)return json({error:'勝ち抜き戦の記録形式で修正してください。'},400);
            if (existing && existing.author !== member) return json({ error: '記録の修正は入力した本人が行えます。' }, 403);
            if (!existing && (body.round !== room.round || room.players.length !== 2 || !room.players.every(p => p.picks))) return json({ error: 'キャラの公開後に記録できます。ラウンドが変わった場合は入力し直してください。' }, 409);
            if (body.winner !== null && ![-1, 0, 1].includes(body.winner)) return json({ error: '勝敗を選び直してください。' }, 400);
            if (!Array.isArray(body.stocks) || body.stocks.length !== 2 || !body.stocks.every((n: any) => n === null || (Number.isInteger(n) && n >= 0 && n <= 99))) return json({ error: '残りストックは0〜99の整数か未入力にしてください。' }, 400);
            const choices = existing?.choices || room.players.map(p => p.picks!.slice());
            if (!Array.isArray(body.fighters) || body.fighters.length !== 2 || !body.fighters.every((f: any, i: number) => f === null || (Number.isInteger(f) && choices[i].includes(f)))) return json({ error: '使用キャラは公開された3キャラから選んでください。' }, 400);
            if (body.winner === null && body.stocks.every((n: any) => n === null) && body.fighters.every((n: any) => n === null)) return json({ error: '勝敗・残りストック・使用キャラのいずれかを入力してください。' }, 400);
            if (!existing && room.matches.length >= 100) return json({ error: 'この部屋の記録は100戦までです。' }, 400);
            const match: Match = { id: body.entryId, author: member, pair: existing ? existing.pair ?? [0, 1] : pair, round: existing?.round || room.round, winner: body.winner, stocks: body.stocks, fighters: body.fighters, choices, createdAt: existing?.createdAt || Date.now(), updatedAt: Date.now() };
            if (existing) room.matches[room.matches.indexOf(existing)] = match;
            else room.matches.push(match);
          } else return json({ error: '不明な操作です。' }, 400);
        }
      }
      if (room.nextSeats || room.nextMatch) {
        const result = isPlaying(room) ? currentRelay(room) : null;
        if (result?.finished) {
          const next = nextMatchStatus(room, pair, result.winner!);
          if (!next.pair.length && !next.queue.length) prepareNextRound(room, members, next);
          else if (!next.confirmed.length) delete room.nextMatch;
        } else {
          delete room.nextSeats;
          delete room.nextMatch;
        }
      }
      const newcomers=room.players.filter(player=>!seatedBefore.has(player.token));
      if(newcomers.length){
        const entrances=await entranceEvents(newcomers);
        if(entrances.length)room.entrances=[...(room.entrances??[]),...entrances].slice(-12);
      }
      const db=env.DB!;
      const update=db.prepare('UPDATE rooms SET data=?,version=version+1 WHERE id=? AND version=?')
        .bind(JSON.stringify(room),body.id,row.version);
      const wolf=room.wolf;
      const miniResults=wolf?.phase==='result'&&!wolfWasFinished?await Promise.all(
        wolf.players.filter(player=>!members[player.member]?.left).map(async player=>{
          const result:OnlineWolfResult={game:'wolf-online',role:player.role,alive:player.alive,
            won:(player.role==='人狼'?'人狼':'村人')===wolf.winner,day:wolf.day,players:wolf.players.length};
          return [await digest(members[player.member].token),JSON.stringify(result)];
        })
      ):null;
      const awards=[];
      if(miniResults?.length)awards.push(db.prepare(`INSERT OR IGNORE INTO mini_game_results(player,id,result)
        SELECT json_extract(value,'$[0]'),?,json_extract(value,'$[1]') FROM json_each(?)
        WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND version=?)`)
        .bind('wolf:'+wolf!.id,JSON.stringify(miniResults),body.id,row.version));
      if(completedRound!==null)awards.push(db.prepare(`INSERT OR IGNORE INTO gacha_participation(player,mode,event)
          SELECT value,'draft',? FROM json_each(?)
          WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND version=?)`)
          .bind(body.id+':'+completedRound,JSON.stringify(pair.map(index=>members[index].token)),body.id,row.version));
      const result=awards.length?(await db.batch([...awards,update])).at(-1)!:await update.run();
      if (result.meta.changes) {
        if(body.action==='previewPicks'&&body.baseVersion!==undefined)return json({previewVersion:room.players[me].previewVersion});
        return json(view(room, token));
      }
    }
    return json({ error: 'もう一度お試しください。' }, 409);
  } catch {
    return json({ error: '通信に失敗しました。もう一度お試しください。' }, 500);
  }
}
