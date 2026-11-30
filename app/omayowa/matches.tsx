'use client';

import {useRef,useState} from 'react';
import {lossMultiplier,matchLossFlags,multiplierLabel,pointValue,startingLossPoints,type Points} from './points';
import {fighters} from '../fighters';
import {allInLossFactor,allInLossesRequired,allInNewRules,allInPenalty,allInSeat,allInStatus} from './all-in';
import {advantagedSeat,doubleChance,eventLossMultiplier,scoringStocks} from './match-events';
import {TitleBadge} from './titles';
import {SeatAvatar} from '../seat-avatar';
import type {AvatarLook} from '../avatar-style';

export type OmayowaMatch={
  id:string;
  day:string;
  first:string;
  second:string;
  winner:0|1|null;
  stocks:number|null;
  created?:number;
  heldAfter?:Points|null;
  lossFlags?:number;
  nextOpponent?:string|null;
  eventFlags?:number;
  kind?:'regular'|'bump';
};
type Props={
  active:OmayowaMatch|null;
  showCurrent:boolean;
  showHistoryPanel:boolean;
  bumpStake:Points|null;
  history:OmayowaMatch[];
  day:string;
  editable:boolean;
  closed:boolean;
  titles:Record<string,string>;
  mains:Record<string,number[]>;
  canRecord:boolean;
  myName:string|null;
  pointTotals:ReadonlyMap<string,bigint>;
  heldTotals:ReadonlyMap<string,bigint>;
  seats:string[];
  looks:Record<string,AvatarLook>;
  profiles:Record<string,string>;
  onPoints?:(match:OmayowaMatch)=>void;
  awards:Record<string,string>;
  confinement:ReadonlyMap<string,number>;
  busy:boolean;
  send:(fields:Record<string,unknown>)=>Promise<unknown>;
  onFinished:(day:string)=>void;
};

