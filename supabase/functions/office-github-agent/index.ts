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
  /^docs\/office\/[a-zA-Z0-9._/-]+\.md$/,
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
  if (!bearer) return reply(401, { error: "Sesi CEO diperlukan." });
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${bearer}` } }, auth: { persistSession: false } });
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: auth, error: authErr } = await userClient.auth.getUser(bearer);
  if (authErr || !auth.user || auth.user.email?.toLowerCase() !== "alpintandjung@gmail.com") return reply(403, { error: "Akses hanya untuk CEO ALSTORE." });
  const { data: profile } = await admin.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (profile?.role !== "admin") return reply(403, { error: "Role CEO tidak terverifikasi." });
  let body: any;
  try { body = await req.json(); } catch { return reply(400, { error: "Body JSON tidak valid." }); }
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
    const branchName = `ai/office-${task.id}`;
    const main = await github("/branches/main", ghToken);
    const baseSha = main.commit?.sha;
    if (!baseSha) throw new Error("Tidak dapat membaca SHA branch main.");
    const ref = await github("/git/refs", ghToken, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: baseSha }) });
    let existingSha: string | undefined;
    try {
      const existing = await github(`/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(branchName)}`, ghToken);
      existingSha = existing.sha;
    } catch (error) {
      if (!String(error).includes("GitHub API 404")) throw error;
    }
    const encoded = btoa(unescape(encodeURIComponent(content)));
    await github(`/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`, ghToken, {
      method: "PUT",
      body: JSON.stringify({
        message: `AI office: ${title.slice(0, 70)}`,
        content: encoded,
        branch: branchName,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
    const pr = await github("/pulls", ghToken, {
      method: "POST",
      body: JSON.stringify({
        title: title.slice(0, 120),
        body: `## Ringkasan\n${String(description || task.title).slice(0, 3500)}\n\n## Kontrol\n- Dibuat oleh CTO AI melalui runtime kantor.\n- Hanya satu file di jalur yang diizinkan.\n- Tidak digabung otomatis; wajib CI, QA, dan persetujuan CEO.\n- Tugas: ${task.id}`,
        head: branchName,
        base: "main",
        draft: true,
      }),
    });
    await admin.from("office_activities").insert({
      employee_id: employeeId, task_id: taskId, activity_type: "github_pr_proposed",
      summary: `CTO membuat draft PR #${pr.number} untuk review`,
      details: { repository: REPO, branch: branchName, path: filePath, pr_number: pr.number, pr_url: pr.html_url, commit_sha: ref.object?.sha },
    });
    await admin.from("office_audit_log").insert({
      actor_type: "employee", actor_employee_id: employeeId, actor_user_id: auth.user.id,
      action: "github_propose_change", target_type: "pull_request", target_id: String(pr.number),
      summary: `Draft PR #${pr.number} dibuat; menunggu CI/QA/CEO review.`,
      metadata: { repository: REPO, branch: branchName, path: filePath, task_id: taskId },
    });
    return reply(200, { ok: true, pullRequest: { number: pr.number, url: pr.html_url, state: pr.state, draft: pr.draft }, branch: branchName, status: "review_required" });
  } catch (error) {
    const message = String(error).slice(0, 500);
    await admin.from("office_audit_log").insert({
      actor_type: "ceo", actor_user_id: auth.user.id, action: "github_runtime_error",
      target_type: "repository", target_id: REPO, summary: "GitHub runtime operation failed",
      metadata: { error: message },
    });
    return reply(502, { error: message });
  }
});
