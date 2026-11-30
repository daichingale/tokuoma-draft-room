import {defaultAvatarShirt,isAvatarShirt,type AvatarShirt} from './avatar-shirts';
import {playableFighterCount} from './fighters';

export const avatarOptions = {
  hat: {none:'なし',cap:'キャップ',crown:'王冠',headphones:'ヘッドホン',ears:'ねこ耳'},
  pattern: {plain:'無地',stripes:'ボーダー',star:'星',bolt:'稲妻'},
  pose: {stand:'立つ',crossed:'腕組み',peace:'ピース',cheer:'ガッツポーズ',sit:'座る'},
  face: {blank:'まっさら',smile:'にっこり',neutral:'真顔',sleepy:'眠そう'},
  base: {none:'なし',ring:'リングマット',grass:'芝生',cushion:'クッション',neon:'ネオン'},
} as const;

export type AvatarStyle = {
  [Field in keyof typeof avatarOptions]:keyof (typeof avatarOptions)[Field]
};

export type AvatarLook = Partial<AvatarStyle> & {avatar?:number|null; shirt?:AvatarShirt};

export const defaultAvatarStyle:AvatarStyle = {
  hat:'none', pattern:'plain', pose:'stand', face:'blank', base:'none',
};

export function readAvatarLook(value:unknown) {
  if (!value || typeof value!=='object') return null;
  const look=value as Record<string,unknown>;
  const {avatar,shirt,hat,pattern,pose,face,base}=look;
  if (avatar!==null&&(typeof avatar!=='number'||!Number.isInteger(avatar)||avatar<0||avatar>=playableFighterCount)) return null;
  if (!isAvatarShirt(shirt)) return null;
  for (const [field,options] of Object.entries(avatarOptions)) {
    const choice=look[field];
    if (typeof choice!=='string'||!Object.hasOwn(options,choice)) return null;
  }
  return {avatar,shirt,hat,pattern,pose,face,base} as Required<AvatarLook>;
}

export function avatarLook(look:AvatarLook):Required<AvatarLook> {
  return {
    avatar:look.avatar??null, shirt:look.shirt??defaultAvatarShirt,
    hat:look.hat??defaultAvatarStyle.hat, pattern:look.pattern??defaultAvatarStyle.pattern,
    pose:look.pose??defaultAvatarStyle.pose, face:look.face??defaultAvatarStyle.face, base:look.base??defaultAvatarStyle.base,
  };
}
