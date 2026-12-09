// 스튜디오 합 오프라인 체험 '우리집 레코드 0호' — 흐름·문구·시간은 여기 한 곳에서 바꾼다
// {P} = 엄마/아빠, {K} = 딸/아들  (조사 주의: "{K}이", "{K}과", "{K}을", "{P}가", "{P}와")
//
// 감정 곡선: 열기(안전) → 손으로(풀림) → 회상(몰입) → 교환(고조) → 정점(편지를 마주 보고 읽기) → 해소(표지)
// 진행자 원칙: 장면이 바뀔 때만, 짧게, 말 거는 톤. 활동 중엔 침묵하고 배경음만.

export type Setup = { parent: "엄마" | "아빠"; kid: "딸" | "아들"; birth?: number };
export type VQ = { who: "P" | "K"; q: string };

export type Scene = {
  id: string;
  room: "테이블" | "LP 소파" | "블루존" | "책상";
  kind: "intro" | "guide" | "timer" | "photo" | "audio" | "video" | "cover" | "review";
  title: string;
  lines: string[];
  say?: string[];      // 진행자 목소리 — 문장마다 잠깐 쉬고 읽는다
  photo?: string;      // /public/studio/ 안의 공간 사진
  plan: number;        // 계획 시간(초) — 전체 시간 조절에 쓴다
  doing?: string;      // 활동 중 화면에 남는 한 줄
  after?: string;      // 시간이 됐을 때 화면 문장
  afterSay?: string[]; // 시간이 됐을 때 진행자 한마디
  sheet?: string;      // 기록지 안내 ("기록지 3쪽")
  file?: string;
  qs?: string[];
  vqs?: VQ[];
  music?: "on" | "off"; // 이 장면 배경음 (LP 소파는 실제 레코드가 돌아서 끈다)
  cut?: boolean;        // 많이 늦어졌을 때 건너뛸 수 있는 장면
};

export const STUDIO = {
  price: "10만 원",
  keepHours: 24,
  totalMin: 50,
  clipSec: 90,
  sub: "월 15,900원",
  naverReview: "", // HAP 네이버플레이스 리뷰 쓰기 주소 — 넣으면 후기 뒤에 버튼이 생긴다
};

export const PROMISES = ["오늘은 정답이 없어요", "끝까지 들어주기", "평소에 못 하던 말을 해도 되는 날"];

export const QUESTIONS = {
  talk: [
    "{P}가 지금 제 나이였을 때\n하루는 어떻게 시작됐어요?",
    "그때 {P}를\n제일 바쁘게 만든 건\n뭐였어요?",
    "그 시절 {P}가\n혼자 꿈꾸던 건\n뭐였어요?",
    "그 꿈은\n지금 어디쯤 있어요?",
  ],
  lp: [
    "이 노래를 처음 들었을 때\n{P}는 몇 살이었고\n어디에 있었어요?",
    "그 시절 친구들은\n{P}를 어떤 사람이라고 했어요?",
    "그때의 {P}에게\n지금의 {P}가\n한마디 해준다면요?",
  ],
  interview: [
    { who: "K", q: "{P}랑 함께한 기억 중\n제일 오래된 장면은요?" },
    { who: "P", q: "우리 {K}이 태어났을 때\n처음 든 생각은\n뭐였어요?" },
    { who: "K", q: "{P}한테 고마웠는데\n한 번도 말 못 한 게\n있다면요?" },
    { who: "P", q: "{K}을 키우면서\n마음에 오래 남은 순간이\n있다면요?" },
  ] as VQ[],
};

