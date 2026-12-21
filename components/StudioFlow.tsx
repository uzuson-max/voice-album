"use client";
// 스튜디오 합 오프라인 체험 — 우리집 레코드 '우리 가족의 기록' (몇 번째 · 계절)
// 예약 문자 링크(/studio?c=입장코드)로 열고, 이 화면이 진행자 목소리·장소 이동·시간·녹음·녹화를 모두 맡는다
import { useEffect, useMemo, useRef, useState } from "react";
import { browserClient } from "@/lib/supabaseBrowser";
import { SCENES, SCENES_COUPLE, STUDIO, recordName, shortRecord, coverTitle, seasonLabel, jo, fill, pace, scaled, shouldCut, type Setup, type Scene, type Mode, type CQ } from "@/lib/studio";
import { startAmbient, duckAmbient, resumeAmbient, quietAmbient, stopAmbient, toggleMute } from "@/lib/ambient";

let KEY = "studio-run";
let SC: Scene[] = SCENES; // 이번 화면의 장면 목록 (가족 / 커플)
type Run = { sid: string; code: string; setup: Setup; idx: number; t0: number; log: Record<string, number>; lateSaid?: boolean };

/* ================= 소리: 알람 + 진행자 목소리 ================= */
let actx: AudioContext | null = null;
let voiceEl: HTMLAudioElement | null = null;
let muted = false;
const ttsCache = new Map<string, Promise<string | null>>();

function silentWav() {
  const n = 800, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
}
// 아이폰은 사용자가 화면을 누른 순간에 한 번 소리를 열어둬야 이후 목소리가 나온다
function unlockSound() {
  try { actx = actx || new (window.AudioContext || (window as any).webkitAudioContext)(); actx.resume(); } catch {}
  if (!voiceEl) {
    voiceEl = new Audio();
    voiceEl.onplay = () => window.dispatchEvent(new CustomEvent("studio-speak", { detail: true }));
    const off = () => window.dispatchEvent(new CustomEvent("studio-speak", { detail: false }));
    voiceEl.onended = off; voiceEl.onpause = off;
    voiceEl.src = silentWav();
    voiceEl.play().catch(() => {});
  }
}
function ttsUrl(text: string) {
  if (!ttsCache.has(text)) {
    ttsCache.set(text, fetch("/api/studio/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) })
      .then((r) => r.json()).then((j) => j.url || null).catch(() => null));
  }
  return ttsCache.get(text)!;
}
// 진행자: 문장마다 하나씩, 사이에 잠깐 쉬면서 읽는다. 말하는 동안 배경음은 낮춘다
let sayId = 0;
let musicOn = true;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function playOnce(url: string) {
  return new Promise<void>((res) => {
    if (!voiceEl) return res();
    const done = () => { voiceEl!.removeEventListener("ended", done); voiceEl!.removeEventListener("pause", done); res(); };
    voiceEl.addEventListener("ended", done); voiceEl.addEventListener("pause", done);
    voiceEl.src = url;
    voiceEl.play().catch(() => done());
  });
}
async function say(lines?: string[] | string, gap = 450) {
  // 쉼표마다 끊겨 느려지지 않게, 읽을 때는 쉼표를 뺀다
  const list = (Array.isArray(lines) ? lines : lines ? [lines] : []).filter(Boolean).map((t) => t.replace(/,\s*/g, " "));
  if (!list.length || muted) return;
  const id = ++sayId;
  list.forEach((t) => ttsUrl(t));
  duckAmbient(1);
  for (let i = 0; i < list.length; i++) {
    const url = await ttsUrl(list[i]);
    if (id !== sayId || muted) return;
    if (url) await playOnce(url);
    if (id !== sayId) return;
    if (i < list.length - 1) await wait(gap);
  }
  if (id === sayId && musicOn) resumeAmbient(2);
}
function hush() { sayId++; try { voiceEl?.pause(); } catch {} }

function alarm() {
  try { navigator.vibrate?.([300, 150, 300]); } catch {}
  if (!actx) return;
  [0, 0.35, 0.7].forEach((t) => {
    const o = actx!.createOscillator(), g = actx!.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(actx!.destination);
    const at = actx!.currentTime + t;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.2, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    o.start(at); o.stop(at + 0.3);
  });
}
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/* ================= 저장 ================= */
async function put(run: Pick<Run, "sid" | "code">, name: string, blob: Blob) {
  const r = await fetch("/api/studio/upload", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sid: run.sid, code: run.code, name, mime: blob.type }),
  });
  const u = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(u.error || "저장 준비에 실패했어요");
  const { error } = await browserClient().storage.from("vf-media").uploadToSignedUrl(u.path, u.uploadToken, blob, { contentType: blob.type });
  if (error) throw new Error("저장에 실패했어요. 와이파이를 확인해주세요");
}
const json = (o: any) => new Blob([JSON.stringify(o)], { type: "application/json" });

function pickMime(video: boolean) {
  const list = video ? ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"] : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

// 녹음·녹화 (뒤 카메라도 쓸 수 있게 스튜디오용으로 따로 둔다)
// 카메라·마이크는 쓸 때만 열고, 다 쓰면 바로 끈다
// (마이크를 계속 켜두면 아이폰이 통화 모드로 바뀌어 진행자 소리가 작아지고, 같은 카메라를 다시 쓰면 녹화가 멈춘다)
async function media(o: { audio?: boolean; video?: boolean; facing?: "user" | "environment"; hd?: boolean }): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    ...(o.audio ? { audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } } : {}),
    ...(o.video ? { video: { facingMode: o.facing || "user", ...(o.hd ? { width: { ideal: 1080 }, height: { ideal: 1440 } } : { width: { ideal: 720 }, height: { ideal: 960 } }) } } : {}),
  });
}
const stopAll = (st?: MediaStream | null) => st?.getTracks().forEach((t) => t.stop());
function releaseMedia() {}

function useRec() {
  const [on, setOn] = useState(false);
  const [sec, setSec] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<any>(null);
  const live = useRef<MediaStream | null>(null);
  useEffect(() => () => { clearInterval(timer.current); stopAll(live.current); }, []);

  // onStill: 영상 녹화 중 6초쯤에 화면 한 장을 조용히 떠서 넘겨준다 (손님이 따로 찍을 필요 없이 결과물 사진이 늘어난다)
  async function start(video: boolean, facing: "user" | "environment", limit: number, onDone: (b: Blob | null, auto: boolean) => void, onStill?: (b: Blob) => void) {
    hush();
    if (musicOn) duckAmbient(1);
    const st = await media({ audio: true, video, facing });
    live.current = st;
    setStream(st);
    const mime = pickMime(video);
    const r = new MediaRecorder(st, { ...(mime ? { mimeType: mime } : {}), ...(video ? { videoBitsPerSecond: 1_000_000 } : { audioBitsPerSecond: 48_000 }) });
    chunks.current = [];
    let auto = false;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      clearInterval(timer.current);
      const b = new Blob(chunks.current, { type: r.mimeType || mime || (video ? "video/webm" : "audio/webm") });
      stopAll(st);
      setStream(null); setOn(false);
      onDone(b.size ? b : null, auto);
    };
    rec.current = r;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
    if (ios) r.start(); else r.start(1000);
    const t0 = Date.now();
    setSec(0); setOn(true);
    if (video && onStill) {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.srcObject = st; v.play().catch(() => {});
      setTimeout(() => {
        try {
          if (!v.videoWidth || r.state === "inactive") return;
          const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
          c.getContext("2d")!.drawImage(v, 0, 0);
          c.toBlob((b) => { if (b) onStill(b); }, "image/jpeg", 0.88);
        } catch {} finally { v.srcObject = null; }
      }, Math.min(6000, limit * 400));
    }
    timer.current = setInterval(() => {
      const n = Math.floor((Date.now() - t0) / 1000);
      setSec(n);
      if (n >= limit) { auto = true; stop(); }
    }, 500);
  }
  function stop() { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); }
  return { on, sec, stream, start, stop };
}

/* ================= 전체 흐름 ================= */
export default function StudioFlow({ mode = "family" }: { mode?: Mode }) {
  SC = mode === "couple" ? SCENES_COUPLE : SCENES;
  KEY = mode === "couple" ? "couple-run" : "studio-run";
  const [run, setRun] = useState<Run | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // 커플 체험은 질문·약속 같은 '마음의 문장'을 손글씨로
    const st = document.documentElement.style;
    if (mode === "couple") { st.setProperty("--big", "var(--pen)"); st.setProperty("--big-size", "36px"); st.setProperty("--big-w", "400"); }
    try { const v = localStorage.getItem(KEY); if (v) setRun(JSON.parse(v)); } catch {}
    setReady(true);
    // 새로고침 뒤에도 첫 터치에서 소리를 다시 연다
    const t = () => unlockSound();
    document.addEventListener("touchstart", t, { once: true });
    document.addEventListener("click", t, { once: true });
  }, []);
  function save(r: Run | null) {
    setRun(r);
    try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY); } catch {}
  }
  if (!ready) return <div style={S.page} />;
  if (!run) return <Welcome mode={mode} onStart={save} />;
  if (run.idx >= SC.length) return <Done run={run} onReset={() => save(null)} />;

  function next(patch: Partial<Run> = {}) {
    hush();
    window.scrollTo(0, 0);
    const cur = { ...run!, ...patch };
    let i = cur.idx + 1;
    const el = () => (Date.now() - cur.t0) / 1000;
    while (i < SC.length && shouldCut(SC, i, el())) i++; // 많이 늦었으면 건너뛸 수 있는 장면은 넘긴다
    save({ ...cur, idx: i, log: { ...cur.log, [SC[i]?.id || "end"]: Date.now() } });
  }

  const scene = SC[run.idx];
  if (scene.kind === "intro") return <Intro run={run} onNext={() => next()} />;
  return (
    <div style={S.page}>
      <TopBar run={run} />
      <SceneView key={scene.id} scene={scene} run={run} onNext={next} />
    </div>
  );
}

