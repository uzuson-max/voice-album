import { NextResponse } from "next/server";
import { admin, BUCKET } from "@/lib/supabaseAdmin";
import { SID_RE, questionsFor, type Setup } from "@/lib/studio";
import { transcribe, chatJSON } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 기록 속 녹음·영상 하나를 글로 옮기고, 잡지에 인용할 '실제로 한 말' 한 줄과 그 말의 맥락(about)을 고른다.
// 결과는 studio/{sid}/quote2-{파일}.json 에 저장 (한 번 만들면 다시 부르지 않는다. 예전 quote-*.json은 쓰지 않는다)
// 핵심: 편집자에게 "이 녹음이 어떤 장면이고, 화면에 어떤 질문이 떠 있었고, 누가 말했는지"를 같이 알려준다.

const PICK = `너는 두 사람이 스튜디오에서 남긴 녹음을 받아쓴 글에서, 기념 잡지에 인용할 한 문장을 고르는 편집자다.
아래 [장면]에 이 녹음이 어떤 순간인지, 화면에 떠 있던 질문, 누가 말했는지가 있다. 반드시 그 맥락 안에서 고른다.

규칙:
- 받아쓰기에 실제로 있는 말만 쓴다. 없는 말을 지어내거나 바꿔 말하지 않는다.
- 다음은 고르지 않는다: 안내 음성의 말("~해주세요", "~볼까요?"), 화면 질문을 소리 내어 읽은 부분, 시작 문장 예시를 그대로 읽은 부분.
- 질문에 대한 '대답' 중에서 고른다. 나중에 두 사람이 다시 읽었을 때 "아 그때 이 얘기 했지" 하고 바로 떠오를 문장이어야 한다.
- 앞뒤 대화 없이 그 문장만 읽어도 뜻이 통해야 한다. 대명사만 있고 무엇을 가리키는지 모르는 문장은 피한다.
- 장면, 장소, 물건, 그때 한 행동, 말버릇이 들어간 구체적인 말이 좋다. "좋았어", "고마워" 같은 뻔한 말은 피한다.
- "음", "어", "그니까", 말 반복 같은 군더더기만 덜어낸다. 말투(반말·사투리)는 그대로 둔다.
- 40자 안팎, 최대 70자.
- 받아쓰기가 뒤죽박죽이거나(잘못 들린 단어가 많아 뜻이 안 통함) 장면과 맞는 대답이 없으면 ok를 false로. 이상한 인용보다 없는 게 낫다.
- about: 이 문장이 무엇에 대한 대답인지 2~12자. 예: "처음 만난 날", "1년 뒤 우리", "그 시절 꿈". 화면 질문에서 따온다.
JSON: {"ok":true,"quote":"고른 문장","about":"맥락"}`;

// 질문 문장 속 {P}·{K}·{YOU|는} 자리를 이름으로 채운다 (조사는 맥락용이라 대충 맞아도 된다)
const fill = (s: string, P: string, K: string) =>
  s.replace(/\{P(\|[^}]*)?\}/g, P).replace(/\{K(\|[^}]*)?\}/g, K).replace(/\{YOU(\|[^}]*)?\}/g, "너").replace(/\n/g, " ");

