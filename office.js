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
  R.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  ISO_DIR = new T.Vector3(1, 0.95, 1).normalize().multiplyScalar(80);
  R.target = new T.Vector3(0, 0, 12);
  R.scene.add(new T.HemisphereLight(0xdcd8ff, 0x2a2650, 0.95));
  var sun = new T.DirectionalLight(0xffffff, 0.75); sun.position.set(14, 30, 8); R.scene.add(sun);
  R.world = new T.Group(); R.crowd = new T.Group(); R.scene.add(R.world); R.scene.add(R.crowd);
  var ring = new T.Mesh(new T.RingGeometry(0.55, 0.72, 28), new T.MeshBasicMaterial({ color: 0xa79bff, side: T.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; ring.visible = false; R.scene.add(ring); R.ring = ring;
  R.ok = true;
  bindInput();
  if (window.ResizeObserver) new ResizeObserver(resize).observe($("#stage")); else window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () { R.last = 0; });
  $("#cv").addEventListener("webglcontextlost", function (e) { e.preventDefault(); toast("Tampilan 3D terhenti (memori grafis penuh). Muat ulang halaman.", "warn"); });
  requestAnimationFrame(loop);
}

/* ---------- layout & dunia ---------- */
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
  L.minX = -10; L.maxX = 10; L.minZ = -4; L.maxZ = L.pz0 + 7.5;
  L.spots = pantrySpots(L);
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

function disposeGroup(g) { while (g.children.length) { var c = g.children[0]; g.remove(c); if (c.material && c.material.map) c.material.map.dispose(); if (c.material && c.userData.ownMat) c.material.dispose(); } }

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
  sp.renderOrder = 10; sp.scale.set((opt.sw || 1.9), (opt.sw || 1.9) * H / W, 1); sp.userData.ownMat = true;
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
    var sc = box(g, 0.7, 0.42, 0.02, mix(accent, 0.35), mx, 1.22, -0.19, { basic: false }); sc.material = new T.MeshBasicMaterial({ color: mix(accent, 0.4) });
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
    if (axis === "x") box(parent, 1.7, 0.95, 0.06, 0x8fb8ff, x + off, 1.45, z + 0.12, {}).material = new T.MeshBasicMaterial({ color: 0x9cc3ff });
    else box(parent, 0.06, 0.95, 1.7, 0x8fb8ff, x + 0.12, 1.45, z + off, {}).material = new T.MeshBasicMaterial({ color: 0x9cc3ff });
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
    r.desks.forEach(function (d, i) { makeDesk(W, d.x, d.z, hexNum(col), (i + L.order.indexOf(slug)) % 3 === 0); });
    plant(W, r.cx + (r.col ? 3.9 : -3.9), r.cz - 2.9, 1); plant(W, r.cx + (r.col ? 3.9 : -3.9), r.cz + 3.0, 0.85);
    var tag = textSprite(r.div.name, { w: 360, h: 72, stroke: col, dot: col, fs: 30, sw: 2.6 }); tag.position.set(r.cx - (r.col ? 1.8 : 1.3), 3.1, r.cz - rd / 2 + 0.4); W.add(tag);
  });
  buildPantry(W, L, wallC, trim, WH);
  // petakan kursi/slot
  R.hits = [];
}
function hexNum(s) { return new T.Color(s).getHex(); }

