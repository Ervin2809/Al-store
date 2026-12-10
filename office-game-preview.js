// AL-STORE AI Office — tampilan game isometrik (Canvas 2D). Hanya UI; backend lama tidak diubah.
// Semua panggilan backend lewat call() + CFG di bawah. Sesuaikan path dengan endpoint yang SUDAH ADA.
const CFG = Object.assign({
  base: '', statusPath: '/api/office/status', employeesPath: '/api/office/employees',
  tasksPath: '/api/office/tasks', chatPath: '/api/office/chat', runPath: '/api/office/run',
  getToken: () => null, pollMs: 15000
}, window.OFFICE_CONFIG || {});

const $ = s => document.querySelector(s);
const cv = $('#c'), ctx = cv.getContext('2d'), bg = document.createElement('canvas'), bx = bg.getContext('2d');
let X = ctx, now = 0;
const W = 960, H = 540, TW = 64, TH = 32, OX = 480, OY = 70;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- data statis tampilan ----------
const R = [
  ['studio','Studio Video',0,0,'#ff8fab','🎬','🎥💡'],['social','Media Sosial',1,0,'#8ecae6','📱','📸🪴'],
  ['it','IT & Server Room',2,0,'#90e0ef','🖥️','🗄️💡'],['ceo','Kantor CEO',3,0,'#ffd166','👑','🪴🖼️'],
  ['meet','Meeting Room',0,1,'#b8f2a1','🗓️','📺🪑'],['cs','Customer Service',1,1,'#ffb4a2','🎧','☎️🪴'],
  ['learn','Learning Room',2,1,'#cdb4db','📚','📖🪴'],['mkt','Marketing Room',3,1,'#ffc8dd','📣','📊💡'],
  ['seo','SEO Room',0,2,'#a0e7e5','🔍','📈🪴'],['kitchen','Kitchen & Coffee',1,2,'#ffe5a0','☕','🍎🚰'],
  ['app','App Lab',2,2,'#bde0fe','📲','🧪💡'],['collab','Collaboration Room',3,2,'#caffbf','🤝','🧩🪴'],
  ['recep','Resepsionis',0,3,'#fdffb6','🛎️','🪴🖼️'],['lounge','Lounge',1,3,'#e0bbe4','🛋️','🪴📺'],
  ['park','Area Parkir',2,3,'#d3d3d3','🚗','🚙🚲'],['rest','Tempat Istirahat',3,3,'#b5ead7','😴','🛏️🪴']
].map(a => ({ id: a[0], name: a[1], col: a[2], row: a[3], color: a[4], icon: a[5], deco: a[6], x: a[2] * 3, y: a[3] * 3, n: 0 }));
const RM = Object.fromEntries(R.map(r => [r.id, r]));
const DIV = { it:['github','supabase','cloudflare','server','api','keamanan','security','database','deploy','website','error','bug'], seo:['seo','ranking','google'], mkt:['marketing','promo','iklan'], social:['sosial','instagram','tiktok'], cs:['customer','pelanggan','keluhan','komplain'], studio:['video','konten'], app:['aplikasi','app ','fitur'], learn:['belajar','pelatihan','training'], ceo:['persetujuan','ceo'] };
const FALLBACK = [
  ['Rio','Video Editor','studio'],['Dita','Social Media','social'],['Maya Laurent','CTO','it'],['Bagas','DevOps','it'],
  ['Ardi','CEO','ceo'],['Sari','CS Lead','cs'],['Nanda','Trainer','learn'],['Bella','Marketing Lead','mkt'],
  ['Kevin','SEO Specialist','seo'],['Yoga','App Developer','app'],['Tika','Project Manager','collab'],['Lia','Resepsionis','recep']
];
const HAIR = ['#3e2723','#212121','#6d4c41','#bf360d','#fbc02d'], BODY = ['#ef5350','#42a5f5','#66bb6a','#ab47bc','#ffa726','#26c6da','#ec407a'];

// ---------- state ----------
const S = { chars: [], tasks: [], issues: [], log: [], hist: {}, health: {}, mode: 'normal', demo: false, conn: false, claimed: new Set(), sel: null, openKey: null, verifying: false, modeT: 0 };
const lg = t => { S.log.unshift({ t: new Date().toLocaleTimeString('id-ID'), text: t }); S.log.length = Math.min(S.log.length, 50); };