function RecordResult({match,day,history,mains,bumpStake,busy,send,onFinished}:{match:OmayowaMatch}&Pick<Props,'day'|'history'|'mains'|'bumpStake'|'busy'|'send'|'onFinished'>){
  const [winner,setWinner]=useState<0|1|null>(null);
  const [stocks,setStocks]=useState('');
  const [loserNess,setLoserNess]=useState(false);
  const [jv3,setJv3]=useState(false);
  const [mainChecked,setMainChecked]=useState(false);
  const loser=winner===null?null:winner===0?match.second:match.first;
  const mainChoices=loser===null?[]:mains[loser]??[];
  const loserMain=mainChecked&&mainChoices.length>0&&!loserNess;
  const remaining=stocks?Number(stocks):null;
  const flags=matchLossFlags(loserNess,jv3,loserMain);
  const events=match.eventFlags??0;
  const advantaged=advantagedSeat(events);
  const eventFactor=eventLossMultiplier(events,winner);
  const normalStocks=scoringStocks(events,remaining);
  const multiplier=lossMultiplier(normalStocks,flags)*eventFactor;
  const prior=history.find(result=>result.kind!=='bump'&&result.winner!==null&&(result.first===loser||result.second===loser));
  const startsStreak=match.kind!=='bump'&&match.day===day&&(!prior||(prior.winner===0?prior.first:prior.second)===loser);
  const initial=startingLossPoints(normalStocks,flags,eventFactor);
  function chooseWinner(next:0|1){
    if(winner!==next){setLoserNess(false);setMainChecked(false);}
    if(advantaged!==null&&next!==advantaged&&stocks==='3')setStocks('');
    setWinner(next);
  }
  const bumpAward=bumpStake===null?null:String(pointValue(bumpStake)*BigInt(multiplier));
  return <form className="omayowa-form" onSubmit={async e=>{
    e.preventDefault();
    if(winner!==null&&!busy&&await send({action:'finishMatch',entry:match.id,winner,stocks:remaining,loserNess,jv3,loserMain})){
      onFinished(match.day);
    }
  }}>
    <fieldset disabled={busy} className="omayowa-fields omayowa-record-step">
      <legend><span aria-hidden="true">1</span> 勝った人を選ぶ</legend>
      <button type="button" className="secondary" aria-pressed={winner===0} onClick={()=>chooseWinner(0)}>{match.first} の勝ち</button>
      <button type="button" className="secondary" aria-pressed={winner===1} onClick={()=>chooseWinner(1)}>{match.second} の勝ち</button>
    </fieldset>
    <fieldset className="omayowa-fields omayowa-record-step omayowa-stock-buttons" disabled={busy||winner===null}>
      <legend><span aria-hidden="true">2</span> 勝者の残りストック <small>任意</small></legend>
      {['1','2','3',''].map(value=><button type="button" className="secondary" key={value}
        disabled={value==='3'&&advantaged!==null&&winner!==advantaged} aria-pressed={stocks===value} onClick={()=>{setStocks(value);if(value!=='3')setJv3(false);}}>
        {value||'不明'}
      </button>)}
    </fieldset>
    {winner!==null&&<fieldset className="omayowa-main-bonus" disabled={busy}>
      <legend>{match.kind==='bump'&&winner===1?'負けた側の記録':match.kind==='bump'?'BUMPポイントの倍率':'連敗ポイントの倍率'}</legend>
      <label className="omayowa-main-check"><input type="checkbox" checked={loserNess} onChange={event=>setLoserNess(event.target.checked)}/>
        負けた側がネス</label>
      {mainChoices.length>0&&<label className="omayowa-main-check">
        <input type="checkbox" checked={loserMain} disabled={loserNess} onChange={event=>setMainChecked(event.target.checked)}/>
        負けた側が登録メイン（{mainChoices.map(id=>fighters[id]).join('・')}）
      </label>}
      {stocks==='3'&&advantaged===null&&<label className="omayowa-main-check"><input type="checkbox" checked={jv3} onChange={event=>setJv3(event.target.checked)}/>
        JV3（ノーダメージの3タテ）</label>}
      {startsStreak&&initial>0?<output>{initial.toLocaleString('ja-JP')}点を保有してスタート</output>:
        multiplier>1&&(match.kind!=='bump'||winner===0)&&<output>ポイント ×{multiplierLabel(multiplier)}</output>}
    </fieldset>}
    {match.kind==='bump'&&bumpStake!==null&&<p className="omayowa-bump-preview" role="status">
      {winner===null?`加算の基準は ${bumpStake}点です。勝者と残りストックを選ぶと加算額が表示されます。`:
        winner===0?`${match.second} に＋${bumpAward}点を加算します。`:'この対戦で加算されるポイントはありません。'}
      {' '}{match.first}の点数は据え置きです。
    </p>}
    {winner!==null&&<p className="omayowa-record-review" aria-live="polite">
      <strong>{winner===0?match.first:match.second} の勝ち</strong>
      <span>{stocks?stocks+'ストック残し':'残りストック不明'}{jv3?' · JV3':''}{loserNess?' · 敗者ネス':''}</span>
    </p>}
    <div className="omayowa-tools omayowa-record-actions">
      <button className="primary" disabled={busy||winner===null}>{busy?'保存中…':'結果を記録'}</button>
      <button type="button" className="secondary" disabled={busy}
        onClick={()=>{
          if(window.confirm('進行中の対戦を取り消しますか？'))void send({action:'cancelMatch',entry:match.id});
        }}>対戦を取り消す</button>
    </div>
  </form>;
}

