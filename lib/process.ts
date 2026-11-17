import { admin, BUCKET } from "./supabaseAdmin";
import { digestAnswer, transcribe, writeArticle } from "./ai";
import { isOpen } from "./time";
import { checkText } from "./check";
import { makeColumn } from "./column";

// 대답이 들어온 뒤 뒤에서: 받아쓰기 → (첫 대답이면) 제목·요약
export async function processAnswer(answerId: string) {
  const db = admin();
  const { data: a, error } = await db
    .from("vf_answers")
    .select("*, vf_prompts!vf_answers_prompt_id_fkey(text, ask), vf_storytellers(honorific, vf_families(child_name))")
    .eq("id", answerId)
    .single();
  if (!a) {
    console.error("[process] 대답을 못 읽음", answerId, error?.message);
    if (answerId) await db.from("vf_answers").update({ process_error: "read: " + (error?.message || "없음") }).eq("id", answerId);
    return;
  }
  const question = (a as any).vf_prompts?.ask || (a as any).vf_prompts?.text || "";
  const honorific = (a as any).vf_storytellers?.honorific || "부모님";

  let transcript: string | null = null;
  let problem: string | null = null;
  try {
    const { data: file, error: dl } = await db.storage.from(BUCKET).download(a.media_path);
    if (!file) problem = "download: " + (dl?.message || "없음");
    else if (file.size === 0) problem = "empty: 녹음 파일이 비어 있음";
    // Whisper 한도 25MB — 대부분의 음성은 들어가고, 긴 영상은 건너뛴다
    else if (file.size >= 24 * 1024 * 1024) problem = "too_big: " + file.size;
    else transcript = await transcribe(await file.arrayBuffer(), a.mime || "audio/webm");
  } catch (e: any) {
    problem = "stt: " + String(e?.message || e).slice(0, 300);
    console.error("[process] STT 실패", e?.message);
  }

  // 받아쓰기는 바로 저장 — 진행자 한마디(/next)가 요약을 기다리지 않게. 실패 이유도 남긴다.
  await db.from("vf_answers").update({ transcript: transcript ?? "", process_error: problem }).eq("id", answerId);

  const patch: any = {};
  if (a.turn === 0) {
    patch.title = question.slice(0, 24);
    if (transcript && transcript.trim().length > 10) {
      try {
        const d = await digestAnswer({ honorific, question, transcript });
        const childName = (a as any).vf_storytellers?.vf_families?.child_name || "";
        patch.title = checkText(d.title || patch.title, { childName, honorific }).text;
        patch.summary = d.summary ? checkText(d.summary, { childName, honorific }).text : null;
      } catch (e: any) {
        console.error("[process] 요약 실패", e?.message);
      }
    }
  }
  if (Object.keys(patch).length) await db.from("vf_answers").update(patch).eq("id", answerId);
}

// 받아쓰기가 끝날 때까지 기다린다 (최대 ms)
export async function waitTranscript(answerId: string, ms = 25000): Promise<any | null> {
  const db = admin();
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const { data } = await db.from("vf_answers").select("*").eq("id", answerId).maybeSingle();
    if (data && data.transcript !== null) return data;
    await new Promise((r) => setTimeout(r, 700));
  }
  return null;
}

