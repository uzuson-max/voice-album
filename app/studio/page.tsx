"use client";
// 스튜디오 합 오프라인 체험 — 입구 QR로 열고, 이 화면이 방 이동·시간·녹음·녹화를 모두 진행한다
import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabaseBrowser";
import { SCENES, STUDIO, fill, type Setup, type Scene } from "@/lib/studio";

const KEY = "studio-run";
type Run = { sid: string; code: string; setup: Setup; idx: number };

/* ---------- 공용 ---------- */
let actx: AudioContext | null = null;
function unlockSound() {
  try { actx = actx || new (window.AudioContext || (window as any).webkitAudioContext)(); actx.resume(); } catch {}
}
function alarm() {
  try { navigator.vibrate?.([300, 150, 300]); } catch {}
  if (!actx) return;
  [0, 0.35, 0.7].forEach((t) => {
    const o = actx!.createOscillator(), g = actx!.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(actx!.destination);
    const at = actx!.currentTime + t;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    o.start(at); o.stop(at + 0.3);
  });
}
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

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

function pickMime(video: boolean) {
  const list = video ? ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"] : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

// 녹음·녹화 훅 (뒤 카메라를 쓸 수 있게 스튜디오용으로 따로 둔다)
function useRec() {
  const [on, setOn] = useState(false);
  const [sec, setSec] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<any>(null);
  const live = useRef<MediaStream | null>(null);
  // 화면을 벗어날 때만 정리 (녹음 중 다시 그려질 때 타이머가 꺼지지 않게)
  useEffect(() => () => { clearInterval(timer.current); live.current?.getTracks().forEach((t) => t.stop()); }, []);

  async function start(video: boolean, facing: "user" | "environment", limit: number, onDone: (b: Blob | null, auto: boolean) => void) {
    const st = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
      ...(video ? { video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 960 } } } : {}),
    });
    live.current = st;
    setStream(st);
    const mime = pickMime(video);
    const r = new MediaRecorder(st, { ...(mime ? { mimeType: mime } : {}), ...(video ? { videoBitsPerSecond: 1_500_000 } : { audioBitsPerSecond: 48_000 }) });
    chunks.current = [];
    let auto = false;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      clearInterval(timer.current);
      const b = new Blob(chunks.current, { type: r.mimeType || mime || (video ? "video/webm" : "audio/webm") });
      st.getTracks().forEach((t) => t.stop());
      setStream(null); setOn(false);
      onDone(b.size ? b : null, auto);
    };
    rec.current = r;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
    if (ios) r.start(); else r.start(1000);
    const t0 = Date.now();
    setSec(0); setOn(true);
    timer.current = setInterval(() => {
      const n = Math.floor((Date.now() - t0) / 1000);
      setSec(n);
      if (n >= limit) { auto = true; stop(); }
    }, 500);
  }
  function stop() { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); }
  return { on, sec, stream, start, stop };
}

/* ---------- 화면 ---------- */
export default function StudioPage() {
  const [run, setRun] = useState<Run | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const v = localStorage.getItem(KEY); if (v) setRun(JSON.parse(v)); } catch {}
    setReady(true);
  }, []);
  function save(r: Run | null) {
    setRun(r);
    try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY); } catch {}
  }
  if (!ready) return <div style={S.page} />;
  if (!run) return <Welcome onStart={save} />;
  if (run.idx >= SCENES.length) return <Done run={run} onReset={() => save(null)} />;
  const scene = SCENES[run.idx];
  const next = () => { window.scrollTo(0, 0); save({ ...run, idx: run.idx + 1 }); };
  return (
    <div style={S.page}>
      <Progress idx={run.idx} />
      <SceneView key={scene.id} scene={scene} run={run} onNext={next} />
    </div>
  );
}

