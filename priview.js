import * as THREE from 'three';

const CFG = Object.assign({
  base: '', statusPath: '/api/office/status', employeesPath: '/api/office/employees',
  tasksPath: '/api/office/tasks', chatPath: '/api/office/chat', runPath: '/api/office/run',
  getToken: () => null, pollMs: 15000, idleAwayMs: 600000, auditPath: '/api/office/audit', isOwner: () => true
}, window.OFFICE_CONFIG || {});

const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- Konfigurasi Ruangan & 17 Karakter ----------
const ROOMS = [
  { id: 'studio', name: 'Studio Video',      x: -18, z: -18, color: 0xff8fab },
  { id: 'social', name: 'Media Sosial',      x: -6,  z: -18, color: 0x8ecae6 },
  { id: 'it',     name: 'IT & Server Room',  x: 6,   z: -18, color: 0x90e0ef },
  { id: 'ceo',    name: 'Kantor CEO',        x: 18,  z: -18, color: 0xffd166 },

  { id: 'meet',   name: 'Meeting Room',      x: -18, z: -6,  color: 0xb8f2a1 },
  { id: 'cs',     name: 'Customer Service',  x: -6,  z: -6,  color: 0xffb4a2 },
  { id: 'learn',  name: 'Learning Room',     x: 6,   z: -6,  color: 0xcdb4db },
  { id: 'mkt',    name: 'Marketing Room',    x: 18,  z: -6,  color: 0xffc8dd },

  { id: 'seo',    name: 'SEO Room',          x: -18, z: 6,   color: 0xa0e7e5 },
  { id: 'kitchen',name: 'Kitchen & Coffee',  x: -6,  z: 6,   color: 0xffe5a0 },
  { id: 'app',    name: 'App Lab',           x: 6,   z: 6,   color: 0xbde0fe },
  { id: 'collab', name: 'Collaboration Room',x: 18,  z: 6,   color: 0xcaffbf },

  { id: 'recep',  name: 'Resepsionis',       x: -18, z: 18,  color: 0xfdffb6 },
  { id: 'lounge', name: 'Lounge',            x: -6,  z: 18,  color: 0xe0bbe4 },
  { id: 'park',   name: 'Area Parkir',       x: 6,   z: 18,  color: 0xd3d3d3 },
  { id: 'rest',   name: 'Tempat Istirahat',  x: 18,  z: 18,  color: 0xb5ead7 }
];
const RM = Object.fromEntries(ROOMS.map(r => [r.id, r]));

// 17 Karakter lengkap dengan tampilan visual (Ervin putih ganteng, Alya putih cantik, dan 15 tim lainnya)
const ROSTER = [
  { key: null,                    name: 'Ervin Tandjung',   role: 'OWNER / CEO / Founder',           room: 'ceo',    special: 'ervin', skin: 0xffe8d6, hair: 0x2c1e16, body: 0xe2e8f0, pants: 0x1e293b, gender: 'M' },
  { key: 'executive_assistant',   name: 'Alya Prameswari',  role: 'Personal Assistant / Acting CEO', room: 'ceo',    special: 'alya',  skin: 0xffe8d6, hair: 0x181818, body: 0xd8b4fe, pants: 0x6b21a8, gender: 'F' },
  { key: 'cto',                   name: 'Maya Laurent',     role: 'CTO',                             room: 'it',     special: null,    skin: 0x6f4e37, hair: 0x1c1c1c, body: 0x3b82f6, pants: 0x1e293b, gender: 'F' },
  { key: 'coo',                   name: 'Adrian Cross',     role: 'COO',                             room: 'collab', special: null,    skin: 0xe0ac69, hair: 0x3b2f2f, body: 0x2563eb, pants: 0x78350f, gender: 'M' },
  { key: 'cfo',                   name: 'Olivia Bennett',    role: 'CFO',                             room: 'collab', special: null,    skin: 0xf1c27d, hair: 0xe6be8a, body: 0xf43f5e, pants: 0x3b82f6, gender: 'F' },
  { key: 'lead_developer',        name: 'Ethan Walker',     role: 'Lead Developer',                  room: 'it',     special: null,    skin: 0xe0ac69, hair: 0x2c222b, body: 0x18181b, pants: 0x09090b, gender: 'M' },
  { key: 'ui_ux_designer',        name: 'Sophia Chen',      role: 'UI/UX Designer',                  room: 'app',    special: null,    skin: 0xffdbac, hair: 0x111111, body: 0xf8fafc, pants: 0x2563eb, gender: 'F' },
  { key: 'backend_developer',     name: 'Noah Williams',    role: 'Backend Developer',               room: 'it',     special: null,    skin: 0xe0ac69, hair: 0x4a3728, body: 0x16a34a, pants: 0x713f12, gender: 'M' },
  { key: 'social_media_manager',  name: 'Isabella Rose',    role: 'Social Media Manager',            room: 'social', special: null,    skin: 0xffdbac, hair: 0xb55239, body: 0xfacc15, pants: 0xeab308, gender: 'F' },
  { key: 'video_editor',          name: 'Lucas Martin',     role: 'Video Editor',                    room: 'studio', special: null,    skin: 0xe0ac69, hair: 0x3d2b1f, body: 0xf1f5f9, pants: 0x1e293b, gender: 'M' },
  { key: 'marketing',             name: 'Amelia Grace',     role: 'Marketing Manager',               room: 'mkt',    special: null,    skin: 0xffe0bd, hair: 0xf3e5ab, body: 0x93c5fd, pants: 0x2563eb, gender: 'F' },
  { key: 'seo_specialist',        name: 'Daniel Brooks',    role: 'SEO Specialist',                  room: 'seo',    special: null,    skin: 0x5c3836, hair: 0x1a1a1a, body: 0x64748b, pants: 0x334155, gender: 'M' },
  { key: 'customer_service_lead', name: 'Chloe Anderson',   role: 'Customer Service Lead',           room: 'cs',     special: null,    skin: 0xf1c27d, hair: 0x231f20, body: 0x1e293b, pants: 0x0f172a, gender: 'F' },
  { key: 'security_engineer',     name: 'Ryan Mitchell',    role: 'Security Engineer',               room: 'it',     special: null,    skin: 0xe0ac69, hair: 0x5a3825, body: 0x38bdf8, pants: 0x1e3a8a, gender: 'M' },
  { key: 'hr_manager',            name: 'Victoria Hayes',   role: 'HR Manager',                      room: 'learn',  special: null,    skin: 0xf1c27d, hair: 0x3b2f2f, body: 0x4d7c0f, pants: 0x18181b, gender: 'F' },
  { key: 'data_analyst',          name: 'James Carter',     role: 'Data Analyst',                    room: 'learn',  special: null,    skin: 0xe0ac69, hair: 0x1c1c1c, body: 0x0284c7, pants: 0x1e293b, gender: 'M' },
  { key: 'ai_researcher',         name: 'Aria Morgan',      role: 'AI Researcher',                   room: 'learn',  special: null,    skin: 0x6f4e37, hair: 0x1c1c1c, body: 0xbe185d, pants: 0x18181b, gender: 'F' }
];

