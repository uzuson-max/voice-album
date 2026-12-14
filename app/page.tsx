import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import BizFooter from "@/components/BizFooter";

// 첫 화면 — 잡지 표지가 먼저 보이게. 새로 온 사람은 1기 예약(/reserve), 이미 시작한 사람은 로그인.
export default function Landing() {
  return (
    <main className="screen center boxed" style={{ paddingTop: 56 }}>
      {/* 잡지 표지 목업 */}
      <div
        style={{
          position: "relative", width: 220, aspectRatio: "3 / 4", borderRadius: 4, overflow: "hidden",
          boxShadow: "0 18px 40px rgba(47,43,40,.28), 0 2px 6px rgba(47,43,40,.18)", transform: "rotate(-2deg)",
        }}
      >
        <img src="/sample/cover.jpg" alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0) 65%, rgba(0,0,0,.45) 100%)" }} />
        <p style={{ position: "absolute", top: 14, left: 0, right: 0, margin: 0, color: "#F5F0E8", fontFamily: "var(--serif)", fontSize: 22, fontWeight: 600, letterSpacing: ".02em" }}>
          {APP_NAME}
        </p>
        <span style={{ position: "absolute", top: 50, right: 12, background: "var(--ochre)", color: "#fff", fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 99 }}>
          창간호
        </span>
        <p style={{ position: "absolute", bottom: 14, left: 14, right: 14, margin: 0, color: "#F5F0E8", fontSize: 12, lineHeight: 1.5, textAlign: "left" }}>
          엄마가 엄마가 되기 전,<br />스무 살 봄의 이야기
        </p>
      </div>
      <p className="tiny muted" style={{ marginTop: 14 }}>예시 이미지</p>

      <h1 className="serif" style={{ fontSize: 29, lineHeight: 1.45, margin: "26px 0 0" }}>
        부모님의 그 시절이
        <br />
        한 권의 잡지가 돼요
      </h1>
      <p className="muted" style={{ fontSize: 16, lineHeight: 1.75, marginTop: 16 }}>
        일주일에 한 번, 부모님께 질문이 문자로 가요
        <br />
        말씀하시는 목소리와 모습이 그대로 담기고
        <br />
        12번이 모이면 우리집만의 잡지가 집으로 가요
      </p>
      <div className="grow" style={{ minHeight: 28 }} />
      <Link href="/reserve" className="btn">1기 예약하기</Link>
      <a href="/s/demo" className="btn soft" style={{ marginTop: 12, color: "var(--box-ink)", border: "1.5px solid var(--primary)" }}>
        부모님이 받는 화면 미리 보기
      </a>
      <Link href="/login" className="tiny muted" style={{ marginTop: 18, textDecoration: "underline" }}>
        이미 시작하셨나요? 로그인
      </Link>
      <BizFooter />
    </main>
  );
}
