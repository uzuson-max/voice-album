import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

// 사장님용: 체험 기록·후기·구독 관심 목록. Vercel 환경변수 STUDIO_ADMIN_KEY 로 연다
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") || "";
  const need = (process.env.STUDIO_ADMIN_KEY || "").trim();
  if (!need || key !== need) return NextResponse.json({ error: "열쇠가 맞지 않아요" }, { status: 403 });

  const store = admin().storage.from(BUCKET);
  const read = async (p: string) => { try { const { data } = await store.download(p); return data ? JSON.parse(await data.text()) : null; } catch { return null; } };
  const { data: dirs } = await store.list("studio", { limit: 200, sortBy: { column: "created_at", order: "desc" } });

  const rows = await Promise.all((dirs || []).filter((d) => !d.name.includes(".")).map(async (d) => {
    const dir = `studio/${d.name}`;
    const [meta, diary, review, interest] = await Promise.all(["meta", "diary", "review", "interest"].map((n) => read(`${dir}/${n}.json`)));
    let voice: string | null = null;
    if (review?.voice) {
      const { data: l } = await store.list(dir, { search: "review-voice", limit: 1 });
      if (l?.[0]) voice = (await store.createSignedUrl(`${dir}/${l[0].name}`, 3600)).data?.signedUrl || null;
    }
    return { sid: d.name, meta, minutes: diary?.minutes ?? null, review, voice, phone: interest?.phone || null };
  }));
  rows.sort((a, b) => String(b.meta?.at || "").localeCompare(String(a.meta?.at || "")));
  return NextResponse.json({ rows });
}