// ---------- backend adapter ----------
const SUPABASE_URL = 'https://oktbpyuyveqegukfeydy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4';
const CEO_EMAIL = 'alpintandjung@gmail.com';
const RUNTIME_URL = SUPABASE_URL + '/functions/v1/office-agent-runtime';
let officeClient = null;
async function getOfficeClient() {
  if (officeClient) return officeClient;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  officeClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return officeClient;
}
async function runtimeAction(action, payload = {}) {
  const sb = await getOfficeClient();
  const { data: { session } } = await sb.auth.getSession();
  if (!session?.access_token) throw new Error('Sesi CEO tidak ditemukan. Login ulang melalui layar akses preview.');
  const response = await fetch(RUNTIME_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + session.access_token, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || data.details || data.error || ('Runtime HTTP ' + response.status));
  return data;
}
async function call(path, opt = {}) {
  const sb = await getOfficeClient();
  const method = (opt.method || 'GET').toUpperCase();
  if (path === CFG.statusPath) {
    const { data:{session}, error:sessionError } = await sb.auth.getSession();
    if (sessionError || !session?.access_token) throw new Error('Sesi CEO tidak tersedia.');
    const { data:userData, error:userError } = await sb.auth.getUser();
    if (userError || userData?.user?.email?.toLowerCase() !== CEO_EMAIL) throw new Error('Akses hanya untuk akun CEO AL-STORE.');
    const { error:dbError } = await sb.from('office_employees').select('id').limit(1);
    if (dbError) throw dbError;
    return {}; // Endpoint health terpisah belum terverifikasi; status sistem tetap tidak diklaim sehat.
  }
  if (path === CFG.employeesPath) {
    const { data, error } = await sb.from('office_employees')
      .select('id,role_key,title,department,display_name,status,is_enabled')
      .eq('is_enabled', true).order('created_at');
    if (error) throw error;
    const roomByRole = { coo:'collab', customer_relations:'cs', finance:'ceo', product:'app', marketing:'mkt', cto:'it', business_intelligence:'seo', qa_risk:'meet' };
    return { employees: (data || []).map(e => ({
      id:e.id, name:e.display_name || e.title || e.role_key, role:e.title || e.department || e.role_key,
      status:e.status || 'idle', room:roomByRole[e.role_key] || 'collab'
    })) };
  }
  if (path === CFG.tasksPath) {
    const { data, error } = await sb.from('office_tasks')
      .select('id,title,description,status,priority,assigned_to,result,created_at')
      .order('created_at', { ascending:false }).limit(100);
    if (error) throw error;
    return { tasks:(data || []).map(t => ({ ...t, assignee:t.assigned_to, employee_id:t.assigned_to })) };
  }
  if (path.startsWith(CFG.chatPath) && method === 'GET') {
    const target = new URLSearchParams(path.split('?')[1] || '').get('target') || '';
    const id = target.startsWith('emp:') ? target.slice(4) : '';
    if (!id) return { messages:[] };
    const { data, error } = await sb.from('office_messages')
      .select('id,sender_type,body,created_at').eq('conversation_key', 'employee:' + id)
      .order('created_at', { ascending:true }).limit(50);
    if (error) throw error;
    return { messages:(data || []).map(m => ({ role:m.sender_type === 'ceo' ? 'user' : m.sender_type === 'employee' ? 'assistant' : 'system', text:m.body })) };
  }
  if (path === CFG.chatPath && method === 'POST') {
    const body = JSON.parse(opt.body || '{}');
    const target = body.target || {};
    const employeeIds = [...new Set((target.employeeIds || (target.id ? [target.id] : [])).filter(Boolean))];
    if (!employeeIds.length) throw new Error('Tidak ada karyawan aktif yang cocok dengan perintah ini.');
    const results = [];
    for (const employeeId of employeeIds) {
      const result = await runtimeAction('chat', { employeeId, message:body.message, conversationKey:'employee:' + employeeId });
      results.push(result.reply || result.message || result.text || 'Pesan diproses.');
    }
    return { reply:results.join('\n\n') };
  }
  if (path === CFG.runPath && method === 'POST') {
    const body = JSON.parse(opt.body || '{}');
    return runtimeAction('run_task', { taskId:body.taskId, employeeId:body.employeeId });
  }
  throw new Error('Operasi preview tidak dikenali: ' + path);
}
async function bootPreview() {
  const sb = await getOfficeClient();
  const { data:{session} } = await sb.auth.getSession();
  if (session?.access_token) {
    const { data, error } = await sb.auth.getUser();
    if (!error && data?.user?.email?.toLowerCase() === CEO_EMAIL) return startOfficePreview();
  }
  showPreviewLogin(sb);
}
function showPreviewLogin(sb) {
  const gate = document.createElement('div');
  gate.id = 'previewLoginGate';
  gate.innerHTML = '<form><h2>Masuk ke Kantor Game</h2><p>Preview ini memakai akses CEO AL-STORE. Login dilakukan langsung ke Supabase; password tidak dikirim ke ChatGPT.</p><label>Email CEO</label><input name="email" type="email" autocomplete="username" value="' + CEO_EMAIL + '" required><label>Password</label><input name="password" type="password" autocomplete="current-password" required><button type="submit">Masuk ke preview</button><small role="status"></small></form>';
  Object.assign(gate.style,{position:'fixed',inset:'0',zIndex:'9999',background:'linear-gradient(135deg,#211444,#56338b)',display:'grid',placeItems:'center',padding:'20px',fontFamily:'system-ui'});
  const form=gate.querySelector('form');
  Object.assign(form.style,{width:'min(100%,420px)',background:'#fff',color:'#222',padding:'24px',borderRadius:'20px',display:'grid',gap:'12px',boxShadow:'0 20px 60px #0005'});
  form.querySelectorAll('input').forEach(i=>Object.assign(i.style,{padding:'14px',border:'1px solid #ccc',borderRadius:'10px',fontSize:'16px',width:'100%'}));
  form.querySelector('button').style.cssText='padding:14px;border:0;border-radius:12px;background:#7447db;color:white;font-weight:800;font-size:16px';
  form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button'),note=form.querySelector('[role=status]');button.disabled=true;note.textContent='Memeriksa akses CEO…';try{const {data,error}=await sb.auth.signInWithPassword({email:form.email.value.trim(),password:form.password.value});if(error)throw error;if(data.user?.email?.toLowerCase()!==CEO_EMAIL){await sb.auth.signOut();throw new Error('Akun ini bukan akun CEO AL-STORE.');}gate.remove();startOfficePreview();}catch(err){note.textContent='Gagal login: '+err.message;}finally{button.disabled=false;}};
  document.body.append(gate);
}
function startOfficePreview() {
  buildWorld(); makeChars(FALLBACK.map(a => ({ name:a[0], role:a[1], room:a[2] })));
  hud(); requestAnimationFrame(loop);
  loadEmployees().then(poll); setInterval(poll, CFG.pollMs); addEventListener('resize', buildWorld);
}

