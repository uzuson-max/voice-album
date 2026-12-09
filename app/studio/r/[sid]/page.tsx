"use client";
// 스튜디오 체험 결과 '우리집 레코드 0호' — 24시간 동안만 보고 내려받을 수 있다
import { useEffect, useState } from "react";
import { STUDIO } from "@/lib/studio";

type F = { name: string; mime: string; url: string; download: string };
const LABEL: Record<string, string> = {
  talk: "차 마시며 나눈 이야기", lp: "그 시절 노래와 이야기", drawing: "서로 그려준 얼굴", letter: "서로에게 쓴 편지",
};

export default function StudioResult({ params }: { params: { sid: string } }) {
  const [d, setD] = useState<{ setup: any; expiresAt: number; files: F[] } | null>(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    fetch(`/api/studio/${params.sid}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || "기록을 불러오지 못했어요"); else setD(j);
    });
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [params.sid]);

  async function interest() {
    await fetch(`/api/studio/${params.sid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) }).catch(() => {});
    setSent(true);
  }

  if (err) return <div style={S.page}><h1 style={{ ...S.h1, marginTop: 80 }}>{err}</h1><p style={S.p}>보관 시간({STUDIO.keepHours}시간)이 지났거나 주소가 잘못됐어요.</p></div>;
  if (!d) return <div style={S.page}><p style={{ ...S.p, marginTop: 80, textAlign: "center" }}>불러오는 중…</p></div>;

  const P = d.setup.parent || "부모님", K = d.setup.kid || "";
  const base = (n: string) => n.replace(/\.[a-z0-9]+$/, "");
  const cover = d.files.find((f) => base(f.name) === "cover");
  const clips = d.files.filter((f) => base(f.name).startsWith("interview-"));
  const others = d.files.filter((f) => f !== cover && !clips.includes(f));
  const hours = Math.max(0, Math.floor((d.expiresAt - now) / 3600_000));
  const mins = Math.max(0, Math.floor(((d.expiresAt - now) % 3600_000) / 60_000));

  return (
    <div style={S.page}>
      <div style={{ ...S.card, textAlign: "center", background: "var(--rose-tint)", border: "none" }}>
        <b>{hours}시간 {mins}분 뒤에 사라져요</b>
        <div style={{ fontSize: 13, color: "var(--rose-ink)", marginTop: 4 }}>필요한 건 지금 내려받아 주세요</div>
      </div>

      {cover && (
        <div style={{ marginBottom: 20 }}>
          <img src={cover.url} alt="표지" style={{ width: "100%", borderRadius: 16, display: "block" }} />
          <a href={cover.download} style={S.dl}>표지 내려받기</a>
        </div>
      )}
      {!cover && <h1 style={S.h1}>{P}와 {K}의 0호</h1>}

      {clips.length > 0 && <h2 style={S.h2}>서로에게 물은 것들</h2>}
      {clips.map((f, i) => (
        <div key={f.name} style={S.card}>
          <div style={S.label}>인터뷰 {i + 1}</div>
          <video src={f.url} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 10, background: "#000" }} />
          <a href={f.download} style={S.dl}>영상 내려받기</a>
        </div>
      ))}

      {others.length > 0 && <h2 style={S.h2}>오늘 남긴 것들</h2>}
      {others.map((f) => {
        const b = base(f.name);
        const img = f.mime.startsWith("image/") || /\.(jpe?g|png)$/.test(f.name);
        return (
          <div key={f.name} style={S.card}>
            <div style={S.label}>{LABEL[b] || b}</div>
            {img ? <img src={f.url} alt="" style={{ width: "100%", borderRadius: 10 }} /> : <audio src={f.url} controls preload="metadata" style={{ width: "100%" }} />}
            <a href={f.download} style={S.dl}>내려받기</a>
          </div>
        );
      })}

      <div style={{ ...S.card, background: "var(--charcoal)", color: "#FBF5EE", border: "none", marginTop: 30 }}>
        <div style={{ fontSize: 12, letterSpacing: ".12em", color: "var(--ochre-hi)", fontWeight: 700 }}>준비 중</div>
        <div style={{ fontFamily: "var(--serif)", fontSize: 22, fontWeight: 600, margin: "8px 0", lineHeight: 1.5 }}>오늘 같은 질문을,<br />매주 {P}와 주고받아요</div>
        <p style={{ fontSize: 14, lineHeight: 1.7, opacity: 0.8, margin: "0 0 14px" }}>{P}와 나에게 매주 질문이 하나씩 가고, 둘 다 답하면 서로의 답이 열려요. 기록은 사라지지 않고 계속 쌓여요. · {STUDIO.sub}</p>
        {sent ? <b>열리면 가장 먼저 알려드릴게요</b> : (
          <>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="휴대폰 번호 (열리면 알려드려요)" style={S.input} />
            <button style={S.btn} onClick={interest}>열리면 알려주세요</button>
          </>
        )}
      </div>
    </div>
  );
}

const S = {
  page: { maxWidth: 480, margin: "0 auto", padding: "20px 20px 60px", minHeight: "100vh" } as React.CSSProperties,
  h1: { fontFamily: "var(--serif)", fontSize: 28, fontWeight: 600, margin: "16px 0" } as React.CSSProperties,
  h2: { fontFamily: "var(--serif)", fontSize: 21, fontWeight: 600, margin: "28px 0 12px" } as React.CSSProperties,
  p: { fontSize: 16, lineHeight: 1.7, color: "var(--muted)" } as React.CSSProperties,
  card: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: 18, marginBottom: 14 } as React.CSSProperties,
  label: { fontSize: 15, fontWeight: 700, marginBottom: 10 } as React.CSSProperties,
  dl: { display: "block", textAlign: "center", marginTop: 10, padding: "12px 0", borderRadius: 12, border: "1px solid var(--line)", color: "var(--ink)", fontWeight: 600, fontSize: 15, textDecoration: "none" } as React.CSSProperties,
  input: { width: "100%", padding: "14px 12px", fontSize: 16, borderRadius: 12, border: "none", marginBottom: 10 } as React.CSSProperties,
  btn: { width: "100%", padding: "15px 0", fontSize: 16, fontWeight: 700, borderRadius: 12, border: "none", background: "var(--primary)", color: "var(--on-primary)" } as React.CSSProperties,
};
