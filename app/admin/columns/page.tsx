"use client";
import { useEffect, useState } from "react";

// 칼럼 검수: 페이지는 빈 줄로 나눈다. "> " 로 시작하면 크게 한 줄, [사진] 은 사진 칸.
const AT = ["tl", "br", "c", "tr", "bl"];
const toText = (pages: any[]) =>
  (pages || []).map((p) => (p.t === "photo" ? "[사진]" : p.t === "big" ? "> " + p.text : (p.lines || []).join("\n"))).join("\n\n");
const toPages = (s: string) => {
  let v = 0;
  return s.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) =>
    b === "[사진]" ? { t: "photo" } : b.startsWith(">") ? { t: "big", text: b.replace(/^>\s*/, "") } : { t: "verse", lines: b.split("\n").map((l) => l.trim()).filter(Boolean), at: AT[v++ % AT.length] }
  );
};

export default function AdminColumns() {
  const [key, setKey] = useState("");
  const [items, setItems] = useState<any[] | null>(null);
  const [draft, setDraft] = useState<Record<string, { text: string; title: string }>>({});
  const [msg, setMsg] = useState("");
  useEffect(() => { try { setKey(localStorage.getItem("vf_admin_key") || ""); } catch {} }, []);
  const call = (init: RequestInit = {}) =>
    fetch("/api/admin/columns", { ...init, headers: { "x-admin-key": key, "Content-Type": "application/json" } }).then((r) => r.json());
  const load = async () => {
    try { localStorage.setItem("vf_admin_key", key); } catch {}
    const j = await call();
    if (j.error) return setMsg(j.error);
    setItems(j.items);
    const d: any = {};
    for (const it of j.items) d[it.id] = { text: toText(it.pages), title: it.title };
    setDraft(d);
  };
  const save = async (id: string, approve?: boolean) => {
    const d = draft[id];
    const j = await call({ method: "PUT", body: JSON.stringify({ id, pages: toPages(d.text), title: d.title, approve }) });
    setMsg(j.error || (j.off?.length ? `저장됨 · 원문에 없는 줄 ${j.off.length}개 — 다시 확인하세요` : approve ? "승인됨 · 다음 날 10시 이후 발송" : "저장됨"));
    load();
  };

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 20, fontFamily: "Pretendard,sans-serif", fontSize: 14 }}>
      <h1 style={{ fontSize: 20 }}>칼럼 검수</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="ADMIN_KEY" style={{ flex: 1, padding: 8 }} />
        <button onClick={load}>불러오기</button>
      </div>
      {msg && <p style={{ color: "#9A4E2A" }}>{msg}</p>}
      <p style={{ color: "#77706A" }}>빈 줄 = 다음 장 · "&gt; " = 크게 한 줄 · [사진] = 사진 칸. 부모님이 하지 않은 말은 넣지 마세요.</p>
      {items?.length === 0 && <p>검수할 칼럼이 없어요</p>}
      {items?.map((it) => (
        <section key={it.id} style={{ borderTop: "1px solid #D6CDBF", padding: "18px 0" }}>
          <div style={{ color: "#77706A" }}>
            {it.who} · {it.finishedAt?.slice(0, 10)} · {it.sentAt ? "발송됨" : it.okAt ? "승인됨(발송 대기)" : "검수 전"}
          </div>
          <div style={{ margin: "6px 0" }}>{it.question}</div>
          <input value={draft[it.id]?.title || ""} onChange={(e) => setDraft({ ...draft, [it.id]: { ...draft[it.id], title: e.target.value } })} style={{ width: "100%", padding: 8, fontWeight: 700 }} />
          <textarea value={draft[it.id]?.text || ""} onChange={(e) => setDraft({ ...draft, [it.id]: { ...draft[it.id], text: e.target.value } })} rows={14} style={{ width: "100%", marginTop: 8, padding: 8, lineHeight: 1.7 }} />
          {it.off?.length > 0 && <p style={{ color: "#B5503F" }}>원문에 없는 줄: {it.off.join(" / ")}</p>}
          <details><summary>원문 보기</summary><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>{it.said}</p></details>
          {!it.sentAt && (
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={() => save(it.id)}>저장</button>
              <button onClick={() => save(it.id, true)} style={{ fontWeight: 700 }}>승인</button>
              {it.okAt && <button onClick={() => save(it.id, false)}>승인 취소</button>}
              <a href={`/c/${it.token}`} target="_blank" rel="noreferrer">미리보기</a>
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
