import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { tidyTranscript } from "@/lib/ai";

export const dynamic = "force-dynamic";

// 회차 칼럼(시집형) — 부모님·자녀가 같은 링크로 본다
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const db = admin();
  const { data: p } = await db
    .from("vf_prompts")
    .select("id, storyteller_id, text, ask, week, finished_at, article_title, column_pages, photo_path, selfie_path, cover_path, vf_storytellers(label, honorific)")
    .eq("token", params.token)
    .maybeSingle();
  if (!p || !(p as any).column_pages) return NextResponse.json({ error: "아직 엮는 중이에요" }, { status: 404 });
  const sign = async (path?: string | null) =>
    path ? (await db.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 12)).data?.signedUrl || null : null;

  // 몇 호인지: 이 부모님의 끝난 이야기 중 이것까지의 순서
  const { count } = await db
    .from("vf_prompts")
    .select("id", { count: "exact", head: true })
    .eq("storyteller_id", p.storyteller_id)
    .not("finished_at", "is", null)
    .lte("finished_at", p.finished_at);

  const { data: answers } = await db
    .from("vf_answers")
    .select("turn, asked, media_path, media_type, transcript")
    .eq("prompt_id", p.id)
    .order("turn")
    .order("created_at");
  const media = [];
  for (const a of answers || []) {
    media.push({
      asked: a.turn === 0 ? p.ask || p.text : a.asked || "",
      url: await sign(a.media_path),
      type: a.media_type || "audio",
      text: tidyTranscript(a.transcript || ""),
    });
  }
  const st: any = (p as any).vf_storytellers || {};
  return NextResponse.json({
    no: count || 1,
    label: st.label || "부모님",
    title: p.article_title || p.ask || p.text,
    question: p.ask || p.text,
    date: p.finished_at,
    coverUrl: await sign(p.cover_path || p.selfie_path),
    photoUrl: await sign(p.photo_path),
    pages: (p as any).column_pages,
    media,
  });
}

async function promptOf(token: string) {
  const { data } = await admin().from("vf_prompts").select("id, storyteller_id").eq("token", token).maybeSingle();
  return data;
}

// 사진 칸 바꾸기 — 1) 업로드 주소
export async function POST(_req: Request, { params }: { params: { token: string } }) {
  const p = await promptOf(params.token);
  if (!p) return NextResponse.json({ error: "링크를 찾을 수 없어요" }, { status: 404 });
  const path = `${p.storyteller_id}/${p.id}/photo-${Date.now()}.jpg`;
  const { data, error } = await admin().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: "업로드 준비 실패" }, { status: 500 });
  return NextResponse.json({ path, uploadToken: data.token });
}

// 2) 올린 사진을 이 호의 사진으로
export async function PUT(req: Request, { params }: { params: { token: string } }) {
  const p = await promptOf(params.token);
  if (!p) return NextResponse.json({ error: "링크를 찾을 수 없어요" }, { status: 404 });
  const { path } = await req.json().catch(() => ({}));
  if (typeof path !== "string" || !path.startsWith(`${p.storyteller_id}/${p.id}/photo-`))
    return NextResponse.json({ error: "잘못된 사진이에요" }, { status: 400 });
  const { error } = await admin().from("vf_prompts").update({ photo_path: path }).eq("id", p.id);
  if (error) return NextResponse.json({ error: "저장 실패" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
