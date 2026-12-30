// 스튜디오 합 오프라인 체험 — 우리집 레코드 "우리 가족의 첫 번째 기록 · 2026 겨울"
// 올 때마다 두 번째·세 번째 기록이 되고, 부제는 방문한 계절(봄·여름·가을·겨울)
// {P} = 엄마/아빠, {K} = 딸/아들  (조사 주의: "{K}이", "{K}과", "{K}을", "{P}가", "{P}와")
//
// 감정 곡선: 열기(안전) → 손으로·바라보기(풀림) → 회상(몰입) → 교환(고조) → 정점(편지를 마주 보고 읽기) → 해소(표지)
// 진행자 원칙: 장소 이동과 할 일만 짧게 말 거는 톤으로. 활동 중엔 침묵, 배경음만.

// family: parent=엄마/아빠, kid=딸/아들 · couple: parent=신청한 사람 이름, kid=상대 이름
export type Mode = "family" | "couple";
export type Setup = { mode?: Mode; parent: string; kid: string; birth?: number; visit?: number };
export type VQ = { who: "P" | "K"; q: string }; // who = 답하는 사람 (묻는 사람이 휴대폰을 들고 읽는다)
// 커플 영상 편지: who = 남기는 사람(P·K는 혼자, 상대는 입구 쪽에서 기다림 / both = 둘이 셀피)
// {YOU} = 상대 이름, {YOU|는}처럼 조사도 쓸 수 있다
export type CQ = { who: "P" | "K" | "both"; q: string; starters?: string[] };
export type Room = "테이블" | "LP 소파" | "블루존" | "책상" | "마무리";

export type Scene = {
  id: string;
  room: Room;
  kind: "door" | "intro" | "timer" | "photo" | "audio" | "video" | "cover" | "review" | "replay" | "album";
  title: string;
  lines: string[];
  say?: string[];      // 장면이 열릴 때 진행자 (문장마다 쉬고 읽는다)
  doSay?: string[];    // 활동(녹음·타이머)을 시작할 때 진행자
  photo?: string;      // /public/studio/ 공간 사진
  plan: number;        // 계획 시간(초)
  fixed?: boolean;     // 시간 조절에서 빼는 장면 (1분 바라보기 등)
  doing?: string;      // 활동 중 화면 한 줄
  after?: string;      // 시간이 됐을 때 화면 문장
  afterSay?: string[]; // 시간이 됐을 때 진행자
  art?: "gaze" | "draw";
  sheet?: string;      // "기록지" / "질문지 위" 등
  file?: string;
  cam?: "user" | "environment"; // 사진 장면의 카메라
  qs?: string[];
  vqs?: VQ[];
  cqs?: CQ[];
  topics?: boolean;
  autoStart?: boolean; // 안내 목소리가 끝나면 버튼 없이 활동 시작
  moveLabel?: string;  // 이동 장면의 바로 시작 버튼 문구 (기본: 도착했어요)
  moveSec?: number;    // 장소를 옮기는 장면: 안내 후 이만큼 기다렸다가 자동 시작 (도착했어요로 바로 시작 가능)
  autoNext?: boolean;  // 시간이 되면 버튼 없이 다음 장면으로
  doneLabel?: string;  // 활동 중 버튼 문구 (기본: 다 했어요)
  cues?: { at: number; say: string; text: string }[]; // 활동 중 at초에 한 마디씩 이어서 안내    // 질문을 한 화면에 다 보여주고 둘 다 대답 (서로의 노래)          // 커플 영상 편지 (있으면 몰래 남기기 → 셀피 → 같이 보기 흐름)
  music?: "off";
  cut?: boolean;
};

// 몇 번째 기록 · 어느 계절
const ORD = ["첫 번째", "두 번째", "세 번째", "네 번째", "다섯 번째"];
export const ordinal = (n = 1) => ORD[Math.min(ORD.length, Math.max(1, n)) - 1];
const SEASONS = ["겨울", "겨울", "봄", "봄", "봄", "여름", "여름", "여름", "가을", "가을", "가을", "겨울"];
export const season = (d = new Date()) => SEASONS[d.getMonth()];
export const seasonLabel = (d = new Date()) => `${d.getFullYear()} ${season(d)}`;
export const nextSeason = (d = new Date()) => ({ 겨울: "봄", 봄: "여름", 여름: "가을", 가을: "겨울" } as Record<string, string>)[season(d)];
export const recordName = (s: Setup) => `${s.mode === "couple" ? "우리 둘의" : "우리 가족의"} ${ordinal(s.visit)} 기록`;
export const shortRecord = (s: Setup) => `${ordinal(s.visit)} 기록`;
export const coverTitle = (s: Setup) => (s.mode === "couple" ? `${s.parent} & ${s.kid}` : `${jo(s.parent, "와")} ${s.kid}`);

