"use client";
// 체험 결과 — 그날 하루를 순서대로 엮은 기록 (가족·커플 공용, 24시간 동안만 열림)
// 장(章) 문장은 lib/studio.ts 의 DIARY, 마지막 예고는 NEXT 에서 바꾼다
import { useEffect, useState } from "react";
import { zip } from "fflate";
import StripFrame from "@/components/StripFrame";
import { STUDIO, DIARY, NEXT, EPILOGUE, recordName, seasonLabel, nextSeason, coverTitle, fill, type Setup } from "@/lib/studio";

type F = { name: string; mime: string; url: string; download: string };

export default function StudioResult({ params }: { params: { sid: string } }) {
  const [d, setD] = useState<{ setup: Setup & { at?: string }; diary: any; expiresAt: number; files: F[]; quotes?: Record<string, QC> } | null>(null);
  const [quotes, setQuotes] = useState<Record<string, QC>>({}); // 잡지 한 칸: 장면 한 줄 + 실제로 한 말 + 맥락
  const [quoting, setQuoting] = useState(false);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [pack, setPack] = useState(""); // 한 권으로 묶는 중 진행 문구

  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("key");
    fetch(`/api/studio/${params.sid}${k ? `?key=${encodeURIComponent(k)}` : ""}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || "기록을 불러오지 못했어요"); return; }
      setD(j); setQuotes(j.quotes || {});
      // 녹음·영상 속 '실제로 한 말'을 아직 안 뽑았으면, 파일마다 따로 요청한다 (한 번 만들면 저장돼서 다음엔 바로 나온다)
      const QUOTABLE = /^(talk|lp|letter-read|interview-\d+)$/;
      const todo = (j.files as F[]).map((f) => f.name.replace(/\.[a-z0-9]+$/, "")).filter((b) => QUOTABLE.test(b) && !(j.quotes || {})[b]);
      if (!todo.length) return;
      setQuoting(true);
      await Promise.all(todo.map(async (b) => {
        try {
          const q = await (await fetch(`/api/studio/${params.sid}/quote`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file: b }) })).json();
          if (q.ok && (q.scene || q.quote)) setQuotes((m) => ({ ...m, [b]: { scene: q.scene, quote: q.quote, about: q.about } }));
        } catch {}
      }));
      setQuoting(false);
    });
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [params.sid]);

  async function interest() {
    await fetch(`/api/studio/${params.sid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "interest", phone }) }).catch(() => {});
    setSent(true);
  }

  if (err) return <div style={S.page}><h1 style={{ ...S.h1, marginTop: 80 }}>{err}</h1><p style={S.p}>보관 시간({STUDIO.keepHours}시간)이 지났거나 주소가 잘못됐어요.</p></div>;
  if (!d) return <div style={S.page}><p style={{ ...S.p, marginTop: 80, textAlign: "center" }}>오늘의 기록을 펼치는 중…</p></div>;

  const setup: Setup = { mode: d.setup.mode || "family", parent: d.setup.parent || "부모님", kid: d.setup.kid || "나", visit: d.setup.visit, birth: d.setup.birth };
  const mode = setup.mode!;
  const f = (t: string) => fill(t, setup);
  const base = (n: string) => n.replace(/\.[a-z0-9]+$/, "");
  const cover = d.files.find((x) => base(x.name) === "cover");
  const start = d.diary?.t0 || (d.setup.at ? Date.parse(d.setup.at) : Date.now());
  const sd = new Date(start);
  const when = `${sd.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} ${sd.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`;
  const hours = Math.max(0, Math.floor((d.expiresAt - now) / 3600_000));
  const mins = Math.max(0, Math.floor(((d.expiresAt - now) % 3600_000) / 60_000));
  const nx = nextSeason(sd);
  // 오늘 남긴 것 세기: 사진 N장 · 녹음 N개 · 영상 N개
  const kinds = d.files.filter((x) => !x.name.startsWith("review")).reduce((a, x) => {
    const k = x.mime.startsWith("image/") ? 0 : x.mime.startsWith("video/") || x.name.startsWith("interview-") ? 2 : 1;
    a[k] += 1; return a;
  }, [0, 0, 0]);
  const tally = [kinds[0] && `사진 ${kinds[0]}장`, kinds[1] && `녹음 ${kinds[1]}개`, kinds[2] && `영상 ${kinds[2]}개`].filter(Boolean).join(" · ");
  let n = 0;
  const whoName = (b: string) => (mode === "couple" ? ({ "interview-1": setup.parent, "interview-2": setup.kid, "interview-3": "둘이 함께" } as Record<string, string>)[b] || "" : "");
  const who = (b: string) => [whoName(b), quotes[b]?.about].filter(Boolean).join(" · ");
  const chapters = DIARY[mode].map((ch) => {
    const items = ch.files.flatMap((x) => x.prefix
      ? d.files.filter((y) => base(y.name).startsWith(x.key) && !base(y.name).endsWith("-still")).sort((a, b) => a.name.localeCompare(b.name)).flatMap((y, i) => {
          // 영상 녹화 중 자동으로 뜬 한 장면(-still)이 있으면 그 영상 바로 앞에 사진으로
          const st = d.files.find((z) => base(z.name) === `${base(y.name)}-still`);
          const lb = `${x.label} ${i + 1}`;
          return [...(st ? [{ file: st, label: `${lb} · 그 순간` }] : []), { file: y, label: lb }];
        })
      : d.files.filter((y) => base(y.name) === x.key).map((y) => ({ file: y, label: f(x.label) })));
    return { t: ch.t === "{WHEN}" ? when : ch.t, text: f(ch.text), items, keep: items.length > 0 || ch.t === "{WHEN}" };
  }).filter((c) => c.keep);

  // 오늘의 기록 한 권: 잡지 페이지(index.html) + 사진·녹음·영상을 하나의 파일로 묶어 내려받는다
  async function download() {
    try {
      const out: Record<string, [Uint8Array, { level: 0 }]> = {};
      const all = [...(cover ? [{ file: cover, label: "표지" }] : []), ...chapters.flatMap((c) => c.items)];
      let i = 0;
      for (const it of all) {
        i += 1; setPack(`기록을 묶는 중… ${i} / ${all.length}`);
        const buf = new Uint8Array(await (await fetch(it.file.url)).arrayBuffer());
        out[`media/${it.file.name}`] = [buf, { level: 0 }];
      }
      const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!)).replace(/\n/g, "<br>");
      const tag = (x: F) => {
        const src = `media/${x.name}`;
        if (x.mime.startsWith("image/") || /\.(jpe?g|png)$/.test(x.name)) return `<img src="${src}">`;
        if (x.mime.startsWith("video/") || x.name.startsWith("interview-")) return `<video src="${src}" controls playsinline></video>`;
        return `<audio src="${src}" controls></audio>`;
      };
      const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(recordName(setup))}</title>