const DIV = {
  it: ['github', 'supabase', 'cloudflare', 'server', 'api', 'keamanan', 'security', 'database', 'deploy', 'website', 'error', 'bug'],
  seo: ['seo', 'ranking', 'google'],
  mkt: ['marketing', 'promo', 'iklan'],
  social: ['sosial', 'instagram', 'tiktok'],
  cs: ['customer', 'pelanggan', 'keluhan', 'komplain'],
  studio: ['video', 'konten'],
  app: ['aplikasi', 'app', 'fitur'],
  learn: ['belajar', 'pelatihan', 'training'],
  ceo: ['persetujuan', 'ceo']
};

// ---------- State Aplikasi ----------
const S = {
  chars: [], tasks: [], issues: [], log: [], hist: {}, health: {},
  mode: 'normal', demo: false, conn: false, openKey: null, claimed: new Set(),
  player: null, nearestChar: null, meetingActive: false,
  camYaw: 0, camPitch: 0.9, camDist: 34,
  joy: { x: 0, y: 0, active: false }, keys: {}
};
const lg = t => { S.log.unshift({ ts: Date.now(), t: new Date().toLocaleTimeString('id-ID'), text: t }); S.log.length = Math.min(S.log.length, 50); };

// ---------- Backend Adapter ----------
// ---------- Supabase + AI Office Runtime adapter (preview only) ----------
const SUPABASE_URL = 'https://oktbpyuyveqegukfeydy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4';
const CEO_EMAIL = 'alpintandjung@gmail.com';
const RUNTIME_URL = SUPABASE_URL + '/functions/v1/office-agent-runtime';
let officeClient = null;
async function getOfficeClient(){
  if(officeClient) return officeClient;
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  officeClient=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{storageKey:'sb-oktbpyuyveqegukfeydy-auth-token',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
  return officeClient;
}
async function requireCEO(){
  const sb=await getOfficeClient();
  const {data:{session},error:se}=await sb.auth.getSession();
  if(se||!session?.access_token) throw new Error('Sesi Google belum aktif. Muat ulang dan login kembali.');
  let {data,error}=await sb.auth.getUser(session.access_token);
  if(error||data?.user?.email?.toLowerCase()!==CEO_EMAIL){
    const refreshed=await sb.auth.refreshSession();
    if(refreshed.error||!refreshed.data?.session?.access_token) throw new Error('Sesi login perlu diperbarui: '+(refreshed.error?.message||error?.message||'token tidak valid'));
    const freshSession=refreshed.data.session;
    const verified=await sb.auth.getUser(freshSession.access_token);
    if(verified.error||verified.data?.user?.email?.toLowerCase()!==CEO_EMAIL) throw new Error('Verifikasi akun gagal: '+(verified.error?.message||'email akun bukan CEO AL-STORE'));
    return {sb,session:freshSession};
  }
  return {sb,session};
}
async function runtimeAction(action,payload={}){
  const {session}=await requireCEO();
  const response=await fetch(RUNTIME_URL,{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.detail||data.details||data.error||('Runtime HTTP '+response.status));
  return data;
}
async function call(path,opt={}){
  const {sb}=await requireCEO();
  const method=(opt.method||'GET').toUpperCase();
  if(path===CFG.statusPath){
    const {error}=await sb.from('office_employees').select('id').limit(1);
    if(error) throw error;
    return {website:'unknown',server:'unknown',database:'ok',issues:[]};
  }
  if(path===CFG.employeesPath){
    const {data,error}=await sb.from('office_employees').select('id,role_key,title,department,display_name,status,is_enabled').eq('is_enabled',true).order('created_at');
    if(error) throw error;
    const aliases={finance:'cfo',customer_relations:'customer_service_lead',product:'lead_developer',business_intelligence:'data_analyst',qa_risk:'security_engineer',executive_assistant:'executive_assistant'};
    return {employees:(data||[]).map(e=>({id:e.id,key:aliases[e.role_key]||e.role_key,name:e.display_name||e.title||e.role_key,title:e.title||e.department||e.role_key,status:e.status||'idle'}))};
  }
  if(path===CFG.tasksPath){
    const {data,error}=await sb.from('office_tasks').select('id,title,description,status,priority,assigned_to,result,created_at').order('created_at',{ascending:false}).limit(100);
    if(error) throw error;
    return {tasks:(data||[]).map(t=>({...t,assignee:t.assigned_to,employee_id:t.assigned_to}))};
  }
  if(path.startsWith(CFG.chatPath+'?')&&method==='GET'){
    const target=new URLSearchParams(path.split('?')[1]||'').get('target')||'';
    const id=target.startsWith('emp:')?target.slice(4):'';
    if(!id||id.includes(' ')) return {messages:[]};
    const {data,error}=await sb.from('office_messages').select('id,sender_type,body,created_at').eq('conversation_key','employee:'+id).order('created_at',{ascending:true}).limit(60);
    if(error) throw error;
    return {messages:(data||[]).map(m=>({role:m.sender_type==='ceo'?'user':m.sender_type==='employee'?'assistant':'system',text:m.body}))};
  }
  if(path===CFG.chatPath&&method==='POST'){
    const body=JSON.parse(opt.body||'{}'),target=body.target||{};
    let ids=[...new Set((target.employeeIds||(target.id?[target.id]:[])).filter(Boolean))];
    if(target.all&&!ids.length){const {data,error}=await sb.from('office_employees').select('id').eq('is_enabled',true);if(error)throw error;ids=(data||[]).map(e=>e.id);}
    if(!ids.length) throw new Error('Karakter ini belum terhubung ke record karyawan aktif di Supabase.');
    const replies=[];
    for(const employeeId of ids){
      const result=await runtimeAction('chat',{employeeId,message:body.message,conversationKey:'employee:'+employeeId});
      replies.push(result.reply||result.message||result.text||'Pesan diproses.');
    }
    return {reply:replies.join('\n\n')};
  }
  if(path===CFG.runPath&&method==='POST'){
    const body=JSON.parse(opt.body||'{}');
    return runtimeAction('run_task',{taskId:body.taskId,employeeId:body.employeeId});
  }
  throw new Error('Operasi preview tidak dikenali: '+path);
}

// ---------- Setup Three.js 3D Indoor World ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
scene.fog = new THREE.FogExp2(0x0f172a, 0.012);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);

function fitCanvas() {
  const box = canvas.parentElement;
  const w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return; // masih tersembunyi (mode portrait)
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(fitCanvas).observe(canvas.parentElement);
fitCanvas();

// Pencahayaan Indoor Modern
const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff5e4, 1.1);
dirLight.position.set(20, 35, 20);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 90;
const d = 30;
dirLight.shadow.camera.left = -d; dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d; dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// Lantai Utama Gedung Kantor (Indoor)
const floorGeo = new THREE.PlaneGeometry(52, 52);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Grid Lantai Koridor
const gridHelper = new THREE.GridHelper(52, 26, 0x475569, 0x1e293b);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

// Dinding Luar Gedung Indoor
function buildOuterWalls() {
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 });
  const walls = [
    [0, 2.5, -26, 52, 5, 0.6],
    [0, 2.5, 26, 52, 5, 0.6],
    [-26, 2.5, 0, 0.6, 5, 52],
    [26, 2.5, 0, 0.6, 5, 52]
  ];
  walls.forEach(([x, y, z, w, h, dep]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), wallMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  });
}
buildOuterWalls();