// 조사: 받침 있으면 이/과/을/은/이랑, 없으면 가/와/를/는/랑
const PAIRS: Record<string, [string, string]> = { 이: ["이", "가"], 가: ["이", "가"], 과: ["과", "와"], 와: ["과", "와"], 을: ["을", "를"], 를: ["을", "를"], 은: ["은", "는"], 는: ["은", "는"], 이랑: ["이랑", "랑"], 랑: ["이랑", "랑"], 아: ["아", "야"], 야: ["아", "야"] };
export function jo(w: string, p: string) {
  const c = w.charCodeAt(w.length - 1);
  const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false;
  const pair = PAIRS[p];
  return w + (pair ? pair[has ? 0 : 1] : p);
}

export const STUDIO = {
  price: "10만 원",
  keepHours: 72,    // 결과 페이지 보관 (지나면 사진·녹음·영상은 지우고 기록 json만 남긴다)
  totalMin: 60,     // 이 안에 반드시 끝난다
  clipSec: 150,     // 인터뷰 한 질문당 최대 2분 30초
  sub: "월 15,900원",
  naverReview: "",  // HAP 네이버플레이스 리뷰 쓰기 주소 — 넣으면 후기 뒤에 버튼이 생긴다
};

export const PROMISES = ["어떤 대답이든 괜찮아요", "말이 끝날 때까지 기다려주기", "아껴둔 말, 오늘은 꺼내도 돼요"];
export const PROMISES_COUPLE = ["오늘만큼은 서로에게만 집중하기", "조금 쑥스러워도, 서로에게 솔직하게 이야기하기", "아껴둔 말과 마음, 오늘은 다 꺼내기"];

export const QUESTIONS = {
  talk: [
    "{P}가 지금 제 나이였을 때\n하루는 어떻게 시작됐어요?",
    "그때 {P}를\n제일 바쁘게 만든 건\n뭐였어요?",
    "그 시절 {P}가\n혼자 꿈꾸던 건 뭐였어요?",
    "그 꿈은 이뤘어요?\n아니면 지금 어디쯤 있어요?",
  ],
  lp: [
    "이 노래를 처음 들었을 때\n{P}는 몇 살이었고\n어디에 있었어요?",
    "그 시절 친구들은\n{P}를 어떤 사람이라고 했어요?",
    "그때의 {P}에게\n지금의 {P}가\n한마디 해준다면요?",
  ],
  // 묻는 사람의 말투 그대로 — 휴대폰을 든 사람이 소리 내어 읽는다
  interview: [
    { who: "K", q: "{P}랑 있었던 일 중에\n제일 처음 기억나는 장면은\n뭐야?" },
    { who: "P", q: "{P}, 나 태어났을 때\n제일 처음 무슨 생각 들었어?" },
    { who: "K", q: "{P}가 해준 것 중에\n지금도 기억에 남는 거\n하나만 말해줄래?" },
    { who: "P", q: "{P}, 살면서\n제일 빛나던 때는 언제였어?\n나 태어나기 전이어도 괜찮아" },
    { who: "K", q: "어른이 되고 나서\n{P} 생각이 제일 많이 났던 때는\n언제야?" },
    { who: "P", q: "{P}가 나한테\n꼭 해주고 싶었던 말이\n있어?" },
  ] as VQ[],
};

