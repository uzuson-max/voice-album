import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { SID_RE, STUDIO } from "@/lib/studio";

export const dynamic = "force-dynamic";

async function readJson(store: any, path: string) {
  try { const { data } = await store.download(path); return data ? JSON.parse(await data.text()) : null; } catch { return null; }
}

// 결과 다이어리: 체험 시작(meta.json) 후 24시간 동안만 보고 내려받을 수 있다
export async function GET(req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const store = admin().storage.from(BUCKET);
  const dir = `studio/${params.sid}`;
  const { data: list } = await store.list(dir, { limit: 100 });
  const meta = list?.find((f) => f.name === "meta.json");
  if (!meta) return NextResponse.json({ error: "기록을 찾을 수 없어요" }, { status: 404 });

  const expiresAt = new Date(meta.created_at || meta.updated_at || Date.now()).getTime() + STUDIO.keepHours * 3600_000;
  // 운영자 열쇠(?key=STUDIO_ADMIN_KEY)가 맞으면 보관 시간이 지나도 열람 가능
  const need = (process.env.STUDIO_ADMIN_KEY || "").trim();
  const isOwner = !!need && new URL(req.url).searchParams.get("key") === need;
  if (!isOwner && Date.now() > expiresAt) return NextResponse.json({ error: "보관 시간이 끝났어요", expired: true }, { status: 410 });

  const [setup, diary] = await Promise.all([readJson(store, `${dir}/meta.json`), readJson(store, `${dir}/diary.json`)]);
  const files = [];
  for (const f of list || []) {
    if (f.name.endsWith(".json") || f.name.startsWith("review-")) continue;
    const path = `${dir}/${f.name}`;
    const [{ data: view }, { data: dl }] = await Promise.all([
      store.createSignedUrl(path, 3600),
      store.createSignedUrl(path, 3600, { download: `우리집레코드_${f.name}` }),
    ]);
    files.push({ name: f.name, mime: (f.metadata as any)?.mimetype || "", url: view?.signedUrl, download: dl?.signedUrl });
  }
  // 이미 만들어진 인용(실제로 한 말 한 줄)
  // 이미 만들어진 잡지 한 칸 (장면 한 줄 + 실제로 한 말 + 맥락)
  const quotes: Record<string, { scene?: string; quote?: string; about?: string }> = {};
  await Promise.all((list || []).filter((f) => /^quote3-.+\.json$/.test(f.name)).map(async (f) => {
    const q = await readJson(store, `${dir}/${f.name}`);
    if (q?.ok && (q.scene || q.quote)) quotes[f.name.slice(7, -5)] = { scene: q.scene || "", quote: q.quote || "", about: q.about || "" };
  }));
  return NextResponse.json({ setup: setup || {}, diary, expiresAt, files, quotes });
}

// 후기(review) · '매주 질문 주고받기' 알림 신청(interest)
export async function POST(req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const b = await req.json().catch(() => ({} as any));
  const at = new Date().toISOString();
  let name = "interest.json", body: any;
  if (b.type === "review") {
    name = "review.json";
    body = { stars: Math.min(5, Math.max(0, Number(b.stars) || 0)), text: String(b.text || "").slice(0, 500), consent: !!b.consent, voice: !!b.voice, at };
  } else {
    body = { phone: String(b.phone || "").replace(/[^0-9]/g, "").slice(0, 11), at };
  }
  await admin().storage.from(BUCKET)
    .upload(`studio/${params.sid}/${name}`, new Blob([JSON.stringify(body)], { type: "application/json" }), { upsert: true })
    .catch(() => {});
  return NextResponse.json({ ok: true });
}
