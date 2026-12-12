/* Kantor AL-STORE — halaman admin (3D + panel). Data nyata dari tabel office_* lewat Supabase (RLS: admin saja). */
(function () {
"use strict";

var SUPABASE_URL = "https://oktbpyuyveqegukfeydy.supabase.co";
var SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4"; // kunci publik (anon) yang sama dengan yang dipakai app.js

/* ---------- util ---------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
function rel(ts) {
  var s = (Date.now() - new Date(ts).getTime()) / 1000;
  if (!isFinite(s)) return "";
  if (s < 60) return "baru saja";
  if (s < 3600) return Math.floor(s / 60) + " mnt lalu";
  if (s < 86400) return Math.floor(s / 3600) + " jam lalu";
  return Math.floor(s / 86400) + " hari lalu";
}
var toastTimer = 0;
function toast(msg, kind) {
  var t = $("#toast"); if (!t) return;
  t.textContent = msg; t.className = "show" + (kind ? " " + kind : "");
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ""; }, kind === "err" || kind === "warn" ? 6000 : 3000);
}
function safeUrl(u) { try { var x = new URL(String(u)); return x.protocol === "https:" ? x.href : null; } catch (e) { return null; } }
function initials(n) { var p = String(n || "?").trim().split(/\s+/); return (p[0][0] + (p[1] ? p[1][0] : "")).toUpperCase(); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

var ST = {
  kerja: { label: "Kerja", color: "#7c5cff" },
  ngobrol: { label: "Ngobrol", color: "#22b8cf" },
  makan: { label: "Makan", color: "#f59f00" },
  ngopi: { label: "Ngopi", color: "#e8590c" },
  istirahat: { label: "Istirahat", color: "#40c057" },
  main_game: { label: "Main Game", color: "#f06595" },
  jalan: { label: "Jalan", color: "#868e96" }
};
var STATUS_ORDER = ["kerja", "ngobrol", "makan", "ngopi", "istirahat", "main_game", "jalan"];
var TS = { queued: "Antre", working: "Dikerjakan", review: "Ditinjau", done: "Selesai", failed: "Gagal", blocked: "Terhenti", needs_approval: "Butuh persetujuan" };
var PRIO = { rendah: "Rendah", normal: "Normal", tinggi: "Tinggi", urgent: "Urgent" };
var ACTIVE = ["queued", "working", "review", "blocked", "needs_approval", "failed"];
var KIND_REP = { harian: "Harian", mingguan: "Mingguan", qc: "QC", insiden: "Insiden", tugas: "Tugas" };
var KIND_AP = { migrasi_sql: "Migrasi SQL", merge_pr: "Merge PR", sql_berbahaya: "SQL berbahaya", lainnya: "Lainnya" };

/* ---------- state ---------- */
var S = {
  sb: null, divisions: [], agents: [], tasks: [], messages: [], reports: [], approvals: [],
  tab: "kantor", taskFilter: "aktif", channel: "umum", repDiv: "all", forAgent: null,
  unread: {}, live: false, selected: null, noRuntimeNote: false
};
var tables = { office_divisions: "divisions", office_agents: "agents", office_tasks: "tasks", office_messages: "messages", office_reports: "reports", office_approvals: "approvals" };
function divBy(slug) { for (var i = 0; i < S.divisions.length; i++) if (S.divisions[i].slug === slug) return S.divisions[i]; return null; }
function agentBy(id) { for (var i = 0; i < S.agents.length; i++) if (S.agents[i].id === id) return S.agents[i]; return null; }
function agentBySlug(s) { for (var i = 0; i < S.agents.length; i++) if (S.agents[i].slug === s) return S.agents[i]; return null; }

/* ---------- gate & boot ---------- */
function showGate(title, text) {
  $("#boot").hidden = true; $("#app").hidden = true; $("#gate").hidden = false;
  $("#gate-title").textContent = title; $("#gate-text").textContent = text;
}

async function boot() {
  if (!window.supabase || !window.supabase.createClient) { showGate("Gagal memuat", "Pustaka Supabase tidak termuat. Periksa koneksi lalu muat ulang halaman."); return; }
  S.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  var sess;
  try { sess = (await S.sb.auth.getSession()).data.session; } catch (e) { sess = null; }
  if (!sess) { showGate("Khusus admin", "Masuk dulu sebagai admin di halaman utama AL-STORE, lalu buka halaman ini lagi."); return; }
  var prof;
  try { prof = (await S.sb.from("profiles").select("role").eq("id", sess.user.id).maybeSingle()).data; } catch (e) { prof = null; }
  if (!prof || prof.role !== "admin") { showGate("Khusus admin", "Akun ini bukan admin AL-STORE, jadi kantor tidak bisa dibuka."); return; }
  $("#boot").hidden = true; $("#app").hidden = false;
  bindUI();
  initScene();
  await loadAll();
  subscribe();
  setInterval(function () { if (!document.hidden) loadAll(true); }, 30000);
}

async function loadAll(quiet) {
  var sb = S.sb;
  var res = await Promise.all([
    sb.from("office_divisions").select("*").order("sort", { ascending: true }),
    sb.from("office_agents").select("*").order("created_at", { ascending: true }),
    sb.from("office_tasks").select("*").order("created_at", { ascending: false }).limit(100),
    sb.from("office_messages").select("*").order("created_at", { ascending: false }).limit(300),
    sb.from("office_reports").select("*").order("created_at", { ascending: false }).limit(60),
    sb.from("office_approvals").select("*").order("created_at", { ascending: false }).limit(60)
  ]);
  var err = res.filter(function (r) { return r.error; })[0];
  if (err) {
    if (!quiet) toast("Gagal memuat data kantor: " + (err.error.message || "tidak diketahui"), "err");
    if (err.error.code === "42501" || /permission|denied|row-level/i.test(err.error.message || "")) showGate("Khusus admin", "Database menolak akses. Pastikan login dengan akun admin.");
    return;
  }
  S.divisions = res[0].data || []; S.agents = res[1].data || []; S.tasks = res[2].data || [];
  S.messages = (res[3].data || []).slice().reverse(); S.reports = res[4].data || []; S.approvals = res[5].data || [];
  renderAll();
}

function subscribe() {
  var ch = S.sb.channel("office-live");
  Object.keys(tables).forEach(function (t) {
    ch.on("postgres_changes", { event: "*", schema: "public", table: t }, function (p) { onChange(tables[t], p); });
  });
  ch.subscribe(function (status) { S.live = status === "SUBSCRIBED"; $("#conn").className = "conn" + (S.live ? "" : " off"); $("#conn").title = S.live ? "Realtime tersambung" : "Realtime belum tersambung (data diperbarui tiap 30 detik)"; });
}

function onChange(key, p) {
  var arr = S[key], row = p.new && p.new.id ? p.new : null, old = p.old || {};
  if (p.eventType === "DELETE") { S[key] = arr.filter(function (x) { return x.id !== old.id; }); }
  else if (row) {
    var i = -1; for (var k = 0; k < arr.length; k++) if (arr[k].id === row.id || (key === "divisions" && arr[k].slug === row.slug)) { i = k; break; }
    if (i >= 0) arr[i] = Object.assign({}, arr[i], row); else arr.push(row);
    if (key === "tasks") arr.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    if (key === "reports" || key === "approvals") arr.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    if (key === "messages") {
      arr.sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
      if (p.eventType === "INSERT" && row.sender_type !== "owner" && !(S.tab === "inbox" && S.channel === row.channel)) { S.unread[row.channel] = (S.unread[row.channel] || 0) + 1; }
    }
  }
  if (key === "divisions") { S.divisions.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }); }
  renderAll(key);
}

function renderAll(only) {
  var k = only || "all", a = k === "all";
  if (a || k === "agents" || k === "divisions") { renderStatusbar(); renderCount(); syncWorld(); renderAgentCard(); fillDivSelect(); }
  if (a || k === "tasks" || k === "agents") { renderTasks(); renderAgentCard(); }
  if (a || k === "messages" || k === "agents" || k === "divisions") { renderChannels(); renderThread(); }
  if (a || k === "reports" || k === "divisions") renderReports();
  if (a || k === "approvals" || k === "agents") renderApprovals();
  renderBadges();
}

/* ---------- panel UI ---------- */
function bindUI() {
  $$("#tabs button").forEach(function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); }); });
  $$("#t-seg button").forEach(function (b) { b.addEventListener("click", function () { S.taskFilter = b.getAttribute("data-f"); $$("#t-seg button").forEach(function (x) { x.classList.toggle("on", x === b); }); renderTasks(); }); });
  $("#t-send").addEventListener("click", submitTask);
  $("#ib-form").addEventListener("submit", function (e) { e.preventDefault(); sendMessage(); });
  $("#r-ask").addEventListener("click", askReport);
  $("#t-div").addEventListener("change", function () { if (S.forAgent) { var a = agentBy(S.forAgent); if (a && a.division_slug !== $("#t-div").value) setForAgent(null); } });
}

function setTab(t) {
  S.tab = t;
  $$("#tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); });
  ["tugas", "inbox", "laporan", "setuju"].forEach(function (p) { $("#p-" + p).hidden = (p !== t); });
  if (t !== "kantor") closeAgentCard();
  if (t === "inbox") { S.unread[S.channel] = 0; renderChannels(); renderThread(); renderBadges(); }
  if (t === "kantor") resize();
}

function renderBadges() {
  var act = S.tasks.filter(function (t) { return t.status === "queued" || t.status === "working" || t.status === "review" || t.status === "needs_approval"; }).length;
  var un = 0; Object.keys(S.unread).forEach(function (k) { un += S.unread[k] || 0; });
  var ap = S.approvals.filter(function (x) { return x.status === "pending"; }).length;
  [["b-tugas", act], ["b-inbox", un], ["b-setuju", ap]].forEach(function (p) { var e = $("#" + p[0]); e.hidden = !p[1]; e.textContent = p[1] > 99 ? "99+" : p[1]; });
}

function renderCount() { $("#count").textContent = S.agents.length + " karyawan"; $("#empty-office").hidden = S.agents.length > 0 || !S.divisions.length && false; if (!S.agents.length) $("#empty-office").hidden = false; }

function renderStatusbar() {
  var bar = $("#statusbar"); clear(bar);
  var cnt = {}; S.agents.forEach(function (a) { cnt[a.status] = (cnt[a.status] || 0) + 1; });
  STATUS_ORDER.forEach(function (k) {
    var s = h("span"); var d = h("i"); d.style.background = ST[k].color; s.appendChild(d); s.appendChild(document.createTextNode(ST[k].label + " " + (cnt[k] || 0))); bar.appendChild(s);
  });
}

function fillDivSelect() {
  var sel = $("#t-div"); var cur = sel.value; clear(sel);
  var o = h("option", null, "Direktur yang atur"); o.value = "direksi"; sel.appendChild(o);
  S.divisions.forEach(function (d) { if (d.slug === "direksi") return; var op = h("option", null, d.name); op.value = d.slug; sel.appendChild(op); });
  if (cur && $$("option", sel).some(function (x) { return x.value === cur; })) sel.value = cur;
}

function setForAgent(id) {
  S.forAgent = id; var chip = $("#for-chip"); clear(chip);
  var a = id ? agentBy(id) : null;
  if (!a) { chip.hidden = true; return; }
  chip.hidden = false; chip.appendChild(h("span", null, "Untuk: " + a.name + " · " + a.role_title));
  var x = h("button", null, "×"); x.type = "button"; x.setAttribute("aria-label", "Batal pilih agen"); x.addEventListener("click", function () { setForAgent(null); }); chip.appendChild(x);
  $("#t-div").value = a.division_slug;
}

/* ----- runtime function ----- */
async function callRuntime(body) {
  var sess = (await S.sb.auth.getSession()).data.session;
  if (!sess) throw new Error("Sesi login habis. Masuk lagi di halaman utama.");
  var r;
  try {
    r = await fetch(SUPABASE_URL + "/functions/v1/office-runtime", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + sess.access_token, "apikey": SUPABASE_KEY }, body: JSON.stringify(body) });
  } catch (e) { throw new Error("Tidak bisa menghubungi runtime kantor (jaringan)."); }
  var j = null; try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok) {
    if (r.status === 404) throw new Error("Runtime kantor (office-runtime) belum terpasang di server.");
    if (r.status === 401 || r.status === 403) throw new Error("Runtime menolak akses (" + r.status + "). Login ulang sebagai admin.");
    throw new Error((j && (j.error || j.message)) || ("Runtime error HTTP " + r.status));
  }
  return j || {};
}

/* ----- tugas ----- */
async function submitTask() {
  var title = $("#t-title").value.trim();
  if (!title) { toast("Tulis dulu tugasnya, Bos.", "warn"); $("#t-title").focus(); return; }
  var btn = $("#t-send"); btn.disabled = true; btn.textContent = "Mengirim…";
  try {
    var row = { title: title.slice(0, 200), description: title.length > 200 ? title : null, division_slug: $("#t-div").value || "direksi", priority: $("#t-prio").value, deadline_text: $("#t-dead").value.trim() || null, created_by: "owner" };
    if (S.forAgent) row.assigned_agent_id = S.forAgent;
    var ins = await S.sb.from("office_tasks").insert(row).select().single();
    if (ins.error) throw new Error(ins.error.message);
    var t = ins.data; if (!S.tasks.some(function (x) { return x.id === t.id; })) { S.tasks.unshift(t); renderTasks(); renderBadges(); }
    $("#t-title").value = ""; $("#t-dead").value = ""; setForAgent(null);
    try { await callRuntime({ action: (row.division_slug === "direksi" && !row.assigned_agent_id) ? "delegate" : "run_task", task_id: t.id }); toast("Tugas dikirim ke agen. Pantau di daftar tugas."); }
    catch (e2) { toast("Tugas tersimpan, tapi belum jalan: " + e2.message, "warn"); }
  } catch (e) { toast("Gagal menyimpan tugas: " + e.message, "err"); }
  btn.disabled = false; btn.textContent = "Kirim tugas";
}

async function retryTask(t, btn) {
  btn.disabled = true;
  try { await callRuntime({ action: "run_task", task_id: t.id }); toast("Tugas dijalankan ulang."); }
  catch (e) { toast(e.message, "warn"); }
  btn.disabled = false;
}

function resultText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  if (r.summary) return String(r.summary);
  if (r.text) return String(r.text);
  if (r.message) return String(r.message);
  if (typeof r === "object" && Object.keys(r).length) { try { return JSON.stringify(r).slice(0, 400); } catch (e) { return ""; } }
  return "";
}

function renderTasks() {
  var list = $("#t-list"); clear(list);
  var f = S.taskFilter;
  var rows = S.tasks.filter(function (t) { return f === "semua" ? true : f === "selesai" ? t.status === "done" : ACTIVE.indexOf(t.status) >= 0; });
  if (!rows.length) {
    var e = h("div", "empty"); e.appendChild(h("b", null, f === "selesai" ? "Belum ada tugas selesai" : "Belum ada tugas")); e.appendChild(h("div", null, "Tulis tugas pertama di form di atas."));
    list.appendChild(e); return;
  }
  rows.forEach(function (t) {
    var c = h("div", "tk"), top = h("div", "tk-top");
    top.appendChild(h("span", "chip s-" + t.status, TS[t.status] || t.status));
    if (t.priority && t.priority !== "normal") top.appendChild(h("span", "chip p-" + t.priority, PRIO[t.priority] || t.priority));
    top.appendChild(h("span", "when", rel(t.created_at)));
    c.appendChild(top);
    c.appendChild(h("div", "tk-title", t.title));
    var ag = t.assigned_agent_id ? agentBy(t.assigned_agent_id) : null, dv = t.division_slug ? divBy(t.division_slug) : null;
    var meta = []; if (ag) meta.push(ag.name + " · " + ag.role_title); else if (dv) meta.push(dv.name + " (belum ada penanggung jawab)");
    if (t.deadline_text) meta.push("Deadline: " + t.deadline_text);
    if (t.created_by && t.created_by !== "owner") meta.push("Dibuat: " + t.created_by);
    if (meta.length) c.appendChild(h("div", "tk-meta", meta.join(" · ")));
    if (t.status === "working" || t.status === "review") { var pr = h("div", "prog"), bar = h("div"); bar.style.width = clamp(Number(t.progress) || 0, 3, 100) + "%"; pr.appendChild(bar); c.appendChild(pr); }
    var rt = resultText(t.result);
    if (t.error) c.appendChild(h("div", "tk-res err", t.error));
    else if (rt) c.appendChild(h("div", "tk-res", rt.slice(0, 600)));
    if (t.status === "queued" || t.status === "failed") {
      var b = h("button", "btn small", t.status === "failed" ? "Coba lagi" : "Jalankan sekarang"); b.type = "button"; b.addEventListener("click", function () { retryTask(t, b); }); c.appendChild(b);
    }
    list.appendChild(c);
  });
}

/* ----- inbox ----- */
function channelList() {
  var out = [{ key: "umum", label: "#umum", sub: "Obrolan seluruh tim" }];
  S.divisions.forEach(function (d) { out.push({ key: d.slug, label: "#" + d.slug, sub: d.name }); });
  var known = {}; out.forEach(function (c) { known[c.key] = 1; });
  S.agents.forEach(function (a) { var k = "dm:" + a.slug; known[k] = 1; });
  S.messages.forEach(function (m) { if (!known[m.channel]) { known[m.channel] = 1; out.push({ key: m.channel, label: "#" + m.channel, sub: "Channel" }); } });
  return out;
}
function renderChannels() {
  var box = $("#ib-chans"); clear(box);
  channelList().forEach(function (c) { box.appendChild(chanChip(c.key, c.label)); });
  if (S.agents.length) { var sp = h("button", "sep", "DM"); sp.type = "button"; box.appendChild(sp); }
  S.agents.forEach(function (a) { box.appendChild(chanChip("dm:" + a.slug, a.name.split(" ")[0])); });
}
function chanChip(key, label) {
  var b = h("button", S.channel === key ? "on" : "", label); b.type = "button";
  var n = S.unread[key] || 0; if (n && !(S.tab === "inbox" && S.channel === key)) b.appendChild(h("span", "nb", n));
  b.addEventListener("click", function () { S.channel = key; S.unread[key] = 0; renderChannels(); renderThread(); renderBadges(); });
  return b;
}
function chanTitle(key) {
  if (key.indexOf("dm:") === 0) { var a = agentBySlug(key.slice(3)); return a ? "DM · " + a.name + " (" + a.role_title + ")" : "DM"; }
  if (key === "umum") return "#umum · Obrolan seluruh tim";
  var d = divBy(key); return d ? "#" + key + " · " + d.name : "#" + key;
}
function renderThread() {
  $("#ib-head").textContent = chanTitle(S.channel);
  var th = $("#ib-thread"); var stick = th.scrollHeight - th.scrollTop - th.clientHeight < 80; clear(th);
  var rows = S.messages.filter(function (m) { return m.channel === S.channel; });
  if (!rows.length) { th.appendChild(h("div", "empty", "Belum ada pesan di channel ini.")); return; }
  rows.forEach(function (m) {
    var w = h("div", "msg" + (m.sender_type === "owner" ? " me" : m.sender_type === "system" ? " sys" : ""));
    var a = m.sender_agent_id ? agentBy(m.sender_agent_id) : null;
    var who = m.sender_type === "owner" ? "Kamu" : m.sender_type === "system" ? "Sistem" : a ? a.name + " · " + a.role_title : "Agen";
    w.appendChild(h("div", "who", who + " · " + rel(m.created_at)));
    w.appendChild(h("div", "bub", m.body));
    th.appendChild(w);
  });
  if (stick || S.tab === "inbox") th.scrollTop = th.scrollHeight;
}
async function sendMessage() {
  var inp = $("#ib-input"), body = inp.value.trim(); if (!body) return;
  var row = { channel: S.channel, sender_type: "owner", body: body.slice(0, 2000) };
  if (S.channel.indexOf("dm:") === 0) { var a = agentBySlug(S.channel.slice(3)); if (a) row.recipient_agent_id = a.id; }
  inp.disabled = true;
  var r = await S.sb.from("office_messages").insert(row).select().single();
  inp.disabled = false;
  if (r.error) { toast("Pesan gagal terkirim: " + r.error.message, "err"); return; }
  inp.value = ""; inp.focus();
  if (!S.messages.some(function (m) { return m.id === r.data.id; })) { S.messages.push(r.data); renderThread(); }
  try { await callRuntime({ action: "owner_message", message_id: r.data.id }); }
  catch (e) { if (!S.noRuntimeNote) { S.noRuntimeNote = true; toast("Pesan tersimpan. Balasan agen belum tersedia: " + e.message, "warn"); } }
}

/* ----- laporan ----- */
async function askReport() {
  var b = $("#r-ask"); b.disabled = true;
  try { await callRuntime({ action: "daily_report" }); toast("Laporan diminta. Akan muncul di sini begitu selesai."); }
  catch (e) { toast("Belum bisa minta laporan: " + e.message, "warn"); }
  b.disabled = false;
}
function renderReports() {
  var chips = $("#r-chips"); clear(chips);
  var all = h("button", S.repDiv === "all" ? "on" : "", "Semua"); all.type = "button"; all.addEventListener("click", function () { S.repDiv = "all"; renderReports(); }); chips.appendChild(all);
  S.divisions.forEach(function (d) { var b = h("button", S.repDiv === d.slug ? "on" : "", d.name); b.type = "button"; b.addEventListener("click", function () { S.repDiv = d.slug; renderReports(); }); chips.appendChild(b); });
  var list = $("#r-list"); clear(list);
  var rows = S.reports.filter(function (r) { return S.repDiv === "all" || r.division_slug === S.repDiv; });
  if (!rows.length) { list.appendChild(h("div", "empty", "Belum ada laporan.")); return; }
  rows.forEach(function (r) {
    var c = h("div", "rp"), top = h("div", "rp-top"), d = r.division_slug ? divBy(r.division_slug) : null;
    top.appendChild(h("span", "chip", KIND_REP[r.kind] || r.kind));
    if (d) { var tag = h("span", "chip"); var dot = h("i", "dot"); dot.style.background = d.color; tag.appendChild(dot); tag.appendChild(document.createTextNode(d.name)); top.appendChild(tag); }
    top.appendChild(h("span", "when", rel(r.created_at)));
    c.appendChild(top); c.appendChild(h("div", "rp-title", r.title)); c.appendChild(h("div", "rp-body", r.body));
    c.addEventListener("click", function () { c.classList.toggle("open"); });
    list.appendChild(c);
  });
}

