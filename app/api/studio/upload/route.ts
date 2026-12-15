import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { SID_RE, STUDIO } from "@/lib/studio";

export const dynamic = "force-dynamic";

// 스튜디오 체험: 녹음·영상·사진을 저장소로 바로 올리는 주소를 발급한다
// 입장 코드는 Vercel 환경변수 STUDIO_CODE (예약 손님에게만 알려준다). 비어 있으면 검사하지 않는다
export async function POST(req: Request) {
  const { sid, code, name, mime } = await req.json().catch(() => ({} as any));
  const need = (process.env.STUDIO_CODE || "").trim();
  if (need && String(code || "").trim() !== need)
    return NextResponse.json({ error: "입장 코드가 맞지 않아요" }, { status: 403 });
  if (!SID_RE.test(String(sid || ""))) return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });

  const safe = String(name || "file").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "file";
  const m = String(mime || "");
  const ext = m.includes("json") ? "json" : m.startsWith("image/") ? (m.includes("png") ? "png" : "jpg")
    : m.includes("mp4") ? "mp4" : m.includes("ogg") ? "ogg" : "webm";
  const path = `studio/${sid}/${safe}.${ext}`;

  if (safe === "meta") await sweep().catch(() => {}); // 새 체험이 시작될 때, 보관 기간이 지난 기록을 정리한다

  const { data, error } = await admin().storage.from(BUCKET).createSignedUploadUrl(path, { upsert: true });
  if (error || !data) return NextResponse.json({ error: "업로드 준비 실패" }, { status: 500 });
  return NextResponse.json({ path, uploadToken: data.token });
}

// 무료 저장공간(1GB)을 넘지 않게: 보관 기간이 지난 체험의 사진·녹음·영상은 지우고, 분석용 json(meta·diary·review)만 남긴다
async function sweep() {
  const store = admin().storage.from(BUCKET);
  const limit = Date.now() - STUDIO.keepHours * 3600_000;
  const { data: dirs } = await store.list("studio", { limit: 1000 });
  for (const d of dirs || []) {
    if (!SID_RE.test(d.name)) continue;
    const { data: files } = await store.list(`studio/${d.name}`, { limit: 100 });
    const media = (files || []).filter((f) => !f.name.endsWith(".json"));
    if (!media.length) continue;
    const meta = (files || []).find((f) => f.name === "meta.json");
    const born = new Date(meta?.created_at || media[0].created_at || Date.now()).getTime();
    if (born < limit) await store.remove(media.map((f) => `studio/${d.name}/${f.name}`));
  }
}
