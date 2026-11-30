export const draftModes = [
  {value:'open',label:'公開',help:'抽選直後から、部屋の全員に両者の候補5体が見えます。選出順は2人の確定後に公開します。'},
  {value:'secret',label:'シークレット',help:'2人が確定するまで、相手の候補と選出順を隠します。'},
  {value:'live',label:'選出も公開',help:'対戦者・観戦者・対戦待ちの全員に、候補5体と選出途中の出場順を表示します。'},
] as const;
export type DraftMode = typeof draftModes[number]['value'];
export const draftModeLabel = (mode:DraftMode) => draftModes.find(item=>item.value===mode)?.label;
export const isDraftMode = (value:unknown):value is DraftMode => draftModes.some(item=>item.value===value);

export const positions = ['先鋒','中堅','大将'] as const;
export type DraftSlots = [number|null,number|null,number|null];
export const emptyDraftSlots:DraftSlots = [null,null,null];