function Welcome({ mode, onStart }: { mode: Mode; onStart: (r: Run) => void }) {
  const couple = mode === "couple";
  const [parent, setParent] = useState<string | null>(null);
  const [kid, setKid] = useState<string | null>(null);
  const [birth, setBirth] = useState("");
  const [visit, setVisit] = useState(1);
  const [code, setCode] = useState("");
  const [fromLink, setFromLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const years = Array.from({ length: 41 }, (_, i) => 1940 + i);
  useEffect(() => {
    // 카카오톡 안에서 열면 촬영·녹음마다 권한을 다시 물어서, 기본 브라우저(사파리 등)로 다시 연다
    if (/KAKAOTALK/i.test(navigator.userAgent)) { location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(location.href); return; }
    const c = new URLSearchParams(location.search).get("c");
    if (c) { setCode(c); setFromLink(true); }
  }, []);

  async function start() {
    if (!parent?.trim() || !kid?.trim()) return setErr(couple ? "두 사람의 이름을 적어주세요" : "누구와 오셨는지 골라주세요");
    unlockSound(); startAmbient(); // 배경음은 시작부터 잔잔하게
    setBusy(true); setErr("");
    // 카메라·마이크 권한을 여기서 한 번에 받아둔다 (녹음·촬영 도중 팝업이 뜨지 않게)
    try { stopAll(await media({ audio: true, video: true, facing: "user" })); } // 권한만 먼저 받아둔다
    catch (e: any) { if (e?.name === "NotAllowedError") { setBusy(false); return setErr("카메라와 마이크를 허용해야 기록을 남길 수 있어요. 브라우저 설정에서 허용해주세요"); } }
    const setup: Setup = { mode, parent: parent.trim(), kid: kid.trim(), visit, ...(!couple && birth ? { birth: Number(birth) } : {}) };
    const r: Run = { sid: crypto.randomUUID(), code: code.trim(), setup, idx: 0, t0: Date.now(), log: {} };
    (SC[1].say || []).forEach((t) => ttsUrl(fill(t, setup))); // 첫 인사 목소리를 미리 받아둔다
    try { await put(r, "meta", json({ ...setup, at: new Date().toISOString() })); onStart(r); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  }

  return (
    <div style={S.page}>
      <div style={{ ...S.fade(0), marginTop: 28 }}>
        <div style={S.eyebrow}>우리집 레코드 · {seasonLabel()}</div>
        <h1 style={S.h1}>{couple ? <>오늘, 우리 둘의<br />기록을 남겨요</> : <>오늘, 우리 가족의<br />기록을 남겨요</>}</h1>
        <p style={S.p}>{couple
          ? <>과거의 우리에 대해 이야기하고,<br />앞으로의 우리에 대해 이야기할 거예요.<br />약 1시간, 진행자 목소리와 함께해요.</>
          : <>차를 내려드리고, 서로의 얼굴을 그리고,<br />그 시절 노래를 듣고, 서로에게 묻고,<br />마주 보고 편지를 읽어요.<br />약 50분, 진행자 목소리가 함께해요.</>}</p>
      </div>
      <div style={{ ...S.card, ...S.fade(1) }}>
        {couple ? (
          <>
            <div style={S.label}>내 이름 <span style={{ color: "var(--muted)", fontWeight: 400 }}>(서로 부르는 이름으로)</span></div>
            <input value={parent || ""} onChange={(e) => setParent(e.target.value)} placeholder="예) 재빈" style={S.input} />
            <div style={{ ...S.label, marginTop: 18 }}>함께 온 사람</div>
            <input value={kid || ""} onChange={(e) => setKid(e.target.value)} placeholder="예) 소연" style={S.input} />
          </>
        ) : (
          <>
            <div style={S.label}>오늘 함께 오신 분은</div>
            <div style={S.row}>{(["엄마", "아빠"] as const).map((v) => <Pick key={v} on={parent === v} onClick={() => setParent(v)}>{v}</Pick>)}</div>
            <div style={{ ...S.label, marginTop: 18 }}>나는</div>
            <div style={S.row}>{(["딸", "아들"] as const).map((v) => <Pick key={v} on={kid === v} onClick={() => setKid(v)}>{v}</Pick>)}</div>
          </>
        )}
        <div style={{ ...S.label, marginTop: 18 }}>우리집 레코드, 처음이세요?</div>
        <div style={S.row}>{[1, 2, 3].map((v) => <Pick key={v} on={visit === v} onClick={() => setVisit(v)}>{v === 1 ? "처음이에요" : v === 2 ? "두 번째" : "세 번째 이상"}</Pick>)}</div>
        {!couple && <>
          <div style={{ ...S.label, marginTop: 18 }}>{parent || "부모님"} 태어나신 해 <span style={{ color: "var(--muted)", fontWeight: 400 }}>(몰라도 괜찮아요)</span></div>
          <select value={birth} onChange={(e) => setBirth(e.target.value)} style={S.input}>
            <option value="">선택 안 함</option>
            {years.map((y) => <option key={y} value={y}>{y}년</option>)}
          </select>
        </>}
        {!fromLink && (
          <>
            <div style={{ ...S.label, marginTop: 18 }}>입장 코드</div>
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="예약 문자에 있는 코드" style={S.input} />
          </>
        )}
      </div>
      {err && <p style={S.err}>{err}</p>}
      <button style={S.btn} disabled={busy} onClick={start}>{busy ? "준비하는 중…" : "소리를 켜고 시작할게요"}</button>
      <p style={S.small}>녹음·영상·사진은 체험이 끝나고 {STUDIO.keepHours}시간 동안만 받을 수 있어요</p>
    </div>
  );
}

// 입장: 어두운 화면 + 시작음 + 진행자 인사 + 오늘의 약속 (약속은 한 줄씩 천천히)
// 입장: 진행자 인사 → 휴대폰을 든 사람이 상대의 이름을 부르며 오늘의 약속을 직접 읽어준다
function Intro({ run, onNext }: { run: Run; onNext: () => void }) {
  const sc = SC[run.idx];
  const { parent: P, kid: K, mode } = run.setup;
  const couple = mode === "couple";
  const reader = couple ? P : K;          // 휴대폰을 든 사람 (신청한 사람)
  const listener = couple ? K : P;
  const call = couple ? jo(listener, "아") : listener; // "소연아" / "엄마"
  // 커플: 선서처럼 함께 읽는 약속을 녹음해 기록의 첫 장(표지 다음)에 남긴다
  const r = useRec();
  const [busy, setBusy] = useState(false);
  const [seated, setSeated] = useState(!couple); // 커플: 테이블에 앉은 다음 약속
  const blob = useRef<Blob | null>(null);
  useEffect(() => {
    if (seated) return;
    say(["입구 선반에 기록지가 있어요.", "챙겨서, 우드 테이블에 마주 앉아주세요."]);
  }, []);
  useEffect(() => {
    if (!seated) return;
    alarmSoft();
    let alive = true;
    const guide = couple
      ? ["지금부터 녹음할게요.", "오늘의 약속을, 함께 소리 내어 읽어주세요."]
      : [`휴대폰을 든 ${jo(reader, "이")}, ${P}께`, "오늘의 약속을, 소리 내어 읽어드려요."];
    const t = setTimeout(async () => {
      await say([...(sc.say || []).map((x) => fill(x, run.setup)), ...guide], couple ? 450 : 1100);
      if (couple && alive) r.start(false, "user", 120, (b) => { blob.current = b; }).catch(() => {});
    }, couple ? 600 : 1200);
    (SC[run.idx + 1]?.say || []).forEach((x) => ttsUrl(fill(x, run.setup)));
    return () => { alive = false; clearTimeout(t); };
  }, [seated]);
  async function promised() {
    hush();
    if (couple && r.on) {
      setBusy(true);
      r.stop();
      await new Promise((ok) => setTimeout(ok, 700)); // 녹음 파일이 만들어질 시간
      if (blob.current) { CLIPS.promise = blob.current; try { await put(run, "promise", blob.current); } catch {} }
    }
    startAmbient(); onNext();
  }
  if (!seated) {
    return (
      <div style={S.page}>
        <TopBar run={run} />
        <Place src="shelf.jpg" fallback="table.jpg" room="테이블" />
        <div style={S.fade(1)}>
          <h2 style={S.h2}>우드 테이블에 앉아요</h2>
          <p style={S.line}>입구 선반에 기록지가 있어요</p>
          <p style={{ ...S.line, marginTop: 14 }}>챙겨서, 우드 테이블에 마주 앉아주세요</p>
          <button style={{ ...S.btn, marginTop: 28 }} onClick={() => { hush(); setSeated(true); }}>앉았어요</button>
        </div>
      </div>
    );
  }
  return (
    <div style={{ minHeight: "100vh", background: "var(--charcoal)", color: "#FBF5EE", padding: "60px 28px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <div style={{ ...S.eyebrow, color: "var(--ochre-hi)", ...S.fade(0) }}>{seasonLabel()}</div>
      <h1 style={{ ...S.h1, color: "#FBF5EE", fontSize: 34, ...S.fade(1) }}>{recordName(run.setup)}</h1>
      <div style={{ margin: "22px 0 44px" }}>
        {couple ? (
          <>
            <div style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 600, color: "var(--ochre-hi)", ...S.fade(2) }}>오늘의 약속</div>
            <div style={{ fontSize: 14, margin: "6px 0 18px", display: "flex", alignItems: "center", gap: 8, ...S.fade(2) }}>
              <span style={{ opacity: 0.7 }}>함께 소리 내어 읽어주세요</span>
              {r.on && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--ochre-hi)", fontWeight: 700 }}><span style={S.dot} /> 녹음 중</span>}
            </div>
            <div style={{ fontFamily: "var(--serif)", fontSize: 22, fontWeight: 600, padding: "8px 0", ...S.fade(3) }}><span style={{ color: "var(--ochre-hi)" }}>{jo(P, "과")} {jo(K, "은")}</span> 약속할게요</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 14, opacity: 0.7, marginBottom: 14, ...S.fade(3) }}>오늘의 약속 · {jo(reader, "이")} 소리 내어 읽어주세요</div>
            <div style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 600, color: "var(--ochre-hi)", padding: "8px 0", ...S.fade(5) }}>{call},</div>
          </>
        )}
        {sc.lines.map((l, i) => (
          <div key={l} style={{ fontFamily: couple ? "var(--pen)" : "var(--serif)", fontSize: couple ? 28 : 22, fontWeight: couple ? 400 : 600, lineHeight: 1.5, padding: "12px 0", borderTop: "1px solid rgba(255,255,255,.15)", ...S.fade((couple ? 3 : 6) + i * (couple ? 0.8 : 1.2)) }}>{couple ? `${i + 1}. ${l}` : l}</div>
        ))}
      </div>
      <button style={{ ...S.btn, ...S.fade(couple ? 6 : 10) }} disabled={busy} onClick={promised}>{busy ? "약속을 담는 중…" : "약속할게요"}</button>
    </div>
  );
}
function alarmSoft() {
  if (!actx) return;
  [0, 0.18].forEach((t, i) => {
    const o = actx!.createOscillator(), g = actx!.createGain();
    o.type = "sine"; o.frequency.value = i ? 784 : 523; o.connect(g); g.connect(actx!.destination);
    const at = actx!.currentTime + t;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.15, at + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    o.start(at); o.stop(at + 1.5);
  });
}