export const SCENES: Scene[] = [
  {
    id: "door", room: "테이블", kind: "door", plan: 60, cam: "user", file: "door",
    title: "문 앞에서 한 장",
    lines: ["들어오신 문을 배경으로", "둘이 함께 한 장 남기고 시작해요"],
  },
  {
    id: "intro", room: "테이블", kind: "intro", plan: 60,
    title: "어서 오세요", lines: PROMISES,
    say: ["어서 오세요.", "오늘은, {K}과 {P}의 {ORD} 기록이에요.", "시작하기 전에, 세 가지만 약속해요."],
  },
  {
    id: "open", room: "테이블", kind: "timer", plan: 150, photo: "table.jpg", sheet: "기록지",
    title: "우드 테이블로 이동해요",
    lines: ["입구의 기록지와 질문지를 챙겨 나란히 앉아요", "기록지 맨 위 칸에 한 줄을 적어요", "예) 지금 나에게 엄마는 '든든한 버팀목' 같은 사람"],
    say: ["이제, 우드 테이블로 이동할게요.", "기록지 맨 위 칸에, 지금 나에게 서로는 어떤 사람인지, 한 줄만 적어주세요.", "다 쓰면, 아직 보여주지 마세요."],
    doing: "지금 나에게\n서로는 어떤 사람인가요",
    after: "다 썼다면\n기록지를 덮어두세요",
  },
  {
    id: "tea", room: "테이블", kind: "timer", plan: 120, fixed: true,
    title: "차를 골라요",
    lines: ["{K}이 {P}께 드릴 차를 하나 골라요", "포트에 물을 올려주세요", "물은 뜨거우니 조심하세요"],
    say: ["{K}이, {P}께 드릴 차를 하나 골라주세요.", "포트에 물을 올리고, 자리로 돌아와 앉아주세요."],
    doing: "물이 끓는 동안\n자리에 앉아주세요",
    after: "자리에 앉았다면\n다음으로",
  },
  {
    id: "gaze", room: "테이블", kind: "timer", plan: 60, fixed: true, art: "gaze",
    title: "1분만 서로를 바라봐요",
    lines: ["말없이, 서로의 눈을 1분만", "웃음이 나도 괜찮아요"],
    say: ["이제, 서로의 눈을 1분만 바라볼게요.", "웃음이 나도, 괜찮아요."],
    doing: "말없이\n서로의 눈을 바라보는 1분",
    after: "어떠셨어요?",
    afterSay: ["어떠셨어요?", "이제, 방금 바라본 얼굴을 그려볼 거예요."],
  },
  {
    id: "draw", room: "테이블", kind: "timer", plan: 360, art: "draw", sheet: "기록지",
    title: "서로의 얼굴을 그려요",
    lines: ["기록지 가운데 칸에 서로의 얼굴을 그려요", "평소엔 자세히 보지 못했던", "눈가의 주름, 작은 점까지 지그시 바라보면서"],
    doSay: ["평소엔 자세히 보지 못했던, 눈가의 주름, 작은 점까지.", "천천히 바라보면서, 그려보세요."],
    doing: "눈가의 주름, 작은 점까지\n천천히 바라보며 그리기",
    after: "차를 따라드리고\n그림을 바꿔 보세요",
    afterSay: ["차를 따라드리고, 그림을 바꿔 볼까요?", "그림에서 제일 닮은 곳을, 하나씩 말해보세요."],
  },
  {
    id: "hands", room: "테이블", kind: "photo", plan: 60, file: "hands", cam: "environment",
    title: "찻잔을 감싼 두 손",
    lines: ["따뜻한 찻잔을 감싼 {P}의 두 손을", "{K}이 한 장 찍어주세요"],
    say: ["{P}, 찻잔을 두 손으로 잡아주세요.", "{K}이, 그 손을 한 장 남겨주세요."],
  },
  {
    id: "draw-photo", room: "테이블", kind: "photo", plan: 60, file: "drawing", cam: "environment",
    title: "그림을 남겨요",
    lines: ["두 그림을 나란히 놓고 한 장 찍어주세요"],
  },
  {
    id: "talk", room: "테이블", kind: "audio", plan: 360, file: "talk", sheet: "질문지 위",
    title: "차 한 잔의 이야기",
    lines: ["이번엔 {P}가 주인공이에요", "녹음을 켜고 휴대폰은 내려두세요", "질문지 위 칸의 질문을 {K}이 하나씩 읽어드려요"],
    say: ["이번엔, {P}가 주인공이에요."],
    doSay: ["질문지 위 칸의 질문을, 하나씩 읽어드리세요.", "휴대폰은 내려두고, 서로를 보면서요."],
    qs: QUESTIONS.talk,
  },
  {
    id: "lp", room: "LP 소파", kind: "audio", plan: 300, file: "lp", photo: "lp.jpg", music: "off", sheet: "질문지 가운데", cut: true,
    title: "LP 소파로 이동해요",
    lines: ["{P}의 휴대폰으로", "젊었을 때 즐겨 듣던 노래를 하나 찾아 틀어주세요", "{ERA}"],
    say: ["이제, LP 소파로 이동할게요.", "{P}, 휴대폰으로 젊었을 때 즐겨 듣던 노래를, 하나 찾아 틀어주세요."],
    doSay: ["노래를 들으며, 질문지 가운데 칸의 질문을 읽어드리세요."],
    qs: QUESTIONS.lp,
  },
  {
    id: "interview", room: "블루존", kind: "video", plan: 600, photo: "bluezone.jpg", sheet: "질문지 아래",
    title: "블루존으로 이동해요",
    lines: ["이제 서로에게 묻는 시간이에요", "묻는 사람이 휴대폰을 들고 질문을 소리 내어 읽어요", "답하는 사람은 휴대폰 말고, 묻는 사람을 보고 답해요"],
    say: ["이제, 블루존으로 이동할게요.", "이번엔, 서로에게 묻는 시간이에요.", "묻는 사람이 휴대폰을 들고, 질문을 소리 내어 읽어주세요."],
    vqs: QUESTIONS.interview,
  },
  {
    id: "write", room: "책상", kind: "timer", plan: 240, photo: "desk.jpg", sheet: "기록지",
    title: "책상으로 이동해요",
    lines: ["마주 앉아 덮어두었던 기록지를 다시 열어요", "맨 위에 처음 쓴 한 줄 아래에", "'오늘 새로 알게 된 {P}(나의 {K})'를 적고", "맨 아래 칸에 서로에게 짧은 편지를 써요"],
    say: ["이제, 책상으로 이동할게요.", "마주 앉아서, 덮어두었던 기록지를 다시 열어주세요.", "처음 쓴 한 줄 아래에 오늘 새로 알게 된 것을 적고, 서로에게 짧은 편지를 써주세요."],
    doing: "오늘 새로 알게 된 것\n그리고 짧은 편지",
    after: "다 썼다면\n다음으로",
  },
  {
    id: "read", room: "책상", kind: "audio", plan: 240, file: "letter-read",
    title: "마주 보고 읽어주세요",
    lines: ["처음 쓴 한 줄, 오늘 알게 된 것, 그리고 편지까지", "상대의 눈을 보며 소리 내어 읽어주세요", "{P}가 먼저 읽어요"],
    say: ["이제, 마주 보고 읽어줄 시간이에요."],
    doSay: ["{P}가, 먼저 읽어주세요."],
  },
  {
    id: "letter-photo", room: "책상", kind: "photo", plan: 60, file: "letter", cam: "environment",
    title: "기록지를 남겨요",
    lines: ["두 기록지를 나란히 놓고 한 장 찍어주세요", "기록지는 가져가셔도 좋아요"],
  },
  {
    id: "cover", room: "마무리", kind: "cover", plan: 180, photo: "bluezone.jpg",
    title: "오늘의 표지를 찍어요",
    lines: ["휴대폰을 거치대에 세우고", "함께 서주세요"],
    say: ["마지막으로, 블루존에서 오늘의 표지를 찍을게요.", "휴대폰을 거치대에 세우고, 이번엔 웃으면서요."],
  },
  {
    id: "review", room: "마무리", kind: "review", plan: 120,
    title: "오늘의 기록이 완성됐어요", lines: [],
    say: ["오늘의 기록이, 완성됐어요.", "열어보기 전에, 한마디씩만 남겨주실래요?"],
  },
];