/* ----- persetujuan ----- */
function renderApprovals() {
  var list = $("#a-list"); clear(list);
  if (!S.approvals.length) { list.appendChild(h("div", "empty", "Tidak ada permintaan persetujuan.")); return; }
  var rows = S.approvals.slice().sort(function (a, b) { return (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || new Date(b.created_at) - new Date(a.created_at); });
  rows.forEach(function (ap) {
    var c = h("div", "ap"), top = h("div", "tk-top"), ag = ap.agent_id ? agentBy(ap.agent_id) : null;
    top.appendChild(h("span", "chip s-review", KIND_AP[ap.kind] || ap.kind));
    var stc = ap.status === "pending" ? "s-queued" : ap.status === "rejected" || ap.status === "failed" ? "s-failed" : "s-done";
    top.appendChild(h("span", "chip " + stc, { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak", applied: "Dijalankan", failed: "Gagal" }[ap.status] || ap.status));
    top.appendChild(h("span", "when", rel(ap.created_at)));
    c.appendChild(top);
    c.appendChild(h("div", "tk-title", ap.title));
    if (ag) c.appendChild(h("div", "tk-meta", "Diajukan oleh " + ag.name + " · " + ag.role_title));
    var p = ap.payload || {};
    if (typeof p.sql === "string") c.appendChild(h("pre", null, p.sql.slice(0, 4000)));
    var u = safeUrl(p.pr_url || p.url); if (u) { var a = h("a", null, u); a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; c.appendChild(a); }
    if (typeof p.description === "string") c.appendChild(h("div", "tk-res", p.description.slice(0, 800)));
    if (typeof p.sql !== "string" && !u && typeof p.description !== "string" && Object.keys(p).length) { var pre = h("pre"); try { pre.textContent = JSON.stringify(p, null, 2).slice(0, 1500); } catch (e) {} c.appendChild(pre); }
    if (ap.status === "pending") {
      var bt = h("div", "ap-btns"), ok = h("button", "btn primary", "Setujui"), no = h("button", "btn danger", "Tolak");
      ok.type = no.type = "button";
      ok.addEventListener("click", function () { decide(ap, "approved"); }); no.addEventListener("click", function () { decide(ap, "rejected"); });
      bt.appendChild(ok); bt.appendChild(no); c.appendChild(bt);
    }
    list.appendChild(c);
  });
}
async function decide(ap, status) {
  if (!window.confirm((status === "approved" ? "Setujui: " : "Tolak: ") + ap.title + "?")) return;
  var r = await S.sb.from("office_approvals").update({ status: status, decided_at: new Date().toISOString() }).eq("id", ap.id).eq("status", "pending").select();
  if (r.error) { toast("Gagal menyimpan keputusan: " + r.error.message, "err"); return; }
  if (!r.data || !r.data.length) { toast("Permintaan ini sudah diputuskan sebelumnya.", "warn"); loadAll(true); return; }
  ap.status = status; ap.decided_at = new Date().toISOString(); renderApprovals(); renderBadges();
  toast(status === "approved" ? "Disetujui. Runtime akan mengeksekusinya." : "Ditolak.");
}

/* ----- kartu agen ----- */
function closeAgentCard() { S.selected = null; $("#agentcard").hidden = true; setRing(null); }
function renderAgentCard() {
  var box = $("#agentcard"); if (!S.selected) { box.hidden = true; return; }
  var a = agentBy(S.selected); if (!a) { closeAgentCard(); return; }
  box.hidden = false; clear(box);
  var d = divBy(a.division_slug), top = h("div", "ac-top"), av = h("div", "ac-av", initials(a.name)); av.style.background = a.shirt || "#6c5ce7";
  var nm = h("div"); nm.appendChild(h("div", "ac-name", a.name)); nm.appendChild(h("div", "ac-role", a.role_title + (d ? " · " + d.name : "")));
  var x = h("button", "ac-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Tutup"); x.addEventListener("click", closeAgentCard);
  top.appendChild(av); top.appendChild(nm); top.appendChild(x); box.appendChild(top);
  var row = h("div", "ac-row"), st = ST[a.status] || ST.istirahat, chip = h("span", "chip"), dot = h("i", "dot"); dot.style.background = st.color;
  chip.appendChild(dot); chip.appendChild(document.createTextNode(st.label)); row.appendChild(chip);
  if (!a.is_enabled) row.appendChild(h("span", "chip s-blocked", "Nonaktif"));
  if (a.model) row.appendChild(h("span", "chip", a.model));
  box.appendChild(row);
  var cur = S.tasks.filter(function (t) { return t.assigned_agent_id === a.id && (t.status === "working" || t.status === "review" || t.status === "queued"); })[0];
  var tk = h("div", "ac-task"); tk.appendChild(h("small", null, "Sedang mengerjakan"));
  tk.appendChild(document.createTextNode(cur ? cur.title : (a.status_note || "Tidak ada tugas aktif"))); box.appendChild(tk);
  if (cur && cur.status !== "queued") { var pb = h("div", "ac-bar"), pf = h("div"); pf.style.width = clamp(Number(cur.progress) || 0, 3, 100) + "%"; pb.appendChild(pf); box.appendChild(pb); }
  var bud = Number(a.daily_token_budget) || 0;
  if (bud) box.appendChild(h("div", "tk-meta", "Token hari ini: " + (a.tokens_today || 0).toLocaleString("id-ID") + " / " + bud.toLocaleString("id-ID")));
  var bt = h("div", "ac-btns"), give = h("button", "btn primary", "Kasih tugas"), chat = h("button", "btn", "Chat");
  give.type = chat.type = "button";
  give.addEventListener("click", function () { var id = a.id; setTab("tugas"); setForAgent(id); $("#t-title").focus(); });
  chat.addEventListener("click", function () { S.channel = "dm:" + a.slug; S.unread[S.channel] = 0; setTab("inbox"); });
  bt.appendChild(give); bt.appendChild(chat); box.appendChild(bt);
}

/* =====================================================================
   3D — Three.js (kamera ortografis isometrik, geometri primitif buatan sendiri)
   ===================================================================== */
var T = window.THREE;
var R = { ok: false, renderer: null, scene: null, cam: null, world: null, crowd: null, ring: null, L: null, avatars: {}, hits: [], sig: "",
  target: null, zoom: 1, fit: 1, minZ: 0.5, maxZ: 4, last: 0, geo: {}, mats: {}, tex: {} };
var FRUS = 30, ISO_DIR = null;

function mat(c, o) { var k = c + (o ? JSON.stringify(o) : ""); if (!R.mats[k]) R.mats[k] = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); return R.mats[k]; }
function geoBox(w, hh, d) { var k = w + "," + hh + "," + d; return R.geo[k] || (R.geo[k] = new T.BoxGeometry(w, hh, d)); }
function box(p, w, hh, d, c, x, y, z, o) { var m = new T.Mesh(geoBox(w, hh, d), mat(c, o)); m.position.set(x, y, z); p.add(m); return m; }
function mix(hex, t, toward) { var c = new T.Color(hex); c.lerp(new T.Color(toward || "#ffffff"), t); return c.getHex(); }

function initScene() {
  if (!T) { $("#stage").appendChild(Object.assign(h("div", "empty", "3D tidak termuat. Panel tetap bisa dipakai."), { style: "position:absolute;inset:40% 0 auto" })); return; }
  try {
    R.renderer = new T.WebGLRenderer({ canvas: $("#cv"), antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { $("#stage").appendChild(Object.assign(h("div", "empty", "Perangkat/peramban tidak mendukung 3D. Panel tetap bisa dipakai."), { style: "position:absolute;inset:40% 0 auto" })); return; }
  R.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.renderer.setClearColor(0x000000, 0);
  R.scene = new T.Scene();
  R.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  ISO_DIR = new T.Vector3(1, 0.95, 1).normalize().multiplyScalar(180);
  R.target = new T.Vector3(0, 0, 12);
  R.hemi = new T.HemisphereLight(0xeaf6ff, 0x8d7f66, 0.82); R.scene.add(R.hemi);
  R.kaca = new T.MeshBasicMaterial({ color: 0x9cc3ff }); R.lampMat = new T.MeshBasicMaterial({ color: 0x8d8d85 }); R.pijar = new T.MeshBasicMaterial({ color: 0xffd873, transparent: true, opacity: 0, depthWrite: false });
  R.halo = new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false });
  var sun = new T.DirectionalLight(0xfff0c8, 0.72); R.scene.add(sun); R.scene.add(sun.target); R.sun = sun;
  R.renderer.shadowMap.enabled = true; R.renderer.shadowMap.type = T.PCFSoftShadowMap;
  R.renderer.shadowMap.autoUpdate = false; // hanya dihitung saat kantor dibangun, hemat baterai HP
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  R.world = new T.Group(); R.crowd = new T.Group(); R.scene.add(R.world); R.scene.add(R.crowd);
  var ring = new T.Mesh(new T.RingGeometry(0.55, 0.72, 28), new T.MeshBasicMaterial({ color: 0xa79bff, side: T.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; ring.visible = false; R.scene.add(ring); R.ring = ring;
  R.ok = true; R.view = 2;
  bindInput();
  if (window.ResizeObserver) new ResizeObserver(resize).observe($("#stage")); else window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () { R.last = 0; });
  $("#cv").addEventListener("webglcontextlost", function (e) { e.preventDefault(); toast("Tampilan 3D terhenti (memori grafis penuh). Muat ulang halaman.", "warn"); });
  requestAnimationFrame(loop);
  setInterval(function () { if (S.agents.length) syncWorld(); }, 20000);
  setInterval(function () { if (!R.L || document.hidden) return; updateSky(); var f = fase(jamNow().jam); if (f !== R.faseKini) { R.faseKini = f; R.renderer.shadowMap.needsUpdate = true; if (S.agents.length) syncWorld(); } }, 1000);
}

/* ---------- layout & dunia ---------- */
var FH = 3.4; // tinggi tiap lantai: 0 = dapur & gudang, 1 = santai, 2 = kantor
function liftPos(L, f) { return { x: 0, z: L.pz0 + 2.2, zone: "pantry", f: f }; }
function computeLayout() {
  var divs = S.divisions, rows = Math.max(1, Math.ceil(divs.length / 2));
  var L = { rooms: {}, rows: rows, order: [] };
  divs.forEach(function (d, i) {
    var col = i % 2, row = Math.floor(i / 2), cx = col ? 5 : -5, cz = row * 8;
    var members = S.agents.filter(function (a) { return a.division_slug === d.slug; });
    var n = Math.min(6, Math.max(2, members.length)), desks = [];
    var rowA = n <= 3 ? n : 3, rowB = n - rowA;
    for (var k = 0; k < rowA; k++) desks.push({ x: cx + (k - (rowA - 1) / 2) * 3, z: cz - 2.5 });
    for (var j = 0; j < rowB; j++) desks.push({ x: cx + (j - (rowB - 1) / 2) * 3, z: cz + 0.3 });
    L.rooms[d.slug] = { slug: d.slug, div: d, col: col, cx: cx, cz: cz, desks: desks, doorIn: { x: col ? 1.7 : -1.7, z: cz }, corr: { x: 0, z: cz } };
    L.order.push(d.slug);
  });
  var lastCz = (rows - 1) * 8; L.pz0 = lastCz + 4.5; L.pcz = L.pz0 + 3.5; L.entry = { x: 0, z: L.pz0 + 1 };
  L.minX = -10; L.maxX = 24; L.minZ = -4; L.maxZ = L.pz0 + 7.5;
  L.spots = pantrySpots(L);
  var lantai = { ngopi: 0, makan: 0, istirahat: 1, main_game: 1 };
  Object.keys(lantai).forEach(function (k) { L.spots[k].forEach(function (p) { p.f = lantai[k]; }); });
  extraSpots(L);
  L.out = { minX: -80, maxX: 67, minZ: -38, maxZ: L.maxZ + 46 };
  L.lihat = { minX: -34, maxX: 39, minZ: -28, maxZ: L.maxZ + 4 }; // luas halaman luar
  return L;
}
function pantrySpots(L) {
  var z0 = L.pz0, P = Math.PI;
  var s = { ngopi: [], makan: [], istirahat: [], main_game: [] };
  [-7.5, -6.5, -5.5, -4.5].forEach(function (x) { s.ngopi.push({ x: x, z: z0 + 2.0, rot: 0, sit: false }); });
  [[-2.5, z0 + 3.8], [2.8, z0 + 4.6]].forEach(function (t) {
    s.makan.push({ x: t[0] - 1.35, z: t[1], rot: -P / 2, sit: true }, { x: t[0] + 1.35, z: t[1], rot: P / 2, sit: true }, { x: t[0], z: t[1] - 1.35, rot: P, sit: true }, { x: t[0], z: t[1] + 1.35, rot: 0, sit: true });
  });
  [5.2, 6.4, 7.6].forEach(function (x) { s.istirahat.push({ x: x, z: z0 + 1.55, rot: P, sit: true }); });
  s.istirahat.push({ x: 8.3, z: z0 + 5.6, rot: P / 2, sit: true, sy: 0.42 });
  [[-7.2, z0 + 5.3], [-7.2, z0 + 6.4]].forEach(function (p) { s.main_game.push({ x: p[0], z: p[1], rot: P / 2, sit: true, sy: 0.42 }); });
  s.main_game.push({ x: -5.7, z: z0 + 5.85, rot: P / 2, sit: true, sy: 0.42 });
  return s;
}

function disposeGroup(g) { while (g.children.length) { var c = g.children[0]; g.remove(c); disposeGroup(c); if (c.material && c.material.map) c.material.map.dispose(); if (c.material && c.userData.ownMat) c.material.dispose(); } }

function textSprite(lines, opt) {
  opt = opt || {};
  var c = document.createElement("canvas"), g = c.getContext("2d"), W = opt.w || 320, H = opt.h || 72;
  c.width = W; c.height = H;
  g.clearRect(0, 0, W, H);
  var r = H / 2 - 4; g.beginPath(); g.moveTo(r + 4, 4); g.arcTo(W - 4, 4, W - 4, H - 4, r); g.arcTo(W - 4, H - 4, 4, H - 4, r); g.arcTo(4, H - 4, 4, 4, r); g.arcTo(4, 4, W - 4, 4, r); g.closePath();
  g.fillStyle = opt.bg || "rgba(18,16,44,.94)"; g.fill(); g.lineWidth = 4; g.strokeStyle = opt.stroke || "#6c5ce7"; g.stroke();
  var tx = W / 2;
  if (opt.dot) { g.beginPath(); g.arc(30, H / 2, 9, 0, 7); g.fillStyle = opt.dot; g.fill(); tx = W / 2 + 14; }
  g.fillStyle = opt.fg || "#fff"; g.font = "700 " + (opt.fs || 30) + "px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  var t = String(lines); var maxW = W - (opt.dot ? 80 : 40); while (g.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2);
  if (t !== String(lines)) t += "…";
  g.fillText(t, tx, H / 2 + 1);
  var tex = new T.CanvasTexture(c); tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
  var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sp.material.depthTest = !!R.play; sp.renderOrder = 10; sp.scale.set((opt.sw || 1.9), (opt.sw || 1.9) * H / W, 1); sp.userData.ownMat = true;
  return sp;
}

function makeDesk(parent, x, z, accent, wood) {
  var g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
  var topC = wood ? 0x9a6a46 : 0xf2f0fa;
  box(g, 1.9, 0.09, 0.95, topC, 0, 0.78, 0);
  [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]].forEach(function (p) { box(g, 0.07, 0.74, 0.07, 0x4b4870, p[0], 0.37, p[1]); });
  box(g, 0.12, 0.16, 0.12, 0x2a2850, 0, 0.9, -0.2);
  [-0.42, 0.42].forEach(function (mx) {
    box(g, 0.78, 0.5, 0.05, 0x15142e, mx, 1.22, -0.22);
    var sc = box(g, 0.7, 0.42, 0.02, mix(accent, 0.35), mx, 1.22, -0.19); (g.userData.screens = g.userData.screens || []).push(sc);
  });
  box(g, 0.6, 0.03, 0.22, 0x2a2850, 0, 0.84, 0.18);
  var ch = new T.Group(); ch.position.set(0, 0, 1.0); g.add(ch);
  box(ch, 0.62, 0.1, 0.6, 0x2b2a52, 0, 0.46, 0); box(ch, 0.62, 0.65, 0.09, 0x2b2a52, 0, 0.82, 0.3); box(ch, 0.08, 0.4, 0.08, 0x1c1b38, 0, 0.22, 0);
  return g;
}
function plant(parent, x, z, s) {
  s = s || 1; var g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
  box(g, 0.45 * s, 0.4 * s, 0.45 * s, 0xc7bfe6, 0, 0.2 * s, 0);
  var l = new T.Mesh(new T.IcosahedronGeometry(0.42 * s, 0), mat(0x3fae5a)); l.position.y = 0.75 * s; g.add(l);
  var l2 = new T.Mesh(new T.IcosahedronGeometry(0.28 * s, 0), mat(0x58c873)); l2.position.set(0.15 * s, 1.1 * s, 0.05 * s); g.add(l2);
}
function windowsOn(parent, x, z, len, axis, n) {
  for (var i = 0; i < n; i++) {
    var off = (i - (n - 1) / 2) * (len / n);
    if (axis === "x") box(parent, 1.7, 0.95, 0.06, 0x8fb8ff, x + off, 1.45, z + 0.12, {}).material = R.kaca;
    else box(parent, 0.06, 0.95, 1.7, 0x8fb8ff, x + 0.12, 1.45, z + off, {}).material = R.kaca;
  }
}

function buildWorld() {
  var L = R.L = computeLayout(), W = R.world; disposeGroup(W);
  var wallC = 0xdcdaf0, trim = 0x39356f, WH = 2.5;
  // dasar bangunan + koridor
  var cx0 = (L.minX + L.maxX) / 2, cz0 = (L.minZ + L.maxZ) / 2, bw = L.maxX - L.minX, bd = L.maxZ - L.minZ;
  box(W, bw + 0.8, 0.5, bd + 0.8, 0x2d2a68, cx0, -0.37, cz0);
  box(W, bw + 0.8, 0.06, 0.2, 0x7c5cff, cx0, -0.1, L.maxZ + 0.4);
  box(W, 0.2, 0.06, bd + 0.8, 0x7c5cff, L.maxX + 0.4, -0.1, cz0);
  box(W, bw, 0.12, bd, 0xc9c7e0, cx0, -0.06, cz0);
  R.devices = []; R.balls = []; initFx();
  var F = R.floors = [0, 1, 2].map(function (i) { var g = new T.Group(); g.position.y = i * FH; R.world.add(g); return g; });
  W = F[2]; // lantai 3: kantor
  L.order.forEach(function (slug) {
    var r = L.rooms[slug], col = r.div.color || "#7c5cff", rw = 9, rd = 7;
    box(W, rw, 0.12, rd, mix(col, 0.82), r.cx, 0.0, r.cz);
    box(W, 7.6, 0.03, 5.7, mix(col, 0.08, "#222222"), r.cx, 0.075, r.cz - 0.2);
    // dinding belakang (utara) + barat
    box(W, rw, WH, 0.2, wallC, r.cx, WH / 2, r.cz - rd / 2 + 0.1); box(W, rw, 0.18, 0.26, trim, r.cx, WH, r.cz - rd / 2 + 0.1);
    windowsOn(W, r.cx, r.cz - rd / 2 + 0.1, 7, "x", 3);
    var wx = r.cx - rw / 2 + 0.1;
    if (!r.col) { box(W, 0.2, WH, rd, wallC, wx, WH / 2, r.cz); box(W, 0.26, 0.18, rd, trim, wx, WH, r.cz); windowsOn(W, wx, r.cz, 5, "z", 2); }
    else { // sisi koridor: dinding dengan pintu di tengah
      var seg = (rd - 1.8) / 2; [-1, 1].forEach(function (s) { box(W, 0.2, WH, seg, wallC, wx, WH / 2, r.cz + s * (1.8 / 2 + seg / 2)); box(W, 0.26, 0.18, seg, trim, wx, WH, r.cz + s * (1.8 / 2 + seg / 2)); });
      box(W, 0.2, 0.5, 1.8, wallC, wx, WH - 0.25, r.cz);
    }
    // dinding kaca rendah di depan (selatan) + timur
    var glass = { transparent: true, opacity: 0.38 };
    box(W, rw, 0.5, 0.08, 0x9d92ff, r.cx, 0.3, r.cz + rd / 2 - 0.05, glass);
    if (r.col) box(W, 0.08, 0.5, rd, 0x9d92ff, r.cx + rw / 2 - 0.05, 0.3, r.cz, glass);
    else { var sg = (rd - 1.8) / 2; [-1, 1].forEach(function (s) { box(W, 0.08, 0.5, sg, 0x9d92ff, r.cx + rw / 2 - 0.05, 0.3, r.cz + s * (0.9 + sg / 2), glass); }); }
    // meja
    r.desks.forEach(function (d, i) { var dg = makeDesk(W, d.x, d.z, hexNum(col), (i + L.order.indexOf(slug)) % 3 === 0); addScreen("pc:" + slug + ":" + i, dg.userData.screens, "pc"); });
    plant(W, r.cx + (r.col ? 3.9 : -3.9), r.cz - 2.9, 1); plant(W, r.cx + (r.col ? 3.9 : -3.9), r.cz + 3.0, 0.85);
    var tag = textSprite(r.div.name, { w: 360, h: 72, stroke: col, dot: col, fs: 30, sw: 2.6 }); tag.position.set(r.cx - (r.col ? 1.8 : 1.3), 3.1, r.cz - rd / 2 + 0.4); W.add(tag);
  });
  buildLobby(W, L, wallC, trim, WH);
  buildKitchen(F[0], L, wallC, trim, WH);
  buildLounge(F[1], L, wallC, trim, WH);
  buildWing(F[0], F[1], F[2], L);
  F.forEach(function (g, i) { liftDoor(g, L); if (i) slab(g, L); if (i < 2) shell(g, L, wallC, trim); });
  W = R.world;
  buildOutdoor(W, L);
  buildFood(F[0], L);
  applySun(L);
  buildLife(R.world, L);
  setFloor(R.view);
  buildCeiling(L);
  jamBar(); updateSky();
  // petakan kursi/slot
  R.hits = [];
}
function hexNum(s) { return new T.Color(s).getHex(); }

function zoneWall(W, z0, wallC, trim, WH) {
  [[-5.1, 8.8], [5.1, 8.8]].forEach(function (s) { box(W, s[1], WH, 0.2, wallC, s[0], WH / 2, z0 + 0.1); box(W, s[1], 0.18, 0.26, trim, s[0], WH, z0 + 0.1); });
}
function sign(W, text, color, x, z, w) { var t = textSprite(text, { w: w || 380, h: 72, stroke: color, dot: color, sw: 2.8 }); t.position.set(x, 3.0, z); W.add(t); }
function slab(g, L) { var cz = (L.minZ + L.maxZ) / 2, bd = L.maxZ - L.minZ, cx = (L.minX + L.maxX) / 2, bw = L.maxX - L.minX; box(g, bw + 0.8, 0.3, bd + 0.8, 0x39356f, cx, -0.27, cz); box(g, bw, 0.12, bd, 0xc9c7e0, cx, -0.07, cz); }
// dinding luar lantai 1 & 2 (belakang + barat penuh, depan + timur rendah supaya isi terlihat)
function shell(g, L, wallC, trim) {
  var cz = (L.minZ + L.maxZ) / 2, bd = L.maxZ - L.minZ, hh = FH - 0.42, glass = { transparent: true, opacity: 0.38 };
  var cx = (L.minX + L.maxX) / 2, bw = L.maxX - L.minX, E = L.maxX;
  box(g, bw, hh, 0.2, wallC, cx, hh / 2, L.minZ + 0.1); windowsOn(g, cx, L.minZ + 0.1, bw - 2, "x", 10);
  box(g, 0.2, hh, bd, wallC, -9.9, hh / 2, cz); windowsOn(g, -9.9, cz, bd - 2, "z", 10);
  box(g, bw, 0.5, 0.08, 0x9d92ff, cx, 0.3, L.maxZ - 0.05, glass); box(g, 0.08, 0.5, bd, 0x9d92ff, E - 0.05, 0.3, cz, glass);
  [L.minZ + 0.2, cz, L.maxZ - 0.2].forEach(function (z) { box(g, 0.35, FH - 0.3, 0.35, trim, E - 0.2, (FH - 0.3) / 2, z); });
  box(g, 0.35, FH - 0.3, 0.35, trim, -9.8, (FH - 0.3) / 2, L.maxZ - 0.2);
}
function liftDoor(g, L) {
  var p = liftPos(L, 0);
  box(g, 1.5, 0.05, 1.5, 0x495057, p.x, 0.1, p.z); box(g, 1.2, 0.06, 1.2, 0xffd43b, p.x, 0.11, p.z);
  [-0.8, 0.8].forEach(function (dx) { box(g, 0.12, 2.3, 0.12, 0xadb5bd, p.x + dx, 1.15, p.z - 0.75); });
  box(g, 1.72, 0.2, 0.2, 0x495057, p.x, 2.3, p.z - 0.75);
  var t = textSprite("Lift", { w: 160, h: 64, sw: 1.0 }); t.position.set(p.x, 2.7, p.z - 0.75); g.add(t);
}
function rack(g, x, z, seed) {
  var cols = [0xc99a5b, 0xb08050, 0x4dabf7, 0xe8590c, 0x69db7c];
  [-1.5, 1.5].forEach(function (dx) { box(g, 0.1, 2.1, 0.8, 0x495057, x + dx, 1.05, z); });
  [0.35, 1.05, 1.75].forEach(function (y, r) {
    box(g, 3.1, 0.08, 0.85, 0xadb5bd, x, y, z);
    for (var i = 0; i < 4; i++) box(g, 0.55, 0.45, 0.6, cols[(seed + r + i * 2) % cols.length], x - 1.05 + i * 0.7, y + 0.27, z);
  });
}
function buildKitchen(W, L, wallC, trim, WH) {
  var z0 = L.pz0;
  box(W, 19.6, 0.04, z0 - L.minZ - 0.4, 0xb9bcc6, 0, 0.02, (L.minZ + z0) / 2); // lantai gudang
  box(W, 19.6, 0.05, 7, 0xf1e3c8, 0, 0.03, L.pcz); // lantai dapur
  zoneWall(W, z0, wallC, trim, WH);
  // gudang persediaan
  var n = 0;
  for (var z = L.minZ + 2; z < z0 - 3; z += 3.6) [-6, 5].forEach(function (x) { rack(W, x, z, n++); });
  for (var p = L.minZ + 3.8; p < z0 - 4; p += 7.2) { box(W, 1.6, 0.14, 1.6, 0x8a6544, -0.6, 0.09, p); box(W, 0.7, 0.7, 0.7, 0xc99a5b, -0.95, 0.51, p - 0.35); box(W, 0.7, 0.7, 0.7, 0xb08050, -0.2, 0.51, p + 0.3); box(W, 0.6, 0.6, 0.6, 0xc99a5b, -0.6, 1.16, p); }
  sign(W, "Gudang Persediaan", "#22b8cf", -3.5, L.minZ + 0.8, 420);
  // dapur
  // konter kopi
  box(W, 5, 0.95, 0.75, 0xf2f0fa, -6.0, 0.47, z0 + 0.7); box(W, 5.1, 0.07, 0.85, 0x6b4a32, -6.0, 0.98, z0 + 0.7);
  box(W, 0.5, 0.45, 0.4, 0x2a2850, -7.4, 1.25, z0 + 0.7); box(W, 0.3, 0.3, 0.3, 0xe8590c, -5.2, 1.18, z0 + 0.7);
  // meja makan bulat
  [[-2.5, z0 + 3.8], [2.8, z0 + 4.6]].forEach(function (t) {
    var tb = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, 0.08, 20), mat(0xf2f0fa)); tb.position.set(t[0], 0.78, t[1]); W.add(tb);
    var lg = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.75, 8), mat(0x4b4870)); lg.position.set(t[0], 0.38, t[1]); W.add(lg);
    [[-1.35, 0], [1.35, 0], [0, -1.35], [0, 1.35]].forEach(function (o) { box(W, 0.55, 0.1, 0.55, 0x2b2a52, t[0] + o[0], 0.46, t[1] + o[1]); });
  });
  // kulkas, kompor, wastafel
  box(W, 1.1, 2.1, 0.9, 0xe9ecef, 2.6, 1.05, z0 + 0.7); box(W, 0.06, 0.8, 0.08, 0x495057, 2.3, 1.3, z0 + 1.18);
  box(W, 4.2, 0.95, 0.8, 0xf2f0fa, 6.2, 0.47, z0 + 0.7); box(W, 4.3, 0.07, 0.9, 0x495057, 6.2, 0.98, z0 + 0.7);
  [5.0, 5.8].forEach(function (x) { box(W, 0.45, 0.06, 0.45, 0x1c1b38, x, 1.04, z0 + 0.7); });
  box(W, 0.45, 0.3, 0.45, 0xe03131, 5.0, 1.22, z0 + 0.7); box(W, 0.8, 0.05, 0.55, 0x74c0fc, 7.4, 1.03, z0 + 0.7); box(W, 0.08, 0.3, 0.08, 0xadb5bd, 7.4, 1.18, z0 + 0.4);
  plant(W, -8.7, z0 + 1.2, 1.2); plant(W, 9.0, z0 + 6.4, 1.1);
  sign(W, "Dapur", "#f59f00", -3.8, z0 + 0.5, 240);
}
function buildLounge(W, L, wallC, trim, WH) {
  var z0 = L.pz0, pcz = L.pcz;
  box(W, 19.6, 0.04, z0 - L.minZ - 0.4, 0xe6d3bd, 0, 0.02, (L.minZ + z0) / 2);
  box(W, 19, 0.05, 7, 0xd8d0f0, 0, 0.03, pcz);
  box(W, 8.2, 0.03, 4.4, 0x2f9e8f, 4.5, 0.075, z0 + 2.3); // karpet lounge
  box(W, 6.2, 0.03, 3.4, 0x7c5cff, -7.0, 0.075, z0 + 5.9);
  zoneWall(W, z0, wallC, trim, WH);
  // sofa merah + meja kecil
  box(W, 4.2, 0.45, 1.1, 0xd9453a, 6.4, 0.3, z0 + 1.55); box(W, 4.2, 0.9, 0.3, 0xb8352c, 6.4, 0.65, z0 + 0.95);
  box(W, 0.3, 0.7, 1.1, 0xb8352c, 4.4, 0.45, z0 + 1.55); box(W, 0.3, 0.7, 1.1, 0xb8352c, 8.4, 0.45, z0 + 1.55);
  box(W, 1.6, 0.35, 0.8, 0xf2f0fa, 6.4, 0.2, z0 + 3.0);
  // sudut game: TV + bean bag
  box(W, 0.12, 1.3, 2.4, 0x15142e, -9.15, 1.3, z0 + 5.9); var scr = box(W, 0.04, 1.1, 2.2, 0x9c36b5, -9.08, 1.3, z0 + 5.9); addScreen("tv:game", [scr], "tv");
  box(W, 0.5, 0.5, 2.6, 0x2a2850, -9.0, 0.25, z0 + 5.9);
  [[-7.2, z0 + 5.3, 0xf06595], [-7.2, z0 + 6.4, 0x22b8cf], [-5.7, z0 + 5.85, 0xfab005]].forEach(function (b) { var bb = new T.Mesh(new T.SphereGeometry(0.55, 12, 8), mat(b[2])); bb.scale.y = 0.55; bb.position.set(b[0], 0.28, b[1]); W.add(bb); });
  plant(W, -8.7, z0 + 1.2, 1.2); plant(W, 9.0, z0 + 6.4, 1.1); plant(W, 0, z0 + 6.4, 0.9);
  // tempat tidur istirahat
  for (var i = 0; i < 12; i++) { var b0 = bedSpot(L, i), bx = b0.x, z = b0.z; box(W, 2.6, 0.45, 1.3, 0x8a6544, bx, 0.25, z); box(W, 2.4, 0.18, 1.2, 0x74c0fc, bx, 0.55, z); box(W, 0.55, 0.18, 0.9, 0xffffff, bx - 0.9, 0.7, z); }
  // meja biliar
  box(W, 3.4, 0.25, 1.9, 0x6b4a32, 4.5, 0.85, L.minZ + 6); box(W, 3.0, 0.05, 1.5, 0x2b8a3e, 4.5, 0.99, L.minZ + 6);
  [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]].forEach(function (p) { box(W, 0.2, 0.75, 0.2, 0x4a2f1d, 4.5 + p[0], 0.37, L.minZ + 6 + p[1]); });
  [[0, 0, 0xffffff], [0.6, 0.2, 0xe03131], [0.8, -0.1, 0xfab005], [-0.7, 0.3, 0x1c7ed6]].forEach(function (b) { R.balls.push({ use: "biliar", m: box(W, 0.14, 0.14, 0.14, b[2], 4.5 + b[0], 1.08, L.minZ + 6 + b[1]), x: 4.5 + b[0], y: 1.08, z: L.minZ + 6 + b[1] }); });
  R.balls.push({ use: "pingpong", m: box(W, 0.13, 0.13, 0.13, 0xffffff, 3.6, 0.92, L.minZ + 13), x: 4.5, y: 0.92, z: L.minZ + 13 });
  // tenis meja
  box(W, 3.2, 0.1, 1.8, 0x1864ab, 4.5, 0.8, L.minZ + 13); box(W, 0.05, 0.25, 1.9, 0xffffff, 4.5, 0.97, L.minZ + 13);
  [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]].forEach(function (p) { box(W, 0.12, 0.75, 0.12, 0x343a40, 4.5 + p[0], 0.38, L.minZ + 13 + p[1]); });
  // ruang santai: sofa + TV
  for (var k = 0; k < 2; k++) { var sz = L.minZ + 18 + k * 5; if (sz > z0 - 2) break;
    box(W, 4, 0.04, 3, k ? 0xf06595 : 0x4c6ef5, -4, 0.07, sz); box(W, 3, 0.45, 1, k ? 0x2f9e8f : 0x7048e8, -4, 0.35, sz + 0.9); box(W, 3, 0.8, 0.25, k ? 0x2b8a7e : 0x5f3dc4, -4, 0.7, sz + 1.4); box(W, 1.3, 0.35, 0.7, 0xf2f0fa, -4, 0.22, sz - 0.3); box(W, 2, 1.1, 0.12, 0x15142e, -4, 1.1, sz - 1.4); addScreen("tv:" + k, [box(W, 1.8, 0.92, 0.02, 0x222233, -4, 1.1, sz - 1.32)], "tv"); plant(W, 8.6, sz, 1.2); }
  sign(W, "Ruang Santai & Game", "#f06595", -3.5, L.minZ + 0.8, 440);
}
function buildLobby(W, L, wallC, trim, WH) {
  var z0 = L.pz0, pcz = L.pcz;
  box(W, 19, 0.12, 7, 0xe6e3f5, 0, 0.0, pcz);
  zoneWall(W, z0, wallC, trim, WH);
  box(W, 0.2, WH, 7, wallC, -9.4, WH / 2, pcz); windowsOn(W, -9.4, pcz, 5, "z", 2);
  box(W, 19, 0.5, 0.08, 0x9d92ff, 0, 0.3, z0 + 6.95, { transparent: true, opacity: 0.38 });
  box(W, 0.08, 0.5, 7, 0x9d92ff, 9.45, 0.3, pcz, { transparent: true, opacity: 0.38 });
  // meja rapat
  box(W, 4.4, 0.1, 1.7, 0x9a6a46, -4.8, 0.78, pcz); box(W, 3, 0.74, 0.5, 0x4b4870, -4.8, 0.37, pcz);
  [-1.5, 0, 1.5].forEach(function (dx) { [-1.3, 1.3].forEach(function (dz) { box(W, 0.55, 0.1, 0.55, 0x2b2a52, -4.8 + dx, 0.46, pcz + dz); }); });
  plant(W, 8.6, z0 + 1.2, 1.3); plant(W, 8.6, z0 + 6.2, 1.1);
  sign(W, "Lobi & Ruang Rapat", "#7c5cff", -4.8, z0 + 0.5, 420);
}

