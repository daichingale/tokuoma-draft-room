export type CommentActivity={total:number;presets:number;spectator:number;phrases:string[]};

export function recordComment(previous:CommentActivity|undefined,priorTotal:number,preset:string|null,spectating:boolean):CommentActivity{
  const activity=previous??{total:priorTotal,presets:0,spectator:0,phrases:[]};
  const phrases=preset!==null&&!activity.phrases.includes(preset)&&activity.phrases.length<32
    ?[...activity.phrases,preset]:activity.phrases;
  return {total:activity.total+1,presets:activity.presets+(preset===null?0:1),
    spectator:activity.spectator+(spectating?1:0),phrases};
}
