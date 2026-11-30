import {env} from 'cloudflare:workers';
import {pointValue,storedPoints,type Points} from '../../omayowa/points';

const noActive='NOT EXISTS (SELECT 1 FROM omayowa_matches WHERE board_id=? AND winner IS NULL AND cancelled=0)';
export const dayOpen='NOT EXISTS (SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=?)';

export async function closeDay(id:string,day:string,entry:string,aliases:Record<string,string>){
  const open=env.DB!.prepare(
    `INSERT INTO omayowa_finals (board_id,day,close_id) SELECT ?,?,? WHERE ${noActive} AND NOT EXISTS (SELECT 1 FROM omayowa_boards WHERE id=? AND json_extract(lobby,'$.archiveOf')=?) ON CONFLICT DO NOTHING`
  ).bind(id,day,entry,id,entry,id);
  const settle=env.DB!.prepare(`
    WITH results AS (
      SELECT rowid AS seq,held_after,CASE winner WHEN 0 THEN first ELSE second END AS win,
        CASE winner WHEN 0 THEN second ELSE first END AS loss
      FROM omayowa_matches
      WHERE board_id=? AND day=? AND kind='regular' AND winner IS NOT NULL AND cancelled=0
    ), held AS (
      SELECT r.loss AS player,count(*) AS losses,max(r.seq) AS latest FROM results r
      WHERE r.seq>coalesce((SELECT max(w.seq) FROM results w WHERE w.win=r.loss),0)
      GROUP BY r.loss HAVING count(*)>=2 OR max(r.held_after IS NOT NULL)=1
    )
    INSERT INTO omayowa_entries (id,board_id,day,player,source,points,note,created)
    SELECT 'close:'||?||':'||hex(held.player),?,?,held.player,
      coalesce((SELECT value FROM json_each(?) WHERE key=held.player),held.player),coalesce((SELECT held_after FROM results WHERE seq=held.latest),held.losses),'本日の締め · 抱え堕ち',?
    FROM held WHERE EXISTS (SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=? AND close_id=? AND phase='closed')
    ON CONFLICT DO NOTHING`
  ).bind(id,day,entry,id,day,JSON.stringify(aliases),Date.now(),id,day,entry);
  const [closed]=await env.DB!.batch([open,settle]);
  if(closed.meta.changes)return true;
  return !!await env.DB!.prepare('SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=?').bind(id,day).first();
}

export async function beginBump(id:string,day:string,chicken:string){
  const entries=await env.DB!.prepare("SELECT e.player,e.points FROM omayowa_entries e JOIN omayowa_finals f ON f.board_id=e.board_id AND f.day=e.day WHERE e.board_id=? AND e.day=? AND e.voided=0 AND f.phase IN ('closed','bump')")
    .bind(id,day).all<{player:string;points:Points}>();
  const totals=new Map<string,bigint>();
  for(const entry of entries.results)totals.set(entry.player,(totals.get(entry.player)??BigInt(0))+pointValue(entry.points));
  const stake=totals.get(chicken);
  if(stake===undefined||stake<=BigInt(0)||[...totals.values()].some(total=>total>stake))return false;
  const result=await env.DB!.prepare(`
    UPDATE omayowa_finals SET phase='bump',chicken=?,stake=?
    WHERE board_id=? AND day=? AND phase='closed'`
  ).bind(chicken,storedPoints(stake),id,day).run();
  return !!result.meta.changes||!!await env.DB!.prepare(
    "SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=? AND phase='bump' AND chicken=?"
  ).bind(id,day,chicken).first();
}

export type BumpInvite={id:string;target:string;token:string};

export async function inviteBump(id:string,day:string,invite:BumpInvite,lobby:string){
  const serialized=JSON.stringify(invite);
  const result=await env.DB!.prepare(`
    UPDATE omayowa_finals SET invite=?
    WHERE board_id=? AND day=? AND phase='bump' AND chicken<>? AND ${noActive}
      AND (invite IS NULL OR invite=?)
      AND EXISTS (SELECT 1 FROM omayowa_boards WHERE id=? AND lobby=?)`
  ).bind(serialized,id,day,invite.target,id,serialized,id,lobby).run();
  return !!result.meta.changes;
}