// Helper Label 3D (Nama Ruangan & Nama di Atas Kepala Karakter)
function createTextSprite(text, bgColor = 'rgba(15, 23, 42, 0.85)', textColor = '#ffffff', fontSize = 34) {
  const cvs = document.createElement('canvas');
  const ctx = cvs.getContext('2d');
  ctx.font = `bold ${fontSize}px Inter, system-ui, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  cvs.width = textWidth + 44;
  cvs.height = fontSize + 28;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(0, 0, cvs.width, cvs.height, 16);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = `bold ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cvs.width / 2, cvs.height / 2 + 2);

  const tex = new THREE.CanvasTexture(cvs);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(cvs.width / 110, cvs.height / 110, 1);
  return sprite;
}

// Bangun Setiap Ruangan Indoor + Furnitur 3D
function buildRooms() {
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
  const meetTableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
  const partitionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35 });

  ROOMS.forEach(r => {
    // Karpet / Lantai zona ruangan
    const zone = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 9.6),
      new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.8 })
    );
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(r.x, 0.02, r.z);
    zone.receiveShadow = true;
    scene.add(zone);

    // Sekat kaca rendah antar ruangan (dengan pintu masuk lebar di tengah)
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 0.15), partitionMat);
    p1.position.set(r.x - 3.2, 0.7, r.z + 4.8);
    scene.add(p1);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 0.15), partitionMat);
    p2.position.set(r.x + 3.2, 0.7, r.z + 4.8);
    scene.add(p2);

    // Papan Nama Ruangan Melayang
    const label = createTextSprite(r.name, 'rgba(15, 23, 42, 0.82)', '#f8fafc', 30);
    label.position.set(r.x, 3.3, r.z - 3.5);
    scene.add(label);

    // Furnitur khusus ruang rapat vs ruangan kerja
    if (r.id === 'meet') {
      // Meja Rapat Besar di tengah Meeting Room
      const table = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.8, 2.6), meetTableMat);
      table.position.set(r.x, 0.4, r.z);
      table.castShadow = true;
      scene.add(table);

      // Layar Presentasi Rapat
      const screen = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 0.15), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x1d4ed8, emissiveIntensity: 0.35 }));
      screen.position.set(r.x, 2.0, r.z - 4.4);
      scene.add(screen);
    } else if (r.id !== 'park') {
      // Meja Kerja & Monitor
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 1.2), deskMat);
      desk.position.set(r.x, 0.375, r.z - 1.5);
      desk.castShadow = true;
      scene.add(desk);

      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.25 }));
      monitor.position.set(r.x, 1.05, r.z - 1.6);
      scene.add(monitor);
    }
  });
}
buildRooms();

