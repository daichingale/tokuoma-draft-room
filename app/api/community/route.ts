import {env} from 'cloudflare:workers';
import {communityIdentity,digest,discordConfigured} from '../../community/identity';
import {isRoomId,isUuid,tokyoDay,type Card,type Diary} from '../../community/shared';
import {relayState,type RelayMatch} from '../../relay';
import {readLobby} from '../omayowa/lobby';
import {profileDetails,type ProfileStats} from '../../community/profile-data';
import type {NavigationAccount,NavigationProfile} from '../../community/navigation-account';
import {collectProfileStats} from './profile-stats';
import {refreshProfileTitles} from './profile-titles';
import {titleCollection,titleLabel} from './title-catalog';

const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const error=(message:string,status:number)=>json({error:message},status);
const input=(value:unknown)=>typeof value==='string'?value.trim():'';
type Member={token:string;name:string;left?:boolean};
type SavedMatch=RelayMatch&{pair?:number[]};
async function roomFor(id:string){
  const row=await env.DB!.prepare('SELECT data FROM rooms WHERE id=? AND expires>?').bind(id,Date.now()).first<string>('data');
  if(!row)return null;
  const room=JSON.parse(row) as {members?:Member[];players:Member[];matches?:SavedMatch[]};
  return {members:room.members??room.players,matches:room.matches??[]};
}
type Own={id:string;name:string;bio:string;details:string;stats:string|null;title:string|null};
const ownProfile=(owner:string)=>env.DB!.prepare('SELECT id,name,bio,details,stats,title FROM community_profiles WHERE owner=?').bind(owner).first<Own>();

function navigationProfile(row:Pick<Own,'id'|'name'|'details'|'title'>):NavigationProfile{
  const {favorite,mains}=profileDetails(JSON.parse(row.details));
  return {id:row.id,name:row.name,icon:favorite??mains[0]??null,titleName:titleLabel(row.title)??null};
}