/* ---------- sayap timur: ruang makan, kolam renang, aula ---------- */
function buildWing(F0, F1, F2, L) {
  var cz = (L.minZ + L.maxZ) / 2, bd = L.maxZ - L.minZ;
  // lantai 1: ruang makan tambahan
  box(F0, 13.6, 0.05, bd - 0.6, 0xf1e3c8, 17, 0.03, cz);
  for (var z = L.minZ + 4; z < L.maxZ - 3; z += 5.5) [13.5, 20].forEach(function (x) {
    cyl(F0, 1.0, 0.08, 0xf2f0fa, x, 0.78, z, 16); cyl(F0, 0.1, 0.75, 0x4b4870, x, 0.38, z, 8);
    [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]].forEach(function (o) { box(F0, 0.55, 0.1, 0.55, 0xe8590c, x + o[0], 0.46, z + o[1]); });
  });
  sign(F0, "Ruang Makan", "#e8590c", 17, L.minZ + 0.8, 320);
  // lantai 2: kolam renang
  box(F1, 13.6, 0.05, bd - 0.6, 0xbfe3ee, 17, 0.03, cz);
  box(F1, 9.4, 0.06, 18.4, 0x1971c2, 16.5, 0.07, 16);
  [[16.5, 6.7, 9.8, 0.4], [16.5, 25.3, 9.8, 0.4], [11.8, 16, 0.4, 18.2], [21.2, 16, 0.4, 18.2]].forEach(function (w) { box(F1, w[2], 0.55, w[3], 0xffffff, w[0], 0.3, w[1]); });
  var water = new T.Mesh(geoCache("pool", function () { return new T.BoxGeometry(9, 0.05, 18.2); }), R.fx.pool);
  water.position.set(16.5, 0.4, 16); F1.add(water);
  [12, 16, 20].forEach(function (z) { for (var x = 12.4; x < 21; x += 0.8) box(F1, 0.4, 0.12, 0.12, Math.round(x * 10) % 16 ? 0xe03131 : 0xffffff, x, 0.45, z); });
  box(F1, 2.2, 0.12, 0.9, 0x22b8cf, 16.5, 0.75, 6.4); box(F1, 0.2, 0.7, 0.2, 0xadb5bd, 16.5, 0.35, 6.1);
  [1, 4].forEach(function (z) { [13, 16, 19].forEach(function (x) { box(F1, 0.9, 0.25, 2, 0xffd43b, x, 0.3, z); box(F1, 0.9, 0.7, 0.2, 0xfab005, x, 0.6, z - 0.9); }); });
  plant(F1, 22.8, 7, 1.3); plant(F1, 22.8, 25, 1.3); plant(F1, 11, 30, 1.2); plant(F1, 22.8, 33, 1.2);
  sign(F1, "Kolam Renang", "#1c7ed6", 16.5, L.minZ + 0.8, 340);
  // lantai 3: aula & taman dalam
  box(F2, 13.6, 0.05, bd - 0.6, 0xe6e3f5, 17, 0.03, cz);
  box(F2, 3, 0.12, 9, 0x9a6a46, 17, 0.78, 10); box(F2, 1, 0.72, 7, 0x4b4870, 17, 0.37, 10);
  for (var c = 6.5; c <= 13.5; c += 1.4) [14.8, 19.2].forEach(function (x) { box(F2, 0.6, 0.1, 0.6, 0x2b2a52, x, 0.46, c); });
  box(F2, 9, 0.05, 9, 0x74c365, 17, 0.08, 26);
  [[13.5, 23], [20.5, 23], [13.5, 29], [20.5, 29]].forEach(function (q) { plant(F2, q[0], q[1], 1.8); });
  bench(F2, 17, 29.5, Math.PI);
  sign(F2, "Aula", "#7c5cff", 17, L.minZ + 0.8, 200);
}

/* ---------- gereja ---------- */
function churchRect(L) { return { cx: -26, x0: -32, x1: -20, z0: L.maxZ - 18, z1: L.maxZ }; }
function churchTime() { var w = jamNow(); return w.hari === 0 && w.jam >= 8 && w.jam < 10; }
function churchSeats(L) {
  var c = churchRect(L), a = [];
  for (var row = 0; row < 5; row++) [-3.6, -2.2, 2.2, 3.6].forEach(function (dx) { a.push({ x: c.cx + dx, z: c.z0 + 6 + row * 2.2, rot: 0, sit: true, sy: 0.3 }); });
  return a;
}
function buildChurch(W, L) {
  var c = churchRect(L), cz = (c.z0 + c.z1) / 2, len = c.z1 - c.z0, wall = 0xf8f4ea, roof = 0xb03a2e;
  box(W, 12, 0.08, len, 0xd8c3a5, c.cx, GY + 0.06, cz); box(W, 1.8, 0.04, len, 0xc92a2a, c.cx, GY + 0.12, cz);
  box(W, 12, 4.2, 0.3, wall, c.cx, 2, c.z0); box(W, 0.3, 3, len, wall, c.x0, 1.4, cz);
  box(W, 12.4, 0.3, 0.6, roof, c.cx, 4.2, c.z0); box(W, 0.6, 0.25, len, roof, c.x0, 3, cz);
  for (var i = 0; i < 4; i++) box(W, 0.08, 1.6, 1.1, [0x4dabf7, 0xffd43b, 0xff8787, 0x8ce99a][i], c.x0 + 0.2, 1.7, c.z0 + 3 + i * 4);
  box(W, 0.3, 0.5, len, wall, c.x1, 0.2, cz); [-4, 4].forEach(function (dx) { box(W, 3.8, 0.5, 0.3, wall, c.cx + dx, 0.2, c.z1); });
  box(W, 2.6, 7, 2.2, wall, c.cx, 3.4, c.z0 - 0.9);
  var atap = new T.Mesh(geoCache("menara", function () { return new T.ConeGeometry(2, 2.6, 4); }), mat(roof)); atap.position.set(c.cx, 8.1, c.z0 - 0.9); atap.rotation.y = Math.PI / 4; W.add(atap);
  box(W, 0.2, 1.5, 0.2, 0xffd43b, c.cx, 10, c.z0 - 0.9); box(W, 0.9, 0.2, 0.2, 0xffd43b, c.cx, 10.2, c.z0 - 0.9);
  box(W, 0.3, 2.2, 0.1, 0x8a5a2b, c.cx, 2.6, c.z0 + 0.22); box(W, 1.3, 0.3, 0.1, 0x8a5a2b, c.cx, 3, c.z0 + 0.22);
  box(W, 6, 0.3, 2.6, 0xa8713f, c.cx, 0.1, c.z0 + 1.6); box(W, 1.2, 1.1, 0.7, 0x6b4a32, c.cx, 0.75, c.z0 + 2.3);
  for (var row = 0; row < 5; row++) [-2.9, 2.9].forEach(function (dx) { var z = c.z0 + 6 + row * 2.2; box(W, 2.6, 0.12, 0.55, 0x8a5a2b, c.cx + dx, 0.36, z); box(W, 2.6, 0.55, 0.1, 0x6b4a32, c.cx + dx, 0.66, z + 0.33); });
  var t = textSprite("Gereja", { w: 240, h: 72, stroke: "#c92a2a", sw: 3 }); t.position.set(c.cx, 5.6, c.z0 + 0.6); W.add(t);
}

