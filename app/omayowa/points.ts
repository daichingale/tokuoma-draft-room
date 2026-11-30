export type Points=number|string;

export function pointValue(points:Points){
  return BigInt(typeof points==='string'&&points.startsWith('big:')?points.slice(4):points);
}

export function storedPoints(points:bigint):Points{
  return points>=BigInt(Number.MIN_SAFE_INTEGER)&&points<=BigInt(Number.MAX_SAFE_INTEGER)?Number(points):'big:'+points;
}

export function visiblePoints(points:Points):Points{
  return typeof points==='string'&&points.startsWith('big:')?points.slice(4):points;
}

export function matchLossFlags(loserNess:boolean,jv3:boolean,loserMain:boolean){
  return (loserNess?1:0)|(jv3?2:0)|(loserMain?4:0);
}

export function startingLossPoints(stocks:number|null,flags:number,eventFactor=1){
  if(flags&2)return lossMultiplier(stocks,flags)*eventFactor;
  const characterBonus=(flags&5)!==0;
  if(stocks===3)return (characterBonus?4:2)*eventFactor;
  if(characterBonus)return 2*eventFactor;
  return eventFactor>1?eventFactor:0;
}

export function lossMultiplier(stocks:number|null,flags:number){
  if(flags&2)return flags&1?1_000_000_000:100_000_000;
  return stocks===3||flags&5?2:1;
}

export function multiplierLabel(multiplier:number){
  if(multiplier===1_000_000_000)return '10億';
  if(multiplier===100_000_000)return '1億';
  return String(multiplier);
}

export function pointBalances(entries:readonly {source:string;points:Points}[]){
  const balances=new Map<string,bigint>();
  for(const {source,points} of entries){
    balances.set(source,(balances.get(source)??BigInt(0))+pointValue(points));
  }
  return [...balances].filter(([,points])=>points!==BigInt(0));
}

export function signedPoints(points:Points|bigint){
  const value=typeof points==='bigint'?points:pointValue(points);
  return value>=BigInt(0)?`+${value}`:String(value);
}