// 한 질문의 이야기 시간이 끝나면: 우리집 신문 기사 + 다음 주 이어지는 질문 (한 번만)
export async function finishPrompt(promptId: string) {
  const db = admin();
  const { data: p } = await db
    .from("vf_prompts")
    .select("*, vf_storytellers(id, honorific, unseal_at, vf_families(child_name))")
    .eq("id", promptId)
    .maybeSingle();
  if (!p || p.finished_at) return;
  // 먼저 표시해서 두 번 돌지 않게
  const { data: lock } = await db
    .from("vf_prompts")
    .update({ finished_at: new Date().toISOString() })
    .eq("id", promptId)
    .is("finished_at", null)
    .select("id");
  if (!lock?.length) return;

  const st: any = (p as any).vf_storytellers;
  const { data: answers } = await db
    .from("vf_answers")
    .select("id, turn, asked, transcript, unseal_at")
    .eq("prompt_id", promptId)
    .order("turn")
    .order("created_at");
  // 한 달에 한 번 '하나 더'(노래·이름 부르기·가족에게)는 기사에 섞지 않고 목소리 카드로 따로 둔다
  const encoreWeek = !!(p.week && p.half);
  const turns = (answers || [])
    .filter((a) => !(encoreWeek && a.turn > 0))
    .filter((a) => a.transcript && a.transcript.trim().length > 5)
    .map((a) => ({ asked: a.turn === 0 ? p.ask || p.text : a.asked || "", transcript: a.transcript as string }));
  if (!turns.length) return;

  try {
    const art = await writeArticle({
      honorific: st?.honorific || "부모님",
      childName: st?.vf_families?.child_name || "",
      question: p.ask || p.text,
      turns,
    });
    // 1차 검수: 이름 조사·3인칭을 고치고, 사람이 봐야 할 건 flags로 남긴다
    const who = { childName: st?.vf_families?.child_name || "", honorific: st?.honorific || "부모님" };
    const ct = checkText(art.title || "", who);
    const cb = checkText(art.body || "", who);
    const flags = [...ct.flags, ...cb.flags, ...(art.fallback ? ["기사 대신 원문 사용"] : [])];
    await db
      .from("vf_prompts")
      .update({
        article_title: ct.text || null,
        article: cb.text || null,
        article_quote: art.quote || null,
        article_flags: flags.length ? flags.join(" / ") : null,
        article_points: art.points.map((x) => ({ head: checkText(x.head, who).text, text: checkText(x.text, who).text })),
        article_facts: art.facts.map((x) => ({ ...x, text: checkText(x.text, who).text })),
      })
      .eq("id", promptId);
    // 바로 알리지 않는다: 칼럼(시집형)을 엮어두고, 다음 날 검수 후 자녀·부모님께 함께 간다 (lib/column.ts)
    if (!p.article) await makeColumn(promptId).catch(() => {});

    // 12주 과정 질문은 순서가 정해져 있어서 AI 이어지는 질문을 끼워 넣지 않는다
    // 처음 엮을 때만 (잡지 칸을 채우려고 다시 엮을 땐 질문이 또 생기지 않게)
    if (art.nextQuestion && !p.week && !p.article) {
      const { data: first } = await db
        .from("vf_prompts")
        .select("position")
        .eq("storyteller_id", p.storyteller_id)
        .eq("status", "queued")
        .order("position")
        .limit(1)
        .maybeSingle();
      const unseal = answers?.[0]?.unseal_at ?? null;
      await db.from("vf_prompts").insert({
        storyteller_id: p.storyteller_id,
        text: art.nextQuestion,
        format: "audio",
        source: "followup",
        position: (first?.position ?? 0) - 1,
        from_answer_id: answers?.[0]?.id ?? null,
        // 봉인된 대답에서 나온 질문은 자녀에게 내용을 숨긴다 (열리는 날의 설렘을 지키기 위해)
        masked: !isOpen(unseal),
      });
    }
  } catch (e: any) {
    console.error("[finish] 기사 실패", e?.message);
    await db.from("vf_prompts").update({ finished_at: null }).eq("id", promptId);
  }
}

// 놓친 처리 되살리기 (매시간): 받아쓰기가 안 된 대답, 기사가 안 나온 이야기
export async function healPending(limit = 4) {
  const db = admin();
  const log: any[] = [];
  const tenMin = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: stuck } = await db
    .from("vf_answers")
    .select("id")
    .or("transcript.is.null,process_error.like.stt:*,process_error.like.download:*,process_error.like.read:*")
    .lt("created_at", tenMin)
    .order("created_at", { ascending: false })
    .limit(limit);
  for (const a of stuck || []) {
    await processAnswer(a.id).catch(() => {});
    log.push({ healedAnswer: a.id });
  }
  // 끝났는데 기사가 없는 이야기 → 다시 엮기 (받아쓰기가 있는 것만)
  const { data: noArticle } = await db
    .from("vf_prompts")
    .select("id, vf_answers!vf_answers_prompt_id_fkey!inner(transcript)")
    .not("finished_at", "is", null)
    .is("article", null)
    .not("vf_answers.transcript", "is", null)
    .neq("vf_answers.transcript", "")
    .limit(limit);
  for (const p of noArticle || []) {
    await db.from("vf_prompts").update({ finished_at: null }).eq("id", p.id);
    await finishPrompt(p.id).catch(() => {});
    log.push({ healedArticle: p.id });
  }
  // 최근 3일 안에 끝났는데 칼럼이 없는 이야기 → 칼럼 엮기 (예전 이야기는 건드리지 않는다)
  const threeDays = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const { data: noCol } = await db
    .from("vf_prompts")
    .select("id")
    .not("article", "is", null)
    .is("column_pages", null)
    .gt("finished_at", threeDays)
    .limit(limit);
  for (const p of noCol || []) {
    await makeColumn(p.id).catch(() => {});
    log.push({ healedColumn: p.id });
  }
  return log;
}
