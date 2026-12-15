import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { admin, BUCKET } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

// 스튜디오 진행자 목소리 (앱의 다람쥐 목소리와 따로 설정)
//   STUDIO_TTS_VOICE  기본 ko-KR-Chirp3-HD-Gacrux (차분한 여성 중저음) · 남성 중저음은 ko-KR-Chirp3-HD-Charon
//   STUDIO_TTS_RATE   기본 1.05 (1이 보통 속도)
//   GOOGLE_TTS_KEY    앱과 같은 키를 쓴다
const VOICE = () => process.env.STUDIO_TTS_VOICE || "ko-KR-Chirp3-HD-Gacrux";
const RATE = () => Number(process.env.STUDIO_TTS_RATE || "1.05") || 1.05;

export async function POST(req: Request) {
  const { text } = await req.json().catch(() => ({ text: "" }));
  const input = String(text || "").trim().slice(0, 300);
  const key = process.env.GOOGLE_TTS_KEY || "";
  if (!input || !key) return NextResponse.json({ error: "목소리를 만들 수 없어요" }, { status: 400 });

  const store = admin().storage.from(BUCKET);
  const name = createHash("sha1").update(`studio|${VOICE()}|${RATE()}|g6|${input}`).digest("hex") + ".mp3";
  const path = `tts/${name}`;
  const signed = async () => (await store.createSignedUrl(path, 60 * 60 * 6)).data?.signedUrl || null;

  const { data: found } = await store.list("tts", { search: name, limit: 1 });
  if (found?.some((f) => f.name === name)) return NextResponse.json({ url: await signed() });

  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text: input },
      voice: { languageCode: "ko-KR", name: VOICE() },
      audioConfig: { audioEncoding: "MP3", speakingRate: RATE(), volumeGainDb: 6 }, // 휴대폰 스피커에서도 잘 들리게 크게
    }),
  }).catch(() => null);
  if (!res?.ok) return NextResponse.json({ error: "목소리 만들기 실패" }, { status: 502 });
  const j = await res.json();
  if (!j.audioContent) return NextResponse.json({ error: "목소리 만들기 실패" }, { status: 502 });

  const { error } = await store.upload(path, Buffer.from(j.audioContent, "base64"), { contentType: "audio/mpeg", upsert: true });
  if (error) return NextResponse.json({ error: "저장 실패" }, { status: 500 });
  return NextResponse.json({ url: await signed() });
}
