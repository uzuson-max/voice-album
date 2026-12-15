"use client";
// 기록지 인쇄 화면 — /studio/sheet (가족) · /couple/sheet (커플). PC에서 열고 인쇄(A4 3장)
// 1장 부모님 기록지 · 2장 자녀 기록지 · 3장 질문지(테이블에 한 장)
import { questionsFor, type Mode } from "@/lib/studio";

const g = (t: string) => t.replace(/\{P\}/g, "엄마(아빠)").replace(/\{K\}/g, "딸(아들)").replace(/\n/g, " ");
const WHO = {
  family: [
    { tag: "부모님", you: "딸 · 아들", ex: "예) 지금 나에게 우리 딸은 '늘 바쁜 막내' 같은 사람" },
    { tag: "자녀", you: "엄마 · 아빠", ex: "예) 지금 나에게 엄마는 '든든한 버팀목' 같은 사람" },
  ],
  couple: [
    { tag: "한 사람", you: "너", ex: "" },
    { tag: "또 한 사람", you: "너", ex: "" },
  ],
};

export function SheetView({ mode = "family" }: { mode?: Mode }) {
  const who = WHO[mode];
  const Q = questionsFor(mode);
  const couple = mode === "couple";
  return (
    <div className="sheets">
      <style>{`
        @page { size: A4; margin: 0; }
        body { background: #ddd; }
        .sheets { font-family: var(--sans); color: #2F2B28; }
        .pg { width: 210mm; height: 297mm; padding: 16mm 18mm; margin: 10mm auto; background: #FBF8F3; box-sizing: border-box; display: flex; flex-direction: column; page-break-after: always; break-after: page; }
        .top { display: flex; justify-content: space-between; font-size: 9.5pt; letter-spacing: .12em; color: #9A4E2A; font-weight: 700; }
        .h { font-family: var(--serif); font-size: 19pt; font-weight: 600; margin: 6mm 0 2mm; line-height: 1.4; }
        .s { font-size: 10pt; color: #77706A; line-height: 1.6; }
        .lbl { font-size: 9.5pt; font-weight: 700; color: #9A4E2A; margin-bottom: 2mm; }
        .ln { border-bottom: 1px solid #D6CDBF; height: 9mm; }
        .circle { display: inline-block; border: 1px solid #D6CDBF; border-radius: 99px; padding: 0.5mm 3.5mm; margin: 0 1mm; font-size: 15pt; }
        .sec { border-top: 1.5px solid #2F2B28; padding-top: 3mm; margin-top: 5mm; }
        .no { display: inline-block; width: 5.5mm; height: 5.5mm; border-radius: 50%; background: #B5653A; color: #fff; font-size: 8.5pt; text-align: center; line-height: 5.5mm; margin-right: 2mm; font-weight: 700; }
        .q { font-family: var(--serif); font-size: 12.5pt; line-height: 1.6; padding: 2.2mm 0; border-bottom: 1px dashed #D6CDBF; }
        .pg:last-child { page-break-after: auto; break-after: auto; }
        .no-print { text-align: center; margin: 16px; }
        @media print { body { background: none; } .pg { margin: 0; } .no-print { display: none; } }
      `}</style>
      <div className="no-print"><button onClick={() => window.print()} style={{ padding: "12px 24px", fontSize: 16 }}>인쇄하기 (A4 3장)</button></div>

      {who.map((w) => (
        <div className="pg" key={w.tag}>
          <div className="top"><span>우리집 레코드 · {couple ? "우리 둘의 기록" : "우리 가족의 기록"}</span><span>{couple ? "기록지" : `${w.tag} 기록지`}</span></div>

          <div className="sec" style={{ marginTop: "4mm" }}>
            <div><span className="no">1</span><b>{couple ? "처음에 쓰는 한 문장" : "처음에 쓰는 한 줄"}</b> <span className="s">· 다 쓰면 접어서 덮어두세요</span></div>
            {couple ? <div className="h">한 문장으로 상대를 설명해주세요</div>
              : <><div className="h">지금 나에게 <span className="circle">{w.you}</span> 는 ______ 같은 사람</div><div className="s">{w.ex}</div></>}
            <div className="ln" />
          </div>

          <div className="sec" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div><span className="no">2</span><b>서로의 얼굴</b> <span className="s">· {couple ? "매일 보던 얼굴이지만, 작은 점 하나까지 천천히" : "눈가의 주름, 작은 점까지 천천히"}</span></div>
            <div style={{ flex: 1, border: "1px solid #D6CDBF", borderRadius: "3mm", marginTop: "3mm", minHeight: "70mm" }} />
          </div>

          {couple && (
            <div className="sec">
              <div><span className="no">3</span><b>우리의 주제곡</b> <span className="s">· LP 소파에서, 둘이 정한 노래 제목</span></div>
              <div className="ln" />
            </div>
          )}

          <div className="sec">
            <div><span className="no">{couple ? 4 : 3}</span><b>{couple ? "오늘 새로 알게 된 너" : "오늘 새로 알게 된 것"}</b> <span className="s">· 마지막 책상에서</span></div>
            <div className="ln" /><div className="ln" />
          </div>

          <div className="sec">
            <div><span className="no">{couple ? 5 : 4}</span><b>{couple ? "너에게, 짧은 편지" : <><span className="circle" style={{ fontSize: "10pt" }}>{w.you}</span> 에게, 짧은 편지</>}</b> <span className="s">· 다 쓰면 마주 보고 읽어줘요</span></div>
            {Array.from({ length: couple ? 5 : 6 }).map((_, i) => <div key={i} className="ln" />)}
          </div>
          <div className="s" style={{ marginTop: "4mm", display: "flex", justifyContent: "space-between" }}><span>{couple ? "서로에게만 집중하기 · 오글거려도 예쁜 말 해주기 · 아껴둔 마음 다 꺼내기" : "어떤 대답이든 괜찮아요 · 말이 끝날 때까지 기다려주기 · 아껴둔 말, 오늘은 꺼내도 돼요"}</span><span>STUDIO HAP</span></div>
        </div>
      ))}

      {/* 질문지 — 테이블에 한 장 */}
      <div className="pg">
        <div className="top"><span>우리집 레코드 · {couple ? "우리 둘의 기록" : "우리 가족의 기록"}</span><span>질문지</span></div>
        <div className="h" style={{ fontSize: "24pt", marginTop: "10mm" }}>오늘의 질문</div>
        <div className="s">{couple ? "휴대폰은 내려두고, 서로를 보면서 번갈아 읽어요. 대답이 길어지면 다음 질문은 넘겨도 괜찮아요." : "휴대폰은 내려두고, 서로를 보면서 하나씩 읽어주세요. 대답이 길어지면 다음 질문은 넘겨도 괜찮아요."}</div>
        {[
          couple ? ["위 · 처음의 우리", "번갈아 읽고, 둘 다 답해요", Q.talk.map(g)] : ["위 · 차 한 잔의 이야기", "자녀가 묻고 부모님이 답해요", Q.talk.map(g)],
          couple ? ["가운데 · 우리의 주제곡", "LP 소파에서, 후보곡을 들으며 하나로 정해요", Q.lp.map(g)] : ["가운데 · 그 시절 노래", "LP 소파에서, 노래를 들으며", Q.lp.map(g)],
          couple
            ? ["아래 · 영상 편지", "블루존에서, 휴대폰 화면이 차례를 안내해요", []]
            : ["아래 · 서로에게 묻는 시간", "블루존에서, 묻는 사람이 휴대폰을 들고 읽어요", (Q.interview as { who: string; q: string }[]).map((q) => `${q.who === "P" ? "자녀 → 부모님" : "부모님 → 자녀"}  ${g(q.q)}`)],
        ].map(([t, sub, qs]: any) => (
          <div key={t} className="sec" style={{ marginTop: "8mm" }}>
            <div className="lbl">{t} <span style={{ fontWeight: 400, color: "#77706A" }}>· {sub}</span></div>
            {qs.map((q: string, i: number) => <div key={i} className="q">{i + 1}. {q}</div>)}
          </div>
        ))}
        <div className="s" style={{ marginTop: "auto", textAlign: "right" }}>STUDIO HAP</div>
      </div>
    </div>
  );
}

