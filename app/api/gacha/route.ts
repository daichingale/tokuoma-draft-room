import {env} from 'cloudflare:workers';
import {gachaCatalog,rewardById,roundGoal,rankingGoal} from '../../gacha-catalog';
import {isPlayerToken} from './store';

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const japanDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',dateStyle:'short'});
const availableSql=`
  (SELECT count(*) FROM gacha_participation WHERE player=?1 AND mode='draft') / ${roundGoal}
  + (SELECT count(*) FROM gacha_participation WHERE player=?1 AND mode='ranking') / ${rankingGoal}
  - (SELECT count(*) FROM gacha_draws WHERE player=?1 AND free_day IS NULL)
`;

async function collection(player:string,day:string){
  const db=env.DB!;
  const [counts,inventory,equipment]=await db.batch([
    db.prepare(`SELECT (${availableSql}) AS tickets,
      (SELECT count(*) FROM gacha_participation WHERE player=?1 AND mode='draft') AS rounds,
      (SELECT count(*) FROM gacha_participation WHERE player=?1 AND mode='ranking') AS matches,
      NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND free_day=?2) AS free`).bind(player,day),
    db.prepare('SELECT item FROM gacha_draws WHERE player=?').bind(player),
    db.prepare('SELECT category,item FROM gacha_equipment WHERE player=?').bind(player),
  ]);
  const count=counts.results[0] as {tickets:number;rounds:number;matches:number;free:number};
  return {tickets:count.tickets,rounds:count.rounds,matches:count.matches,free:count.free===1,
    owned:(inventory.results as {item:string}[]).map(row=>row.item),
    equipped:Object.fromEntries((equipment.results as {category:string;item:string}[]).map(row=>[row.category,row.item]))};
}

const unavailable=()=>json({error:'売店に接続できませんでした。もう一度お試しください。'},503);
export async function GET(req:Request){
  const player=req.headers.get('X-Player-Token');
  if(!isPlayerToken(player))return json({error:'ブラウザで開き直してください。'},400);
  try{
    return json(await collection(player,japanDay.format(new Date())));
  }catch{return unavailable();}
}

export async function POST(req:Request){
  const player=req.headers.get('X-Player-Token');
  if(!isPlayerToken(player))return json({error:'ブラウザで開き直してください。'},400);
  const body=await req.json().catch(()=>null) as Record<string,unknown>|null;
  const day=japanDay.format(new Date());
  const db=env.DB!;
  try{
    if(body?.action==='draw'&&isPlayerToken(body.request)){
      // This single write chooses an unowned item and spends the free draw before any ticket.
      const saved=await db.prepare(`
        INSERT INTO gacha_draws (player,request,item,free_day)
        SELECT ?1,?2,
          (SELECT value FROM json_each(?4)
           WHERE NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND item=value)
           ORDER BY random() LIMIT 1),
          CASE WHEN NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND free_day=?3) THEN ?3 END
        WHERE NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND request=?2)
          AND EXISTS (SELECT 1 FROM json_each(?4) WHERE NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND item=value))
          AND (NOT EXISTS (SELECT 1 FROM gacha_draws WHERE player=?1 AND free_day=?3) OR (${availableSql})>0)
        RETURNING item
      `).bind(player,body.request,day,JSON.stringify(gachaCatalog.map(item=>item.id))).first<string>('item');
      const item=saved??await db.prepare('SELECT item FROM gacha_draws WHERE player=? AND request=?')
        .bind(player,body.request).first<string>('item');
      return json({...await collection(player,day),item});
    }
    if(body?.action==='equip'&&(body.category==='entrance'||body.category==='applause')){
      if(body.item===null){
        await db.prepare('DELETE FROM gacha_equipment WHERE player=? AND category=?').bind(player,body.category).run();
      }else{
        if(typeof body.item!=='string'||rewardById.get(body.item)?.category!==body.category)return json({error:'アイテムを選び直してください。'},400);
        const saved=await db.prepare(`INSERT INTO gacha_equipment(player,category,item)
          SELECT player,?,item FROM gacha_draws WHERE player=? AND item=?
          ON CONFLICT(player,category) DO UPDATE SET item=excluded.item`).bind(body.category,player,body.item).run();
        if(!saved.meta.changes)return json({error:'まだ持っていないアイテムです。'},403);
      }
      return json(await collection(player,day));
    }
    return json({error:'操作を選び直してください。'},400);
  }catch{return unavailable();}
}