function Welcome({ onStart }: { onStart: (r: Run) => void }) {
  const [parent, setParent] = useState<Setup["parent"] | null>(null);
  const [kid, setKid] = useState<Setup["kid"] | null>(null);
  const [birth, setBirth] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const years = Array.from({ length: 41 }, (_, i) => 1940 + i);

  async function start() {
    if (!parent || !kid) return setErr("누구와 오셨는지 골라주세요");
    unlockSound();
    setBusy(true); setErr("");
    const setup: Setup = { parent, kid, ...(birth ? { birth: Number(birth) } : {}) };
    const r: Run = { sid: crypto.randomUUID(), code: code.trim(), setup, idx: 0 };
    try {
      await put(r, "meta", new Blob([JSON.stringify({ ...setup, at: new Date().toISOString() })], { type: "application/json" }));
      onStart(r);
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }

  return (
    <div style={S.page}>
      <div style={{ ...S.fade(0), marginTop: 28 }}>
        <div style={S.eyebrow}>STUDIO HAP × 우리집 레코드</div>
        <h1 style={S.h1}>오늘, 우리 가족의<br />0호를 만들어요</h1>
        <p style={S.p}>네 곳을 돌며 차를 내려드리고, 얼굴을 그리고,<br />그 시절 노래를 듣고, 서로를 인터뷰해요.<br />약 45분이 걸리고, 이 화면이 안내해드려요.</p>
      </div>

      <div style={{ ...S.card, ...S.fade(1) }}>
        <div style={S.label}>오늘 함께 오신 분은</div>
        <div style={S.row}>{(["엄마", "아빠"] as const).map((v) => <Pick key={v} on={parent === v} onClick={() => setParent(v)}>{v}</Pick>)}</div>
        <div style={{ ...S.label, marginTop: 18 }}>나는</div>
        <div style={S.row}>{(["딸", "아들"] as const).map((v) => <Pick key={v} on={kid === v} onClick={() => setKid(v)}>{v}</Pick>)}</div>
        <div style={{ ...S.label, marginTop: 18 }}>{parent || "부모님"} 태어나신 해 <span style={{ color: "var(--muted)", fontWeight: 400 }}>(몰라도 괜찮아요)</span></div>
        <select value={birth} onChange={(e) => setBirth(e.target.value)} style={S.input}>
          <option value="">선택 안 함</option>
          {years.map((y) => <option key={y} value={y}>{y}년</option>)}
        </select>
        <div style={{ ...S.label, marginTop: 18 }}>입장 코드</div>
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="예약 문자에 있는 코드" style={S.input} />
      </div>

      {err && <p style={S.err}>{err}</p>}
      <button style={S.btn} disabled={busy} onClick={start}>{busy ? "준비하는 중…" : "시작할게요"}</button>
      <p style={S.small}>녹음·영상·사진은 체험이 끝나고 {STUDIO.keepHours}시간 동안만 받을 수 있어요</p>
    </div>
  );
}

function Progress({ idx }: { idx: number }) {
  const rooms = ["테이블", "LP 소파", "책상", "블루존"];
  const cur = SCENES[idx]?.room;
  return (
    <div style={{ display: "flex", gap: 6, margin: "8px 0 22px" }}>
      {rooms.map((r) => {
        const passed = rooms.indexOf(r) < rooms.indexOf(cur || "");
        const on = r === cur;
        return (
          <div key={r} style={{ flex: 1 }}>
            <div style={{ height: 4, borderRadius: 2, background: on || passed ? "var(--primary)" : "var(--line)", opacity: passed ? 0.45 : 1 }} />
            <div style={{ fontSize: 12, marginTop: 6, color: on ? "var(--ink)" : "var(--muted)", fontWeight: on ? 700 : 400 }}>{r}</div>
          </div>
        );
      })}
    </div>
  );
}

function SceneView({ scene, run, onNext }: { scene: Scene; run: Run; onNext: () => void }) {
  const f = (t: string) => fill(t, run.setup);
  return (
    <>
      <div style={S.fade(0)}>
        <div style={S.chip}>{scene.room}</div>
        <h2 style={S.h2}>{f(scene.title)}</h2>
      </div>
      <div style={{ marginBottom: 22 }}>
        {scene.lines.map(f).filter(Boolean).map((l, i) => <p key={i} style={{ ...S.line, ...S.fade(i + 1) }}>{l}</p>)}
      </div>
      {scene.kind === "timer" && <Timer min={scene.min} onNext={onNext} />}
      {scene.kind === "photo" && <Photo run={run} file={scene.file} onNext={onNext} />}
      {scene.kind === "audio" && <Talk run={run} scene={scene} onNext={onNext} />}
      {scene.kind === "video" && <Interview run={run} scene={scene} onNext={onNext} />}
      {scene.kind === "cover" && <Cover run={run} onNext={onNext} />}
    </>
  );
}

function Timer({ min, onNext }: { min: number; onNext: () => void }) {
  const total = min * 60;
  const [left, setLeft] = useState(total);
  useEffect(() => {
    const t0 = Date.now();
    const t = setInterval(() => {
      const l = total - Math.floor((Date.now() - t0) / 1000);
      setLeft(l);
      if (l <= 0) { clearInterval(t); alarm(); }
    }, 500);
    return () => clearInterval(t);
  }, [total]);
  const over = left <= 0;
  return (
    <div style={{ ...S.card, textAlign: "center", ...S.fade(4) }}>
      <div style={{ ...S.clock, color: over ? "var(--primary)" : "var(--ink)" }}>{over ? "시간이 됐어요" : mmss(left)}</div>
      <Bar v={1 - left / total} />
      <button style={{ ...S.btn, marginTop: 20 }} onClick={onNext}>{over ? "다음으로" : "일찍 끝났어요, 다음으로"}</button>
    </div>
  );
}

function Photo({ run, file, onNext }: { run: Run; file: string; onNext: () => void }) {
  const [img, setImg] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const url = img ? URL.createObjectURL(img) : "";
  async function upload() {
    if (!img) return;
    setBusy(true); setErr("");
    try { await put(run, file, img); onNext(); } catch (e: any) { setErr(e.message); setBusy(false); }
  }
  return (
    <div style={S.fade(2)}>
      <label style={{ ...S.card, display: "block", textAlign: "center", cursor: "pointer", padding: img ? 8 : 36 }}>
        {img ? <img src={url} alt="" style={{ width: "100%", borderRadius: 10, display: "block" }} /> : <span style={{ fontSize: 17, fontWeight: 600 }}>사진 찍기</span>}
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setImg(e.target.files?.[0] || null)} />
      </label>
      {err && <p style={S.err}>{err}</p>}
      {img && <button style={S.btn} disabled={busy} onClick={upload}>{busy ? "저장하는 중…" : "이 사진으로 남길게요"}</button>}
      <button style={S.ghost} onClick={onNext}>사진 없이 넘어가기</button>
    </div>
  );
}