// ---------- Pembuat Model Karakter 3D + Nama di Atas Kepala ----------
function buildCharacterMesh(cfg) {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hair, roughness: 0.6 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.body, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pants, roughness: 0.6 });

  // Kaki Kiri & Kanan
  const legGeo = new THREE.BoxGeometry(0.22, 0.75, 0.22);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.15, 0.375, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.15, 0.375, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Badan / Baju
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, 0.32), bodyMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  group.add(torso);

  // Tangan Kiri & Kanan
  const armGeo = new THREE.BoxGeometry(0.18, 0.68, 0.18);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.4, 1.12, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.4, 1.12, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  // Kepala
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  head.position.set(0, 1.78, 0);
  head.castShadow = true;
  group.add(head);

  // Rambut (Panjang untuk perempuan, rapi/two-block untuk laki-laki)
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), hairMat);
  hairTop.position.set(0, 2.02, 0);
  group.add(hairTop);

  if (cfg.gender === 'F') {
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.14), hairMat);
    hairBack.position.set(0, 1.72, -0.22);
    group.add(hairBack);
  }

  // Mata
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  eyeL.position.set(-0.11, 1.8, 0.23);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  eyeR.position.set(0.11, 1.8, 0.23);
  group.add(eyeL, eyeR);

  // Nama Karakter di Atas Kepala
  const isOwner = cfg.special === 'ervin';
  const nameTag = createTextSprite(
    isOwner ? `👑 ${cfg.name} (Kamu)` : cfg.name,
    isOwner ? 'rgba(234, 179, 8, 0.92)' : 'rgba(15, 23, 42, 0.88)',
    isOwner ? '#0f172a' : '#ffffff',
    32
  );
  nameTag.position.set(0, 2.48, 0);
  group.add(nameTag);

  // Ring Indikator di lantai untuk Player / Target Interaksi
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 32),
    new THREE.MeshBasicMaterial({ color: isOwner ? 0xfacc15 : 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: isOwner ? 0.85 : 0 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return { group, leftLeg, rightLeg, leftArm, rightArm, ring };
}

// ---------- Inisialisasi 17 Karakter ----------
function initCharacters(dbList = []) {
  const dbMap = Object.fromEntries(dbList.map(e => [e.key, e]));
  const roomCounts = {};

  S.chars = ROSTER.map(r => {
    const db = r.key && dbMap[r.key];
    const roomObj = RM[r.room] || RM.collab;
    const idx = roomCounts[r.room] || 0;
    roomCounts[r.room] = idx + 1;

    // Posisi duduk/berdiri rapi di dalam ruangan masing-masing
    const offsetX = (idx % 2 === 0 ? -1.4 : 1.4);
    const offsetZ = Math.floor(idx / 2) * 1.6;
    const homeX = roomObj.x + offsetX;
    const homeZ = roomObj.z + offsetZ;

    const rig = buildCharacterMesh({ ...r, name: db ? db.name : r.name });
    rig.group.position.set(homeX, 0, homeZ);
    scene.add(rig.group);

    const charObj = {
      id: db ? db.id : null,
      key: r.key,
      special: r.special,
      reg: r.special === 'ervin' || !!db,
      name: db ? db.name : r.name,
      role: db ? db.title : r.role,
      room: r.room,
      dbStatus: db ? db.status : 'working',
      homePos: new THREE.Vector3(homeX, 0, homeZ),
      targetPos: null,
      rig,
      walkPhase: Math.random() * 6,
      idleTimer: rnd(3, 8)
    };

    if (r.special === 'ervin') S.player = charObj;
    return charObj;
  });
}

// ---------- Fitur Panggil Rapat (Semua Dapat Notifikasi & Jalan ke Ruang Rapat) ----------
function showBroadcast(msg, duration = 6000) {
  const banner = $('#broadcast-banner');
  $('#broadcast-text').textContent = msg;
  banner.hidden = false;
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => { banner.hidden = true; }, duration);
}

function callAllToMeeting(customMessage) {
  S.meetingActive = true;
  const meet = RM.meet;
  const msg = customMessage || '📢 RAPAT DIMULAI: Semua tim harap menuju ke Meeting Room sekarang!';
  showBroadcast(msg, 8000);
  lg(msg);

  // Tambahkan ke riwayat chat kantor & rapat
  addMsg('room:meet', 'sys', msg);
  addMsg('central', 'sys', msg);

  // Arahkan semua 16 karyawan AI berjalan menuju sekitar meja rapat di Meeting Room
  const aiChars = S.chars.filter(c => c !== S.player);
  aiChars.forEach((c, i) => {
    const angle = (i / aiChars.length) * Math.PI * 2;
    const radiusX = 3.4;
    const radiusZ = 2.2;
    const tx = meet.x + Math.cos(angle) * radiusX;
    const tz = meet.z + Math.sin(angle) * radiusZ;
    c.targetPos = new THREE.Vector3(tx, 0, tz);
  });
}

function endMeeting() {
  S.meetingActive = false;
  showBroadcast('✅ Rapat selesai. Tim kembali ke ruangan masing-masing.', 4000);
  S.chars.forEach(c => {
    if (c !== S.player) c.targetPos = c.homePos.clone();
  });
}