// ---------- gambar dasar ----------
const P = (x, y, z = 0) => [OX + (x - y) * TW / 2, OY + (x + y) * TH / 2 - z];
function sh(h, a) { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, v + a)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
function poly(p, f, s) { X.beginPath(); p.forEach((q, i) => i ? X.lineTo(q[0], q[1]) : X.moveTo(q[0], q[1])); X.closePath(); X.fillStyle = f; X.fill(); if (s) { X.strokeStyle = s; X.lineWidth = 1; X.stroke(); } }
function box(x, y, w, d, h, c, z = 0) {
  const a = P(x, y, z + h), b = P(x + w, y, z + h), e = P(x + w, y + d, z + h), f = P(x, y + d, z + h), b2 = P(x + w, y, z), e2 = P(x + w, y + d, z), f2 = P(x, y + d, z);
  poly([a, b, e, f], c); poly([f, e, e2, f2], sh(c, -30)); poly([b, e, e2, b2], sh(c, -55));
}
function rr(x, y, w, h, r) { X.beginPath(); X.roundRect ? X.roundRect(x, y, w, h, r) : X.rect(x, y, w, h); }
function emoji(t, x, y, s = 24) { X.font = s + 'px serif'; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.fillText(t, x, y); }

// ---------- dunia: lantai (cache) + furnitur ----------
let statics = [];
function buildWorld() {
  const d = Math.min(devicePixelRatio || 1, 2);
  for (const c of [cv, bg]) { c.width = W * d; c.height = H * d; }
  ctx.setTransform(d, 0, 0, d, 0, 0); bx.setTransform(d, 0, 0, d, 0, 0);
  X = bx; X.clearRect(0, 0, W, H);
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8ed1fc'); g.addColorStop(1, '#e8f7ff'); X.fillStyle = g; X.fillRect(0, 0, W, H);
  for (const r of R) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) poly([P(r.x + i, r.y + j), P(r.x + i + 1, r.y + j), P(r.x + i + 1, r.y + j + 1), P(r.x + i, r.y + j + 1)], sh(r.color, (i + j) % 2 ? -8 : 6));
    const o = [P(r.x, r.y), P(r.x + 3, r.y), P(r.x + 3, r.y + 3), P(r.x, r.y + 3)]; X.strokeStyle = '#fff'; X.lineWidth = 2; X.beginPath(); o.forEach((q, i) => i ? X.lineTo(...q) : X.moveTo(...q)); X.closePath(); X.stroke();
  }
  for (const r of R) { box(r.x, r.y, 3, .1, 22, '#fffaf0'); box(r.x, r.y, .1, 3, 22, '#f3e9d8'); const p = P(r.x + 1.5, r.y, 12); X.fillStyle = '#000'; emoji('🪟', p[0], p[1], 18); }
  statics = [];
  for (const r of R) {
    const desks = r.id === 'park' || r.id === 'rest' || r.id === 'kitchen' || r.id === 'lounge' ? 0 : 2;
    for (let i = 0; i < desks; i++) {
      const dx = r.x + .4 + i * 1.4, dy = r.y + .5;
      statics.push({ d: dx + dy + 1, f: () => { box(dx, dy, 1.1, .6, 10, '#c98f5a'); box(dx + .3, dy + .15, .5, .08, 12, '#263238', 10); box(dx + .1, dy + 1.1, .5, .5, 8, sh(r.color, -60)); } });
    }
    const p = [[r.x + 2.4, r.y + 2.3], [r.x + 2.4, r.y + .6]];
    [...r.deco].forEach((e, i) => { const q = p[i % 2]; statics.push({ d: q[0] + q[1], f: () => { const s = P(q[0], q[1], 4); X.fillStyle = '#000'; emoji(e, s[0], s[1], 26); } }); });
    statics.push({ d: r.x + r.y + 4, f: () => { const s = P(r.x + 1.5, r.y + 1.5, 0); X.globalAlpha = .9; emoji(r.icon, s[0], s[1] - 22, 15); X.globalAlpha = 1; } });
    if (r.id === 'park') statics.push({ d: r.x + r.y + 5, f: () => { const s = P(r.x + 1.5, r.y + 2.3, 4); emoji('🚗', s[0], s[1], 30); } });
  }
  X = ctx;
}