export async function GET(req:Request){
  try{
    const query=new URL(req.url).searchParams;
    const target=query.get('profile');
    if(query.get('mode')==='room'){
      const roomId=query.get('room'),boardId=query.get('board');
      const room=isRoomId(roomId)?await roomFor(roomId):null;
      const lobby=isUuid(boardId)?await env.DB!.prepare('SELECT lobby FROM omayowa_boards WHERE id=?').bind(boardId).first<string>('lobby'):null;
      const members=room?.members??(lobby?readLobby(lobby).members:[]);
      const token=req.headers.get('X-Player-Token');
      if(!isUuid(token)||!members.some(member=>member.token===token&&!('left' in member&&member.left)))return json({profiles:[]});
      const keys=await Promise.all(members.map(member=>digest(member.token)));
      const {results}=await env.DB!.prepare('SELECT id,name,room_key AS roomKey FROM community_profiles WHERE room_key IN (SELECT value FROM json_each(?))')
        .bind(JSON.stringify(keys)).all<{id:string;name:string;roomKey:string}>();
      return json({profiles:results.flatMap(({id,name,roomKey})=>{
        const member=keys.indexOf(roomKey);
        const person=members[member];
        return !person||('left' in person&&person.left)?[]:[{id,name,member,roomName:person.name}];
      })});
    }
    const user=await communityIdentity(req);
    if(query.get('mode')==='account'){
      const profile=user?await env.DB!.prepare('SELECT id,name,details,title FROM community_profiles WHERE owner=?')
        .bind(user.userId).first<Pick<Own,'id'|'name'|'details'|'title'>>():null;
      return json({provider:user?.provider??null,profile:profile?navigationProfile(profile):null} satisfies NavigationAccount);
    }
    const me=user?await ownProfile(user.userId):null;
    const profile=isUuid(target)?await env.DB!.prepare('SELECT id,name,bio,details,stats,title,visits,milestones FROM community_profiles WHERE id=?')
      .bind(target).first<Own&{visits:number;milestones:string}>():null;
    const friendsPage=query.get('myFriends')==='1';
    const friends=me&&(friendsPage||profile)?await env.DB!.prepare(`SELECT p.id,p.name,p.details,p.title
      FROM community_friends f JOIN community_profiles p ON p.id=f.friend
      WHERE f.profile=? AND (? IS NULL OR f.friend=?) ORDER BY f.created DESC,p.id`)
      .bind(me.id,friendsPage?null:profile!.id,friendsPage?null:profile!.id)
      .all<Pick<Own,'id'|'name'|'details'|'title'>>():null;
    const [diaries,profiles,intros,titles]=await env.DB!.batch([
      env.DB!.prepare(`SELECT d.id,d.author,p.name,d.body,d.card,d.created FROM community_diaries d JOIN community_profiles p ON p.id=d.author
        WHERE (? IS NULL OR d.author=?) ORDER BY d.created DESC LIMIT 30`).bind(target,target),
      env.DB!.prepare('SELECT id,name,bio,details,title FROM community_profiles WHERE ? IS NULL ORDER BY name LIMIT 60').bind(target),
      env.DB!.prepare(`SELECT i.author,p.name,i.body,i.approved FROM community_introductions i JOIN community_profiles p ON p.id=i.author
        WHERE i.target=? AND (i.approved=1 OR i.target=? OR i.author=?) ORDER BY i.approved,i.author LIMIT 60`).bind(target,me?.id??null,me?.id??null),
      env.DB!.prepare('SELECT title FROM community_profile_titles WHERE profile=? AND profile=?').bind(me?.id??null,target),
    ]);
    return json({signedIn:!!user,provider:user?.provider??null,discordAvailable:discordConfigured(),me:me?{id:me.id,name:me.name,bio:me.bio,
      details:profileDetails(JSON.parse(me.details)),showStats:me.stats!==null,navigation:navigationProfile(me)}:null,day:tokyoDay(),profile:profile?{...profile,titleName:titleLabel(profile.title)??null,details:profileDetails(JSON.parse(profile.details)),stats:profile.stats?JSON.parse(profile.stats):null,milestones:JSON.parse(profile.milestones)}:null,
      friends:friendsPage?(friends?.results??[]).map(navigationProfile):[],
      isFriend:!friendsPage&&!!friends?.results.length,
      titleCollection:profile?.id===me?.id&&me?titleCollection((titles.results as {title:string}[]).map(row=>row.title)):[],
      profiles:(profiles.results as Pick<Own,'id'|'name'|'bio'|'details'|'title'>[]).map(row=>({...row,titleName:titleLabel(row.title)??null,details:profileDetails(JSON.parse(row.details))})),intros:intros.results,diaries:(diaries.results as (Omit<Diary,'card'>&{card:string})[]).map(diary=>{
        const {names,picks,winner,round}=JSON.parse(diary.card) as Card;
        return {...diary,card:{names,picks,winner,round}};
      })});
  }catch{return error('交流ページを読み込めませんでした。',500);}
}

