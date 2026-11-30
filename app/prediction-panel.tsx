import type {predictionView} from './api/room/predictions';
import {FighterImage} from './fighter-image';
import {fighters} from './fighters';

type Prediction=ReturnType<typeof predictionView>;
type Ballot=Pick<Prediction,'open'|'mine'|'winner'|'tally'>;

export default function PredictionPanel({data,pair,members,member,fightersInBattle,busy,vote}:{
  data:Prediction;pair:number[];members:{name:string}[];member:number;fightersInBattle?:(number|null)[];
  busy:boolean;vote:(pick:number,battle?:number)=>void;
}){
  const roundVisible=data.open||data.mine!==null||Object.keys(data.tally).length>0;
  const currentVisible=data.current&&(data.current.open||data.current.mine!==null);
  if(!roundVisible&&!currentVisible&&!data.past.length&&!data.scores.length)return null;
  function renderBallot(title:string,ballot:Ballot,battle?:number){
    return <section className="prediction-ballot" key={title}>
      <h3>{title}</h3>
      {ballot.open&&ballot.mine===null&&<div className="prediction-options">{pair.map((id,side)=>{
        const fighter=battle===undefined?null:fightersInBattle?.[side];
        return <button type="button" className="secondary" key={id} disabled={busy} onClick={()=>vote(id,battle)}>
          {fighter!=null&&<FighterImage fighter={fighter}/>}
          <span>{members[id]?.name} が勝つ{fighter!=null&&<small>{fighters[fighter]}</small>}</span>
        </button>;
      })}</div>}
      {ballot.mine!==null&&<p>あなたの予想 · {members[ballot.mine]?.name}{ballot.winner!==null?(ballot.mine===ballot.winner?' · 的中 ＋2点':' · はずれ −1点'):' · 結果待ち'}</p>}
      {ballot.winner!==null&&Object.keys(ballot.tally).length>0&&<p>投票結果 · {pair.map(id=>members[id]?.name+' '+(ballot.tally[id]??0)+'票').join(' ／ ')}</p>}
    </section>;
  }
  const open=data.open&&data.mine===null||data.current?.open&&data.current.mine===null;
  return <details className="panel quick-guide prediction-panel"><summary>観戦予想{open?' · '+(data.open?'ラウンド':'第'+data.current?.battle+'戦')+'受付中':''}</summary>
    <p>ラウンド全体と1戦ごとに1票。的中で＋2点、はずれで−1点。</p>
    {currentVisible&&data.current&&renderBallot('第'+data.current.battle+'戦の勝者',data.current,data.current.battle)}
    {roundVisible&&renderBallot('ラウンド全体の勝者',data)}
    {data.past.length>0&&<details className="prediction-past"><summary>このラウンドの試合予想結果</summary>
      {data.past.map(result=>renderBallot('第'+result.battle+'戦の結果',result))}
    </details>}
    {!!data.scores.length&&<ol aria-label="観戦予想の通算点">{data.scores.map(score=>{
      const title=score.points<=-3?'逆神予言者':score.points>=6?'勝敗の予言者':score.points<0?'逆張り見習い':score.hits?'観戦名人':'';
      return <li key={score.member}><strong>{members[score.member]?.name}{score.member===member?'（あなた）':''}</strong>
        {' · '}{score.points>0?'+':''}{score.points}点 · {score.hits}的中／{score.misses}はずれ {title&&<span className="prediction-title">{title}</span>}
      </li>;
    })}</ol>}
  </details>;
}
