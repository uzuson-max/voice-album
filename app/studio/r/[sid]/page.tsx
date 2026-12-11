"use client";
// 스튜디오 체험 결과 — 그날 하루를 순서대로 엮은 기록 (24시간 동안만 열림)
import { useEffect, useState } from "react";
import { STUDIO, recordName, seasonLabel, nextSeason } from "@/lib/studio";

type F = { name: string; mime: string; url: string; download: string };

export default function StudioResult({ params }: { params: { sid: string } }) {
  const [d, setD] = useState<{ setup: any; diary: any; expiresAt: number; files: F[] } | null>(null);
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
    await fetch(`/api/studio/${params.sid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "interest", phone }) }).catch(() => {});
    setSent(true);
  }

  if (err) return <div style={S.page}><h1 style={{ ...S.h1, marginTop: 80 }}>{err}</h1><p style={S.p}>보관 시간({STUDIO.keepHours}시간)이 지났거나 주소가 잘못됐어요.</p></div>;
  if (!d) return <div style={S.page}><p style={{ ...S.p, marginTop: 80, textAlign: "center" }}>오늘의 기록을 펼치는 중…</p></div>;

  const P = d.setup.parent || "부모님", K = d.setup.kid || "나";
  const base = (n: string) => n.replace(/\.[a-z0-9]+$/, "");
  const get = (k: string) => d.files.find((f) => base(f.name) === k);
  const clips = d.files.filter((f) => base(f.name).startsWith("interview-")).sort((a, b) => a.name.localeCompare(b.name));
  const cover = get("cover");
  const start = d.diary?.t0 || (d.setup.at ? Date.parse(d.setup.at) : 0);
  const when = start ? new Date(start).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) : "";
  const day = start ? new Date(start).toLocaleDateString("ko-KR", { month: "long", day: "numeric" }) : "";
  const hours = Math.max(0, Math.floor((d.expiresAt - now) / 3600_000));
  const mins = Math.max(0, Math.floor(((d.expiresAt - now) % 3600_000) / 60_000));

  return (
    <div style={{ background: "var(--ground)", minHeight: "100vh" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--rose-tint)", color: "var(--rose-ink)", fontSize: 13, textAlign: "center", padding: "9px 0", fontWeight: 600 }}>
        {hours}시간 {mins}분 뒤에 사라져요 · 필요한 건 지금 내려받아 주세요
      </div>
      <div style={S.page}>
        {/* 표지 */}
        {cover ? (
          <div style={{ margin: "6px 0 8px" }}>
            <img src={cover.url} alt="표지" style={{ width: "100%", borderRadius: 6, display: "block", boxShadow: "0 18px 40px rgba(47,43,40,.25)" }} />
            <a href={cover.download} style={S.dl}>표지 내려받기</a>
          </div>
        ) : <h1 style={{ ...S.h1, marginTop: 30 }}>{P}와 {K}의 기록</h1>}

        <div style={{ textAlign: "center", margin: "26px 0 0" }}>
          <div style={S.eyebrow}>우리집 레코드 · {seasonLabel(start ? new Date(start) : new Date())}</div>
          <div style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 600, marginTop: 6 }}>{recordName(d.setup)}</div>
        </div>

        <Chapter n="01" t={`${day} ${when}`}>{K}과 {P}가 STUDIO HAP의 문을 열었어요.<br />어떤 대답이든 괜찮고, 말이 끝날 때까지 기다려주고,<br />아껴둔 말을 꺼내도 되는 날이었어요.</Chapter>
        <Item f={get("door")} label="문 앞에서, 첫 장" />

        <Chapter n="02" t="차가 우러나는 동안">{K}이 고른 차가 우러나는 동안,<br />말없이 1분, 서로의 눈을 바라보고<br />눈가의 주름까지 천천히 그렸어요.</Chapter>
        <Item f={get("drawing")} label="서로 그려준 얼굴" />
        <Item f={get("hands")} label={`찻잔을 감싼 ${P}의 두 손`} />

        <Chapter n="03" t="차 한 잔의 이야기">이번엔 {P}가 주인공이었어요.<br />{P}의 젊은 날과, 혼자 꾸던 꿈을 물어봤어요.</Chapter>
        <Item f={get("talk")} label="차 마시며 나눈 이야기" />

        {get("lp") && <>
          <Chapter n="04" t="그 시절 노래">{P}가 고른 노래가 흐르고,<br />{P}의 스무 살이 잠깐 돌아왔어요.</Chapter>
          <Item f={get("lp")} label="그 시절 노래와 이야기" />
        </>}

        {clips.length > 0 && <Chapter n="05" t="서로에게 묻는 시간">휴대폰을 번갈아 건네며,<br />평소엔 묻지 않았던 것을 물었어요.</Chapter>}
        {clips.map((f, i) => <Item key={f.name} f={f} label={`인터뷰 ${i + 1}`} />)}

        <Chapter n="06" t="마주 보고 읽은 편지">처음 덮어두었던 한 줄을 다시 열고,<br />오늘 알게 된 {P}를 덧붙여<br />서로의 눈을 보며 읽어주었어요.</Chapter>
        <Item f={get("letter-read")} label="서로에게 읽어준 편지" />
        <Item f={get("letter")} label="두 사람의 기록지" />

        <div style={{ textAlign: "center", margin: "44px 0 10px" }}>
          <div style={S.eyebrow}>{recordName(d.setup)} · 끝</div>
          <div style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 600, marginTop: 10, lineHeight: 1.5 }}>
            {d.diary?.minutes >= 30 ? <>오늘 {P}와 마주 앉은 시간<br />{d.diary.minutes}분</> : <>오늘, {P}와 마주 앉았어요</>}
          </div>
          {(() => { const nx = nextSeason(start ? new Date(start) : new Date()); return (
            <p style={{ ...S.p, marginTop: 14 }}>다음 기록은 {nx}에 만나요{nx === "봄" ? <><br />5월, 어버이날 즈음은 어때요?</> : ""}</p>
          ); })()}
        </div>

        {/* 다음 호 예고 — 월 구독 */}
        <div style={{ background: "var(--charcoal)", color: "#FBF5EE", borderRadius: 18, padding: 24, marginTop: 36 }}>
          <div style={{ fontSize: 12, letterSpacing: ".14em", color: "var(--ochre-hi)", fontWeight: 700 }}>집에서 이어가기</div>
          <div style={{ fontFamily: "var(--serif)", fontSize: 23, fontWeight: 600, margin: "10px 0 16px", lineHeight: 1.5 }}>오늘 시작한 이야기,<br />집에서도 이어갈 수 있어요</div>
          {[
            [`매주 질문 하나`, `${P}와 나에게 같은 주제의 질문이 가요. 둘 다 답해야 서로의 답이 열려요`],
            [`${P}의 자장가`, `마음이 지친 날 다시 듣고 싶은 목소리를 한 곡 남겨요`],
            [`${P}표 그 음식`, `제일 좋아하는 ${P} 음식, 만드는 모습을 영상으로 남겨요`],
            [`사라지지 않는 기록`, `24시간이 아니라, 계속 쌓이고 언제든 다시 열어봐요`],
          ].map(([t, s]) => (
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

function Chapter({ n, t, children }: { n: string; t: string; children: React.ReactNode }) {
  return (
    <div style={{ margin: "40px 0 14px" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>{n}</span>
        <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>{t}</span>
      </div>
      <p style={{ fontFamily: "var(--serif)", fontSize: 19, lineHeight: 1.8, margin: "8px 0 0", fontWeight: 600 }}>{children}</p>
    </div>
  );
}

function Item({ f, label }: { f?: F; label: string }) {
  if (!f) return null;
  const img = f.mime.startsWith("image/") || /\.(jpe?g|png)$/.test(f.name);
  const video = f.mime.startsWith("video/") || f.name.startsWith("interview-");
  return (
    <div style={S.card}>
      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>{label}</div>
      {img ? <img src={f.url} alt="" style={{ width: "100%", borderRadius: 10, display: "block" }} />
        : video ? <video src={f.url} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 10, background: "#000" }} />
        : <audio src={f.url} controls preload="metadata" style={{ width: "100%" }} />}
      <a href={f.download} style={S.dl}>내려받기</a>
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
