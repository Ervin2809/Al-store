import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-telegram-bot-api-secret-token, x-office-monitor-secret","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:corsHeaders});
const api=(token:string,method:string,body:Record<string,unknown>)=>fetch(`https://api.telegram.org/bot${token}/${method}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{status:200,headers:corsHeaders});
 if(req.method!=="POST")return json(405,{error:"POST only"});
 const token=Deno.env.get("OFFICE_TELEGRAM_BOT_TOKEN")||"";
 const webhookSecret=Deno.env.get("OFFICE_TELEGRAM_WEBHOOK_SECRET")||"";
 const enrollmentCode=Deno.env.get("OFFICE_TELEGRAM_ENROLLMENT_CODE")||"";
 if(!token||!webhookSecret)return json(503,{error:"Office Telegram belum dikonfigurasi. Tambahkan token bot dan webhook secret."});
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const path=new URL(req.url).pathname;
 if(path.endsWith("/notify")){
  const internal=req.headers.get("x-office-monitor-secret")||"";
  const {data:cfg}=await db.from("ai_config").select("value").eq("key","webhook_secret").maybeSingle();
  if(!cfg?.value||internal!==cfg.value)return json(401,{error:"Unauthorized"});
  let payload:any;try{payload=await req.json()}catch{return json(400,{error:"Invalid JSON"})}
  const message=String(payload?.text||"").slice(0,3900);if(!message)return json(400,{error:"Message required"});
  const {data:ownerChat}=await db.from("ai_config").select("value").eq("key","office_telegram_chat_id").maybeSingle();
  const target=Deno.env.get("OFFICE_TELEGRAM_CHAT_ID")||ownerChat?.value;
  if(!target)return json(409,{error:"CEO Telegram chat belum diaktifkan"});
  const sent=await api(token,"sendMessage",{chat_id:target,text:message,disable_web_page_preview:true});
  return json(sent.ok?200:502,{ok:sent.ok});
 }
 if(path.endsWith("/setup")){
  const auth=req.headers.get("Authorization")||"";
  const jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  const anon=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")||"",{auth:{persistSession:false}});
  const {data:userData}=await anon.auth.getUser(jwt);
  if(!userData?.user)return json(401,{error:"CEO login required"});
  const {data:profile}=await db.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
  if(profile?.role!=="admin")return json(403,{error:"CEO access only"});
  const base=Deno.env.get("SUPABASE_URL")!;
  const result=await api(token,"setWebhook",{url:base+"/functions/v1/office-telegram",secret_token:webhookSecret,allowed_updates:["message"],drop_pending_updates:false});
  const payload=await result.json();return json(result.ok?200:502,{ok:result.ok,telegram:payload.description||"Webhook setup response"});
 }
 if(req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==webhookSecret)return json(401,{error:"Invalid Telegram webhook secret"});
 let update:any;try{update=await req.json()}catch{return json(400,{error:"Invalid JSON"})}
 const msg=update?.message;
 if(!msg?.chat?.id)return json(200,{ok:true,ignored:true});
 const chatId=String(msg.chat.id);
 const {data:chatCfg}=await db.from("ai_config").select("value").eq("key","office_telegram_chat_id").maybeSingle();
 const enrolled=Deno.env.get("OFFICE_TELEGRAM_CHAT_ID")||chatCfg?.value||"";
 const text=String(msg.text||"").trim();
 const send=async(value:string)=>api(token,"sendMessage",{chat_id:chatId,text:value,parse_mode:"HTML",disable_web_page_preview:true});
 if(!enrolled){
  const match=text.match(/^\/claim\s+(\S+)$/i);
  if(!enrollmentCode||!match||match[1]!==enrollmentCode){await send("Bot kantor belum diaktifkan. Kirim /claim KODE-AKTIVASI yang dibuat CEO.");return json(200,{ok:true,claim_required:true});}
  const {error}=await db.from("ai_config").upsert({key:"office_telegram_chat_id",value:chatId,updated_at:new Date().toISOString()},{onConflict:"key"});
  if(error)return json(500,{error:"Gagal menyimpan chat CEO"});
  await send("✅ Telegram CEO berhasil dihubungkan ke AL-STORE OFFICIAL. Ketik /help untuk perintah.");
  return json(200,{ok:true,claimed:true});
 }
 if(chatId!==String(enrolled))return json(200,{ok:true,ignored:true});
 if(!text)return json(200,{ok:true});
 let reply="Perintah belum dikenal. Ketik /help untuk melihat perintah kantor.";
 if(/^\/(start|help)(@\w+)?$/i.test(text)){
  reply="<b>AL-STORE OFFICIAL · Kantor CEO</b>\n\n/status — ringkasan operasional\n/tasks — antrean tugas\n/report — laporan 24 jam\n/help — bantuan";
 }else if(/^\/status(@\w+)?$/i.test(text)){
  const [employees,queued,review,blocked,working]=await Promise.all([
   db.from("office_employees").select("display_name,title,status,is_enabled").eq("is_enabled",true),
   db.from("office_tasks").select("id",{count:"exact",head:true}).in("status",["queued","backlog"]),
   db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","review"),
   db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","blocked"),
   db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","in_progress")
  ]);
  const staff=(employees.data||[]).map((e:any)=>`• ${e.display_name||e.title}: ${e.status}`).join("\n")||"Belum ada karyawan aktif";
  reply=`<b>STATUS KANTOR ALSTORE</b>\nTugas antre: ${queued.count||0}\nSedang dikerjakan: ${working.count||0}\nMenunggu review CEO: ${review.count||0}\nBlocked: ${blocked.count||0}\n\n<b>Karyawan</b>\n${staff}`;
 }else if(/^\/tasks(@\w+)?$/i.test(text)){
  const {data}=await db.from("office_tasks").select("title,status,priority").in("status",["queued","backlog","in_progress","review","blocked"]).order("created_at",{ascending:false}).limit(12);
  reply="<b>DAFTAR TUGAS</b>\n"+((data||[]).map((t:any)=>`• [${t.status}] ${t.title} (${t.priority})`).join("\n")||"Tidak ada tugas aktif.");
 }else if(/^\/report(@\w+)?$/i.test(text)){
  const since=new Date(Date.now()-86400000).toISOString();
  const {data}=await db.from("office_tasks").select("status").gte("created_at",since);
  const rows=data||[];
  const n=(s:string)=>rows.filter((x:any)=>x.status===s).length;
  reply=`<b>LAPORAN 24 JAM</b>\nTugas dibuat: ${rows.length}\nSelesai: ${n("done")}\nReview: ${n("review")}\nBlocked: ${n("blocked")}\nAntrean: ${n("queued")+n("backlog")}\n\nData berdasarkan catatan sistem, bukan perkiraan.`;
 }
 const sent=await send(reply);
 if(!sent.ok)return json(502,{error:"Telegram gagal mengirim balasan"});
 await db.from("office_activities").insert({activity_type:"telegram_command",summary:"CEO menggunakan bot kantor",details:{command:text.split(" ")[0]}});
 return json(200,{ok:true});
});