// ---------- karakter ----------
function seatOf(room, idx) { return [room.x + .65 + idx * 1.4, room.y + 1.5]; }
function makeChars(list) {
  R.forEach(r => r.n = 0);
  S.chars = list.map((e, i) => {
    const r = RM[e.room] || RM.collab, s = seatOf(r, r.n++ % 2);
    return { id: e.id || null, name: e.name, role: e.role, room: r.id, status: e.status || 'belum terhubung', seat: s, x: s[0], y: s[1], path: [], act: 'work', actT: rnd(2, 6), sit: true, mood: 'ok', walk: false, ph: Math.random() * 6, jump: 0, react: null, body: BODY[i % BODY.length], hair: pick(HAIR), bub: null };
  });
}
const isTech = c => c.room === 'it' || /CTO|DevOps|IT/i.test(c.role);
function go(c, x, y, next) { c.path = [[x, c.y], [x, y]]; c.next = next; c.sit = false; }
function say(c, t, d = 3) { c.bub = { t: d, text: t }; }
function arrive(c) { c.act = c.next || 'work'; c.actT = rnd(5, 10); c.sit = ['work', 'phone', 'read'].includes(c.act) && Math.abs(c.x - c.seat[0]) < .1 && Math.abs(c.y - c.seat[1]) < .1; if (c.act === 'talk') say(c, pick(['Gimana progres?', 'Sip, aman!', 'Cek laporan ya', 'Oke, lanjut!'])); if (c.act === 'coffee') say(c, 'Kopi dulu ☕'); }
function choose(c) {
  const k = pick(['work', 'work', 'work', 'phone', 'read', 'coffee', 'lounge', 'meeting', 'talk', 'talk']);
  if (k === 'coffee') go(c, RM.kitchen.x + rnd(1, 2.5), RM.kitchen.y + rnd(1.5, 2.5), k);
  else if (k === 'lounge') go(c, RM.lounge.x + rnd(1, 2.5), RM.lounge.y + rnd(1.2, 2.5), k);
  else if (k === 'meeting') go(c, RM.meet.x + rnd(.8, 2.3), RM.meet.y + rnd(1.2, 2.4), k);
  else if (k === 'talk') { const o = pick(S.chars); go(c, o.x + .8, o.y + .3, k); }
  else go(c, c.seat[0], c.seat[1], k);
}
function update(dt) {
  for (const c of S.chars) {
    if (c.path.length) {
      const [tx, ty] = c.path[0], dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy), s = 1.6 * dt * (S.mode === 'incident' ? 1.9 : 1);
      if (d <= s) { c.x = tx; c.y = ty; c.path.shift(); if (!c.path.length) arrive(c); } else { c.x += dx / d * s; c.y += dy / d * s; }
      c.walk = true;
    } else {
      c.walk = false; c.actT -= dt;
      if (c.actT <= 0) { if (S.mode === 'normal') choose(c); else c.actT = 3; }
    }
    if (c.bub && (c.bub.t -= dt) <= 0) c.bub = null;
  }
  if (S.mode === 'incident' && (S.modeT -= dt) <= 0) { S.modeT = 3.5; incidentTalk(); }
  if (S.mode === 'celebrate' && (S.modeT -= dt) <= 0) endCelebrate();
}

