"use client";
// 커플 체험 중, 함께 온 사람이 자기 휴대폰 사진첩에서 고른 '우리 사진'을 올리는 화면 (QR로 들어온다)
import { useState } from "react";
import { browserClient } from "@/lib/supabaseBrowser";

async function shrink(f: Blob, max = 1600): Promise<Blob> {
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b || f), "image/jpeg", 0.88));
  } catch { return f; }
}

export default function Up({ searchParams }: { searchParams: { s?: string; c?: string; n?: string } }) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"" | "busy" | "done" | "err">("");
  const name = searchParams.n || "";

  async function pick(f?: File) {
    if (!f || !searchParams.s) return;
    setState("busy");
    try {
      const b = await shrink(f);
      setUrl(URL.createObjectURL(b));
      const r = await fetch("/api/studio/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sid: searchParams.s, code: searchParams.c || "", name: "album-2", mime: b.type }) });
      const u = await r.json();
      if (!r.ok) throw new Error();
      const { error } = await browserClient().storage.from("vf-media").uploadToSignedUrl(u.path, u.uploadToken, b, { contentType: b.type });
      if (error) throw new Error();
      setState("done");
    } catch { setState("err"); }
  }

  return (
    <div style={{ maxWidth: 440, margin: "0 auto", padding: "48px 24px", fontFamily: "inherit" }}>
      <div style={{ fontSize: 12, letterSpacing: ".14em", color: "var(--accent)", fontWeight: 700 }}>우리집 레코드 · 우리 사진첩 베스트</div>
      <h1 style={{ fontFamily: "var(--serif)", fontSize: 26, fontWeight: 600, margin: "12px 0 8px", lineHeight: 1.4 }}>{name ? `${name}님이 고른` : "방금 고른"}<br />우리 사진을 올려주세요</h1>
      <p style={{ fontSize: 15, color: "var(--muted)", lineHeight: 1.7, margin: "0 0 20px" }}>오늘의 기록에 한 페이지로 들어가요</p>
      {url && <img src={url} alt="" style={{ width: "100%", borderRadius: 12, display: "block", marginBottom: 14 }} />}
      {state === "done" ? (
        <p style={{ fontSize: 18, fontWeight: 700, textAlign: "center" }}>잘 들어갔어요 ✓<br /><span style={{ fontSize: 14, fontWeight: 400, color: "var(--muted)" }}>이제 이 화면은 닫아도 돼요</span></p>
      ) : (
        <label style={{ display: "block", textAlign: "center", padding: "16px 0", borderRadius: 12, background: "var(--primary)", color: "var(--on-primary)", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
          {state === "busy" ? "올리는 중…" : url ? "다른 사진으로 바꾸기" : "사진첩에서 고르기"}
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      )}
      {state === "err" && <p style={{ color: "#B3412E", fontSize: 14, marginTop: 10 }}>올리지 못했어요. 와이파이를 확인하고 다시 골라주세요</p>}
    </div>
  );
}
