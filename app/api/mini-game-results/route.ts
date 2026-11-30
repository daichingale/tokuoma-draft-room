import {env} from 'cloudflare:workers';
import {digest} from '../../community/identity';
import {isUuid} from '../../community/shared';
import {readLocalMiniResult} from '../../mini-game-results';

export async function POST(req:Request){
  const token=req.headers.get('X-Player-Token');
  if(!isUuid(token)||req.headers.get('Origin')!==new URL(req.url).origin){
    return Response.json({ok:false},{status:403});
  }
  try{
    const entries=await req.json();
    if(!Array.isArray(entries)||entries.length<1||entries.length>30)return Response.json({ok:false},{status:400});
    const player=await digest(token);
    const statements=[];
    for(const entry of entries){
      const result=readLocalMiniResult(entry?.result);
      if(!isUuid(entry?.id)||!result)return Response.json({ok:false},{status:400});
      statements.push(env.DB!.prepare('INSERT OR IGNORE INTO mini_game_results(player,id,result) VALUES(?,?,?)')
        .bind(player,'local:'+entry.id,JSON.stringify(result)));
    }
    await env.DB!.batch(statements);
    return Response.json({ok:true});
  }catch{return Response.json({ok:false},{status:503});}
}
