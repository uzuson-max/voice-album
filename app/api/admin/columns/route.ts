import { NextResponse } from "next/server";
import { admin } from "@/lib/supabaseAdmin";
import { isVerbatim } from "@/lib/column";
import { tidyTranscript } from "@/lib/ai";

export const dynamic = "force-dynamic";

// 운영자 칼럼 검수 — Vercel 환경변수 ADMIN_KEY 와 같은 키를 헤더(x-admin-key)로 보내야 한다
const ok = (req: Request) => !!process.env.ADMIN_KEY && req.headers.get("x-admin-key") === process.env.ADMIN_KEY;
const no = () => NextResponse.json({ error: "키가 맞지 않아요" }, { status: 401 });

async function saidOf(promptId: string) {
  const { data } = await admin().from("vf_answers").select("transcript").eq("prompt_id", promptId).order("turn").order("created_at");
  return (data || []).map((a) => tidyTranscript(a.transcript || "")).join("\n");
}

// 원문에 없는 줄 (AI가 지어냈거나 운영자가 고친 줄)
function offLines(pages: any[], said: string) {
  const out: string[] = [];
  for (const p of pages || []) {
    if (p.t === "verse") for (const l of p.lines || []) if (!isVerbatim(l, said)) out.push(l);
    if (p.t === "big" && !isVerbatim(p.text, said)) out.push(p.text);
  }
  return out;
}

export async function GET(req: Request) {
  if (!ok(req)) return no();
  const { data } = await admin()
    .from("vf_prompts")
    .select("id, token, article_title, ask, text, finished_at, column_pages, column_ok_at, column_sent_at, vf_storytellers(label, vf_families(child_name))")
    .not("column_pages", "is", null)
    .order("finished_at", { ascending: false })
    .limit(30);
  const items = [];
  for (const p of (data || []) as any[]) {
    const said = await saidOf(p.id);
    items.push({
      id: p.id, token: p.token, title: p.article_title || "", question: p.ask || p.text,
      finishedAt: p.finished_at, okAt: p.column_ok_at, sentAt: p.column_sent_at,
      who: `${p.vf_storytellers?.vf_families?.child_name || ""} → ${p.vf_storytellers?.label || ""}`,
      pages: p.column_pages, said, off: offLines(p.column_pages, said),
    });
  }
  return NextResponse.json({ items });
}

export async function PUT(req: Request) {
  if (!ok(req)) return no();
  const { id, pages, title, approve } = await req.json().catch(() => ({}));
  if (!id) return NextResponse.json({ error: "id 없음" }, { status: 400 });
  const patch: any = {};
  if (Array.isArray(pages)) patch.column_pages = pages;
  if (typeof title === "string" && title.trim()) patch.article_title = title.trim().slice(0, 60);
  if (approve === true) patch.column_ok_at = new Date().toISOString();
  if (approve === false) patch.column_ok_at = null;
  const { error } = await admin().from("vf_prompts").update(patch).eq("id", id).is("column_sent_at", null);
  if (error) return NextResponse.json({ error: "저장 실패" }, { status: 500 });
  return NextResponse.json({ ok: true, off: Array.isArray(pages) ? offLines(pages, await saidOf(id)) : [] });
}