export const era = (s: Setup) => (s.birth ? `${s.parent}가 스무 살이던 ${s.birth + 20}년 무렵의 노래면 좋아요` : "");
export function fill(t: string, s: Setup) {
  return t.replace(/\{([PK])\|([^}]+)\}/g, (_, who, p) => jo(who === "P" ? s.parent : s.kid, p)).replace(/\{P\}/g, s.parent).replace(/\{K\}/g, s.kid).replace("{ERA}", era(s)).replace("{ORD}", ordinal(s.visit));
}

// ---- 시간 조절: 늦어지면 뒤를 줄이고, 빨라지면 조금 늘린다 ----
const restPlan = (sc: Scene[], idx: number) => sc.slice(idx).reduce((a, s) => a + s.plan, 0);
export function pace(sc: Scene[], idx: number, elapsedSec: number) {
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  const factor = Math.min(1.25, Math.max(0.5, budget / Math.max(1, restPlan(sc, idx))));
  return { factor, budget };
}
export const scaled = (s: Scene, factor: number) => (s.fixed ? s.plan : Math.max(120, Math.round((s.plan * factor) / 30) * 30));
export function shouldCut(sc: Scene[], idx: number, elapsedSec: number) {
  const s = sc[idx];
  if (!s?.cut) return false;
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  return budget - s.plan * 0.5 < restPlan(sc, idx + 1) * 0.6;
}

export const SID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/* =====================================================================
   커플 버전 — /couple  (결혼을 앞두었거나 미래를 진지하게 생각하는 두 사람)
   {P} = 신청한 사람 이름, {K} = 상대 이름. 이름 뒤 조사는 {P|이}처럼 쓴다
   ===================================================================== */
const STARTERS = ["너는 모르겠지만…", "그럴 때마다 나는…", "그래서 말인데…"];

export const QUESTIONS_COUPLE = {
  talk: [
    "우리 처음 만난 날 기억나?\n나 보고 제일 먼저\n눈에 들어온 게 뭐였어?",
    "'아 이 사람이다'\n싶었던 날 있어?\n왜 그렇게 생각했어?",
    "요즘 나한테 고마웠는데\n말 못 한 거 있어?",
  ],
  // 서로의 노래: 한 사람이 묻는 게 아니라, 한 화면의 이야깃거리에 둘 다 대답한다
  // 우리 사진첩 베스트: 각자 사진첩에서 "상대는 잊었을 것 같은 우리 사진" 한 장
  lp: [
    "각자 고른 사진,\n언제 어디였는지",
    "사진 속 그날의 우리,\n지금이랑 달라진 것",
    "다음에 같이 가서\n사진 찍고 싶은 곳, 그리고 이유",
  ],
  interview: [
    { who: "P", q: "{YOU|는} 모를 거야\n나만 아는 너의 귀여운 순간", starters: STARTERS },
    { who: "K", q: "{YOU|는} 모를 거야\n나만 아는 너의 귀여운 순간", starters: STARTERS },
    { who: "both", q: "1년 뒤 오늘\n우리 뭐 하고 있을까?" },
  ] as CQ[],
};