function TopBar({ run }: { run: Run }) {
  const rooms = ["테이블", "LP 소파", "블루존", "책상", "마무리"];
  const cur = SC[run.idx]?.room;
  const [now, setNow] = useState(Date.now());
  const [speaking, setSpeaking] = useState(false);
  const [m, setM] = useState(muted);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    const h = (e: any) => setSpeaking(!!e.detail);
    window.addEventListener("studio-speak", h);
    return () => { clearInterval(t); window.removeEventListener("studio-speak", h); };
  }, []);
  const left = Math.max(0, Math.round((STUDIO.totalMin * 60 - (now - run.t0) / 1000) / 60));
  // 방문 순서: 테이블 → LP → 블루존 → 책상
  const order = (r?: string) => rooms.indexOf(r || "");
  return (
    <div style={{ margin: "4px 0 22px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: "var(--muted)", marginBottom: 10, minHeight: 22 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {speaking && <Wave />}{speaking ? "진행자가 안내하는 중" : ""}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span>남은 시간 약 {left}분</span>
          <button onClick={() => { muted = toggleMute(); setM(muted); if (muted) hush(); }} style={{ ...S.mini, padding: "3px 8px", fontSize: 12 }}>{m ? "소리 켜기" : "소리 끄기"}</button>
          <button onClick={() => { if (confirm("처음부터 다시 시작할까요? (지금까지 남긴 기록은 그대로 저장돼 있어요)")) { hush(); stopAmbient(0); try { localStorage.removeItem(KEY); } catch {} location.reload(); } }} style={{ ...S.mini, padding: "3px 8px", fontSize: 12 }}>처음부터</button>
        </span>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        {rooms.map((r) => {
          const passed = order(r) < order(cur), on = r === cur;
          return (
            <div key={r} style={{ flex: 1 }}>
              <div style={{ height: 4, borderRadius: 2, background: on || passed ? "var(--primary)" : "var(--line)", opacity: passed ? 0.45 : 1 }} />
              <div style={{ fontSize: 12, marginTop: 6, color: on ? "var(--ink)" : "var(--muted)", fontWeight: on ? 700 : 400 }}>{r}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Wave() {
  return <span style={{ display: "inline-flex", gap: 2, alignItems: "end", height: 12 }}>
    {[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 3, height: 12, background: "var(--primary)", borderRadius: 2, transformOrigin: "bottom", animation: `studioWave .9s ${i * 0.15}s infinite ease-in-out` }} />)}
  </span>;
}

/* ================= 장면 ================= */
function SceneView({ scene, run, onNext }: { scene: Scene; run: Run; onNext: (p?: Partial<Run>) => void }) {
  const f = (t: string) => fill(t, run.setup);
  // 장면에 들어온 순간의 진행 속도로 이번 장면 시간을 정한다
  const [{ factor, budget }] = useState(() => pace(SC, run.idx, (Date.now() - run.t0) / 1000));
  const late = factor < 0.85 && ["timer", "audio", "video"].includes(scene.kind) && !run.lateSaid;
  const hasDo = ["timer", "audio", "video"].includes(scene.kind);
  const [phase, setPhase] = useState<"guide" | "do">("guide");

  useEffect(() => {
    musicOn = scene.music !== "off";
    if (!musicOn) quietAmbient(2); else resumeAmbient(3);
    let alive = true;
    say([...(late ? ["조금 짧게, 가볼게요."] : []), ...(scene.say || []).map(f)]).then(() => {
      if (scene.autoStart && alive) setTimeout(() => alive && setPhase("do"), (scene.moveSec || 1.2) * 1000); // 안내가 끝나면 버튼 없이 시작 (이동하는 장면은 넉넉히)
    });
    (SC[run.idx + 1]?.say || []).forEach((t) => ttsUrl(f(t))); // 다음 장면 목소리를 미리 받아둔다
    return () => { alive = false; };
  }, []);
  const done = () => onNext(late ? { lateSaid: true } : {});

  if (hasDo && phase === "do") {
    if (scene.kind === "timer") return <TimerDo scene={scene} run={run} sec={scaled(scene, factor)} onNext={done} />;
    if (scene.kind === "audio") return <Talk scene={scene} run={run} limit={scaled(scene, factor)} onNext={done} />;
    if (scene.kind === "video" && scene.cqs) return <LetterInterview items={scene.cqs} run={run} onNext={done} />;
    if (scene.kind === "video") return <Interview scene={scene} run={run} factor={factor} budget={budget} onNext={done} />;
  }
  return (
    <>
      {scene.photo && <Place src={scene.photo} room={scene.room} />}
      <div style={S.fade(0)}>
        <div style={S.chip}>{scene.room}{scene.sheet ? ` · ${scene.sheet}` : ""}</div>
        <h2 style={S.h2}>{f(scene.title)}</h2>
      </div>
      <div style={{ marginBottom: 22 }}>
        {scene.lines.map(f).filter(Boolean).map((l, i) => <p key={i} style={{ ...S.line, ...S.fade(i + 1) }}>{l}</p>)}
      </div>
      {hasDo && scene.autoStart && !scene.moveSec && <p style={{ ...S.small, ...S.fade(3) }}>안내가 끝나면 바로 시작돼요</p>}
      {hasDo && scene.moveSec && <button style={{ ...S.ghost, ...S.fade(3) }} onClick={() => { hush(); setPhase("do"); }}>{scene.moveLabel || "도착했어요"}</button>}
      {hasDo && !scene.autoStart && <button style={{ ...S.btn, ...S.fade(3) }} onClick={() => { hush(); setPhase("do"); }}>{scene.kind === "timer" ? "시작할게요" : scene.kind === "video" ? "자리 잡았어요" : "녹음 준비할게요"}</button>}
      {scene.kind === "photo" && <Photo run={run} file={scene.file!} cam={scene.cam} onNext={done} />}
      {scene.kind === "door" && <Cover run={run} door onNext={done} />}
      {scene.kind === "cover" && <Cover run={run} onNext={done} />}
      {scene.kind === "replay" && <Replay run={run} onNext={done} />}
      {scene.kind === "album" && <AlbumUp run={run} onNext={done} />}
      {scene.kind === "review" && <Review run={run} onNext={done} />}
    </>
  );
}

// 공간 사진 (없으면 자리 표시)
function Place({ src, room, fallback }: { src: string; room: string; fallback?: string }) {
  const [bad, setBad] = useState(false);
  const [cur, setCur] = useState(src); // 사진이 없으면 fallback 사진으로
  return (
    <div style={{ borderRadius: 18, overflow: "hidden", aspectRatio: "4 / 5", width: "min(100%, calc(52vh * 0.8))", margin: "0 auto 18px", background: "linear-gradient(135deg, var(--ochre-tint), var(--rose-tint))", display: "grid", placeItems: "center", ...S.fade(0) }}>
      {bad ? <span style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--accent)" }}>{room}</span>
        : <img src={`/studio/${cur}`} alt={room} onError={() => (fallback && cur !== fallback ? setCur(fallback) : setBad(true))} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center bottom" }} />}
    </div>
  );
}

// 활동 중: 화면은 물러나고(어둡게) 한 줄만 남는다. 시간이 되면 부드럽게 다시 부른다
function TimerDo({ scene, run, sec, onNext }: { scene: Scene; run: Run; sec: number; onNext: () => void }) {
  const [total, setTotal] = useState(sec);
  const [t0] = useState(Date.now());
  const [left, setLeft] = useState(sec);
  const rang = useRef(false);
  const gone = useRef(false);
  const fired = useRef(0);
  const [cueText, setCueText] = useState("");
  useEffect(() => { if (scene.doSay) say(scene.doSay.map((x) => fill(x, run.setup))); return () => { gone.current = true; }; }, []);
  useEffect(() => {
    const t = setInterval(() => {
      const el = Math.floor((Date.now() - t0) / 1000);
      const l = total - el;
      setLeft(l);
      const cue = scene.cues?.[fired.current]; // 활동 중 한 마디씩 이어서 안내
      if (cue && el >= cue.at && l > 20) { fired.current += 1; setCueText(fill(cue.text, run.setup)); say([fill(cue.say, run.setup)]); }
      if (l <= 0 && !rang.current) {
        rang.current = true; alarmSoft();
        setTimeout(async () => {
          await say((scene.afterSay || ["시간이 됐어요.", "이야기가 이어진다면, 조금 더 나눠도 괜찮아요."]).map((x) => fill(x, run.setup)));
          if (scene.autoNext && !gone.current) setTimeout(() => { if (!gone.current) onNext(); }, 1500); // 버튼 없이 다음으로
        }, 1500);
      }
    }, 500);
    return () => clearInterval(t);
  }, [total, t0]);
  const over = left <= 0;
  const text = fill(over && scene.after ? scene.after : cueText || scene.doing || scene.title, run.setup);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 20, background: over ? "var(--ground)" : "var(--charcoal)", color: over ? "var(--ink)" : "#FBF5EE", transition: "background 1.5s, color 1.5s", display: "flex", flexDirection: "column", padding: "40px 28px 28px" }}>
      <div style={{ fontSize: 13, opacity: 0.6 }}>{scene.room}{scene.sheet ? ` · ${scene.sheet}` : ""}</div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {scene.art === "gaze" ? <Hourglass v={1 - Math.max(0, left) / total} light={over} /> : scene.art && <Art kind={scene.art} light={over} />}
        <div key={String(over) + cueText} style={{ ...S.big, ...S.fade(scene.art ? 2 : 0) }}>{text}</div>
      </div>
      {!over && <p style={{ fontSize: 14, opacity: 0.55, textAlign: "center", margin: "0 0 18px" }}>휴대폰은 내려두세요 · 시간이 되면 알려드릴게요</p>}
      <div style={{ textAlign: "center", fontSize: over ? 20 : 15, fontWeight: 700, opacity: over ? 1 : 0.5, fontVariantNumeric: "tabular-nums" }}>{over ? "시간이 됐어요" : mmss(left)}</div>
      <Bar v={1 - Math.max(0, left) / total} dark={!over} />
      <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
        {!scene.fixed && <button style={{ ...S.ghost, flex: 1, marginBottom: 0, color: "inherit", borderColor: over ? "var(--line)" : "rgba(255,255,255,.25)" }} onClick={() => { rang.current = false; setTotal(total + 180); }}>3분 더</button>}
        <button style={{ ...S.btn, flex: 2, marginBottom: 0 }} onClick={onNext}>{over ? (scene.doneLabel || "다음으로") : (scene.doneLabel || "다 했어요")}</button>
      </div>
    </div>
  );
}

// 마주 보는 두 사람 — 벽화처럼 단순한 선 (천천히 떠오른다)
// 모래시계: 남은 시간만큼 위 모래가 줄고, 아래 모래가 쌓인다
function Hourglass({ v, light }: { v: number; light?: boolean }) {
  const p = Math.min(1, Math.max(0, v));
  const sand = light ? "var(--primary)" : "#E2A37A";
  const glass = light ? "rgba(60,45,35,.35)" : "rgba(251,245,238,.45)";
  const wood = light ? "#8A5A3C" : "#B9784F";
  const topH = 58 * (1 - p), botH = 54 * p;
  return (
    <svg viewBox="0 0 140 200" style={{ width: 120, display: "block", margin: "0 auto 28px", animation: "studioFade 2s ease .3s both" }}>
      <defs>
        <clipPath id="hgTop"><path d="M30 22 H110 C110 60 76 84 72 98 H68 C64 84 30 60 30 22 Z" /></clipPath>
        <clipPath id="hgBot"><path d="M68 102 H72 C76 116 110 140 110 178 H30 C30 140 64 116 68 102 Z" /></clipPath>
      </defs>
      <rect x="20" y="10" width="100" height="12" rx="6" fill={wood} />
      <rect x="20" y="178" width="100" height="12" rx="6" fill={wood} />
      <rect x="28" y="22" width="5" height="156" rx="2.5" fill={wood} opacity=".55" />
      <rect x="107" y="22" width="5" height="156" rx="2.5" fill={wood} opacity=".55" />
      <g clipPath="url(#hgTop)"><rect x="30" y={98 - topH} width="80" height={topH} fill={sand} style={{ transition: "y .5s linear, height .5s linear" }} /></g>
      <g clipPath="url(#hgBot)"><path d={`M30 178 L30 ${178 - botH * 0.55} Q70 ${178 - botH * 1.1} 110 ${178 - botH * 0.55} L110 178 Z`} fill={sand} /></g>
      {p < 1 && <line x1="70" y1="98" x2="70" y2={176 - botH * 0.9} stroke={sand} strokeWidth="2" strokeDasharray="3 4" style={{ animation: "hgFall .6s linear infinite" }} />}
      <path d="M30 22 H110 C110 60 76 84 72 98 H68 C64 84 30 60 30 22 Z M68 102 H72 C76 116 110 140 110 178 H30 C30 140 64 116 68 102 Z" fill="none" stroke={glass} strokeWidth="2" />
      <style>{`@keyframes hgFall{to{stroke-dashoffset:-14}}`}</style>
    </svg>
  );
}

function Art({ kind, light }: { kind: "gaze" | "draw"; light?: boolean }) {
  const c = light ? "var(--primary)" : "var(--ochre-hi)";
  return (
    <svg viewBox="0 0 240 130" style={{ width: "72%", maxWidth: 300, margin: "0 0 28px", animation: "studioFade 3s ease .4s both", opacity: 0.9 }} fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="62" cy="46" r="20" />
      <path d="M80 44 q6 3 1 7" />
      <path d="M30 128 q4 -44 32 -50 q24 4 30 34" />
      <circle cx="178" cy="46" r="20" />
      <path d="M160 44 q-6 3 -1 7" />
      <path d="M210 128 q-4 -44 -32 -50 q-24 4 -30 34" />
      {kind === "gaze"
        ? <path d="M96 40 q24 -12 48 0" strokeDasharray="3 6" />
        : <><path d="M104 104 h32" /><path d="M120 86 l8 14" /></>}
      <path d="M100 116 h40" opacity=".5" />
    </svg>
  );
}

function Photo({ run, file, cam, onNext }: { run: Run; file: string; cam?: "user" | "environment"; onNext: () => void }) {
  // 파일 고르기 창이 아니라, 화면 안에서 바로 카메라가 켜진다
  const vid = useRef<HTMLVideoElement>(null);
  const st = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">(cam || "environment");
  const [noCam, setNoCam] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        stopAll(st.current);
        const s = await media({ video: true, facing, hd: true });
        if (off) { stopAll(s); return; }
        st.current = s; if (vid.current) vid.current.srcObject = s;
      } catch { setNoCam(true); }
    })();
    return () => { off = true; };
  }, [facing]);
  useEffect(() => () => stopAll(st.current), []);
  useEffect(() => { if (!url && vid.current && st.current) vid.current.srcObject = st.current; }, [url]); // 다시 찍기

  async function save(b: Blob) {
    setBusy(true); setErr("");
    try { await put(run, file, b); stopAll(st.current); setTimeout(onNext, 900); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  }
  function shoot() {
    const v = vid.current; if (!v || !v.videoWidth) return;
    unlockSound(); alarmSoft();
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    if (facing === "user") { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) { setUrl(URL.createObjectURL(b)); save(b); } }, "image/jpeg", 0.9);
  }

  const skip = <div style={{ textAlign: "right", margin: "-4px 0 6px" }}><button onClick={onNext} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 13, textDecoration: "underline", cursor: "pointer", padding: 4 }}>사진 없이 넘어가기</button></div>;

  if (noCam) {
    // 카메라를 못 쓰는 기기: 예전처럼 사진 고르기
    return (
      <div style={S.fade(2)}>
        {!url && skip}
        <label style={{ ...S.card, display: "block", textAlign: "center", cursor: "pointer", padding: url ? 8 : 40 }}>
          {url ? <img src={url} alt="" style={{ width: "100%", borderRadius: 10, display: "block" }} /> : <span style={{ fontSize: 18, fontWeight: 700 }}>사진 찍기</span>}
          <input type="file" accept="image/*" capture={facing} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setUrl(URL.createObjectURL(f)); save(f); } }} />
        </label>
        {err && <p style={S.err}>{err}</p>}
        {busy && <p style={{ ...S.p, textAlign: "center" }}>저장하는 중…</p>}
      </div>
    );
  }
  return (
    <div style={S.fade(2)}>
      {!url && skip}
      <div style={{ position: "relative", borderRadius: 18, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }} />}
      </div>
      {err && <p style={S.err}>{err}</p>}
      {url ? (busy ? <p style={{ ...S.p, textAlign: "center" }}>저장하는 중…</p> : <button style={S.btn} onClick={() => setUrl("")}>다시 찍기</button>) : (
        <>
          <button style={S.btn} onClick={shoot}>찍기</button>
          <button style={S.ghost} onClick={() => setFacing(facing === "user" ? "environment" : "user")}>{facing === "user" ? "후면 카메라로 바꾸기" : "셀카 카메라로 바꾸기"}</button>
        </>
      )}
    </div>
  );
}

