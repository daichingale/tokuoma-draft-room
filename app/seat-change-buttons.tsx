type Seat='watch'|'queue';

export default function SeatChangeButtons({busy,onChange}:{busy:boolean;onChange:(seat:Seat)=>void}){
  return <div className="ready-seat-actions">
    <button type="button" className="secondary" disabled={busy} onClick={()=>onChange('watch')}>観戦席へ</button>
    <button type="button" className="secondary" disabled={busy} onClick={()=>onChange('queue')}>対戦待ちへ</button>
  </div>;
}