export const SCENES_COUPLE: Scene[] = [
  {
    id: "door", room: "테이블", kind: "door", plan: 60, cam: "user", file: "door", title: "어서 오세요", lines: ["들어오신 문을 배경으로", "둘이 사진 한 장 남기고 시작해요"],
    say: ["어서 오세요.", "스튜디오 합에, 추억을 남기러 오신 걸 환영해요.", "들어오신 문을 배경으로, 둘이 사진 한 장 남기고 시작할게요."],
  },
  {
    id: "intro", room: "테이블", kind: "intro", plan: 75, title: "오늘의 약속", lines: PROMISES_COUPLE,
    say: ["오늘은 우리집 레코드, 두 사람의 {ORD} 기록이에요.", "시작하기 전에, 세 가지만 약속해요."],
  },
  {
    id: "open", room: "테이블", kind: "timer", plan: 150, sheet: "기록지", autoStart: true,
    title: "한 문장으로 설명하기",
    lines: ["기록지 맨 위 칸에", "한 문장으로 상대를 설명해주세요"],
    say: ["기록지 맨 위 칸에, 한 문장으로 상대를 설명해주세요.", "다 쓰면, 아직 보여주지 말고 덮어두세요."],
    doing: "한 문장으로\n상대를 설명해주세요", after: "다 썼다면\n기록지를 덮어두세요",
  },
  {
    id: "tea", room: "테이블", kind: "timer", plan: 240, fixed: true,
    title: "서로에게 차 골라주기", autoStart: true, doneLabel: "차를 들고 앉았어요",
    lines: ["입구 선반에서, 상대에게 어울릴 것 같은 차를 하나씩 골라요", "포트에 물을 올리고, 찻잔 두 개도 챙겨요", "물이 끓으면 차를 담아 자리로 와요"],
    say: ["입구 선반에서, 상대에게 어울릴 것 같은 차를 하나씩 골라주세요.", "포트에 물을 올리고, 찻잔도 챙겨주세요.", "천천히 하셔도 괜찮아요."],
    doing: "차를 고르고, 찻잔을 챙기고\n물이 끓으면 자리로 와요", after: "차를 들고\n자리에 앉아주세요",
    afterSay: ["물이 다 끓었을 거예요.", "차를 담아서, 자리에 앉아주세요."],
  },
  {
    id: "gaze", room: "테이블", kind: "timer", plan: 60, fixed: true, art: "gaze", autoStart: true, autoNext: true,
    title: "1분만 서로를 바라봐요", lines: ["잠깐 아무 말도 하지 않고, 서로를 바라볼게요", "웃음이 나도 괜찮아요"],
    say: ["차가 우러나는 동안, 1분만 서로를 바라볼게요.", "잠깐 아무 말도 하지 않고, 서로를 바라볼게요.", "웃음이 나도, 괜찮아요."],
    doing: "말없이\n서로의 눈을 바라보는 1분", after: "어떠셨어요?",
    afterSay: ["어땠어요?", "이제, 방금 바라본 얼굴을 그려볼 거예요."],
  },
  {
    id: "draw", room: "테이블", kind: "timer", plan: 300, art: "draw", sheet: "기록지", autoStart: true,
    title: "서로의 얼굴 그려주기",
    lines: ["기록지 가운데 칸에 서로의 얼굴을 그려요", "매일 보던 얼굴이지만,", "오늘은 작은 점 하나까지 천천히 본다고 생각해보는 거예요"],
    say: ["기록지 가운데 칸에, 서로의 얼굴을 그려요.", "매일 보던 얼굴이지만, 오늘은 작은 점 하나까지 천천히 본다고 생각해보는 거예요."],
    doing: "먼저\n얼굴형부터 그려볼까요",
    cues: [
      { at: 0, say: "먼저, 얼굴형부터 그려볼까요?", text: "먼저\n얼굴형부터 그려볼까요" },
      { at: 70, say: "오늘 어떻게 머리를 하고 나왔는지도, 한번 볼까요?", text: "오늘은 어떤 머리를\n하고 나왔나요" },
      { at: 150, say: "이제 눈, 코, 입을, 천천히 보면서 그려봐요.", text: "눈, 코, 입을\n천천히 보면서" },
    ], after: "다 그렸다면\n펜을 내려놓아요", doneLabel: "다 그렸어요",
    afterSay: ["다 그렸다면, 펜을 내려놓아 주세요."],
  },
  {
    // 차를 우려만 두고 마실 틈이 없었다 → 그림을 바꿔 보며 차 한 모금
    id: "tea-talk", room: "테이블", kind: "timer", plan: 150, fixed: true, autoStart: true, doneLabel: "다음으로",
    title: "차 한 모금", lines: ["이제 차 한 모금 마시면서", "서로의 그림을 바꿔 봐요", "그림 속 나, 닮았어요?"],
    say: ["이제 차 한 모금 마시면서, 서로의 그림을 바꿔 볼까요?", "그림 속 나, 닮았어요?"],
    doing: "차 한 모금\n그림을 바꿔 보며", after: "충분히 이야기했다면\n다음으로",
    afterSay: ["이야기가 이어진다면, 조금 더 나눠도 괜찮아요."],
  },
  {
    id: "hands", room: "테이블", kind: "photo", plan: 90, file: "drawing", cam: "environment",
    title: "서로의 그림 한 장", lines: ["서로의 그림을 나란히 놓고", "한 장 찍어주세요"],
    say: ["서로의 그림을 나란히 놓고, 한 장 찍어주세요."],
  },
  {
    id: "talk", room: "테이블", kind: "audio", plan: 300, file: "talk", sheet: "질문지 맨 위 칸", autoStart: true,
    title: "처음의 우리", lines: ["질문지 맨 위 칸의 질문을", "한 사람씩 번갈아 읽고", "둘 다 대답해요"],
    say: ["이번엔, 처음의 우리를 떠올려볼게요.", "질문지 맨 위 칸의 질문을, 한 사람씩 번갈아 읽고, 둘 다 대답해주세요.", "지금부터 녹음할게요. 휴대폰은 내려두세요."],
    qs: QUESTIONS_COUPLE.talk,
  },
  {
    id: "lp", room: "LP 소파", kind: "audio", plan: 300, file: "lp", photo: "lp.jpg", sheet: "질문지 가운데", cut: true, autoStart: true, moveSec: 120, moveLabel: "사진을 다 골랐어요",
    title: "LP 소파로 이동해요", lines: ["이번엔 우리 사진첩 베스트를 골라요", "각자 휴대폰 사진첩에서", "상대는 잊었을 것 같은 우리 사진 한 장"],
    say: ["이제, LP 소파로 이동할게요.", "이번엔, 각자 휴대폰 사진첩을 열어볼 거예요.", "우리 사진 중에, 상대는 잊었을 것 같은 한 장을 골라주세요."],
    doSay: ["다 골랐다면, 지금부터 녹음할게요."], topics: true,
    // 녹음이 시작된 뒤 몇 초째에 진행자가 다음 순서를 알려준다
    cues: [
      { at: 3, say: "먼저 {P|가} 고른 사진부터 보여줄까요? 언제, 어디였는지도요.", text: "{P|가} 고른 사진\n언제, 어디였는지" },
      { at: 90, say: "이번엔 {K|가} 고른 사진이에요.", text: "{K|가} 고른 사진\n언제, 어디였는지" },
      { at: 180, say: "사진 속 그날의 우리, 지금이랑 뭐가 달라졌어요?", text: "사진 속 그날의 우리\n지금이랑 달라진 것" },
      { at: 240, say: "마지막으로, 다음에 같이 가서 사진 찍고 싶은 곳이 있어요? 왜 거기예요?", text: "다음에 같이 가서\n사진 찍고 싶은 곳, 그리고 이유" },
    ],
    qs: QUESTIONS_COUPLE.lp,
  },
  {
    // 고른 사진 두 장을 오늘의 기록(잡지)에 넣는다. 상대 사진은 상대 휴대폰으로 QR을 찍어 올린다
    id: "album", room: "LP 소파", kind: "album", plan: 90, title: "우리 사진, 기록에 넣기",
    lines: ["방금 고른 사진 두 장을", "오늘의 기록에 넣어요"],
    say: ["방금 고른 사진 두 장을, 오늘의 기록에 넣을게요."],
  },
  {
    id: "interview", room: "블루존", kind: "video", plan: 600, photo: "bluezone.jpg", autoStart: true, moveSec: 90,
    title: "블루존으로 이동해요",
    lines: ["이번엔 서로에게 영상 편지를 남기는 시간이에요", "한 사람씩 몰래 남기고, 마지막은 둘이 함께 찍어요", "휴대폰을 거치대에 세워주세요"],
    say: ["이제, 블루존으로 이동할게요.", "이번엔, 한 사람씩 서로 몰래 영상 편지를 남길 거예요.", "휴대폰을, 거치대에 세워주세요."],
    cqs: QUESTIONS_COUPLE.interview,
  },
  {
    id: "write", room: "책상", kind: "timer", plan: 240, photo: "desk.jpg", sheet: "기록지", autoStart: true, moveSec: 30, doneLabel: "다 썼어요",
    title: "책상으로 이동해요",
    lines: ["덮어뒀던 기록지를 다시 열어요", "3번 칸에 오늘 새로 알게 된 너를 적고", "4번 칸에 짧은 편지를 써요"],
    say: ["이제, 책상으로 이동할게요.", "덮어뒀던 기록지를 다시 열어주세요.", "오늘 새로 알게 된 너를 적고, 짧은 편지를 써주세요."],
    doing: "오늘 새로 알게 된 너\n그리고 짧은 편지", after: "다 썼다면\n다음으로",
  },
  {
    id: "read", room: "책상", kind: "audio", plan: 240, file: "letter-read", autoStart: true,
    title: "마주 보고 읽어주세요",
    lines: ["처음 쓴 한 문장부터 편지까지", "상대 눈을 보면서 소리 내어 읽어줘요", "{K|이} 먼저 읽어요"],
    say: ["이제, 마주 보고 읽어줄 시간이에요.", "지금부터 녹음할게요."], doSay: ["{K|이}, 먼저 읽어주세요."],
  },
  { id: "letter-photo", room: "책상", kind: "photo", plan: 60, file: "letter", cam: "environment", title: "기록지 한 장", lines: ["두 기록지를 나란히 놓고 한 장 찍어주세요", "기록지는 가져가도 돼요"] },
  {
    // 마무리는 처음 앉았던 원형 테이블에서, 차를 다시 내려 마시며 오늘을 돌아본다
    id: "reflect", room: "마무리", kind: "timer", plan: 240, photo: "table.jpg", fixed: true, autoStart: true, moveSec: 60, doneLabel: "다 이야기했어요",
    title: "다시, 우드 테이블로", lines: ["포트에 물을 다시 올리고", "처음 앉았던 우드 테이블로 돌아가요", "차를 한 잔 더 내려서 앉아주세요"],
    say: ["이제, 처음 앉았던 우드 테이블로 돌아갈게요.", "포트에 물을 다시 올리고, 차를 한 잔 더 내려서 앉아주세요."],
    doing: "차 한 잔 하면서\n오늘을 돌아봐요",
    cues: [
      { at: 0, say: "따뜻한 차 마시면서, 오늘을 천천히 돌아볼까요?", text: "차 한 잔 하면서\n오늘을 돌아봐요" },
      { at: 70, say: "오늘 제일 기억에 남는 순간은, 언제였어요?", text: "오늘 제일 기억에 남는 순간" },
      { at: 150, say: "오늘 처음 알게 된 서로의 모습도, 하나씩 말해볼까요?", text: "오늘 처음 알게 된\n서로의 모습" },
    ],
    after: "충분히 이야기했다면\n다음으로", afterSay: ["이야기가 이어진다면, 조금 더 나눠도 괜찮아요."],
  },
  // 처음 이 테이블에서 함께 읽은 약속을 다시 들려준다 (약속 녹음이 없으면 자동으로 건너뜀)
  { id: "replay", room: "마무리", kind: "replay", plan: 40, title: "처음의 약속", lines: [] },
  {
    id: "cover", room: "마무리", kind: "cover", plan: 120,
    title: "오늘의 표지 찍기", lines: ["휴대폰을 세워두고 둘이 나란히", "버튼을 누르면 5초 뒤에 찍혀요"],
    say: ["마지막으로, 오늘의 표지를 찍을게요.", "휴대폰을 세워두고, 이번엔 웃으면서요."],
  },
  {
    id: "review", room: "마무리", kind: "review", plan: 120, title: "오늘의 기록이 완성됐어요", lines: [],
    say: ["두 사람의 기록이, 완성됐어요.", "열어보기 전에, 한마디씩만 남겨줄래요?"],
  },
];