function Talk({ run, scene, onNext }: { run: Run; scene: Extract<Scene, { kind: "audio" }>; onNext: () => void }) {
  const r = useRec();
  const [qi, setQi] = useState(0);
  const [phase, setPhase] = useState<"ready" | "saving" | "error">("ready");
  const [err, setErr] = useState("");
  const limit = scene.min * 60;
  const qs = scene.qs.map((q) => fill(q, run.setup));

  async function begin() {
    setErr("");
    try {
      await r.start(false, "user", limit, async (blob, auto) => {
        if (auto) alarm();
        if (!blob) { setErr("녹음이 비어 있어요"); setPhase("error"); return; }
        setPhase("saving");
        try { await put(run, scene.file, blob); onNext(); } catch (e: any) { setErr(e.message); setPhase("error"); }
      });
    } catch { setErr("마이크를 쓸 수 있게 허용해주세요"); }
  }

  return (
    <div style={S.fade(3)}>
      <div style={{ ...S.card, minHeight: 170 }}>
        <div style={S.label}>질문 {qi + 1} / {qs.length}</div>
        <p key={qi} style={{ ...S.q, ...S.fade(0) }}>{qs[qi]}</p>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
          <button style={S.mini} disabled={qi === 0} onClick={() => setQi(qi - 1)}>이전 질문</button>
          <button style={S.mini} disabled={qi === qs.length - 1} onClick={() => setQi(qi + 1)}>다음 질문</button>
        </div>
      </div>
      {r.on ? (
        <div style={{ ...S.card, textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "var(--danger)", fontWeight: 700 }}>
            <span style={S.dot} /> 녹음 중 · {mmss(limit - r.sec)} 남음
          </div>
          <Bar v={r.sec / limit} />
          <button style={{ ...S.btn, marginTop: 18 }} onClick={r.stop}>이야기를 마쳤어요</button>
        </div>
      ) : phase === "saving" ? (
        <p style={{ ...S.p, textAlign: "center" }}>대화를 저장하는 중이에요…</p>
      ) : (
        <>
          {err && <p style={S.err}>{err}</p>}
          <button style={S.btn} onClick={begin}>{phase === "error" ? "다시 녹음하기" : `녹음 시작 · 최대 ${scene.min}분`}</button>
          <button style={S.ghost} onClick={onNext}>녹음 없이 넘어가기</button>
        </>
      )}
    </div>
  );
}