export const SCENES: Scene[] = [
  {
    id: "intro", room: "테이블", kind: "intro", plan: 60,
    title: "어서 오세요", lines: PROMISES,
    say: ["어서 오세요.", "오늘은 {K}과 {P}의 날이에요.", "시작하기 전에, 세 가지만 약속해요."],
  },
  {
    id: "open", room: "테이블", kind: "timer", plan: 240, photo: "table.jpg", music: "on", sheet: "기록지 1쪽",
    title: "우드 테이블에 앉아주세요",
    lines: ["입구의 기록지를 한 권씩 챙겨 나란히 앉아요", "1쪽에, 지금 서로가 어떤 사람인지 한 줄만", "다 쓰면 보여주지 말고 덮어두세요"],
    say: ["우드 테이블에, 나란히 앉아주세요.", "기록지 첫 장에, 지금 서로가 어떤 사람인지 한 줄만 적어볼까요?", "다 쓰면, 아직 보여주지 마세요."],
    doing: "지금 서로는\n어떤 사람인가요",
    after: "다 썼다면\n덮어두세요",
  },
  {
    id: "tea", room: "테이블", kind: "timer", plan: 540, photo: "tea.jpg", music: "on", sheet: "기록지 2쪽",
    title: "차를 우리는 동안",
    lines: ["{K}이 차를 하나 골라 물을 올려주세요", "차가 우러나는 동안 2쪽에 서로의 얼굴을 그려요", "잘 그리는 시간이 아니라, 오래 바라보는 시간이에요"],
    say: ["{K}이 {P}께 드릴 차를, 하나 골라주세요.", "차가 우러나는 동안, 서로의 얼굴을 그려볼 거예요."],
    doing: "서로의 얼굴을\n오래 바라보는 시간",
    after: "차를 따라드리고\n그림을 바꿔 보세요",
    afterSay: ["차를 따라드리고, 그림을 바꿔 볼까요?", "그림에서 제일 닮은 곳을, 하나씩 말해보세요."],
  },
  {
    id: "draw-photo", room: "테이블", kind: "photo", plan: 60, file: "drawing", music: "on",
    title: "그림을 남겨요",
    lines: ["두 그림을 나란히 놓고 한 장 찍어주세요"],
  },
  {
    id: "talk", room: "테이블", kind: "audio", plan: 420, file: "talk", music: "on", sheet: "기록지 3쪽 위",
    title: "차 한 잔의 이야기",
    lines: ["이번엔 {P}가 주인공이에요", "녹음을 켜고 휴대폰은 내려두세요", "기록지 3쪽 위의 질문을 하나씩 읽어드리세요"],
    say: ["이번엔, {P}가 주인공이에요.", "녹음을 켜고, 휴대폰은 내려두세요."],
    qs: QUESTIONS.talk,
  },
  {
    id: "lp", room: "LP 소파", kind: "audio", plan: 360, file: "lp", photo: "lp.jpg", music: "off", sheet: "기록지 3쪽 가운데", cut: true,
    title: "그 시절 노래",
    lines: ["LP 소파로 옮겨요", "{P}가 젊었을 때 들었을 법한 레코드를 골라 틀어주세요", "{ERA}"],
    say: ["LP 소파로, 옮겨볼게요.", "{P}의 스무 살 무렵 노래를, 하나 골라 틀어주세요."],
    qs: QUESTIONS.lp,
  },
  {
    id: "interview", room: "블루존", kind: "video", plan: 480, photo: "bluezone.jpg", music: "on", sheet: "기록지 3쪽 아래",
    title: "이제 서로에게",
    lines: ["블루존으로 옮겨요", "이제 {K}도 이야기할 차례예요", "묻는 사람이 휴대폰을 들고, 답하는 사람을 찍어요"],
    say: ["블루존으로, 옮겨볼게요.", "이제는, 서로에게 묻는 시간이에요."],
    vqs: QUESTIONS.interview,
  },
  {
    id: "write", room: "책상", kind: "timer", plan: 300, photo: "desk.jpg", music: "on", sheet: "기록지 1쪽 · 4쪽",
    title: "처음 쓴 한 줄을 다시 열어요",
    lines: ["책상에 마주 앉아요", "1쪽 아래 칸에 '오늘 알게 된 것'을 덧붙이고", "4쪽에 서로에게 짧은 편지를 써요"],
    say: ["책상에, 마주 앉아주세요.", "처음에 덮어두었던 한 줄을, 다시 열어볼까요?", "그 아래에 오늘 알게 된 것을 덧붙이고, 서로에게 짧은 편지를 써주세요."],
    doing: "처음 쓴 한 줄 아래에\n오늘 알게 된 것을",
    after: "다 썼다면\n휴대폰을 눌러주세요",
  },
  {
    id: "read", room: "책상", kind: "audio", plan: 300, file: "letter-read", music: "on",
    title: "마주 보고 읽어주세요",
    lines: ["1쪽의 처음과 오늘, 그리고 편지를", "상대의 눈을 보며 소리 내어 읽어주세요", "{P}가 먼저 읽어주세요"],
    say: ["이제, 마주 보고 읽어주세요.", "{P}가 먼저예요."],
  },
  {
    id: "letter-photo", room: "책상", kind: "photo", plan: 60, file: "letter", music: "on",
    title: "기록지를 남겨요",
    lines: ["두 기록지를 나란히 펼쳐 한 장 찍어주세요", "기록지는 가져가셔도 좋아요"],
  },
  {
    id: "cover", room: "블루존", kind: "cover", plan: 180, photo: "bluezone.jpg", music: "on",
    title: "오늘의 표지",
    lines: ["휴대폰을 거치대에 세우고 함께 서주세요", "5초 뒤에 찍혀요. 이번엔 웃으면서"],
    say: ["마지막으로, 오늘의 표지를 찍을게요.", "이번엔, 웃으면서요."],
  },
  {
    id: "review", room: "블루존", kind: "review", plan: 120, music: "on",
    title: "0호가 완성됐어요", lines: [],
    say: ["오늘의 0호가, 완성됐어요.", "열어보기 전에, 한마디만 남겨주실래요?"],
  },
];

export const era = (s: Setup) => (s.birth ? `${s.parent}가 스무 살이던 ${s.birth + 20}년 무렵의 노래면 좋아요` : "");
export function fill(t: string, s: Setup) {
  return t.replace(/\{P\}/g, s.parent).replace(/\{K\}/g, s.kid).replace("{ERA}", era(s));
}

// ---- 시간 조절: 늦어지면 뒤를 줄이고, 빨라지면 조금 늘린다 ----
const restPlan = (idx: number) => SCENES.slice(idx).reduce((a, s) => a + s.plan, 0);
export function pace(idx: number, elapsedSec: number) {
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  const factor = Math.min(1.25, Math.max(0.5, budget / Math.max(1, restPlan(idx))));
  return { factor, budget };
}
export const scaled = (plan: number, factor: number) => Math.max(120, Math.round((plan * factor) / 30) * 30);
export function shouldCut(idx: number, elapsedSec: number) {
  const s = SCENES[idx];
  if (!s?.cut) return false;
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  return budget - s.plan * 0.5 < restPlan(idx + 1) * 0.6;
}

export const SID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