// 녹음 대화: 질문은 종이(기록지)에 있고, 휴대폰은 녹음만. 화면은 어둡게 물러난다
function Talk({ scene, run, limit, onNext }: { scene: Scene; run: Run; limit: number; onNext: () => void }) {
  const r = useRec();
  const [qi, setQi] = useState(0);
  const [showQ, setShowQ] = useState(false);
  const [phase, setPhase] = useState<"ready" | "saving" | "error">("ready");
  const [err, setErr] = useState("");
  const touch = useRef(0);
  const qs = (scene.qs || []).map((q) => fill(q, run.setup));
  const go = (d: number) => setQi((i) => Math.min(qs.length - 1, Math.max(0, i + d)));
  // 녹음 중 진행 순서 안내 (녹음 시작 후 몇 초째에 한 마디씩)
  const fired = useRef(0);
  const [cueText, setCueText] = useState("");
  useEffect(() => {
    const cue = scene.cues?.[fired.current];
    if (!r.on || !cue || r.sec < cue.at) return;
    fired.current += 1;
    setCueText(fill(cue.text, run.setup));
    say([fill(cue.say, run.setup)]);
  }, [r.sec, r.on]);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (scene.doSay) await say(scene.doSay.map((x) => fill(x, run.setup)));
      if (scene.autoStart && alive) begin(); // 버튼 없이 녹음 시작
    })();
    return () => { alive = false; };
  }, []);

  async function begin() {
    setErr("");
    try {
      await r.start(false, "user", limit, async (blob, auto) => {
        if (auto) alarmSoft();
        if (musicOn) resumeAmbient(3);
        if (!blob) { setErr("녹음이 비어 있어요"); setPhase("error"); return; }
        setPhase("saving");
        try { await put(run, scene.file!, blob); onNext(); } catch (e: any) { setErr(e.message); setPhase("error"); }
      });
    } catch { setErr("마이크를 쓸 수 있게 허용해주세요"); }
  }

  const dark = r.on || (!!scene.autoStart && phase === "ready" && !err); // 자동 녹음 장면은 처음부터 어두운 한 화면
  return (
    <div style={{ position: dark ? "fixed" : "relative", inset: dark ? 0 : undefined, zIndex: dark ? 20 : undefined, background: dark ? "var(--charcoal)" : "transparent", color: dark ? "#FBF5EE" : "var(--ink)", transition: "background 1.2s", minHeight: dark ? undefined : "70vh", display: "flex", flexDirection: "column", padding: dark ? "40px 28px 28px" : 0 }}>
      <div style={{ fontSize: 13, opacity: 0.65 }}>{scene.room}{scene.sheet ? ` · ${scene.sheet}` : ""}</div>

      {qs.length > 0 && showQ ? (
        <div
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}
          style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "20px 0" }}
        >
          <div style={{ fontSize: 13, opacity: 0.6, marginBottom: 12 }}>질문 {qi + 1} / {qs.length} · 밀어서 넘기기</div>
          <div key={qi} style={{ ...S.big, ...S.fade(0) }}>{qs[qi]}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 22 }}>
            {qs.map((_, i) => <span key={i} onClick={() => setQi(i)} style={{ width: i === qi ? 22 : 8, height: 8, borderRadius: 4, background: i === qi ? "var(--primary)" : dark ? "rgba(255,255,255,.25)" : "var(--line)", transition: "all .3s" }} />)}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "20px 0" }}>
          {cueText ? (
            <div key={cueText} style={{ ...S.big, ...S.fade(0) }}>{cueText}</div>
          ) : scene.topics ? (
            <>
              <div style={{ fontSize: 14, opacity: 0.65, marginBottom: 14 }}>노래를 들으며, 둘 다 대답해요</div>
              {qs.map((q, i) => <div key={i} style={{ ...S.big, fontSize: 24, marginBottom: 18, ...S.fade(i) }}>{q}</div>)}
            </>
          ) : <div style={{ ...S.big, ...S.fade(0) }}>{qs.length ? (run.setup.mode === "couple" ? `${scene.sheet || "질문지"}의 질문을\n한 사람씩 번갈아 읽어요` : `${scene.sheet || "질문지"}의 질문을\n하나씩 읽어드리세요`) : fill(scene.title, run.setup)}</div>}
          {dark && <p style={{ fontSize: 15, opacity: 0.6, marginTop: 16 }}>휴대폰은 내려두고, 서로를 보면서요</p>}
        </div>
      )}
      {qs.length > 0 && !scene.topics && <button style={{ ...S.ghost, border: "none", color: "inherit", opacity: 0.7, fontSize: 14 }} onClick={() => setShowQ(!showQ)}>{showQ ? "질문 닫기" : "기록지가 없다면, 화면으로 질문 보기"}</button>}

      {r.on ? (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontWeight: 700, fontSize: 15 }}>
            <span style={S.dot} /> 녹음 중 · {mmss(limit - r.sec)}
          </div>
          <Bar v={r.sec / limit} dark />
          <button style={{ ...S.btn, marginTop: 16, marginBottom: 0 }} onClick={r.stop}>이야기를 마쳤어요</button>
        </div>
      ) : phase === "saving" ? (
        <p style={{ ...S.p, textAlign: "center" }}>저장하는 중이에요…</p>
      ) : scene.autoStart && phase === "ready" && !err ? (
        <p style={{ fontSize: 14, opacity: 0.6, textAlign: "center", margin: "0 0 8px" }}>곧 녹음이 시작돼요</p>
      ) : (
        <>
          {err && <p style={S.err}>{err}</p>}
          <button style={S.recBtn} onClick={begin}><span style={{ ...S.dot, animation: "none" }} /> {phase === "error" ? "다시 녹음하기" : "녹음 시작"}</button>
          <button style={{ ...S.ghost, border: "none", color: "var(--muted)" }} onClick={onNext}>녹음 없이 넘어가기</button>
        </>
      )}
    </div>
  );
}

