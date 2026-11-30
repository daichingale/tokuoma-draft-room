export const avatarShirts = {
  blue: {label:'水色', color:'#63aacb'},
  red: {label:'赤', color:'#df6d75'},
  yellow: {label:'黄色', color:'#d3bd5e'},
  green: {label:'緑', color:'#7eb984'},
  purple: {label:'紫', color:'#ae8cdd'},
  black: {label:'黒', color:'#353c4c'},
} as const;

export type AvatarShirt = keyof typeof avatarShirts;
export const defaultAvatarShirt:AvatarShirt = 'blue';

export function isAvatarShirt(value:unknown):value is AvatarShirt {
  return typeof value==='string' && Object.hasOwn(avatarShirts,value);
}