/* ---------- alat hidup saat dipakai ---------- */
function screenTexture(kind) {
  var c = document.createElement("canvas"); c.width = 64; c.height = 64; var g = c.getContext("2d");
  g.fillStyle = kind === "pc" ? "#0b2447" : "#3b0764"; g.fillRect(0, 0, 64, 64);
  var cols = kind === "pc" ? ["#7ee787", "#79c0ff", "#ffffff"] : ["#ff6b6b", "#ffd43b", "#40c057", "#22b8cf"];
  for (var i = 0; i < 22; i++) { g.fillStyle = cols[i % cols.length]; if (kind === "pc") g.fillRect(4 + (i % 3) * 5, i * 3, 12 + (i * 17) % 34, 2); else g.fillRect((i * 29) % 56, (i * 43) % 56, 8 + i % 9, 8 + i % 7); }
  var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function initFx() {
  if (R.fx) return;
  var pc = screenTexture("pc"), tv = screenTexture("tv"), air = waterTexture();
  air.repeat.set(3, 3);
  R.fx = { pcTex: pc, tvTex: tv, airTex: air, pc: new T.MeshBasicMaterial({ map: pc }), tv: new T.MeshBasicMaterial({ map: tv }), off: new T.MeshBasicMaterial({ color: 0x14141c }), pool: new T.MeshLambertMaterial({ map: air, transparent: true, opacity: 0.72 }) };
}
function addScreen(use, meshes, kind) { meshes.forEach(function (m) { m.material = R.fx.off; }); R.devices.push({ use: use, meshes: meshes, kind: kind }); }
function updateDevices(t, used) {
  if (!R.fx) return;
  R.fx.pcTex.offset.y = (t * 0.5) % 1; R.fx.tvTex.offset.x = (Math.floor(t * 3) % 8) / 8; R.fx.airTex.offset.set((t * 0.05) % 1, (t * 0.08) % 1);
  R.devices.forEach(function (d) { var m = d.kind === "pc" || used[d.use] ? R.fx[d.kind] : R.fx.off; d.meshes.forEach(function (x) { x.material = m; }); });
  R.balls.forEach(function (b, i) {
    var on = used[b.use];
    if (b.use === "pingpong") b.m.position.set(on ? b.x + Math.sin(t * 5) * 1.4 : b.x - 0.9, on ? b.y + Math.abs(Math.cos(t * 5)) * 0.45 : b.y, b.z);
    else b.m.position.set(on ? b.x + Math.sin(t * 1.7 + i * 2) * 0.55 : b.x, b.y, on ? b.z + Math.sin(t * 2.3 + i) * 0.35 : b.z);
  });
}
function swimSpot(z, lane) { return { x: 16.5, z: z + lane, rot: -Math.PI / 2, sit: false, swim: true, f: 1 }; }
function bedSpot(L, i) { return { x: -8.3 + Math.floor(i / 4) % 3 * 3.3, z: L.minZ + 2.2 + (i % 4) * 2.4, rot: 0, sit: false, lie: true, f: 1 }; }
function extraSpots(L) {
  var P = Math.PI, z = L.minZ, sofa = function (k, dx) { return { x: -4 + dx, z: z + 18 + k * 5 + 0.9, rot: 0, sit: true, sy: 0.3, use: "tv:" + k, f: 1 }; };
  var alat = function (use, x, dz, rot) { return { x: x, z: z + dz, rot: rot, sit: false, use: use, f: 1 }; };
  var s = L.spots, bed = s.istirahat, main = s.main_game;
  main.forEach(function (p) { p.use = "tv:game"; });
  s.istirahat = [swimSpot(8, 1), bedSpot(L, 0), sofa(0, -0.6), bed[0], swimSpot(12, 2), sofa(1, -0.6), bed[1], bed[2], sofa(0, 0.6), bed[3], sofa(1, 0.6), bedSpot(L, 1), bedSpot(L, 2)];
  s.main_game = [main[0], swimSpot(16, 2), alat("biliar", 2.3, 6, -P / 2), alat("pingpong", 2.4, 13, -P / 2), main[1], swimSpot(20, 2.5), alat("biliar", 6.7, 6, P / 2), alat("pingpong", 6.6, 13, P / 2), main[2]];
}

/* ---------- suasana hidup ---------- */
function buildFood(F0, L) {
  var meja = [[-2.5, L.pz0 + 3.8], [2.8, L.pz0 + 4.6]];
  for (var z = L.minZ + 4; z < L.maxZ - 3; z += 5.5) meja.push([13.5, z], [20, z]);
  meja.forEach(function (m, i) {
    cyl(F0, 0.24, 0.04, 0xffffff, m[0] - 0.35, 0.85, m[1], 14); ball(F0, 0.14, [0xfab005, 0xe8590c, 0x69db7c][i % 3], m[0] - 0.35, 0.93, m[1]);
    cyl(F0, 0.09, 0.22, 0x74c0fc, m[0] + 0.35, 0.93, m[1] + 0.2, 10);
  });
}
function buildLife(W, L) {
  var life = R.life = { birds: [], cars: [], flies: [], ducks: [], steam: [], splash: [] };
  for (var i = 0; i < 6; i++) { var b = new T.Group(); W.add(b); box(b, 0.14, 0.12, 0.34, 0x343a40, 0, 0, 0); var kiri = box(b, 0.55, 0.04, 0.2, 0x495057, -0.32, 0, 0), kanan = box(b, 0.55, 0.04, 0.2, 0x495057, 0.32, 0, 0); life.birds.push({ g: b, l: kiri, r: kanan }); }
  buildResidents(W, L);
  for (var f = 0; f < 8; f++) life.flies.push({ m: box(W, 0.18, 0.03, 0.14, [0xff5d8f, 0xffd43b, 0xb197fc, 0xff8c42][f % 4], 0, 0, 0), x: f % 2 ? 8.4 : -8.4, z: L.minZ - 4.2 });
  var zk = -22.8;
  for (var d = 0; d < 3; d++) { var bebek = new T.Group(); W.add(bebek); ball(bebek, 0.28, 0xfff3bf, 0, 0, 0); ball(bebek, 0.16, 0xfff3bf, 0, 0.27, -0.22); box(bebek, 0.1, 0.06, 0.14, 0xff8c42, 0, 0.25, -0.4); life.ducks.push({ g: bebek, z: zk }); }
  for (var k = 0; k < 6; k++) life.steam.push({ m: ball(R.floors[0], 0.11, 0xf8f9fa, 0, 0, 0), x: 5.0, z: L.pz0 + 0.7 });
  for (var q = 0; q < 16; q++) life.splash.push(ball(R.floors[1], 0.09, 0xffffff, 0, -3, 0));
  life.birds.concat(life.cars, life.ducks).forEach(function (o) { o.g.userData.hidup = true; });
  life.flies.concat(life.steam.map(function (u) { return u; })).forEach(function (o) { o.m.userData.hidup = true; });
  life.splash.forEach(function (m) { m.userData.hidup = true; });
}
function updateLife(t) {
  var life = R.life, L = R.L; if (!life) return;
  life.birds.forEach(function (b, i) { var a = t * 0.22 + i * 0.5, r = 17 + (i % 3) * 3; b.g.position.set(4 + Math.cos(a) * r, 12 + Math.sin(t + i) * 0.6 + (i % 3), 6 + Math.sin(a) * r); b.g.rotation.y = -a; var kep = Math.sin(t * 9 + i) * 0.6; b.l.rotation.z = -kep; b.r.rotation.z = kep; });
  life.cars.forEach(function (c) {
    var u = c.off + c.arah * t * 0.022, q = roadAt(L, u), r = roadAt(L, u + c.arah * 0.004), dx = r.x - q.x, dz = r.z - q.z, d = Math.hypot(dx, dz) || 1;
    c.g.position.set(q.x - dz / d * 0.85, 0, q.z + dx / d * 0.85); c.g.rotation.y = Math.atan2(-dz, dx);
  });
  if (R.ombak) R.ombak.forEach(function (o, i) { o.position.z = L.maxZ + 45 - ((t * 0.9 + i * 4) % 16); });
  updateResidents(t);
  life.flies.forEach(function (f, i) { f.m.position.set(f.x + Math.sin(t * 0.9 + i * 2) * 1.4, 0.8 + Math.sin(t * 2.3 + i) * 0.35, f.z + Math.cos(t * 1.1 + i) * 1.1); f.m.scale.x = 0.35 + Math.abs(Math.sin(t * 14 + i)); });
  life.ducks.forEach(function (d, i) { var a = t * 0.35 + i * 2.1; d.g.position.set(Math.cos(a) * 2.8, 0.14 + Math.sin(t * 3 + i) * 0.03, d.z + Math.sin(a) * 1.5); d.g.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)); });
  life.steam.forEach(function (u, i) { var f = (t * 0.5 + i / 6) % 1; u.m.position.set(u.x + Math.sin(t * 2 + i) * 0.12, 1.4 + f * 1.1, u.z); var k = 0.4 + Math.sin(f * Math.PI); u.m.scale.set(k, k, k); });
  var perenang = Object.keys(R.avatars).map(function (id) { return R.avatars[id]; }).filter(function (a) { return a.tgt && a.tgt.swim && !a.path.length; });
  life.splash.forEach(function (m, i) { var a = perenang[i % 4]; if (!a) { m.position.set(0, -3, 0); return; } var f = (t * 1.8 + i * 0.13) % 1; m.position.set(a.pos.x + Math.cos(i * 2.4) * f * 0.8, 0.45 + Math.sin(f * Math.PI) * 0.45, a.pos.z + Math.sin(i * 2.4) * f * 0.8); });
}

/* ---------- jalan berkelok ---------- */
function roadPoints(L) {
  var m = L.maxZ;
  return [[-42, m + 6], [-16, m + 4], [10, m + 9], [34, m + 4], [43, 30], [40, 10], [45, -14], [34, -33], [8, -34], [-16, -31], [-40, -34], [-44, -8], [-38, 14], [-45, 30]];
}
function roadAt(L, u) { // titik pada kurva tertutup, u = 0..1
  var p = roadPoints(L), n = p.length, s = (((u % 1) + 1) % 1) * n, i = Math.floor(s), f = s - i;
  var a = p[(i + n - 1) % n], b = p[i % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
  var cr = function (k) { return 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); };
  return { x: cr(0), z: cr(1) };
}
function roadStrip(W, a, b, lebar, warna, y) {
  var dx = b.x - a.x, dz = b.z - a.z, len = Math.round((Math.hypot(dx, dz) + 0.35) * 10) / 10;
  var m = box(W, lebar, 0.03, len, warna, (a.x + b.x) / 2, y, (a.z + b.z) / 2); m.rotation.y = Math.atan2(dx, dz);
}
function buildRoad(W, L) {
  var N = 220;
  for (var i = 0; i < N; i++) {
    var a = roadAt(L, i / N), b = roadAt(L, (i + 1) / N);
    roadStrip(W, a, b, 4.2, 0xcfc9ba, GY + 0.012 + (i % 2) * 0.002);
    roadStrip(W, a, b, 3.4, 0x4f515e, GY + 0.03 + (i % 2) * 0.002);
    if (i % 3 === 0) roadStrip(W, a, b, 0.14, 0xffd43b, GY + 0.055);
    if (i % 14 === 7) { var dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; lamp(W, a.x + dz / d * 2.7, a.z - dx / d * 2.7); }
  }
  // gang ke sekolah dan ke kantor cabang
  roadStrip(W, { x: -7, z: L.maxZ + 5 }, { x: -7, z: L.maxZ + 14 }, 2.6, 0xd9d2c3, GY + 0.07);
  roadStrip(W, { x: 41, z: 9 }, { x: 50, z: 9 }, 2.6, 0xd9d2c3, GY + 0.07);
}

/* ---------- sekolah & kantor cabang ---------- */
function bigSign(W, text, color, x, y, z, w) { var t = textSprite(text, { w: w, h: 72, stroke: color, dot: color, sw: w / 80 }); t.position.set(x, y, z); W.add(t); }
function schoolRect(L) { return { x0: -30, x1: 16, z0: L.maxZ + 14, z1: L.maxZ + 32 }; }
function buildSchool(W, L) {
  var c = schoolRect(L), z0 = c.z0, tembok = 0xfff1d6, atap = 0xc0392b;
  box(W, 46, 0.05, 18, 0xd9c7a3, -7, GY + 0.04, z0 + 9);
  // tiga ruang kelas, bagian depan terbuka
  [-24, -13, -2].forEach(function (x, k) {
    box(W, 10, 0.08, 7, 0xb9d7ea, x, GY + 0.09, z0 + 4);
    box(W, 10, 2.8, 0.25, tembok, x, 1.27, z0 + 0.5); box(W, 10.3, 0.35, 0.6, atap, x, 2.8, z0 + 0.5);
    box(W, 0.25, 1.5, 7, tembok, x - 5, 0.62, z0 + 4); box(W, 0.25, 1.5, 7, tembok, x + 5, 0.62, z0 + 4);
    [-3.4, 3.4].forEach(function (dx) { box(W, 3, 0.45, 0.2, atap, x + dx, 0.1, z0 + 7.5); });
    box(W, 4, 1.3, 0.1, 0x1b4332, x, 1.45, z0 + 0.7); box(W, 1.2, 0.07, 0.05, 0xffffff, x - 0.8, 1.7, z0 + 0.77);
    for (var r = 0; r < 2; r++) [-2.6, 0, 2.6].forEach(function (dx) { box(W, 1.3, 0.1, 0.7, 0xa8713f, x + dx, 0.55, z0 + 3 + r * 2); box(W, 0.1, 0.6, 0.1, 0x495057, x + dx, 0.25, z0 + 3 + r * 2); });
    bigSign(W, "Kelas " + (k + 1), "#1c7ed6", x, 3.6, z0 + 0.6, 200);
  });
  // lapangan bola + gawang + tiang bendera
  box(W, 17, 0.07, 8, 0x3f9e4d, -13, GY + 0.08, z0 + 13); box(W, 0.15, 0.09, 8, 0xffffff, -13, GY + 0.09, z0 + 13);
  [-21.2, -4.8].forEach(function (x) { [-1.6, 1.6].forEach(function (dz) { box(W, 0.14, 1.5, 0.14, 0xffffff, x, 0.6, z0 + 13 + dz); }); box(W, 0.14, 0.14, 3.34, 0xffffff, x, 1.35, z0 + 13); });
  cyl(W, 0.08, 5.5, 0xced4da, 8, GY + 2.75, z0 + 4, 8); box(W, 1.6, 0.5, 0.06, 0xe03131, 8.85, 5.1, z0 + 4); box(W, 1.6, 0.5, 0.06, 0xffffff, 8.85, 4.6, z0 + 4);
  [[12, 3], [13, 9], [10, 15], [-29, 12]].forEach(function (q) { tree(W, q[0], z0 + q[1], 1.1); });
  bigSign(W, "Sekolah", "#c0392b", -7, 5.2, z0 + 9, 260);
}
function buildBranch(W, L) {
  box(W, 17, 0.08, 26, 0xc9c7e0, 57.5, GY + 0.07, 11);
  // gedung tinggi di belakang
  box(W, 16, 8, 6, 0x5f7a99, 57.5, 3.9, -5); box(W, 16.4, 0.4, 6.4, 0x2d3e55, 57.5, 8, -5);
  for (var lt = 0; lt < 3; lt++) for (var j = 0; j < 6; j++) box(W, 1.7, 1.4, 0.1, 0xa5d8ff, 51 + j * 2.6, 1.6 + lt * 2.3, -1.95);
  // ruang kerja terbuka
  box(W, 0.25, 1.6, 20, 0xdcdaf0, 65.8, 0.65, 12); box(W, 16, 0.45, 0.2, 0x9d92ff, 57.5, 0.1, 23.9);
  var n = 0;
  for (var r = 0; r < 4; r++) [53, 58, 63].forEach(function (x) { var dg = makeDesk(W, x, 4 + r * 4.6, [0x22b8cf, 0x40c057, 0xf59f00][n % 3], n % 2 === 0); addScreen("pc:cabang:" + n, dg.userData.screens, "pc"); n++; });
  plant(W, 50.5, 23, 1.6); plant(W, 64.8, 23, 1.6);
  bigSign(W, "Kantor Cabang", "#22b8cf", 57.5, 9.4, -5, 360);
}

/* ---------- jam dunia & suasana langit ---------- */
function jamNow() {
  var c = R.clock || (R.clock = { mode: "asli", jam: 0, hari: 0, at: 0 }), d = new Date();
  if (/[?&]gereja=1/.test(location.search) && c.mode === "asli") return { jam: 9, hari: 0 };
  if (c.mode === "asli") return { jam: d.getHours() + d.getMinutes() / 60, hari: d.getDay() };
  if (c.mode === "tetap") return { jam: c.jam, hari: c.hari };
  var menit = c.jam * 60 + (Date.now() - c.at) / 1000; // mode cepat: 1 detik = 1 menit
  return { jam: (menit / 60) % 24, hari: (c.hari + Math.floor(menit / 1440)) % 7 };
}
function fase(j) { return j < 4.5 ? "Malam" : j < 5.75 ? "Subuh" : j < 11 ? "Pagi" : j < 15 ? "Siang" : j < 18 ? "Sore" : j < 19 ? "Magrib" : "Malam"; }
function malamHari(j) { return j >= 21 || j < 5; }
//           jam,  langit atas, langit bawah, warna matahari, matahari, cahaya sekitar, lampu
var LANGIT = [[0, "#070b24", "#1b2150", "#8fa4ff", 0.14, 0.42, 1], [4.5, "#141a45", "#3d3a72", "#9fb0ff", 0.18, 0.46, 1], [5.5, "#4a5aa8", "#ffb38a", "#ffc59a", 0.4, 0.62, 0.6],
  [7, "#6fbdf5", "#ffe9c2", "#ffe2ad", 0.66, 0.78, 0], [12, "#4aa8f0", "#e9f7ff", "#fff6e0", 0.74, 0.84, 0], [16, "#6fb0ea", "#ffe0a8", "#ffd58a", 0.66, 0.76, 0],
  [18, "#5b4b9a", "#ff8a4c", "#ff9a5a", 0.42, 0.6, 0.7], [19, "#1c2158", "#6b3f78", "#a9a0ff", 0.2, 0.48, 1], [24, "#070b24", "#1b2150", "#8fa4ff", 0.14, 0.42, 1]];
function updateSky() {
  var w = jamNow(), j = w.jam, i = 0; while (i < LANGIT.length - 2 && j >= LANGIT[i + 1][0]) i++;
  var a = LANGIT[i], b = LANGIT[i + 1], f = clamp((j - a[0]) / (b[0] - a[0]), 0, 1);
  var campur = function (x, y) { var c = new T.Color(x); c.lerp(new T.Color(y), f); return c; }, n = function (k) { return a[k] + (b[k] - a[k]) * f; };
  var atas = "#" + campur(a[1], b[1]).getHexString(), bawah = "#" + campur(a[2], b[2]).getHexString(), lampu = n(6);
  var bintang = lampu > 0.85 ? [[12, 8], [28, 18], [41, 6], [57, 14], [69, 4], [91, 22], [8, 27], [77, 30]].map(function (p) { return "radial-gradient(circle at " + p[0] + "% " + p[1] + "%, #fff 0 1px, transparent 2px)"; }).join(",") + "," : "";
  var benda = lampu > 0.85 ? "radial-gradient(circle at 80% 14%, #f4f6ff 0 3%, rgba(200,210,255,.3) 5%, transparent 11%)," : "radial-gradient(circle at " + Math.round(clamp((j - 5) / 14, 0, 1) * 80 + 10) + "% 11%, #fffbe0 0, #ffd76a 4%, transparent 17%),";
  $("#cv").style.background = bintang + benda + "linear-gradient(180deg, " + atas + " 0%, " + bawah + " 70%)";
  R.sun.color.copy(campur(a[3], b[3])); R.sun.intensity = n(4); R.hemi.intensity = n(5);
  if (R.lampMat) { R.lampMat.color.copy(new T.Color("#8d8d85").lerp(new T.Color("#fff1a8"), lampu)); R.pijar.opacity = lampu * 0.33; if (R.halo) R.halo.opacity = lampu * 0.3; R.kaca.color.copy(new T.Color("#9cc3ff").lerp(new T.Color("#ffd873"), lampu)); }
  var el = $("#jam");
  if (el) { var hh = Math.floor(j), mm = Math.floor((j % 1) * 60); el.textContent = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][w.hari] + " " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + " · " + fase(j) + (R.clock.mode === "cepat" ? " ⏩" : ""); }
}
var WAKTU = [["asli", "Jam asli"], ["cepat", "Cepat ⏩"], [5, "Subuh"], [7, "Pagi"], [12.2, "Siang"], [16, "Sore"], [18.2, "Magrib"], [19.5, "Malam"], [22, "Jam tidur"]];
function setWaktu(i) {
  R.pilihWaktu = i % WAKTU.length;
  var v = WAKTU[R.pilihWaktu][0], w = jamNow();
  R.clock = v === "asli" ? { mode: "asli" } : v === "cepat" ? { mode: "cepat", jam: w.jam, hari: w.hari, at: Date.now() } : { mode: "tetap", jam: v, hari: new Date().getDay() };
  resetResidents(); updateSky(); R.renderer.shadowMap.needsUpdate = true; if (S.agents.length) syncWorld();
  toast("Waktu: " + WAKTU[R.pilihWaktu][1]);
}
function jamBar() {
  if ($("#jambar")) return;
  var box2 = h("div", ""); box2.id = "jambar"; box2.style.cssText = "position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px;align-items:flex-end;z-index:2";
  var jam = h("div", ""); jam.id = "jam"; jam.style.cssText = "background:rgba(11,10,24,.82);padding:6px 10px;border-radius:10px;font-size:12px;font-weight:700";
  var b = h("button", "btn small", "Ganti waktu"); b.type = "button"; b.onclick = function () { setWaktu((R.pilihWaktu || 0) + 1); };
  box2.appendChild(jam); box2.appendChild(b); $("#stage").appendChild(box2);
}

/* ---------- gelembung obrolan (obrolan suasana, bukan laporan) ---------- */
var OBROLAN = {
  umum: ["Apa kabar?", "Sudah makan belum?", "Panas juga hari ini ya", "Eh, nanti ikut nggak?", "Haha iya bener", "Santai dulu lah", "Duluan ya!", "Besok libur nggak sih?"],
  pagi: ["Selamat pagi!", "Masih ngantuk nih", "Sarapan dulu yuk", "Udaranya segar ya"],
  sore: ["Sore-sore enaknya ngopi", "Capek juga ya", "Pulang bareng yuk"],
  malam: ["Sudah malam nih", "Belum ngantuk?", "Begadang lagi?", "Met istirahat ya"],
  kerja: ["Fokus dulu ya", "Bentar, lagi ngetik", "Kopi mana kopi", "Habis ini istirahat"],
  belajar: ["Bu, saya mau tanya", "PR-nya susah banget", "Kapan istirahat ya?", "Aku sudah selesai!"],
  ajar: ["Perhatikan ya anak-anak", "Siapa yang bisa jawab?", "Kerjakan halaman 12"],
  makan: ["Enak banget!", "Nambah dong", "Sambalnya pedas!", "Siapa yang traktir?"],
  nonton: ["Seru banget filmnya", "Giliran gua dong", "Wah kalah lagi"],
  tidur: ["Zzz…", "Zzz…", "Hmm… lima menit lagi"],
  bola: ["Oper sini!", "Tembak!", "Jaga dia!", "Bagus!"],
  gereja: ["Puji Tuhan", "Khotbahnya bagus ya"],
  telp: ["Halo? Iya, kenapa?", "Iya, sebentar lagi ya", "Lagi di luar nih", "Oke, nanti kabari"],
  kafe: ["Kopi susunya enak", "Wifinya kenceng nggak?", "Pesan satu lagi ah"],
  nongkrong: ["Gas ke mana kita?", "Motor baru tuh?", "Santai, masih sore", "Ada yang lihat si Budi?"],
  pantai: ["Anginnya enak banget", "Ombaknya gede ya", "Foto dulu yuk!", "Jagung bakarnya satu!"],
  sayang: ["Kamu cantik hari ini", "Besok jalan lagi ya", "Udah makan, sayang?", "\u2764\uFE0F"]
};
function acak(a) { return a[Math.floor(Math.random() * a.length)]; }
function kalimat(jenis) {
  if (jenis === "umum") { var f = fase(jamNow().jam); var extra = f === "Pagi" || f === "Subuh" ? OBROLAN.pagi : f === "Sore" || f === "Magrib" ? OBROLAN.sore : f === "Malam" ? OBROLAN.malam : []; return acak(OBROLAN.umum.concat(extra, extra)); }
  return acak(OBROLAN[jenis] || OBROLAN.umum);
}
function balon(owner, group, teks, y) { // owner menyimpan sprite; bahan dipakai bersama supaya hemat memori
  if (owner.chat) { group.remove(owner.chat); owner.chat = null; }
  if (!teks) return;
  R.balonCache = R.balonCache || {};
  var m = R.balonCache[teks] || (R.balonCache[teks] = textSprite(teks, { w: 360, h: 76, bg: "rgba(255,255,255,.96)", fg: "#1c1b38", stroke: "#cfcdf0", fs: 26, sw: 2.3 }));
  var sp = new T.Sprite(m.material); sp.scale.copy(m.scale); sp.renderOrder = 11; sp.position.y = y; group.add(sp); owner.chat = sp;
  m.material.depthTest = !!R.play;
}
function agentChat(av, t, diam) {
  if (!av.nextChat) av.nextChat = t + 2 + Math.random() * 12;
  if (t >= av.nextChat) {
    if (av.chat) { balon(av, av.group, null); av.nextChat = t + 6 + Math.random() * 10; }
    else {
      var s = av.status, jenis = av.mhp === "telp" ? "telp" : s === "pantai" ? "pantai" : av.tgt && av.tgt.lie ? "tidur" : s === "kerja" ? "kerja" : s === "makan" ? "makan" : s === "main_game" ? "nonton" : s === "gereja" ? "gereja" : "umum";
      balon(av, av.group, kalimat(jenis), 2.85); av.nextChat = t + 3.5;
    }
  }
  if (av.bubble) av.bubble.visible = av.bubble.visible && !av.chat && diam;
}