function Interview({ run, scene, onNext }: { run: Run; scene: Extract<Scene, { kind: "video" }>; onNext: () => void }) {
  const r = useRec();
  const [qi, setQi] = useState(0);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (vid.current && r.stream) vid.current.srcObject = r.stream; }, [r.stream]);

  const item = scene.qs[qi];
  const q = fill(item.q, run.setup);
  const who = item.who === "P" ? `${run.setup.parent}가 답해요` : item.who === "K" ? `${run.setup.kid}이 답해요` : "함께 답해요";
  const last = qi === scene.qs.length - 1;
  const go = () => (last ? onNext() : setQi(qi + 1));

  async function begin() {
    setErr("");
    try {
      await r.start(true, facing, STUDIO.clipSec, async (blob) => {
        if (!blob) { setErr("영상이 비어 있어요. 다시 찍어주세요"); return; }
        setSaving(true);
        try { await put(run, `interview-${qi + 1}`, blob); setSaving(false); go(); }
        catch (e: any) { setErr(e.message); setSaving(false); }
      });
    } catch { setErr("카메라와 마이크를 쓸 수 있게 허용해주세요"); }
  }

  return (
    <div style={S.fade(2)}>
      <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {r.on && <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }} />}
        {/* 프레임: 화면에만 얹는다 (저장되는 영상은 원본) */}
        <div style={{ position: "absolute", inset: 0, padding: 18, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#FBF5EE", background: "linear-gradient(180deg, rgba(0,0,0,.45), transparent 30%, transparent 55%, rgba(0,0,0,.6))" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, letterSpacing: ".08em" }}>
            <span>우리집 레코드 · VOL.0</span><span>{qi + 1} / {scene.qs.length}</span>
          </div>
          <div>
            <div style={{ display: "inline-block", fontSize: 13, fontWeight: 700, background: "var(--primary)", padding: "4px 10px", borderRadius: 999, marginBottom: 10 }}>{who}</div>
            <div style={{ fontFamily: "var(--serif)", fontSize: 21, lineHeight: 1.5, fontWeight: 600 }}>{q}</div>
            {r.on && <div style={{ marginTop: 10, fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}><span style={S.dot} /> {mmss(STUDIO.clipSec - r.sec)}</div>}
          </div>
        </div>
      </div>
      {err && <p style={S.err}>{err}</p>}
      {r.on ? (
        <button style={S.btn} onClick={r.stop}>답을 마쳤어요</button>
      ) : saving ? (
        <p style={{ ...S.p, textAlign: "center" }}>영상을 저장하는 중이에요…</p>
      ) : (
        <>
          <button style={S.btn} onClick={begin}>녹화 시작</button>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={{ ...S.ghost, flex: 1 }} onClick={() => setFacing(facing === "user" ? "environment" : "user")}>{facing === "user" ? "뒤 카메라로" : "셀카 카메라로"}</button>
            <button style={{ ...S.ghost, flex: 1 }} onClick={go}>이 질문 넘기기</button>
          </div>
        </>
      )}
    </div>
  );
}

function Cover({ run, onNext }: { run: Run; onNext: () => void }) {
  const vid = useRef<HTMLVideoElement>(null);
  const st = useRef<MediaStream | null>(null);
  const [count, setCount] = useState(0);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const title = `${run.setup.parent}와 ${run.setup.kid}`;
  const date = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

  async function open() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1440 } } });
      st.current = s;
      if (vid.current) vid.current.srcObject = s;
    } catch { setErr("카메라를 쓸 수 있게 허용해주세요"); }
  }
  useEffect(() => { open(); return () => st.current?.getTracks().forEach((t) => t.stop()); }, []);

  function countdown() {
    unlockSound();
    let n = 5; setCount(n);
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
    g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore();
    const grad = g.createLinearGradient(0, H * 0.55, 0, H); grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,.65)");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, W, 120);
    g.fillStyle = "#FBF5EE"; g.font = "600 40px Pretendard, sans-serif"; g.textBaseline = "middle";
    g.fillText("우리집 레코드", 56, 62);
    g.textAlign = "right"; g.fillText("VOL.0", W - 56, 62);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.font = '600 104px "MaruBuri", serif'; g.fillText(title, 56, H - 150);
    g.font = "400 36px Pretendard, sans-serif"; g.fillStyle = "#E2A37A"; g.fillText(`${date} · STUDIO HAP`, 60, H - 80);
    c.toBlob((b) => b && setShot({ blob: b, url: URL.createObjectURL(b) }), "image/jpeg", 0.9);
    alarm();
  }
  async function save() {
    if (!shot) return;
    setBusy(true); setErr("");
    try { await put(run, "cover", shot.blob); st.current?.getTracks().forEach((t) => t.stop()); onNext(); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  }

  return (
    <div style={S.fade(2)}>
      <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "var(--charcoal)", aspectRatio: "3 / 4", marginBottom: 14 }}>
        {shot ? <img src={shot.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (
          <>
            <video ref={vid} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
            <div style={{ position: "absolute", inset: 0, color: "#FBF5EE", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 18, background: "linear-gradient(180deg, rgba(0,0,0,.35), transparent 20%, transparent 60%, rgba(0,0,0,.55))" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}><span>우리집 레코드</span><span>VOL.0</span></div>
              <div>
                <div style={{ fontFamily: "var(--serif)", fontSize: 36, fontWeight: 600 }}>{title}</div>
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
          <button style={S.btn} disabled={busy} onClick={save}>{busy ? "저장하는 중…" : "이걸 표지로 할게요"}</button>
          <button style={S.ghost} onClick={() => { setShot(null); setTimeout(open, 50); }}>다시 찍기</button>
        </>
      ) : (
        <button style={S.btn} disabled={count > 0} onClick={countdown}>{count > 0 ? "곧 찍혀요" : "5초 뒤 찍기"}</button>
      )}
    </div>
  );
}