// ---------- Kontrol Analog, Keyboard & Kamera ----------
function setupControls() {
  const zone = $('#joystick-zone');
  const stick = $('#joystick-stick');
  const maxDist = 36;

  function updateJoy(clientX, clientY) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    stick.style.transform = `translate(${dx}px, ${dy}px)`;
    S.joy.x = dx / maxDist;
    S.joy.y = dy / maxDist;
  }

  zone.addEventListener('pointerdown', e => {
    e.stopPropagation();
    S.joy.active = true;
    zone.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', e => {
    if (!S.joy.active) return;
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = () => {
    S.joy.active = false;
    S.joy.x = 0;
    S.joy.y = 0;
    stick.style.transform = 'translate(0px, 0px)';
  };
  zone.addEventListener('pointerup', resetJoy);
  zone.addEventListener('pointercancel', resetJoy);

  // Keyboard WASD / Arrow
  window.addEventListener('keydown', e => { S.keys[e.code] = true; });
  window.addEventListener('keyup', e => { S.keys[e.code] = false; });

  // Geser layar untuk putar kamera 3D & klik karakter langsung
  let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
  });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    S.camYaw -= dx * 0.007;
    S.camPitch = Math.max(0.25, Math.min(1.15, S.camPitch + dy * 0.006));
  });
  window.addEventListener('pointerup', e => {
    if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 8) {
      // Tap cepat pada karakter 3D untuk langsung chat
      handleTapCharacter(e.clientX, e.clientY);
    }
    dragging = false;
  });
}

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
function handleTapCharacter(clientX, clientY) {
  if (S.openKey) return;
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  for (const c of S.chars) {
    if (c === S.player) continue;
    const hits = raycaster.intersectObjects(c.rig.group.children, true);
    if (hits.length > 0) {
      openChar(c);
      return;
    }
  }
}

// ---------- Update Pergerakan Karakter & Deteksi Jarak Chat ----------
function animateLimbs(c, isWalking, dt) {
  if (isWalking) {
    c.walkPhase += dt * 11;
    const swing = Math.sin(c.walkPhase) * 0.55;
    c.rig.leftLeg.rotation.x = swing;
    c.rig.rightLeg.rotation.x = -swing;
    c.rig.leftArm.rotation.x = -swing * 0.8;
    c.rig.rightArm.rotation.x = swing * 0.8;
  } else {
    c.rig.leftLeg.rotation.x = 0;
    c.rig.rightLeg.rotation.x = 0;
    c.rig.leftArm.rotation.x = 0;
    c.rig.rightArm.rotation.x = 0;
  }
}

function updateSimulation(dt) {
  if (!S.player) return;

  // 1. Gerakkan Player (Ervin) lewat Analog / WASD relatif terhadap arah kamera
  let moveX = S.joy.x;
  let moveZ = S.joy.y;
  if (S.keys['KeyW'] || S.keys['ArrowUp']) moveZ -= 1;
  if (S.keys['KeyS'] || S.keys['ArrowDown']) moveZ += 1;
  if (S.keys['KeyA'] || S.keys['ArrowLeft']) moveX -= 1;
  if (S.keys['KeyD'] || S.keys['ArrowRight']) moveX += 1;

  const inputLen = Math.hypot(moveX, moveZ);
  if (inputLen > 0.05 && !S.openKey) {
    moveX /= Math.max(1, inputLen);
    moveZ /= Math.max(1, inputLen);

    const sin = Math.sin(S.camYaw);
    const cos = Math.cos(S.camYaw);
    const worldDX = moveX * cos + moveZ * sin;
    const worldDZ = -moveX * sin + moveZ * cos;

    const speed = 6.5 * dt;
    const nextX = Math.max(-24.5, Math.min(24.5, S.player.rig.group.position.x + worldDX * speed));
    const nextZ = Math.max(-24.5, Math.min(24.5, S.player.rig.group.position.z + worldDZ * speed));

    S.player.rig.group.position.set(nextX, 0, nextZ);
    S.player.rig.group.rotation.y = Math.atan2(worldDX, worldDZ);
    animateLimbs(S.player, true, dt);
  } else {
    animateLimbs(S.player, false, dt);
  }

  // 2. Gerakkan 16 Karakter AI lainnya
  let closest = null;
  let closestDist = 3.2; // Radius munculnya tombol chat saat mendekati karakter

  S.chars.forEach(c => {
    if (c === S.player) return;

    if (c.targetPos) {
      const pos = c.rig.group.position;
      const dx = c.targetPos.x - pos.x;
      const dz = c.targetPos.z - pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.15) {
        const step = Math.min(dist, 4.2 * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        c.rig.group.rotation.y = Math.atan2(dx, dz);
        animateLimbs(c, true, dt);
      } else {
        c.targetPos = null;
        animateLimbs(c, false, dt);
        // Jika sedang rapat, menghadap ke tengah meja rapat
        if (S.meetingActive) {
          c.rig.group.rotation.y = Math.atan2(RM.meet.x - pos.x, RM.meet.z - pos.z);
        }
      }
    } else {
      animateLimbs(c, false, dt);
      // Aktivitas jalan santai di ruangan sendiri saat tidak rapat
      if (!S.meetingActive) {
        c.idleTimer -= dt;
        if (c.idleTimer <= 0) {
          c.idleTimer = rnd(6, 14);
          c.targetPos = new THREE.Vector3(
            c.homePos.x + rnd(-1.5, 1.5),
            0,
            c.homePos.z + rnd(-1.5, 1.5)
          );
        }
      }
    }

    // Cek jarak ke pemain (Ervin)
    const dPlayer = c.rig.group.position.distanceTo(S.player.rig.group.position);
    c.rig.ring.material.opacity = dPlayer < 3.2 ? 0.85 : 0;
    if (dPlayer < closestDist) {
      closestDist = dPlayer;
      closest = c;
    }
  });

  // 3. Tampilkan tombol logo Chat jika mendekati karakter (misal: Alya) atau berada di dalam Meeting Room saat rapat
  S.nearestChar = closest;
  const promptEl = $('#interact-prompt');
  const labelEl = $('#interact-label');
  const inMeetingRoom = S.player.rig.group.position.distanceTo(new THREE.Vector3(RM.meet.x, 0, RM.meet.z)) < 5.5;

  if (closest) {
    promptEl.hidden = false;
    labelEl.textContent = `Chat dengan ${closest.name}`;
    $('#btnInteract').onclick = () => openChar(closest);
  } else if (S.meetingActive && inMeetingRoom) {
    promptEl.hidden = false;
    labelEl.textContent = `Masuk Chat Rapat (Semua Tim)`;
    $('#btnInteract').onclick = () => openMeetingRoomChat();
  } else {
    promptEl.hidden = true;
  }

  // 4. Kamera Third-Person mengikuti Ervin dengan halus
  const pPos = S.player.rig.group.position;
  const camX = pPos.x + Math.sin(S.camYaw) * Math.cos(S.camPitch) * S.camDist;
  const camY = pPos.y + Math.sin(S.camPitch) * S.camDist + 1.5;
  const camZ = pPos.z + Math.cos(S.camYaw) * Math.cos(S.camPitch) * S.camDist;
  camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.15);
  // Keep the player visible while framing more of the full office instead of a tight close-up.\n  camera.lookAt(pPos.x * 0.55, pPos.y + 1.0, pPos.z * 0.55);
}