export async function answerBump(id:string,day:string,entry:string,token:string,decision:'accept'|'decline'|'cancel',lobby:string){
  const inviteWhere="board_id=? AND day=? AND phase='bump' AND json_extract(invite,'$.id')=? AND (?=1 OR json_extract(invite,'$.token')=?)";
  const args=[id,day,entry,decision==='cancel'?1:0,token];
  const clear=env.DB!.prepare(`UPDATE omayowa_finals SET invite=NULL WHERE ${inviteWhere}`).bind(...args);
  if(decision!=='accept')return !!(await clear.run()).meta.changes;
  const insert=env.DB!.prepare(`
    INSERT INTO omayowa_matches (id,board_id,day,first,second,kind,created)
    SELECT ?,board_id,day,chicken,json_extract(invite,'$.target'),'bump',? FROM omayowa_finals
    WHERE ${inviteWhere} AND EXISTS (SELECT 1 FROM omayowa_boards WHERE id=? AND lobby=?)
    ON CONFLICT DO NOTHING`).bind(entry,Date.now(),...args,id,lobby);
  const clearStarted=env.DB!.prepare(`
    UPDATE omayowa_finals SET invite=NULL WHERE ${inviteWhere}
    AND EXISTS (SELECT 1 FROM omayowa_matches WHERE id=? AND board_id=? AND kind='bump')`
  ).bind(...args,entry,id);
  const [saved]=await env.DB!.batch([insert,clearStarted]);
  return !!saved.meta.changes;
}

export async function finalizeDay(id:string,day:string){
  await env.DB!.prepare(`
    UPDATE omayowa_finals SET phase='final',invite=NULL
    WHERE board_id=? AND day=? AND ${noActive}`
  ).bind(id,day,id).run();
  return !!await env.DB!.prepare(
    "SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=? AND phase='final'"
  ).bind(id,day).first();
}

export async function restartDay(id:string,day:string,closeId:string){
  const completed="EXISTS (SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=? AND close_id=? AND phase='final')";
  const archiveExists="EXISTS (SELECT 1 FROM omayowa_boards WHERE id=? AND json_extract(lobby,'$.archiveOf')=?)";
  const archive=env.DB!.prepare(`
    INSERT INTO omayowa_boards (id,name,owner,lobby)
    SELECT ?,name,owner,json_object('archiveOf',id,'titles',coalesce(json_extract(lobby,'$.titles'),json('{}')))
    FROM omayowa_boards WHERE id=? AND ${completed} AND ${noActive}
    ON CONFLICT DO NOTHING
  `).bind(closeId,id,id,day,closeId,id);
  const link=env.DB!.prepare(`
    UPDATE omayowa_boards SET lobby=json_set(lobby,'$.archives',
      json_insert(coalesce(json_extract(lobby,'$.archives'),json('[]')),'$[#]',json_object('id',?,'day',?)))
    WHERE id=? AND ${completed} AND ${archiveExists}
  `).bind(closeId,day,id,id,day,closeId,closeId,id);
  const moveEntries=env.DB!.prepare(`
    UPDATE omayowa_entries SET board_id=? WHERE board_id=? AND day=? AND ${completed} AND ${archiveExists}
  `).bind(closeId,id,day,id,day,closeId,closeId,id);
  const moveMatches=env.DB!.prepare(`
    UPDATE omayowa_matches SET board_id=? WHERE board_id=? AND day=? AND ${completed} AND ${archiveExists}
  `).bind(closeId,id,day,id,day,closeId,closeId,id);
  const moveFinal=env.DB!.prepare(`
    UPDATE omayowa_finals SET board_id=? WHERE board_id=? AND day=? AND close_id=? AND phase='final' AND ${archiveExists}
  `).bind(closeId,id,day,closeId,closeId,id);
  const [created]=await env.DB!.batch([archive,link,moveEntries,moveMatches,moveFinal]);
  return !!created.meta.changes||!!await env.DB!.prepare(
    'SELECT 1 FROM omayowa_finals WHERE board_id=? AND day=? AND close_id=? AND '+archiveExists
  ).bind(closeId,day,closeId,closeId,id).first();
}