function sceneOf(base: string, setup: Setup): string {
  const P = setup.parent || "신청자", K = setup.kid || "상대";
  const Q: any = questionsFor(setup.mode);
  const list = (arr: any[] = []) => arr.map((q) => "- " + fill(typeof q === "string" ? q : q.q, P, K)).join("\n");

  if (setup.mode === "couple") {
    if (base === "talk") return `커플(${P}, ${K})이 테이블에서 차를 마시며 나눈 대화. 둘 다 말한다.\n화면 질문:\n${list(Q.talk)}`;
    if (base === "lp") return `커플(${P}, ${K})이 각자 휴대폰 사진첩에서 고른 '우리 사진'을 보여주며 나눈 대화. 둘 다 말한다.\n이야깃거리:\n${list(Q.lp)}`;
    const m = base.match(/^interview-(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (n === 3) return `커플(${P}, ${K})이 둘이 함께 셀피로 찍은 영상. 둘 다 말한다.\n화면 질문:\n${list([Q.interview?.[2]])}`;
      const me = n === 1 ? P : K, you = n === 1 ? K : P;
      return `${me}가 혼자 카메라 앞에서 ${you}에게 남긴 영상 편지 (${you}는 자리를 비움). 말하는 사람은 ${me} 한 명.\n주제: 너는 모를 거야, 나만 아는 너(${you})의 귀여운 순간\n시작 문장 예시(이걸 그대로 읽은 부분은 고르지 않음): 너는 모르겠지만… / 그럴 때마다 나는… / 그래서 말인데…`;
    }
    if (base === "letter-read") return `커플(${P}, ${K})이 각자 쓴 편지를 서로 눈을 보며 소리 내어 읽어준 녹음. 처음에 쓴 한 문장 아래 오늘 새로 알게 된 상대에 대한 말을 덧붙인 편지다.`;
  } else {
    if (base === "talk") return `자녀(${K})가 부모(${P})에게 질문하고, 주로 ${P}가 대답하는 차 마시며 나눈 대화.\n화면 질문(자녀가 읽음 — 고르지 않음):\n${list(Q.talk)}`;
    if (base === "lp") return `${P}가 젊은 시절 노래를 들으며 자녀(${K})와 나눈 대화. 주로 ${P}가 대답한다.\n화면 질문:\n${list(Q.lp)}`;
    if (/^interview-\d+$/.test(base)) return `부모(${P})와 자녀(${K})가 휴대폰을 번갈아 들고 서로 질문하고 대답한 영상 인터뷰.\n질문 후보(묻는 사람이 소리 내어 읽음 — 고르지 않음):\n${list(Q.interview)}`;
    if (base === "letter-read") return `부모(${P})와 자녀(${K})가 각자 쓴 편지를 서로 눈을 보며 소리 내어 읽어준 녹음.`;
  }
  return "두 사람이 스튜디오에서 남긴 녹음.";
}

export async function POST(req: Request, { params }: { params: { sid: string } }) {
  if (!SID_RE.test(params.sid)) return NextResponse.json({ error: "잘못된 주소" }, { status: 400 });
  const { file } = await req.json().catch(() => ({} as any));
  const base = String(file || "").replace(/[^a-z0-9-]/gi, "");
  if (!base) return NextResponse.json({ error: "파일이 없어요" }, { status: 400 });

  const store = admin().storage.from(BUCKET);
  const dir = `studio/${params.sid}`;
  const out = `${dir}/quote2-${base}.json`;
  try { const { data } = await store.download(out); if (data) return NextResponse.json(JSON.parse(await data.text())); } catch {}

  const { data: list } = await store.list(dir, { limit: 100 });
  const f = list?.find((x) => x.name.replace(/\.[a-z0-9]+$/, "") === base);
  if (!f) return NextResponse.json({ error: "파일이 없어요" }, { status: 404 });

  let setup: Setup = { parent: "", kid: "" };
  try { const { data } = await store.download(`${dir}/meta.json`); if (data) setup = { ...setup, ...JSON.parse(await data.text()) }; } catch {}
  const scene = sceneOf(base, setup);

  let result: any = { ok: false };
  try {
    const { data } = await store.download(`${dir}/${f.name}`);
    if (!data) throw new Error("download");
    const buf = await data.arrayBuffer();
    const mime = (f.metadata as any)?.mimetype || "audio/mp4";
    // 이름을 알려주면 받아쓰기가 이름을 엉뚱한 단어로 듣는 일이 줄어든다. 한국어에 더 강한 모델 먼저, 안 되면 예전 모델
    const prompt = `${setup.parent || ""}, ${setup.kid || ""}. 스튜디오 합에서 두 사람이 나눈 대화.`;
    let text = "";
    try { text = await transcribe(buf, mime, { model: "gpt-4o-transcribe", prompt }); }
    catch { text = await transcribe(buf, mime, { prompt }); }
    text = text.trim();

    if (text.length < 15) result = { ok: false, transcript: text };
    else {
      const pick = await chatJSON(PICK, `[장면]\n${scene}\n\n[받아쓰기]\n${text.slice(0, 6000)}`, 0.2, "gpt-4o");
      const quote = String(pick.quote || "").trim().replace(/^["“'‘]|["”'’]$/g, "");
      const about = String(pick.about || "").trim().slice(0, 14);
      // 받아쓰기에 없는 말이면 버린다 (지어낸 인용 방지)
      const norm = (s: string) => s.replace(/[\s.,!?~…'"“”‘’·-]/g, "");
      const real = quote && norm(text).includes(norm(quote).slice(0, 12));
      result = { ok: !!pick.ok && !!real, quote: real ? quote : "", about: real ? about : "", transcript: text };
    }
  } catch { return NextResponse.json({ ok: false, error: "글로 옮기지 못했어요" }, { status: 500 }); }

  await store.upload(out, new Blob([JSON.stringify(result)], { type: "application/json" }), { upsert: true }).catch(() => {});
  return NextResponse.json(result);
}
