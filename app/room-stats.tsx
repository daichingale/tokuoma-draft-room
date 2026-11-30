'use client';
import {useState} from 'react';
import {fighters} from './fighters';
import {FighterImage,fighterNumber} from './fighter-image';
import type {relayState,StatsPool} from './relay';

export type StatsGame=ReturnType<typeof relayState>['games'][number] & {perspective?:0|1;opponent?:string};
type FighterTotals={draws:number;selected:number;totalSelected:number;wins:number;losses:number;taken:number;lost:number};
type Matchup={pair:[number,number];wins:[number,number];taken:[number,number]};

const sortOptions = [
 ['number','キャラ番号順'],
 ['games','対戦数が多い順'],
 ['taken','奪ったストックが多い順'],
 ['lost','奪われたストックが多い順'],
 ['selection','選出率が高い順'],
 ['wins','勝ち数が多い順'],
] as const;
type SortBy=typeof sortOptions[number][0];
const sortValue:Record<SortBy,(entry:FighterTotals)=>number>={
 number:()=>0,
 games:entry=>entry.wins+entry.losses,
 taken:entry=>entry.taken,
 lost:entry=>entry.lost,
 selection:entry=>entry.draws?entry.selected/entry.draws:-1,
 wins:entry=>entry.wins,
};

function StatsFighter({fighter}:{fighter:number}){
 return <span className="stats-fighter"><FighterImage fighter={fighter}/>{fighters[fighter]}</span>;
}

export function StatsTables({pools,games,personal=false,selectedFighter}:{pools:StatsPool[];games:StatsGame[];personal?:boolean;selectedFighter?:number}) {
 const [sortBy,setSortBy]=useState<SortBy>('games');
 const totals=new Map<number,FighterTotals>();
 const positions=Array.from({length:3},()=>({games:0,wins:0,taken:0,lost:0}));
 const matchups=new Map<string,Matchup>();
 function getTotals(fighter:number){
   let entry=totals.get(fighter);
   if(!entry){
     entry={draws:0,selected:0,totalSelected:0,wins:0,losses:0,taken:0,lost:0};
     totals.set(fighter,entry);
   }
   return entry;
 }
 for(const pool of pools){
   for(const fighter of pool.picks)getTotals(fighter).totalSelected++;
   for(const fighter of pool.candidates){
     const entry=getTotals(fighter);
     entry.draws++;
     if(pool.picks.includes(fighter))entry.selected++;
   }
 }
 for(const game of games){
   game.fighters.forEach((fighter,side)=>{
     if(game.perspective!==undefined&&side!==game.perspective)return;
     const entry=getTotals(fighter);
     if(side===game.winner)entry.wins++;
     else entry.losses++;
     entry.taken+=game.taken[side];
     entry.lost+=game.taken[1-side];
     const position=positions[game.positions?.[side]];
     if(position){
       position.games++;
       if(side===game.winner)position.wins++;
       position.taken+=game.taken[side];
       position.lost+=game.taken[1-side];
     }
   });
   const flip=personal?game.perspective===1:game.fighters[0]>game.fighters[1];
   const pair:[number,number]=flip?[game.fighters[1],game.fighters[0]]:game.fighters;
   const key=pair.join(':');
   let matchup=matchups.get(key);
   if(!matchup){
     matchup={pair,wins:[0,0],taken:[0,0]};
     matchups.set(key,matchup);
   }
   matchup.wins[flip?1-game.winner:game.winner]++;
   matchup.taken[0]+=game.taken[flip?1:0];
   matchup.taken[1]+=game.taken[flip?0:1];
 }
 if(!totals.size)return <p>集計できる選出・対戦記録はまだありません。</p>;
 const completePools=pools.filter(pool=>pool.candidates.length===5).length;
 const score=sortValue[sortBy];
 // Fighter IDs follow roster number order, including Echo Fighters and RANDOM.
 const fighterRows=[...totals].filter(([id])=>selectedFighter===undefined||id===selectedFighter).sort(([idA,a],[idB,b])=>score(b)-score(a)||idA-idB);
 const matchupRows=[...matchups.values()].sort((a,b)=>(b.wins[0]+b.wins[1])-(a.wins[0]+a.wins[1]));

 return <>
   <p>選出率は「選出回数 ÷ 候補に出た回数」です。候補5体が残る記録 {completePools}/{pools.length} 件で計算します。選出回数には、選んだ3体だけが残る過去の記録も含めます。</p>
   <label className="stats-sort">
     ファイター別の並べ替え
     <select value={sortBy} onChange={e=>setSortBy(e.target.value as SortBy)}>
       {sortOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
   </label>
   <div className="stats-table" tabIndex={0} role="region" aria-label="ファイター別戦績">
     <table>
       <caption>ファイター別戦績</caption>
       <thead><tr><th scope="col">ファイター</th><th scope="col">選出率</th><th scope="col">選出回数</th><th scope="col">勝ち–負け</th><th scope="col">奪った</th><th scope="col">奪われた</th></tr></thead>
       <tbody>{fighterRows.map(([fighter,entry])=><tr key={fighter}>
         <th scope="row"><small className="stats-fighter-number">{fighterNumber(fighter)}</small><StatsFighter fighter={fighter}/></th>
         <td>{entry.draws?<>{Math.round(entry.selected/entry.draws*100)}% <small>({entry.selected}/{entry.draws})</small></>:'候補記録なし'}</td><td>{entry.totalSelected}</td>
         <td>{entry.wins}–{entry.losses}</td><td>{entry.taken}</td><td>{entry.lost}</td>
       </tr>)}</tbody>
     </table>
   </div>
   {games.length>0&&<div className="stats-table" tabIndex={0} role="region" aria-label="出場順別の戦績">
     <table><caption>先鋒・中堅・大将の戦績</caption>
       <thead><tr><th scope="col">出場順</th><th scope="col">試合数</th><th scope="col">勝ち–負け</th><th scope="col">奪った</th><th scope="col">奪われた</th></tr></thead>
       <tbody>{positions.map((position,index)=><tr key={index}>
         <th scope="row">{['先鋒','中堅','大将'][index]}</th><td>{position.games}</td>
         <td>{position.wins}–{position.games-position.wins}</td><td>{position.taken}</td><td>{position.lost}</td>
       </tr>)}</tbody>
     </table>
   </div>}
   {matchupRows.length>0&&<div className="stats-table" tabIndex={0} role="region" aria-label="ファイター同士の相性">
     <table>
       <caption>ファイター同士の相性</caption>
       <thead><tr><th scope="col">{personal?'自分のファイター vs 相手':'組み合わせ'}</th><th scope="col">勝数</th><th scope="col">勝率</th><th scope="col">奪ったストック</th></tr></thead>
       <tbody>{matchupRows.map(({pair,wins,taken})=><tr key={pair.join(':')}>
         <th scope="row"><StatsFighter fighter={pair[0]}/> vs <StatsFighter fighter={pair[1]}/>{!personal&&pair[0]===pair[1]&&<small>（1P vs 2P）</small>}</th>
         <td>{wins.join('–')}</td>
         <td>{wins.map(w=>Math.round(w/(wins[0]+wins[1])*100)+'%').join(' / ')}</td>
         <td>{taken.join('–')}</td>
       </tr>)}</tbody>
     </table>
   </div>}
 </>;
}
