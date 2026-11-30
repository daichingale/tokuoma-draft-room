export const doubleChance=1;

// Bits 1 and 2 identify which seat gets the three-stock advantage.
export function handicapEvent(advantaged:0|1){
  return advantaged===0?2:4;
}

export function advantagedSeat(events:number):0|1|null{
  return events&2?0:events&4?1:null;
}

export function eventLossMultiplier(events:number,winner:0|1|null){
  const advantaged=advantagedSeat(events);
  const handicapLoss=winner!==null&&advantaged!==null&&winner!==advantaged;
  return (events&doubleChance?2:1)*(handicapLoss?10:1);
}

export function scoringStocks(events:number,stocks:number|null){
  // In a handicap match the winner can take at most two stocks if they finish with three.
  return advantagedSeat(events)!==null&&stocks===3?2:stocks;
}