/* ---------- rumah, warung, motor ---------- */
var BARIS = 6;
function rumahPos(i) { var k = Math.floor(i / BARIS); return { x: [-54, -63, -73][k], z: -28 + (i % BARIS) * 11, row: i % BARIS, col: "ABC"[k] }; }
function buildHomes(W, L) {
  var cat = [0xfff1d6, 0xd0ebff, 0xffdeeb, 0xd3f9d8], atap = [0xc0392b, 0x1864ab, 0x862e9c, 0x2b8a3e];
  box(W, 2, 0.04, 62, 0xd9d2c3, -49, GY + 0.04, -0.5); box(W, 2, 0.045, 62, 0xd9d2c3, -58.6, GY + 0.045, -0.5);
  box(W, 2, 0.047, 62, 0xd9d2c3, -68, GY + 0.047, -0.5);
  for (var i = 0; i < BARIS * 3; i++) {
    var p = rumahPos(i), x = p.x, z = p.z, c = cat[i % 4];
    box(W, 8, 0.08, 7.6, 0xcfa97e, x, GY + 0.08, z);
    box(W, 0.2, 2.3, 7.6, c, x - 4, 1, z); box(W, 8, 1.5, 0.2, c, x, 0.6, z - 3.8); box(W, 0.6, 0.25, 8, atap[i % 4], x - 4, 2.2, z);
    box(W, 8, 0.45, 0.2, c, x, 0.1, z + 3.8); [-2.4, 2.4].forEach(function (dz) { box(W, 0.2, 0.45, 2.8, c, x + 4, 0.1, z + dz); });
    box(W, 0.06, 0.8, 1.4, 0x9cc3ff, x - 3.85, 1.4, z).material = R.kaca;
    [-1.8, 1.8].forEach(function (dz) { box(W, 2.6, 0.45, 1.2, 0x8a6544, x - 2, 0.2, z + dz); box(W, 2.4, 0.16, 1.1, atap[(i + 1) % 4], x - 2, 0.5, z + dz); box(W, 0.5, 0.16, 0.8, 0xffffff, x - 2.9, 0.62, z + dz); });
    box(W, 1.1, 0.5, 0.7, 0x6b4a32, x + 1.2, 0.2, z - 2.8); box(W, 0.9, 0.6, 0.1, 0x15142e, x + 1.2, 0.8, z - 2.9);
    box(W, 0.55, 0.45, 0.55, 0x495057, x + 2.8, 0.1, z - 2); box(W, 0.55, 0.45, 0.55, 0x495057, x + 2.8, 0.1, z + 2);
  }
  // warung kopi: tempat nongkrong
  box(W, 8, 0.08, 5, 0xd9c7a3, -57, GY + 0.09, 43); box(W, 8, 2, 0.25, 0x2b8a3e, -57, 0.9, 40.5); box(W, 3.5, 0.95, 0.8, 0x8a6544, -57, 0.45, 41.4);
  box(W, 5.5, 0.1, 0.8, 0xa8713f, -57, 0.6, 43.6); [-2, 0, 2].forEach(function (dx) { box(W, 0.6, 0.35, 0.5, 0x495057, -57 + dx, 0.1, 44.6); });
  bigSign(W, "Warung Kopi", "#2b8a3e", -57, 3.1, 40.6, 280); bigSign(W, "Perumahan Warga", "#fab005", -58, 4, -34, 400);
}
function makeMotor(W, warna) {
  var g = new T.Group(); g.userData.hidup = true; W.add(g);
  box(g, 1.1, 0.3, 0.32, warna, 0, 0.55, 0); box(g, 0.5, 0.14, 0.34, 0x212529, -0.25, 0.77, 0); box(g, 0.12, 0.55, 0.12, 0x495057, 0.55, 0.75, 0); box(g, 0.1, 0.08, 0.7, 0x212529, 0.55, 1.05, 0); box(g, 0.1, 0.14, 0.14, 0xfff3bf, 0.66, 0.85, 0);
  [-0.55, 0.62].forEach(function (x) { var r = cyl(g, 0.3, 0.14, 0x1e1e28, x, 0.3, 0, 12); r.rotation.x = Math.PI / 2; });
  return g;
}

/* ---------- pantai, coffee shop, perempatan ---------- */
function diHalaman(z) { return z === "gereja" || z === "luar" || z === "pantai"; }
function buildNight(W, L) {
  var m = L.maxZ, i;
  // pantai
  box(W, 46, 0.08, 16, 0xf2d79b, 43.5, GY + 0.05, m + 20);
  box(W, 46, 0.09, 18, 0x1c8fd1, 43.5, GY + 0.06, m + 37);
  R.ombak = []; for (i = 0; i < 4; i++) { var o = box(W, 45, 0.05, 0.45, 0xe7f8ff, 43.5, GY + 0.13, m + 29 + i * 4); o.userData.hidup = true; R.ombak.push(o); }
  [23, 31, 40, 49, 58, 64].forEach(function (x, k) { var z = m + 13 + (k % 2); cyl(W, 0.22, 3.2, 0x8a6544, x, GY + 1.6, z, 8); for (var d = 0; d < 6; d++) { var daun = box(W, 1.7, 0.08, 0.45, 0x2f9e44, x + Math.cos(d) * 0.75, 3.15, z + Math.sin(d) * 0.75); daun.rotation.y = -d; } });
  [28, 46, 60].forEach(function (x) { for (var d = 0; d < 4; d++) { var k = box(W, 1.1, 0.18, 0.18, 0x6b4a32, x, 0.05, m + 24.5); k.rotation.y = d * 0.8; } ball(W, 0.35, 0xff8c42, x, 0.35, m + 24.5).material = R.lampMat; ball(W, 0.7, 0xff8c42, x, 0.45, m + 24.5).material = R.halo; });
  [[35, 0xe03131], [52, 0x7048e8]].forEach(function (s) { box(W, 2.4, 0.9, 1.1, 0x8a6544, s[0], 0.4, m + 12.8); box(W, 2.8, 0.15, 1.5, s[1], s[0], 2.1, m + 12.8); box(W, 0.1, 1.3, 0.1, 0x495057, s[0] - 1.2, 1.4, m + 12.8); box(W, 0.1, 1.3, 0.1, 0x495057, s[0] + 1.2, 1.4, m + 12.8); });
  for (i = 0; i <= 40; i += 2) ball(W, 0.14, 0xfff3bf, 23 + i, 2.7 - Math.sin(i / 8 * Math.PI) * 0.2, m + 14).material = R.lampMat;
  [[30, m + 35], [55, m + 40]].forEach(function (q, k) { box(W, 3.4, 0.5, 1.2, k ? 0xfab005 : 0xe03131, q[0], 0.25, q[1]); box(W, 0.12, 2, 0.12, 0xf8f9fa, q[0], 1.4, q[1]); box(W, 0.06, 1.3, 1, 0xffffff, q[0], 1.7, q[1] + 0.55); });
  bigSign(W, "Pantai", "#1c7ed6", 43.5, 5, m + 26, 240);
  // coffee shop
  box(W, 12.5, 0.08, 12, 0xb08968, -36.7, GY + 0.08, m + 18);
  box(W, 12.5, 3, 0.25, 0x5c3d2e, -36.7, 1.4, m + 23.9); box(W, 4, 1, 0.9, 0x8a6544, -36.7, 0.45, m + 22.4); box(W, 0.7, 0.55, 0.5, 0x212529, -37.6, 1.2, m + 22.4);
  for (i = 0; i < 6; i++) { var x = -40.5 + (i % 3) * 3.8, z = m + 15 + Math.floor(i / 3) * 4; cyl(W, 0.5, 0.07, 0xf2f0fa, x, 0.68, z, 14); cyl(W, 0.07, 0.68, 0x495057, x, 0.34, z, 8); cyl(W, 0.1, 0.18, 0xffffff, x - 0.2, 0.81, z, 8); [-0.95, 0.95].forEach(function (dx) { box(W, 0.5, 0.12, 0.5, 0x5c3d2e, x + dx, 0.34, z); }); }
  for (i = 0; i <= 12; i += 1.5) ball(W, 0.13, 0xfff3bf, -42.7 + i, 3, m + 12.4).material = R.lampMat;
  bigSign(W, "Coffee Shop", "#8a6544", -36.7, 4, m + 23.6, 300);
  // perempatan & pertigaan: jalan silang, zebra cross, lampu merah
  roadStrip(W, { x: 22, z: m - 0.5 }, { x: 22, z: m + 13 }, 3, 0x4f515e, GY + 0.075);
  roadStrip(W, { x: -7, z: m + 4 }, { x: -7, z: m + 13 }, 3, 0x4f515e, GY + 0.075);
  [[22, m + 2.6], [22, m + 10.4], [-7, m + 10.2]].forEach(function (q) { for (var d = -1.2; d <= 1.2; d += 0.6) box(W, 0.3, 0.02, 1.2, 0xffffff, q[0] + d, GY + 0.1, q[1]); });
  [[19.8, m + 2.5], [24.2, m + 10.5], [-9.2, m + 10]].forEach(function (q) { cyl(W, 0.09, 2.8, 0x343a40, q[0], GY + 1.4, q[1], 8); box(W, 0.35, 0.9, 0.3, 0x212529, q[0], 2.9, q[1]); [[3.17, 0xfa5252], [2.9, 0xffd43b], [2.63, 0x40c057]].forEach(function (c) { box(W, 0.18, 0.18, 0.34, c[1], q[0], c[0], q[1]); }); lamp(W, q[0] + 1, q[1]); });
  // lampu tambahan di halaman
  [[-12.6, -8], [-12.6, 6], [-12.6, 20], [-12.6, 33], [-16, m + 3], [3, m + 3], [13, m + 3], [-27, m + 3], [-51, -22], [-51, 0], [-51, 22], [-60.5, -11], [-60.5, 11], [-70, -22], [-70, 0], [-70, 22], [-52, 40], [27, m + 13], [45, m + 13], [62, m + 13]].forEach(function (q) { lamp(W, q[0], q[1]); });
}

/* ---------- atap & dinding dalam, hanya untuk mode main ---------- */
function buildCeiling(L) {
  if (R.atap) R.atap.forEach(function (g) { R.scene.remove(g); });
  var cx = (L.minX + L.maxX) / 2, cz = (L.minZ + L.maxZ) / 2, bw = L.maxX - L.minX, bd = L.maxZ - L.minZ;
  var plafon = new T.MeshBasicMaterial({ color: 0xe9e7f2 }), neon = new T.MeshBasicMaterial({ color: 0xffffff }), band = new T.MeshBasicMaterial({ color: 0xcfcde6 }), kaca = new T.MeshBasicMaterial({ color: 0xa5d8ff, transparent: true, opacity: 0.28, depthWrite: false });
  R.atap = [0, 1, 2].map(function (i) {
    var g = new T.Group(); g.position.y = i * FH; g.visible = false; R.scene.add(g);
    var put = function (w, hh, d, mt, x, y, z) { var b = box(g, w, hh, d, 0xffffff, x, y, z); b.material = mt; };
    put(bw, 0.1, bd, plafon, cx, 3.25, cz);
    for (var x = L.minX + 3; x < L.maxX; x += 5.5) for (var z = L.minZ + 3; z < L.maxZ; z += 5.5) put(1.6, 0.05, 0.5, neon, x, 3.18, z);
    [[bw, 0.12, cx, L.minZ - 0.05], [bw, 0.12, cx, L.maxZ + 0.02], [0.12, bd, L.minX - 0.05, cz], [0.12, bd, L.maxX + 0.02, cz]].forEach(function (w) { put(w[0], 0.85, w[1], band, w[2], 2.8, w[3]); put(w[0], 1.85, w[1], kaca, w[2], 1.45, w[3]); });
    for (var px = L.minX; px <= L.maxX; px += bw / 6) { put(0.18, 2.4, 0.18, band, px, 1.2, L.minZ - 0.05); put(0.18, 2.4, 0.18, band, px, 1.2, L.maxZ + 0.02); }
    for (var pz = L.minZ; pz <= L.maxZ; pz += bd / 8) { put(0.18, 2.4, 0.18, band, L.minX - 0.05, 1.2, pz); put(0.18, 2.4, 0.18, band, L.maxX + 0.02, 1.2, pz); }
    return g;
  });
}
function showCeiling(f) { if (R.atap) R.atap.forEach(function (g, i) { g.visible = i === f; }); }

