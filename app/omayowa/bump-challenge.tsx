import type {OmayowaFinal} from './finals';
export default function BumpChallenge({day,final,canCancel,busy,send}:{
  day:string;final:OmayowaFinal;canCancel:boolean;busy:boolean;send:(payload:Record<string,unknown>)=>Promise<unknown>;
}){
  const invite=final.invite;
  if(!invite)return null;
  const answer=(decision:string)=>void send({action:'answerBump',day,entry:invite.id,decision});
  return <section className="panel bump-challenge">
    <h2>{invite.canAnswer?'あなたにBUMP挑戦状が届きました':'BUMP挑戦状'}</h2>
    <p><strong>{final.chicken}</strong> → <strong>{invite.target}</strong></p>
    <p>{invite.available?`挑戦者が勝つと、${final.stake}点に試合結果の倍率をかけて、指名された人に加算します。`:'指名された人は退室しています。'}</p>
    <div className="seat-actions">
      {invite.canAnswer&&invite.available&&<>
        <button className="primary" type="button" disabled={busy} onClick={()=>answer('accept')}>挑戦を受ける</button>
        <button className="secondary" type="button" disabled={busy} onClick={()=>answer('decline')}>今回は見送る</button>
      </>}
      {canCancel&&<button className="secondary" type="button" disabled={busy} onClick={()=>answer('cancel')}>挑戦状を取り下げる</button>}
    </div>
  </section>;
}
