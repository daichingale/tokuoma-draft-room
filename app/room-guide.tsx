import type {ReactNode} from 'react';

type NextAction={label:string;href:string}|{label:string;onClick:()=>void;disabled?:boolean};
export type RoomStep={phase:string;title:string;description:string;action?:NextAction};

export function RoomGuide({step}:{step:RoomStep}){
  const {phase,title,description,action}=step;
  return <section className="room-guide" aria-label="次にすること">
    <div className="room-guide-message" role="status" aria-atomic="true">
      <span className="room-guide-phase">{phase}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
    {action&&('href' in action
      ?<a className="primary room-guide-action" href={action.href}>{action.label} <span aria-hidden="true">→</span></a>
      :<button type="button" className="primary room-guide-action" onClick={action.onClick} disabled={action.disabled}>{action.label}</button>)}
  </section>;
}

export function QuickGuide({children}:{children:ReactNode}){
  return <details className="quick-guide"><summary>はじめての方へ · 遊び方</summary>{children}</details>;
}
