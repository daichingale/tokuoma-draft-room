'use client';
import {SeatAvatar} from './seat-avatar';
import {useEffect,useRef,useState} from 'react';
import {fighters} from './fighters';
import {roundRecap} from './round-recap';
import ShareText from './share-text';
import {isMatchMilestone} from './community/shared';
import {FighterImage} from './fighter-image';
import {StatsTables} from './room-stats';
import {relayState, roundStreaks, selectionPools, type RoundStreak, type DraftSnapshot, type RelayMatch} from './relay';
type Act=(action:string,extra?:Record<string,unknown>)=>Promise<boolean>;
type RecordedMatch=RelayMatch & {jv3?:boolean; pair?: number[]; author: number; updatedAt: number };

function StockSummary({names,choices,takenBySide}:{
 names:string[];
 choices:number[][];
 takenBySide:(number|null)[][];
}){
 return <>
   <h3 className="stock-summary-title">キャラ別に取ったストック</h3>
   <div className="stock-summary">
     {names.map((name,side)=><section className="stock-summary-side" key={side}>
       <h4>{name}</h4>
       <ol>
         {choices[side].map((fighter:number,index:number)=>{
           const taken=takenBySide[side][index];
           return <li key={fighter}>
             <FighterImage fighter={fighter}/>
             <strong>{fighters[fighter]}</strong>
             {taken===null?<small>出番なし</small>:<div className="stock-summary-score">{taken}<small> ストック</small></div>}
           </li>;
         })}
       </ol>
     </section>)}
   </div>
 </>;
}

function StreakResult({streaks,members}:{streaks?:RoundStreak[];members:{name:string}[]}){
 const milestones=streaks?.filter(streak=>streak.count>=2);
 if(!milestones?.length)return null;
 return <ul className="round-streaks" aria-label="ラウンドの連勝・連敗">
   {milestones.map(({member,count,outcome})=><li key={member} data-outcome={outcome}>
     <strong>{members[member]?.name??'プレイヤー'}、{count}{outcome==='win'?'連勝達成！！':'連敗確定！！'}</strong>
   </li>)}
 </ul>;
}