function drawChar(c) {
  const [sx, sy] = P(c.x, c.y), t = now / 1000, step = c.walk ? Math.sin(t * 9 + c.ph) * 4 : 0;
  const jp = c.react === 'jump' ? Math.abs(Math.sin(t * 7 + c.ph)) * 20 : 0, x = sx + (c.react === 'laugh' ? Math.sin(t * 30) * 1.5 : 0), y = sy - (c.walk ? Math.abs(step) * .7 : 0) - jp, st = c.sit ? 9 : 0;
  X.fillStyle = 'rgba(0,0,0,.18)'; X.beginPath(); X.ellipse(sx, sy + 2, 10, 4, 0, 0, 7); X.fill();
  X.fillStyle = '#37474f'; if (!c.sit) { X.fillRect(x - 6, y - 9, 5, 9 + step * .3); X.fillRect(x + 1, y - 9, 5, 9 - step * .3); }
  const hy = y - 35 + st;
  X.strokeStyle = c.body; X.lineWidth = 4; X.lineCap = 'round';
  const up = c.mood === 'happy' && ['hand', 'jump', 'five'].includes(c.react), typing = c.act === 'work' && c.sit && !c.walk;
  [-1, 1].forEach((s, i) => {
    X.beginPath(); X.moveTo(x + s * 8, y - 22 + st);
    if (up) X.lineTo(x + s * 11, y - 38 + st); else if (c.react === 'hug') X.lineTo(x + s * 4, y - 14 + st);
    else if (typing) X.lineTo(x + s * 5, y - 12 + st + Math.sin(t * (S.mode === 'incident' ? 30 : 14) + i * 2) * 2);
    else if (c.act === 'phone' && i) X.lineTo(x + 9, hy + 3); else X.lineTo(x + s * 10 + step * s * .3, y - 12 + st);
    X.stroke();
  });
  X.fillStyle = c.body; rr(x - 8, y - 27 + st, 16, 19, 5); X.fill();
  X.fillStyle = '#ffd9b3'; X.beginPath(); X.arc(x, hy, 9, 0, 7); X.fill();
  X.fillStyle = c.hair; X.beginPath(); X.arc(x, hy - 2, 9.5, Math.PI, 0); X.fill();
  X.strokeStyle = X.fillStyle = '#222'; X.lineWidth = 1.5;
  if (c.mood === 'happy') { [-3.5, 3.5].forEach(o => { X.beginPath(); X.arc(x + o, hy, 2, Math.PI, 0); X.stroke(); }); X.fillStyle = '#b71c1c'; X.beginPath(); X.arc(x, hy + 2, 4, 0, Math.PI); X.fill(); }
  else if (c.mood === 'panic') { [-3.5, 3.5].forEach(o => { X.fillStyle = '#fff'; X.beginPath(); X.arc(x + o, hy, 3, 0, 7); X.fill(); X.fillStyle = '#222'; X.beginPath(); X.arc(x + o, hy, 1.2, 0, 7); X.fill(); }); X.beginPath(); X.arc(x, hy + 5, 2.5, 0, 7); X.stroke(); }
  else { if ((t + c.ph) % 4 < .12) { X.fillRect(x - 5, hy, 4, 1.2); X.fillRect(x + 1, hy, 4, 1.2); } else { X.beginPath(); X.arc(x - 3.5, hy, 1.4, 0, 7); X.arc(x + 3.5, hy, 1.4, 0, 7); X.fill(); } X.beginPath(); X.arc(x, hy + 3, 3, .1, Math.PI - .1); X.stroke(); }
  if (c.act === 'read' && c.sit) { X.fillStyle = '#000'; emoji('📄', x + 10, y - 14 + st, 14); }
  if (c.act === 'coffee' && !c.walk) emoji('☕', x + 11, y - 14, 14);
  if (c.act === 'phone' && c.sit) emoji('📞', x + 13, hy, 12);
  if (S.sel === c) { X.fillStyle = '#7c4dff'; X.font = 'bold 10px system-ui'; X.fillText(c.name, x, y + 14); X.strokeStyle = '#7c4dff'; X.beginPath(); X.ellipse(sx, sy + 2, 14, 6, 0, 0, 7); X.stroke(); }
  c._p = [x, hy];
}
function drawBubble(c) {
  if (!c.bub) return; const [x, y] = c._p; X.font = 'bold 11px system-ui,sans-serif'; X.textAlign = 'left';
  const w = X.measureText(c.bub.text).width + 14, bx0 = Math.max(4, Math.min(W - w - 4, x - w / 2));
  rr(bx0, y - 42, w, 20, 8); X.fillStyle = '#fff'; X.fill(); X.strokeStyle = '#333'; X.lineWidth = 1; X.stroke();
  X.fillStyle = '#222'; X.fillText(c.bub.text, bx0 + 7, y - 28);
}
function render() {
  X = ctx; ctx.drawImage(bg, 0, 0, W, H);
  const items = statics.concat(S.chars.map(c => ({ d: c.x + c.y + .5, f: () => drawChar(c) }))).sort((a, b) => a.d - b.d);
  items.forEach(i => { X.fillStyle = '#000'; i.f(); });
  S.chars.forEach(drawBubble);
  X.font = 'bold 11px system-ui'; X.textAlign = 'center';
  R.forEach(r => { const p = P(r.x + 1.5, r.y + 3.1); X.fillStyle = '#0006'; X.fillText(r.name, p[0] + .5, p[1] + .5); X.fillStyle = '#fff'; X.fillText(r.name, p[0], p[1]); });
}

