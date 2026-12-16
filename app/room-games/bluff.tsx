'use client';

import {useState} from 'react';
import {fighters} from '../fighters';
import {bluffRounds, type BluffView} from '../room-bluff';

type Props = {
  game: BluffView | null;
  member: number;
  names: string[];
  busy: boolean;
  send: (move: string, details?: Record<string, unknown>) => void;
};

export default function Bluff({game, member, names, busy, send}: Props) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const name = (seat?: number) => seat === undefined ? 'プレイヤー' : names[seat] ?? 'プレイヤー';
  const phase = game?.phase;
  const results = game?.results ?? [];
  const seats = game?.seats ?? [];
  const seated = seats.includes(member);
  const speaking = game?.speaker === member;
  const finished = phase === 'finished';
  const awaiting = phase === 'waiting';
  const canJoin = !game || finished || (awaiting && !seated);
  const latest = results.at(-1);
  const scores = seats.map(seat => results.filter(result => result.point === seat).length);
  const winner = game?.departed !== undefined
    ? seats.find(seat => seat !== game.departed)
    : scores[0] === scores[1] ? undefined : seats[scores[0] > scores[1] ? 0 : 1];
  const status = phase === 'claim'
    ? speaking ? 'あなたの番。どのファイターだと宣言する？' : name(game?.speaker) + 'が宣言を選んでいます'
    : phase === 'judge'
      ? seated && !speaking ? 'あなたの番。相手の宣言を信じますか？' : '判定を待っています'
      : phase === 'reveal' ? '答え合わせ'
        : finished ? winner === undefined ? '引き分け！' : name(winner) + 'の勝ち！'
          : awaiting ? '相手の参加を待っています' : '対戦席に入ってスタート';
  const turn = (move: string, details: Record<string, unknown> = {}) =>
    send(move, {step: results.length, ...details});

  return <section className="room-bluff" aria-label="選出ブラフの対戦">
    {canJoin && <p>2人で交互にファイターを宣言し、相手が本当かウソかを判定します。判定が当たれば判定する側、外れれば宣言した側に1点。全{bluffRounds}ラウンドです。</p>}
    {seats.length > 0 && <div className="room-bluff-scores" aria-label="得点">
      {[0, 1].map(slot => <div key={slot}><span>{seats[slot] === undefined ? '空席' : name(seats[slot])}
        {seats[slot] === member && '（あなた）'}</span><strong>{scores[slot] ?? 0} 点</strong></div>)}
    </div>}
    {(phase === 'claim' || phase === 'judge' || phase === 'reveal') && <p className="room-bluff-round">
      ラウンド {results.length + (phase === 'reveal' ? 0 : 1)} / {bluffRounds}
      {!seated && ' ・ 観戦中'}
    </p>}
    <p className="room-game-status" role="status">{status}</p>
    {canJoin && <button className="primary" type="button" disabled={busy} onClick={()=>send('join')}>
      {finished ? '次の対戦に参加' : '対戦に参加'}
    </button>}

    {game?.ownCard !== undefined && <div className="room-bluff-secret">
      <span>あなたにだけ見えるカード</span><strong>{fighters[game.ownCard]}</strong>
    </div>}
    {phase === 'claim' && game?.candidates && <>
      <div className="room-bluff-cards" role="group" aria-label="ファイター候補">
        {game.candidates.map(fighter => speaking
          ? <button key={fighter} className="secondary" type="button" disabled={busy}
              aria-pressed={selected === fighter} onClick={()=>setSelected(fighter)}>{fighters[fighter]}</button>
          : <span key={fighter}>{fighters[fighter]}</span>)}
      </div>
      {speaking && <form className="room-bluff-compose" onSubmit={event=>{
        event.preventDefault();
        if (!busy && selected !== null) turn('claim', {fighter: selected, message});
      }}>
        <label>相手にひと言（任意）
          <input value={message} onChange={event=>setMessage(event.target.value)} maxLength={60}/>
        </label>
        <button className="primary" type="submit" disabled={busy || selected === null}>宣言する</button>
      </form>}
    </>}
    {phase === 'judge' && game?.claim !== undefined && <div className="room-bluff-table">
      <p>「持っているのは <strong>{fighters[game.claim]}</strong> です」</p>
      {game.message && <p>「{game.message}」</p>}
      {seated && !speaking && <div className="room-bluff-choices">
        <button className="primary" type="button" disabled={busy} onClick={()=>turn('judge', {decision: 'believe'})}>信じる</button>
        <button className="secondary" type="button" disabled={busy} onClick={()=>turn('judge', {decision: 'doubt'})}>疑う</button>
      </div>}
    </div>}
    {(phase === 'reveal' || finished) && latest && <div className="room-bluff-table">
      <p>第{results.length}ラウンドの宣言は<strong>{latest.claim === latest.actual ? '本当' : 'ウソ'}</strong>。<br/>
        宣言は{fighters[latest.claim]}、本当のカードは{fighters[latest.actual]}。</p>
      {latest.message && <p>「{latest.message}」</p>}
      <p><strong>{name(latest.point)}に1点</strong></p>
    </div>}
    {game?.departed !== undefined && <p>{name(game.departed)}が対戦席を離れました。</p>}
    {phase === 'reveal' && seated && <button className="primary" type="button" disabled={busy}
      onClick={()=>turn('next')}>次のラウンド</button>}
    {results.length > 0 && <details className="room-bluff-history">
      <summary>ラウンド履歴</summary>
      <ol>{results.map((result, index) => <li key={index}>
        {name(result.speaker)}の宣言は{fighters[result.claim]}。実際は{fighters[result.actual]}。
        相手は「{result.decision === 'believe' ? '信じる' : '疑う'}」を選び、{name(result.point)}が得点。
      </li>)}</ol>
    </details>}
    {seated && !finished && <div className="room-game-actions">
      {confirmLeave && !awaiting ? <>
        <span>離席すると相手の勝ちになります。</span>
        <button className="secondary" type="button" disabled={busy} onClick={()=>send('leave')}>離席する</button>
        <button className="secondary" type="button" onClick={()=>setConfirmLeave(false)}>キャンセル</button>
      </> : <button className="secondary" type="button" disabled={busy}
        onClick={()=>awaiting ? send('leave') : setConfirmLeave(true)}>対戦席を離れる</button>}
    </div>}
  </section>;
}