/* ---------- jalur jalan kaki ---------- */
function jalurNodes(L) {
  var m = L.maxZ, N = { X1: [-19, -6], X2: [-19, 14], X3: [-19, m + 1.7], C: [-26, m + 1.7], S: [-7, m + 1.7], E: [26, m + 1.7], G: [-7, m + 12.5], T1: [-11.4, -9], T2: [11, -9], P: [26, -6], Q: [38, 9], K: [49.5, 9], W: [-52, 45.5] };
  var E = [["X1", "X2"], ["X2", "X3"], ["X3", "S"], ["X3", "C"], ["S", "E"], ["S", "G"], ["X1", "T1"], ["T1", "T2"], ["T2", "P"], ["P", "Q"], ["Q", "K"], ["E", "P"], ["A2", "X1"], ["A4", "X2"], ["A5", "W"]];
  for (var r = 0; r < BARIS; r++) { var z = -28 + r * 11; N["A" + r] = [-49, z]; N["B" + r] = [-58.6, z]; N["C" + r] = [-68, z]; if (r) E.push(["A" + (r - 1), "A" + r], ["B" + (r - 1), "B" + r], ["C" + (r - 1), "C" + r]); }
  [0, 2, 4].forEach(function (r) { var z = -22.5 + r * 11; N["GA" + r] = [-49, z]; N["GB" + r] = [-58.6, z]; N["GC" + r] = [-68, z]; E.push(["A" + r, "GA" + r], ["GA" + r, "A" + (r + 1)], ["B" + r, "GB" + r], ["GB" + r, "B" + (r + 1)], ["C" + r, "GC" + r], ["GC" + r, "C" + (r + 1)], ["GA" + r, "GB" + r], ["GB" + r, "GC" + r]); });
  N.CF = [-37, m + 11]; N.PT = [22, m + 12]; E.push(["C", "CF"], ["E", "PT"], ["S", "PT"]);
  var adj = {}; E.forEach(function (e) { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
  return { pos: N, adj: adj };
}
function cariJalan(a, b) { // jalur terpendek antar titik
  var G = R.jalur, dist = {}, dari = {}, sisa = Object.keys(G.pos); dist[a] = 0;
  while (sisa.length) {
    var k = -1; for (var i = 0; i < sisa.length; i++) if (dist[sisa[i]] != null && (k < 0 || dist[sisa[i]] < dist[sisa[k]])) k = i;
    if (k < 0) break; var u = sisa.splice(k, 1)[0]; if (u === b) break;
    (G.adj[u] || []).forEach(function (v) { var d = dist[u] + Math.hypot(G.pos[u][0] - G.pos[v][0], G.pos[u][1] - G.pos[v][1]); if (dist[v] == null || d < dist[v]) { dist[v] = d; dari[v] = u; } });
  }
  var out = [b]; while (out[0] !== a && dari[out[0]]) out.unshift(dari[out[0]]);
  return out.map(function (n) { return { x: G.pos[n][0], z: G.pos[n][1] }; });
}
function ujungJalan(L, x, z) { var best = 0, bd = 1e9; for (var i = 0; i < 80; i++) { var q = roadAt(L, i / 80), d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = i; } } return best; }
function lewatJalanRaya(L, dari, ke) { // titik kendaraan menyusuri jalan raya
  var a = ujungJalan(L, dari.x, dari.z), b = ujungJalan(L, ke.x, ke.z), maju = (b - a + 80) % 80, arah = maju <= 40 ? 1 : -1, n = arah > 0 ? maju : 80 - maju, out = [];
  for (var k = 0; k <= n; k++) { var q = roadAt(L, (a + arah * k) / 80); out.push({ x: q.x, z: q.z, ride: true }); }
  out.push({ x: ke.x, z: ke.z, ride: true });
  return out;
}
function rute(n, to) {
  var L = R.L, from = n.at, balik = from.via.slice().reverse(), keluar = balik.concat([R.jalur.pos[from.node]].map(function (p) { return { x: p[0], z: p[1] }; }));
  var jauh = function (a, b) { return (a.area === "rumah" && (b.area === "kerja" || b.area === "sekolah")) || (b.area === "rumah" && (a.area === "kerja" || a.area === "sekolah")); };
  if (n.motor && jauh(from, to)) {
    var park = function (pl) { return pl.area === "rumah" ? n.garasi : n.parkir; };
    return balik.concat([{ x: park(from).x, z: park(from).z }], lewatJalanRaya(L, park(from), park(to)), cariJalan(to.node, to.node), to.via, [to]);
  }
  return keluar.concat(cariJalan(from.node, to.node).slice(1), to.via, [to]);
}

/* ---------- warga: punya rumah, jadwal, dan tujuan ---------- */
function makeNpc(W, x, z, baju, skala) {
  var g = new T.Group(); g.position.set(x, GY, z); g.scale.set(skala, skala, skala); g.userData.hidup = true; W.add(g);
  box(g, 0.5, 0.62, 0.3, baju, 0, 1.11, 0); box(g, 0.36, 0.36, 0.34, 0xe8b98f, 0, 1.6, 0); box(g, 0.4, 0.14, 0.38, 0x2b1d14, 0, 1.82, 0.01);
  box(g, 0.06, 0.06, 0.02, 0x15142e, -0.09, 1.62, -0.175); box(g, 0.06, 0.06, 0.02, 0x15142e, 0.09, 1.62, -0.175);
  var limb = function (lx, ly, w, hh, warna) { var a = new T.Group(); a.position.set(lx, ly, 0); g.add(a); box(a, w, hh, w, warna, 0, -hh / 2, 0); return a; };
  var o = { g: g, skala: skala, legL: limb(-0.13, 0.8, 0.2, 0.8, 0x2a2850), legR: limb(0.13, 0.8, 0.2, 0.8, 0x2a2850), armL: limb(-0.34, 1.38, 0.13, 0.56, baju), armR: limb(0.34, 1.38, 0.13, 0.56, baju) };
  o.hp = new T.Group(); o.hp.visible = false; o.armR.add(o.hp); box(o.hp, 0.14, 0.27, 0.06, 0x111111, 0, -0.66, -0.07); box(o.hp, 0.11, 0.21, 0.01, 0x74c0fc, 0, -0.66, -0.11);
  return o;
}
function ayun(n, s) { n.legL.rotation.x = s; n.legR.rotation.x = -s; n.armL.rotation.x = -s * 0.8; n.armR.rotation.x = s * 0.8; }
function tempat(area, node, x, z, pose, jenis, rot, via) { return { area: area, node: node, x: x, z: z, pose: pose, jenis: jenis, rot: rot || 0, via: via || [] }; }
function dunia(L) {
  var m = L.maxZ, sc = schoolRect(L), c = churchRect(L), P = Math.PI;
  var T_ = { kelas: [], lapang: [], kantin: [], meja: [], rapat: [], warung: [], taman: [], ajar: [], gereja: [] };
  [-24, -13, -2].forEach(function (x) {
    for (var r = 0; r < 2; r++) [-2.6, 0, 2.6].forEach(function (dx) { T_.kelas.push(tempat("sekolah", "G", x + dx, sc.z0 + 3.75 + r * 2, "duduk", "belajar", 0, [{ x: x, z: sc.z0 + 8.6 }, { x: x, z: sc.z0 + 6.5 }])); });
    T_.ajar.push(tempat("sekolah", "G", x + 1.6, sc.z0 + 1.6, "berdiri", "ajar", P, [{ x: x, z: sc.z0 + 8.6 }, { x: x + 1.6, z: sc.z0 + 6.5 }]));
  });
  for (var i = 0; i < 8; i++) T_.lapang.push(tempat("sekolah", "G", -20 + i * 2, sc.z0 + 9.6, "berdiri", "bola", P));
  for (var i2 = 0; i2 < 8; i2++) T_.kantin.push(tempat("sekolah", "G", -6 + i2 * 1.3, sc.z0 + 9 + (i2 % 2), "berdiri", "umum", i2 % 2 ? 0 : P));
  for (var r2 = 0; r2 < 4; r2++) [53, 58, 63].forEach(function (x) { T_.meja.push(tempat("kerja", "K", x, 5 + r2 * 4.6, "duduk", "kerja", 0, [{ x: 50.5, z: 6.4 + r2 * 4.6 }, { x: x, z: 6.4 + r2 * 4.6 }])); });
  for (var i3 = 0; i3 < 8; i3++) T_.rapat.push(tempat("kerja", "K", 51 + (i3 % 4) * 1.3, 1 + Math.floor(i3 / 4) * 1.4, "berdiri", "umum", i3 < 4 ? P : 0, [{ x: 50.5, z: 2 }]));
  for (var i4 = 0; i4 < 6; i4++) T_.warung.push(tempat("warung", "W", -59.6 + i4 * 1.05, i4 % 2 ? 44.6 : 42.8, i4 % 2 ? "duduk" : "berdiri", "makan", i4 % 2 ? 0 : P));
  [[-7.6, -11, -2.6], [7.6, -11, 2.6]].forEach(function (b) { T_.taman.push(tempat("taman", "T" + (b[0] < 0 ? 1 : 2), b[0], b[1], "duduk", "umum", b[2])); });
  [[-2, -9.5], [2, -9.5], [8.6, -8.2], [-9, -8.6]].forEach(function (q, k) { T_.taman.push(tempat("taman", k % 2 ? "T2" : "T1", q[0], q[1], "berdiri", "umum", k * 1.6)); });
  churchSeats(L).forEach(function (s) { T_.gereja.push(tempat("gereja", "C", s.x, s.z, "duduk", "gereja", 0, [{ x: c.cx, z: c.z1 - 0.6 }, { x: c.cx, z: s.z + 1 }])); });
  T_.kafe = []; T_.nongkrong = []; T_.pantai = [];
  for (var k = 0; k < 6; k++) { var kx = -40.5 + (k % 3) * 3.8, kz = m + 15 + Math.floor(k / 3) * 4; [-0.95, 0.95].forEach(function (dx) { T_.kafe.push(tempat("kafe", "CF", kx + dx, kz, "duduk", "kafe", dx < 0 ? -P / 2 : P / 2)); }); }
  [[19, m + 11], [26, m + 11], [-11, m + 11], [28, m + 1]].forEach(function (q) { [[0, 0, -P / 2], [1.1, 0, P / 2], [0.55, 0.9, 0], [-0.9, 0.7, -2.2]].forEach(function (o) { T_.nongkrong.push(tempat("nongkrong", "PT", q[0] + o[0], q[1] + o[1], "berdiri", "nongkrong", o[2])); }); });
  for (var i5 = 0; i5 < 40; i5++) { var pas = Math.floor(i5 / 2), px = 23 + (pas % 10) * 4.2 + (i5 % 2) * 0.85, pz = m + 15 + Math.floor(pas / 10) * 5 + (pas % 3) * 0.7; T_.pantai.push(tempat("pantai", "PT", px, pz, pas % 2 ? "duduk" : "berdiri", "pantai", P)); }
  return T_;
}
function tempatRumah(n, mana) {
  var p = rumahPos(n.rumah), dz = n.kamar ? 1.8 : -1.8, node = p.col + p.row, via = [{ x: p.x + 4.6, z: p.z }, { x: p.x + 0.4, z: p.z }];
  if (mana === "tidur") return tempat("rumah", node, p.x - 2, p.z + dz, "tidur", "tidur", 0, via);
  return tempat("rumah", node, p.x + 2.8, p.z + (n.kamar ? 2 : -2), "duduk", mana === "nonton" ? "nonton" : "umum", -Math.PI / 2, via);
}
function jadwal(n, w, giliran) { // mengembalikan nama tempat sesuai jam
  var j = (w.jam - n.telat + 24) % 24, libur = w.hari === 0, pilih = function (a) { return a[(giliran + (n.pacar ? n.pacar.i : n.i)) % a.length]; };
  if (w.hari === 6 && j >= 18.5 && j < (n.peran === "murid" ? 21 : 23)) return "pantai"; // malam minggu
  if (n.peran === "pemuda") {
    if (j >= (w.hari === 6 ? 24 : 23.5) || j < 6) return "tidur";
    if (j < 8) return "teras";
    if (libur && j < 10) return "gereja";
    if (j >= 19) return pilih(["nongkrong", "kafe", "taman", "nongkrong"]);
    return pilih(["kafe", "teras", "taman", "warung"]);
  }
  if (n.peran === "begadang") { if (j >= 2 && j < 9) return "tidur"; if (j >= 21 || j < 2) return pilih(["warung", "warung", "taman"]); }
  else if (j >= 21 || j < 5) return "tidur";
  if (j < 6.25) return "teras";
  if (libur && j >= 8 && j < 10) return "gereja";
  if (j >= 18 && j < 19) return "teras";
  if (j >= 19) return pilih(n.peran === "murid" ? ["nonton", "teras"] : ["nonton", "warung", "kafe", "teras"]);
  if (n.peran === "murid") {
    if (!libur && j >= 6.25 && j < 12.5) return j >= 9.5 && j < 10 ? "kantin" : "kelas";
    if (j >= 15.5 && j < 18) return "lapang";
    return j < 15.5 ? pilih(["teras", "nonton", "taman"]) : "teras";
  }
  if (n.peran === "guru") { if (!libur && j < 13) return j >= 9.5 && j < 10 ? "kantin" : "ajar"; return pilih(["teras", "taman", "warung"]); }
  if (n.peran === "pekerja") {
    if (!libur && j >= 7 && j < 17) { if (j >= 12 && j < 13) return "rapat"; if (j < 8) return "meja"; return pilih(["meja", "meja", "meja", "rapat", "meja"]); }
    return pilih(["teras", "taman", "warung"]);
  }
  return pilih(["taman", "warung", "teras", "taman"]);
}
function cariTempat(n, nama) {
  if (nama === "tidur" || nama === "teras" || nama === "nonton") return tempatRumah(n, nama);
  var a = R.dunia[nama], i = nama === "kelas" ? n.no : nama === "ajar" ? n.no : nama === "meja" ? n.no : nama === "gereja" ? a.length - 1 - n.i : n.i;
  return a[((i % a.length) + a.length) % a.length];
}
function taruh(n, pl) { n.at = pl; n.tujuan = pl; n.path = []; n.x = pl.x; n.z = pl.z; n.yaw = pl.rot; n.ride = false; if (n.motor) { var q = pl.area === "kerja" || pl.area === "sekolah" ? n.parkir : n.garasi; n.motor.position.set(q.x, GY, q.z); } }
function resetResidents() { var N = R.npc; if (!N) return; N.list.forEach(function (n) { taruh(n, cariTempat(n, jadwal(n, jamNow(), 0))); }); }
function buildResidents(W, L) {
  R.jalur = jalurNodes(L); R.dunia = dunia(L);
  var warna = [0xe03131, 0x1c7ed6, 0x40c057, 0xfab005, 0x7048e8, 0xf06595, 0x22b8cf, 0xff8c42];
  var peran = [], i; for (i = 0; i < 8; i++) peran.push("murid"); for (i = 0; i < 3; i++) peran.push("guru"); for (i = 0; i < 8; i++) peran.push("pekerja"); peran.push("santai", "santai", "santai", "begadang", "begadang"); for (i = 0; i < 8; i++) peran.push("pemuda"); peran.push("tua", "tua", "tua", "tua");
  var hitung = {}, N = R.npc = { list: [], match: null }, m = L.maxZ;
  peran.forEach(function (p, idx) {
    var rumah = idx % (BARIS * 3), n = makeNpc(W, 0, 0, warna[idx % 8], p === "murid" ? 0.75 : 1);
    n.i = idx; n.peran = p; n.no = hitung[p] || 0; hitung[p] = n.no + 1; n.rumah = rumah; n.kamar = Math.floor(idx / (BARIS * 3)); n.telat = ((idx * 7) % 12) / 60; n.v = 2 + (idx % 4) * 0.25; n.jeda = 0; n.nextChat = 0;
    var hp = rumahPos(rumah);
    n.garasi = { x: hp.x + 4.6, z: hp.z + 3 + n.kamar * -6 };
    n.parkir = p === "pekerja" ? { x: 45 + (n.no % 2) * 1.6, z: 11 + Math.floor(n.no / 2) * 1.6 } : { x: -12 + n.no * 2, z: m + 11 };
    if (p === "guru") n.motor = makeMotor(W, warna[(idx + 3) % 8]);
    if (p === "pekerja") { if (n.no % 4 === 0) { var mb = new T.Group(); mb.userData.hidup = true; W.add(mb); car(mb, 0, 0, warna[(idx + 1) % 8]); mb.children[0].position.y = 0; n.motor = mb; n.mobil = true; } else n.motor = makeMotor(W, warna[(idx + 5) % 8]); }
    if (p === "tua") box(n.g, 0.42, 0.16, 0.4, 0xd5d5d5, 0, 1.83, 0.01);
    if (p === "pemuda" && n.no % 2) { box(n.g, 0.44, 0.45, 0.12, 0x2b1d14, 0, 1.55, 0.2); }
    if ((p === "pemuda" || p === "tua") && n.no % 2) n.pacar = N.list[idx - 1];
    N.list.push(n);
  });
  resetResidents();
  buildMatch(W, L);
}

/* ---------- HP ---------- */
function modeHp(i, t) { var k = (Math.floor(t / 17) + i * 5) % 7; return k === 0 ? "telp" : k === 3 ? "main" : ""; }
function pakaiHp(n, t) {
  var boleh = !n.ride && n.g.visible && !(n.at.jenis && /tidur|kerja|belajar|ajar|makan|bola|gereja/.test(n.at.jenis) && !n.path.length);
  var m = boleh ? modeHp(n.i, t) : ""; if (n.path.length && m === "main") m = "";
  n.hp.visible = !!m; n.mhp = m; n.armR.rotation.z = 0;
  if (m === "telp") { n.armR.rotation.x = 2.55; n.armR.rotation.z = 0.38; }
  else if (m === "main") { n.armR.rotation.x = 1.15; n.armL.rotation.x = 1.0; }
}

/* ---------- pertandingan bola ---------- */
function papanSkor(M, teks) { if (M.papan) { M.W.remove(M.papan); M.papan.material.map.dispose(); M.papan.material.dispose(); } var t = textSprite(teks, { w: 520, h: 76, fs: 34, stroke: "#fab005", sw: 7 }); t.position.set(-13, 4, M.z - 4); M.W.add(t); M.papan = t; }
function buildMatch(W, L) {
  var z = schoolRect(L).z0 + 13, b = ball(W, 0.24, 0xffffff, -13, 0.15, z); b.userData.hidup = true;
  R.npc.match = { W: W, z: z, bola: b, x: -13, bz: z, vx: 0, vz: 0, skor: [0, 0], jeda: 2, waktu: 0, main: false, teks: "" };
}
function updateMatch(dt, t, pemain) {
  var M = R.npc.match, X0 = -21.2, X1 = -4.8;
  var main = pemain.length >= 4;
  if (main && !M.main) { M.skor = [0, 0]; M.waktu = 0; M.jeda = 3; M.teks = "Kick off!"; }
  M.main = main; M.bola.visible = main;
  if (!main) { if (M.teks !== "Lapangan") { M.teks = "Lapangan"; papanSkor(M, "Lapangan bola"); } return; }
  var skor = "Merah " + M.skor[0] + " - " + M.skor[1] + " Biru";
  if (M.jeda > 0) { M.jeda -= dt; M.x = -13; M.bz = M.z; M.vx = M.vz = 0; }
  else M.waktu += dt;
  if (M.waktu > 100) { var hasil = M.skor[0] === M.skor[1] ? "Seri" : M.skor[0] > M.skor[1] ? "Merah menang" : "Biru menang"; M.akhir = skor + " · " + hasil; M.waktu = 0; M.skor = [0, 0]; M.jeda = 12; }
  var label = M.jeda > 3 && M.akhir ? M.akhir : M.gol && M.jeda > 0 ? "GOOOL! " + skor : skor;
  if (label !== M.teks) { M.teks = label; papanSkor(M, label); }
  if (M.jeda <= 0) { M.gol = false; M.akhir = ""; }
  pemain.forEach(function (n, k) {
    var tim = k % 2, kiper = k < 2, homeX = tim ? X1 - 0.8 : X0 + 0.8, tx, tz;
    n.g.visible = true;
    if (M.jeda > 0) { tx = kiper ? homeX : -13 + (tim ? 2 : -2) + Math.floor(k / 2); tz = M.z + (k < 2 ? 0 : (Math.floor(k / 2) - 2) * 1.8); }
    else if (kiper) { tx = homeX; tz = clamp(M.bz, M.z - 1.5, M.z + 1.5); }
    else {
      var terdekat = pemain.every(function (o, j) { return j === k || j < 2 || j % 2 !== tim || Math.hypot(o.x - M.x, o.z - M.bz) >= Math.hypot(n.x - M.x, n.z - M.bz); });
      tx = terdekat ? M.x : clamp(M.x + (tim ? 3.5 : -3.5), X0 + 1, X1 - 1); tz = terdekat ? M.bz : M.z + (Math.floor(k / 2) % 2 ? 2.4 : -2.4);
    }
    var dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz), v = (kiper ? 1.7 : 3.1 + (k % 3) * 0.2) * dt, gerak = d > 0.15;
    if (gerak) { n.x += dx / d * Math.min(v, d); n.z += dz / d * Math.min(v, d); n.yaw = Math.atan2(-dx, -dz); }
    n.g.position.set(n.x, GY, n.z); n.g.rotation.set(0, n.yaw, 0); ayun(n, gerak ? Math.sin(t * 11 + k) * 0.8 : 0);
    if (M.gol && M.jeda > 0 && tim === M.pencetak) { n.armL.rotation.x = n.armR.rotation.x = 3; n.g.position.y = GY + Math.abs(Math.sin(t * 8 + k)) * 0.4; }
    if (M.jeda <= 0 && Math.hypot(n.x - M.x, n.z - M.bz) < 0.55 && Math.hypot(M.vx, M.vz) < (kiper ? 14 : 4)) {
      var gx = (tim ? X0 : X1) - M.x, gz = M.z + (Math.random() - 0.5) * 4.6 - M.bz, gd = Math.hypot(gx, gz) || 1, kuat = 5 + Math.random() * 6;
      M.vx = gx / gd * kuat; M.vz = gz / gd * kuat;
    }
  });
  if (M.jeda <= 0) {
    M.x += M.vx * dt; M.bz += M.vz * dt; M.vx *= 1 - dt * 0.7; M.vz *= 1 - dt * 0.7;
    if (M.bz < M.z - 3.8 || M.bz > M.z + 3.8) { M.vz *= -1; M.bz = clamp(M.bz, M.z - 3.8, M.z + 3.8); }
    if (M.x < X0 || M.x > X1) {
      if (Math.abs(M.bz - M.z) < 1.6) { M.pencetak = M.x < X0 ? 1 : 0; M.skor[M.pencetak]++; M.gol = true; M.jeda = 4; }
      else { M.vx *= -0.8; M.x = clamp(M.x, X0, X1); }
    }
  }
  M.bola.position.set(M.x, 0.12, M.bz);
}

/* ---------- gerak warga ---------- */
function gerakNpc(n, dt, t) {
  var g = n.g;
  if (n.jeda > 0) { n.jeda -= dt; ayun(n, 0); g.position.set(n.x, GY, n.z); g.rotation.set(0, n.yaw, 0); n.armR.rotation.x = 0.5 + Math.sin(t * 5 + n.i) * 0.35; return false; }
  if (n.path.length) {
    var wp = n.path[0], dx = wp.x - n.x, dz = wp.z - n.z, d = Math.hypot(dx, dz), v = (wp.ride ? (n.mobil ? 10 : 8.5) : n.v) * (R.clock && R.clock.mode === "cepat" ? 3 : 1) * dt;
    n.ride = !!wp.ride;
    if (d <= v) { n.x = wp.x; n.z = wp.z; n.path.shift(); if (!n.path.length) { n.at = n.tujuan; n.yaw = n.at.rot; n.ride = false; } }
    else { n.x += dx / d * v; n.z += dz / d * v; n.yaw = Math.atan2(-dx, -dz); if (n.ride && n.motor) { n.motor.position.set(n.x, GY, n.z); n.motor.rotation.y = Math.atan2(-dz, dx); } }
    g.rotation.set(0, n.yaw, 0); g.visible = !(n.ride && n.mobil);
    if (n.ride) { n.legL.rotation.x = n.legR.rotation.x = 1.3; n.armL.rotation.x = n.armR.rotation.x = 1.1; g.position.set(n.x, GY + 0.05, n.z); }
    else { g.position.set(n.x, GY + Math.abs(Math.sin(t * n.v * 4 + n.i)) * 0.04, n.z); ayun(n, Math.sin(t * n.v * 4 + n.i) * 0.6); }
    return false;
  }
  var pl = n.at; g.visible = true;
  if (pl.pose === "tidur") { g.rotation.set(0, 0, Math.PI / 2); g.position.set(n.x + 0.95 * n.skala, 0.72, n.z); ayun(n, 0); return true; }
  g.rotation.set(0, n.yaw, 0);
  if (pl.pose === "duduk") { g.position.set(n.x, GY - 0.25 * n.skala, n.z); n.legL.rotation.x = n.legR.rotation.x = Math.PI / 2; n.armL.rotation.x = n.armR.rotation.x = 0.7; }
  else { g.position.set(n.x, GY + Math.sin(t * 2 + n.i) * 0.012, n.z); ayun(n, 0); }
  if (pl.jenis === "kerja" || pl.jenis === "belajar") { n.armL.rotation.x = 1.1; n.armR.rotation.x = 1.1 + Math.sin(t * 9 + n.i) * 0.12; }
  else if (pl.jenis === "ajar") n.armR.rotation.x = 1.6 + Math.sin(t * 2.4 + n.i) * 0.6;
  else if (pl.jenis === "makan") n.armR.rotation.x = 0.8 + Math.max(0, Math.sin(t * 3 + n.i)) * 1.2;
  return true;
}
function updateResidents(t) {
  var N = R.npc; if (!N) return;
  var dt = clamp(t - (N.t || t), 0, 0.05); N.t = t;
  var w = jamNow(), giliran = Math.floor(t / 45), pemain = [];
  N.list.forEach(function (n) {
    var nama = jadwal(n, w, giliran);
    if (!n.path.length) { var pl = cariTempat(n, nama); if (pl.x !== n.at.x || pl.z !== n.at.z) { n.tujuan = pl; n.path = rute(n, pl); n.jeda = 0; balon(n, n.g, null); } }
    if (nama === "lapang" && !n.path.length && n.at.jenis === "bola") { pemain.push(n); return; }
    var p = n.pacar;
    if (p && p.path.length && !p.ride && n.path.length && n.tujuan.area === p.tujuan.area) { // gandengan: ikut di samping
      n.x = p.x + Math.cos(p.yaw) * 0.75; n.z = p.z - Math.sin(p.yaw) * 0.75; n.yaw = p.yaw;
      n.path = [n.tujuan]; n.diam = false; n.g.visible = true; n.g.position.set(n.x, GY, n.z); n.g.rotation.set(0, n.yaw, 0);
      var ay = p.jeda > 0 ? 0 : Math.sin(t * p.v * 4) * 0.6; ayun(n, ay); n.armL.rotation.x = 0.15; p.armR.rotation.x = 0.15; n.hp.visible = false;
    } else { n.diam = gerakNpc(n, dt, t); pakaiHp(n, t); }
  });
  updateMatch(dt, t, pemain);
  pemain.forEach(function (n) { n.diam = true; });
  // dua orang yang berpapasan berhenti sebentar untuk ngobrol
  for (var a = 0; a < N.list.length; a++) {
    var n = N.list[a];
    if (n.path.length && !n.ride && n.jeda <= 0 && t > (n.sapa || 0)) for (var b = a + 1; b < N.list.length; b++) {
      var o = N.list[b];
      if (o.path.length && !o.ride && o.jeda <= 0 && t > (o.sapa || 0) && Math.hypot(o.x - n.x, o.z - n.z) < 1.6) {
        n.jeda = o.jeda = 6; n.sapa = o.sapa = t + 45; n.yaw = Math.atan2(n.x - o.x, n.z - o.z); o.yaw = Math.atan2(o.x - n.x, o.z - n.z); n.nextChat = t; o.nextChat = t + 3; break;
      }
    }
    if (!n.nextChat) n.nextChat = t + 1 + Math.random() * 14;
    if (t >= n.nextChat) {
      if (n.chat) { balon(n, n.g, null); n.nextChat = t + (n.jeda > 0 ? 3 : 8 + Math.random() * 14); }
      else if (!n.ride) { var jenis = n.mhp === "telp" ? "telp" : n.pacar && Math.random() < 0.6 ? "sayang" : n.jeda > 0 || n.path.length ? "umum" : n.at.jenis === "bola" && !R.npc.match.main ? "umum" : n.at.jenis; balon(n, n.g, kalimat(jenis), 2.5); n.nextChat = t + 3; }
      else n.nextChat = t + 3;
    }
  }
}

