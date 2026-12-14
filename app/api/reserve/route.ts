import { NextResponse } from "next/server";
import { admin } from "@/lib/supabaseAdmin";
import { sendText } from "@/lib/sms";
import { BIZ } from "@/lib/brand";

export const dynamic = "force-dynamic";

// 1기 예약 신청 — 로그인 없이 받는다. 저장 후 재빈 폰으로 알림 문자.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({} as any));
  const name = String(b.name || "").trim().slice(0, 30);
  const phoneRaw = String(b.phone || "").replace(/\D/g, "");
  const parent = b.parent === "dad" ? "dad" : b.parent === "mom" ? "mom" : "";
  const child = b.child === "son" || b.child === "daughter" ? b.child : null;
  const note = String(b.note || "").trim().slice(0, 300) || null;
  const utm = String(b.utm || "").trim().slice(0, 120) || null;

  if (!name) return NextResponse.json({ error: "이름을 적어주세요" }, { status: 400 });
  if (!/^01\d{8,9}$/.test(phoneRaw)) return NextResponse.json({ error: "휴대폰 번호를 확인해주세요" }, { status: 400 });
  if (!parent) return NextResponse.json({ error: "엄마·아빠 중 골라주세요" }, { status: 400 });
  if (!b.agree) return NextResponse.json({ error: "연락처 이용에 동의해주세요" }, { status: 400 });

  const db = admin();
  // 같은 번호로 이미 신청했으면 새로 만들지 않는다
  const { data: dup } = await db.from("vf_reservations").select("id").eq("phone", phoneRaw).neq("status", "canceled").maybeSingle();
  if (dup) return NextResponse.json({ ok: true, already: true });

  const { error } = await db.from("vf_reservations").insert({ name, phone: phoneRaw, parent, child, note, utm });
  if (error) return NextResponse.json({ error: "잠시 후 다시 시도해주세요" }, { status: 500 });

  // 알림은 실패해도 신청은 성공으로 둔다
  try {
    const to = process.env.RESERVE_NOTIFY_PHONE || BIZ.phone;
    await sendText(
      to,
      `[우리집 레코드 1기 예약]\n${name} / ${phoneRaw}\n${parent === "dad" ? "아빠" : "엄마"} 이야기${child ? ` / ${child === "son" ? "아들" : "딸"}` : ""}${note ? `\n"${note}"` : ""}${utm ? `\n경로: ${utm}` : ""}`
    );
  } catch (e: any) {
    console.error("[reserve notify]", e?.message);
  }
  return NextResponse.json({ ok: true });
}
