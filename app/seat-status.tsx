type Seat='play'|'watch'|'queue';
const labels={play:'対戦席',watch:'観戦席',queue:'対戦待ち'};

export default function SeatStatus({id,seat,position,canPlay,busy,locked=false,onChange}:{id?:string;seat:Seat;position?:number;canPlay:boolean;busy:boolean;locked?:boolean;onChange:(seat:Seat)=>void}){
  return <section id={id} className="seat-status-bar" aria-label="自分の席">
    <div className="seat-status-current" role="status" aria-atomic="true">
      <small>あなたの席</small>
      <strong data-seat={seat}>{labels[seat]}{seat==='queue'&&position?' · '+position+'番目':''}</strong>
    </div>
    <div className="seat-status-options" role="group" aria-label="席を切り替える">
      {(['watch','queue'] as const).map(option=><button key={option} type="button" className="secondary"
        aria-pressed={seat===option} disabled={busy||locked} onClick={()=>{if(seat!==option)onChange(option);}}>
        {labels[option]}{seat==='play'?'へ':''}
      </button>)}
      {seat!=='play'&&canPlay&&<button type="button" className="secondary seat-status-open" disabled={busy} onClick={()=>onChange('play')}>空いている対戦席へ</button>}
    </div>
    {locked&&<small className="seat-status-lock">対戦が終わると席を移れます。</small>}
  </section>;
}
