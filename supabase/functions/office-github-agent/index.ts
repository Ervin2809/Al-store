import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "https://al-store.biz.id",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}
const GH_API = "https://api.github.com";
const REPO = "Ervin2809/Al-store";
const SAFE_PATHS = [
  /^office\.(html|css|js)$/,
];
function safePath(path: string) {
  return path.length <= 180 && !path.includes("..") && !path.startsWith("/") &&
    !path.includes("\\") && SAFE_PATHS.some((pattern) => pattern.test(path));
}
async function github(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`${GH_API}/repos/${REPO}${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  let data: any = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw.slice(0, 300) }; }
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${data.message || "request failed"}`);
  return data;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: internalConfig } = await admin.from("ai_config").select("value").eq("key", "webhook_secret").maybeSingle();
  const internalSecret = typeof internalConfig?.value === "string" ? internalConfig.value : String(internalConfig?.value ?? "").replace(/^"|"$/g, "");
  const suppliedInternalSecret = req.headers.get("x-office-internal-secret") || "";
  const isInternal = !!internalSecret && suppliedInternalSecret.length === internalSecret.length && suppliedInternalSecret === internalSecret;
  let body: any;
  try { body = await req.json(); } catch { return reply(400, { error: "Body JSON tidak valid." }); }
  let auth: any = null;
  if (isInternal) {
    if (body.action !== "propose_change") return reply(403, { error: "Akses internal hanya boleh mengajukan perubahan Draft PR." });
  } else {
    if (!bearer) return reply(401, { error: "Sesi CEO diperlukan." });
    const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${bearer}` } }, auth: { persistSession: false } });
    const authResult = await userClient.auth.getUser(bearer);
    auth = authResult.data;
    if (authResult.error || !auth.user || auth.user.email?.toLowerCase() !== "alpintandjung@gmail.com") return reply(403, { error: "Akses hanya untuk CEO ALSTORE." });
    const { data: profile } = await admin.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
    if (profile?.role !== "admin") return reply(403, { error: "Role CEO tidak terverifikasi." });
  }
  if (!["inspect", "propose_change"].includes(body.action)) return reply(400, { error: "Action tidak dikenal." });
  const ghToken = Deno.env.get("GITHUB_REPAIR_TOKEN");
  if (!ghToken) return reply(503, { error: "Secret GITHUB_REPAIR_TOKEN belum tersedia." });
  try {
    if (body.action === "inspect") {
      const [repo, branch, pulls] = await Promise.all([
        github("", ghToken),
        github("/branches/main", ghToken),
        github("/pulls?state=open&per_page=10", ghToken),
      ]);
      return reply(200, {
        ok: true, repository: REPO, defaultBranch: repo.default_branch,
        mainSha: branch.commit?.sha,
        openPullRequests: pulls.map((p: any) => ({ number: p.number, title: p.title, state: p.state, url: p.html_url, head: p.head?.ref, base: p.base?.ref })),
      });
    }
    const { taskId, employeeId, filePath, content, title, description } = body;
    if (![taskId, employeeId, filePath, content, title].every((v) => typeof v === "string" && v.trim())) return reply(400, { error: "taskId, employeeId, filePath, content, dan title wajib diisi." });
    if (!safePath(filePath)) return reply(403, { error: "Path file diblokir. Hanya file kantor dan dokumentasi kantor yang diizinkan." });
    if (content.length > 100000) return reply(413, { error: "Konten melebihi batas 100 KB." });
    if (title.length > 120 || (description || "").length > 4000) return reply(400, { error: "Judul atau deskripsi terlalu panjang." });
    const { data: employee } = await admin.from("office_employees").select("id,role_key,is_enabled").eq("id", employeeId).maybeSingle();
    if (!employee || employee.role_key !== "cto" || !employee.is_enabled) return reply(403, { error: "Hanya CTO aktif yang boleh mengajukan perubahan repository." });
    const { data: task } = await admin.from("office_tasks").select("id,title,status,assigned_to,requires_ceo_approval").eq("id", taskId).maybeSingle();
    if (!task || task.assigned_to !== employeeId) return reply(404, { error: "Tugas tidak ditemukan atau bukan milik CTO ini." });
    if (!["queued", "backlog", "in_progress", "review"].includes(task.status) || task.requires_ceo_approval) return reply(409, { error: "Tugas belum memenuhi syarat untuk perubahan repository." });
    // AI changes are isolated on a branch and submitted as a draft PR.
    const mainBranch = await github("/branches/main", ghToken);
    const baseSha = mainBranch.commit?.sha;
    if (!baseSha) throw new Error("Tidak bisa membaca SHA branch main.");
    const branch = "ai-office/task-" + taskId.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 48);
    await github("/git/refs", ghToken, {
      method: "POST",
      body: JSON.stringify({ ref: "refs/heads/" + branch, sha: baseSha }),
    });
    const encoded = btoa(unescape(encodeURIComponent(content)));
    const apiPath = "/contents/" + filePath.split("/").map(encodeURIComponent).join("/");
    let existingSha: string | undefined;
    try {
      const existing = await github(apiPath + "?ref=" + encodeURIComponent(branch), ghToken);
      existingSha = existing.sha;
    } catch (error) {
      if (!String(error).includes("GitHub API 404")) throw error;
    }
    const saved = await github(apiPath, ghToken, {
      method: "PUT",
      body: JSON.stringify({
        message: "AI office proposal: " + title.slice(0, 70),
        content: encoded,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
    const commitSha = saved.commit?.sha;
    if (!commitSha) throw new Error("GitHub tidak mengembalikan commit SHA.");
    const pull = await github("/pulls", ghToken, {
      method: "POST",
      body: JSON.stringify({
        title: "[AI Office] " + title.slice(0, 100),
        body: [
          "Perubahan otomatis dari AI Office AL-STORE.",
          "",
          "Tugas: " + taskId,
          "Pemilik: CTO " + employeeId,
          "File: " + filePath,
          "",
          "PR ini dibuat sebagai draft. Production belum diubah.",
          "Periksa diff dan jalankan pengujian sebelum persetujuan/merge CEO.",
          "",
          description || "",
        ].join("\n"),
        head: branch,
        base: "main",
        draft: true,
      }),
    });
    await admin.from("office_activities").insert({
      employee_id: employeeId, task_id: taskId, activity_type: "github_repair_draft_pr",
      summary: "CTO membuat draft Pull Request untuk " + filePath + "; production belum diubah",
      details: { repository: REPO, branch, base_branch: "main", path: filePath, commit_sha: commitSha, pull_request: pull.html_url, pull_request_number: pull.number, deployment_trigger: "none_until_merge" },
    });
    await admin.from("office_audit_log").insert({
      actor_type: "employee", actor_employee_id: employeeId, actor_user_id: auth?.user?.id || null,
      action: "github_repair_draft_pr", target_type: "pull_request", target_id: String(pull.number),
      summary: "Perubahan " + filePath + " disiapkan di draft PR; belum masuk production.",
      metadata: { repository: REPO, branch, base_branch: "main", path: filePath, task_id: taskId, commit_sha: commitSha, pull_request: pull.html_url },
    });
    return reply(200, { ok: true, commitSha, branch, path: filePath, status: "draft_pr_created", pullRequest: pull.html_url, pullRequestNumber: pull.number, deployment: "Tidak ada deployment produksi sebelum PR di-merge." });

  } catch (error) {
    const message = String(error).slice(0, 500);
    await admin.from("office_audit_log").insert({
      actor_type: isInternal ? "employee" : "ceo", actor_user_id: auth?.user?.id || null, action: "github_runtime_error",
      target_type: "repository", target_id: REPO, summary: "GitHub runtime operation failed",
      metadata: { error: message },
    });
    return reply(502, { error: message });
  }
});
