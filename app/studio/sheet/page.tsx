"use client";
// 입구에 비치할 기록지 인쇄용 — /studio/sheet 를 PC에서 열고 인쇄(A4). 부모님용 4장 + 자녀용 4장, 사람별로 스테이플러
import { QUESTIONS } from "@/lib/studio";
const g = (t: string) => t.replace(/\{P\}/g, "엄마(아빠)").replace(/\{K\}/g, "딸(아들)").replace(/\n/g, " ");
const who = [
  { tag: "부모님용", me: "엄마 · 아빠", you: "딸 · 아들" },
  { tag: "자녀용", me: "딸 · 아들", you: "엄마 · 아빠" },
];

export default function Sheet() {
  return (
    <div className="sheets">
      <style>{`
        @page { size: A4; margin: 0; }
        body { background: #ddd; }
        .sheets { font-family: var(--sans); color: #2F2B28; }
        .pg { width: 210mm; height: 297mm; padding: 22mm 20mm; margin: 10mm auto; background: #FBF8F3; box-sizing: border-box; display: flex; flex-direction: column; page-break-after: always; break-after: page; }
        .top { display: flex; justify-content: space-between; font-size: 10pt; letter-spacing: .12em; color: #9A4E2A; font-weight: 700; }
        .h { font-family: var(--serif); font-size: 24pt; font-weight: 600; margin: 12mm 0 4mm; line-height: 1.4; }
        .s { font-size: 11pt; color: #77706A; line-height: 1.7; }
        .box { border: 1px solid #D6CDBF; border-radius: 4mm; padding: 6mm; margin-top: 8mm; }
        .lbl { font-size: 10pt; font-weight: 700; color: #9A4E2A; margin-bottom: 3mm; }
        .ln { border-bottom: 1px solid #D6CDBF; height: 11mm; }
        .circle { display: inline-block; border: 1px solid #D6CDBF; border-radius: 99px; padding: 1mm 4mm; margin: 0 1mm; }
        .foot { margin-top: auto; font-size: 9pt; color: #77706A; display: flex; justify-content: space-between; }
        .no-print { text-align: center; margin: 16px; }
        @media print { body { background: none; } .pg { margin: 0; } .no-print { display: none; } }
      `}</style>
      <div className="no-print"><button onClick={() => window.print()} style={{ padding: "12px 24px", fontSize: 16 }}>인쇄하기 (A4)</button></div>
      {who.map((w) => (
        <div key={w.tag}>
          {/* 1장: 시작 한 줄 + 마지막에 덧붙이기 */}
          <div className="pg">
            <div className="top"><span>우리집 레코드 0호 · 기록지</span><span>{w.tag} · 1</span></div>
            <div className="h">지금 나에게<br /><span className="circle">{w.you}</span> 는<br />어떤 사람인가요</div>
            <div className="s">떠오르는 대로 한 줄이면 충분해요. 다 쓰면 아직 보여주지 말고 덮어두세요.</div>
            <div className="box"><div className="lbl">처음에 쓰는 한 줄</div><div className="ln" /><div className="ln" /><div className="ln" /></div>
            <div className="box" style={{ marginTop: "16mm", background: "#F3E8DC", border: "none" }}>
              <div className="lbl">마지막에 덧붙이기 · 오늘 새로 알게 된 것</div>
              <div className="ln" /><div className="ln" /><div className="ln" /><div className="ln" />
            </div>
            <div className="foot"><span>오늘은 정답이 없어요 · 끝까지 들어주기 · 평소에 못 하던 말을 해도 되는 날</span><span>STUDIO HAP</span></div>
          </div>
          {/* 2장: 얼굴 그리기 */}
          <div className="pg">
            <div className="top"><span>우리집 레코드 0호 · 기록지</span><span>{w.tag} · 2</span></div>
            <div className="h" style={{ marginBottom: "2mm" }}>내가 그린 <span className="circle">{w.you}</span></div>
            <div className="s">잘 그리는 시간이 아니에요. 오래 바라보는 시간이에요.</div>
            <div style={{ flex: 1, border: "1px solid #D6CDBF", borderRadius: "4mm", marginTop: "8mm" }} />
            <div className="foot" style={{ marginTop: "6mm" }}><span>그린 날 ____년 ___월 ___일</span><span>그린 사람 · {w.me}</span></div>
          </div>
          {/* 3장: 오늘의 질문 */}
          <div className="pg">
            <div className="top"><span>우리집 레코드 0호 · 기록지</span><span>{w.tag} · 3</span></div>
            <div className="h" style={{ marginBottom: "2mm" }}>오늘의 질문</div>
            <div className="s">휴대폰은 내려두고, 서로를 보면서 하나씩 읽어주세요. 대답이 길어지면 다음 질문은 넘겨도 괜찮아요.</div>
            {[
              ["위 · 차 한 잔의 이야기", "자녀가 묻고 부모님이 답해요", QUESTIONS.talk.map((q) => g(q))],
              ["가운데 · 그 시절 노래", "LP 소파에서", QUESTIONS.lp.map((q) => g(q))],
              ["아래 · 이제 서로에게", "블루존에서, 번갈아 답해요", QUESTIONS.interview.map((q) => `${q.who === "P" ? "부모님" : "자녀"} — ${g(q.q)}`)],
            ].map(([t, sub, qs]: any) => (
              <div key={t} className="box" style={{ marginTop: "6mm", padding: "5mm 6mm" }}>
                <div className="lbl">{t} <span style={{ fontWeight: 400, color: "#77706A" }}>· {sub}</span></div>
                {qs.map((q: string, i: number) => <div key={i} style={{ fontSize: "11.5pt", lineHeight: 1.6, padding: "1.6mm 0", fontFamily: "var(--serif)" }}>{i + 1}. {q}</div>)}
              </div>
            ))}
            <div className="foot"><span>오늘은 정답이 없어요</span><span>STUDIO HAP</span></div>
          </div>
          {/* 4장: 편지 */}
          <div className="pg">
            <div className="top"><span>우리집 레코드 0호 · 기록지</span><span>{w.tag} · 4</span></div>
            <div className="h"><span className="circle">{w.you}</span> 에게</div>
            <div className="s">길지 않아도 괜찮아요. 평소엔 말로 꺼내기 어려웠던 한 문장이면 충분해요. 다 쓰면 마주 보고 소리 내어 읽어줄 거예요.</div>
            <div style={{ marginTop: "8mm" }}>{Array.from({ length: 14 }).map((_, i) => <div key={i} className="ln" />)}</div>
            <div className="foot"><span /><span>{w.me} 씀</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}