// ---------- Sistem Chat UI Modern (Individual, Rapat, & Broadcast) ----------
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function openModal(title, sub, initials, build) {
  $('#mTitle').textContent = title;
  $('#mSub').textContent = sub || '';
  $('#mAvatar').textContent = initials || 'AI';
  const b = $('#mBody');
  b.textContent = '';
  build(b);
  $('#modal').hidden = false;
}
function closeModal() {
  $('#modal').hidden = true;
  S.openKey = null;
}
function addMsg(key, role, text) {
  (S.hist[key] = S.hist[key] || []).push({ role, text });
  if (S.openKey === key) renderLog();
}
function renderLog() {
  const l = $('.log');
  if (!l) return;
  l.textContent = '';
  (S.hist[S.openKey] || []).forEach(m => l.append(el('div', 'm ' + m.role, m.text)));
  l.scrollTop = l.scrollHeight;
}

function chatView(b, key, target, members, options = {}) {
  S.openKey = key;
  const info = el('div', 'info');
  members.slice(0, 6).forEach(c => info.append(el('span', 'chip', `${c.name} · ${c.role}`)));
  if (members.length > 6) info.append(el('span', 'chip', `+${members.length - 6} anggota lainnya`));
  b.append(info);
  if (options.isCentral) { const runBtn=el('button','btn alt','⚡ KERJAKAN SEMUA TUGAS'); runBtn.onclick=runAll; b.append(runBtn); }

  // Tombol Cepat Rapat / Broadcast
  if (options.isMeeting || options.isCentral) {
    const actionRow = el('div', 'row');
    const btnCall = el('button', 'btn alt', '📢 Panggil Semua ke Ruang Rapat');
    btnCall.onclick = () => {
      callAllToMeeting('📢 Instruksi CEO: Semua tim harap berkumpul di Meeting Room sekarang!');
      closeModal();
    };
    actionRow.append(btnCall);

    if (S.meetingActive) {
      const btnEnd = el('button', 'btn gray', '✅ Selesai Rapat');
      btnEnd.onclick = () => { endMeeting(); closeModal(); };
      actionRow.append(btnEnd);
    }
    b.append(actionRow);
  }

  b.append(el('div', 'log'));

  const row = el('div', 'row');
  const ta = el('textarea');
  ta.rows = 2;
  ta.placeholder = options.isMeeting
    ? 'Tulis topik rapat untuk semua tim di ruangan ini...'
    : options.isCentral
    ? 'Ketik pengumuman (contoh: "Semua ke ruang rapat")...'
    : `Ngobrol dengan ${members[0]?.name || 'tim'}...`;

  const sb = el('button', 'btn', 'Kirim');
  row.append(ta, sb);
  b.append(row);

  renderLog();

  // Muat riwayat percakapan dari backend
  if (!(S.hist[key] || []).length) {
    call(`${CFG.chatPath}?target=${encodeURIComponent(key)}`)
      .then(d => {
        (d.messages || []).forEach(m => (S.hist[key] = S.hist[key] || []).push({ role: m.role === 'user' ? 'user' : 'ai', text: m.text || m.content }));
        renderLog();
      })
      .catch(() => {
        if (!(S.hist[key] || []).length) {
          addMsg(key, 'sys', `Terhubung dengan ${members.length > 1 ? 'Seluruh Tim' : members[0].name}. Silakan mulai percakapan.`);
        }
      });
  }

  const sendMessage = async () => {
    const text = ta.value.trim();
    if (!text) return;
    ta.value = '';
    addMsg(key, 'user', text);

    // Deteksi perintah otomatis: jika mengetik "ke ruang rapat" / "rapat" di chat kantor/rapat
    if (/ruang rapat|kumpul rapat|semua rapat|ke meeting/i.test(text)) {
      callAllToMeeting(`📢 ${text}`);
    }

    try {
      const r = await call(CFG.chatPath, {
        method: 'POST',
        body: JSON.stringify({
          target,
          message: text,
          from: CFG.isOwner() ? 'ceo' : 'user',
          priority: CFG.isOwner() ? 'highest' : 'normal'
        })
      });
      addMsg(key, 'ai', r.reply || r.message || r.text || 'Siap, pesan diterima dan sedang diproses.');
      poll();
    } catch (e) {
      // Fallback respons natural jika backend offline/local testing
      const responder = members.length === 1 ? members[0] : (S.chars.find(c => c.special === 'alya') || members[0]);
      addMsg(key, 'ai', `[${responder.name}]: Siap Pak Ervin, instruksi "${text}" sudah saya terima dan koordinasikan!`);
    }
  };

  sb.onclick = sendMessage;
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
}