export const scenesFor = (s?: Setup) => (s?.mode === "couple" ? SCENES_COUPLE : SCENES);
export const questionsFor = (m?: Mode) => (m === "couple" ? QUESTIONS_COUPLE : QUESTIONS);

// 결과 기록 문장 — {P},{K},{P|과} 등은 fill로 채운다
export type Chapter = { t: string; text: string; files: { key: string; label: string; prefix?: boolean }[] };
export const DIARY: Record<Mode, Chapter[]> = {
  family: [
    { t: "{WHEN}", text: "{K|과} {P|가} STUDIO HAP의 문을 열었어요.\n어떤 대답이든 괜찮고, 말이 끝날 때까지 기다려주고,\n아껴둔 말을 꺼내도 되는 날이었어요.", files: [{ key: "door", label: "문 앞에서, 첫 장" }] },
    { t: "차가 우러나는 동안", text: "{K|이} 고른 차가 우러나는 동안,\n말없이 1분, 서로의 눈을 바라보고\n눈가의 주름까지 천천히 그렸어요.", files: [{ key: "drawing", label: "서로 그려준 얼굴" }, { key: "hands", label: "찻잔을 감싼 {P}의 두 손" }] },
    { t: "차 한 잔의 이야기", text: "이번엔 {P|가} 주인공이었어요.\n{P}의 젊은 날과, 혼자 꾸던 꿈을 물어봤어요.", files: [{ key: "talk", label: "차 마시며 나눈 이야기" }] },
    { t: "그 시절 노래", text: "{P|가} 고른 노래가 흐르고,\n{P}의 스무 살이 잠깐 돌아왔어요.", files: [{ key: "lp", label: "그 시절 노래와 이야기" }] },
    { t: "서로에게 묻는 시간", text: "휴대폰을 번갈아 건네며,\n평소엔 묻지 않았던 것을 물었어요.", files: [{ key: "interview-", label: "인터뷰", prefix: true }] },
    { t: "마주 보고 읽은 편지", text: "처음 덮어두었던 한 줄을 다시 열고,\n오늘 알게 된 {P|를} 덧붙여\n서로의 눈을 보며 읽어주었어요.", files: [{ key: "letter-read", label: "서로에게 읽어준 편지" }, { key: "letter", label: "두 사람의 기록지" }] },
  ],
  couple: [
    { t: "{WHEN}", text: "문을 열고 들어온 두 사람.\n오늘만큼은 서로에게만 집중하기로\n소리 내어 약속했어요.", files: [{ key: "door", label: "문 앞에서, 첫 장" }, { key: "promise", label: "함께 읽은 약속" }] },
    { t: "차 한 잔, 1분, 그리고 얼굴", text: "상대에게 어울릴 차를 골라주고\n말없이 1분을 바라봤어요.\n매일 보던 얼굴인데, 그리다 보니\n처음 보는 점이 있었어요.", files: [{ key: "drawing", label: "서로 그려준 얼굴" }] },
    { t: "처음의 우리", text: "처음 눈에 들어온 것,\n'아, 이 사람이다' 싶었던 날.\n오래된 이야기인데도\n둘 다 또렷하게 기억하고 있었어요.", files: [{ key: "talk", label: "처음의 우리" }] },
    { t: "우리 사진첩 베스트", text: "사진첩 깊숙이 있던 우리를\n한 장씩 꺼냈어요.\n그날의 우리와 지금의 우리,\n그리고 다음에 같이 가고 싶은 곳까지.", files: [{ key: "album-1", label: "{P|가} 고른 우리 사진" }, { key: "album-2", label: "{K|가} 고른 우리 사진" }, { key: "lp", label: "사진 속 그날 이야기" }] },
    { t: "서로에게 남긴 영상 편지", text: "한 사람이 잠깐 자리를 비운 사이\n나만 아는 너의 귀여운 순간을\n몰래 남겼어요.", files: [{ key: "interview-", label: "영상 편지", prefix: true }] },
    { t: "마주 보고 읽은 편지", text: "처음에 쓴 한 문장 아래\n오늘 새로 알게 된 너를 덧붙여\n눈을 보며 읽어줬어요.", files: [{ key: "letter-read", label: "서로에게 읽어준 편지" }, { key: "letter", label: "두 사람의 기록지" }] },
  ],
};

