import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { SID_RE } from "@/lib/studio";
import { transcribe, chatJSON } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 기록 속 녹음·영상 하나를 글로 옮기고, 잡지에 인용할 '실제로 한 말' 한 줄을 고른다.
// 결과는 studio/{sid}/quote-{파일}.json 에 저장 (한 번 만들면 다시 부르지 않는다. 보관 정리 때도 json은 남는다)
const PICK = `너는 두 사람의 대화 녹음을 받아쓴 글에서, 기념 잡지에 인용할 한 문장을 고르는 편집자다.
규칙:
- 받아쓰기에 실제로 있는 말만 쓴다. 없는 말을 지어내거나 바꿔 말하지 않는다.
- 진행자(안내 음성)가 한 말은 고르지 않는다. 예: "~해주세요", "~볼까요?", "지금부터 녹음할게요" 같은 안내문.
- 가장 구체적이고 그 사람다운 한 문장을 고른다. 장면, 장소, 물건, 그때 한 행동, 말버릇이 들어간 말이 좋다.
- "좋았어", "고마워"처럼 누구나 할 수 있는 뻔한 말은 피한다.
- "음", "어", "그니까", 같은 말 반복 같은 군더더기만 덜어낸다. 말투(반말·사투리)는 그대로 둔다.
- 40자 안팎, 최대 70자.
- 고를 만한 말이 없으면 ok를 false로.
JSON: {"ok":true,"quote":"고른 문장"}`;

export async function POST(req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const { file } = await req.json().catch(() => ({} as any));
  const base = String(file || "").replace(/[^a-z0-9-]/gi, "");
  if (!base) return NextResponse.json({ error: "파일이 없어요" }, { status: 400 });

  const store = admin().storage.from(BUCKET);
  const dir = `studio/${params.sid}`;
  const out = `${dir}/quote-${base}.json`;
  try { const { data } = await store.download(out); if (data) return NextResponse.json(JSON.parse(await data.text())); } catch {}

  const { data: list } = await store.list(dir, { limit: 100 });
  const f = list?.find((x) => x.name.replace(/\.[a-z0-9]+$/, "") === base);
  if (!f) return NextResponse.json({ error: "파일이 없어요" }, { status: 404 });

  let result: any = { ok: false };
  try {
    const { data } = await store.download(`${dir}/${f.name}`);
    if (!data) throw new Error("download");
    const text = (await transcribe(await data.arrayBuffer(), (f.metadata as any)?.mimetype || "audio/mp4")).trim();
    if (text.length < 15) result = { ok: false, transcript: text };
    else {
      const pick = await chatJSON(PICK, text.slice(0, 6000), 0.3);
      const quote = String(pick.quote || "").trim().replace(/^["“'‘]|["”'’]$/g, "");
      // 받아쓰기에 없는 말이면 버린다 (지어낸 인용 방지)
      const norm = (s: string) => s.replace(/[\s.,!?~…'"“”‘’·-]/g, "");
      const real = quote && norm(text).includes(norm(quote).slice(0, 12));
      result = { ok: !!pick.ok && !!real, quote: real ? quote : "", transcript: text };
    }
  } catch { return NextResponse.json({ ok: false, error: "글로 옮기지 못했어요" }, { status: 500 }); }

  await store.upload(out, new Blob([JSON.stringify(result)], { type: "application/json" }), { upsert: true }).catch(() => {});
  return NextResponse.json(result);
}