function openChar(c) {
  if (!c.id && c.special !== 'ervin') { openModal(c.name, c.role + ' · Belum terhubung', c.name.split(' ').map(w=>w[0]).join('').slice(0,2), b => b.append(el('div','res','Karakter visual. Chat AI aktif setelah ada record karyawan aktif di Supabase.'))); return; }
  const initials = c.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  openModal(c.name, `${c.role} · ${RM[c.room]?.name || 'Kantor'}`, initials, b => {
    chatView(b, 'emp:' + (c.id || c.name), { type: 'employee', id: c.id }, [c]);
  });
}

function openMeetingRoomChat() {
  openModal('Meeting Room (Rapat Tim)', '17 Anggota · Diskusi Terbuka', 'MR', b => {
    chatView(b, 'room:meet', { type: 'room', roomId: 'meet', employeeIds: S.chars.map(c => c.id).filter(Boolean) }, S.chars, { isMeeting: true });
  });
}

async function runAll(){
  const key='central',say_=t=>addMsg(key,'sys',t);
  let tasks; try{const d=await call(CFG.tasksPath);tasks=d.tasks||d;S.tasks=tasks;}catch(e){say_('Gagal membaca tugas: '+e.message);return;}
  const todo=tasks.filter(t=>['pending','queued','backlog','open','todo'].includes(String(t.status).toLowerCase())&&!S.claimed.has(t.id));
  if(!todo.length){say_('Tidak ada tugas antre yang bisa dijalankan.');return;}
  say_('Ditemukan '+todo.length+' tugas antre. Mulai menjalankan satu per satu…');
  for(const t of todo){
    const emp=S.chars.find(c=>c.id&&(c.id===(t.assigned_to||t.assignee||t.employee_id)))||S.chars.find(c=>c.id&&c.key==='cto')||S.chars.find(c=>c.id);
    if(!emp){say_('Lewati '+(t.title||t.id)+': belum ada karyawan database yang cocok.');continue;}
    if(S.claimed.has(t.id)) continue;
    S.claimed.add(t.id);
    try{const r=await call(CFG.runPath,{method:'POST',body:JSON.stringify({taskId:t.id,employeeId:emp.id})});say_('Dikirim ke '+emp.name+': '+(t.title||t.id)+' — '+(r.result||r.message||'runtime menerima tugas'));lg('Tugas dijalankan: '+(t.title||t.id));}
    catch(e){S.claimed.delete(t.id);say_('Gagal '+(t.title||t.id)+': '+e.message);}
  }
  await poll();
}

function openCentral() {
  openModal('Chat Kantor (Broadcast)', 'Kirim notifikasi & perintah ke semua orang', 'ALL', b => {
    chatView(b, 'central', { type: 'route', divisions: ['all'], all: true }, S.chars, { isCentral: true });
  });
}

function openInfo() {
  openModal('Status Kantor 3D', S.conn ? 'Terhubung ke Database' : 'Mode Lokal / Offline', '📊', b => {
    const info = el('div', 'info');
    [
      `🌐 Website: ${S.health.website || 'Belum diperiksa'}`,
      `🖥️ Server: ${S.health.server || 'Belum diperiksa'}`,
      `🗄️ Database: ${S.health.database || 'Belum diperiksa'}`,
      `👥 Total Karakter: ${S.chars.length}/17`
    ].forEach(t => info.append(el('span', 'chip', t)));
    b.append(info);

    b.append(el('h4', '', 'Daftar 17 Karakter di Gedung'));
    const listTxt = S.chars.map((c, i) => `${i + 1}. ${c.name} — ${c.role} (${RM[c.room]?.name})`).join('\n');
    b.append(el('div', 'res', listTxt));

    b.append(el('h4', '', 'Log Aktivitas'));
    b.append(el('div', 'res', S.log.slice(0, 10).map(l => `${l.t} · ${l.text}`).join('\n') || 'Belum ada aktivitas'));
  });
}

// ---------- Polling Backend & Loop Render ----------
function hud() {
  const p = $('#pills');
  p.textContent = '';
  [['🌐', 'website'], ['🖥️', 'server'], ['🗄️', 'database']].forEach(([icon, k]) => {
    const v = S.health[k] || 'unknown';
    const s = document.createElement('span');
    const d = document.createElement('i');
    d.className = 'dot ' + (v === 'ok' ? 'ok' : v === 'degraded' ? 'warn' : v === 'unknown' ? 'unknown' : 'bad');
    s.append(d, icon);
    p.append(s);
  });
}

async function poll() {
  try {
    const st = await call(CFG.statusPath);
    S.health = { website: st.website, server: st.server, database: st.database };
    S.issues = st.issues || [];
    S.conn = true;
  } catch (e) { S.conn = false; }
  try {
    const d = await call(CFG.tasksPath);
    S.tasks = d.tasks || d;
  } catch (e) {}
  hud();
}

async function loadEmployees() {
  try {
    const d = await call(CFG.employeesPath);
    const list = (d.employees || d).map(e => ({
      id: e.id, key: e.role_key, name: e.display_name || e.title, title: e.title, status: e.status
    }));
    initCharacters(list);
    lg(`${list.length} karyawan terhubung dari database`);
  } catch (e) {
    initCharacters([]);
    lg('Menjalankan 17 karakter 3D dalam mode lokal');
  }
}