// ---------- skenario masalah / pulih (terhubung ke status sistem) ----------
const AREA_TXT = { website: 'Waduh, website bermasalah!', server: 'Cek server sekarang!', database: 'Database bermasalah, cek!', api: 'Aku periksa API!' };
function incidentLines() { const a = S.issues.length ? S.issues.map(i => AREA_TXT[i.area] || i.text).filter(Boolean) : Object.keys(AREA_TXT).filter(k => S.health[k] && S.health[k] !== 'ok').map(k => AREA_TXT[k]); return a.length ? a : ['Waduh, ada masalah!']; }
function incidentTalk() { const L = incidentLines(); S.chars.forEach((c, i) => { if (Math.random() < .5) say(c, isTech(c) ? pick(['Tim teknis, segera periksa!', ...L]) : pick(L), 3); }); }
function startIncident() {
  S.mode = 'incident'; S.modeT = 0; lg('⚠️ Masalah terdeteksi' + (S.demo ? ' (DEMO)' : ''));
  const it = RM.it; let n = 0;
  S.chars.forEach(c => { c.mood = 'panic'; c.react = null; c.act = 'work'; if (isTech(c)) go(c, it.x + .9 + (n++ % 3) * .7, it.y + 1.9, 'work'); else go(c, c.seat[0], c.seat[1], 'work'); });
}
function celebrate() {
  S.mode = 'celebrate'; S.modeT = 9; lg('✅ Sistem normal setelah pemeriksaan ulang' + (S.demo ? ' (DEMO)' : ''));
  const L = ['YES! Akhirnya normal lagi!', 'Mantap, berhasil!', 'Kerja bagus semuanya!', 'Server sudah stabil!'], Rc = ['jump', 'hand', 'five', 'hug', 'laugh'];
  S.chars.forEach((c, i) => { c.mood = 'happy'; c.react = Rc[i % 5]; c.sit = false; c.path = []; say(c, pick(L), 6); const o = S.chars[(i + 1) % S.chars.length]; if (c.react === 'five' || c.react === 'hug') go(c, o.x + .7, o.y + .3, 'idle'); });
}
function endCelebrate() { S.mode = 'normal'; S.chars.forEach(c => { c.mood = 'ok'; c.react = null; c.actT = rnd(.5, 3); go(c, c.seat[0], c.seat[1], 'work'); }); }

function applyStatus(st) {
  S.health = { website: st.website, server: st.server, database: st.database }; S.issues = st.issues || [];
  const bad = Object.values(S.health).some(v => v && v !== 'ok');
  if (bad && S.mode !== 'incident') startIncident();
  else if (!bad && S.mode === 'incident' && !S.verifying) {
    S.verifying = true;
    setTimeout(async () => { try { const s2 = await call(CFG.statusPath); if (![s2.website, s2.server, s2.database].some(v => v && v !== 'ok')) celebrate(); } catch (e) { } S.verifying = false; }, 3000);
  }
}
async function poll() {
  if (S.demo) return;
  try { applyStatus(await call(CFG.statusPath)); S.conn = true; } catch (e) { S.conn = false; }
  try { const d = await call(CFG.tasksPath); S.tasks = d.tasks || d; } catch (e) { }
  hud();
}
async function loadEmployees() {
  try {
    const d = await call(CFG.employeesPath), l = (d.employees || d).map(e => ({ id: e.id, name: e.name, role: e.role || e.title || '', status: e.status, room: (R.find(r => r.id === e.room || r.name.toLowerCase() === String(e.room || e.office || '').toLowerCase()) || {}).id || guessRoom(e.role || '') }));
    if (l.length) { makeChars(l); return; }
  } catch (e) { lg('Karyawan asli belum terhubung — memakai tata letak bawaan (tanpa ID).'); }
  makeChars(FALLBACK.map(a => ({ name: a[0], role: a[1], room: a[2] })));
}
function guessRoom(role) { role = role.toLowerCase(); return role.includes('cto') || role.includes('dev') ? 'it' : role.includes('ceo') ? 'ceo' : role.includes('seo') ? 'seo' : role.includes('market') ? 'mkt' : role.includes('support') || role.includes('cs') ? 'cs' : 'collab'; }