function buildPantry(W, L, wallC, trim, WH) {
  var z0 = L.pz0, pcz = L.pcz, P = Math.PI;
  box(W, 19, 0.12, 7, 0xe6d3bd, 0, 0.0, pcz);
  box(W, 8.2, 0.03, 4.4, 0x2f9e8f, 4.5, 0.075, z0 + 2.3); // karpet lounge
  box(W, 6.2, 0.03, 3.4, 0x7c5cff, -7.0, 0.075, z0 + 5.9);
  // dinding utara pantry dengan celah koridor
  [[-5.1, 8.8], [5.1, 8.8]].forEach(function (s) { box(W, s[1], WH, 0.2, wallC, s[0], WH / 2, z0 + 0.1); box(W, s[1], 0.18, 0.26, trim, s[0], WH, z0 + 0.1); });
  windowsOn(W, -5.1, z0 + 0.1, 7, "x", 3); windowsOn(W, 5.1, z0 + 0.1, 7, "x", 3);
  box(W, 0.2, WH, 7, wallC, -9.4, WH / 2, pcz); box(W, 0.26, 0.18, 7, trim, -9.4, WH, pcz); windowsOn(W, -9.4, pcz, 5, "z", 2);
  box(W, 19, 0.5, 0.08, 0x9d92ff, 0, 0.3, z0 + 6.95, { transparent: true, opacity: 0.38 });
  box(W, 0.08, 0.5, 7, 0x9d92ff, 9.45, 0.3, pcz, { transparent: true, opacity: 0.38 });
  // konter kopi
  box(W, 5, 0.95, 0.75, 0xf2f0fa, -6.0, 0.47, z0 + 0.7); box(W, 5.1, 0.07, 0.85, 0x6b4a32, -6.0, 0.98, z0 + 0.7);
  box(W, 0.5, 0.45, 0.4, 0x2a2850, -7.4, 1.25, z0 + 0.7); box(W, 0.3, 0.3, 0.3, 0xe8590c, -5.2, 1.18, z0 + 0.7);
  // meja makan bulat
  [[-2.5, z0 + 3.8], [2.8, z0 + 4.6]].forEach(function (t) {
    var tb = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, 0.08, 20), mat(0xf2f0fa)); tb.position.set(t[0], 0.78, t[1]); W.add(tb);
    var lg = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.75, 8), mat(0x4b4870)); lg.position.set(t[0], 0.38, t[1]); W.add(lg);
    [[-1.35, 0], [1.35, 0], [0, -1.35], [0, 1.35]].forEach(function (o) { box(W, 0.55, 0.1, 0.55, 0x2b2a52, t[0] + o[0], 0.46, t[1] + o[1]); });
  });
  // sofa merah + meja kecil
  box(W, 4.2, 0.45, 1.1, 0xd9453a, 6.4, 0.3, z0 + 1.55); box(W, 4.2, 0.9, 0.3, 0xb8352c, 6.4, 0.65, z0 + 0.95);
  box(W, 0.3, 0.7, 1.1, 0xb8352c, 4.4, 0.45, z0 + 1.55); box(W, 0.3, 0.7, 1.1, 0xb8352c, 8.4, 0.45, z0 + 1.55);
  box(W, 1.6, 0.35, 0.8, 0xf2f0fa, 6.4, 0.2, z0 + 3.0);
  // sudut game: TV + bean bag
  box(W, 0.12, 1.3, 2.4, 0x15142e, -9.15, 1.3, z0 + 5.9); var scr = box(W, 0.04, 1.1, 2.2, 0x9c36b5, -9.08, 1.3, z0 + 5.9); scr.material = new T.MeshBasicMaterial({ color: 0xc46bff });
  box(W, 0.5, 0.5, 2.6, 0x2a2850, -9.0, 0.25, z0 + 5.9);
  [[-7.2, z0 + 5.3, 0xf06595], [-7.2, z0 + 6.4, 0x22b8cf], [-5.7, z0 + 5.85, 0xfab005]].forEach(function (b) { var bb = new T.Mesh(new T.SphereGeometry(0.55, 12, 8), mat(b[2])); bb.scale.y = 0.55; bb.position.set(b[0], 0.28, b[1]); W.add(bb); });
  plant(W, -8.7, z0 + 1.2, 1.2); plant(W, 9.0, z0 + 6.4, 1.1); plant(W, 0, z0 + 6.4, 0.9);
  var tag = textSprite("Pantry & Lounge", { w: 380, h: 72, stroke: "#f59f00", dot: "#f59f00", sw: 2.7 }); tag.position.set(-3.8, 3.1, z0 + 0.5); W.add(tag);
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
  if (sig !== R.sig) { R.sig = sig; buildWorld(); fitCamera(); Object.keys(R.avatars).forEach(function (id) { R.avatars[id].key = ""; R.avatars[id].placed = false; }); }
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
      if (dk) tgt = { zone: room.slug, x: dk.x, z: dk.z + 1.0, rot: 0, sit: true, sy: 0.3 };
      else tgt = { zone: room.slug, x: room.cx + (divIdx[a.division_slug] % 4 - 1.5) * 0.9, z: room.cz + 2.8, rot: 0, sit: false };
    } else if (st === "ngobrol" && room) {
      counters.ngobrol = (counters.ngobrol || 0) + 0; var k = divIdx[a.division_slug] || 0;
      tgt = { zone: room.slug, x: room.cx + (k % 4 - 1.5) * 0.95, z: room.cz + 2.6 + (k > 3 ? 0.9 : 0), rot: k % 2 ? Math.PI / 2 : -Math.PI / 2, sit: false };
    } else if (R.L.spots[st]) {
      var arr = R.L.spots[st], i = counters[st] || 0; counters[st] = i + 1; var sp = arr[i % arr.length];
      tgt = { zone: "pantry", x: sp.x, z: sp.z, rot: sp.rot, sit: sp.sit, sy: sp.sy || 0.3 };
    } else if (st === "ngobrol" || st === "kerja") {
      tgt = { zone: "corr", x: 0.4, z: 1, rot: 0, sit: false };
    }
    av.status = st; av.agent = a;
    if (st === "jalan") {
      if (!av.wander) { av.wander = true; av.key = "jalan"; av.path = []; av.sitTo = 0; av.wanderT = 0.5; if (!av.placed) placeAt(av, { zone: "corr", x: 0.2, z: R.L.pz0 * 0.5, rot: 0.6 }); }
      return;
    }
    av.wander = false;
    if (!tgt) return;
    var key = tgt.zone + ":" + tgt.x.toFixed(2) + ":" + tgt.z.toFixed(2);
    if (!av.placed) { placeAt(av, tgt); av.key = key; return; }
    if (av.key !== key) { av.key = key; av.tgt = tgt; av.sitTo = 0; av.path = planPath(av, tgt); if (!av.path.length) arrive(av); }
  });
}
function placeAt(av, t) { av.placed = true; av.pos.set(t.x, 0, t.z); av.zone = t.zone; av.yaw = av.tyaw = t.rot || 0; av.sitTo = t.sit ? 1 : 0; av.sitK = av.sitTo; av.sy = t.sy || 0.3; av.tgt = t; av.group.position.set(t.x, 0, t.z); av.group.rotation.y = av.yaw; }
function arrive(av) { var t = av.tgt; if (!t) return; av.tyaw = t.rot || 0; av.sitTo = t.sit ? 1 : 0; av.sy = t.sy || 0.3; }
function planPath(av, t) {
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
  av.tgt = t; av.path = planPath(av, t);
}
function angLerp(a, b, k) { var d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }

function updateAvatars(dt, t) {
  var ids = Object.keys(R.avatars);
  for (var n = 0; n < ids.length; n++) {
    var av = R.avatars[ids[n]], walking = false;
    if (av.wander && !av.path.length) { av.wanderT -= dt; if (av.wanderT <= 0) { wanderPick(av); av.wanderT = 2 + Math.random() * 5; } }
    if (av.path.length) {
      var wp = av.path[0], dx = wp.x - av.pos.x, dz = wp.z - av.pos.z, d = Math.hypot(dx, dz), step = 2.6 * dt;
      if (d <= step) { av.pos.x = wp.x; av.pos.z = wp.z; av.zone = wp.zone; av.path.shift(); if (!av.path.length) arrive(av); }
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
    av.group.position.set(av.pos.x, -av.sy * k + bob, av.pos.z); av.group.rotation.y = av.yaw;
    if (av.bubble) av.bubble.visible = !walking;
  }
  if (S.selected && R.avatars[S.selected]) { var sa = R.avatars[S.selected]; R.ring.position.set(sa.pos.x, 0.1, sa.pos.z); }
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
  var asp = w / hh, L = R.L;
  R.cam.zoom = 1; R.cam.position.copy(R.target).add(ISO_DIR); R.cam.lookAt(R.target); R.cam.updateMatrixWorld(); R.cam.updateProjectionMatrix();
  var inv = R.cam.matrixWorldInverse, mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  [L.minX, L.maxX].forEach(function (x) { [L.minZ, L.maxZ].forEach(function (z) { [-0.6, 3.4].forEach(function (y) { var v = new T.Vector3(x, y, z).applyMatrix4(inv); mnx = Math.min(mnx, v.x); mxx = Math.max(mxx, v.x); mny = Math.min(mny, v.y); mxy = Math.max(mxy, v.y); }); }); });
  var fw = mxx - mnx, fh = mxy - mny, bottomPad = 90 / hh * FRUS * 1.0;
  R.fit = Math.min((FRUS * asp) / (fw * 1.05), (FRUS - bottomPad) / (fh * 1.02));
  R.minZ = R.fit * 0.85; R.maxZ = R.fit * 4.5;
  if (reset || !R.fitted) { R.zoom = R.fit * (asp < 0.8 ? 1.75 : 1); R.fitted = true; R.target.set((L.minX + L.maxX) / 2, 0, (L.minZ + L.maxZ) / 2); R.cx = (mnx + mxx) / 2; }
  R.zoom = clamp(R.zoom, R.minZ, R.maxZ); clampTarget(); placeCam();
}
function clampTarget() { if (!R.L) return; R.target.x = clamp(R.target.x, R.L.minX, R.L.maxX); R.target.z = clamp(R.target.z, R.L.minZ, R.L.maxZ); }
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
  var hits = rc.intersectObjects(R.hits, false);
  if (hits.length) { S.selected = hits[0].object.userData.agentId; R.ring.visible = true; renderAgentCard(); }
  else closeAgentCard();
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!R.ok || document.hidden || S.tab !== "kantor" || !R.L) { R.last = 0; return; }
  var dt = R.last ? Math.min(0.05, (ts - R.last) / 1000) : 0.016; R.last = ts;
  updateAvatars(dt, ts / 1000);
  R.renderer.render(R.scene, R.cam);
}

window.__office = { S: S, R: R }; // untuk uji/diagnostik
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