export default function OmayowaMatches({active,showCurrent,showHistoryPanel,bumpStake,history,day,seats,looks,profiles,titles,mains,onPoints,awards,confinement,editable,closed,canRecord,myName,pointTotals,heldTotals,busy,send,onFinished}:Props){
  const [first,second]=seats;
  const [showHistory,setShowHistory]=useState(false);
  const pending=useRef<{key:string;entry:string}|null>(null);
  function renderResult(match:OmayowaMatch,canAddPoints:boolean){
    const winner=match.winner===0?match.first:match.second;
    const loser=match.winner===0?match.second:match.first;
    const count=confinement.get(match.id);
    const events=match.eventFlags??0;
    const advantaged=advantagedSeat(events);
    const challenge=allInSeat(events);
    return <li key={match.id}>
      <div className="omayowa-result-line">
        <span><b className="omayowa-result-win">勝</b> {winner}</span>
        <span><b className="omayowa-result-loss">負</b> {loser}</span>
        {count!==undefined&&<strong className="omayowa-confinement">{count}幽閉！！</strong>}
      </div>
      <div className="omayowa-result-meta">
        {match.kind==='bump'&&<strong className="omayowa-live">BUMP</strong>}
        {match.stocks!==null&&<small>残り {match.stocks}ストック{(match.lossFlags??0)&2?' · JV3':match.stocks===3&&advantaged===null?' · 3タテ':''}</small>}
        {challenge!==null&&<small>全賭け · {match.winner===challenge?'持ち点を相手へ':`挑戦者の賭け点が${allInLossFactor(events)}倍`}</small>}
        {!!(events&doubleChance)&&<small>倍々チャンス ×2</small>}
        {advantaged!==null&&<small>1ストハンデ{match.winner!==advantaged?' ×10':''}</small>}
        {!!((match.lossFlags??0)&1)&&<small>敗者ネス</small>}
        {!!((match.lossFlags??0)&4)&&<small>敗者が登録メイン</small>}
        {match.heldAfter!=null&&<small>連敗ポイント {match.heldAfter}点保有</small>}
        {awards[match.id]&&<small className="omayowa-auto-award">
          {match.kind!=='bump'&&'連敗ポイント被弾！！ · '}{awards[match.id]}
        </small>}
        {canAddPoints&&onPoints&&<button type="button" className="secondary" disabled={busy} onClick={()=>onPoints(match)}
          aria-label={winner+' 対 '+loser+' のポイント入力'}>＋加算</button>}
      </div>
    </li>;
  }

  const pair=active?[active.first,active.second]:seats;
  const activeEvents=active?.eventFlags??0;
  const activeAdvantage=advantagedSeat(activeEvents);
  const activeChallenge=allInSeat(activeEvents);
  const status=myName?allInStatus(history,myName):null;
  function wager(player:string,includeHeld:boolean){
    return (pointTotals.get(player)??BigInt(0))+(includeHeld?heldTotals.get(player)??BigInt(0):BigInt(0));
  }
  const myPoints=myName?wager(myName,true):BigInt(0);
  const canChallenge=!!(myName&&seats.includes(myName)&&status&&!status.used&&status.losses>=allInLossesRequired&&myPoints>BigInt(0));
  async function startMatch(allIn:boolean){
    if(busy)return;
    const key=JSON.stringify([day,first,second,allIn]);
    if(pending.current?.key!==key)pending.current={key,entry:crypto.randomUUID()};
    if(await send({action:'startMatch',entry:pending.current.entry,day,first,second,allIn})){
      pending.current=null;
    }
  }
  return <>
    <section className="panel omayowa-match" id="omayowa-active-match" hidden={!showCurrent}>
      <div className="log-title"><h2>いまの対戦</h2><span>{active?'対戦中':closed?'通常対戦終了':'対戦前'}</span></div>
      {pair.length===2&&<div className="arena-ring active-ring omayowa-active-ring" role="group" aria-label="対戦カード">
        <span className="arena-kicker">{active?.kind==='bump'?'BUMP OF CHICKEN':'1 ON 1'}</span>
        <div className="arena-faces">
          {pair.map((name,index)=><div className={'arena-player arena-player-'+index} key={name}>
            <span className="arena-side-tag">{index+1}P</span>
            <SeatAvatar member={looks[name]??{}} profileHref={profiles[name]} profileName={name}/>
            <strong>{name}</strong>{activeAdvantage!==null&&<small>{index===activeAdvantage?3:2}ストック開始</small>}<TitleBadge titles={titles} name={name}/>
          </div>)}
          <span className="arena-vs" aria-hidden="true">VS</span>
        </div>
        {active&&active.day!==day&&<small>記録日 {active.day}</small>}
      </div>}
      {activeEvents!==0&&<div className="omayowa-bump-preview" role="status">
        {activeChallenge!==null&&<p><strong>全賭けチャレンジ！</strong> {pair[activeChallenge]}の賭け点
          {active?.day===day?` ${wager(pair[activeChallenge],!!(activeEvents&allInNewRules))}点`:''}を賭けます。勝てば相手に移り、負ければ賭け点が{allInLossFactor(activeEvents)}倍になります。</p>}
        {!!(activeEvents&doubleChance)&&<p><strong>倍々チャンス！</strong> 負けた側のポイントが2倍。</p>}
        {activeAdvantage!==null&&<p><strong>1ストハンデ10倍チャンス！</strong> {pair[activeAdvantage]}は3ストック、{pair[1-activeAdvantage]}は2ストックで開始。{pair[activeAdvantage]}が負けたときだけ10倍。</p>}
        {!!(activeEvents&doubleChance)&&activeAdvantage!==null&&<p><strong>イベント同時発生！</strong> {pair[activeAdvantage]}が負けると2倍 × 10倍で20倍。キャラによる倍率も重なります。</p>}
      </div>}
      {active?<>
      {canRecord&&<RecordResult key={active.id} match={active} day={day} history={history} mains={mains} bumpStake={bumpStake} busy={busy} send={send} onFinished={onFinished}/>}</>:
        editable&&seats.length===2?<div className="omayowa-tools">
          <button type="button" className="primary" disabled={busy} onClick={()=>void startMatch(false)}>対戦を開始</button>
          {canChallenge&&<button type="button" className="secondary" disabled={busy} onClick={()=>{
            if(window.confirm(`合計 ${myPoints}点を全賭けします。勝てば相手に移り、負ければ賭け点が${allInPenalty}倍になります。`)){
              void startMatch(true);
            }
          }}>全賭けで対戦を開始</button>}
          {status&&myName&&seats.includes(myName)&&!canChallenge&&<small>
            {status.used?'全賭けチャレンジは使用済みです。':status.losses<allInLossesRequired
              ?`全賭けは${allInLossesRequired}連敗で解放（現在 ${status.losses}連敗）`:'持ち点が付くと全賭けに挑戦できます。'}
          </small>}
        </div>:<p>{closed?'通常対戦は終了しました。':seats.length<2?'対戦席に2人そろうと開始できます。':'対戦開始を待っています。'}</p>}
    </section>
    {showCurrent&&history[0]&&<section className="panel" aria-label="直近の対戦結果">
      <div className="log-title"><h2>直近の結果</h2><span>{history.length}戦記録</span></div>
      <ol className="omayowa-results">{renderResult(history[0],false)}</ol>
    </section>}
    <section className="panel omayowa-compact-history" id="omayowa-match-history" hidden={!showHistoryPanel}>
      <h2>対戦結果 <small>{history.length}戦</small></h2>
      {history.length?<ol className="omayowa-results">
        {(showHistory?history:history.slice(0,1)).map(match=>renderResult(match,true))}
      </ol>:<p>この日の対戦結果はまだありません。</p>}
      {history.length>1&&<button type="button" className="secondary omayowa-more" aria-expanded={showHistory}
        onClick={()=>setShowHistory(open=>!open)}>{showHistory?'直近1戦だけ表示':`過去の${history.length-1}戦も表示`}</button>}
    </section>
  </>;
}
