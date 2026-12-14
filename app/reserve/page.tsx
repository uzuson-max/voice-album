'use client';
// /reserve — 1기 예약 신청 (로그인 없이). 인스타 프로필 링크·광고는 여기로 보낸다.
// 원칙: 결과(남는 것)는 보여주고, 질문 원문·빌드업·분기 같은 레시피는 보여주지 않는다.
// 숫자는 아래 RESERVE 와 lib/brand.ts 의 PRICE 만 바꾸면 된다.

import { useEffect, useState } from 'react';
import { PRICE } from '@/lib/brand';
import BizFooter from '@/components/BizFooter';

const RESERVE = {
  cohort: '1기',
  seats: 10,            // 1기 가족 수
  deposit: '3만 원',     // 예약금 (본 결제 때 빠짐)
  start: '2027년 1월',   // 1기 시작 시기
};

const MOMENTS = [
  { img: '/sample/kimchi.jpg', who: '엄마', title: '김치 담그는 날', use: '나중에 혼자 담가볼 때, 손 순서를 다시 보려고 여는 영상' },
  { img: '/sample/lullaby.jpg', who: '엄마', title: '자장가를 부르는 회차', use: '마음이 안 좋은 날, 이어폰으로 다시 듣는 목소리' },
  { img: '/sample/bike.jpg', who: '아빠', title: '자전거를 고치면서', use: '어릴 때 든든했던 그 손을 다시 보는 1분' },
];

const C = {
  bg: 'var(--bg)', paper: 'var(--offwhite)', ink: 'var(--charcoal)', sub: 'var(--text-muted)',
  ochre: 'var(--ochre)', ochreInk: 'var(--ochre-ink)', tint: 'var(--ochre-tint)', line: 'var(--border)',
};

type Pick = 'mom' | 'dad' | '';
type Kid = 'son' | 'daughter' | '';

