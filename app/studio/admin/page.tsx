"use client";
// 사장님용 체험 기록 — /studio/admin  (열쇠 = Vercel 환경변수 STUDIO_ADMIN_KEY)
import { useState } from "react";

export default function StudioAdmin() {
  const [key, setKey] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  async function load() {
    setErr("");
    const r = await fetch(`/api/studio/admin?key=${encodeURIComponent(key)}`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErr(j.error || "불러오지 못했어요");
    setRows(j.rows);
  }
  const reviews = rows?.filter((r) => r.review) || [];
  const avg = reviews.length ? (reviews.reduce((a, r) => a + (r.review.stars || 0), 0) / reviews.length).toFixed(1) : "-";

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 20 }}>
      <h1 style={{ fontSize: 22 }}>스튜디오 체험 기록</h1>
      {!rows ? (
        <div style={{ display: "flex", gap: 8 }}>
          <input value={key} onChange={(e) => setKey(e.target.value)} type="password" placeholder="관리 열쇠" style={{ flex: 1, padding: 12, fontSize: 16 }} />
          <button onClick={load} style={{ padding: "0 18px" }}>열기</button>
        </div>
      ) : (
        <>
          <p>체험 {rows.length}팀 · 후기 {reviews.length}개 · 평균 ★{avg} · 구독 알림 신청 {rows.filter((r) => r.phone).length}명</p>
          {rows.map((r) => (
            <div key={r.sid} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, marginBottom: 10, background: "#fff" }}>
              <div style={{ fontSize: 13, color: "#777" }}>
                {r.meta?.at ? new Date(r.meta.at).toLocaleString("ko-KR") : ""} · {r.meta?.mode === "couple" ? "커플 · " : "가족 · "}{r.meta?.kid} · {r.meta?.parent}{r.minutes != null ? ` · ${r.minutes}분` : " · 진행 중/중단"}
              </div>
              {r.review && (
                <div style={{ marginTop: 8 }}>
                  <b>{"★".repeat(r.review.stars || 0)}</b> {r.review.consent ? <span style={{ color: "#2a7" }}>홍보 동의</span> : <span style={{ color: "#c55" }}>홍보 미동의</span>}
                  {r.review.text && <p style={{ margin: "6px 0" }}>“{r.review.text}”</p>}
                  {r.voice && <audio src={r.voice} controls style={{ width: "100%" }} />}
                </div>
              )}
              {r.phone && <div style={{ marginTop: 6 }}>구독 알림: {r.phone}</div>}
            </div>
          ))}
        </>
      )}
      {err && <p style={{ color: "#c55" }}>{err}</p>}
    </div>
  );
}
