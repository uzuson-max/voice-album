// lib/column.ts
// 회차 칼럼(시집형): 부모님이 한 말에서 고르고 줄만 바꾼다. 새 문장은 한 글자도 쓰지 않는다.
// 녹음한 다음 날 오전 10시 이후, 운영자가 검수(승인)한 칼럼만 자녀(카톡)·부모님(문자)께 함께 간다.

import { admin } from "./supabaseAdmin";
import { chatJSON, normText, tidyTranscript } from "./ai";
import { sendKakao, sendText } from "./sms";
import { APP_NAME, appUrl } from "./brand";
import { josa } from "./korean";
import { kstParts } from "./time";

export type ColPage =
  | { t: "big"; text: string }
  | { t: "verse"; lines: string[]; at: "tl" | "tr" | "c" | "bl" | "br" }
  | { t: "photo" };

// 베타 동안은 검수 필수. 끄려면 Vercel 환경변수 COLUMN_REVIEW=0
export const needsReview = () => process.env.COLUMN_REVIEW !== "0";

const SYSTEM = `너는 시집 편집자다. 부모님이 녹음으로 한 말을 시집처럼 여백 많은 페이지로 엮는다.
절대 규칙:
- 새 단어·새 문장을 쓰지 않는다. 부모님이 한 말에서 그대로 잘라 고르기만 한다. 고치거나 이어 붙이거나 요약하지 않는다.
- "음", "어", "그러니까" 같은 군말이 문장 맨 앞·맨 뒤에 붙은 경우만 떼어낸다.
- 한 줄은 8~20자. 원문 문장을 끊어 줄을 바꾼다. 줄을 순서대로 이으면 원문 그대로여야 한다.
고르는 법:
- big: 이 회차에서 가장 마음이 담긴 한 문장 (30자 이내, 원문 그대로).
- verses: 2~5개 묶음. 한 묶음 = 한 페이지 = 한 가지 내용(2~4줄). 내용이 조금이라도 바뀌면 다음 묶음으로 넘긴다.
- 장면이 선명한 말, 사람이 나오는 말, 마음이 드러나는 말을 이야기 순서대로. 설명·반복·곁가지는 버린다.
- 대답이 짧으면 묶음도 적게. 억지로 채우지 않는다.
JSON: {"big":"...","verses":[["줄","줄"],["줄","줄","줄"]]}`;

const AT: ("tl" | "tr" | "c" | "bl" | "br")[] = ["tl", "br", "c", "tr", "bl"];

// 원문에 그대로 있는 줄인지 (공백·문장부호 무시)
export function isVerbatim(line: string, said: string) {
  const n = normText(line);
  return n.length > 0 && normText(said).includes(n);
}

// AI가 실패하거나 다 걸러지면: 원문 문장을 그대로 2~3문장씩 나눈다
function fallbackVerses(said: string): string[][] {
  const sents = said.split(/(?<=[.?!요다죠])\s+/).map((s) => s.trim()).filter((s) => s.length > 4);
  const out: string[][] = [];
  for (let i = 0; i < sents.length && out.length < 4; i += 2) out.push(sents.slice(i, i + 2));
  return out;
}

export function buildPages(big: string | null, verses: string[][]): ColPage[] {
  const pages: ColPage[] = [];
  verses.forEach((lines, i) => {
    pages.push({ t: "verse", lines, at: AT[i % AT.length] });
    if (i === 0 && big) pages.push({ t: "big", text: big }); // 첫 장면 다음에 한 줄을 크게
  });
  if (!verses.length && big) pages.push({ t: "big", text: big });
  pages.splice(Math.min(pages.length, 3), 0, { t: "photo" }); // 중간쯤 사진 칸
  return pages;
}

