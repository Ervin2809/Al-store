import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "https://al-store.biz.id",
  "Access-Control-Allow-Headers": "content-type, x-office-monitor-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
async function notifyOfficeTelegram(text:string){
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const {data:cfg}=await createClient(url,key,{auth:{persistSession:false}}).from("ai_config").select("value").eq("key","webhook_secret").maybeSingle();
 if(!cfg?.value)return false;
 try{const r=await fetch(url+"/functions/v1/office-telegram/notify",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+key,"x-office-monitor-secret":cfg.value},body:JSON.stringify({text})});return r.ok;}catch{return false;}
}
async function notifyOfficeEmail(text:string){
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const {data:cfg}=await createClient(url,key,{auth:{persistSession:false}}).from("ai_config").select("value").eq("key","webhook_secret").maybeSingle();
 if(!cfg?.value)return false;
 try{const r=await fetch(url+"/functions/v1/office-email",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+key,"x-office-monitor-secret":cfg.value},body:JSON.stringify({subject:"Laporan harian AL-STORE OFFICIAL",text})});return r.ok;}catch{return false;}
}

async function sendTelegram(text:string){
 const token=Deno.env.get("OFFICE_TELEGRAM_BOT_TOKEN"),chat=Deno.env.get("OFFICE_TELEGRAM_CHAT_ID");
 if(!token||!chat)return {configured:false,ok:false};
 try{const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chat,text,disable_web_page_preview:true})});return {configured:true,ok:r.ok};}catch{return {configured:true,ok:false};}
}
async function sendOfficeEmail(subject:string,text:string){
 const token=Deno.env.get("CF_EMAIL_API_TOKEN"),account=Deno.env.get("CF_ACCOUNT_ID"),to=Deno.env.get("OFFICE_EMAIL_TO"),from=Deno.env.get("OFFICE_EMAIL_FROM");
 if(!token||!account||!to||!from)return {configured:false,ok:false};
 try{const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/email/sending/send`,{method:"POST",headers:{"Authorization":`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({to,from:{address:from,name:"AL-STORE OFFICIAL · Kantor CEO"},subject,text,html:`<div style="font-family:Arial,sans-serif;white-space:pre-wrap">${text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")}</div>`})});return {configured:true,ok:r.ok};}catch{return {configured:true,ok:false};}
}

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
      await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:`⚠️ Tugas "${task.title}" terdeteksi macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`,message_type:"system",metadata:{task_id:task.id,alert_type:"stale_task"}});
      await notifyOfficeTelegram(`⚠️ ALSTORE OFFICE\\nTugas "${task.title}" macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`);
      await sendTelegram(`⚠️ ALSTORE OFFICE\\nTugas "${task.title}" macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`);
    }
    const {data:working}=await db.from("office_employees").select("id,display_name,title").eq("status","working");
    for(const emp of working||[]){
      const {count}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("assigned_to",emp.id).eq("status","in_progress");
      if(!count)await db.from("office_employees").update({status:"idle"}).eq("id",emp.id);
    }
    const {count:queued}=await db.from("office_tasks").select("id",{count:"exact",head:true}).in("status",["queued","backlog"]);
    const {count:blocked}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","blocked");
    let autoRunCount=0;
    const providerKey=Deno.env.get("BANGUNWEB_API_KEY");
    if(providerKey){
      const {data:queue}=await db.from("office_tasks").select("id,title,description,priority,assigned_to")
        .in("status",["queued","backlog"]).eq("requires_ceo_approval",false).not("assigned_to","is",null)
        .order("created_at",{ascending:true}).limit(2);
      for(const task of queue||[]){
        const {data:employee}=await db.from("office_employees").select("id,title,department,display_name,personality,model_config")
          .eq("id",task.assigned_to).eq("is_enabled",true).maybeSingle();
        if(!employee)continue;
        const {data:claim}=await db.from("office_tasks").update({status:"in_progress",started_at:now.toISOString()})
          .eq("id",task.id).in("status",["queued","backlog"]).select("id").maybeSingle();
        if(!claim)continue;
        await db.from("office_employees").update({status:"working"}).eq("id",employee.id);
        try{
          const {data:memories}=await db.from("office_memory").select("memory_scope,category,content")
            .or(`employee_id.is.null,employee_id.eq.${employee.id}`)
            .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`).order("importance",{ascending:false}).limit(8);
          const memory=(memories||[]).map((m:any)=>`[${m.memory_scope}/${m.category}] ${m.content}`).join("\\n");
          const model=employee.model_config?.model||"bw-swift";
          const response=await fetch("https://router.bangunweb.com/v1/chat/completions",{
            method:"POST",headers:{"Authorization":`Bearer ${providerKey}`,"Content-Type":"application/json"},
            body:JSON.stringify({model,messages:[
              {role:"system",content:`Kamu adalah ${employee.display_name||employee.title}, ${employee.title} di AL-STORE OFFICIAL. Divisi: ${employee.department}. Karakter: ${JSON.stringify(employee.personality||{})}. Memori: ${memory||"Belum ada"}. Jawab dalam Bahasa Indonesia. Kerjakan analisis dan hasil konkret. Jangan mengaku mengubah sistem eksternal. Jangan menyentuh saldo, pembayaran, order, autentikasi, atau keamanan. Tindakan sensitif harus menunggu CEO.`},
              {role:"user",content:`TUGAS: ${task.title}\\nPRIORITAS: ${task.priority}\\nDESKRIPSI: ${task.description||"Tidak ada"}\\nBerikan hasil, rekomendasi, risiko, dan langkah berikutnya.`}
            ],temperature:0.55,max_tokens:1200})
          });
          const result=await response.json();if(!response.ok)throw new Error(result?.error?.message||`Provider HTTP ${response.status}`);
          const output=result?.choices?.[0]?.message?.content;if(typeof output!=="string"||!output.trim())throw new Error("Jawaban kosong");
          await db.from("office_tasks").update({status:"review",result:{output:output.trim(),model:result.model||model}}).eq("id",task.id);
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"employee",sender_employee_id:employee.id,body:`Laporan tugas: ${task.title}\\n\\n${output.trim()}`,message_type:"handoff",metadata:{task_id:task.id,model:result.model||model}});
          await db.from("office_activities").insert({employee_id:employee.id,task_id:task.id,activity_type:"task_report",summary:`${employee.display_name||employee.title} menyelesaikan tugas otomatis dan mengirim hasil untuk review CEO`,details:{model:result.model||model}});
          autoRunCount++;
        }catch(error){
          await db.from("office_tasks").update({status:"blocked",result:{error:String(error).slice(0,250)}}).eq("id",task.id);
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:`⚠️ Tugas "${task.title}" gagal diproses dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`,message_type:"system",metadata:{task_id:task.id}});
        }finally{await db.from("office_employees").update({status:"idle"}).eq("id",employee.id);}
      }
    }
    const {count:review}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","review");
    return respond(200,{ok:true,checked_at:now.toISOString(),stale_tasks_moved:(stale||[]).length,auto_run_completed:autoRunCount,provider_configured:!!providerKey,queued:queued||0,blocked:blocked||0,awaiting_review:review||0});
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
    const {error}=await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:summary,message_type:"system",metadata:{report_date:now.toISOString().slice(0,10)}});
    if(error)return respond(500,{error:"Gagal menyimpan laporan harian."});
    await db.from("office_activities").insert({activity_type:"daily_report",summary:"Laporan harian kantor dibuat otomatis",details:{generated_at:now.toISOString()}});
    const [telegramDelivery,emailDelivery]=await Promise.all([notifyOfficeTelegram(summary),notifyOfficeEmail(summary)]);
    const [telegramDelivery,emailDelivery]=await Promise.all([
      sendTelegram(summary),
      sendOfficeEmail("Laporan harian AL-STORE OFFICIAL",summary)
    ]);
    return respond(200,{ok:true,report:summary,telegram_delivery:telegramDelivery,email_delivery:emailDelivery});
  }
  return respond(400,{error:"Unknown action"});
});