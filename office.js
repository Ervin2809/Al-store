import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const SUPABASE_URL = "https://oktbpyuyveqegukfeydy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4";
const CEO_EMAIL = "alpintandjung@gmail.com";
const OFFICE_RUNTIME_URL = SUPABASE_URL + "/functions/v1/office-agent-runtime";
const roles = [
 {id:"coo",name:"Chief Operating Officer",short:"COO",initials:"CO",room:"Operations Hub",color:0x9a6bff,desc:"Mengatur operasional harian dan koordinasi seluruh karyawan AI."},
 {id:"crm",name:"Customer Relations Manager",short:"CRM",initials:"CR",room:"Customer Care",color:0x54a8ff,desc:"Menangani percakapan pelanggan, keluhan, dan kepuasan pelanggan."},
 {id:"finance",name:"Finance Manager",short:"FINANCE",initials:"FN",room:"Finance Office",color:0x51c99b,desc:"Memantau pembayaran, saldo, rekonsiliasi, dan laporan keuangan."},
 {id:"product",name:"Product Manager",short:"PRODUCT",initials:"PM",room:"Product Lab",color:0xf0ae62,desc:"Mengelola katalog, key, top-up, dan riset produk baru."},
 {id:"marketing",name:"Marketing Manager",short:"MARKETING",initials:"MK",room:"Creative Studio",color:0xe77bb4,desc:"Mengembangkan promosi, branding, dan strategi penjualan."},
 {id:"cto",name:"Chief Technology Officer",short:"CTO",initials:"CT",room:"Technology Lab",color:0x62c6d8,desc:"Mengelola website, integrasi, keamanan, dan sistem AI."},
 {id:"bi",name:"Business Intelligence Analyst",short:"BI",initials:"BI",room:"Analytics Room",color:0x8fa7ff,desc:"Menganalisis transaksi, tren, dan performa bisnis."},
 {id:"qa",name:"Quality Assurance & Risk Manager",short:"QA",initials:"QA",room:"Quality & Risk",color:0xe18c75,desc:"Memeriksa kualitas kerja, risiko, dan kepatuhan SOP."}
];
const avatarModels = new Map();
const accessScreen=document.getElementById("accessScreen");
let officeDb=null;
async function authorize(){
 try{
  const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.user) return null;
  const {data,error}=await sb.auth.getUser();
  if(error || data?.user?.email?.toLowerCase()!==CEO_EMAIL) return null;
  return sb;
 }catch(e){console.error("Office auth:",e);return null;}
}
function showAccess(){accessScreen.hidden=false;document.querySelector(".office-shell").setAttribute("aria-hidden","true");}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
const roleKeyById={coo:"coo",crm:"customer_relations",finance:"finance",product:"product",marketing:"marketing",cto:"cto",bi:"business_intelligence",qa:"qa_risk"};
const statusLabels={offline:"Offline",idle:"Siap",working:"Sedang bekerja",meeting:"Sedang rapat",break:"Istirahat",error:"Perlu perhatian"};
async function loadOfficeData(sb){
 const [staffRes,tasksRes,activityRes]=await Promise.all([
  sb.from("office_employees").select("id,role_key,title,department,display_name,personality,model_config,status,is_enabled").order("created_at"),
  sb.from("office_tasks").select("id,title,description,status,priority,assigned_to,result,created_at"),
  sb.from("office_activities").select("id,employee_id,summary,activity_type,occurred_at").order("occurred_at",{ascending:false}).limit(8)
 ]);
 if(staffRes.error) throw staffRes.error;
 if(tasksRes.error) throw tasksRes.error;
 if(activityRes.error) throw activityRes.error;
 const staff=staffRes.data||[],tasks=tasksRes.data||[],activities=activityRes.data||[];
 const [meetingRes,memoryRes]=await Promise.all([sb.from("office_meetings").select("id,title,meeting_type,status,started_at,created_at").order("created_at",{ascending:false}).limit(12),sb.from("office_memory").select("id,category,content,importance,created_at").eq("memory_scope","shared").order("importance",{ascending:false}).limit(8)]);
 const byRole=new Map(staff.map(x=>[x.role_key,x]));
 roles.forEach(r=>{const row=byRole.get(roleKeyById[r.id]);if(row){r.dbId=row.id;r.displayName=row.display_name||"";r.personalityText=row.personality?.description||"";r.modelConfig=row.model_config||{};r.status=row.status;r.enabled=row.is_enabled;}});
 roles.forEach(r=>{const model=avatarModels.get(r.id);if(!model)return;model.userData.status=r.status||"offline";const halo=model.userData.halo;if(halo){const colors={working:0x54d99b,meeting:0x69aaff,error:0xff6d76,idle:0xc4a0ff};halo.material.color.setHex(colors[r.status]??0x777080);}});
 addStaffList();
 const active=staff.filter(x=>x.status==="working"||x.status==="meeting").length;
 const waiting=tasks.filter(x=>x.status==="backlog"||x.status==="queued").length;
 document.getElementById("workingCount").textContent=String(active);
 document.getElementById("waitingCount").textContent=String(waiting);
 populateEmployeeSelects(staff);
 renderTasks(tasks,staff);
 renderMeetings(meetingRes.data||[],staff);
 renderMemory(memoryRes.data||[]);
 const activityBox=document.querySelector(".activity-empty, .activity-feed");
 if(activities.length){
  const staffNames=new Map(staff.map(x=>[x.id,x.display_name||x.title]));
  activityBox.className="activity-feed";
  activityBox.setAttribute("aria-live","polite");
  activityBox.innerHTML=activities.map(a=>'<article class="office-activity-row" title="'+escapeHtml(a.summary)+'"><strong>'+escapeHtml(a.summary)+'</strong><small>'+escapeHtml(staffNames.get(a.employee_id)||"Sistem")+' · '+new Date(a.occurred_at).toLocaleString("id-ID",{timeZone:"Asia/Makassar"})+'</small></article>').join("");
 }else{
  activityBox.className="activity-empty";
  activityBox.removeAttribute("aria-live");
  activityBox.innerHTML='<span>◷</span><p>Belum ada aktivitas operasional yang tercatat.</p>';
 }
}
function addStaffList(){
 const list=document.getElementById("staffList");
 list.innerHTML=roles.map(r=>{const color=r.color.toString(16).padStart(6,"0");const label=statusLabels[r.status]||"Belum aktif";return `<button class="staff-item" type="button" data-staff="${r.id}"><span class="staff-avatar" style="background:#${color}22;color:#${color}">${r.initials}</span><span class="staff-copy"><strong>${escapeHtml(r.displayName||r.name)}</strong><small>${escapeHtml(r.room)} · ${escapeHtml(label)}</small></span><i class="staff-status"></i></button>`;}).join("");
 if(!list.dataset.bound){list.addEventListener("click",e=>{const b=e.target.closest("[data-staff]");if(b)openStaff(b.dataset.staff);});list.dataset.bound="1";}
}
function populateEmployeeSelects(staff){
 ["taskAssignee","chatEmployee","meetingAttendee"].forEach(id=>{
  const el=document.getElementById(id),old=el.value;
  const officeNames={coo:"COO",customer_relations:"Customer Service",finance:"Finance",product:"Product",marketing:"Marketing",cto:"CTO",business_intelligence:"Business Intelligence",qa_risk:"Quality Assurance"};
  el.innerHTML=(id==="meetingAttendee"?'<option value="">Semua divisi</option>':'<option value="">Pilih kantor / karyawan</option>')+
   staff.map(s=>{const office=officeNames[s.role_key]||s.department||s.title||"Tim";const person=s.display_name||s.title;return `<option value="${s.id}">${escapeHtml(person)} — Kantor ${escapeHtml(office)}</option>`;}).join("");
  if(old)el.value=old;
 });
}
function renderTasks(tasks,staff){
 const names=new Map(staff.map(s=>[s.id,s.display_name||s.title]));
 document.getElementById("taskList").innerHTML=tasks.length?tasks.map(t=>{
  const output=t.result?.output?String(t.result.output):"";
  const preview=output.slice(0,260);
  const label={backlog:"Antrean",queued:"Menunggu AI",in_progress:"Sedang dikerjakan",blocked:"Terhambat",review:"Perlu ditinjau",done:"Selesai",cancelled:"Dibatalkan"}[t.status]||t.status;
  const canRun=["backlog","queued"].includes(t.status);
  const outputPanel=output?`<small class="task-output">${escapeHtml(preview)}${output.length>260?"…":""}</small>${output.length>260?`<details class="task-output-details"><summary>Buka laporan lengkap (${output.length.toLocaleString("id-ID")} karakter)</summary><pre class="task-output-full">${escapeHtml(output)}</pre></details>`:""}`:"";
  return `<div class="data-row task-row"><div><strong>${escapeHtml(t.title)}</strong><small>${escapeHtml(names.get(t.assigned_to)||"Belum ditugaskan")} · ${escapeHtml(t.priority)}</small><small class="task-status-label">${escapeHtml(label)}</small>${outputPanel}</div><div class="task-actions"><select class="compact-select" data-task-status="${t.id}" aria-label="Status tugas"><option value="backlog" ${t.status==="backlog"?"selected":""}>Antrean</option><option value="queued" ${t.status==="queued"?"selected":""}>Menunggu AI</option><option value="in_progress" ${t.status==="in_progress"?"selected":""}>Dikerjakan</option><option value="blocked" ${t.status==="blocked"?"selected":""}>Terhambat</option><option value="review" ${t.status==="review"?"selected":""}>Ditinjau</option><option value="done" ${t.status==="done"?"selected":""}>Selesai</option><option value="cancelled" ${t.status==="cancelled"?"selected":""}>Batal</option></select>${canRun?`<button type="button" class="run-task-button" data-run-task="${t.id}" data-run-employee="${t.assigned_to}">▶ Jalankan</button>`:""}</div></div>`;
 }).join(""):'<p class="empty-note">Belum ada tugas. Kirim instruksi pertama kepada tim AI.</p>';
}
function renderMeetings(items,staff){
 document.getElementById("meetingList").innerHTML=items.length?items.map(m=>`<div class="data-row"><div><strong>${escapeHtml(m.title)}</strong><small>${escapeHtml(m.meeting_type)}</small></div><select class="compact-select" data-meeting-status="${m.id}"><option value="scheduled" ${m.status==="scheduled"?"selected":""}>Terjadwal</option><option value="in_progress" ${m.status==="in_progress"?"selected":""}>Berlangsung</option><option value="completed" ${m.status==="completed"?"selected":""}>Selesai</option><option value="cancelled" ${m.status==="cancelled"?"selected":""}>Batal</option></select></div>`).join(""):'<p class="empty-note">Belum ada rapat terjadwal.</p>';
}
function renderMemory(items){
 document.getElementById("memoryList").innerHTML=items.length?items.map(m=>`<div class="data-row memory-row"><div><strong>${escapeHtml(m.category)}</strong><small>${escapeHtml(m.content)}</small></div><span class="status-tag">P${m.importance}</span></div>`).join(""):'<p class="empty-note">Memori bersama belum memiliki catatan.</p>';
}
function openStaff(id){
 const r=roles.find(x=>x.id===id);if(!r)return;
 document.getElementById("staffDetail").innerHTML=`<div class="detail-role">${r.short} · STRUKTUR ORGANISASI</div><h2>${escapeHtml(r.displayName||r.name)}</h2><p>${escapeHtml(r.desc)}</p><p><b>Ruang kerja:</b> ${escapeHtml(r.room)}</p><span class="detail-state">${escapeHtml(statusLabels[r.status]||"Menunggu konfigurasi agen AI")}</span>
 <form id="employeeIdentityForm" class="office-form identity-form">
  <label>Nama karyawan AI<input id="employeeDisplayName" maxlength="60" value="${escapeHtml(r.displayName||"")}" placeholder="Nama yang disetujui CEO" required></label>
  <label>Model AI khusus (opsional)<input id="employeeModel" maxlength="100" value="${escapeHtml(r.modelConfig?.model||"")}" placeholder="Kosong = model default bw-swift"></label>
  <label>Kepribadian dan gaya komunikasi<textarea id="employeePersonality" rows="3" maxlength="600" placeholder="Contoh: tegas, teliti, komunikatif, humor seperlunya">${escapeHtml(r.personalityText||"")}</textarea></label>
  <label class="enable-label"><input id="employeeEnabled" type="checkbox" ${r.enabled?"checked":""}> Aktifkan agen AI setelah identitas disimpan</label>
  <button class="office-button" type="submit">Simpan identitas & status</button>
 </form>`; 
 document.getElementById("employeeIdentityForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!officeDb||!r.dbId)return;
  const display_name=document.getElementById("employeeDisplayName").value.trim();
  if(!display_name){alert("Nama karyawan wajib diisi.");return;}
  const personalityText=document.getElementById("employeePersonality").value.trim();
  const modelName=document.getElementById("employeeModel").value.trim();
  const modelConfig=modelName?{model:modelName}:{};
  const is_enabled=document.getElementById("employeeEnabled").checked;
  const {error}=await officeDb.from("office_employees").update({display_name,personality:{description:personalityText,voice:"natural",approved_by:"ceo"},model_config:modelConfig,is_enabled,status:is_enabled?"idle":"offline"}).eq("id",r.dbId);
  if(error){alert("Gagal menyimpan: "+error.message);return;}
  await officeDb.from("office_audit_log").insert({actor_type:"ceo",action:"employee_identity_updated",target_type:"office_employee",target_id:r.dbId,summary:"CEO memperbarui identitas dan status karyawan AI",metadata:{role_key:r.id,is_enabled,model_override:!!modelName}});
  r.displayName=display_name;r.personalityText=personalityText;r.modelConfig=modelConfig;r.enabled=is_enabled;r.status=is_enabled?"idle":"offline";
  document.getElementById("staffModal").hidden=true;await loadOfficeData(officeDb);
 });
 document.getElementById("staffModal").hidden=false;
}
document.getElementById("closeStaff").addEventListener("click",()=>document.getElementById("staffModal").hidden=true);
document.getElementById("staffModal").addEventListener("click",e=>{if(e.target.id==="staffModal")e.currentTarget.hidden=true;});
function startClock(){const el=document.getElementById("officeClock");const tick=()=>el.textContent=new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Makassar",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());tick();setInterval(tick,1000);}
function startScene(){
 const host=document.getElementById("officeScene");
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x303536);scene.fog=new THREE.Fog(0x303536,42,72);
 const camera=new THREE.PerspectiveCamera(34,host.clientWidth/host.clientHeight,.1,120);camera.position.set(23,31,34);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,1);controls.enableZoom=false;controls.enableDamping=true;controls.dampingFactor=.075;controls.minDistance=20;controls.maxDistance=58;controls.maxPolarAngle=Math.PI/2.12;controls.minPolarAngle=.35;
 scene.add(new THREE.HemisphereLight(0xffffff,0x777064,2.1));
 const sun=new THREE.DirectionalLight(0xfff0d7,3.1);sun.position.set(-12,26,16);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
 const fill=new THREE.PointLight(0xffdba6,35,36);fill.position.set(5,12,-5);scene.add(fill);
 const mat=(color,rough=.82,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
 const box=(w,h,d,color,x,y,z,material=null)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material||mat(color));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;};
 // Lantai utama dan halaman depan.
 box(22,.65,29,0xd8d0b8,0,-.38,0);
 box(20,.12,26,0xe8dfc9,0,-.02,-1.2);
 const grass=mat(0x47764b);box(5,.16,27,0x47764b,13,-.18,-1);
 // Ruang kerja 3 kolom x 4 baris, warna pastel seperti denah kantor referensi.
 const rooms=[
  {n:"STUDIO VIDEO",x:-6.1,z:-9.1,c:0xe9a9c5,t:"#d94f8b"},
  {n:"MEDSOS",x:0,z:-9.1,c:0xc8b8ed,t:"#7654c7"},
  {n:"IT & SERVER",x:6.1,z:-9.1,c:0x9bd9d5,t:"#168f91"},
  {n:"CEO · NAKHODA",x:-6.1,z:-3.0,c:0x9fc5f4,t:"#286bd1"},
  {n:"RUANG RAPAT",x:0,z:-3.0,c:0xe5d5ad,t:"#886b3b"},
  {n:"LAYANAN PELANGGAN",x:6.1,z:-3.0,c:0xe7a8bb,t:"#d94f83"},
  {n:"RUANG AJAR",x:-6.1,z:3.1,c:0xf1df91,t:"#bd8c19"},
  {n:"MARKETING",x:0,z:3.1,c:0xf0b0a5,t:"#cf5a4c"},
  {n:"SEO",x:6.1,z:3.1,c:0xb6d9a8,t:"#42964e"},
  {n:"DAPUR & KOPI",x:-6.1,z:9.2,c:0xe2c39b,t:"#a66b36"},
  {n:"LAB APLIKASI",x:0,z:9.2,c:0xf0b77e,t:"#d77a28"},
  {n:"RUANG KOLABORASI",x:6.1,z:9.2,c:0xa8d8b5,t:"#32996d"}
 ];
 const wallMat=mat(0xf1e8d7),glass=new THREE.MeshStandardMaterial({color:0x9fc9d7,transparent:true,opacity:.32,roughness:.2});
 function label(text,x,z,color="#fff"){const c=document.createElement("canvas");c.width=640;c.height=112;const ctx=c.getContext("2d");ctx.fillStyle="rgba(24,35,39,.88)";ctx.beginPath();ctx.roundRect(8,8,624,96,24);ctx.fill();ctx.fillStyle=color;ctx.font="bold 35px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,320,56);const tex=new THREE.CanvasTexture(c);const mesh=new THREE.Mesh(new THREE.PlaneGeometry(4.5,.78),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,1.95,z-1.95);scene.add(mesh);}
 function plant(x,z){const pot=new THREE.Mesh(new THREE.CylinderGeometry(.2,.26,.34,12),mat(0x9a704d));pot.position.set(x,.18,z);scene.add(pot);const leaves=new THREE.Mesh(new THREE.SphereGeometry(.48,12,10),mat(0x329b58));leaves.position.set(x,.75,z);scene.add(leaves);const leaf2=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),mat(0x55b96c));leaf2.position.set(x+.18,.95,z-.12);scene.add(leaf2);}
 function desk(x,z,color=0xeee5d4){box(1.65,.16,.9,color,x,.95,z);for(const dx of [-.65,.65])for(const dz of [-.32,.32])box(.08,.9,.08,0x8c806d,x+dx,.48,z+dz);box(.58,.06,.36,0x252d36,x,.99,z-.05);box(.14,.08,.1,0x62c8e8,x,1.08,z-.05);}
 function avatar(x,z,color,id,status="idle"){const g=new THREE.Group();g.position.set(x,0,z);const skin=mat(0xe6b995),shirt=mat(color),dark=mat(0x30343b);const body=new THREE.Mesh(new THREE.CylinderGeometry(.25,.31,.68,12),shirt);body.position.y=.94;body.castShadow=true;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),skin);head.position.y=1.47;head.castShadow=true;g.add(head);const hair=new THREE.Mesh(new THREE.SphereGeometry(.23,16,8,0,Math.PI*2,0,Math.PI*.48),dark);hair.position.y=1.55;g.add(hair);const legs=new THREE.Mesh(new THREE.BoxGeometry(.34,.42,.23),dark);legs.position.y=.38;g.add(legs);const halo=new THREE.Mesh(new THREE.TorusGeometry(.31,.035,8,24),new THREE.MeshBasicMaterial({color:status==="working"?0x31c984:status==="meeting"?0x4d9fff:0x8d8992}));halo.rotation.x=Math.PI/2;halo.position.y=.08;g.add(halo);g.userData.halo=halo;g.userData.staffId=id;g.userData.status=status;scene.add(g);return g;}
 // Setiap ruangan punya lantai berbeda, partisi rendah, meja dan dekorasi.
 rooms.forEach((r,i)=>{
  box(5.8,.14,5.8,r.c,r.x,.02,r.z);
  box(5.85,.16,.12,0xd8cbb8,r.x,.18,r.z-2.9);box(.12,.16,5.8,0xd8cbb8,r.x-2.9,.18,r.z);
  box(5.8,.16,.12,0xd8cbb8,r.x,.18,r.z+2.9);
  // partisi kaca rendah di sisi dalam ruangan
  box(.08,1.1,5.65,0xa7a2a0,r.x+2.86,.66,r.z,glass);
  label(r.n,r.x,r.z-2.12,r.t);
  desk(r.x-1.05,r.z+.1,i%2?0xf5ead8:0xe7e1d5);desk(r.x+1.05,r.z+.1,0xe7e1d5);
  if(i===4){const table=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,.24,32),mat(0x8b6842));table.position.set(r.x,1.05,r.z+.9);scene.add(table);}
  if(i===9){const counter=box(3,.75,.6,0x8c5c3a,r.x, .5,r.z+1.8);for(let k=0;k<3;k++){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,.18,12),mat(0xf6ead5));cup.position.set(r.x-1+k,1.0,r.z+1.75);scene.add(cup);}}
 });
 // Koridor, halaman depan, meja resepsionis, sofa, parkiran, pepohonan.
 box(18,.18,1.0,0xd4c8b1,0,.13,12.45);
 box(8,.55,1.15,0x304c74,0,.38,14.0);label("SELAMAT DATANG",0,13.25,"#ffd66b");
 box(3.6,.42,1.1,0x7589b5,-5,.28,14.2);box(3.6,.42,1.1,0x7589b5,5,.28,14.2);
 box(18,.18,5,0x333b40,0,-.15,18.0);
 for(let i=0;i<6;i++){box(.72,.05,3.2,[0xf2bd32,0x8aa8e5,0xe8e8e8][i%3],-7.5+i*3,-.02,18.0);}
 for(let z of [-11,-5,1,7,12])plant(10.8,z);
 plant(-10,13);plant(8,13);
 // Ruang santai terbuka dengan sofa kecil dan layar TV.
 box(3.5,.25,1.2,0x4f6b91,-8,.35,12.6);box(3.5,.25,1.2,0x4f6b91,-8,.35,14.0);
 const tv=box(1.8,1.15,.12,0x1c2e42,8,1.8,12.4,new THREE.MeshStandardMaterial({color:0x1b3447,emissive:0x2d678a,emissiveIntensity:.8}));
 label("LOUNGE & TV",8,11.25,"#8bd8ff");
 const positions=[[-6.1,-7.7],[0,-7.7],[6.1,-7.7],[-6.1,-1.6],[0,-1.6],[6.1,-1.6],[-6.1,4.5],[0,4.5],[6.1,4.5],[-6.1,10.6],[0,10.6],[6.1,10.6]];
 const pickables=[];
 roles.forEach((r,i)=>{const [x,z]=positions[i];const model=avatar(x+(i%2?-.8:.8),z,r.color,r.id,r.status||"idle");avatarModels.set(r.id,model);pickables.push(model);});
 // CEO area has a distinct executive desk and meeting chairs.
 box(2.6,.18,1.25,0x355d53,-6.1,1.1,-1.0);for(let i=0;i<4;i++){const a=i*Math.PI/2;const chair=box(.42,.55,.42,0x456c63,-6.1+Math.cos(a)*1.7,.38,-1+Math.sin(a)*1.25);chair.rotation.y=-a;}
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 renderer.domElement.addEventListener("pointerup",e=>{const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(pickables,true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.staffId)o=o.parent;if(o?.userData.staffId)openStaff(o.userData.staffId);}});
 const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};new ResizeObserver(resize).observe(host);
 const leisure=[[-8.2,13.5],[-7.5,12.7],[7.8,12.8],[8.5,13.6],[-4.8,10.4],[4.8,10.4]];
 function animate(){requestAnimationFrame(animate);const t=performance.now()*.001;
  for(const [id,m] of avatarModels){const r=roles.find(x=>x.id===id);if(!r)continue;
   if(r.status==="working"){m.position.y=.025+Math.sin(t*3)*.025;continue;}
   if(r.status==="meeting"){m.position.y=.015+Math.sin(t*1.8)*.018;continue;}
   if(["idle","offline","break"].includes(r.status)){
    if(!m.userData.nextMove||t>m.userData.nextMove){const p=leisure[Math.floor(Math.random()*leisure.length)];m.userData.target=new THREE.Vector3(p[0],0,p[1]);m.userData.nextMove=t+9+Math.random()*9;}
    const p=m.userData.target;if(p){const dx=p.x-m.position.x,dz=p.z-m.position.z,d=Math.hypot(dx,dz);if(d>.18){m.position.x+=dx/d*.012;m.position.z+=dz/d*.012;m.rotation.y=Math.atan2(dx,dz);m.position.y=.015+Math.abs(Math.sin(t*6))*.025;}else{m.position.y=.01+Math.sin(t*1.8+m.position.x)*.012;}}
   }
  }
  controls.update();renderer.render(scene,camera);
 }animate();
 document.getElementById("sceneLoading").remove();
}
async function loadChat(sb,employeeId){
 const box=document.getElementById("chatMessages");
 if(!employeeId){box.innerHTML='<p class="empty-note">Pilih karyawan untuk melihat percakapan.</p>';return;}
 const key="employee:"+employeeId;
 const {data,error}=await sb.from("office_messages").select("id,sender_type,body,created_at").eq("conversation_key",key).order("created_at",{ascending:true}).limit(50);
 if(error){box.innerHTML='<p class="empty-note">Riwayat chat tidak dapat dimuat.</p>';return;}
 box.innerHTML=(data||[]).map(m=>`<div class="chat-bubble ${m.sender_type==="ceo"?"from-ceo":"from-agent"}"><small>${m.sender_type==="ceo"?"CEO":m.sender_type==="employee"?"Karyawan":"Sistem"}</small><p>${escapeHtml(m.body)}</p></div>`).join("")||'<p class="empty-note">Belum ada percakapan dengan karyawan ini.</p>';
 box.scrollTop=box.scrollHeight;
}
function bindOfficeControls(sb){
 document.getElementById("connectOfficeTelegram")?.addEventListener("click",async()=>{
  const button=document.getElementById("connectOfficeTelegram"),state=document.getElementById("telegramConnectState");
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token){alert("Sesi CEO habis. Login ulang.");return;}
  button.disabled=true;button.textContent="Menghubungkan…";
  try{
   const res=await fetch(SUPABASE_URL+"/functions/v1/office-telegram/setup",{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:"{}"});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Gagal menghubungkan Telegram");
   state.textContent="Webhook Telegram berhasil dipasang. Buka bot khusus kantor dan kirim /start.";
   button.textContent="Telegram Terhubung";
  }catch(err){state.textContent=err.message;button.disabled=false;button.textContent="Coba Hubungkan Lagi";}
 });

 officeDb=sb;
 document.getElementById("memoryForm")?.addEventListener("submit",async e=>{
  e.preventDefault();
  const category=document.getElementById("memoryCategory").value;
  const content=document.getElementById("memoryContent").value.trim();
  const importance=Number(document.getElementById("memoryImportance").value);
  if(!content)return;
  const submit=e.currentTarget.querySelector("button[type=submit]");
  submit.disabled=true;submit.textContent="Menyimpan…";
  try{
   const {data,error}=await sb.from("office_memory").insert({memory_scope:"shared",category,content,importance,employee_id:null}).select("id").single();
   if(error)throw error;
   await sb.from("office_audit_log").insert({actor_type:"ceo",action:"memory_created",target_type:"office_memory",target_id:data.id,summary:"CEO menambahkan memori perusahaan bersama",metadata:{category,importance}});
   e.currentTarget.reset();
   document.getElementById("memoryImportance").value="3";
   await loadOfficeData(sb);
  }catch(err){alert("Memori gagal disimpan: "+err.message);}
  finally{submit.disabled=false;submit.textContent="Simpan ke memori bersama";}
 });
 document.getElementById("taskList").addEventListener("change",async e=>{const id=e.target.dataset.taskStatus;if(!id)return;const status=e.target.value;const patch={status,started_at:status==="in_progress"?new Date().toISOString():undefined,completed_at:status==="done"?new Date().toISOString():null};const {error}=await sb.from("office_tasks").update(patch).eq("id",id);if(error)alert("Gagal memperbarui tugas: "+error.message);else await sb.from("office_audit_log").insert({actor_type:"ceo",action:"task_status_changed",target_type:"office_task",target_id:id,summary:"CEO mengubah status tugas",metadata:{status}});await loadOfficeData(sb);});
 document.getElementById("taskList").addEventListener("click",async e=>{
  const button=e.target.closest("[data-run-task]");if(!button)return;
  const taskId=button.dataset.runTask,employeeId=button.dataset.runEmployee;
  const row=button.closest(".task-row");let note=row?.querySelector(".task-run-feedback");
  if(!note&&row){note=document.createElement("small");note.className="task-run-feedback";button.insertAdjacentElement("afterend",note);}
  button.disabled=true;button.textContent="Menjalankan…";if(note)note.textContent="Menghubungi runtime AI…";
  try{
   const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Sesi CEO habis. Login ulang.");
   const res=await fetch(OFFICE_RUNTIME_URL,{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({action:"run_task",taskId,employeeId})});
   const data=await res.json();if(!res.ok)throw new Error(data.detail||data.error||"Runtime AI gagal menjalankan tugas.");
   if(note)note.textContent=data.status==="review"?"Draft PR dibuat — menunggu review CEO.":data.status==="done"?"Tugas selesai.":"Status: "+(data.status||"diproses");
   await loadOfficeData(sb);
  }catch(err){
   if(note)note.textContent="Gagal: "+(err?.message||"Kesalahan tidak diketahui");
   button.disabled=false;button.textContent="↻ Coba Lagi";
  }
 });
 document.getElementById("meetingList").addEventListener("change",async e=>{const id=e.target.dataset.meetingStatus;if(!id)return;const status=e.target.value;const patch={status,started_at:status==="in_progress"?new Date().toISOString():undefined,ended_at:status==="completed"?new Date().toISOString():null};const {error}=await sb.from("office_meetings").update(patch).eq("id",id);if(error)alert("Gagal memperbarui rapat: "+error.message);await loadOfficeData(sb);});
 document.getElementById("taskForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const form=e.currentTarget,titleInput=document.getElementById("taskTitle"),descriptionInput=document.getElementById("taskDescription");
  const title=titleInput.value.trim(),assigned=document.getElementById("taskAssignee").value;
  const feedback=document.getElementById("taskFeedback"),submit=form.querySelector('button[type="submit"]');
  if(!title){feedback.textContent="Isi judul tugas terlebih dahulu.";titleInput.focus();return;}
  if(!assigned){feedback.textContent="Pilih kantor / karyawan yang akan menerima tugas.";document.getElementById("taskAssignee").focus();return;}
  const assignee=roles.find(r=>r.dbId===assigned);
  const autoDeploy=assignee?.id==="cto"&&document.getElementById("taskAutoDeploy").checked;
  const rawDescription=descriptionInput.value.trim();
  const description=(autoDeploy?"[GITHUB_CHANGE]\\n":"")+rawDescription;
  const priority=document.getElementById("taskPriority").value;
  submit.disabled=true;submit.textContent="Mengirim & menjalankan…";
  feedback.textContent="Menyimpan tugas dan langsung memanggil "+(assignee?.displayName||assignee?.name||"karyawan AI")+"…";
  let createdTask=null;
  try{
   const {data,error}=await sb.from("office_tasks").insert({title,description,assigned_to:assigned,priority,created_by:"ceo",status:"queued",requires_ceo_approval:false}).select("id").single();
   if(error)throw new Error("Tugas gagal disimpan: "+error.message);
   createdTask=data;
   await sb.from("office_audit_log").insert({actor_type:"ceo",action:"task_created",target_type:"office_task",target_id:createdTask.id,summary:"CEO membuat tugas dan memanggil runtime AI secara langsung",metadata:{priority,assigned_to:assigned,auto_deploy:autoDeploy}});
   await loadOfficeData(sb);
   const {data:{session}}=await sb.auth.getSession();
   if(!session?.access_token)throw new Error("Tugas sudah tersimpan, tetapi sesi CEO tidak tersedia untuk memulai runtime. Login ulang lalu jalankan tugas dari daftar.");
   const res=await fetch(OFFICE_RUNTIME_URL,{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({action:"run_task",taskId:createdTask.id,employeeId:assigned})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.details||data.error||"Runtime AI belum dapat memulai tugas.");
   if(!["done","review","in_progress"].includes(data.status))throw new Error("Runtime merespons tetapi status tugas belum jelas: "+String(data.status||"tidak diketahui"));
   form.reset();
   document.getElementById("taskAutoDeploy").checked=true;
   feedback.textContent=data.status==="review"?"✓ "+(assignee?.displayName||assignee?.name)+" menyelesaikan tugas dan membuat Draft PR. Periksa hasil sebelum review/merge.":data.status==="done"?"✓ "+(assignee?.displayName||assignee?.name)+" menyelesaikan tugas. Laporan lengkap ada di daftar tugas.":"✓ "+(assignee?.displayName||assignee?.name)+" sedang mengerjakan tugas sekarang.";
  }catch(err){
   let statusText="";
   if(createdTask){
    const {data:latestTask}=await sb.from("office_tasks").select("status,result").eq("id",createdTask.id).maybeSingle();
    statusText=" (ID tugas "+createdTask.id+" · status "+(latestTask?.status||"belum diketahui")+")";
   }
   feedback.textContent="Tugas tidak hilang dari sistem"+statusText+". "+(err?.message||"Gagal memulai tugas.");
  }finally{
   submit.disabled=false;submit.textContent="Kirim & jalankan sekarang";
   await loadOfficeData(sb);
  }
 });
 document.getElementById("chatEmployee").addEventListener("change",e=>{
  document.getElementById("chatState").textContent=e.target.value?"Siap mengirim pesan":"Pilih karyawan terlebih dahulu";
  loadChat(sb,e.target.value);
 });
 const chatForm=document.getElementById("chatForm");
 const chatSend=chatForm.querySelector('button[type="submit"]')||chatForm.querySelector("button");
 chatForm.addEventListener("submit",async e=>{
  e.preventDefault();
  const employeeId=document.getElementById("chatEmployee").value;
  const input=document.getElementById("chatInput");
  const message=input.value.trim();
  const state=document.getElementById("chatState");
  if(!employeeId){state.textContent="Pilih karyawan AI sebelum mengirim pesan.";document.getElementById("chatEmployee").focus();return;}
  if(!message){state.textContent="Tulis pesan terlebih dahulu.";input.focus();return;}
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.access_token){state.textContent="Sesi login habis. Login ulang ke ALSTORE.";alert("Sesi login habis. Login ulang ke ALSTORE.");return;}
  chatSend.disabled=true;chatSend.textContent="Mengirim…";state.textContent="Mengirim pesan ke "+(roles.find(r=>r.dbId===employeeId)?.displayName||"karyawan AI")+"…";
  try{
   const res=await fetch(OFFICE_RUNTIME_URL,{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({action:"chat",employeeId,message,conversationKey:"employee:"+employeeId})});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Runtime gagal mengirim pesan.");
   input.value="";state.textContent="Pesan terkirim ✓";await loadChat(sb,employeeId);await loadOfficeData(sb);
  }catch(err){
   state.textContent="Gagal mengirim: "+(err?.message||"Kesalahan tidak diketahui");
   alert("Pesan gagal dikirim: "+(err?.message||"Kesalahan tidak diketahui"));
  }finally{chatSend.disabled=false;chatSend.textContent="Kirim";}
 });
 document.getElementById("meetingForm").addEventListener("submit",async e=>{
  e.preventDefault();const attendee=document.getElementById("meetingAttendee").value;
  const title=document.getElementById("meetingTitle").value.trim(),meeting_type=document.getElementById("meetingType").value;
  const {data:createdMeeting,error}=await sb.from("office_meetings").insert({title,meeting_type,attendee_ids:attendee?[attendee]:[]}).select("id").single();
  if(error){alert("Rapat gagal dijadwalkan: "+error.message);return;}await sb.from("office_audit_log").insert({actor_type:"ceo",action:"meeting_scheduled",target_type:"office_meeting",target_id:createdMeeting.id,summary:"CEO menjadwalkan rapat kantor",metadata:{meeting_type}});e.target.reset();await loadOfficeData(sb);
 });
}
(async()=>{
 const sb=await authorize();
 if(!sb){showAccess();return;}
 startClock();
 bindOfficeControls(sb);
 try{
  await loadOfficeData(sb);
  sb.channel("alstore-office-live")
   .on("postgres_changes",{event:"*",schema:"public",table:"office_employees"},()=>loadOfficeData(sb))
   .on("postgres_changes",{event:"*",schema:"public",table:"office_tasks"},()=>loadOfficeData(sb))
   .on("postgres_changes",{event:"*",schema:"public",table:"office_activities"},()=>loadOfficeData(sb))
   .on("postgres_changes",{event:"*",schema:"public",table:"office_messages"},()=>loadChat(sb,document.getElementById("chatEmployee").value))
   .on("postgres_changes",{event:"*",schema:"public",table:"office_meetings"},()=>loadOfficeData(sb))
   .subscribe();
 }catch(e){console.error("Office data:",e);addStaffList();}
 try{startScene();}catch(e){console.error("3D office:",e);document.getElementById("sceneLoading").textContent="Kantor 3D tidak dapat dimuat di perangkat ini.";}
})();