export async function composeColumn(transcripts: string[]): Promise<ColPage[]> {
  const said = transcripts.map(tidyTranscript).filter(Boolean).join("\n");
  if (!said.trim()) return [];
  let big: string | null = null;
  let verses: string[][] = [];
  try {
    const out = await chatJSON(SYSTEM, said.slice(0, 9000), 0.2, process.env.ARTICLE_MODEL || "gpt-4.1");
    big = out.big && isVerbatim(out.big, said) ? String(out.big).trim().slice(0, 40) : null;
    verses = (Array.isArray(out.verses) ? out.verses : [])
      .map((v: any) => (Array.isArray(v) ? v : []).map((l: any) => String(l || "").trim()).filter((l: string) => isVerbatim(l, said)).slice(0, 4))
      .filter((v: string[]) => v.length)
      .slice(0, 5);
  } catch (e: any) {
    console.error("[column] AI 실패", e?.message);
  }
  if (!verses.length) verses = fallbackVerses(said);
  return buildPages(big, verses);
}

// 이야기 하나의 칼럼 만들기 + 운영자에게 검수 알림
export async function makeColumn(promptId: string) {
  const db = admin();
  const { data: answers } = await db
    .from("vf_answers")
    .select("turn, transcript")
    .eq("prompt_id", promptId)
    .order("turn")
    .order("created_at");
  const pages = await composeColumn((answers || []).map((a) => a.transcript || ""));
  if (!pages.length) return;
  await db.from("vf_prompts").update({ column_pages: pages }).eq("id", promptId);
  const to = process.env.ADMIN_PHONE;
  if (to && needsReview())
    await sendText(to, `[${APP_NAME}] 검수할 칼럼이 생겼어요\n${appUrl()}/admin/columns`, "칼럼 검수").catch(() => {});
}

// 매시간: 녹음한 다음 날 10~20시, 승인된 칼럼을 자녀·부모님께 함께 보낸다
export async function sendDueColumns(now = new Date()) {
  const { hour, date } = kstParts(now);
  if (hour < 10 || hour > 20) return [];
  const todayStart = new Date(`${date}T00:00:00+09:00`).toISOString();
  const db = admin();
  let q: any = db
    .from("vf_prompts")
    .select("id, token, storyteller_id, article_title, vf_storytellers(label, phone, vf_families(child_phone))")
    .not("column_pages", "is", null)
    .is("column_sent_at", null)
    .lt("finished_at", todayStart)
    .limit(10);
  if (needsReview()) q = q.not("column_ok_at", "is", null);
  const { data } = await q;
  const log: any[] = [];
  for (const p of (data || []) as any[]) {
    const { data: lock } = await db
      .from("vf_prompts")
      .update({ column_sent_at: now.toISOString(), notified_at: now.toISOString() })
      .eq("id", p.id)
      .is("column_sent_at", null)
      .select("id");
    if (!lock?.length) continue;
    const st = p.vf_storytellers || {};
    const label = st.label || "부모님";
    const { count } = await db
      .from("vf_prompts")
      .select("id", { count: "exact", head: true })
      .eq("storyteller_id", p.storyteller_id)
      .not("column_sent_at", "is", null);
    const nth = String(count || 1);
    const title = p.article_title || "새 이야기";
    const link = `${appUrl()}/c/${p.token}`;
    const child = st.vf_families?.child_phone;
    if (child)
      await sendKakao(
        child,
        "arrival",
        { "#{부모호칭}": label, "#{회차}": nth, "#{질문제목}": title, "#{링크경로}": `c/${p.token}` },
        `[${APP_NAME}] ${josa(label, "이/가")} 들려준 이야기가 ${nth}호로 나왔어요.\n\n‘${title}’\n\n${link}`,
        "이야기 도착"
      ).catch(() => {});
    if (st.phone)
      await sendText(st.phone, `어제 들려주신 이야기가 ${nth}호로 나왔어요\n\n‘${title}’\n\n${link}`, `${APP_NAME} ${nth}호`).catch(() => {});
    log.push({ column: p.id });
  }
  return log;
}