function Interview({ scene, run, factor, budget, onNext }: { scene: Scene; run: Run; factor: number; budget: number; onNext: () => void }) {
  const all = scene.vqs || [];
    const list = factor < 0.8 || budget < 15 * 60 ? all.slice(0, 4) : all; // 늦으면 네 질문까지만
  const r = useRec();
  const [qi, setQi] = useState(0);
  const [ready, setReady] = useState(false); // 질문마다 '휴대폰 넘기기' 안내를 먼저 보여준다
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (vid.current && r.stream) vid.current.srcObject = r.stream; }, [r.stream]);

  const { parent: P, kid: K } = run.setup;
  const item = list[qi];
  const q = fill(item.q, run.setup);
  const asker = item.who === "P" ? jo(K, "이") : jo(P, "이");
  const answerer = item.who === "P" ? jo(P, "이") : jo(K, "이");
  const who = `${asker} 묻고 · ${answerer} 답해요`;
  const hold = `휴대폰은 ${asker} 들고, 질문을 소리 내어 읽어주세요`;
  const last = qi === list.length - 1;

  useEffect(() => {
    setReady(false);
    setFacing("environment");
    if (qi > 0) say([`이번엔, ${answerer} 답할 차례예요.`, `휴대폰을, ${asker} 들어주세요.`]);
  }, [qi]);
  const go = () => (last ? onNext() : setQi(qi + 1));
  const n = `interview-${all.indexOf(item) + 1}`;

  async function begin() {
    setErr("");
    try {
      await r.start(true, facing, STUDIO.clipSec, async (blob) => {
        if (!blob) { setErr("영상이 비어 있어요. 다시 찍어주세요"); return; }
        setSaving(true);
        try { await put(run, n, blob); setSaving(false); go(); }
        catch (e: any) { setErr(e.message); setSaving(false); }
     }, (still) => { put(run, `${n}-still`, still).catch(() => {}); });
    } catch { setErr("카메라와 마이크를 쓸 수 있게 허용해주세요"); }
  }

  if (!ready) {
    return (
      <div style={{ minHeight: "70vh", display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>인터뷰 {qi + 1} / {list.length}</div>
        <div key={qi} style={{ ...S.big, textAlign: "center", margin: "18px 0 10px", ...S.fade(0) }}>이번엔<br />{answerer} 답할 차례예요</div>
        <p style={{ ...S.p, ...S.fade(1) }}>{hold}</p>
        <button style={{ ...S.btn, ...S.fade(2) }} onClick={() => { hush(); setReady(true); }}>준비됐어요</button>
      </div>
    );
  }
  return (
    <div>
      <div style={{ position: "relative", borderRadius: 18, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {r.on && <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }} />}
        {/* 프레임: 화면에만 얹는다 (저장되는 영상은 원본) */}
        <div style={{ position: "absolute", inset: 0, padding: 18, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#FBF5EE", background: "linear-gradient(180deg, rgba(0,0,0,.45), transparent 28%, transparent 50%, rgba(0,0,0,.65))" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, letterSpacing: ".08em" }}>
            <span>우리집 레코드 · {shortRecord(run.setup)}</span><span>{qi + 1} / {list.length}</span>
          </div>
          <div>
            <div style={{ display: "inline-block", fontSize: 13, fontWeight: 700, background: "var(--primary)", padding: "4px 10px", borderRadius: 999, marginBottom: 10 }}>{who}</div>
            <div style={{ fontFamily: "var(--pen)", fontSize: 30, lineHeight: 1.4, whiteSpace: "pre-line" }}>{q}</div>
            <div style={{ marginTop: 10, fontSize: 13, opacity: 0.8 }}>{r.on ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={S.dot} /> {mmss(STUDIO.clipSec - r.sec)} · 서두르지 않아도 괜찮아요</span> : "질문을 소리 내어 읽고, 녹화를 시작하세요"}</div>
          </div>
        </div>
      </div>
      {err && <p style={S.err}>{err}</p>}
      {r.on ? <button style={S.btn} onClick={r.stop}>답을 마쳤어요</button>
        : saving ? <p style={{ ...S.p, textAlign: "center" }}>영상을 저장하는 중이에요…</p>
        : (
          <>
            <button style={S.recBtn} onClick={begin}><span style={{ ...S.dot, animation: "none" }} /> 녹화 시작</button>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ ...S.ghost, flex: 1 }} onClick={() => setFacing(facing === "user" ? "environment" : "user")}>{facing === "user" ? "뒤 카메라로" : "셀카 카메라로"}</button>
              <button style={{ ...S.ghost, flex: 1 }} onClick={go}>이 질문 넘기기</button>
            </div>
          </>
        )}
    </div>
  );
}

/* ================= 커플: 서로 몰래 남기는 영상 편지 → 둘이 셀피 → 같이 보기 =================
   휴대폰은 거치대에 세운 채 손으로 넘기지 않는다. 한 사람이 남기는 동안 상대는 입구 쪽(블루존에서 안 보이는 곳)에서 기다린다 */
const CLIPS: Record<string, Blob> = {}; // 같이 보기용 (새로고침하면 사라지고, 그땐 기록 링크에서 본다)

function LetterInterview({ items, run, onNext }: { items: CQ[]; run: Run; onNext: () => void }) {
  const r = useRec();
  const [qi, setQi] = useState(0);
  const [step, setStep] = useState<"away" | "rec" | "call" | "watch">("away");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (vid.current && r.stream) vid.current.srcObject = r.stream; }, [r.stream]);

  const { parent: P, kid: K } = run.setup;
  const item = items[qi];
  const solo = item && item.who !== "both";
  const me = item?.who === "K" ? K : P;
  const you = item?.who === "K" ? P : K;
  const mission = items.slice(0, qi + 1).filter((x) => x.who !== "both").length; // 몇 번째 영상 편지
  const q = item ? item.q.replace(/\{YOU\|([^}]+)\}/g, (_, p) => jo(you, p)).replace(/\{YOU\}/g, you) : "";
  const n = `interview-${qi + 1}`;
  const soloKeys = items.map((x, i) => (x.who !== "both" ? `interview-${i + 1}` : "")).filter(Boolean);
  // 테스트 스위치: 링크 뒤에 &v=together → 자리를 비우지 않고 서로 찍어주기 (같이 보기 없음)
  // 기본: 한 사람이 입구 쪽에서 기다리는 동안 몰래 남기고, 마지막에 같이 보기. 링크 뒤에 &v=together → 나란히 앉아서
  const [together] = useState(() => { try { return new URLSearchParams(location.search).get("v") === "together"; } catch { return false; } });

  useEffect(() => {
    if (step === "away") {
      if (solo && together) say([`이번엔, ${jo(me, "이")} 말할 차례예요.`, `${jo(you, "은")} 옆에서, 끝까지 들어주세요.`]);
      else if (solo) say([`이번엔, ${jo(me, "이")} 남길 차례예요.`, `${jo(you, "은")} 입구 쪽에서, 잠깐만 기다려주세요.`]);
      else say(["이제, 둘이 나란히 앉아주세요.", "마지막 질문은, 함께 대답할 거예요."]);
    }
    if (step === "call") say(["다 남겼어요.", `${jo(you, "을")} 불러주세요.`]);
    if (step === "watch") { quietAmbient(2); say(["서로 몰래 남긴 영상 편지를, 이제 같이 볼게요."]); }
  }, [step, qi]);

  function after() {
    if (solo && !together) setStep("call");
    else if (qi < items.length - 1) { setQi(qi + 1); setStep("away"); }
    else if (together) onNext();
    else setStep("watch");
  }
  function nextItem() {
    if (qi < items.length - 1) { setQi(qi + 1); setStep("away"); }
    else setStep("watch");
  }

  async function begin() {
    setErr("");
    try {
      await r.start(true, "user", STUDIO.clipSec, async (blob) => {
        if (!blob) { setErr("영상이 비어 있어요. 다시 찍어주세요"); return; }
        setSaving(true);
        try { CLIPS[n] = blob; await put(run, n, blob); setSaving(false); after(); }
        catch (e: any) { setErr(e.message); setSaving(false); }
     }, (still) => { put(run, `${n}-still`, still).catch(() => {}); });
    } catch { setErr("카메라와 마이크를 쓸 수 있게 허용해주세요"); }
  }

  if (step === "watch") return <Watch keys={soloKeys} items={items} run={run} onDone={() => { if (musicOn) resumeAmbient(3); onNext(); }} />;

  const center: React.CSSProperties = { minHeight: "70vh", display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" };

  if (step === "away" && solo && together) {
    return (
      <div style={center}>
        <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>영상 편지 {mission} / {soloKeys.length}</div>
        <div key={qi} style={{ ...S.big, textAlign: "center", margin: "18px 0 10px", ...S.fade(0) }}>이번엔<br />{jo(me, "이")} 말할 차례예요</div>
        <p style={{ ...S.p, ...S.fade(1) }}>{jo(me, "은")} 카메라를 보고, {jo(you, "에게")} 말하듯이<br />{jo(you, "은")} 옆에 앉아서 끝까지 들어줘요</p>
        <button style={{ ...S.btn, ...S.fade(2) }} onClick={() => { hush(); setStep("rec"); }}>준비됐어요</button>
      </div>
    );
  }
  if (step === "away") {
    return solo ? (
      <div style={center}>
        <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>영상 편지 {mission} / {soloKeys.length}</div>
        <div key={qi} style={{ ...S.big, textAlign: "center", margin: "18px 0 14px", ...S.fade(0) }}>이번엔<br />{jo(me, "이")} 남길 차례예요</div>
        <div style={{ ...S.card, textAlign: "left", ...S.fade(1) }}>
          <div style={S.label}>{jo(you, "은")}</div>
          <p style={{ ...S.line, margin: 0 }}>입구 쪽에서 잠깐 기다려주세요<br />부르면 돌아와요</p>
        </div>
        <button style={{ ...S.btn, ...S.fade(2) }} onClick={() => { hush(); setStep("rec"); }}>{jo(you, "이")} 자리를 비웠어요</button>
      </div>
    ) : (
      <div style={center}>
        <div style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}>마지막 질문</div>
        <div style={{ ...S.big, textAlign: "center", margin: "18px 0 10px", ...S.fade(0) }}>이번엔<br />둘이 함께 대답해요</div>
        <p style={{ ...S.p, ...S.fade(1) }}>거치대 앞에 나란히 앉아주세요</p>
        <button style={{ ...S.btn, ...S.fade(2) }} onClick={() => { hush(); setStep("rec"); }}>나란히 앉았어요</button>
      </div>
    );
  }

  if (step === "call") {
    return (
      <div style={center}>
        <div style={{ ...S.big, textAlign: "center", margin: "0 0 10px", ...S.fade(0) }}>다 남겼어요</div>
        <p style={{ ...S.p, ...S.fade(1) }}>{jo(you, "을")} 불러주세요<br />무슨 말을 했는지는, 조금만 더 비밀이에요</p>
        <button style={{ ...S.btn, ...S.fade(2) }} onClick={() => { hush(); nextItem(); }}>{jo(you, "이")} 돌아왔어요</button>
      </div>
    );
  }

  return (
    <div>
      <div style={{ position: "relative", borderRadius: 18, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {r.on && <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />}
        <div style={{ position: "absolute", inset: 0, padding: 18, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#FBF5EE", background: "linear-gradient(180deg, rgba(0,0,0,.5), transparent 30%, transparent 42%, rgba(0,0,0,.7))" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, letterSpacing: ".08em" }}>
            <span>우리집 레코드 · {shortRecord(run.setup)}</span><span>{solo ? `${me} → ${you}` : `${P} & ${K}`}</span>
          </div>
          <div>
            {solo && !together && <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 10, lineHeight: 1.6 }}>이 영상은 끝날 때까지 {jo(you, "이")} 볼 수 없어요<br />평소엔 못 했던 말, 오늘은 해도 돼요</div>}
            <div style={{ fontFamily: "var(--serif)", fontSize: 23, lineHeight: 1.5, fontWeight: 600, whiteSpace: "pre-line" }}>{q}</div>
            {item.starters && (
              <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
                {item.starters.map((t) => <span key={t} style={{ fontSize: 14, opacity: 0.85 }}>· {t}</span>)}
              </div>
            )}
            <div style={{ marginTop: 10, fontSize: 13, opacity: 0.8 }}>{r.on ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={S.dot} /> {mmss(STUDIO.clipSec - r.sec)} · 서두르지 않아도 괜찮아요</span> : solo ? `카메라를 보고, ${you}에게 말하듯이` : "둘이 같이 카메라를 보고"}</div>
          </div>
        </div>
      </div>
      {err && <p style={S.err}>{err}</p>}
      {r.on ? <button style={S.btn} onClick={r.stop}>다 말했어요</button>
        : saving ? <p style={{ ...S.p, textAlign: "center" }}>영상을 저장하는 중이에요…</p>
        : (
          <>
            <button style={S.recBtn} onClick={begin}><span style={{ ...S.dot, animation: "none" }} /> 녹화 시작</button>
            <button style={{ ...S.ghost, border: "none", color: "var(--muted)" }} onClick={after}>이 질문 넘기기</button>
          </>
        )}
    </div>
  );
}

function Watch({ keys, items, run, onDone }: { keys: string[]; items: CQ[]; run: Run; onDone: () => void }) {
  const { parent: P, kid: K } = run.setup;
  const list = keys.filter((k) => CLIPS[k]);
  const [i, setI] = useState(0);
  const [ended, setEnded] = useState(false);
  const url = useMemo(() => (list[i] ? URL.createObjectURL(CLIPS[list[i]]) : ""), [i, list.length]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const who = (k: string) => { const it = items[Number(k.split("-")[1]) - 1]; return it?.who === "K" ? `${K} → ${P}` : `${P} → ${K}`; };

  if (!list.length) {
    return (
      <div style={{ minHeight: "60vh", display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <div style={{ ...S.big, textAlign: "center", marginBottom: 10 }}>영상 편지는<br />오늘의 기록에 담겼어요</div>
        <p style={S.p}>마지막에 받는 기록 링크에서 같이 열어보세요</p>
        <button style={S.btn} onClick={onDone}>다음으로</button>
      </div>
    );
  }
  const last = i === list.length - 1;
  return (
    <div style={S.fade(0)}>
      <div style={S.chip}>블루존 · 같이 보기</div>
      <h2 style={S.h2}>서로 몰래 남긴 영상 편지<br />이제 같이 볼까요</h2>
      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--accent)", margin: "4px 0 8px" }}>{who(list[i])}</div>
      <video key={url} src={url} controls autoPlay playsInline onEnded={() => setEnded(true)} onPlay={() => setEnded(false)} style={{ width: "100%", borderRadius: 18, background: "var(--charcoal)", aspectRatio: "3 / 4", objectFit: "cover", marginBottom: 14 }} />
      {last ? <button style={S.btn} onClick={onDone}>다 봤어요</button>
        : <button style={{ ...S.btn, opacity: ended ? 1 : 0.85 }} onClick={() => { setI(i + 1); setEnded(false); }}>다음 영상 편지 보기</button>}
    </div>
  );
}

// 사진첩에서 고른 사진을 기록에 넣는다: 내 사진은 이 휴대폰에서, 상대 사진은 상대 휴대폰으로 QR을 찍어서
async function shrink(f: Blob, max = 1600): Promise<Blob> {
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b || f), "image/jpeg", 0.88));
  } catch { return f; }
}
function AlbumUp({ run, onNext }: { run: Run; onNext: () => void }) {
  const { parent: P, kid: K } = run.setup;
  const [mine, setMine] = useState("");
  const [busy, setBusy] = useState(false);
  const [theirs, setTheirs] = useState(false);
  const [qr, setQr] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    const link = `${location.origin}/couple/up?s=${run.sid}&c=${encodeURIComponent(run.code)}&n=${encodeURIComponent(K)}`;
    import("qrcode").then((Q) => Q.toDataURL(link, { margin: 1, width: 360, color: { dark: "#2E2A27", light: "#FBF7F1" } })).then(setQr).catch(() => {});
    // 상대 휴대폰에서 올라왔는지 확인
    const t = setInterval(async () => {
      try {
        const j = await (await fetch(`/api/studio/${run.sid}`)).json();
        if ((j.files || []).some((f: any) => String(f.name).startsWith("album-2"))) { setTheirs(true); clearInterval(t); }
      } catch {}
    }, 3000);
    return () => clearInterval(t);
  }, []);
  async function pick(f?: File) {
    if (!f) return;
    setBusy(true); setErr("");
    try { const b = await shrink(f); setMine(URL.createObjectURL(b)); await put(run, "album-1", b); }
    catch (e: any) { setErr(e.message); setMine(""); }
    setBusy(false);
  }
  const card: React.CSSProperties = { ...S.card, textAlign: "center", marginBottom: 12 };
  return (
    <div style={S.fade(2)}>
      <div style={card}>
        <div style={S.label}>{jo(P, "이")} 고른 사진 · 이 휴대폰에서</div>
        {mine ? <img src={mine} alt="" style={{ width: "100%", borderRadius: 10, display: "block", marginTop: 8 }} /> : (
          <label style={{ ...S.btn, display: "block", marginTop: 8, cursor: "pointer" }}>
            {busy ? "올리는 중…" : "사진첩에서 고르기"}
            <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
        {mine && busy && <p style={{ ...S.small, marginTop: 8 }}>올리는 중…</p>}
      </div>
      <div style={card}>
        <div style={S.label}>{jo(K, "이")} 고른 사진 · {K}의 휴대폰에서</div>
        {theirs ? <p style={{ ...S.p, textAlign: "center", margin: "10px 0 0", fontWeight: 700 }}>잘 들어왔어요 ✓</p> : (
          <>
            <p style={{ ...S.p, textAlign: "center", margin: "6px 0 10px" }}>{K}의 휴대폰 카메라로 이 QR을 찍어주세요</p>
            {qr && <img src={qr} alt="QR" style={{ width: 180, height: 180, display: "block", margin: "0 auto" }} />}
          </>
        )}
      </div>
      {err && <p style={S.err}>{err}</p>}
      <button style={S.btn} disabled={busy} onClick={onNext}>{mine && theirs ? "다음으로" : "이대로 넘어가기"}</button>
    </div>
  );
}

// 실험: 처음 함께 읽은 약속을 마지막에 다시 듣기
function Replay({ run, onNext }: { run: Run; onNext: () => void }) {
  const blob = CLIPS.promise;
  const [playing, setPlaying] = useState(false);
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ""), [blob]);
  useEffect(() => {
    if (!blob) { onNext(); return; } // 약속 녹음이 없으면 조용히 건너뛴다
    let alive = true;
    const a = new Audio(url);
    (async () => {
      await say(["오늘 이 테이블에서, 처음 함께 읽었던 약속.", "다시 들어볼까요?"]);
      if (!alive) return;
      quietAmbient(2); setPlaying(true);
      a.onended = () => { setPlaying(false); if (musicOn) resumeAmbient(3); setTimeout(() => alive && onNext(), 2500); };
      a.play().catch(() => { setPlaying(false); });
    })();
    return () => { alive = false; a.pause(); URL.revokeObjectURL(url); };
  }, []);
  if (!blob) return null;
  return (
    <div style={{ textAlign: "center", padding: "30px 0", ...S.fade(1) }}>
      <p style={{ ...S.p, textAlign: "center" }}>{playing ? <><span style={S.dot} /> 처음에 함께 읽은 목소리예요</> : "오늘 처음 들어왔을 때의 두 사람"}</p>
      <button style={{ ...S.ghost, border: "none", color: "var(--muted)" }} onClick={() => { hush(); onNext(); }}>다음으로</button>
    </div>
  );
}

