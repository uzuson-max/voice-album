import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { SID_RE, STUDIO } from "@/lib/studio";

export const dynamic = "force-dynamic";

// 결과 페이지: 체험 시작(meta.json) 후 24시간 동안만 보고 내려받을 수 있다
export async function GET(_req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const store = admin().storage.from(BUCKET);
  const dir = `studio/${params.sid}`;
  const { data: list } = await store.list(dir, { limit: 100 });
  const meta = list?.find((f) => f.name === "meta.json");
  if (!meta) return NextResponse.json({ error: "기록을 찾을 수 없어요" }, { status: 404 });

  const expiresAt = new Date(meta.created_at || meta.updated_at || Date.now()).getTime() + STUDIO.keepHours * 3600_000;
  if (Date.now() > expiresAt) return NextResponse.json({ error: "보관 시간이 끝났어요", expired: true }, { status: 410 });

  let setup: any = {};
  try {
    const { data } = await store.download(`${dir}/meta.json`);
    if (data) setup = JSON.parse(await data.text());
  } catch {}

  const files = [];
  for (const f of list || []) {
    if (f.name.endsWith(".json")) continue;
    const path = `${dir}/${f.name}`;
    const [{ data: view }, { data: dl }] = await Promise.all([
      store.createSignedUrl(path, 3600),
      store.createSignedUrl(path, 3600, { download: `우리집레코드_${f.name}` }),
    ]);
    const mime = (f.metadata as any)?.mimetype || "";
    files.push({ name: f.name, mime, url: view?.signedUrl, download: dl?.signedUrl });
  }
  return NextResponse.json({ setup, expiresAt, files });
}

// '매주 질문 주고받기' 관심 표시 — 출시되면 연락할 번호를 남긴다
export async function POST(req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const { phone } = await req.json().catch(() => ({} as any));
  const body = JSON.stringify({ phone: String(phone || "").replace(/[^0-9]/g, "").slice(0, 11), at: new Date().toISOString() });
  await admin().storage.from(BUCKET)
    .upload(`studio/${params.sid}/interest.json`, new Blob([body], { type: "application/json" }), { upsert: true })
    .catch(() => {});
  return NextResponse.json({ ok: true });
}