export const NEXT: Record<Mode, { hint: (s: Setup) => string; items: (s: Setup) => [string, string][] }> = {
  family: {
    hint: () => "5월, 어버이날 즈음은 어때요?",
    items: (s) => [
      ["매주 질문 하나", `${s.parent}와 나에게 같은 주제의 질문이 가요. 둘 다 답해야 서로의 답이 열려요`],
      [`${s.parent}의 자장가`, "마음이 지친 날 다시 듣고 싶은 목소리를 한 곡 남겨요"],
      [`${s.parent}표 그 음식`, `제일 좋아하는 ${s.parent} 음식, 만드는 모습을 영상으로 남겨요`],
      ["사라지지 않는 기록", "24시간이 아니라, 계속 쌓이고 언제든 다시 열어봐요"],
    ],
  },
  couple: {
    hint: () => "1년 뒤 오늘, 혹은 기념일은 어때요?",
    items: () => [
      ["매주 질문 하나", "두 사람에게 같은 질문이 가요. 둘 다 답해야 서로의 답이 열려요"],
      ["1년 뒤에 도착하는 영상", "오늘 남긴 인터뷰가 1년 뒤 오늘, 다시 도착해요"],
      ["기념일마다 한 줄", "처음 썼던 한 줄을 기념일마다 다시 써서 쌓아요"],
      ["사라지지 않는 기록", "24시간이 아니라, 계속 쌓이고 언제든 다시 열어봐요"],
    ],
  },
};

// 기록의 마지막 장: 담백하게, 오늘 남긴 것만 세어서 끝맺는다 (결과 페이지 '끝' 아래)
export const EPILOGUE: Record<Mode, (s: Setup, place: string, minutes: number, count: string) => string> = {
  family: (s, place, m, c) => `${place}\n${m >= 30 ? `마주 앉은 시간 ${m}분\n` : ""}${c}\n\n오늘의 기록은 여기까지.`,
  couple: (s, place, m, c) => `${place}\n${m >= 30 ? `마주 앉은 시간 ${m}분\n` : ""}${c}\n\n오늘의 기록은 여기까지.`,
};