// 표지 / 문 앞 첫 장 — 프레임을 얹어 찍고, 프레임까지 합쳐 저장한다
function Cover({ run, door, onNext }: { run: Run; door?: boolean; onNext: () => void }) {
  const sec = 5;
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const vid = useRef<HTMLVideoElement>(null);
  const st = useRef<MediaStream | null>(null);
  const [count, setCount] = useState(0);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const title = door ? `${shortRecord(run.setup)}의 시작` : coverTitle(run.setup);
  const date = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

  async function open() {
    try {
      stopAll(st.current);
      const s = await media({ video: true, facing, hd: true });
      st.current = s;
      if (vid.current) vid.current.srcObject = s;
    } catch { setErr("카메라를 쓸 수 있게 허용해주세요"); }
  }
  useEffect(() => { open(); }, [facing]);
  useEffect(() => () => stopAll(st.current), []);


  function countdown() {
    hush(); unlockSound();
    let n = sec; setCount(n);
    const t = setInterval(() => { n -= 1; setCount(n); if (n <= 0) { clearInterval(t); take(); } }, 1000);
  }
  async function take() {
    const v = vid.current; if (!v || !v.videoWidth) return;
    try { await (document as any).fonts?.load('600 80px "MaruBuri"'); } catch {}
    const W = 1080, H = 1440, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d")!;
    const sc = Math.max(W / v.videoWidth, H / v.videoHeight);
    const dw = v.videoWidth * sc, dh = v.videoHeight * sc;
    g.save(); if (facing === "user") { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore();
    const grad = g.createLinearGradient(0, H * 0.55, 0, H); grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,.65)");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, W, 120);
    g.fillStyle = "#FBF5EE"; g.font = "600 40px Pretendard, sans-serif"; g.textBaseline = "middle";
    g.fillText("우리집 레코드", 56, 62);
    g.textAlign = "right"; g.fillText(seasonLabel(), W - 56, 62);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.font = `600 ${door ? 88 : 104}px "MaruBuri", serif`; g.fillText(title, 56, H - 150);
    g.font = "400 36px Pretendard, sans-serif"; g.fillStyle = "#E2A37A"; g.fillText(`${shortRecord(run.setup)} · ${date} · STUDIO HAP`, 60, H - 80);
    c.toBlob((b) => b && setShot({ blob: b, url: URL.createObjectURL(b) }), "image/jpeg", 0.9);
    alarmSoft();
  }
  async function save() {
    if (!shot) return;
    setBusy(true); setErr("");
    try { await put(run, door ? "door" : "cover", shot.blob); stopAll(st.current); onNext(); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  }

  return (
    <div style={S.fade(2)}>
      {door && !shot && <div style={{ textAlign: "right", margin: "-4px 0 6px" }}><button onClick={onNext} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 13, textDecoration: "underline", cursor: "pointer", padding: 4 }}>사진 없이 시작하기</button></div>}
      <div style={{ position: "relative", borderRadius: 18, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {shot ? <img src={shot.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (
          <>
            <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }} />
            <div style={{ position: "absolute", inset: 0, color: "#FBF5EE", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 18, background: "linear-gradient(180deg, rgba(0,0,0,.35), transparent 20%, transparent 60%, rgba(0,0,0,.55))" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}><span>우리집 레코드</span><span>{seasonLabel()}</span></div>
              <div>
                <div style={{ fontFamily: "var(--serif)", fontSize: door ? 30 : 36, fontWeight: 600 }}>{title}</div>
                <div style={{ fontSize: 13, color: "var(--ochre-hi)", marginTop: 4 }}>{date} · STUDIO HAP</div>
              </div>
            </div>
            {count > 0 && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 120, fontWeight: 700, color: "#fff", textShadow: "0 4px 24px rgba(0,0,0,.4)" }}>{count}</div>}
          </>
        )}
      </div>
      {err && <p style={S.err}>{err}</p>}
      {shot ? (
        <>
          <button style={S.btn} disabled={busy} onClick={save}>{busy ? "저장하는 중…" : door ? "이 사진으로 시작할게요" : "이걸 표지로 할게요"}</button>
          <button style={S.ghost} onClick={() => { setShot(null); setTimeout(open, 50); }}>다시 찍기</button>
        </>
      ) : (
        <>
          <p style={{ fontSize: 17, fontWeight: 700, textAlign: "center", margin: "0 0 12px" }}>{door ? <>문을 배경으로 둘이 나란히 서서<br />버튼을 누르면 5초 뒤에 찍혀요</> : <>휴대폰을 세워두고 버튼을 누르면<br />5초 뒤에 찍혀요</>}</p>
          <button style={S.btn} disabled={count > 0} onClick={countdown}>{count > 0 ? "곧 찍혀요" : `${sec}초 뒤 찍기`}</button>
          <button style={S.ghost} disabled={count > 0} onClick={() => setFacing(facing === "user" ? "environment" : "user")}>{facing === "user" ? "후면 카메라로 바꾸기" : "셀카 카메라로 바꾸기"}</button>
        </>
      )}
    </div>
  );
}

