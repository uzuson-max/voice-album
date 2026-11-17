"use client";
import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabaseBrowser";
import { koDate } from "@/lib/time";

type Page = { t: "big"; text: string } | { t: "verse"; lines: string[]; at: string } | { t: "photo" };
type Media = { asked: string; url: string | null; type: string; text: string };
type Col = {
  no: number; label: string; title: string; question: string; date: string | null;
  coverUrl: string | null; photoUrl: string | null; pages: Page[]; media: Media[];
};

// 회차 칼럼 — 한 장에 한 가지 내용, 옆으로 넘기는 시집
export default function Column({ params }: { params: { token: string } }) {
  const [c, setC] = useState<Col | null>(null);
  const [err, setErr] = useState("");
  const [idx, setIdx] = useState(0);
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const load = () =>
    fetch(`/api/c/${params.token}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "열 수 없어요");
      setC(j);
    }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const onScroll = () => {
    const el = box.current; if (!el) return;
    setIdx(Math.round(el.scrollLeft / el.clientWidth));
  };

  async function upload(f: File) {
    setBusy(true);
    try {
      const u = await (await fetch(`/api/c/${params.token}`, { method: "POST" })).json();
      if (!u.path) throw new Error(u.error || "업로드 실패");
      const { error } = await browserClient().storage.from("vf-media").uploadToSignedUrl(u.path, u.uploadToken, f, { contentType: f.type || "image/jpeg" });
      if (error) throw error;
      await fetch(`/api/c/${params.token}`, { method: "PUT", body: JSON.stringify({ path: u.path }) });
      await load();
    } catch { alert("사진을 올리지 못했어요. 다시 해주세요"); }
    setBusy(false);
  }

  if (err) return <main className="cl-msg"><style>{CSS}</style>{err}</main>;
  if (!c) return <main className="cl-msg"><style>{CSS}</style>펼치는 중</main>;

  const no = String(c.no).padStart(2, "0");
  const sheets: JSX.Element[] = [];

  // 표지: 이번 회차 셀피
  sheets.push(
    <section className={`sheet cover${c.coverUrl ? "" : " plain"}`} key="cover">
      {c.coverUrl && <img src={c.coverUrl} alt="" />}
      <div className="shade" />
      <div className="mast"><b>우리집 레코드</b><span>No.{no}</span></div>
      <div className="who">{c.label}의 이야기</div>
      <div className="foot">
        <small>{c.no === 1 ? "창간호" : `제${c.no}호`}{c.date ? ` · ${koDate(c.date.slice(0, 10))}` : ""}</small>
        <h1>{c.title}</h1>
      </div>
    </section>
  );
  // 이번 호의 질문
  sheets.push(
    <section className="sheet q" key="q">
      <small>이번 호의 질문</small>
      <p>{c.question}</p>
    </section>
  );
  c.pages.forEach((p, i) => {
    if (p.t === "verse")
      sheets.push(
        <section className={`sheet verse at-${p.at}`} key={i}>
          <div>{p.lines.map((l, k) => <p key={k}>{l}</p>)}</div>
        </section>
      );
    else if (p.t === "big")
      sheets.push(
        <section className="sheet big" key={i}>
          <p>“{p.text}”</p>
          <small>— {c.label}</small>
        </section>
      );
    else
      sheets.push(
        <section className="sheet photo" key={i}>
          {c.photoUrl ? (
            <figure><img src={c.photoUrl} alt="" /><button onClick={() => file.current?.click()} disabled={busy}>사진 바꾸기</button></figure>
          ) : (
            <button className="slot" onClick={() => file.current?.click()} disabled={busy}>
              <b>{busy ? "올리는 중" : "그 시절 사진이 있다면"}</b>
              <span>여기에 넣어주세요{"\n"}잡지에도 이 자리에 실려요</span>
            </button>
          )}
        </section>
      );
  });
  // 마지막: 목소리·영상 그대로
  sheets.push(
    <section className="sheet listen" key="listen">
      <small>{c.label}의 목소리 그대로</small>
      <div className="media">
        {c.media.filter((m) => m.url).map((m, i) =>
          m.type === "video"
            ? <video key={i} src={m.url!} controls playsInline preload="metadata" />
            : <audio key={i} src={m.url!} controls preload="metadata" />
        )}
      </div>
      <button className="link" onClick={() => setFull(!full)}>{full ? "접기" : "전체 이야기 읽기"}</button>
      {full && (
        <div className="full">
          {c.media.map((m, i) => (
            <div key={i}><b>{m.asked}</b><p>{m.text || "(받아쓰기 중)"}</p></div>
          ))}
        </div>
      )}
      <div className="end">No.{no} 끝 · 다음 호에서 만나요</div>
    </section>
  );

  return (
    <main className="cl">
      <style>{CSS}</style>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      <div className="book" ref={box} onScroll={onScroll}>
        {sheets.map((s, i) => <div className="leaf" key={i}>{s}</div>)}
      </div>
      <div className="pager">{idx === 0 ? "옆으로 넘겨보세요  →" : `${idx + 1} / ${sheets.length}`}</div>
    </main>
  );
}

const CSS = `
.cl,.cl-msg{min-height:100dvh;background:#E8E1D6;color:#2F2B28}
.cl-msg{display:grid;place-items:center;font-family:var(--serif,serif);font-size:17px}
.book{display:flex;height:100dvh;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.book::-webkit-scrollbar{display:none}
.leaf{flex:0 0 100vw;height:100dvh;scroll-snap-align:center;display:grid;place-items:center;padding:20px 18px 52px;box-sizing:border-box}
.sheet{position:relative;width:min(100%,440px);aspect-ratio:3/4.3;max-height:100%;background:#F5F0E8;box-shadow:0 1px 0 #D6CDBF,0 14px 34px rgba(47,43,40,.12);overflow:hidden;box-sizing:border-box;font-family:var(--serif,serif);word-break:keep-all}
.sheet small{font-family:Pretendard,sans-serif;font-size:11px;letter-spacing:.16em;color:#77706A}
.pager{position:fixed;left:0;right:0;bottom:18px;text-align:center;font-size:12px;letter-spacing:.14em;color:#77706A;font-family:Georgia,serif}

.cover{color:#fff;background:#B5653A}
.cover>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(0,0,0,0) 28%,rgba(0,0,0,0) 55%,rgba(0,0,0,.6))}
.cover.plain .shade{display:none}
.cover>*:not(img):not(.shade){position:absolute;z-index:1;text-shadow:0 1px 8px rgba(0,0,0,.35)}
.cover .mast{top:18px;left:20px;right:20px;display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,.7);padding-bottom:9px}
.cover .mast b{font-size:15px;letter-spacing:.22em}
.cover .mast span{font-family:Georgia,serif;font-size:13px;letter-spacing:.14em}
.cover .who{top:64px;right:16px;writing-mode:vertical-rl;font-size:21px;font-weight:600;letter-spacing:.08em}
.cover .foot{left:20px;right:20px;bottom:22px}
.cover .foot small{color:#fff;opacity:.9}
.cover h1{margin:8px 0 0;font-size:25px;line-height:1.38;font-weight:600}

.q{display:flex;flex-direction:column;justify-content:center;padding:0 36px;background:#2F2B28;color:#F5F0E8}
.q small{color:#E2A37A}
.q p{margin:16px 0 0;font-size:20px;line-height:1.7}

.verse{padding:44px 34px}
.verse div{position:absolute}
.verse p{margin:0;font-size:18.5px;line-height:2.05}
.at-tl div{top:56px;left:34px}
.at-tr div{top:56px;right:34px;text-align:right}
.at-c div{top:50%;left:34px;right:34px;transform:translateY(-50%);text-align:center}
.at-bl div{bottom:60px;left:34px}
.at-br div{bottom:60px;right:34px;text-align:right}

.big{display:flex;flex-direction:column;justify-content:center;padding:0 34px;background:#F0E2D4}
.big p{margin:0;font-size:25px;line-height:1.6;font-weight:600;color:#9A4E2A}
.big small{margin-top:22px}

.photo{display:grid;place-items:center;padding:30px;background:#EFE7DB}
.photo figure{margin:0;width:100%;text-align:center}
.photo img{width:100%;max-height:340px;object-fit:cover;filter:sepia(.12)}
.photo figure button{margin-top:12px;border:0;background:none;color:#77706A;font:13px Pretendard,sans-serif;text-decoration:underline;text-underline-offset:3px}
.slot{width:100%;aspect-ratio:4/3;border:1.5px dashed #C9BBA8;background:transparent;border-radius:2px;display:flex;flex-direction:column;justify-content:center;gap:10px;color:#77706A;font-family:inherit}
.slot b{font-size:18px;color:#2F2B28;font-weight:600}
.slot span{white-space:pre-line;font:13px/1.7 Pretendard,sans-serif}

.listen{display:flex;flex-direction:column;padding:40px 28px 26px;overflow-y:auto}
.listen .media{display:flex;flex-direction:column;gap:12px;margin-top:18px}
.listen audio,.listen video{width:100%}
.listen video{max-height:240px;background:#000}
.listen .link{margin-top:18px;align-self:flex-start;border:0;background:none;padding:0;color:#9A4E2A;font:600 14px Pretendard,sans-serif;text-decoration:underline;text-underline-offset:4px}
.listen .full{margin-top:14px;font:14px/1.85 Pretendard,sans-serif}
.listen .full b{display:block;margin-top:14px;font-size:12.5px;color:#9A4E2A}
.listen .full p{margin:4px 0 0}
.listen .end{margin-top:auto;padding-top:24px;text-align:center;font-size:12px;letter-spacing:.14em;color:#77706A}
`;
