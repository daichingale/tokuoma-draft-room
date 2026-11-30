export const gameRoomCodeMaxLength=12;

export type GameRoomDetails={gameRoomCode?:string;gameRoomPass?:string};

function readGameRoomField(value:unknown):string|null {
  if(typeof value!=='string')return null;
  const text=value.normalize('NFKC').trim();
  return /^[A-Za-z0-9]*$/.test(text)&&text.length<=gameRoomCodeMaxLength?text:null;
}

export function readGameRoomDetails(codeValue:unknown,passValue?:unknown){
  const code=readGameRoomField(codeValue)?.toUpperCase()??null;
  if(code===null)return {error:'部屋IDは英数字12文字以内で入力してください。'} as const;
  const pass=passValue===undefined?undefined:readGameRoomField(passValue);
  if(pass===null)return {error:'部屋PASSは英数字12文字以内で入力してください。'} as const;
  return {code,pass};
}

export function updateGameRoomDetails(room:GameRoomDetails,codeValue:unknown,passValue:unknown){
  const details=readGameRoomDetails(codeValue,passValue);
  if('error' in details)return details.error;
  if(details.code)room.gameRoomCode=details.code;
  else delete room.gameRoomCode;
  if(details.pass!==undefined){
    if(details.pass)room.gameRoomPass=details.pass;
    else delete room.gameRoomPass;
  }
  return null;
}