/* ---------- mode main: jalan sendiri pakai analog ---------- */
function solidBoxes(f) {
  R.world.updateMatrixWorld(true);
  var root = f < 0 ? R.world : R.floors[f], base = f < 0 ? 0 : f * FH, out = [];
  (function scan(g) {
    g.children.forEach(function (c) {
      if (R.floors.indexOf(c) >= 0 || c.userData.hidup) return;
      if (c.isMesh) { var b = new T.Box3().setFromObject(c); if (b.max.y - base > 0.45 && b.min.y - base < 1.4) out.push(b); }
      scan(c);
    });
  })(root);
  return out;
}
function playBlocked(x, z) {
  var P = R.play, L = R.L, r = 0.24;
  if (x < L.out.minX || x > L.out.maxX || z < L.out.minZ || z > L.out.maxZ) return true;
  if (P.f < 0 && x > L.minX - 0.6 && x < L.maxX + 0.6 && z > L.minZ - 0.6 && z < L.maxZ + 0.6) return true;
  if (P.f >= 0 && (x < L.minX + r || x > L.maxX - r || z < L.minZ + r || z > L.maxZ - r)) return true;
  return P.solid.some(function (b) { return x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r; });
}
function playGo(f) { // f: 0..2 lantai, -1 halaman
  var P = R.play, L = R.L; P.f = f;
  setFloor(f < 0 ? 2 : f); showCeiling(f);
  P.solid = solidBoxes(f);
  if (f < 0) { P.x = 0; P.z = L.maxZ + 1.6; P.yaw = 0; }
  else { P.x = 0; P.z = L.pz0 + 3.4; P.yaw = 0; }
  P.pitch = -0.05;
}
function labelDepth(on) { R.scene.traverse(function (o) { if (o.isSprite) { o.material.depthTest = on; o.material.needsUpdate = true; } }); }
function startPlay() {
  if (!R.ok || !R.L || R.play) return;
  closeAgentCard();
  if (!R.fp) R.fp = new T.PerspectiveCamera(70, 1, 0.1, 300);
  var st = $("#stage"), P = R.play = { jx: 0, jy: 0, keys: {}, view: R.view };
  var ui = P.ui = h("div", ""); ui.style.cssText = "position:absolute;inset:0;z-index:4;touch-action:none;user-select:none";
  var bar = h("div", ""); bar.style.cssText = "position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;flex-wrap:wrap";
  [[2, "L3"], [1, "L2"], [0, "L1"], [-1, "Halaman"]].forEach(function (f) { var b = h("button", "btn small", f[1]); b.type = "button"; b.onclick = function () { playGo(f[0]); }; bar.appendChild(b); });
  var keluar = h("button", "btn small danger", "Keluar"); keluar.type = "button"; keluar.style.marginLeft = "auto"; keluar.onclick = stopPlay; bar.appendChild(keluar);
  var info = P.info = h("div", ""); info.style.cssText = "position:absolute;left:50%;top:56px;transform:translateX(-50%);background:rgba(11,10,24,.82);padding:6px 12px;border-radius:12px;font-size:12px;white-space:nowrap;display:none";
  var alas = h("div", ""); alas.style.cssText = "position:absolute;left:22px;bottom:26px;width:132px;height:132px;border-radius:50%;background:rgba(11,10,24,.45);border:2px solid rgba(255,255,255,.7);touch-action:none";
  var knob = h("div", ""); knob.style.cssText = "position:absolute;left:37px;top:37px;width:54px;height:54px;border-radius:50%;background:rgba(255,255,255,.9);pointer-events:none"; alas.appendChild(knob);
  var tip = h("div", "", "Geser layar untuk menoleh"); tip.style.cssText = "position:absolute;right:14px;bottom:30px;font-size:11px;background:rgba(11,10,24,.6);padding:5px 9px;border-radius:9px;pointer-events:none";
  [bar, info, alas, tip].forEach(function (e) { ui.appendChild(e); });
  var joy = null, look = null;
  function geser(e) { var r = alas.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy), m = 48; if (d > m) { dx *= m / d; dy *= m / d; } P.jx = dx / m; P.jy = dy / m; knob.style.transform = "translate(" + dx + "px," + dy + "px)"; }
  alas.onpointerdown = function (e) { e.stopPropagation(); joy = e.pointerId; alas.setPointerCapture(joy); geser(e); };
  alas.onpointermove = function (e) { if (e.pointerId === joy) geser(e); };
  alas.onpointerup = alas.onpointercancel = function (e) { if (e.pointerId !== joy) return; joy = null; P.jx = P.jy = 0; knob.style.transform = ""; };
  ui.onpointerdown = function (e) { if (e.target !== ui || look) return; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; ui.setPointerCapture(e.pointerId); };
  ui.onpointermove = function (e) { if (!look || e.pointerId !== look.id) return; P.yaw -= (e.clientX - look.x) * 0.006; P.pitch = clamp(P.pitch - (e.clientY - look.y) * 0.004, -0.9, 0.7); look.x = e.clientX; look.y = e.clientY; };
  ui.onpointerup = ui.onpointercancel = function (e) { if (look && e.pointerId === look.id) look = null; };
  P.kd = function (e) { P.keys[e.key.toLowerCase()] = e.type === "keydown"; };
  window.addEventListener("keydown", P.kd); window.addEventListener("keyup", P.kd);
  st.appendChild(ui);
  $("#statusbar").style.display = "none"; var fb = $("#floorbar"); if (fb) fb.style.display = "none";
  labelDepth(true); playGo(2); if ($("#jambar")) $("#jambar").style.display = "none";
}
function stopPlay() {
  var P = R.play; if (!P) return;
  window.removeEventListener("keydown", P.kd); window.removeEventListener("keyup", P.kd);
  P.ui.remove(); R.play = null; showCeiling(-1); if ($("#jambar")) $("#jambar").style.display = "flex";
  $("#statusbar").style.display = ""; var fb = $("#floorbar"); if (fb) fb.style.display = "flex";
  labelDepth(false); setFloor(P.view);
}
function updatePlay(dt, t) {
  var P = R.play, k = P.keys;
  var maju = -P.jy + (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0), samping = P.jx + (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
  var sin = Math.sin(P.yaw), cos = Math.cos(P.yaw), v = 4.2 * dt;
  var nx = P.x + (-sin * maju + cos * samping) * v, nz = P.z + (-cos * maju - sin * samping) * v;
  if (!playBlocked(nx, P.z)) P.x = nx;
  if (!playBlocked(P.x, nz)) P.z = nz;
  var jalan = Math.abs(maju) + Math.abs(samping) > 0.1;
  var st = $("#stage"), asp = st.clientWidth / (st.clientHeight || 1), cam = R.fp;
  if (Math.abs(cam.aspect - asp) > 0.001) { cam.aspect = asp; cam.updateProjectionMatrix(); }
  cam.position.set(P.x, (P.f < 0 ? GY : P.f * FH) + 1.6 + (jalan ? Math.sin(t * 10) * 0.04 : 0), P.z);
  cam.rotation.set(P.pitch, P.yaw, 0, "YXZ");
  var dekat = null, jarak = 2.6;
  Object.keys(R.avatars).forEach(function (id) { var a = R.avatars[id]; if (!a.agent || !a.group.visible) return; var d = a.group.position.distanceTo(new T.Vector3(P.x, a.group.position.y, P.z)); if (d < jarak && Math.abs(a.group.position.y + 1.6 - cam.position.y) < 1.5) { jarak = d; dekat = a; } });
  P.info.style.display = dekat ? "block" : "none";
  if (dekat) P.info.textContent = dekat.agent.name + " · " + (dekat.status === "gereja" ? "Gereja" : dekat.status === "pantai" ? "Di pantai" : (ST[dekat.status] || ST.istirahat).label || dekat.status);
}

/* ---------- pilihan lantai ---------- */
function setFloor(v) {
  R.view = v;
  if (!R.floors) return;
  R.floors.forEach(function (g, i) { g.visible = i <= v; g.traverse(function (o) { if (o.isSprite) o.visible = i === v; }); });
  R.renderer.shadowMap.needsUpdate = true;
  var bar = $("#floorbar");
  if (!bar) {
    bar = h("div", ""); bar.id = "floorbar"; bar.style.cssText = "position:absolute;left:8px;top:8px;display:flex;flex-direction:column;gap:6px;z-index:2";
    [[2, "L3 Kantor"], [1, "L2 Santai"], [0, "L1 Dapur"]].forEach(function (f) {
      var b = h("button", "btn small", f[1]); b.type = "button"; b.setAttribute("data-f", f[0]); b.onclick = function () { setFloor(f[0]); }; bar.appendChild(b);
    });
    var main = h("button", "btn small primary", "\uD83C\uDFAE Main"); main.type = "button"; main.onclick = startPlay; bar.appendChild(main);
    $("#stage").appendChild(bar);
  }
  Array.prototype.forEach.call(bar.children, function (b) { if (b.hasAttribute("data-f")) b.classList.toggle("primary", +b.getAttribute("data-f") === v); });
}

/* ---------- halaman luar: taman, air terjun, parkir ---------- */
function geoCache(k, make) { return R.geo[k] || (R.geo[k] = make()); }
function cyl(p, r, hh, c, x, y, z, seg) { var m = new T.Mesh(geoCache("cy" + r + "," + hh + "," + (seg || 12), function () { return new T.CylinderGeometry(r, r, hh, seg || 12); }), mat(c)); m.position.set(x, y, z); p.add(m); return m; }
function ball(p, r, c, x, y, z) { var m = new T.Mesh(geoCache("ic" + r, function () { return new T.IcosahedronGeometry(r, 0); }), mat(c, { flatShading: true })); m.position.set(x, y, z); p.add(m); return m; }
var GY = -0.13; // tinggi permukaan tanah
function tree(p, x, z, s) {
  cyl(p, 0.2 * s, 1.2 * s, 0x7a5232, x, GY + 0.6 * s, z, 8);
  ball(p, 0.95 * s, 0x3f9e4d, x, GY + 1.75 * s, z); ball(p, 0.65 * s, 0x55bd5f, x + 0.3 * s, GY + 2.45 * s, z + 0.1 * s);
}
function flowers(p, x, z, w, d) {
  box(p, w, 0.14, d, 0x6b4a32, x, GY + 0.07, z);
  var cols = [0xff5d8f, 0xffd43b, 0xffffff, 0xb197fc, 0xff8c42], n = 0;
  for (var i = -w / 2 + 0.25; i < w / 2; i += 0.45) for (var j = -d / 2 + 0.25; j < d / 2; j += 0.45) { ball(p, 0.13, cols[(n++) % cols.length], x + i, GY + 0.28, z + j); }
}
function bench(p, x, z, turn) {
  var g = new T.Group(); g.position.set(x, GY, z); g.rotation.y = turn || 0; p.add(g);
  box(g, 1.8, 0.1, 0.55, 0xa8713f, 0, 0.45, 0); box(g, 1.8, 0.5, 0.08, 0xa8713f, 0, 0.78, -0.26);
  [-0.75, 0.75].forEach(function (lx) { box(g, 0.1, 0.45, 0.5, 0x3d3b52, lx, 0.22, 0); });
}
function lamp(p, x, z) {
  cyl(p, 0.07, 2.4, 0x3d3b52, x, GY + 1.2, z, 8); ball(p, 0.26, 0xfff3bf, x, GY + 2.5, z).material = R.lampMat;
  var halo = new T.Mesh(geoCache("halo", function () { return new T.SphereGeometry(0.75, 10, 8); }), R.halo); halo.position.set(x, GY + 2.5, z); p.add(halo);
  var m = new T.Mesh(geoCache("pijar", function () { return new T.CircleGeometry(2.4, 20); }), R.pijar); m.rotation.x = -Math.PI / 2; m.position.set(x, GY + 0.1, z); p.add(m);
}
function car(p, x, z, color) {
  var g = new T.Group(); g.position.set(x, GY, z); p.add(g);
  box(g, 3.0, 0.55, 1.5, color, 0, 0.55, 0); box(g, 1.6, 0.5, 1.38, color, -0.2, 1.07, 0);
  box(g, 1.3, 0.34, 1.41, 0x9fd4ff, -0.2, 1.08, 0); box(g, 1.63, 0.3, 1.1, 0x9fd4ff, -0.2, 1.08, 0);
  box(g, 0.06, 0.16, 0.3, 0xfff3bf, 1.52, 0.6, -0.45); box(g, 0.06, 0.16, 0.3, 0xfff3bf, 1.52, 0.6, 0.45);
  [[-0.95, -0.76], [0.95, -0.76], [-0.95, 0.76], [0.95, 0.76]].forEach(function (w) { var t = cyl(g, 0.32, 0.22, 0x1e1e28, w[0], 0.32, w[1], 14); t.rotation.x = Math.PI / 2; });
}
function waterTexture() {
  var c = document.createElement("canvas"); c.width = 64; c.height = 128; var g = c.getContext("2d");
  g.fillStyle = "#4bb8ee"; g.fillRect(0, 0, 64, 128);
  for (var i = 0; i < 90; i++) { g.fillStyle = i % 3 ? "rgba(255,255,255,.55)" : "rgba(190,235,255,.8)"; g.fillRect((i * 29) % 64, (i * 47) % 128, 2 + i % 3, 10 + (i * 7) % 22); }
  var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function buildOutdoor(W, L) {
  var o = L.out, cx = (o.minX + o.maxX) / 2, cz = (o.minZ + o.maxZ) / 2, ow = o.maxX - o.minX, od = o.maxZ - o.minZ;
  R.water = { foam: [], tex: null };
  // tanah berumput
  box(W, ow, 0.5, od, 0x74c365, cx, GY - 0.25, cz); box(W, ow - 0.3, 0.5, od - 0.3, 0x8a6544, cx, GY - 0.75, cz);
  // jalan setapak batu di sekeliling taman
  box(W, 21, 0.04, 1.6, 0xd9d2c3, 0, GY + 0.02, L.minZ - 1.6); box(W, 1.6, 0.05, L.maxZ - L.minZ + 3, 0xd9d2c3, -11.4, GY + 0.025, (L.minZ + L.maxZ) / 2 - 1);
  box(W, 1.6, 0.04, 16, 0xd9d2c3, 0, GY + 0.03, L.minZ - 10);

  // ----- air terjun (di belakang gedung) -----
  var back = -26.4;
  [[-6.2, 2.6, 2.4, 0x8d8a86], [-3.9, 3.8, 2.2, 0x7b7874], [0, 4.6, 2.0, 0x6f6c69], [3.9, 3.6, 2.2, 0x807d79], [6.2, 2.2, 2.4, 0x938f8a]].forEach(function (k, i) {
    var wd = i === 2 ? 5.8 : 2.6; box(W, wd, k[1], k[2], k[3], k[0], GY + k[1] / 2, back);
    ball(W, 0.95, k[3], k[0] + (i < 2 ? -0.5 : i > 2 ? 0.5 : -2.6), GY + k[1], back);
  });
  tree(W, -8.6, back + 0.4, 0.9); tree(W, 8.6, back + 0.6, 1.1);
  var tex = R.water.tex = waterTexture();
  var fall = new T.Mesh(geoCache("fall", function () { return new T.PlaneGeometry(3.2, 4.45); }), new T.MeshBasicMaterial({ map: tex }));
  fall.position.set(0, GY + 2.33, back + 1.02); fall.userData.ownMat = true; W.add(fall);
  box(W, 3.2, 0.1, 1.9, 0x7fd0f5, 0, GY + 4.62, back);
  // kolam + tepian batu
  var pz = back + 3.6;
  box(W, 8.6, 0.12, 5.0, 0x3aa8e0, 0, GY + 0.06, pz);
  for (var i = -4.4; i <= 4.4; i += 0.8) ball(W, 0.4, 0xa29d96, i, GY + 0.12, pz + 2.6);
  for (var j = -2.0; j <= 2.0; j += 0.8) { ball(W, 0.4, 0x97928b, -4.5, GY + 0.12, pz + j); ball(W, 0.4, 0x97928b, 4.5, GY + 0.12, pz + j); }
  [[-2.6, 0.9], [2.4, 1.4], [3.1, -0.4]].forEach(function (q) { cyl(W, 0.35, 0.05, 0x3f9e4d, q[0], GY + 0.15, pz + q[1], 10); ball(W, 0.12, 0xff8fb3, q[0], GY + 0.25, pz + q[1]); });
  for (var f = 0; f < 14; f++) { var b = ball(W, 0.22, 0xffffff, ((f * 7) % 14 - 7) * 0.22, GY + 0.15, back + 1.25 + (f % 3) * 0.22); R.water.foam.push(b); }

  // ----- taman -----
  [-8.4, 8.4].forEach(function (x) { flowers(W, x, L.minZ - 4.2, 3.2, 1.4); lamp(W, x, L.minZ - 2.7); });
  bench(W, -7.6, L.minZ - 7, 0.5); bench(W, 7.6, L.minZ - 7, -0.5);
  [[-15.5, -16], [-12, -9], [12.5, -15], [17, -10], [13, -6], [19.5, -16]].forEach(function (p, i) { tree(W, p[0], p[1], i % 2 ? 1.1 : 0.85); });
  var k = 0;
  for (var z = L.minZ + 1; z < L.maxZ - 1; z += 4.2) {
    tree(W, -15.8 + (k % 2) * 1.2, z, k % 2 ? 0.85 : 1.1);
    if (k % 2) bench(W, -13.3, z + 1.8, Math.PI / 2); else flowers(W, -13.3, z + 1.8, 1.2, 2.2);
    k++;
  }

  // ----- parkir -----
  var PK = new T.Group(); PK.position.x = 16; W.add(PK);
  var p0 = 2, p1 = L.maxZ - 0.5, mid = (p0 + p1) / 2, len = p1 - p0;
  box(PK, 9.4, 0.06, len, 0x565866, 16, GY + 0.03, mid);
  box(PK, 0.18, 0.2, len, 0xe8e6de, 11.2, GY + 0.1, mid);
  var colors = [0xe03131, 0x1c7ed6, 0xf8f9fa, 0xfab005, 0x7048e8, 0x2b2b35], n = 0;
  for (var sz = p0 + 0.3; sz <= p1 - 0.2; sz += 2.4) {
    box(PK, 4, 0.02, 0.1, 0xffffff, 18.4, GY + 0.07, sz);
    if (sz + 2.4 <= p1 && n % 4 !== 2) car(PK, 18.3, sz + 1.2, colors[n % colors.length]);
    n++;
  }
  for (var az = p0 + 1.5; az < p1 - 1; az += 2.6) box(PK, 0.12, 0.02, 1.3, 0xffd43b, 13.6, GY + 0.07, az);
  lamp(PK, 21.2, p0 - 0.8); lamp(PK, 11.2, p0 - 0.8);
  // tanda P
  cyl(PK, 0.07, 2, 0x3d3b52, 12, GY + 1, p0 - 1.2, 8);
  var sign = textSprite("P  Parkir", { w: 260, h: 72, bg: "#1c7ed6", stroke: "#ffffff", sw: 2.2 }); sign.position.set(12, GY + 2.4, p0 - 1.2); PK.add(sign);
  buildChurch(W, L);
  buildRoad(W, L);
  buildSchool(W, L);
  buildBranch(W, L);
  buildHomes(W, L);
  buildNight(W, L);
}
function applySun(L) {
  var o = L.out, cx = (o.minX + o.maxX) / 2, cz = (o.minZ + o.maxZ) / 2, ext = Math.hypot(o.maxX - o.minX, o.maxZ - o.minZ) / 2 + 2;
  var sun = R.sun, c = sun.shadow.camera;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx + 66, 126, cz - 12);
  c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 340; c.updateProjectionMatrix();
  R.world.traverse(function (m) { if (m.isMesh) { var mt = m.material; m.receiveShadow = true; m.castShadow = !mt.transparent && !mt.isMeshBasicMaterial; } });
  R.renderer.shadowMap.needsUpdate = true;
}
function updateOutdoor(t) {
  if (!R.water) return;
  if (R.water.tex) R.water.tex.offset.y = (t * 0.7) % 1;
  R.water.foam.forEach(function (b, i) { var s = 0.7 + 0.5 * Math.abs(Math.sin(t * 4 + i * 1.7)); b.scale.set(s, s, s); });
}

/* ---------- avatar ---------- */
function makeAvatar(a) {
  var av = { id: a.id, group: new T.Group(), pos: new T.Vector3(), yaw: 0, tyaw: 0, path: [], zone: "corr", sitK: 0, sitTo: 0, sy: 0.3, status: a.status, ph: Math.random() * 6.28, key: "", placed: false, wanderT: 0, bubbleTxt: "", label: null, labelKey: "" };
  var g = av.group, skin = hexNum(a.skin || "#f1c9a5"), shirt = hexNum(a.shirt || "#6c5ce7"), pants = 0x2a2850;
  av.body = new T.Group(); g.add(av.body);
  var mk = function (w, hh, d, c, x, y, z, p) { return box(p || av.body, w, hh, d, c, x, y, z); };
  mk(0.52, 0.66, 0.3, shirt, 0, 1.12, 0);
  av.head = new T.Group(); av.head.position.set(0, 1.58, 0); av.body.add(av.head);
  mk(0.36, 0.36, 0.34, skin, 0, 0, 0, av.head); mk(0.4, 0.14, 0.38, mix(shirt, 0.6, "#000000"), 0, 0.2, 0.01, av.head); mk(0.4, 0.22, 0.1, mix(shirt, 0.6, "#000000"), 0, 0.08, 0.15, av.head);
  mk(0.06, 0.06, 0.02, 0x15142e, -0.09, 0.0, -0.175, av.head); mk(0.06, 0.06, 0.02, 0x15142e, 0.09, 0.0, -0.175, av.head);
  var limb = function (x, y, w, hh, c) { var gr = new T.Group(); gr.position.set(x, y, 0); box(gr, w, hh, w + 0.02, c, 0, -hh / 2, 0); av.body.add(gr); return gr; };
  av.legL = limb(-0.13, 0.8, 0.2, 0.8, pants); av.legR = limb(0.13, 0.8, 0.2, 0.8, pants);
  av.armL = limb(-0.37, 1.4, 0.14, 0.58, shirt); av.armR = limb(0.37, 1.4, 0.14, 0.58, shirt);
  [av.armL, av.armR].forEach(function (arm) { box(arm, 0.15, 0.13, 0.17, skin, 0, -0.62, 0); });
  [av.legL, av.legR].forEach(function (leg) { box(leg, 0.22, 0.11, 0.34, 0x1c1b22, 0, -0.77, -0.06); });
  var gaya = String(a.id).split("").reduce(function (n, ch) { return n + ch.charCodeAt(0); }, 0) % 4, rambut = [0x2b1d14, 0x0f0f12, 0x7a4a21, 0x4a2c2a][gaya];
  if (gaya === 0) mk(0.42, 0.34, 0.12, rambut, 0, 0.02, 0.2, av.head);
  else if (gaya === 1) mk(0.2, 0.18, 0.2, rambut, 0, 0.34, 0.08, av.head);
  else if (gaya === 2) mk(0.44, 0.1, 0.44, rambut, 0, 0.27, 0, av.head);
  else mk(0.14, 0.4, 0.14, rambut, 0, -0.08, 0.26, av.head);
  var barang = function (parent) { var q = new T.Group(); q.visible = false; parent.add(q); return q; };
  var P = av.props = { cup: barang(av.armR), sendok: barang(av.armR), bet: barang(av.armR), stik: barang(av.armR), konsol: barang(av.body), hp: barang(av.armR) };
  box(P.hp, 0.14, 0.27, 0.06, 0x111111, 0, -0.66, -0.07); box(P.hp, 0.11, 0.21, 0.01, 0x74c0fc, 0, -0.66, -0.11);
  box(P.cup, 0.17, 0.19, 0.17, 0xffffff, 0, -0.74, -0.04); box(P.cup, 0.13, 0.03, 0.13, 0x6b3f1d, 0, -0.64, -0.04);
  box(P.sendok, 0.04, 0.34, 0.04, 0xced4da, 0, -0.84, 0); box(P.sendok, 0.1, 0.08, 0.05, 0xced4da, 0, -1.02, 0);
  box(P.bet, 0.3, 0.32, 0.05, 0xe03131, 0, -0.88, 0); box(P.bet, 0.07, 0.14, 0.05, 0xa8713f, 0, -0.69, 0);
  box(P.stik, 0.05, 1.5, 0.05, 0xd9a566, 0, -1.2, 0);
  box(P.konsol, 0.4, 0.13, 0.2, 0x212529, 0, 1.07, -0.5); box(P.konsol, 0.07, 0.04, 0.07, 0xe03131, 0.11, 1.15, -0.5); box(P.konsol, 0.07, 0.04, 0.07, 0x40c057, -0.11, 1.15, -0.5);
  var hit = new T.Mesh(new T.BoxGeometry(1.1, 2.2, 1.1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 1.1; hit.userData.agentId = a.id; g.add(hit); av.hit = hit;
  R.crowd.add(g);
  return av;
}
function setLabel(av, a) {
  var key = a.name + "|" + a.status + "|" + a.is_enabled;
  if (av.labelKey === key) return; av.labelKey = key;
  if (av.label) { av.group.remove(av.label); av.label.material.map.dispose(); av.label.material.dispose(); }
  var st = ST[a.status] || ST.istirahat;
  av.label = textSprite(a.name.split(" ")[0] + (a.is_enabled ? "" : " (off)"), { dot: st.color, stroke: "#4a45a0", w: 280, h: 64, fs: 30, sw: 1.5 }); av.label.position.y = 2.25; av.group.add(av.label);
}
var BUBBLE = { ngobrol: "💬", ngopi: "☕", makan: "🍜", istirahat: "Zzz…", main_game: "🎮" };
function setBubble(av, a) {
  var txt = BUBBLE[a.status] || (a.status === "kerja" && a.status_note ? a.status_note.slice(0, 26) : "");
  if (!a.is_enabled) txt = "Nonaktif";
  if (txt === av.bubbleTxt) return; av.bubbleTxt = txt;
  if (av.bubble) { av.group.remove(av.bubble); av.bubble.material.map.dispose(); av.bubble.material.dispose(); av.bubble = null; }
  if (!txt) return;
  av.bubble = textSprite(txt, { w: 300, h: 80, bg: "rgba(255,255,255,.96)", fg: "#1c1b38", stroke: "#cfcdf0", fs: txt.length < 4 ? 40 : 28, sw: txt.length < 4 ? 0.9 : 1.7 });
  av.bubble.position.y = 2.75; av.group.add(av.bubble);
}

function syncWorld() {
  if (!R.ok) return;
  var sig = S.divisions.map(function (d) { return d.slug + ":" + d.color + ":" + S.agents.filter(function (a) { return a.division_slug === d.slug; }).length; }).join("|");
  if (sig !== R.sig) { stopPlay(); R.sig = sig; buildWorld(); fitCamera(); Object.keys(R.avatars).forEach(function (id) { R.avatars[id].key = ""; R.avatars[id].placed = false; }); }
  if (!R.L) return;
  var seen = {};
  S.agents.forEach(function (a) { seen[a.id] = 1; if (!R.avatars[a.id]) R.avatars[a.id] = makeAvatar(a); });
  Object.keys(R.avatars).forEach(function (id) { if (!seen[id]) { R.crowd.remove(R.avatars[id].group); delete R.avatars[id]; } });
  R.hits = Object.keys(R.avatars).map(function (id) { return R.avatars[id].hit; });
  var counters = {}, divIdx = {};
  S.agents.slice().sort(function (x, y) { return x.slug < y.slug ? -1 : 1; }).forEach(function (a) {
    var av = R.avatars[a.id]; if (!av) return;
    setLabel(av, a); setBubble(av, a);
    var st = a.is_enabled ? a.status : "istirahat", tgt = null;
    divIdx[a.division_slug] = divIdx[a.division_slug] >= 0 ? divIdx[a.division_slug] + 1 : 0;
    var room = R.L.rooms[a.division_slug];
    if (st === "kerja" && room) {
      var dk = room.desks[divIdx[a.division_slug]];
      if (dk) tgt = { zone: room.slug, x: dk.x, z: dk.z + 1.0, rot: 0, sit: true, sy: 0.3, use: "pc:" + room.slug + ":" + divIdx[a.division_slug] };
      else tgt = { zone: room.slug, x: room.cx + (divIdx[a.division_slug] % 4 - 1.5) * 0.9, z: room.cz + 2.8, rot: 0, sit: false };
    } else if (st === "ngobrol" && room) {
      counters.ngobrol = (counters.ngobrol || 0) + 0; var k = divIdx[a.division_slug] || 0;
      tgt = { zone: room.slug, x: room.cx + (k % 4 - 1.5) * 0.95, z: room.cz + 2.6 + (k > 3 ? 0.9 : 0), rot: k % 2 ? Math.PI / 2 : -Math.PI / 2, sit: false };
    } else if (R.L.spots[st]) {
      var arr = R.L.spots[st], i = counters[st] || 0; counters[st] = i + 1; var geser = st === "istirahat" || st === "main_game" ? Math.floor(Date.now() / 120000) : 0; var sp = arr[(i + geser) % arr.length];
      tgt = { zone: "pantry", f: sp.f, x: sp.x, z: sp.z, rot: sp.rot, sit: sp.sit, sy: sp.sy || 0.3, use: sp.use, swim: sp.swim, lie: sp.lie };
    } else if (st === "ngobrol" || st === "kerja") {
      tgt = { zone: "corr", x: 0.4, z: 1, rot: 0, sit: false };
    }
    if (st !== "kerja" && churchTime()) { // hari Minggu 08.00-10.00: yang tidak sedang kerja ke gereja
      var kursi = churchSeats(R.L), n = counters.gereja || 0; counters.gereja = n + 1;
      st = "gereja"; tgt = Object.assign({ zone: "gereja", f: 0 }, kursi[n % kursi.length]);
    }
    var jamku = jamNow().jam;
    if (st !== "kerja" && st !== "gereja" && malamHari(jamku)) {
      var ke = counters.malam || 0; counters.malam = ke + 1;
      if (ke % 5 !== 4) { var kasur = bedSpot(R.L, ke); st = "istirahat"; tgt = Object.assign({ zone: "pantry", sy: 0.3 }, kasur); } // tiap orang ke-5 begadang
    }
    var hr = jamNow().hari;
    if (st !== "kerja" && st !== "gereja" && hr === 6 && jamku >= 18.5 && jamku < 21) {
      var pn = counters.pantai || 0; counters.pantai = pn + 1; st = "pantai";
      tgt = { zone: "pantai", f: 0, x: 25 + (pn % 10) * 3.4, z: R.L.maxZ + 22 + (pn % 3) * 0.6, rot: Math.PI, sit: false };
    }
    av.status = st; av.agent = a;
    if (st === "jalan") {
      if (!av.wander) { av.wander = true; av.key = "jalan"; av.tgt = null; av.path = []; av.sitTo = 0; av.wanderT = 0.5; if (!av.placed) placeAt(av, { zone: "corr", f: 2, x: 0.2, z: R.L.pz0 * 0.5, rot: 0.6 }); }
      return;
    }
    av.wander = false;
    if (!tgt) return;
    if (tgt.f == null) tgt.f = 2;
    var key = tgt.f + ":" + tgt.zone + ":" + tgt.x.toFixed(2) + ":" + tgt.z.toFixed(2);
    if (!av.placed) { placeAt(av, tgt); av.key = key; return; }
    if (av.key !== key) { av.key = key; av.tgt = tgt; av.sitTo = 0; av.path = planPath(av, tgt); if (!av.path.length) arrive(av); }
  });
}
function placeAt(av, t) { av.placed = true; av.f = t.f == null ? 2 : t.f; av.pos.set(t.x, 0, t.z); av.zone = t.zone; av.yaw = av.tyaw = t.rot || 0; av.sitTo = t.sit ? 1 : 0; av.sitK = av.sitTo; av.path = []; av.sy = t.sy || 0.3; av.tgt = t; av.group.position.set(t.x, av.f * FH, t.z); av.group.rotation.y = av.yaw; }
function arrive(av) { var t = av.tgt; if (!t) return; av.tyaw = t.rot || 0; av.sitTo = t.sit ? 1 : 0; av.sy = t.sy || 0.3; }
function planPath(av, t) {
  var tf = t.f == null ? 2 : t.f, fin = { x: t.x, z: t.z, zone: t.zone, f: tf };
  if (av.zone === "pantai" || t.zone === "pantai") {
    var M = R.L.maxZ, mulut = [{ x: 0, z: M + 1.6, zone: "luar", f: 0 }, { x: 22, z: M + 2, zone: "luar", f: 0 }, { x: 22, z: M + 13, zone: "pantai", f: 0 }];
    if (t.zone === "pantai") { if (av.zone === "pantai") return [fin]; return planPath(av, liftPos(R.L, 0)).concat(mulut, [fin]); }
    return mulut.slice().reverse().concat([liftPos(R.L, 0)], planPath({ zone: "pantry", f: 0, pos: liftPos(R.L, 0) }, t));
  }
  var diLuar = av.zone === "gereja" || av.zone === "luar";
  if (diLuar || t.zone === "gereja") {
    var G = R.L, c = churchRect(G), jalan = G.maxZ + 1.5;
    var depan = { x: 0, z: jalan, zone: "luar", f: 0 }, belok = { x: c.cx, z: jalan, zone: "luar", f: 0 }, pintu = { x: c.cx, z: c.z1 - 0.6, zone: "gereja", f: 0 };
    if (t.zone === "gereja") {
      if (av.zone === "gereja") return [fin];
      if (av.zone === "luar") return [belok, pintu, fin];
      return planPath(av, liftPos(G, 0)).concat([depan, belok, pintu, fin]);
    }
    var keluar = (av.zone === "gereja" ? [pintu] : []).concat([belok, depan, liftPos(G, 0)]);
    return keluar.concat(planPath({ zone: "pantry", f: 0, pos: liftPos(G, 0) }, t));
  }
  if (av.f === tf) return tf < 2 ? [fin] : officePath(av, t);
  // beda lantai: jalan ke lift, pindah lantai, lalu jalan ke tujuan
  var L = R.L, a = av.f === 2 ? officePath(av, liftPos(L, 2)) : [liftPos(L, av.f)];
  a.push(liftPos(L, tf));
  return a.concat(tf === 2 ? officePath({ zone: "pantry", pos: liftPos(L, 2) }, t) : [fin]);
}
function officePath(av, t) {
  var L = R.L, out = [], z = av.zone, tz = t.zone;
  var fin = { x: t.x, z: t.z, zone: tz };
  if (z === tz && tz !== "corr") return [fin];
  var corrZ = clamp(av.pos.z, -3, L.pz0 + 0.5);
  if (z === "corr") out.push({ x: 0, z: corrZ, zone: "corr" });
  else if (z === "pantry") { out.push({ x: 0, z: L.entry.z, zone: "corr" }); }
  else { var r = L.rooms[z]; if (r) { out.push({ x: r.doorIn.x, z: r.doorIn.z, zone: z }); out.push({ x: 0, z: r.corr.z, zone: "corr" }); } }
  if (tz === "corr") { out.push(fin); return out; }
  if (tz === "pantry") { out.push({ x: 0, z: L.entry.z, zone: "corr" }); out.push(fin); return out; }
  var tr = L.rooms[tz]; if (!tr) { out.push(fin); return out; }
  out.push({ x: 0, z: tr.corr.z, zone: "corr" }); out.push({ x: tr.doorIn.x, z: tr.doorIn.z, zone: tz }); out.push(fin);
  return out;
}
function wanderPick(av) {
  var L = R.L, r = Math.random(), t;
  if (r < 0.5) t = { zone: "corr", x: (Math.random() - 0.5) * 0.5, z: Math.random() * L.pz0, rot: 0 };
  else if (r < 0.8) t = { zone: "pantry", x: -8 + Math.random() * 16, z: L.pz0 + 2.2 + Math.random() * 3.5, rot: Math.random() * 6 };
  else { var ks = L.order, rm = L.rooms[ks[Math.floor(Math.random() * ks.length)]]; t = { zone: rm.slug, x: rm.cx + (Math.random() - 0.5) * 6, z: rm.cz + 2.4 + Math.random() * 0.6, rot: Math.random() * 6 }; }
  t.f = t.zone === "pantry" ? Math.floor(Math.random() * 3) : 2;
  var teman = Object.keys(R.avatars).map(function (id) { return R.avatars[id]; }).filter(function (o) { return o !== av && !o.path.length && o.tgt && !o.tgt.lie && !o.tgt.swim && !diHalaman(o.zone); });
  if (teman.length) { var o = teman[Math.floor(Math.random() * teman.length)]; t = { zone: o.zone, f: o.f, x: o.pos.x + 0.9, z: o.pos.z + 0.5, rot: Math.PI / 3 }; }
  av.tgt = t; av.path = planPath(av, t);
}
function angLerp(a, b, k) { var d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }

function updateAvatars(dt, t) {
  var ids = Object.keys(R.avatars), used = {};
  for (var n = 0; n < ids.length; n++) {
    var av = R.avatars[ids[n]], walking = false;
    if (av.wander && !av.path.length) { av.wanderT -= dt; if (av.wanderT <= 0) { wanderPick(av); av.wanderT = 2 + Math.random() * 5; } }
    if (av.path.length) {
      var wp = av.path[0], dx = wp.x - av.pos.x, dz = wp.z - av.pos.z, d = Math.hypot(dx, dz), step = 2.6 * dt;
      if (d <= step) { av.pos.x = wp.x; av.pos.z = wp.z; av.zone = wp.zone; if (wp.f != null) av.f = wp.f; av.path.shift(); if (!av.path.length) arrive(av); }
      else { av.pos.x += dx / d * step; av.pos.z += dz / d * step; av.tyaw = Math.atan2(-dx, -dz); walking = true; }
      av.sitTo = 0;
    }
    av.yaw = angLerp(av.yaw, av.tyaw, Math.min(1, dt * (walking ? 10 : 6)));
    av.sitK += (av.sitTo - av.sitK) * Math.min(1, dt * 9);
    var k = av.sitK, s = Math.sin(t * 9 + av.ph), lL = 0, lR = 0, aL = 0, aR = 0, hy = 0, hx = 0, bob = 0, sit = k > 0.5;
    if (walking) { lL = s * 0.7; lR = -s * 0.7; aL = -s * 0.6; aR = s * 0.6; bob = Math.abs(s) * 0.05; }
    else {
      switch (av.status) {
        case "kerja": if (sit) { aL = 1.15 + Math.sin(t * 13 + av.ph) * 0.1; aR = 1.15 + Math.sin(t * 13 + av.ph + 1.7) * 0.1; hx = 0.12 + Math.sin(t * 0.9 + av.ph) * 0.05; } else hy = Math.sin(t * 0.7 + av.ph) * 0.3; break;
        case "pantai": hy = Math.sin(t * 0.5 + av.ph) * 0.5; break;
        case "gereja": aL = aR = 0.9; hx = 0.18 + Math.sin(t * 0.8 + av.ph) * 0.05; break;
        case "ngobrol": aR = -0.3 + Math.sin(t * 3 + av.ph) * 0.55; hy = Math.sin(t * 1.3 + av.ph) * 0.5; break;
        case "ngopi": aR = 2.05 + Math.sin(t * 1.5 + av.ph) * 0.05; hy = Math.sin(t * 0.6 + av.ph) * 0.2; break;
        case "makan": aL = 1.0 + Math.sin(t * 3 + av.ph) * 0.15; aR = 1.0 + Math.sin(t * 3 + av.ph + 2) * 0.15; hx = 0.1; break;
        case "istirahat": hx = 0.4 + Math.sin(t * 1.1 + av.ph) * 0.04; break;
        case "main_game": aL = aR = 1.0 + Math.sin(t * 10 + av.ph) * 0.08; hy = Math.sin(t * 2 + av.ph) * 0.15; break;
        default: hy = Math.sin(t * 0.7 + av.ph) * 0.3;
      }
    }
    av.legL.rotation.x = lL * (1 - k) + (Math.PI / 2) * k; av.legR.rotation.x = lR * (1 - k) + (Math.PI / 2) * k;
    av.armL.rotation.x = aL; av.armR.rotation.x = aR; av.head.rotation.y = hy; av.head.rotation.x = hx;
    av.group.position.set(av.pos.x, av.f * FH - av.sy * k + bob, av.pos.z); av.group.visible = av.f === R.view || diHalaman(av.zone); av.group.rotation.y = av.yaw;
    var diam = !walking && !av.path.length && av.tgt, renang = diam && av.tgt.swim;
    if (diam && av.tgt.use && !av.wander) used[av.tgt.use] = true;
    if (renang) { // bolak-balik di kolam
      var fase = t * 0.55 + av.ph, arah = Math.cos(fase) >= 0 ? -Math.PI / 2 : Math.PI / 2;
      av.pos.x = av.tgt.x + Math.sin(fase) * 3.6; av.yaw = av.tyaw = arah;
      av.group.position.set(av.pos.x, av.f * FH + Math.sin(t * 3 + av.ph) * 0.03, av.pos.z); av.group.rotation.y = arah;
      av.body.rotation.x = -1.45; av.body.position.set(0, 0.34, 0.95);
      av.armL.rotation.x = t * 5 % (Math.PI * 2); av.armR.rotation.x = (t * 5 + Math.PI) % (Math.PI * 2);
      av.legL.rotation.x = Math.sin(t * 9) * 0.35; av.legR.rotation.x = -Math.sin(t * 9) * 0.35; av.head.rotation.x = -0.6;
    } else { av.body.rotation.x = 0; av.body.position.set(0, walking ? 0 : Math.sin(t * 2.2 + av.ph) * 0.012, 0); }
    var tidur = diam && av.tgt.lie;
    av.body.rotation.z = tidur ? Math.PI / 2 : 0;
    if (tidur) { av.body.position.set(0.95, 0.82 + Math.sin(t * 1.4 + av.ph) * 0.015, 0); av.armL.rotation.x = av.armR.rotation.x = av.legL.rotation.x = av.legR.rotation.x = 0; av.head.rotation.set(0, 0, 0); }
    var pakai = diam && !av.wander ? av.tgt.use : "", p = av.props;
    p.cup.visible = diam && av.status === "ngopi"; p.sendok.visible = diam && av.status === "makan";
    p.bet.visible = pakai === "pingpong"; p.stik.visible = pakai === "biliar"; p.konsol.visible = pakai === "tv:game";
    if (p.cup.visible) { var teguk = Math.max(0, Math.sin(t * 1.3 + av.ph)); av.armR.rotation.x = 0.9 + teguk * 1.25; av.head.rotation.x = -teguk * 0.2; }
    if (p.sendok.visible) { av.armR.rotation.x = 0.8 + Math.max(0, Math.sin(t * 3.2 + av.ph)) * 1.2; av.armL.rotation.x = 0.8; }
    if (p.bet.visible) { av.armR.rotation.x = 1.1 + Math.sin(t * 5 + av.ph) * 0.8; av.body.position.x = Math.sin(t * 2.5 + av.ph) * 0.18; }
    if (p.stik.visible) { av.armR.rotation.x = 1.25 + Math.sin(t * 2 + av.ph) * 0.2; av.armL.rotation.x = 1.3; av.body.rotation.x = -0.22; }
    var hpm = !renang && !tidur && !p.cup.visible && !p.sendok.visible && !p.bet.visible && !p.stik.visible && !p.konsol.visible && !(av.status === "kerja" && !walking) && av.status !== "gereja" ? modeHp(av.ph * 10 | 0, t) : "";
    if (walking && hpm === "main") hpm = "";
    p.hp.visible = !!hpm; av.mhp = hpm; av.armR.rotation.z = 0;
    if (hpm === "telp") { av.armR.rotation.x = 2.55; av.armR.rotation.z = 0.38; }
    else if (hpm === "main") { av.armR.rotation.x = 1.15; av.armL.rotation.x = 1.0; av.head.rotation.x = -0.3; }
    if (av.bubble) av.bubble.visible = !walking && !renang && av.status !== "gereja";
    agentChat(av, t, !walking);
  }
  updateDevices(t, used);
  updateLife(t);
  if (S.selected && R.avatars[S.selected]) { var sa = R.avatars[S.selected]; R.ring.position.set(sa.pos.x, sa.f * FH + 0.1, sa.pos.z); R.ring.visible = sa.f === R.view || diHalaman(sa.zone); }
}
function setRing(id) { if (R.ring) R.ring.visible = !!id; }

/* ---------- kamera & input ---------- */
function placeCam() { R.cam.position.copy(R.target).add(ISO_DIR); R.cam.lookAt(R.target); R.cam.zoom = R.zoom; R.cam.updateProjectionMatrix(); R.cam.updateMatrixWorld(); }
function resize() {
  if (!R.ok) return;
  var st = $("#stage"), w = st.clientWidth, hh = st.clientHeight; if (!w || !hh) return;
  R.renderer.setSize(w, hh, false);
  var asp = w / hh; R.cam.left = -FRUS * asp / 2; R.cam.right = FRUS * asp / 2; R.cam.top = FRUS / 2; R.cam.bottom = -FRUS / 2;
  var keepFit = Math.abs(R.zoom - R.fit) < 1e-6 || !R.fitted; fitCamera(keepFit);
}
function fitCamera(reset) {
  if (!R.ok || !R.L) return;
  var st = $("#stage"), w = st.clientWidth, hh = st.clientHeight; if (!w || !hh) return;
  var asp = w / hh, L = R.L.lihat;
  R.cam.zoom = 1; R.cam.position.copy(R.target).add(ISO_DIR); R.cam.lookAt(R.target); R.cam.updateMatrixWorld(); R.cam.updateProjectionMatrix();
  var inv = R.cam.matrixWorldInverse, mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  [L.minX, L.maxX].forEach(function (x) { [L.minZ, L.maxZ].forEach(function (z) { [-0.6, 2 * FH + 3.4].forEach(function (y) { var v = new T.Vector3(x, y, z).applyMatrix4(inv); mnx = Math.min(mnx, v.x); mxx = Math.max(mxx, v.x); mny = Math.min(mny, v.y); mxy = Math.max(mxy, v.y); }); }); });
  var fw = mxx - mnx, fh = mxy - mny, bottomPad = 90 / hh * FRUS * 1.0;
  R.fit = Math.min((FRUS * asp) / (fw * 1.05), (FRUS - bottomPad) / (fh * 1.02));
  R.minZ = R.fit * 0.45; R.maxZ = R.fit * 8;
  if (reset || !R.fitted) { R.zoom = R.fit * (asp < 0.8 ? 2.4 : 1.2); R.fitted = true; R.target.set(4, 0, (R.L.minZ + R.L.maxZ) / 2); R.cx = (mnx + mxx) / 2; }
  R.zoom = clamp(R.zoom, R.minZ, R.maxZ); clampTarget(); placeCam();
}
function clampTarget() { if (!R.L) return; var o = R.L.out; R.target.x = clamp(R.target.x, o.minX, o.maxX); R.target.z = clamp(R.target.z, o.minZ, o.maxZ); }
function panBy(dxPx, dyPx) {
  var st = $("#stage"), hh = st.clientHeight, unit = (FRUS / R.zoom) / hh; // unit kamera per px
  var m = R.cam.matrixWorld.elements, right = new T.Vector3(m[0], 0, m[2]).normalize(), up = new T.Vector3(m[4], 0, m[6]); var hl = up.length() || 1; up.normalize();
  R.target.addScaledVector(right, -dxPx * unit); R.target.addScaledVector(up, (dyPx * unit) / hl); clampTarget(); placeCam();
}
function bindInput() {
  var cv = $("#cv"), ptrs = new Map(), moved = 0, downT = 0, pinch0 = 0, zoom0 = 1;
  cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) { moved = 0; downT = Date.now(); } if (ptrs.size === 2) { var p = Array.from(ptrs.values()); pinch0 = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); zoom0 = R.zoom; moved = 99; } });
  cv.addEventListener("pointermove", function (e) {
    var p = ptrs.get(e.pointerId); if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) panBy(dx, dy); }
    else if (ptrs.size === 2) { var a = Array.from(ptrs.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch0 > 0) { R.zoom = clamp(zoom0 * d / pinch0, R.minZ, R.maxZ); placeCam(); } }
  });
  var up = function (e) {
    var had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId);
    if (had && ptrs.size === 0 && moved <= 8 && Date.now() - downT < 500 && e.type === "pointerup") tap(e.clientX, e.clientY);
    if (ptrs.size < 2) pinch0 = 0;
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", function (e) { e.preventDefault(); R.zoom = clamp(R.zoom * (e.deltaY < 0 ? 1.12 : 0.89), R.minZ, R.maxZ); placeCam(); }, { passive: false });
}
function tap(cx, cy) {
  var r = $("#cv").getBoundingClientRect(), ndc = new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(ndc, R.cam);
  var hits = rc.intersectObjects(R.hits.filter(function (m) { return m.parent.visible; }), false);
  if (hits.length) { S.selected = hits[0].object.userData.agentId; R.ring.visible = true; renderAgentCard(); }
  else closeAgentCard();
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!R.ok || document.hidden || S.tab !== "kantor" || !R.L) { R.last = 0; return; }
  var dt = R.last ? Math.min(0.05, (ts - R.last) / 1000) : 0.016; R.last = ts;
  updateAvatars(dt, ts / 1000);
  updateOutdoor(ts / 1000);
  if (R.play) updatePlay(dt, ts / 1000);
  R.renderer.render(R.scene, R.play ? R.fp : R.cam);
}

window.__office = { S: S, R: R }; // untuk uji/diagnostik
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