export async function POST(req:Request){
  try{
    if(req.headers.get('Origin')!==new URL(req.url).origin)return error('このページから操作してください。',403);
    const data=await req.json() as Record<string,unknown>;
    const user=await communityIdentity(req);
    if(data.action==='linkRoomProfile'){
      const token=req.headers.get('X-Player-Token');
      if(!isUuid(token))return error('プレイヤー情報を確認できません。',400);
      const key=await digest(token);
      if(user){
        await env.DB!.batch([
          env.DB!.prepare('UPDATE community_profiles SET room_key=NULL WHERE room_key=? AND owner<>?').bind(key,user.userId),
          env.DB!.prepare('UPDATE community_profiles SET room_key=? WHERE owner=? AND room_key IS NOT ?').bind(key,user.userId,key),
        ]);
      }else{
        await env.DB!.prepare('UPDATE community_profiles SET room_key=NULL WHERE room_key=?').bind(key).run();
      }
      return json({ok:true});
    }
    if(!user)return error('ログインしてください。',401);
    const me=await ownProfile(user.userId);
    if(data.action==='profile'){
      const name=input(data.name),bio=input(data.bio);
      if(!name||name.length>24||bio.length>300)return error('名前は24文字、自己紹介は300文字までです。',400);
      const token=req.headers.get('X-Player-Token');
      const key=isUuid(token)?await digest(token):null;
      const details=data.details===undefined?me?.details??'{}':JSON.stringify(profileDetails(data.details));
      let stats=me?.stats??null;
      if(data.showStats===false)stats=null;
      if(data.showStats===true){
        if(!isUuid(token))return error('このブラウザの戦績を確認できません。',400);
        const latest=await collectProfileStats(token);
        const previous=stats?JSON.parse(stats) as ProfileStats:null;
        if(latest.games||!previous?.games)stats=JSON.stringify(latest);
      }
      await env.DB!.batch([
        env.DB!.prepare('UPDATE community_profiles SET room_key=NULL WHERE room_key=? AND owner<>?').bind(key,user.userId),
        env.DB!.prepare(`INSERT INTO community_profiles(id,owner,name,bio,room_key,details,stats) VALUES (?,?,?,?,?,?,?)
          ON CONFLICT(owner) DO UPDATE SET name=excluded.name,bio=excluded.bio,details=excluded.details,stats=excluded.stats,room_key=coalesce(excluded.room_key,community_profiles.room_key)`)
          .bind(crypto.randomUUID(),user.userId,name,bio,key,details,stats),
      ]);
      return json({ok:true});
    }
    if(!me)return error('先にプロフィールを作成してください。',403);
    if(data.action==='setFriend'){
      const target=data.target;
      if(!isUuid(target)||target===me.id||typeof data.enabled!=='boolean')return error('登録するプロフィールを確認してください。',400);
      if(data.enabled){
        const result=await env.DB!.prepare(`INSERT INTO community_friends(profile,friend,created)
          SELECT ?,id,? FROM community_profiles WHERE id=? ON CONFLICT(profile,friend) DO NOTHING`)
          .bind(me.id,Date.now(),target).run();
        if(!result.meta.changes){
          const exists=await env.DB!.prepare('SELECT 1 FROM community_profiles WHERE id=?').bind(target).first();
          if(!exists)return error('プロフィールが見つかりません。',404);
        }
      }else{
        await env.DB!.prepare('DELETE FROM community_friends WHERE profile=? AND friend=?').bind(me.id,target).run();
      }
      return json({ok:true});
    }
    if(data.action==='refreshProfileTitles'){
      const token=req.headers.get('X-Player-Token');
      await refreshProfileTitles(me,isUuid(token)?token:null);
      return json({ok:true});
    }
    if(data.action==='equipProfileTitle'){
      const title=data.title;
      if(title!==null&&(typeof title!=='string'||!titleLabel(title)))return error('称号を確認してください。',400);
      const updated=await env.DB!.prepare(`UPDATE community_profiles SET title=? WHERE id=?
        AND (? IS NULL OR EXISTS (SELECT 1 FROM community_profile_titles WHERE profile=? AND title=?))`)
        .bind(title,me.id,title,me.id,title).run();
      return updated.meta.changes?json({ok:true}):error('獲得した称号を選んでください。',409);
    }
    if(data.action==='refreshProfileStats'){
      const token=req.headers.get('X-Player-Token');
      if(!me.stats||!isUuid(token))return error('プロフィール設定で戦績を公開してください。',400);
      const latest=await collectProfileStats(token);
      if(!latest.games&&(JSON.parse(me.stats) as ProfileStats).games){
        return error('このブラウザに対戦記録がありません。戦績を引き継いでから更新してください。',409);
      }
      await env.DB!.prepare('UPDATE community_profiles SET stats=? WHERE id=? AND stats IS NOT NULL')
        .bind(JSON.stringify(latest),me.id).run();
      return json({ok:true});
    }
    if(data.action==='visit'){
      if(!isUuid(data.target)||data.target===me.id)return json({ok:true});
      const day=tokyoDay();
      const key=await digest(JSON.stringify([day,me.id,data.target]));
      await env.DB!.batch([
        env.DB!.prepare('DELETE FROM community_visits WHERE day<?').bind(day),
        env.DB!.prepare(`UPDATE community_profiles SET visits=visits+1,
          milestones=CASE WHEN visits+1 IN (10,50) OR (visits+1)%100=0 THEN json_insert(
            CASE WHEN json_array_length(milestones)>=10 THEN json_remove(milestones,'$[0]') ELSE milestones END,
            '$[#]',json_object('number',visits+1,'name',?)) ELSE milestones END
          WHERE id=? AND NOT EXISTS(SELECT 1 FROM community_visits WHERE key=?)`).bind(me.name,data.target,key),
        env.DB!.prepare('INSERT OR IGNORE INTO community_visits(key,day) SELECT ?,? WHERE EXISTS(SELECT 1 FROM community_profiles WHERE id=?)')
          .bind(key,day,data.target),
      ]);
      return json({ok:true});
    }
    if(data.action==='introduce'){
      const body=input(data.body);
      if(!isUuid(data.target)||data.target===me.id||!body||body.length>240)return error('紹介文は1〜240文字で入力してください。',400);
      const saved=await env.DB!.prepare(`INSERT INTO community_introductions(author,target,body)
        SELECT ?,id,? FROM community_profiles WHERE id=? ON CONFLICT(author,target) DO UPDATE SET body=excluded.body,approved=0`)
        .bind(me.id,body,data.target).run();
      return saved.meta.changes?json({ok:true}):error('プロフィールが見つかりません。',404);
    }
    if(data.action==='approve'||data.action==='hideIntroduction'){
      if(!isUuid(data.author))return error('紹介文が見つかりません。',404);
      await env.DB!.prepare('UPDATE community_introductions SET approved=? WHERE author=? AND target=?')
        .bind(data.action==='approve'?1:0,data.author,me.id).run();
      return json({ok:true});
    }
    if(data.action==='deleteIntroductions'){
      if(data.all===true){
        const deleted=await env.DB!.prepare('DELETE FROM community_introductions WHERE target=?').bind(me.id).run();
        return json({deleted:deleted.meta.changes});
      }
      const authors=data.authors;
      if(!Array.isArray(authors)||!authors.length||authors.length>60||!authors.every(isUuid)){
        return error('削除する紹介文を選んでください。',400);
      }
      const deleted=await env.DB!.prepare('DELETE FROM community_introductions WHERE target=? AND author IN (SELECT value FROM json_each(?))')
        .bind(me.id,JSON.stringify(authors)).run();
      return json({deleted:deleted.meta.changes});
    }
    if(data.action==='deleteDiary'){
      await env.DB!.prepare('DELETE FROM community_diaries WHERE id=? AND author=?').bind(input(data.id),me.id).run();
      return json({ok:true});
    }
    if(data.action==='diary'){
      const body=input(data.body),round=data.round;
      if(!isRoomId(data.room)||typeof round!=='number'||!Number.isInteger(round)||!body||body.length>700)return error('日記は1〜700文字で入力してください。',400);
      const token=req.headers.get('X-Player-Token');
      const room=await roomFor(data.room);
      const matches=room?.matches.filter(match=>match.relay&&match.round===round);
      const first=matches?.[0];
      const pair=first?.pair??[0,1];
      if(!room||!first||!matches||!pair.some(member=>room.members[member]?.token===token))return error('参加した対戦の結果画面から日記を書いてください。',403);
      const result=relayState(first.choices,matches);
      if(!result.finished)return error('ラウンド終了後に日記を書けます。',409);
      const card:Card={round,names:pair.map(member=>room.members[member]?.name??'プレイヤー'),picks:first.choices,winner:result.winner};
      await env.DB!.prepare(`INSERT INTO community_diaries(id,author,room,round,card,body,created) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(author,room,round) DO UPDATE SET body=excluded.body,card=excluded.card`)
        .bind(crypto.randomUUID(),me.id,data.room,round,JSON.stringify({...card,authorSide:pair.findIndex(member=>room.members[member]?.token===token)}),body,Date.now()).run();
      return json({ok:true});
    }
    return error('操作を確認してください。',400);
  }catch{return error('保存できませんでした。時間をおいてお試しください。',500);}
}
