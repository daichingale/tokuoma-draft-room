import type {MiniResult} from '../../mini-game-results';
import {digest} from '../../community/identity';
import {env} from 'cloudflare:workers';
import {profileDetails,type ProfileStats} from '../../community/profile-data';
import {profileTitles} from './title-catalog';
import {titleProgress,type SocialProgress} from './title-progress';
import {collectProfileStats,type ProfileRound} from './profile-stats';

type DiaryFact={room:string;round:number;created:number;length:number;winner:number|null;authorSide:number|null};
export async function refreshProfileTitles(profile:{id:string;details:string;stats:string|null},token:string|null){
  const rounds:ProfileRound[]=[];
  const phrases=new Set<string>();
  let comments=0,presets=0,spectatorComments=0;
  const [[record,diaries],stats,miniGames]=await Promise.all([
    env.DB!.batch([
      env.DB!.prepare(`SELECT visits,
        (SELECT count(*) FROM community_introductions WHERE author=p.id AND approved=1) AS introductions,
        (SELECT count(*) FROM community_introductions WHERE target=p.id AND approved=1) AS received,
        (SELECT count(*) FROM community_introductions WHERE author=p.id AND approved=1 AND length(body)>=100) AS longIntroductions,
        (SELECT count(*) FROM community_introductions WHERE target=p.id AND approved=1 AND length(body)>=100) AS longReceived,
        length(trim(p.bio)) AS bioLength,
        (SELECT count(*) FROM community_friends WHERE profile=p.id) AS friends,
        (SELECT count(*) FROM community_friends f WHERE f.profile=p.id
          AND EXISTS (SELECT 1 FROM community_diaries WHERE author=f.friend)) AS diaristFriends,
        (p.stats IS NOT NULL) AS publishedStats
        FROM community_profiles p WHERE p.id=?`).bind(profile.id),
      env.DB!.prepare(`SELECT room,round,created,length(body) AS length,json_extract(card,'$.winner') AS winner,
        json_extract(card,'$.authorSide') AS authorSide FROM community_diaries WHERE author=?`).bind(profile.id),
    ]),
    token?collectProfileStats(token,round=>rounds.push(round),activity=>{
      comments+=activity.total;
      presets+=activity.presets;
      spectatorComments+=activity.spectator;
      for(const phrase of activity.phrases)phrases.add(phrase);
    }):null,
    token?digest(token).then(key=>env.DB!.prepare('SELECT result FROM mini_game_results WHERE player=?')
      .bind(key).all<{result:string}>()):null,
  ]);
  const row=record.results[0] as Pick<SocialProgress,'visits'|'introductions'|'received'|'friends'|'diaristFriends'|'publishedStats'|'longIntroductions'|'longReceived'|'bioLength'>|undefined;
  if(!row)return;
  const diaryFacts=diaries.results as DiaryFact[];
  const sides=new Map(rounds.map(round=>[round.room+':'+round.records[0].round,round.side]));
  const diaryDays=new Map<string,number>();
  let wonDiaries=0,lostDiaries=0;
  for(const diary of diaryFacts){
    const side=diary.authorSide??sides.get(diary.room+':'+diary.round);
    if((side===0||side===1)&&(diary.winner===0||diary.winner===1)){
      if(side===diary.winner)wonDiaries++;else lostDiaries++;
    }
    const day=new Date(diary.created+9*3_600_000).toISOString().slice(0,10);
    diaryDays.set(day,(diaryDays.get(day)??0)+1);
  }
  const social:SocialProgress={...row,comments,presets,presetVariety:phrases.size,spectatorComments,diaries:diaryFacts.length,diaryRooms:new Set(diaryFacts.map(diary=>diary.room)).size,
    diaryDays:diaryDays.size,longDiaries:diaryFacts.filter(diary=>diary.length>=300).length,wonDiaries,lostDiaries,
    diaryDayMax:Math.max(0,...diaryDays.values())};
  const details=profileDetails(JSON.parse(profile.details));
  const progress=titleProgress(details,stats,rounds,social,miniGames?.results.map(row=>JSON.parse(row.result) as MiniResult));
  const saved=profile.stats?JSON.parse(profile.stats) as ProfileStats:null;
  // Earlier published aggregates can prove totals on another browser without replacing per-game evidence.
  const previous=saved?titleProgress(details,saved,[],social):null;
  const earned=profileTitles.filter(title=>title.earned(progress)||(previous!==null&&title.earned(previous))).map(title=>title.id);
  await env.DB!.prepare(`INSERT OR IGNORE INTO community_profile_titles(profile,title)
    SELECT ?,value FROM json_each(?)`).bind(profile.id,JSON.stringify(earned)).run();
}
