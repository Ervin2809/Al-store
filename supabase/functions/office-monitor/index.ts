import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "https://al-store.biz.id",
  "Access-Control-Allow-Headers": "content-type, x-office-monitor-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return respond(405,{error:"Method not allowed"});
  const url=Deno.env.get("SUPABASE_URL")!;
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const db=createClient(url,serviceKey,{auth:{persistSession:false}});
  const {data:cfg,error:cfgError}=await db.from("ai_config").select("value").eq("key","webhook_secret").maybeSingle();
  const expected=typeof cfg?.value==="string"?cfg.value:String(cfg?.value??"").replace(/^"|"$/g,"");
  const supplied=req.headers.get("x-office-monitor-secret")||"";
  if(cfgError||!expected||supplied.length!==expected.length||supplied!==expected)return respond(401,{error:"Unauthorized"});
  let action="sweep";try{const body=await req.json();if(typeof body.action==="string")action=body.action;}catch{}
  const now=new Date();
  if(action==="sweep"){
    const staleBefore=new Date(now.getTime()-45*60*1000).toISOString();
    const {data:stale,error:staleError}=await db.from("office_tasks").select("id,title,assigned_to").eq("status","in_progress").lt("started_at",staleBefore).limit(50);
    if(staleError)return respond(500,{error:"Gagal memeriksa tugas yang macet."});
    for(const task of stale||[]){
      await db.from("office_tasks").update({status:"blocked",result:{reason:"No completion heartbeat within 45 minutes; moved to blocked by office monitor."}}).eq("id",task.id);
      if(task.assigned_to)await db.from("office_employees").update({status:"idle"}).eq("id",task.assigned_to);
      await db.from("office_activities").insert({employee_id:task.assigned_to,task_id:task.id,activity_type:"task_stale",summary:`Tugas "${task.title}" dipindahkan ke BLOCKED oleh monitor kantor`,details:{threshold_minutes:45}});
      await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:`⚠️ Tugas "${task.title}" terdeteksi macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`,message_type:"alert",metadata:{task_id:task.id,alert_type:"stale_task"}});
    }
    const {data:working}=await db.from("office_employees").select("id,display_name,title").eq("status","working");
    for(const emp of working||[]){
      const {count}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("assigned_to",emp.id).eq("status","in_progress");
      if(!count)await db.from("office_employees").update({status:"idle"}).eq("id",emp.id);
    }
    const {count:queued}=await db.from("office_tasks").select("id",{count:"exact",head:true}).in("status",["queued","backlog"]);
    const {count:blocked}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","blocked");
    const {count:review}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","review");
    return respond(200,{ok:true,checked_at:now.toISOString(),stale_tasks_moved:(stale||[]).length,queued:queued||0,blocked:blocked||0,awaiting_review:review||0});
  }
  if(action==="daily_report"){
    const since=new Date(now.getTime()-24*60*60*1000).toISOString();
    const [tasks,activities,meetings,employees]=await Promise.all([
      db.from("office_tasks").select("status").gte("created_at",since),
      db.from("office_activities").select("activity_type").gte("occurred_at",since),
      db.from("office_meetings").select("status").gte("created_at",since),
      db.from("office_employees").select("id,status,is_enabled")
    ]);
    const count=(arr:any[]|null,key:string,value:string)=> (arr||[]).filter(x=>x[key]===value).length;
    const summary=[
      "LAPORAN HARIAN KANTOR AL-STORE OFFICIAL",
      `Periode: 24 jam terakhir hingga ${now.toISOString()}`,
      `Tugas dibuat: ${tasks.data?.length||0} · selesai: ${count(tasks.data,"status","done")} · review: ${count(tasks.data,"status","review")} · blocked: ${count(tasks.data,"status","blocked")}`,
      `Aktivitas tercatat: ${activities.data?.length||0}`,
      `Rapat tercatat: ${meetings.data?.length||0}`,
      `Karyawan aktif: ${count(employees.data,"is_enabled",true)} · sedang bekerja: ${count(employees.data,"status","working")}`,
      "Catatan: laporan dihitung dari aktivitas yang tercatat; tidak mengarang pekerjaan atau penjualan."
    ].join("\n");
    const {error}=await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:summary,message_type:"daily_report",metadata:{report_date:now.toISOString().slice(0,10)}});
    if(error)return respond(500,{error:"Gagal menyimpan laporan harian."});
    await db.from("office_activities").insert({activity_type:"daily_report",summary:"Laporan harian kantor dibuat otomatis",details:{generated_at:now.toISOString()}});
    return respond(200,{ok:true,report:summary});
  }
  return respond(400,{error:"Unknown action"});
});