// 후기: 결과를 열기 직전, 감정이 가장 올라와 있을 때 30초
function Review({ run, onNext }: { run: Run; onNext: () => void }) {
  const r = useRec();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Blob | null>(null);
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const { parent: P } = run.setup;

  async function finish(skip: boolean) {
    setBusy(true);
    const minutes = Math.round((Date.now() - run.t0) / 60000);
    try {
      releaseMedia(); // 끝났으니 카메라·마이크를 끈다
      await put(run, "diary", json({ t0: run.t0, end: Date.now(), minutes, log: run.log }));
      if (!skip) {
        if (voice) await put(run, "review-voice", voice);
        await fetch(`/api/studio/${run.sid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "review", stars, text, consent, voice: !!voice }) });
        try { localStorage.setItem("studio-reviewed", run.sid); } catch {}
      }
    } catch {}
    onNext();
  }

  return (
    <div style={S.fade(1)}>
      <div style={S.card}>
        <div style={S.label}>오늘 시간, 어떠셨어요?</div>
        <div style={{ display: "flex", gap: 6, margin: "6px 0 16px" }}>
          {[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setStars(n)} style={{ fontSize: 32, background: "none", border: "none", padding: 0, color: n <= stars ? "var(--primary)" : "var(--line)" }}>★</button>)}
        </div>
        <div style={S.label}>{run.setup.kid}의 한 줄</div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={run.setup.mode === "couple" ? "오늘, 어떤 시간이었어?" : `오늘 ${jo(P, "와")} 어떤 시간이었나요?`} style={{ ...S.input, resize: "none" }} />
        <div style={{ ...S.label, marginTop: 16 }}>{P}의 한마디</div>
        {r.on ? (
          <button style={S.recBtn} onClick={r.stop}><span style={S.dot} /> 듣고 있어요 · 다 했으면 누르기</button>
        ) : voice ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <audio src={URL.createObjectURL(voice)} controls style={{ flex: 1, height: 40 }} />
            <button style={S.mini} onClick={() => setVoice(null)}>다시</button>
          </div>
        ) : (
          <button style={S.recBtn} onClick={() => r.start(false, "user", 20, (b) => setVoice(b)).catch(() => {})}><span style={{ ...S.dot, animation: "none" }} /> "{run.setup.mode === "couple" ? `${jo(P, "아")}, 오늘 어땠어?` : `${P}, 오늘 어떠셨어요?`}" 녹음</button>
        )}
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: "var(--muted)", marginTop: 14, lineHeight: 1.5 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
          후기와 표지 사진을 STUDIO HAP 소개에 써도 괜찮아요
        </label>
      </div>
      <button style={S.btn} disabled={busy || (!stars && !text && !voice)} onClick={() => finish(false)}>{busy ? "기록을 여는 중…" : "남기고 오늘의 기록 열기"}</button>
      <button style={{ ...S.ghost, border: "none", color: "var(--muted)" }} disabled={busy} onClick={() => finish(true)}>건너뛰기</button>
    </div>
  );
}

function Done({ run, onReset }: { run: Run; onReset: () => void }) {
  const url = typeof window !== "undefined" ? `${window.location.origin}/studio/r/${run.sid}` : "";
  const [copied, setCopied] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  useEffect(() => { stopAmbient(6); say(["오늘 함께해주셔서, 고마워요.", "링크를 꼭, 저장해두세요."]); try { setReviewed(localStorage.getItem("studio-reviewed") === run.sid); } catch {} }, []);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: `우리집 레코드 · ${recordName(run.setup)}`, text: `오늘 ${run.setup.mode === "couple" ? "우리 둘이" : jo(run.setup.parent, "와")} 남긴 기록 (${STUDIO.keepHours}시간 동안만 열려요)`, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); }
    } catch {}
  }
  return (
    <div style={S.page}>
      <div style={{ ...S.fade(0), marginTop: 40, textAlign: "center" }}>
        <div style={S.eyebrow}>{seasonLabel()}</div>
        <h1 style={S.h1}>{recordName(run.setup)}이<br />완성됐어요</h1>
        <p style={S.p}>문 앞에서 찍은 첫 장부터 마지막 표지까지<br />한 편의 기록으로 엮어뒀어요.</p>
      </div>
      <div style={{ ...S.card, ...S.fade(1), textAlign: "center", background: "var(--rose-tint)", border: "none" }}>
        <b>{STUDIO.keepHours}시간이 지나면 사라져요</b>
        <p style={{ ...S.small, margin: "6px 0 0", color: "var(--rose-ink)" }}>지금 링크를 나에게 보내두세요</p>
      </div>
      <a href={`/studio/r/${run.sid}`} style={{ ...S.btn, display: "block", textAlign: "center", textDecoration: "none" }}>오늘의 기록 열어보기</a>
      <button style={S.ghost} onClick={share}>{copied ? "링크를 복사했어요" : "링크를 카톡으로 나에게 보내기"}</button>
      {reviewed && STUDIO.naverReview && <a href={STUDIO.naverReview} target="_blank" rel="noreferrer" style={{ ...S.ghost, display: "block", textAlign: "center", textDecoration: "none" }}>네이버에도 후기 남겨주기</a>}
      <button style={{ ...S.ghost, marginTop: 40, fontSize: 13, border: "none", color: "var(--muted)" }} onClick={() => { if (confirm("이 기기에서 처음 화면으로 돌아갈까요? (기록은 링크로 계속 볼 수 있어요)")) onReset(); }}>처음 화면으로</button>
    </div>
  );
}

/* ================= 작은 조각 ================= */
function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} style={{ flex: 1, padding: "16px 0", fontSize: 18, fontWeight: 600, borderRadius: 12, border: `1.5px solid ${on ? "var(--primary)" : "var(--line)"}`, background: on ? "var(--primary)" : "var(--card)", color: on ? "var(--on-primary)" : "var(--ink)" }}>{children}</button>;
}
function Bar({ v, dark }: { v: number; dark?: boolean }) {
  return <div style={{ height: 6, borderRadius: 3, background: dark ? "rgba(255,255,255,.2)" : "var(--line)", marginTop: 14, overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(100, Math.max(0, v * 100))}%`, background: dark ? "var(--ochre-hi)" : "var(--primary)", transition: "width .5s linear" }} /></div>;
}

const S = {
  page: { maxWidth: 480, margin: "0 auto", padding: "16px 20px 60px", minHeight: "100vh" } as React.CSSProperties,
  eyebrow: { fontSize: 12, letterSpacing: ".14em", color: "var(--accent)", fontWeight: 700 } as React.CSSProperties,
  h1: { fontFamily: "var(--serif)", fontSize: 30, lineHeight: 1.4, fontWeight: 600, margin: "12px 0 14px" } as React.CSSProperties,
  h2: { fontFamily: "var(--serif)", fontSize: 26, lineHeight: 1.4, fontWeight: 600, margin: "10px 0 12px" } as React.CSSProperties,
  big: { fontFamily: "var(--big)", fontSize: "var(--big-size)", lineHeight: 1.45, fontWeight: "var(--big-w)" as any, whiteSpace: "pre-line", letterSpacing: "-.01em" } as React.CSSProperties,
  p: { fontSize: 16, lineHeight: 1.75, color: "var(--muted)", margin: "0 0 22px" } as React.CSSProperties,
  line: { fontSize: 17, lineHeight: 1.75, margin: "0 0 2px", color: "var(--ink)", opacity: 0.8 } as React.CSSProperties,
  card: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 14 } as React.CSSProperties,
  label: { fontSize: 14, fontWeight: 700, marginBottom: 8 } as React.CSSProperties,
  row: { display: "flex", gap: 10 } as React.CSSProperties,
  input: { width: "100%", padding: "14px 12px", fontSize: 16, borderRadius: 12, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", fontFamily: "inherit" } as React.CSSProperties,
  chip: { display: "inline-block", alignSelf: "flex-start", fontSize: 13, fontWeight: 700, color: "var(--accent)", background: "var(--ochre-tint)", padding: "5px 12px", borderRadius: 999 } as React.CSSProperties,
  clock: { fontSize: 52, fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: "-.02em" } as React.CSSProperties,
  btn: { width: "100%", padding: "17px 0", fontSize: 17, fontWeight: 700, borderRadius: 14, border: "none", background: "var(--primary)", color: "var(--on-primary)", marginBottom: 10 } as React.CSSProperties,
  recBtn: { width: "100%", padding: "19px 0", fontSize: 18, fontWeight: 700, borderRadius: 14, border: "none", background: "var(--charcoal)", color: "#FBF5EE", marginBottom: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, boxShadow: "0 6px 18px rgba(47,43,40,.25)" } as React.CSSProperties,
  recBox: { background: "var(--charcoal)", color: "#FBF5EE", borderRadius: 16, padding: 18, marginBottom: 10 } as React.CSSProperties,
  ghost: { width: "100%", padding: "14px 0", fontSize: 15, fontWeight: 600, borderRadius: 14, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", marginBottom: 10 } as React.CSSProperties,
  mini: { padding: "8px 12px", fontSize: 14, borderRadius: 10, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)" } as React.CSSProperties,
  small: { fontSize: 13, color: "var(--muted)", textAlign: "center", lineHeight: 1.6 } as React.CSSProperties,
  err: { color: "var(--danger)", fontSize: 14, textAlign: "center", margin: "0 0 10px" } as React.CSSProperties,
  dot: { width: 10, height: 10, borderRadius: 5, background: "#E0574A", display: "inline-block", animation: "studioBlink 1s infinite" } as React.CSSProperties,
  fade: (i: number) => ({ animation: `studioFade .8s ease ${i * 0.7}s both` }) as React.CSSProperties,
};

if (typeof document !== "undefined" && !document.getElementById("studio-kf")) {
  const el = document.createElement("style");
  el.id = "studio-kf";
  el.textContent = "@keyframes studioFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes studioBlink{50%{opacity:.25}}@keyframes studioWave{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}";
  document.head.appendChild(el);
}