function Done({ run, onReset }: { run: Run; onReset: () => void }) {
  const url = typeof window !== "undefined" ? `${window.location.origin}/studio/r/${run.sid}` : "";
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "우리집 레코드 0호", text: `오늘 ${run.setup.parent}와 남긴 기록 (${STUDIO.keepHours}시간 동안만 받을 수 있어요)`, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); }
    } catch {}
  }
  return (
    <div style={S.page}>
      <div style={{ ...S.fade(0), marginTop: 40, textAlign: "center" }}>
        <div style={S.eyebrow}>VOL.0 완성</div>
        <h1 style={S.h1}>오늘의 0호가<br />만들어졌어요</h1>
        <p style={S.p}>대화 녹음, 인터뷰 영상, 그림과 편지, 표지까지<br />한곳에 모아뒀어요.</p>
      </div>
      <div style={{ ...S.card, ...S.fade(1), textAlign: "center", background: "var(--rose-tint)", border: "none" }}>
        <b>{STUDIO.keepHours}시간이 지나면 사라져요</b>
        <p style={{ ...S.small, margin: "6px 0 0", color: "var(--rose-ink)" }}>지금 링크를 나에게 보내두고, 오늘 안에 내려받아 주세요</p>
      </div>
      <a href={`/studio/r/${run.sid}`} style={{ ...S.btn, display: "block", textAlign: "center", textDecoration: "none" }}>0호 보러 가기</a>
      <button style={S.ghost} onClick={share}>{copied ? "링크를 복사했어요" : "링크를 카톡으로 나에게 보내기"}</button>
      <button style={{ ...S.ghost, marginTop: 40, fontSize: 13 }} onClick={() => { if (confirm("이 기기에서 처음 화면으로 돌아갈까요? (저장된 기록은 링크로 계속 볼 수 있어요)")) onReset(); }}>처음 화면으로</button>
    </div>
  );
}