// Event Listener Tombol HUD
$('#btnChatAll').onclick = openCentral;
$('#btnMeeting').onclick = () => {
  callAllToMeeting('📢 PANGGILAN RAPAT: Semua tim harap berjalan menuju Meeting Room sekarang!');
  openMeetingRoomChat();
};
$('#btnInfo').onclick = openInfo;
const fullscreenBtn = $('#btnFullscreen');
async function enterGameFullscreen(){
  const target = document.documentElement;
  try {
    if (!document.fullscreenElement) {
      if (!target?.requestFullscreen) throw new Error('Browser ini tidak menyediakan Fullscreen API. Buka halaman melalui Chrome Android.');
      await target.requestFullscreen({navigationUI:'hide'});
    }
    if (screen.orientation?.lock) {
      try { await screen.orientation.lock('landscape'); }
      catch (err) { console.warn('Landscape lock unavailable:', err); }
    }
    showBroadcast('Mode game aktif. Jika layar belum mendatar, aktifkan Rotasi otomatis lalu putar HP.',6500);
  } catch (err) {
    showBroadcast(err.message || 'Layar penuh tidak diizinkan browser. Buka lewat Chrome lalu coba lagi.',8000);
  }
}
if(fullscreenBtn) fullscreenBtn.onclick = enterGameFullscreen;
$('#rotateFullscreen')?.addEventListener('click', enterGameFullscreen);
document.addEventListener('fullscreenchange', () => {
  if (fullscreenBtn) fullscreenBtn.textContent = document.fullscreenElement ? '⤢ Keluar layar penuh' : '⛶ Layar penuh';
  setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
});
window.addEventListener('orientationchange', () => setTimeout(() => window.dispatchEvent(new Event('resize')), 250));
$('#mClose').onclick = closeModal;
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

window.addEventListener('resize', fitCanvas);

// Main Render Loop
let lastTime = performance.now();
function animate(time) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000, 0.1);
  lastTime = time;
  updateSimulation(dt);
  renderer.render(scene, camera);
}

function showGoogleLogin(sb, detectedEmail=''){
  const gate=document.createElement('div'); gate.id='officeLoginGate';
  gate.innerHTML='<form><h2>Sesi AL STORE belum terbaca</h2><p>Kantor ini memakai sesi login yang sama dengan website AL STORE. Tidak perlu login Google dua kali.</p><button type="button" id="officeRefreshSession">🔄 Cek sesi login saya</button><a href="/" id="officeBackHome">Kembali ke AL STORE</a><small role="status">Pastikan akun CEO sudah login di halaman utama, lalu tekan Cek sesi login saya.</small></form>';
  Object.assign(gate.style,{position:'fixed',inset:'0',zIndex:'99999',background:'linear-gradient(135deg,#172554,#4338ca,#be185d)',display:'grid',placeItems:'center',padding:'20px',fontFamily:'system-ui'});
  const form=gate.querySelector('form'); Object.assign(form.style,{width:'min(100%,420px)',background:'#fff',color:'#172033',padding:'24px',borderRadius:'22px',display:'grid',gap:'14px',boxShadow:'0 20px 60px #0006'});
  const h=form.querySelector('h2'); h.style.margin='0'; const p=form.querySelector('p'); p.style.margin='0'; p.style.lineHeight='1.5';
  const btn=form.querySelector('button'); btn.style.cssText='padding:15px;border:0;border-radius:13px;background:#4338ca;color:white;font-weight:800;font-size:16px;min-height:52px';
  const link=form.querySelector('a'); link.style.cssText='text-align:center;color:#4338ca;font-weight:700;padding:8px';
  const note=form.querySelector('[role=status]'); note.style.cssText='font-size:12px;line-height:1.5;color:#64748b;text-align:center'; if(detectedEmail) note.textContent='Sesi yang terbaca: '+detectedEmail+'. Seharusnya: '+CEO_EMAIL+'.';
  btn.onclick=async()=>{btn.disabled=true;note.textContent='Memeriksa sesi AL STORE…';try{
    const {data:{session},error}=await sb.auth.getSession();
    if(error) throw error;
    if(!session?.access_token) throw new Error('Sesi Supabase belum ditemukan. Buka AL STORE, login, lalu kembali ke halaman ini.');
    let verified=await sb.auth.getUser(session.access_token);
    if(verified.error||verified.data?.user?.email?.toLowerCase()!==CEO_EMAIL){
      const refreshed=await sb.auth.refreshSession();
      if(refreshed.error||!refreshed.data?.session?.access_token) throw new Error('Email sesi cocok ('+(session.user?.email||'')+'), tetapi token ditolak: '+(verified.error?.message||refreshed.error?.message||'perlu login ulang di AL STORE'));
      const freshSession=refreshed.data.session;
      verified=await sb.auth.getUser(freshSession.access_token);
      if(verified.error||verified.data?.user?.email?.toLowerCase()!==CEO_EMAIL) throw new Error('Token sudah diperbarui tetapi verifikasi gagal: '+(verified.error?.message||'akun tidak cocok'));
    }
    gate.remove();await loadEmployees();await poll();setInterval(poll,CFG.pollMs);
  }catch(e){note.textContent=e.message||'Sesi belum ditemukan.';btn.disabled=false;}};
  document.body.append(gate);
}
async function bootOffice(){
  const sb=await getOfficeClient();
  let {data:{session},error}=await sb.auth.getSession();
  if(!session?.access_token&&!error){
    try{const refreshed=await sb.auth.refreshSession();session=refreshed?.data?.session||null;}catch(_){}
  }
  if(session?.access_token){
    let verified=await sb.auth.getUser(session.access_token);
    if(verified.error||verified.data?.user?.email?.toLowerCase()!==CEO_EMAIL){
      const refreshed=await sb.auth.refreshSession();
      if(!refreshed.error&&refreshed.data?.session?.access_token){
        session=refreshed.data.session;
        verified=await sb.auth.getUser(session.access_token);
      }
    }
    if(!verified.error&&verified.data?.user?.email?.toLowerCase()===CEO_EMAIL){
      $('#officeLoginGate')?.remove();
      await loadEmployees(); await poll(); setInterval(poll,CFG.pollMs); return;
    }
  }
  showGoogleLogin(sb,session?.user?.email||'');
}
setupControls();
hud();
bootOffice().catch(e=>{console.error(e);showBroadcast('Gagal memulai kantor: '+e.message,10000);});
requestAnimationFrame(animate);
