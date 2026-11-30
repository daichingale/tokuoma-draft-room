type Choice='watch'|'queue';
type NextMatch={pair:number[];confirmed:number[];idle:boolean;seat:'play'|Choice;position:number;choice:Choice|null};

export default function NextRoundPanel({next,members,member,playing,waiting,host,busy,act}:{
  next:NextMatch;members:{name:string}[];member:number;playing:boolean;waiting:boolean;host:boolean;busy:boolean;
  act:(action:string,extra?:Record<string,unknown>)=>Promise<boolean>;
}){
  const isNextPlayer=next.seat==='play';
  const confirmed=next.confirmed.includes(member);
  const hasVacancy=next.pair.length<2;
  const ready=isNextPlayer&&!hasVacancy;
  const attention=ready&&!confirmed&&next.confirmed.length>0;
  const status=isNextPlayer?'対戦席':next.seat==='queue'?'対戦待ち · '+next.position+'番目':'観戦席';
  function choose(seat:Choice|'auto'|'play'){void act('nextSeat',{seat});}

  return <section className="panel next-round-panel" id="tokuoma-next-round" aria-labelledby="next-round-title">
    <div className="section-top"><h2 id="next-round-title">次の対戦</h2><small>ラウンド終了</small></div>
    <ul className="draft-progress" aria-label="次の対戦者" aria-live="polite">
      {next.pair.map(id=><li key={id}>
        <span>{members[id]?.name}{id===member?'（あなた）':''}</span>
        <strong className={next.confirmed.includes(id)?'draft-done':undefined}>
          {next.confirmed.includes(id)?'✓ 確認済み':'確認待ち'}
        </strong>
      </li>)}
      {next.pair.length<2&&<li><span>空席あり</span><strong>対戦者を募集中</strong></li>}
    </ul>
    <div className="seat-status-bar next-round-seat">
      <div className="seat-status-current" role="status"><small>次のあなたの席</small><strong data-seat={next.seat}>{status}</strong></div>
      <div className="seat-status-options" role="group" aria-label="次の席を選ぶ">
        {hasVacancy&&!isNextPlayer&&<button className="secondary" type="button" disabled={busy} onClick={()=>choose('play')}>空いている対戦席へ</button>}
        <button className="secondary" type="button" disabled={busy||next.seat==='watch'} onClick={()=>choose('watch')}>
          {next.seat==='watch'?'観戦席':'観戦席へ'}
        </button>
        <button className="secondary" type="button" disabled={busy||next.seat==='queue'} onClick={()=>choose('queue')}>
          {next.seat==='queue'?'対戦待ち':isNextPlayer?'対戦待ちへ':'対戦待ちに入る'}
        </button>
        {next.choice&&(playing||waiting)&&<button className="secondary" type="button" disabled={busy} onClick={()=>choose('auto')}>席の変更を取り消す</button>}
      </div>
    </div>
    <p role="status">{attention?<><strong className="status-pulse">あなたの確認待ちです。</strong> 押すと候補5体が配られます。</>:
      confirmed?'相手の確認を待っています。':next.idle?'全員が観戦席です。部屋を待機状態に戻せます。':hasVacancy?'次の対戦席に空きがあります。2人そろうと対戦できます。':
      !isNextPlayer?'交代ルールと席の希望により、上の2人が次に対戦します。':'次に対戦する2人が確認すると、候補5体が配られます。'}</p>
    {(next.idle||host)&&<button type="button" className="secondary" disabled={busy}
      onClick={()=>next.idle?choose('watch'):void act('nextLobby',{pair:next.pair})}>{hasVacancy?'待機状態に戻る':'準備ロビーに戻る'}</button>}
    {ready&&<button type="button" className="primary round-action next-action" data-attention={attention||undefined}
      disabled={busy||confirmed} onClick={()=>void act('nextMatch',{pair:next.pair})}>
      {confirmed?'✓ 確認済み · 相手の確認待ち':busy?'確認中…':'次の対戦へ →'}
    </button>}
  </section>;
}
