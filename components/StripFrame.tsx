"use client";
// 오늘의 네 컷: 체험 중 찍힌 사진 최대 4장을 인생네컷처럼 세로 스트립에 담고, 팝한 무늬 프레임 위에 올린다.
// 인스타 스토리 크기(1080×1920) 한 장으로 저장 → 공유되면 STUDIO HAP 이름이 같이 퍼진다.
import { useEffect, useRef, useState } from "react";

type Theme = { name: string; a: string; b: string; strip: string; ink: string; kind: "stripe" | "check" | "wave" };
const THEMES: Theme[] = [
  { name: "데님", a: "#2F4A7A", b: "#F3EFE6", strip: "#E8402D", ink: "#FFFFFF", kind: "stripe" },
  { name: "체리", a: "#D8322F", b: "#F7C9CF", strip: "#233B6E", ink: "#FFFFFF", kind: "wave" },
  { name: "민트", a: "#9ED9C8", b: "#FFFFFF", strip: "#E23B2E", ink: "#FFFFFF", kind: "check" },
];

const W = 1080, H = 1920;

function load(src: string) {
  return new Promise<HTMLImageElement | null>((ok) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });
}

function background(g: CanvasRenderingContext2D, t: Theme) {
  g.fillStyle = t.b; g.fillRect(0, 0, W, H);
  g.fillStyle = t.a;
  if (t.kind === "stripe") {
    for (let x = 0; x < W; x += 120) g.fillRect(x, 0, 60, H);
  } else if (t.kind === "check") {
    for (let y = 0; y < H; y += 90) for (let x = (y / 90) % 2 ? 90 : 0; x < W; x += 180) g.fillRect(x, y, 90, 90);
  } else {
    // 물결 줄무늬
    for (let x = -60; x < W + 60; x += 130) {
      g.beginPath();
      for (let y = 0; y <= H; y += 10) { const dx = Math.sin(y / 70) * 18; y === 0 ? g.moveTo(x + dx, y) : g.lineTo(x + dx, y); }
      for (let y = H; y >= 0; y -= 10) g.lineTo(x + 62 + Math.sin(y / 70) * 18, y);
      g.closePath(); g.fill();
    }
  }
}

// 가장자리가 물결(스캘럽)인 스트립
function scallopRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.rect(x, y, w, h);
  for (let cy = y + r; cy < y + h; cy += r * 2) { g.moveTo(x, cy); g.arc(x, cy, r, 0, Math.PI * 2); g.moveTo(x + w + r, cy); g.arc(x + w, cy, r, 0, Math.PI * 2); }
  for (let cx = x + r; cx < x + w; cx += r * 2) { g.moveTo(cx + r, y); g.arc(cx, y, r, 0, Math.PI * 2); g.moveTo(cx + r, y + h); g.arc(cx, y + h, r, 0, Math.PI * 2); }
  g.fill();
}

function cover(g: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / im.width, h / im.height);
  const sw = w / k, sh = h / k;
  g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

export default function StripFrame({ photos, title, date, seed }: { photos: string[]; title: string; date: string; seed: string }) {
  const start = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % THEMES.length;
  const [ti, setTi] = useState(start);
  const [url, setUrl] = useState("");
  const blob = useRef<Blob | null>(null);
  const pics = photos.slice(0, 4);

  useEffect(() => {
    let dead = false;
    (async () => {
      const t = THEMES[ti];
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d")!;
      background(g, t);

      const n = pics.length, pw = 460, ph = 345, gap = 22, pad = 30, foot = 190;
      const sw = pw + pad * 2, sh = pad + n * ph + (n - 1) * gap + foot;
      const sx = (W - sw) / 2, sy = (H - sh) / 2;
      g.save(); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = 40; g.shadowOffsetY = 16;
      g.fillStyle = t.strip; scallopRect(g, sx, sy, sw, sh, 14); g.restore();

      const ims = await Promise.all(pics.map(load));
      if (dead) return;
      ims.forEach((im, i) => {
        const y = sy + pad + i * (ph + gap);
        g.fillStyle = "#fff"; g.fillRect(sx + pad, y, pw, ph);
        if (im) cover(g, im, sx + pad, y, pw, ph);
      });

      g.fillStyle = t.ink; g.textAlign = "center";
      const fy = sy + pad + n * ph + (n - 1) * gap;
      g.font = "800 46px 'Do Hyeon', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      g.fillText(title, W / 2, fy + 78);
      g.font = "600 28px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      g.fillText(date, W / 2, fy + 122);
      g.font = "800 24px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      g.globalAlpha = 0.85; g.fillText("STUDIO HAP · GWANGJU", W / 2, fy + 160); g.globalAlpha = 1;

      c.toBlob((b) => {
        if (dead || !b) return;
        blob.current = b;
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); });
      }, "image/jpeg", 0.92);
    })();
    return () => { dead = true; };
  }, [ti, pics.join("|"), title, date]);

  async function save() {
    const b = blob.current; if (!b) return;
    const file = new File([b], `우리의네컷_${date.replace(/\D/g, "")}.jpg`, { type: "image/jpeg" });
    // 휴대폰에서는 공유 시트(사진 저장·인스타 스토리)로, 안 되면 내려받기
    if ((navigator as any).canShare?.({ files: [file] })) { try { await (navigator as any).share({ files: [file] }); return; } catch {} }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = file.name; a.click();
  }

  if (!pics.length) return null;
  return (
    <div style={{ margin: "48px 0 10px", textAlign: "center" }}>
      <div style={{ fontSize: 12, letterSpacing: ".14em", fontWeight: 700, color: "var(--muted)" }}>오늘의 네 컷</div>
      {url ? <img src={url} alt="오늘의 네 컷" style={{ width: "100%", maxWidth: 380, borderRadius: 14, margin: "14px auto 0", display: "block", boxShadow: "0 18px 40px rgba(0,0,0,.18)" }} />
        : <div style={{ height: 300, display: "grid", placeItems: "center", color: "var(--muted)", fontSize: 14 }}>네 컷을 만드는 중…</div>}
      <div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "14px 0 0" }}>
        {THEMES.map((t, i) => (
          <button key={t.name} onClick={() => setTi(i)} aria-label={`${t.name} 프레임`}
            style={{ width: 34, height: 34, borderRadius: 99, border: i === ti ? "3px solid var(--ink, #2F2B28)" : "2px solid rgba(0,0,0,.12)", background: `linear-gradient(135deg, ${t.a} 50%, ${t.strip} 50%)`, cursor: "pointer" }} />
        ))}
      </div>
      <button onClick={save} disabled={!url}
        style={{ marginTop: 14, padding: "14px 22px", borderRadius: 99, border: 0, background: "var(--charcoal, #2F2B28)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
        네 컷 저장하기 · 스토리에 올리기
      </button>
    </div>
  );
}
