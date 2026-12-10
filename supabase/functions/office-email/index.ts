import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json(405,{error:"POST only"});
 const url=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const db=createClient(url,service,{auth:{persistSession:false}});
 const {data:cfg}=await db.from("ai_config").select("value").eq("key","webhook_secret").maybeSingle();
 if(!cfg?.value||req.headers.get("x-office-monitor-secret")!==cfg.value)return json(401,{error:"Unauthorized"});
 const token=Deno.env.get("CF_EMAIL_API_TOKEN");
 const account="808dd9085dafddaeda03d52e00093df3";
 const to=Deno.env.get("OFFICE_EMAIL_TO"),from=Deno.env.get("OFFICE_EMAIL_FROM")||"office@office-mail.al-store.biz.id";
 if(!token||!to)return json(503,{error:"Cloudflare Email belum dikonfigurasi"});
 let payload:any;try{payload=await req.json()}catch{return json(400,{error:"Invalid JSON"})}
 const subject=String(payload?.subject||"Laporan kantor ALSTORE").slice(0,160);
 const text=String(payload?.text||"").slice(0,12000);
 if(!text)return json(400,{error:"Email body is empty"});
 const html="<div style='font-family:Arial,sans-serif;white-space:pre-wrap'>"+text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")+"</div>";
 const sent=await fetch("https://api.cloudflare.com/client/v4/accounts/"+account+"/email/sending/send",{
  method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
  body:JSON.stringify({to,from:{address:from,name:"AL-STORE OFFICIAL · Kantor CEO"},subject,text,html})
 });
 const result=await sent.json();
 if(!sent.ok)return json(502,{ok:false,error:"Cloudflare menolak pengiriman email",status:sent.status});
 return json(200,{ok:true,result_id:result?.result?.id||null});
});