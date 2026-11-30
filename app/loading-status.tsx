export function LoadingMark(){
  return <span className="loading-mark" aria-hidden="true"/>;
}

export default function LoadingStatus({label,floating=false}:{label:string;floating?:boolean}){
  return <div className={floating?'loading-status loading-status-floating':'loading-status'} role="status">
    <LoadingMark/>
    <span>{label}</span>
  </div>;
}