export default function Reserve() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [parent, setParent] = useState<Pick>('');
  const [child, setChild] = useState<Kid>('');
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);
  const [utm, setUtm] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'already'>('idle');
  const [err, setErr] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setUtm([q.get('utm_source'), q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).join('/') || q.get('from') || '');
  }, []);

  const submit = async () => {
    setErr('');
    setState('sending');
    try {
      const r = await fetch('/api/reserve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, phone, parent, child, note, agree, utm }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || '잠시 후 다시 시도해주세요'); setState('idle'); return; }
      setState(j.already ? 'already' : 'done');
      document.getElementById('form')?.scrollIntoView({ behavior: 'smooth' });
    } catch {
      setErr('잠시 후 다시 시도해주세요');
      setState('idle');
    }
  };

  const ready = name.trim() && phone.replace(/\D/g, '').length >= 10 && parent && agree && state === 'idle';

  return (
    <main style={{ background: C.bg, color: C.ink, minHeight: '100dvh' }}>
      <style dangerouslySetInnerHTML={{ __html: `
        .rv { max-width: 480px; margin: 0 auto; padding: 0 22px; }
        .rv h2 { font-family: "MaruBuri","Noto Serif KR",serif; font-weight: 600; font-size: 23px; line-height: 1.45; margin: 0 0 16px; letter-spacing: -0.01em; }
        .rv p { margin: 0; }
        .rv .eyebrow { font-size: 13px; font-weight: 700; color: ${C.ochreInk}; letter-spacing: .04em; margin-bottom: 10px; }
        .rv .sec { padding: 56px 0 8px; }
        .rv .body { font-size: 16px; line-height: 1.8; color: ${C.ink}; }
        .rv .sub { font-size: 14px; line-height: 1.7; color: ${C.sub}; }
        .rv .card { background: ${C.paper}; border: 1px solid ${C.line}; border-radius: 18px; padding: 20px; }
        .rv .chip { display:inline-block; font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 999px; background: ${C.ink}; color: ${C.paper}; }
        .rv .pick { flex:1; min-height: 54px; border-radius: 14px; border: 1.5px solid ${C.line}; background: ${C.paper}; font-size: 16px; font-weight: 600; }
        .rv .pick.on { border-color: ${C.ink}; background: ${C.ink}; color: ${C.paper}; }
        .rv input[type=text], .rv input[type=tel], .rv textarea { width: 100%; border: 1.5px solid ${C.line}; background: ${C.paper}; border-radius: 14px; padding: 15px 16px; font-size: 16px; outline: none; }
        .rv input:focus, .rv textarea:focus { border-color: ${C.ink}; }
        .rv label.f { display:block; font-size: 14px; font-weight: 700; margin: 18px 0 8px; }
        .rv .go { width: 100%; min-height: 60px; border: none; border-radius: 999px; background: ${C.ochre}; color: #fff; font-size: 17px; font-weight: 700; }
        .rv .go:disabled { opacity: .4; }
        .rv .step { display:flex; gap: 14px; padding: 16px 0; border-top: 1px solid ${C.line}; }
        .rv .step:first-child { border-top: none; }
        .rv .num { flex: none; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid ${C.ink}; display:grid; place-items:center; font-size: 14px; font-weight: 700; }
        .rv .promise li { margin: 0 0 10px; }
      ` }} />

      {/* 1. 첫 화면 */}
      <section style={{ background: C.ink, color: C.paper }}>
        <div className="rv" style={{ padding: '72px 22px 56px' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--ochre-hi)', letterSpacing: '.04em' }}>우리집 레코드 · {RESERVE.cohort} 예약</p>
          <h1 style={{ fontFamily: '"MaruBuri","Noto Serif KR",serif', fontWeight: 600, fontSize: 31, lineHeight: 1.45, margin: '20px 0 0' }}>
            엄마에 대해<br />아는 게 너무 없더라고요
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.85, marginTop: 22, color: '#D9D1C6' }}>
            목소리를 녹음해둘걸,<br />그 생각을 너무 늦게 했어요<br /><br />
            그래서 부모님의 그 시절을 묻고,<br />말씀하시는 모습 그대로 남기는 걸 만들었어요
          </p>
          <a href="#form" className="go" style={{ display: 'grid', placeItems: 'center', marginTop: 36, textDecoration: 'none' }}>
            {RESERVE.cohort} {RESERVE.seats}가족 예약하기
          </a>
          <p style={{ fontSize: 13, color: '#A79E93', marginTop: 12, textAlign: 'center' }}>예약금 {RESERVE.deposit} · 시작 전에는 언제든 전액 환불</p>
        </div>
      </section>

      <div className="rv">
        {/* 2. 진행 */}
        <section className="sec">
          <p className="eyebrow">이렇게 진행돼요</p>
          <h2>부모님은 문자 링크 하나만 여시면 돼요</h2>
          <div>
            {[
              ['일주일에 한 번, 질문이 문자로 가요', '앱 설치도 로그인도 없어요. 진행자가 질문을 읽어드리고, 끝나면 바로 녹음이 시작돼요'],
              ['말씀하시고, 짧은 영상 한 컷', '인터뷰처럼 앉아서가 아니라, 김치 담그다가 TV 보다가 하시는 모습 그대로 담겨요'],
              ['다음 날, 우리집 신문 한 편', '말씀하신 그대로를 짧은 글로 엮어 자녀와 부모님께 같이 보내드려요. 지어내지 않아요'],
              ['12번이 모이면 잡지 한 권', '매번 찍은 사진이 표지가 되고, QR을 찍으면 그날 목소리와 영상이 다시 나와요. 상자에 담아 집으로 보내드려요'],
            ].map(([t, d], i) => (
              <div className="step" key={i}>
                <span className="num">{i + 1}</span>
                <div><p style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.5 }}>{t}</p><p className="sub" style={{ marginTop: 4 }}>{d}</p></div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. 남는 것 — 결과만 보여준다 */}
        <section className="sec">
          <p className="eyebrow">글로만 남지 않아요</p>
          <h2>나중에 내가 꺼내 보게 될 것들</h2>
          <div style={{ display: 'grid', gap: 18 }}>
            {MOMENTS.map((m) => (
              <div key={m.title} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#ccc' }}>
                  <img src={m.img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <span style={{ position: 'absolute', left: 14, bottom: 14, width: 46, height: 46, borderRadius: '50%', background: 'rgba(255,255,255,.92)', display: 'grid', placeItems: 'center' }}>
                    <span style={{ width: 0, height: 0, borderLeft: '13px solid #2F2B28', borderTop: '8px solid transparent', borderBottom: '8px solid transparent', marginLeft: 4 }} />
                  </span>
                  <span className="chip" style={{ position: 'absolute', right: 12, top: 12 }}>예시</span>
                </div>
                <div style={{ padding: '16px 18px 18px' }}>
                  <p className="sub" style={{ fontSize: 13 }}>{m.who}</p>
                  <p style={{ fontWeight: 700, fontSize: 17, marginTop: 2 }}>{m.title}</p>
                  <p className="body" style={{ marginTop: 6, fontSize: 15 }}>{m.use}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="sub" style={{ marginTop: 12, fontSize: 12 }}>사진은 화면 설명을 위한 예시 이미지예요</p>
        </section>

        {/* 4. 질문 — 레시피는 숨기고 원칙만 */}
        <section className="sec">
          <p className="eyebrow">질문이 달라요</p>
          <h2>&ldquo;자주 가던 맛집은요?&rdquo;<br />같은 질문은 보내지 않아요</h2>
          <p className="body">
            스무 살 봄, 첫 월급날 저녁처럼 한 순간을 딱 짚어서 그 시절로 천천히 데려가요.
            엄마인지 아빠인지, 신청한 사람이 아들인지 딸인지에 따라 질문이 처음부터 달라요.
          </p>
          <p className="sub" style={{ marginTop: 12 }}>어떤 질문이 가는지는 부모님께 처음 도착하는 날 함께 보시게 돼요</p>
        </section>

        {/* 5. 가격 */}
        <section className="sec">
          <p className="eyebrow">가격</p>
          <div className="card">
            <p style={{ fontFamily: '"MaruBuri","Noto Serif KR",serif', fontSize: 30, fontWeight: 600 }}>{PRICE.label}</p>
            <p className="sub" style={{ marginTop: 6 }}>{PRICE.note}</p>
            <div style={{ borderTop: `1px solid ${C.line}`, margin: '18px 0 0', paddingTop: 16 }}>
              <p className="body" style={{ fontSize: 15 }}>
                {RESERVE.cohort}는 <b>{RESERVE.seats}가족</b>만 받아요. {RESERVE.start}에 시작해요<br />
                예약금 <b>{RESERVE.deposit}</b>은 본 결제 때 빠져요
              </p>
            </div>
          </div>
        </section>

        {/* 6. 약속 */}
        <section className="sec">
          <p className="eyebrow">먼저 약속드릴게요</p>
          <ul className="body promise" style={{ paddingLeft: 18, margin: 0, fontSize: 15 }}>
            <li>예약금은 시작 전이면 이유를 묻지 않고 전액 돌려드려요</li>
            <li>부모님이 첫 링크에서 원하지 않으시면, 연락처를 지우고 전액 환불해요</li>
            <li>두 번째 이야기까지는 전액 환불, 그 뒤로는 남은 회차만큼 돌려드려요</li>
            <li>입원·명절처럼 어려운 때엔 쉬어갈 수 있어요</li>
            <li>잡지는 인쇄 전에 표지와 내지를 먼저 보여드려요</li>
          </ul>
          <a href="/refund" className="sub" style={{ display: 'inline-block', marginTop: 6, textDecoration: 'underline' }}>환불 정책 자세히</a>
        </section>

        {/* 7. 신청 */}
        <section className="sec" id="form" style={{ paddingBottom: 40 }}>
          <p className="eyebrow">{RESERVE.cohort} 예약</p>
          {state === 'done' || state === 'already' ? (
            <div className="card" style={{ textAlign: 'center', padding: '34px 20px' }}>
              <h2 style={{ marginBottom: 10 }}>{state === 'done' ? '예약 신청 받았어요' : '이미 신청해 주셨어요'}</h2>
              <p className="body" style={{ fontSize: 15 }}>
                하루 안에 만드는 사람이 직접 문자 드릴게요<br />예약금 안내와 시작 날짜를 같이 알려드려요
              </p>
              <a href="/s/demo" className="sub" style={{ display: 'inline-block', marginTop: 18, textDecoration: 'underline' }}>
                부모님이 받는 화면 미리 보기
              </a>
            </div>
          ) : (
            <div>
              <h2>누구의 이야기를 남기고 싶으세요</h2>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className={`pick ${parent === 'mom' ? 'on' : ''}`} onClick={() => setParent('mom')}>엄마</button>
                <button className={`pick ${parent === 'dad' ? 'on' : ''}`} onClick={() => setParent('dad')}>아빠</button>
              </div>
              <label className="f">저는</label>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className={`pick ${child === 'son' ? 'on' : ''}`} onClick={() => setChild('son')}>아들이에요</button>
                <button className={`pick ${child === 'daughter' ? 'on' : ''}`} onClick={() => setChild('daughter')}>딸이에요</button>
              </div>
              <label className="f" htmlFor="rv-name">이름</label>
              <input id="rv-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="신청하시는 분" autoComplete="name" />
              <label className="f" htmlFor="rv-phone">휴대폰</label>
              <input id="rv-phone" type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" autoComplete="tel" />
              <label className="f" htmlFor="rv-note">하고 싶은 말 <span className="sub" style={{ fontWeight: 400 }}>(선택)</span></label>
              <textarea id="rv-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="왜 남기고 싶은지 한 줄이면 충분해요" />
              <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 18, fontSize: 14, lineHeight: 1.6 }}>
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1 }} />
                <span className="sub">예약 안내 문자를 위해 이름과 휴대폰 번호를 받아요. {RESERVE.cohort}이 끝나면 지우고, 광고 문자는 보내지 않아요. <a href="/privacy" style={{ textDecoration: 'underline' }}>개인정보 처리방침</a></span>
              </label>
              {err && <p style={{ color: 'var(--rose-ink)', fontSize: 14, marginTop: 14 }}>{err}</p>}
              <button className="go" style={{ marginTop: 22 }} disabled={!ready} onClick={submit}>
                {state === 'sending' ? '보내는 중' : '예약 신청하기'}
              </button>
              <p className="sub" style={{ textAlign: 'center', marginTop: 10, fontSize: 13 }}>지금은 결제하지 않아요. 문자로 안내받은 뒤 정하시면 돼요</p>
            </div>
          )}
        </section>
      </div>
      <BizFooter />
    </main>
  );
}
