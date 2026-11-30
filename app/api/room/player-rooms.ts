import {env} from 'cloudflare:workers';

export async function findPlayerRooms(token:string){
  const links=await env.DB!.prepare(
    'WITH RECURSIVE identities(token) AS (SELECT ? UNION SELECT source FROM stats_transfer JOIN identities ON claimed_by=identities.token) SELECT token FROM identities',
  ).bind(token).all<{token:string}>();
  const identities=links.results.map(row=>row.token);
  const {results}=await env.DB!.prepare(
    "SELECT id, expires, data FROM rooms WHERE EXISTS (SELECT 1 FROM json_each(COALESCE(json_extract(data, '$.members'), json_extract(data, '$.players'))) WHERE json_extract(value, '$.token') IN (SELECT value FROM json_each(?))) ORDER BY expires DESC, id",
  ).bind(JSON.stringify(identities)).all<{id:string;expires:number;data:string}>();
  return {identities,rooms:results};
}