export default function MatchLog({roomId,room,act,busy,view,onEdit,profiles}:{roomId:string;profiles:Record<number,string>;room:any;act:Act;busy:boolean;view:'play'|'records';onEdit:()=>void}){
 const matches:RecordedMatch[]=room.matches??[];
 const matchNumbers=new Map(matches.map((match,index)=>[match.id,index+1]));
 const diaryLink=(round:number)=>`/community?room=${roomId}&round=${round}`;
 const current=matches.filter(m=>m.relay&&m.round===room.round);
 const [editing,setEditing]=useState<any>(null),[winner,setWinner]=useState<number|null>(null),[remaining,setRemaining]=useState(''),[entryId,setEntryId]=useState(''),[message,setMessage]=useState('');
 const [jv3,setJv3]=useState(false);
 const entryHeading=useRef<HTMLDivElement>(null);
 const stockEntry=useRef<HTMLDivElement>(null);
 const winnerButtons=useRef<HTMLDivElement>(null);
 const canRecord=room.me>=0;
 const displayedPair=editing?(editing.pair??[0,1]):room.pair;
 const displayedPlayers=displayedPair.map((member:number)=>room.members[member]);
 const choices=editing?.choices||room.players.map((p:any)=>p.picks||[]);
 const sequence=editing?matches.filter((m:any)=>m.relay&&m.round===editing.round):current;
 const before=relayState(choices,editing?sequence.slice(0,sequence.findIndex((m:any)=>m.id===editing.id)):sequence);
 const canSave=winner!==null&&Number(remaining)>=1&&Number(remaining)<=before.stocks[winner];
 function jumpToInput(){
   const section=winner===null?winnerButtons.current:stockEntry.current;
   section?.scrollIntoView({block:'center'});
   section?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
 }
 function clear(){setEditing(null);setWinner(null);setRemaining('');setEntryId('');setJv3(false);}
 useEffect(()=>{clear();setMessage('');},[room.round,room.reveal,current.length,current.at(-1)?.updatedAt]);
 function edit(m:any){
   onEdit();
   setEditing(m);setWinner(m.winner);setRemaining(String(m.stocks[m.winner]));setEntryId(m.id);setJv3(m.jv3===true);setMessage('');
   requestAnimationFrame(()=>entryHeading.current?.focus());
 }
 function selectWinner(side:number){
   if(winner!==side){setRemaining('');setJv3(false);}
   setWinner(side);
   setMessage('');
   if(window.matchMedia('(max-width:760px)').matches){
     stockEntry.current?.scrollIntoView({block:'nearest'});
   }
 }
 async function save(e:React.FormEvent){e.preventDefault();if(busy||!canSave)return;const id=entryId||crypto.randomUUID();setEntryId(id);if(await act('match',{relay:true,entryId:id,round:editing?.round??room.round,battle:before.battle,winner,remaining:Number(remaining),jv3})){clear();setMessage('記録しました');}else setMessage('保存できませんでした。画面上部のエラーを確認してください。');}
 const currentRecords=matches.filter((m:any)=>m.round===room.round);
 const drafts:DraftSnapshot[]=room.drafts??[];
 const draftsByRound=new Map(drafts.map(draft=>[draft.round,draft]));
 const previousRounds=new Map<number,RecordedMatch[]>();
 for(const draft of drafts){
   if(draft.round!==room.round)previousRounds.set(draft.round,[]);
 }
 for(const match of matches){
   if(match.round===room.round)continue;
   const records=previousRounds.get(match.round);
   if(records)records.push(match);
   else previousRounds.set(match.round,[match]);
 }
 const relayRounds=new Map<number,ReturnType<typeof relayState>>();
 for(const [round,records] of [...previousRounds,[room.round,current] as const]){
   const relayRecords=records.filter(m=>m.relay);
   if(relayRecords.length)relayRounds.set(round,relayState(relayRecords[0].choices,relayRecords));
 }
 const streaks=roundStreaks([...relayRounds].map(([round,result])=>({
   round,winner:result.winner,
   pair:round===room.round?room.pair:draftsByRound.get(round)?.pair??previousRounds.get(round)?.find(record=>record.relay)?.pair??[0,1],
 })));
 const games=[...relayRounds.values()].flatMap(result=>result.games);
 const pools=selectionPools(drafts,matches);
 const currentResult=relayRounds.get(room.round);
 const recap=currentResult?roundRecap(room.round,room.pair.map((member:number)=>room.members[member]?.name??'プレイヤー'),
   current[0]?.choices??[],currentResult):null;
 const currentTaken=new Map(current.map((match,index)=>[match.id,currentResult?.games[index]?.taken]));

 function renderRecord(match:RecordedMatch,taken?:[number,number]) {
   const relayMatches=match.relay?matches.filter(item=>item.relay&&item.round===match.round):[];
   const battleNumber=match.relay?relayMatches.findIndex(item=>item.id===match.id)+1:matches.indexOf(match)+1;
   const canEdit=canRecord&&match.author===room.member&&relayMatches.at(-1)?.id===match.id;
   return <article className="battle-row" key={match.id}>
     <div className="battle-index">{battleNumber}戦目<small>R{match.round}</small></div>
     <div className="battle-pair">{(match.pair??[0,1]).map((member,i)=>{
       const fighter=match.fighters[i];
       const winner=match.winner===i;
       return <div key={i} className={'battle-person '+(winner?'win':match.winner!==null&&match.winner>=0?'loss':'')}>
         {fighter!=null?<FighterImage fighter={fighter}/>:<span className="no-fighter">?</span>}
         <div><small>{room.members[member]?.name}{member===room.member?'（あなた）':''}</small><b>{fighter!=null?fighters[fighter]:'未記録'}</b></div>
         <div className="battle-result">
           <b>{match.winner===null?'—':match.winner===-1?'引分':winner?'勝ち':'負け'}</b>
           {taken&&<strong className="battle-taken">取った {taken[i]}ストック</strong>}
           {match.stocks[i]!=null&&<small>残り {match.stocks[i]}</small>}
         </div>
       </div>;
     })}</div>
     {match.jv3&&<strong className="community-milestone">JV3</strong>}
     {canEdit&&<button type="button" className="edit-result-button" disabled={busy} onClick={()=>edit(match)}>結果を修正</button>}
   {isMatchMilestone(matchNumbers.get(match.id)??0)&&<strong className="community-milestone">キリ番 · 部屋の{matchNumbers.get(match.id)}戦目</strong>}
   </article>;
 }
 return <section className="panel compact-log" id="tokuoma-score"><div className="log-title"><h2>{view==='records'?'結果・戦績':'このラウンドの対戦'} <small>ストック引継ぎ</small></h2><span>各キャラ3ストック</span></div>
 {view==='play'&&(room.reveal||currentRecords.length>0)&&<section className="current-results" aria-labelledby="tokuoma-current-results">
   <h3 id="tokuoma-current-results">現在の結果 <small>{currentRecords.length}戦記録</small></h3>
   {currentResult&&<div className="current-stock-totals" role="group" aria-label="このラウンドで取ったストックの合計" aria-live="polite">
     {room.pair.map((member:number,side:number)=><div key={member}>
       <strong>{room.members[member]?.name}</strong>
       <span>取った <b>{currentResult.games.reduce((total,game)=>total+game.taken[side],0)}</b>ストック</span>
     </div>)}
   </div>}
   {currentRecords.length>0?
     <div className="battle-history current-battle-history">{[...currentRecords].reverse().map(match=>renderRecord(match,currentTaken.get(match.id)))}</div>:
     <p className="muted">結果を記録すると、ここに表示されます。</p>}
 </section>}
 {view==='play'&&before.finished&&<div className="relay-finished">
   <div role="status" className="avatar-victory"><SeatAvatar key={room.round} member={room.members[displayedPair[before.winner!]]} motion="win" profileHref={profiles[displayedPair[before.winner!]]} profileName={displayedPlayers[before.winner!]?.name}/><b>{displayedPlayers[before.winner!]?.name} の勝ち</b></div>
   <StreakResult streaks={streaks.get(room.round)} members={room.members}/>
   <a className="secondary next-seat-link" href="#tokuoma-next-round">次の席を確認する ↑</a>
   {displayedPair.includes(room.member)&&<a href={diaryLink(room.round)}>この対戦を日記にする</a>}
   {recap&&<ShareText key={recap} label="ラウンド結果を共有" text={recap}/>}
   <StockSummary names={displayedPlayers.map((p:{name:string})=>p.name)} choices={choices} takenBySide={before.taken}/>
 </div>}
 {view==='play'&&((room.reveal||editing)?before.finished?null:!canRecord?<div className="quick-sides">
 {displayedPlayers.map((p:{name:string},i:number)=><div key={i} className="quick-side">
   <div className="quick-name">{p.name}</div>
   <div className="relay-active"><FighterImage fighter={before.fighters[i]!}/><b>{fighters[before.fighters[i]!]}</b><strong>{before.stocks[i]}<small> ストック開始</small></strong></div>
 </div>)}
 </div>:<form onSubmit={save} className="quick-match"><div className="quick-heading" ref={entryHeading} tabIndex={-1}><b>{editing?'結果の修正：':''}{before.battle}戦目</b>{editing&&<button type="button" className="text-button" onClick={clear}>キャンセル</button>}<small>① 勝った人を選ぶ → ② 残りストックを選ぶ</small></div><fieldset disabled={busy}><div className="quick-sides" ref={winnerButtons}>{displayedPlayers.map((p:{name:string},i:number)=><div key={i} className={'quick-side '+(winner===i?'win':winner!==null?'loss':'')}><div className="quick-name">{p.name}{displayedPair[i]===room.member&&<small>あなた</small>}</div><div className="relay-order">{choices[i].map((f:number,j:number)=><span key={f} className={j<before.indices[i]?'eliminated':j===before.indices[i]?'current':'waiting'}><FighterImage fighter={f}/><small>{j+1}</small></span>)}</div><div className="relay-active"><FighterImage fighter={before.fighters[i]!}/><b>{fighters[before.fighters[i]!]}</b><strong>{before.stocks[i]}<small> ストック開始</small></strong></div><button type="button" className="win-button" aria-pressed={winner===i} aria-label={p.name+'の勝ち'} onClick={()=>selectWinner(i)}>{winner===i?'✓ 勝者に選択中':'この人が勝ち'}</button></div>)}</div><div className="relay-save"><div className="stock-entry" ref={stockEntry}><h3 id="stock-entry-title">{winner===null?'勝者の残りストック':displayedPlayers[winner].name+' の残りストック'}</h3><p>{winner===null?'先に、勝った人のボタンを押してください。':'試合終了時に残っていたストックを選んでください。'}</p><div className="stock-choices" role="group" aria-labelledby="stock-entry-title">{[1,2,3].map(n=><button type="button" key={n} aria-pressed={remaining===String(n)} disabled={winner===null||n>before.stocks[winner]} title={winner!==null&&n>before.stocks[winner]?'開始時のストック数を超えるため選べません':undefined} onClick={()=>{setRemaining(String(n));if(n!==3)setJv3(false);}}><b>{n}</b><span>ストック</span></button>)}</div>{winner!==null&&before.stocks[winner]<3&&<small className="stock-limit">開始時は{before.stocks[winner]}ストック</small>}
{remaining==='3'&&before.stocks.every(stock=>stock===3)&&<label className="match-jv3">
  <input type="checkbox" checked={jv3} onChange={event=>setJv3(event.target.checked)}/>
  JV3（ノーダメージの3タテ）
</label>}
</div><button key={winner===null?'winner':canSave?'save':'stocks'} className={`primary round-action save-action${canSave?'':' input-jump'}`} type={canSave?'submit':'button'} onClick={canSave?undefined:jumpToInput}>{busy?'保存中…':winner===null?'勝った人を選んでください ↑':!canSave?'残りストックを選んでください ↑':editing?'修正内容を保存':`残り${remaining}ストックで記録 →`}</button></div></fieldset><div role="status" className="log-message">{message}</div></form>:<p className="muted">キャラの公開後に記録できます。</p>)}
 {view==='records'&&currentRecords.length===0&&previousRounds.size===0&&<p>試合を記録すると、ここに結果が並びます。</p>}
 {view==='records'&&recap&&<ShareText key={recap} label="ラウンド結果を共有" text={recap}/>}
 {view==='records'&&currentResult?.finished&&room.pair.includes(room.member)&&<a href={diaryLink(room.round)}>この対戦を日記にする</a>}
 {view==='records'&&currentRecords.length>0&&<div className="battle-history">{currentRecords.map(match=>renderRecord(match,currentTaken.get(match.id)))}</div>}
 {view==='records'&&previousRounds.size>0&&<details className="past-records">
   <summary>過去の対戦履歴 <span>{previousRounds.size}ラウンド</span></summary>
   {[...previousRounds].sort(([a],[b])=>b-a).map(([round,records])=>{
     const draft=draftsByRound.get(round);
     const reference=records.find(record=>record.relay)??records[0];
     const names=(draft?.pair??reference?.pair??[0,1]).map(member=>room.members[member]?.name??'プレイヤー');
     const result=relayRounds.get(round);
     const previousRecap=result&&reference?roundRecap(round,names,reference.choices,result):null;
     const outcome=result?.winner!=null?names[result.winner]+' の勝ち':result?'記録分の集計':records.length?'旧形式':'対戦記録なし';
     return <details className="past-round" key={round}>
       <summary><strong>ラウンド {round}</strong><span>{names.join(' vs ')}</span><small>{outcome} · {records.length}試合</small></summary>
       <div className="past-round-content">
         <StreakResult streaks={streaks.get(round)} members={room.members}/>
         <div className="past-draft">
           {names.map((name,side)=>{
             const picks=draft?.picks[side]??reference?.choices[side]??[];
             const candidates=draft?.candidates[side]??picks;
             return <section key={side}>
               <h4>{name} の{draft?'候補':'選出'}</h4>
               <ul>{candidates.map(fighter=>{
                 const order=picks.indexOf(fighter);
                 return <li key={fighter} className={order<0?'unpicked':''}>
                   <FighterImage fighter={fighter}/><strong>{fighters[fighter]}</strong>
                   <small>{order<0?'× 未選出':'出場 '+(order+1)}</small>
                 </li>;
               })}
               {!draft&&picks.length===3&&<li className="unpicked">未選出2体 · 記録なし</li>}</ul>
             </section>;
           })}
         </div>
         {result?<StockSummary names={names} choices={reference!.choices} takenBySide={result.taken}/>
           :records.length>0&&<p className="muted">このラウンドは旧形式のため、取ったストック数は集計できません。</p>}
         {result&&result.games.length<records.length&&<p className="muted">ストック引継ぎ形式の記録を集計しています。</p>}
         {previousRecap&&<ShareText key={previousRecap} label="ラウンド結果を共有" text={previousRecap}/>}
         {result?.finished&&(reference?.pair??[0,1]).includes(room.member)&&<a href={diaryLink(round)}>この対戦を日記にする</a>}
         <div className="battle-history">{records.map(match=>renderRecord(match))}</div>
       </div>
     </details>;
   })}
 </details>}
 {view==='records'&&(pools.length>0||games.length>0)&&<details className="past-records room-stats">
   <summary>部屋の戦績 <span>選出 {drafts.length}ラウンド · 対戦 {games.length}試合</span></summary>
   <StatsTables pools={pools} games={games}/>
 </details>}
 </section>;
}
