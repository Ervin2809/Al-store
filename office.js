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
  el.innerHTML=(id==="meetingAttendee"?'<option value="">Semua divisi</option>':'<option value="">Pilih karyawan</option>')+
   staff.map(s=>`<option value="${s.id}">${escapeHtml(s.display_name||s.title)} · ${escapeHtml(statusLabels[s.status]||"offline")}</option>`).join("");
  if(old)el.value=old;
 });
}
function renderTasks(tasks,staff){
 const names=new Map(staff.map(s=>[s.id,s.display_name||s.title]));
 document.getElementById("taskList").innerHTML=tasks.length?tasks.map(t=>{
  const output=t.result?.output?String(t.result.output).slice(0,260):"";
  const label={backlog:"Antrean",queued:"Menunggu AI",in_progress:"Sedang dikerjakan",blocked:"Terhambat",review:"Perlu ditinjau",done:"Selesai",cancelled:"Dibatalkan"}[t.status]||t.status;
  return `<div class="data-row task-row"><div><strong>${escapeHtml(t.title)}</strong><small>${escapeHtml(names.get(t.assigned_to)||"Belum ditugaskan")} · ${escapeHtml(t.priority)}</small><small class="task-status-label">${escapeHtml(label)}</small>${output?`<small class="task-output">${escapeHtml(output)}…</small>`:""}</div><div class="task-actions"><select class="compact-select" data-task-status="${t.id}" aria-label="Status tugas"><option value="backlog" ${t.status==="backlog"?"selected":""}>Antrean</option><option value="queued" ${t.status==="queued"?"selected":""}>Menunggu AI</option><option value="in_progress" ${t.status==="in_progress"?"selected":""}>Dikerjakan</option><option value="blocked" ${t.status==="blocked"?"selected":""}>Terhambat</option><option value="review" ${t.status==="review"?"selected":""}>Ditinjau</option><option value="done" ${t.status==="done"?"selected":""}>Selesai</option><option value="cancelled" ${t.status==="cancelled"?"selected":""}>Batal</option></select></div></div>`;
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
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x0c0816);scene.fog=new THREE.Fog(0x0c0816,24,42);
 const camera=new THREE.PerspectiveCamera(42,host.clientWidth/host.clientHeight,.1,100);camera.position.set(17,18,22);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.enableDamping=true;controls.dampingFactor=.07;controls.minDistance=13;controls.maxDistance=35;controls.maxPolarAngle=Math.PI/2.08;controls.minPolarAngle=.35;
 scene.add(new THREE.HemisphereLight(0xb9a6ff,0x21152d,2));
 const key=new THREE.DirectionalLight(0xffe7d0,2.5);key.position.set(-8,16,10);key.castShadow=true;key.shadow.mapSize.set(2048,2048);scene.add(key);
 const fill=new THREE.PointLight(0x7e4bff,38,28);fill.position.set(7,7,-6);scene.add(fill);
 const mat=(color,rough=.75,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
 const floor=new THREE.Mesh(new THREE.BoxGeometry(22,.5,16),mat(0x211a30));floor.position.y=-.3;floor.receiveShadow=true;scene.add(floor);
 const grid=new THREE.GridHelper(22,22,0x47345f,0x302342);grid.position.y=-.04;scene.add(grid);
 const wallMat=mat(0x403052), glassMat=new THREE.MeshStandardMaterial({color:0x6d58a0,transparent:true,opacity:.28,roughness:.2});
 function wall(x,z,w,d,h=2.3,glass=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),glass?glassMat:wallMat);m.position.set(x,h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);}
 // Perimeter walls are low enough to keep the full floor visible.
 wall(0,-8,22,.22,2.4);wall(-11,0,.22,16,2.4);wall(11,0,.22,16,2.4);
 // Room dividers.
 wall(-5.5,0,.13,16,1.8,true);wall(0,0,.13,16,1.8,true);wall(5.5,0,.13,16,1.8,true);wall(0,0,22,.13,1.8,true);
 function label(text,x,z,color="#e8d8ff"){const c=document.createElement("canvas");c.width=512;c.height=96;const ctx=c.getContext("2d");ctx.fillStyle="rgba(15,9,27,.88)";ctx.beginPath();ctx.roundRect(8,8,496,80,18);ctx.fill();ctx.fillStyle=color;ctx.font="bold 32px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,256,48);const tex=new THREE.CanvasTexture(c);const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.7,.7),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.03,z);scene.add(mesh);}
 label("OPERATIONS",-8,-6,"#c7a4ff");label("CUSTOMER CARE",-2.7,-6);label("FINANCE",2.7,-6);label("PRODUCT",8,-6);label("MARKETING",-8,2);label("TECHNOLOGY",-2.7,2);label("BUSINESS INTELLIGENCE",2.7,2);label("QUALITY & RISK",8,2);
 function box(w,h,d,color,x,y,z,material=null){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material||mat(color));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;}
 function desk(x,z,color=0x5b426f){box(2,.16,1.1,color,x,1,z);for(const dx of [-.82,.82])for(const dz of [-.38,.38])box(.09,1,.09,0x372943,x+dx,.48,z+dz);box(.82,.06,.48,0x191624,x,1.12,z-.06);box(.18,.1,.12,0x8c69bf,x,1.2,z-.06);}
 function avatar(x,z,color,id,status="offline"){const group=new THREE.Group();group.position.set(x,0,z);const skin=mat(0xe4b995),shirt=mat(color),dark=mat(0x211a2b);const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.34,.72,12),shirt);body.position.y=1.05;body.castShadow=true;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),skin);head.position.y=1.62;head.castShadow=true;group.add(head);const hair=new THREE.Mesh(new THREE.SphereGeometry(.245,16,8,0,Math.PI*2,0,Math.PI*.48),dark);hair.position.y=1.7;group.add(hair);const legs=new THREE.Mesh(new THREE.BoxGeometry(.38,.48,.25),dark);legs.position.y=.45;group.add(legs);const statusColor=status==="working"?0x54d99b:status==="meeting"?0x69aaff:status==="error"?0xff6d76:status==="idle"?0xc4a0ff:0x777080;const halo=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,24),new THREE.MeshBasicMaterial({color:statusColor}));halo.rotation.x=Math.PI/2;halo.position.y=.12;group.add(halo);group.userData.halo=halo;group.userData.staffId=id;group.userData.status=status;scene.add(group);return group;}
 const positions=[[-8,-4],[-2.7,-4],[2.7,-4],[8,-4],[-8,4],[-2.7,4],[2.7,4],[8,4]];
 roles.forEach((r,i)=>{const [x,z]=positions[i];desk(x,z,r.color);const model=avatar(x,z+1.1,r.color,r.id,r.status);avatarModels.set(r.id,model);});

 // Area santai kantor: bar kopi dan sudut TV. Aktivitas ini hanya animasi saat agen idle.
 const loungeMat=mat(0x3a2948),woodMat=mat(0x805b3d),screenMat=new THREE.MeshStandardMaterial({color:0x17283a,emissive:0x234c72,emissiveIntensity:.8,roughness:.35});
 box(4.2,.18,1.1,0x6c4936,-7.5,1,6.1); // meja kopi
 for(let i=0;i<4;i++){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.11,.13,.2,12),mat(0xe8d9c5));cup.position.set(-8.8+i*.85,1.2,6.05);scene.add(cup);}
 box(3.1,.22,.35,0x27202f,7.2,1.25,6.7);
 const tv=new THREE.Mesh(new THREE.BoxGeometry(2.5,1.45,.12),screenMat);tv.position.set(7.2,2.15,6.55);scene.add(tv);
 const tvStand=new THREE.Mesh(new THREE.BoxGeometry(2.9,.65,.55),woodMat);tvStand.position.set(7.2,.42,6.75);scene.add(tvStand);
 label("DAPUR & KOPI",-7.5,5.1,"#e6bd8b");label("LOUNGE · TV",7.2,5.1,"#8bc8ff");
 const leisureSpots=[[-8.7,5.0],[-7.1,5.0],[-5.6,5.0],[5.7,5.0],[7.2,5.0],[8.7,5.0],[0,5.7]];
 const leisureNames=["ngopi sebentar","ngobrol dengan rekan AI","menonton sebentar"];
 // CEO desk and meeting table.
 box(3.2,.18,1.5,0x3b6a5d,0,1,7);for(let i=0;i<6;i++){const a=i*Math.PI/3;const chair=box(.45,.65,.45,0x477f70,Math.cos(a)*2,.45,7+Math.sin(a)*1.2);chair.rotation.y=-a;}
 // Plants and ambient markers.
 function plant(x,z){const pot=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,.35,12),mat(0x77506d));pot.position.set(x,.18,z);scene.add(pot);const leaves=new THREE.Mesh(new THREE.SphereGeometry(.5,10,8),mat(0x397d65));leaves.position.set(x,.75,z);scene.add(leaves);}
 [[-10,-7],[10,-7],[-10,6],[10,6]].forEach(p=>plant(...p));
 const pickables=[];scene.traverse(o=>{if(o.userData.staffId)pickables.push(o);});
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 renderer.domElement.addEventListener("pointerup",e=>{const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(pickables,true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.staffId)o=o.parent;if(o?.userData.staffId)openStaff(o.userData.staffId);}});
 const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};new ResizeObserver(resize).observe(host);
 function animate(){
  requestAnimationFrame(animate);
  const t=performance.now()*.001;
  for(const [id,model] of avatarModels){
    const role=roles.find(r=>r.id===id);
    if(!role)continue;
    if(role.status==="working"){model.position.y=.04+Math.sin(t*2.4)*.025;continue;}
    if(role.status==="idle"||role.status==="offline"){
      if(!model.userData.nextLeisure||t>model.userData.nextLeisure){
        const spot=leisureSpots[Math.floor(Math.random()*leisureSpots.length)];
        model.userData.leisureTarget=new THREE.Vector3(spot[0],0,spot[1]);
        model.userData.leisureType=leisureNames[Math.floor(Math.random()*leisureNames.length)];
        model.userData.nextLeisure=t+7+Math.random()*10;
      }
      const target=model.userData.leisureTarget;
      if(target){
        const dx=target.x-model.position.x,dz=target.z-model.position.z,dist=Math.hypot(dx,dz);
        if(dist>.12){model.position.x+=dx/dist*Math.min(dist,.012);model.position.z+=dz/dist*Math.min(dist,.012);model.rotation.y=Math.atan2(dx,dz);model.position.y=.025+Math.abs(Math.sin(t*7))*Math.min(.045,dist*.08);}
        else model.position.y=.008+Math.sin(t*1.7+model.position.x)*.012;
      }
    }else if(role.status==="meeting"){model.position.y=.015+Math.sin(t*1.8)*.015;}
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
 document.getElementById("meetingList").addEventListener("change",async e=>{const id=e.target.dataset.meetingStatus;if(!id)return;const status=e.target.value;const patch={status,started_at:status==="in_progress"?new Date().toISOString():undefined,ended_at:status==="completed"?new Date().toISOString():null};const {error}=await sb.from("office_meetings").update(patch).eq("id",id);if(error)alert("Gagal memperbarui rapat: "+error.message);await loadOfficeData(sb);});
 document.getElementById("taskForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const title=document.getElementById("taskTitle").value.trim(),assigned=document.getElementById("taskAssignee").value;
  const feedback=document.getElementById("taskFeedback");
  if(!title||!assigned)return;
  const assignee=roles.find(r=>r.dbId===assigned);
  const autoDeploy=assignee?.id==="cto"&&document.getElementById("taskAutoDeploy").checked;
  const rawDescription=document.getElementById("taskDescription").value.trim();
  const description=(autoDeploy?"[GITHUB_CHANGE]\\n":"")+rawDescription;
  const priority=document.getElementById("taskPriority").value;
  const {data:createdTask,error}=await sb.from("office_tasks").insert({title,description,assigned_to:assigned,priority,created_by:"ceo",status:"queued",requires_ceo_approval:false}).select("id").single();
  if(error){feedback.textContent="Tugas gagal dibuat: "+error.message;return;}
  await sb.from("office_audit_log").insert({actor_type:"ceo",action:"task_created",target_type:"office_task",target_id:createdTask.id,summary:"CEO membuat tugas dan mengirimkannya langsung ke AI",metadata:{priority,assigned_to:assigned,auto_deploy:autoDeploy}});
  e.currentTarget.reset();
  document.getElementById("taskAutoDeploy").checked=true;
  feedback.textContent="Tugas dibuat. AI mulai bekerja sekarang…";
  await loadOfficeData(sb);
  try{
   const {data:{session}}=await sb.auth.getSession();
   if(!session?.access_token)throw new Error("Sesi CEO tidak tersedia; tugas tetap masuk antrean otomatis.");
   const res=await fetch(OFFICE_RUNTIME_URL,{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({action:"run_task",taskId:createdTask.id,employeeId:assigned})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||"Runtime AI belum dapat memproses tugas.");
   feedback.textContent=autoDeploy?"✓ Perubahan kantor dikirim ke main. Deployment Cloudflare Pages otomatis dipicu.":"✓ AI menyelesaikan tugas tanpa perlu menekan Jalankan.";
  }catch(err){
   feedback.textContent=err.message+" Monitor otomatis akan mencoba antrean kembali.";
  }
  await loadOfficeData(sb);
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