// ---------- HUD & popup ----------
function hud() {
  const p = $('#pills'); p.textContent = '';
  [['🌐', 'website'], ['🖥️', 'server'], ['🗄️', 'database']].forEach(([i, k]) => { const v = S.health[k], s = document.createElement('span'), d = document.createElement('i'); d.className = 'dot ' + (!v ? '' : v === 'ok' ? 'ok' : v === 'degraded' ? 'warn' : 'bad'); s.append(d, i); p.append(s); });
  $('#demoTag').hidden = !S.demo;
}
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function openModal(title, sub, build) { $('#mTitle').textContent = title; $('#mSub').textContent = sub || ''; const b = $('#mBody'); b.textContent = ''; build(b); $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; S.openKey = null; }
function addMsg(key, role, text) { (S.hist[key] = S.hist[key] || []).push({ role, text }); if (S.openKey === key) renderLog(); }
function renderLog() { const l = $('.log'); if (!l) return; l.textContent = ''; (S.hist[S.openKey] || []).forEach(m => l.append(el('div', 'm ' + m.role, m.text))); l.scrollTop = l.scrollHeight; }
function route(text) {
  const t = text.toLowerCase(), ids = new Set();
  if (/seluruh|semua|kantor|laporan kondisi|bagikan/.test(t)) return { all: true, divisions: ['all'], label: 'Seluruh kantor' };
  S.chars.forEach(c => { if (t.includes(c.name.toLowerCase())) ids.add(c.room); });
  for (const k in DIV) if (DIV[k].some(w => t.includes(w))) ids.add(k);
  return ids.size ? { divisions: [...ids], label: [...ids].map(i => RM[i].name).join(', ') } : { all: true, divisions: ['all'], label: 'Seluruh kantor' };
}
function teamIds(divs, all) { return S.chars.filter(c => all || divs.includes(c.room)).map(c => c.id).filter(Boolean); }
function chatView(b, key, target, members, central) {
  S.openKey = key;
  const info = el('div', 'info'); members.forEach(c => info.append(el('span', 'chip', `${c.name} · ${c.role} · ${c.status}`))); b.append(info);
  const prog = el('div', 'prog'), bar = el('i'), pt = el('span'); prog.append(bar, pt); b.append(prog);
  const ids = members.map(c => c.id).filter(Boolean), mine = S.tasks.filter(t => ids.includes(t.assignee || t.employee_id)), done = mine.filter(t => ['done', 'completed', 'success'].includes(t.status)).length;
  bar.style.width = mine.length ? done / mine.length * 100 + '%' : '0'; pt.textContent = mine.length ? `Progres tugas: ${done}/${mine.length}` : 'Belum ada tugas untuk tim ini';
  const res = mine.filter(t => t.result).slice(0, 3); if (res.length) { b.append(el('h4', '', 'Hasil & laporan')); res.forEach(t => b.append(el('div', 'res', `${t.title || t.id}: ${String(t.result).slice(0, 200)}`))); }
  b.append(el('div', 'log'));
  const row = el('div', 'row'), ta = el('textarea'), sb = el('button', 'btn', 'KIRIM'); ta.rows = 2; ta.placeholder = central ? 'Tulis perintah untuk tim…' : 'Tulis pesan…'; row.append(ta, sb); b.append(row);
  if (central) { const ra = el('button', 'btn alt', '⚡ KERJAKAN SEMUA'); ra.onclick = runAll; b.append(ra); }
  renderLog();
  if (!(S.hist[key] || []).length) call(`${CFG.chatPath}?target=${encodeURIComponent(key)}`).then(d => { (d.messages || []).forEach(m => (S.hist[key] = S.hist[key] || []).push({ role: m.role === 'user' ? 'user' : 'ai', text: m.text || m.content })); renderLog(); }).catch(() => { if (!(S.hist[key] || []).length) addMsg(key, 'sys', 'Riwayat percakapan belum tersambung ke backend.'); });
  sb.onclick = async () => {
    const text = ta.value.trim(); if (!text) return; ta.value = ''; addMsg(key, 'user', text);
    let tg = target; if (central) { const r = route(text); tg = { type: 'route', divisions: r.divisions, employeeIds: teamIds(r.divisions, r.all), all: !!r.all }; addMsg(key, 'sys', '→ Dikirim ke: ' + r.label); }
    try { const r = await call(CFG.chatPath, { method: 'POST', body: JSON.stringify({ target: tg, message: text }) }); addMsg(key, 'ai', r.reply || r.message || r.text || 'Terkirim.'); lg('Pesan terkirim ke ' + key); poll(); }
    catch (e) { addMsg(key, 'sys', '⚠️ Gagal kirim (' + e.message + '). Periksa endpoint/login di OFFICE_CONFIG.'); }
  };
}
function openRoom(r) { const m = S.chars.filter(c => c.room === r.id); openModal(r.name, m.length ? m.length + ' karyawan' : 'Tidak ada karyawan tetap', b => chatView(b, 'room:' + r.id, { type: 'room', roomId: r.id, employeeIds: m.map(c => c.id).filter(Boolean) }, m)); }
function openChar(c) { openModal(c.name, c.role + ' · ' + RM[c.room].name, b => chatView(b, 'emp:' + (c.id || c.name), { type: 'employee', id: c.id }, [c])); }
function openCentral() { openModal('CHAT KANTOR', 'Pusat kendali — seluruh tim', b => chatView(b, 'central', null, S.chars, true)); }
function openInfo() {
  openModal('Info Kantor', S.demo ? 'MODE DEMO aktif' : S.conn ? 'Terhubung ke backend' : 'Backend belum tersambung', b => {
    const c = el('div', 'info'), tk = s => S.tasks.filter(t => s.includes(t.status)).length;
    [`🌐 Website: ${S.health.website || '?'}`, `🖥️ Server: ${S.health.server || '?'}`, `🗄️ Database: ${S.health.database || '?'}`, `👥 Aktif: ${S.chars.filter(x => /active|busy|idle|online/i.test(x.status)).length}/${S.chars.length}`, `▶️ Berjalan: ${tk(['running', 'in_progress'])}`, `✅ Selesai: ${tk(['done', 'completed', 'success'])}`, `❌ Gagal: ${tk(['failed', 'error'])}`].forEach(t => c.append(el('span', 'chip', t))); b.append(c);
    b.append(el('h4', '', 'Notifikasi masalah')); b.append(el('div', 'res', S.issues.length ? S.issues.map(i => '• ' + (i.text || i.area)).join('\n') : 'Tidak ada'));
    b.append(el('h4', '', 'Riwayat aktivitas')); b.append(el('div', 'res', S.log.slice(0, 12).map(l => l.t + ' ' + l.text).join('\n') || 'Kosong'));
    b.append(el('h4', '', 'Preview animasi (DEMO, bukan data asli)'));
    const r = el('div', 'row'); [['Gangguan', () => { S.demo = true; S.health = { website: 'down' }; S.issues = [{ area: 'website' }]; startIncident(); }], ['Pulih', () => { if (S.demo) { S.health = {}; S.issues = []; celebrate(); } }], ['Keluar demo', () => { S.demo = false; S.mode = 'normal'; S.health = {}; S.issues = []; S.chars.forEach(x => { x.mood = 'ok'; x.react = null; }); hud(); poll(); }]].forEach(([t, f]) => { const x = el('button', 'btn gray', t); x.onclick = () => { f(); hud(); closeModal(); }; r.append(x); }); b.append(r);
  });
}

