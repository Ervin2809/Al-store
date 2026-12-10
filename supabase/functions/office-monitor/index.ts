import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "https://al-store.biz.id",
  "Access-Control-Allow-Headers": "content-type, x-office-monitor-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};



// Normalize standard and BangunWeb compact OpenAI-compatible message envelopes.
function extractProviderText(result: any): string {
  const roots = [result, result?.data, result?.result, result?.response, result?.body];
  for (const root of roots) {
    const choice = root?.choices?.[0];
    const message = choice?.message ?? choice?.m ?? choice?.delta;
    const content = message?.content ?? message?.c ?? choice?.text;
    if (typeof content === "string" && content.trim()) return content;
    if (Array.isArray(content)) {
      const joined = content.map((part: any) => typeof part === "string" ? part : (part?.text || part?.content || "")).join("\n");
      if (joined.trim()) return joined;
    }
    if (typeof root?.output_text === "string" && root.output_text.trim()) return root.output_text;
    if (Array.isArray(root?.output)) {
      const joined = root.output.flatMap((item: any) => item?.content || []).map((part: any) => part?.text || "").join("\n");
      if (joined.trim()) return joined;
    }
  }
  return "";
}
function providerShape(result: any) {
  const root = result?.data ?? result?.result ?? result?.response ?? result;
  const choice = root?.choices?.[0];
  const message = choice?.message ?? choice?.m ?? choice?.delta;
  const content = message?.content ?? message?.c ?? choice?.text;
  return {
    topKeys: result && typeof result === "object" ? Object.keys(result).slice(0, 20) : [typeof result],
    choiceKeys: choice && typeof choice === "object" ? Object.keys(choice).slice(0, 20) : [],
    messageKeys: message && typeof message === "object" ? Object.keys(message).slice(0, 20) : [],
    contentType: typeof content,
    finishReason: choice?.finish_reason ?? null,
    reasoningChars: typeof message?.reasoning_content === "string" ? message.reasoning_content.length : 0,
    completionTokens: root?.usage?.completion_tokens ?? null,
    contentArrayTypes: Array.isArray(content) ? content.map((x: any) => typeof x === "object" ? Object.keys(x).slice(0, 8) : typeof x) : []
  };
}
async function readProviderJson(response: Response): Promise<any> {
  const raw = await response.text();
  let parsed: any;
  try { parsed = JSON.parse(raw); }
  catch { throw new Error(`Provider returned non-JSON (HTTP ${response.status}): ${raw.slice(0, 240)}`); }
  if (!response.ok) throw new Error(parsed?.error?.message || parsed?.message || `Provider HTTP ${response.status}`);
  return parsed;
}