/* ---------- 작은 조각 ---------- */
function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} style={{ flex: 1, padding: "16px 0", fontSize: 18, fontWeight: 600, borderRadius: 12, border: `1.5px solid ${on ? "var(--primary)" : "var(--line)"}`, background: on ? "var(--primary)" : "var(--card)", color: on ? "var(--on-primary)" : "var(--ink)" }}>{children}</button>;
}
function Bar({ v }: { v: number }) {
  return <div style={{ height: 6, borderRadius: 3, background: "var(--line)", marginTop: 14, overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(100, Math.max(0, v * 100))}%`, background: "var(--primary)", transition: "width .5s linear" }} /></div>;
}

const S = {
  page: { maxWidth: 480, margin: "0 auto", padding: "20px 20px 60px", minHeight: "100vh" } as React.CSSProperties,
  eyebrow: { fontSize: 12, letterSpacing: ".14em", color: "var(--accent)", fontWeight: 700 } as React.CSSProperties,
  h1: { fontFamily: "var(--serif)", fontSize: 30, lineHeight: 1.4, fontWeight: 600, margin: "12px 0 14px" } as React.CSSProperties,
  h2: { fontFamily: "var(--serif)", fontSize: 26, lineHeight: 1.4, fontWeight: 600, margin: "10px 0 14px" } as React.CSSProperties,
  p: { fontSize: 16, lineHeight: 1.75, color: "var(--muted)", margin: "0 0 22px" } as React.CSSProperties,
  line: { fontSize: 17, lineHeight: 1.7, margin: "0 0 2px" } as React.CSSProperties,
  q: { fontFamily: "var(--serif)", fontSize: 21, lineHeight: 1.6, fontWeight: 600, margin: "10px 0 0" } as React.CSSProperties,
  card: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginBottom: 14 } as React.CSSProperties,
  label: { fontSize: 14, fontWeight: 700, marginBottom: 8 } as React.CSSProperties,
  row: { display: "flex", gap: 10 } as React.CSSProperties,
  input: { width: "100%", padding: "14px 12px", fontSize: 16, borderRadius: 12, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)" } as React.CSSProperties,
  chip: { display: "inline-block", fontSize: 13, fontWeight: 700, color: "var(--accent)", background: "var(--ochre-tint)", padding: "5px 12px", borderRadius: 999 } as React.CSSProperties,
  clock: { fontSize: 56, fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: "-.02em" } as React.CSSProperties,
  btn: { width: "100%", padding: "17px 0", fontSize: 17, fontWeight: 700, borderRadius: 14, border: "none", background: "var(--primary)", color: "var(--on-primary)", marginBottom: 10 } as React.CSSProperties,
  ghost: { width: "100%", padding: "14px 0", fontSize: 15, fontWeight: 600, borderRadius: 14, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", marginBottom: 10 } as React.CSSProperties,
  mini: { padding: "8px 12px", fontSize: 14, borderRadius: 10, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)" } as React.CSSProperties,
  small: { fontSize: 13, color: "var(--muted)", textAlign: "center", lineHeight: 1.6 } as React.CSSProperties,
  err: { color: "var(--danger)", fontSize: 14, textAlign: "center", margin: "0 0 10px" } as React.CSSProperties,
  dot: { width: 9, height: 9, borderRadius: 5, background: "var(--danger)", display: "inline-block", animation: "studioBlink 1s infinite" } as React.CSSProperties,
  fade: (i: number) => ({ animation: `studioFade .7s ease ${i * 0.9}s both` }) as React.CSSProperties,
};

if (typeof document !== "undefined" && !document.getElementById("studio-kf")) {
  const el = document.createElement("style");
  el.id = "studio-kf";
  el.textContent = "@keyframes studioFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes studioBlink{50%{opacity:.25}}";
  document.head.appendChild(el);
}