<style>body{margin:0;background:#EFE8DE;color:#2E2A27;font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}main{max-width:480px;margin:0 auto;padding:24px 20px 60px}
.eb{font-size:12px;letter-spacing:.14em;color:#A8582F;font-weight:700}.t{font-family:serif;font-size:24px;font-weight:600;margin:6px 0 0}
.ch{margin:40px 0 14px}.n{font-size:13px;font-weight:700;color:#A8582F;margin-right:8px}.w{font-size:13px;color:#7A6F66;font-weight:600}
.ch p{font-family:serif;font-size:19px;line-height:1.8;font-weight:600;margin:8px 0 0}.card{background:#FBF7F1;border:1px solid #DDD3C6;border-radius:16px;padding:14px;margin-bottom:12px}
.lb{font-size:13px;font-weight:700;color:#7A6F66;margin-bottom:10px}blockquote{margin:4px 4px 14px;padding-left:14px;border-left:2px solid #A8582F;font-family:serif;font-size:18px;line-height:1.5}blockquote small{display:block;font-family:sans-serif;font-size:13px;color:#7A6F66;margin-top:4px}img,video{width:100%;border-radius:10px;display:block}audio{width:100%}.cv img{border-radius:6px;box-shadow:0 18px 40px rgba(47,43,40,.25)}</style></head><body><main>
${cover ? `<div class="cv">${tag(cover)}</div>` : ""}
<div style="text-align:center;margin:26px 0 0"><div class="eb">우리집 레코드 · ${esc(seasonLabel(sd))}</div><div class="t">${esc(recordName(setup))}</div></div>
${chapters.map((c, k) => `<div class="ch"><span class="n">${String(k + 1).padStart(2, "0")}</span><span class="w">${esc(c.t)}</span><p>${esc(c.text)}</p></div>${c.items.map((it) => { const q = quotes[base(it.file.name)]; const wh = who(base(it.file.name)); return `${q ? `<blockquote>${q.scene ? esc(q.scene) : `“${esc(q.quote || "")}”`}${q.scene && q.quote ? `<small>“${esc(q.quote)}”${wh ? ` — ${esc(wh)}` : ""}</small>` : wh ? `<small>— ${esc(wh)}</small>` : ""}</blockquote>` : ""}<div class="card"><div class="lb">${esc(it.label)}</div>${tag(it.file)}</div>`; }).join("")}`).join("\n")}
<div style="text-align:center;margin:44px 0 10px"><div class="eb">${esc(recordName(setup))} · 끝</div></div></main></body></html>`;
      out["우리의 기록.html"] = [new TextEncoder().encode(html), { level: 0 }];
      setPack("파일을 만드는 중…");
      const data: Uint8Array = await new Promise((ok, no) => zip(out as any, (e, z) => (e ? no(e) : ok(z))));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/zip" }));
      a.download = `${recordName(setup)} ${sd.toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setPack("");
    } catch { setPack("묶는 데 실패했어요. 와이파이를 확인하고 다시 눌러주세요"); }
  }
  const DL = (
    <div style={{ margin: "18px 0 0" }}>
      <button style={S.btn} disabled={!!pack && pack.startsWith("기록") || pack.startsWith("파일")} onClick={download}>{pack && !pack.startsWith("묶는 데") ? pack : "오늘의 기록, 한 권으로 내려받기"}</button>
      <p style={{ ...S.p, fontSize: 13, textAlign: "center", margin: "8px 0 0" }}>{pack.startsWith("묶는 데") ? pack : "사진·녹음·영상과 오늘의 이야기가 한 파일에 담겨요. 압축을 풀고 '우리의 기록'을 열면 이 페이지 그대로 볼 수 있어요"}</p>
    </div>
  );

  return (
    <div style={{ background: "var(--ground)", minHeight: "100vh" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--rose-tint)", color: "var(--rose-ink)", fontSize: 13, textAlign: "center", padding: "9px 0", fontWeight: 600 }}>
        {hours}시간 {mins}분 뒤에 사라져요 · 지금 한 권으로 내려받아 주세요
      </div>
      <div style={S.page}>
        {cover ? (
          <div style={{ margin: "6px 0 8px" }}>
            <img src={cover.url} alt="표지" style={{ width: "100%", borderRadius: 6, display: "block", boxShadow: "0 18px 40px rgba(47,43,40,.25)" }} />
          </div>
        ) : <h1 style={{ ...S.h1, marginTop: 30 }}>{coverTitle(setup)}</h1>}

        <div style={{ textAlign: "center", margin: "26px 0 0" }}>
          <div style={S.eyebrow}>우리집 레코드 · {seasonLabel(sd)}</div>
          <div style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 600, marginTop: 6 }}>{recordName(setup)}</div>
        </div>
        {DL}
        {quoting && <p style={{ ...S.p, fontSize: 13, textAlign: "center", marginTop: 14 }}>녹음 속 두 사람의 말을 글로 옮기는 중이에요…</p>}

        {chapters.map((c) => {
          n += 1; // 남긴 게 없는 장은 건너뛴다 (예: LP를 건너뛴 날)
          return (
            <div key={c.t}>
              <Chapter n={String(n).padStart(2, "0")} t={c.t} text={c.text} pen={mode === "couple"} />
              {c.items.map((it) => {
                const b = base(it.file.name);
                return (
                  <div key={it.file.name}>
                    {quotes[b] && <Quote q={quotes[b]} who={who(b)} pen={mode === "couple"} />}
                    <Item f={it.file} label={it.label} />
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* 오늘의 네 컷: 체험 중 찍힌 사진을 순서대로 최대 4장 (문 앞 → 얼굴 그림 → 영상 편지 장면 → 사진첩 → 기록지 → 표지) */}
        <StripFrame
          seed={params.sid}
          title={coverTitle(setup)}
          date={sd.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })}
          photos={["door", "drawing", "interview-1-still", "interview-2-still", "interview-3-still", "album-1", "album-2", "letter", "cover"]
            .map((k) => d.files.find((x) => base(x.name) === k && x.mime.startsWith("image/"))?.url || "")
            .filter(Boolean)}
        />

        {/* 맺음말: 오늘을 한 번에 되짚고 끝맺는다 (집에서 이어가기와는 충분히 떨어뜨린다) */}
        <div style={{ textAlign: "center", margin: "64px 0 10px", padding: "36px 0", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
          <div style={S.eyebrow}>{recordName(setup)} · 끝</div>
          <p style={{ fontFamily: mode === "couple" ? "var(--pen)" : "var(--serif)", fontSize: mode === "couple" ? 24 : 18, fontWeight: mode === "couple" ? 400 : 600, lineHeight: 1.6, whiteSpace: "pre-line", margin: "18px 0 0" }}>
            {EPILOGUE[mode](setup, `${sd.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}, 스튜디오 합`, d.diary?.minutes || 0, tally)}
          </p>
          <p style={{ ...S.p, marginTop: 22, fontSize: 14 }}>다음 기록은 {nx}에 만나요<br />{NEXT[mode].hint(setup)}</p>
        </div>
        {DL}
        <div style={{ height: 70 }} />

        <div style={{ background: "var(--charcoal)", color: "#FBF5EE", borderRadius: 18, padding: 24, marginTop: 36 }}>
          <div style={{ fontSize: 12, letterSpacing: ".14em", color: "var(--ochre-hi)", fontWeight: 700 }}>STUDIO HAP · 집에서 이어가기</div>
          <div style={{ fontFamily: "var(--serif)", fontSize: 23, fontWeight: 600, margin: "10px 0 16px", lineHeight: 1.5 }}>오늘 시작한 이야기,<br />집에서도 이어갈 수 있어요</div>
          {NEXT[mode].items(setup).map(([t, s]) => (
            <div key={t} style={{ padding: "12px 0", borderTop: "1px solid rgba(255,255,255,.14)" }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{t}</div>
              <div style={{ fontSize: 14, opacity: 0.75, lineHeight: 1.6, marginTop: 3 }}>{s}</div>
            </div>
          ))}
          <div style={{ fontSize: 14, color: "var(--ochre-hi)", margin: "12px 0 14px", fontWeight: 600 }}>준비 중 · {STUDIO.sub}</div>
          {sent ? <b>열리면 가장 먼저 알려드릴게요</b> : (
            <>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="휴대폰 번호" style={S.input} />
              <button style={S.btn} onClick={interest}>열리면 알려주세요</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// 녹음·영상 속에서 실제로 한 말 한 줄
type QC = { scene?: string; quote?: string; about?: string };

// 큰 글씨는 편집자가 정리한 장면 한 줄(따옴표 없음), 작은 글씨는 실제로 한 말 조각과 누가·무엇에 대해
function Quote({ q, who, pen }: { q: QC; who?: string; pen?: boolean }) {
  const big = q.scene || (q.quote ? `“${q.quote}”` : "");
  const small = q.scene && q.quote ? `“${q.quote}”${who ? ` — ${who}` : ""}` : who ? `— ${who}` : "";
  return (
    <div style={{ margin: "4px 4px 14px", paddingLeft: 14, borderLeft: "2px solid var(--accent)" }}>
      <div style={{ fontFamily: pen ? "var(--pen)" : "var(--serif)", fontSize: pen ? 25 : 18, lineHeight: 1.5, fontWeight: pen ? 400 : 600 }}>{big}</div>
      {small && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6, fontWeight: 600, lineHeight: 1.5 }}>{small}</div>}
    </div>
  );
}

function Chapter({ n, t, text, pen }: { n: string; t: string; text: string; pen?: boolean }) {
  return (
    <div style={{ margin: "40px 0 14px" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>{n}</span>
        <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>{t}</span>
      </div>
      <p style={{ fontFamily: pen ? "var(--pen)" : "var(--serif)", fontSize: pen ? 25 : 19, lineHeight: pen ? 1.55 : 1.8, margin: "8px 0 0", fontWeight: pen ? 400 : 600, whiteSpace: "pre-line" }}>{text}</p>
    </div>
  );
}

function Item({ f, label }: { f: F; label: string }) {
  const img = f.mime.startsWith("image/") || /\.(jpe?g|png)$/.test(f.name);
  const video = f.mime.startsWith("video/") || f.name.startsWith("interview-");
  return (
    <div style={S.card}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>{label}</div>
      {img ? <img src={f.url} alt="" style={{ width: "100%", borderRadius: 10, display: "block" }} />
        : video ? <video src={f.url} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 10, background: "#000" }} />
        : <audio src={f.url} controls preload="metadata" style={{ width: "100%" }} />}
    </div>
  );
}

const S = {
  page: { maxWidth: 480, margin: "0 auto", padding: "16px 20px 70px" } as React.CSSProperties,
  eyebrow: { fontSize: 12, letterSpacing: ".14em", color: "var(--accent)", fontWeight: 700 } as React.CSSProperties,
  h1: { fontFamily: "var(--serif)", fontSize: 28, fontWeight: 600, margin: "16px 0" } as React.CSSProperties,
  p: { fontSize: 16, lineHeight: 1.7, color: "var(--muted)" } as React.CSSProperties,
  card: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: 14, marginBottom: 12 } as React.CSSProperties,
  dl: { display: "block", textAlign: "center", marginTop: 10, padding: "11px 0", borderRadius: 12, border: "1px solid var(--line)", color: "var(--ink)", fontWeight: 600, fontSize: 14, textDecoration: "none" } as React.CSSProperties,
  input: { width: "100%", padding: "14px 12px", fontSize: 16, borderRadius: 12, border: "none", marginBottom: 10 } as React.CSSProperties,
  btn: { width: "100%", padding: "15px 0", fontSize: 16, fontWeight: 700, borderRadius: 12, border: "none", background: "var(--primary)", color: "var(--on-primary)" } as React.CSSProperties,
};