const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
async function checkGithubRepairAccess(){
 const token=Deno.env.get("GITHUB_REPAIR_TOKEN");
 if(!token)return {configured:false,repository_access:false,push_access:false,reason:"secret_missing"};
 try{
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),7000);
  const response=await fetch("https://api.github.com/repos/Ervin2809/Al-store",{
   headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"ALSTORE-Office-Monitor"},
   signal:controller.signal
  });clearTimeout(timer);
  if(!response.ok)return {configured:true,repository_access:false,push_access:false,reason:"github_http_"+response.status};
  const data=await response.json();
  return {configured:true,repository_access:true,push_access:data.permissions?.push===true,reason:data.permissions?.push===true?"ready":"token_has_no_push_access"};
 }catch(error){return {configured:true,repository_access:false,push_access:false,reason:"probe_failed:"+String(error).slice(0,100)};}
}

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
    const healthTargets=[
      {component:"website_home",url:"https://al-store.biz.id/"},
      {component:"virtual_office",url:"https://al-store.biz.id/office.html"},
      {component:"supabase_auth",url:"https://oktbpyuyveqegukfeydy.supabase.co/auth/v1/health"}
    ];
    const healthResults=[];
    for(const target of healthTargets){
      let status=0,ok=false,errorText="";
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),8000);
      try{
        const response=await fetch(target.url,{method:"GET",redirect:"follow",signal:controller.signal,headers:{"User-Agent":"ALSTORE-Office-Health-Monitor/1.0",...(target.component==="supabase_auth"&&Deno.env.get("SUPABASE_ANON_KEY")?{"apikey":Deno.env.get("SUPABASE_ANON_KEY")}:{})}});
        status=response.status;ok=response.ok;
        if(!ok)errorText="HTTP "+status;
      }catch(error){errorText=String(error).slice(0,180);}
      finally{clearTimeout(timeout);}
      const accessBlocked=status===401||status===403;
      const reachable=(status>=200&&status<500);
      healthResults.push({component:target.component,url:target.url,ok,status,reachable,access_blocked:accessBlocked,error:errorText});
      // A 401/403 proves the host responded; it is an access-control response,
      // not evidence that the service is down. Never create an outage incident from it.
      const actionableFailure=!ok&&!accessBlocked;
      const {data:openIncident}=await db.from("office_tasks").select("id")
        .eq("title","AUTOMATIC HEALTH INCIDENT: "+target.component)
        .in("status",["queued","backlog","in_progress","blocked","review"]).limit(1).maybeSingle();
      if(actionableFailure&&!openIncident){
        const {data:owner}=await db.from("office_employees").select("id,display_name,title").eq("role_key","cto").eq("is_enabled",true).maybeSingle();
        const assignee=owner?.id||null;
        const {data:incident,error:incidentError}=await db.from("office_tasks").insert({
          title:"AUTOMATIC HEALTH INCIDENT: "+target.component,
          description:"Monitor 24/7 mendeteksi endpoint tidak sehat. URL: "+target.url+". Hasil: "+errorText+". HTTP: "+status+". Diagnosis penyebab, cek dependensi dan log yang tersedia, siapkan perbaikan aman dan langkah verifikasi. Jangan mengubah pembayaran, saldo, pesanan, autentikasi, keamanan, atau data pelanggan. Perubahan kode/deploy produksi wajib melalui persetujuan CEO.",
          status:"queued",priority:"urgent",assigned_to:assignee,created_by:"system",requires_ceo_approval:false
        }).select("id").single();
        if(!incidentError&&incident){
          await db.from("office_activities").insert({employee_id:assignee,task_id:incident.id,activity_type:"health_incident",summary:"Gangguan otomatis terdeteksi pada "+target.component,details:{component:target.component,url:target.url,http_status:status,error:errorText}});
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:"🚨 ALSTORE 24/7 MONITOR: "+target.component+" tidak sehat. Tugas diagnosis otomatis dibuat untuk CTO. Detail: "+errorText, message_type:"system",metadata:{task_id:incident.id,component:target.component}});
          await notifyOfficeTelegram("🚨 ALSTORE 24/7 MONITOR\n"+target.component+" tidak sehat ("+errorText+"). Tugas diagnosis otomatis dibuat.");
        }
      }
      if(ok){
        const {data:lastIncident}=await db.from("office_activities").select("occurred_at")
          .eq("activity_type","health_incident").contains("details",{component:target.component})
          .order("occurred_at",{ascending:false}).limit(1).maybeSingle();
        const {data:lastRecovery}=await db.from("office_activities").select("occurred_at")
          .eq("activity_type","health_recovered").contains("details",{component:target.component})
          .order("occurred_at",{ascending:false}).limit(1).maybeSingle();
        if(lastIncident&&(!lastRecovery||lastIncident.occurred_at>lastRecovery.occurred_at)){
          await db.from("office_activities").insert({activity_type:"health_recovered",summary:"Endpoint pulih: "+target.component,details:{component:target.component,url:target.url,http_status:status}});
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:"✅ ALSTORE monitor: "+target.component+" kembali merespons normal (HTTP "+status+").",message_type:"system",metadata:{component:target.component}});
          await notifyOfficeTelegram("✅ ALSTORE monitor\n"+target.component+" kembali normal (HTTP "+status+").");
        }
      }
    }
    const staleBefore=new Date(now.getTime()-45*60*1000).toISOString();
    const {data:stale,error:staleError}=await db.from("office_tasks").select("id,title,assigned_to").eq("status","in_progress").lt("started_at",staleBefore).limit(50);
    if(staleError)return respond(500,{error:"Gagal memeriksa tugas yang macet."});
    for(const task of stale||[]){
      await db.from("office_tasks").update({status:"blocked",result:{reason:"No completion heartbeat within 45 minutes; moved to blocked by office monitor."}}).eq("id",task.id);
      if(task.assigned_to)await db.from("office_employees").update({status:"idle"}).eq("id",task.assigned_to);
      await db.from("office_activities").insert({employee_id:task.assigned_to,task_id:task.id,activity_type:"task_stale",summary:`Tugas "${task.title}" dipindahkan ke BLOCKED oleh monitor kantor`,details:{threshold_minutes:45}});
      await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:`⚠️ Tugas "${task.title}" terdeteksi macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`,message_type:"system",metadata:{task_id:task.id,alert_type:"stale_task"}});
      await notifyOfficeTelegram(`⚠️ ALSTORE OFFICE\\nTugas "${task.title}" macet lebih dari 45 menit dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`);

    }
    const {data:working}=await db.from("office_employees").select("id,display_name,title").eq("status","working");
    for(const emp of working||[]){
      const {count}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("assigned_to",emp.id).eq("status","in_progress");
      if(!count)await db.from("office_employees").update({status:"idle"}).eq("id",emp.id);
    }
    const {data:failedJobs}=await db.from("office_tasks").select("id,title,result,assigned_to")
      .eq("status","blocked").not("assigned_to","is",null).order("updated_at",{ascending:true}).limit(20);
    let retryCount=0;
    for(const failed of failedJobs||[]){
      const failure=String(failed.result?.error||"");
      const attempts=Number(failed.result?.retry_count||0);
      const transient=/Provider HTTP (429|500|502|503|504)|fetch failed|timed out|network|Jawaban kosong|hasil kosong/i.test(failure);
      if(!transient||attempts>=2)continue;
      const {data:retryClaim}=await db.from("office_tasks").update({status:"queued",started_at:null,completed_at:null,result:{...failed.result,retry_count:attempts+1,last_retry_at:now.toISOString()}})
        .eq("id",failed.id).eq("status","blocked").select("id").maybeSingle();
      if(retryClaim){
        retryCount++;
        await db.from("office_activities").insert({task_id:failed.id,employee_id:failed.assigned_to,activity_type:"task_retry",summary:"Tugas otomatis dimasukkan ulang setelah kegagalan sementara",details:{retry_count:attempts+1}});
      }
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
        if(/\[GITHUB_CHANGE\]/i.test(task.description||"")){
          try {
            const runtimeResponse = await fetch(url + "/functions/v1/office-agent-runtime", {
              method: "POST",
              headers: { "Content-Type": "application/json", "apikey": Deno.env.get("SUPABASE_ANON_KEY") || "", "x-office-internal-secret": expected },
              body: JSON.stringify({ action: "run_task", taskId: task.id, employeeId: task.assigned_to })
            });
            const runtimeResult = await runtimeResponse.json();
            if (!runtimeResponse.ok || !runtimeResult?.ok) throw new Error(runtimeResult?.error || "Runtime gagal menjalankan tugas CTO.");
            autoRunCount++;
          } catch (error) {
            const reason = String(error).slice(0, 300);
            await db.from("office_tasks").update({ status: "blocked", result: { error: reason, source: "office-monitor" } }).eq("id", task.id).in("status", ["queued","backlog"]);
            await db.from("office_activities").insert({ task_id: task.id, employee_id: task.assigned_to, activity_type: "task_runtime_error", summary: "Runtime CTO gagal dipanggil oleh monitor", details: { error: reason } });
          }
          continue;
        }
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
            ],temperature:0.55,max_tokens:4096})
          });
          const result=await readProviderJson(response);
          const output=extractProviderText(result);if(!output.trim())throw new Error("Jawaban kosong; schema="+JSON.stringify(providerShape(result)));
          await db.from("office_tasks").update({status:"review",result:{output:output.trim(),model:result.model||model}}).eq("id",task.id);
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"employee",sender_employee_id:employee.id,body:`Laporan tugas: ${task.title}\\n\\n${output.trim()}`,message_type:"handoff",metadata:{task_id:task.id,model:result.model||model}});
          await db.from("office_activities").insert({employee_id:employee.id,task_id:task.id,activity_type:"task_report",summary:`${employee.display_name||employee.title} menyelesaikan tugas otomatis dan mengirim hasil untuk review CEO`,details:{model:result.model||model}});
          if(employee.role_key==="cto"&&task.title.startsWith("AUTOMATIC HEALTH INCIDENT:")){
            const {data:qa}=await db.from("office_employees").select("id").eq("role_key","qa_risk").eq("is_enabled",true).maybeSingle();
            const qaTitle="QA VALIDATION: "+task.title;
            const {data:existingQA}=await db.from("office_tasks").select("id").eq("title",qaTitle).in("status",["queued","backlog","in_progress","blocked","review"]).limit(1).maybeSingle();
            if(qa?.id&&!existingQA){
              await db.from("office_tasks").insert({title:qaTitle,description:"Lakukan pemeriksaan independen atas diagnosis CTO berikut. Temuan CTO: "+output.trim()+". Verifikasi apakah kesimpulan didukung data yang tersedia, tulis risiko, test plan dan kriteria pemulihan. Jangan mengubah produksi atau data sensitif.",status:"queued",priority:"high",assigned_to:qa.id,created_by:"system",requires_ceo_approval:false});
              await db.from("office_messages").insert({conversation_key:"main",sender_type:"employee",sender_employee_id:employee.id,body:"Saya meneruskan diagnosis gangguan ke QA & Risk untuk validasi independen sebelum CEO mengambil keputusan.",message_type:"handoff",metadata:{task_id:task.id,recipient_role:"qa_risk"}});
            }
          }
          autoRunCount++;
        }catch(error){
          await db.from("office_tasks").update({status:"blocked",result:{error:String(error).slice(0,250)}}).eq("id",task.id);
          await db.from("office_messages").insert({conversation_key:"main",sender_type:"system",body:`⚠️ Tugas "${task.title}" gagal diproses dan dipindahkan ke BLOCKED. Perlu ditinjau CEO.`,message_type:"system",metadata:{task_id:task.id}});
        }finally{await db.from("office_employees").update({status:"idle"}).eq("id",employee.id);}
      }
    }
    const {count:review}=await db.from("office_tasks").select("id",{count:"exact",head:true}).eq("status","review");
    const githubRepairAccess=await checkGithubRepairAccess();
    const {data:lastGithubCheck}=await db.from("office_activities").select("details").eq("activity_type","github_repair_access_check").order("occurred_at",{ascending:false}).limit(1).maybeSingle();
    if(lastGithubCheck?.details?.reason!==githubRepairAccess.reason||lastGithubCheck?.details?.push_access!==githubRepairAccess.push_access){
      await db.from("office_activities").insert({activity_type:"github_repair_access_check",summary:githubRepairAccess.reason==="ready"?"GitHub repair token valid dan akses repository tersedia":"GitHub repair token perlu diperiksa",details:githubRepairAccess});
    }
    return respond(200,{ok:true,checked_at:now.toISOString(),stale_tasks_moved:(stale||[]).length,retried_tasks:retryCount,auto_run_completed:autoRunCount,provider_configured:!!providerKey,github_repair:githubRepairAccess,queued:queued||0,blocked:blocked||0,awaiting_review:review||0});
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
    const telegramDelivery=await notifyOfficeTelegram(summary);
    return respond(200,{ok:true,report:summary,telegram_delivery:telegramDelivery,email_delivery:"deferred_by_ceo"});
  }
  return respond(400,{error:"Unknown action"});
});