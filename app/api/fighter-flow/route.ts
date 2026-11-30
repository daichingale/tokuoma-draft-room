import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {readFlow,starter} from '../../fighter-flow/model';

const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status:number)=>json({error},status);

async function canEdit(){
  const email=env.FIGHTER_FLOW_ADMIN_EMAIL?.trim().toLowerCase();
  if(!email)return false;
  const user=await getChatGPTUser();
  return !!user&&user.email.trim().toLowerCase()===email;
}

export async function GET(){
  try{
    const [row,admin]=await Promise.all([
      env.DB!.prepare('SELECT data,revision FROM fighter_flow WHERE id=1').first<{data:string;revision:number}>(),
      canEdit(),
    ]);
    return json({flow:row?readFlow(JSON.parse(row.data))??starter:starter,revision:row?.revision??0,admin});
  }catch{return fail('公開中の設定を読み込めませんでした。',503);}
}

export async function POST(req:Request){
  try{
    if(req.headers.get('Origin')!==new URL(req.url).origin||!await canEdit())return fail('管理者だけが公開できます。',403);
    const raw=await req.text();
    if(raw.length>50_000)return fail('設定が大きすぎます。',413);
    const body=JSON.parse(raw) as {flow?:unknown;revision?:number}|null;
    const flow=readFlow(body?.flow);
    const revision=body?.revision;
    if(!flow||typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<0)return fail('設定を確認してください。',400);
    if(!flow.title.trim()||!flow.questions.length||flow.questions.some(question=>!question.prompt.trim()||
      question.choices.some(choice=>!choice.label.trim()))){
      return fail('タイトル・質問・回答の文を入力してください。',400);
    }
    const db=env.DB!;
    const updated=revision===0
      ?await db.prepare('INSERT OR IGNORE INTO fighter_flow(id,data,revision) VALUES(1,?,1)').bind(JSON.stringify(flow)).run()
      :await db.prepare('UPDATE fighter_flow SET data=?,revision=revision+1 WHERE id=1 AND revision=?').bind(JSON.stringify(flow),revision).run();
    if(!updated.meta.changes)return fail('別の画面で公開内容が更新されました。下書きをコピーしてから再読み込みしてください。',409);
    return json({flow,revision:revision+1});
  }catch(error){
    if(error instanceof SyntaxError)return fail('設定を確認してください。',400);
    return fail('公開できませんでした。もう一度お試しください。',503);
  }
}