// ---------- KERJAKAN SEMUA ----------
async function runAll() {
  const K = 'central', say_ = t => addMsg(K, 'sys', t);
  let tasks; try { const d = await call(CFG.tasksPath); tasks = d.tasks || d; S.tasks = tasks; } catch (e) { say_('⚠️ Gagal mengambil tugas: ' + e.message); return; }
  const todo = tasks.filter(t => ['pending', 'queued', 'backlog', 'open', 'todo'].includes(t.status) && !S.claimed.has(t.id));
  if (!todo.length) { say_('Tidak ada tugas yang belum selesai.'); return; }
  say_(`Ditemukan ${todo.length} tugas. Membagikan ke tim…`);
  const jobs = [];
  for (const t of todo) {
    if (t.sensitive && !t.approved) { say_(`⏸ "${t.title || t.id}" menunggu persetujuan CEO (tidak dilewati).`); continue; }
    const words = ((t.title || '') + ' ' + (t.description || '')).toLowerCase(); let emp = S.chars.find(c => c.id && c.id === (t.assignee || t.employee_id));
    if (!emp) { const k = Object.keys(DIV).find(k => DIV[k].some(w => words.includes(w))) || 'collab'; emp = S.chars.find(c => c.room === k && c.id) || S.chars.find(c => c.id); }
    if (!emp) { say_(`⚠️ Tidak ada karyawan terhubung untuk "${t.title || t.id}".`); continue; }
    S.claimed.add(t.id); say(emp, 'Siap, kukerjakan!', 4); if (S.mode === 'normal') go(emp, emp.seat[0], emp.seat[1], 'work');
    jobs.push(call(CFG.runPath, { method: 'POST', body: JSON.stringify({ taskId: t.id, employeeId: emp.id }) }).then(r => say_(`✅ ${emp.name}: ${t.title || t.id} — ${r.result || r.message || 'selesai'}`)).catch(e => { S.claimed.delete(t.id); say_(`❌ ${emp.name}: ${t.title || t.id} gagal (${e.message})`); }));
  }
  await Promise.allSettled(jobs); lg('KERJAKAN SEMUA selesai'); poll();
}

// ---------- input ----------
cv.addEventListener('pointerup', e => {
  if (S.openKey) return; const rc = cv.getBoundingClientRect(), px = (e.clientX - rc.left) * W / rc.width, py = (e.clientY - rc.top) * H / rc.height;
  const ch = S.chars.filter(c => c._p && Math.hypot(px - c._p[0], py - (c._p[1] + 12)) < 20).sort((a, b) => b.y + b.x - a.y - a.x)[0];
  if (ch) { S.sel = ch; return openChar(ch); }
  const a = (px - OX) / (TW / 2), b = (py - OY) / (TH / 2), x = (a + b) / 2, y = (b - a) / 2;
  const r = R.find(r => x >= r.x && x < r.x + 3 && y >= r.y && y < r.y + 3); if (r) openRoom(r);
});
$('#btnChat').onclick = openCentral; $('#btnInfo').onclick = openInfo; $('#mClose').onclick = closeModal;
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

// ---------- loop ----------
const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || matchMedia('(prefers-reduced-motion:reduce)').matches, minDt = lowEnd ? 33 : 16;
let last = 0;
function loop(t) { requestAnimationFrame(loop); if (document.hidden || t - last < minDt) return; const dt = Math.min((t - last) / 1000, .1); last = t; now = t; update(dt); render(); }
if (!ctx) document.body.textContent = 'Browser tidak mendukung Canvas.';
else bootPreview().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend','<p style="position:fixed;z-index:9999;bottom:12px;left:12px;background:#fff;padding:12px;border-radius:10px;color:#900">Preview gagal dimulai: '+String(e.message).replace(/[&<>]/g,'')+'</p>'); });
