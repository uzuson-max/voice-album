// 스튜디오 합 오프라인 체험 '우리집 레코드 0호' — 흐름·문구·시간은 여기 한 곳에서 바꾼다
// {P} = 엄마/아빠, {K} = 딸/아들  (조사 주의: "{K}이", "{K}과", "{P}가", "{P}와")

export type Setup = { parent: "엄마" | "아빠"; kid: "딸" | "아들"; birth?: number };
export type VQ = { who: "P" | "K" | "both"; q: string };

export type Scene = {
  id: string;
  room: "테이블" | "LP 소파" | "블루존" | "책상";
  kind: "intro" | "guide" | "timer" | "photo" | "audio" | "video" | "cover" | "review";
  title: string;
  lines: string[];
  say?: string;      // 진행자 목소리 (장면이 열릴 때 한 번)
  photo?: string;    // /public/studio/ 안의 공간 사진 파일 이름
  plan: number;      // 계획 시간(초) — 전체 시간 조절에 쓴다
  doing?: string;    // 타이머가 도는 동안 크게 보일 문장
  after?: string;    // 타이머가 끝났을 때 보일 문장
  file?: string;     // 저장 파일 이름
  qs?: string[];     // 녹음 대화 질문
  vqs?: VQ[];        // 영상 인터뷰 질문
  cut?: boolean;     // 많이 늦어졌을 때 건너뛸 수 있는 장면
};

export const STUDIO = {
  price: "10만 원",
  keepHours: 24,
  totalMin: 50,     // 이 안에 반드시 끝난다 (표지·후기 포함)
  clipSec: 90,      // 영상 인터뷰 한 질문당 최대 길이
  sub: "월 15,900원",
  // HAP 네이버플레이스 리뷰 쓰기 주소 — 넣으면 후기 뒤에 '네이버에도 남기기' 버튼이 생긴다
  naverReview: "",
};

export const PROMISES = ["오늘은 정답이 없어요", "끝까지 들어주기", "평소에 못 하던 말을 해도 되는 날"];

export const SCENES: Scene[] = [
  {
    id: "intro", room: "테이블", kind: "intro", plan: 60,
    title: "어서 오세요",
    lines: PROMISES,
    say: "어서 오세요. 오늘은 {K}과 {P}의 날이에요. 시작하기 전에, 세 가지만 약속해요. 오늘은 정답이 없어요. 끝까지 들어주기. 그리고 오늘은, 평소에 못 하던 말을 해도 되는 날이에요.",
  },
  {
    id: "sit", room: "테이블", kind: "guide", plan: 60, photo: "table.jpg",
    title: "이 자리에 앉아주세요",
    lines: ["입구에 놓인 기록지 두 묶음과 펜을", "하나씩 챙겨서 나란히 앉아주세요", "휴대폰은 앞에 있는 거치대에 세워두세요"],
    say: "우드 테이블에 나란히 앉아주세요. 입구에 놓인 기록지 두 묶음과 펜을 하나씩 챙겨주시고요. 휴대폰은 거치대에 세워두시면 돼요.",
  },
  {
    id: "start-card", room: "테이블", kind: "timer", plan: 180,
    title: "기록지 첫 장을 펼쳐요",
    lines: ["지금 나에게 서로는 어떤 사람인지", "떠오르는 대로 한 줄만 적어주세요", "다 쓰면 아직 보여주지 말고 덮어두세요"],
    say: "기록지 첫 장을 펼쳐주세요. 지금 나에게 서로는 어떤 사람인지, 떠오르는 대로 한 줄만 적어주세요. 다 쓰면 아직 보여주지 말고 덮어두세요. 마지막에 함께 열어볼 거예요.",
    doing: "지금 나에게\n서로는 어떤 사람인가요",
    after: "다 썼다면 덮어두세요\n마지막에 함께 열어봐요",
  },
  {
    id: "tea", room: "테이블", kind: "timer", plan: 540, photo: "tea.jpg",
    title: "{P}께 드릴 차를 골라요",
    lines: ["{K}이 차를 하나 골라 물을 올려주세요", "차가 우러나는 동안", "기록지 둘째 장에 서로의 얼굴을 그려요"],
    say: "이제 차를 준비할 시간이에요. {K}이 {P}께 드릴 차를 하나 골라, 포트에 물을 올려주세요. 물은 뜨거우니 조심하시고요. 차가 우러나는 동안, 기록지 둘째 장에 서로의 얼굴을 그려볼 거예요.",
    doing: "차가 우러나는 동안\n서로의 얼굴을 그려요",
    after: "차를 따라드리며\n그림을 바꿔 보세요",
  },
  {
    id: "draw-photo", room: "테이블", kind: "photo", plan: 60, file: "drawing",
    title: "그림을 남겨요",
    lines: ["두 그림을 나란히 놓고 한 장 찍어주세요"],
    say: "서로 그려준 얼굴, 어떠세요? 두 그림을 나란히 놓고 한 장 남겨주세요.",
  },
  {
    id: "talk", room: "테이블", kind: "audio", plan: 360, file: "talk",
    title: "차 마시며, {P} 이야기",
    lines: ["녹음을 켜두고 질문을 하나씩 읽어드리세요", "대답이 길어지면 다음 질문은 넘겨도 괜찮아요"],
    say: "따뜻한 차를 드시면서, {P}의 이야기를 들어볼 거예요. 녹음을 켜두고, 질문을 하나씩 읽어드리세요. 대답이 길어지면 다음 질문은 넘겨도 괜찮아요.",
    qs: [
      "{P}가 지금 제 나이였을 때\n하루가 보통 어떻게 흘러갔어요?\n아침에 눈 뜨면 제일 먼저 뭘 했는지부터요",
      "그 무렵 {P}를\n제일 지치게 했던 건 뭐였어요?\n그때 저한테 말 못 했던 것도 괜찮아요",
      "제가 태어나기 전에\n{P}가 혼자 그리던 삶은\n어떤 모습이었어요?",
      "저 어릴 때\n{P}를 제일 크게 웃게 만든 장면\n하나 기억나요?",
      "{P}가 저를 키우면서\n'이건 참 잘했다' 싶은 순간\n하나만 골라주세요",
    ],
  },
  {
    id: "lp", room: "LP 소파", kind: "audio", plan: 360, file: "lp", photo: "lp.jpg", cut: true,
    title: "그 시절 노래를 틀어요",
    lines: ["LP 소파로 자리를 옮겨주세요", "{P}가 젊었을 때 들었을 법한 레코드를 골라", "노래를 틀고, 녹음을 켜주세요", "{ERA}"],
    say: "이번엔 LP 소파로 자리를 옮겨볼게요. {P}가 젊었을 때 들었을 법한 레코드를 하나 골라 틀어주세요. 노래가 흐르면, 녹음을 켜고 질문을 읽어드리세요.",
    qs: [
      "이 노래가 나오던 시절\n{P}는 어디서\n누구랑 있었어요?",
      "{P}가 스무 살 때\n제일 아끼던 물건은\n뭐였어요?",
      "그 시절 친구 중에\n지금도 가끔 생각나는 사람 있어요?\n어떤 사람이었어요?",
      "{P}가 처음으로\n'아, 어른이 됐구나'\n느낀 날은 언제였어요?",
      "그때로 딱 하루만 돌아간다면\n꼭 하고 싶은 일은요?",
    ],
  },
  {
    id: "interview", room: "블루존", kind: "video", plan: 540, photo: "bluezone.jpg",
    title: "서로를 인터뷰해요",
    lines: ["블루존으로 자리를 옮겨주세요", "묻는 사람이 휴대폰을 들고, 답하는 사람을 찍어요", "질문마다 최대 1분 30초씩 남겨요"],
    say: "블루존으로 옮겨볼게요. 이번엔 서로를 인터뷰할 거예요. 묻는 사람이 휴대폰을 들고, 답하는 사람을 찍어주세요. 질문마다 1분 30초까지 남길 수 있어요.",
    vqs: [
      { who: "P", q: "1년 뒤의 우리 {K}에게\n지금 한마디 남겨주세요" },
      { who: "K", q: "10년 전의 {P}를 만난다면\n어떤 말을 해주고 싶어요?" },
      { who: "P", q: "우리 {K}에게 꼭 물려주고 싶은 것\n하나만요\n물건이어도, 습관이어도 좋아요" },
      { who: "K", q: "5년 뒤에 {P}랑\n꼭 같이 하고 싶은 일\n하나만 말해주세요" },
      { who: "both", q: "오늘 이 시간을\n한 줄로 남긴다면?" },
    ],
  },
  {
    id: "desk", room: "책상", kind: "timer", plan: 360, photo: "desk.jpg",
    title: "차분히 마무리해요",
    lines: ["책상으로 자리를 옮겨주세요", "기록지 첫 장을 다시 열어 아래 칸에", "'오늘 알게 된 {P}'를 덧붙여주세요", "셋째 장에는 서로에게 짧은 편지를"],
    say: "마지막으로 책상에 앉아볼게요. 처음에 덮어두었던 기록지 첫 장을 다시 열어, 아래 칸에 오늘 새로 알게 된 것을 덧붙여주세요. 셋째 장에는 서로에게 짧은 편지를 써주세요. 다 쓰면, 바꿔서 읽어보세요.",
    doing: "처음 쓴 한 줄 아래에\n오늘 알게 된 것을",
    after: "다 썼다면\n서로 바꿔 읽어보세요",
  },
  {
    id: "letter-photo", room: "책상", kind: "photo", plan: 60, file: "letter",
    title: "기록지를 남겨요",
    lines: ["두 기록지를 나란히 펼쳐 한 장 찍어주세요", "기록지는 가져가셔도 좋아요"],
    say: "두 기록지를 나란히 펼쳐서, 한 장 남겨주세요.",
  },
  {
    id: "cover", room: "블루존", kind: "cover", plan: 180, photo: "bluezone.jpg",
    title: "오늘의 표지를 찍어요",
    lines: ["휴대폰을 거치대에 세우고 함께 서주세요", "버튼을 누르면 5초 뒤에 찍혀요"],
    say: "이제 오늘의 표지를 찍을 거예요. 휴대폰을 세워두고, 함께 서주세요. 버튼을 누르면 5초 뒤에 찍혀요.",
  },
  {
    id: "review", room: "블루존", kind: "review", plan: 120,
    title: "0호가 완성됐어요",
    lines: [],
    say: "오늘의 0호가 완성됐어요. 열어보기 전에, 오늘이 어떠셨는지 한마디만 남겨주실래요?",
  },
];

export const POSSIBLE_ERA = (s: Setup) => (s.birth ? `${s.parent}가 스무 살이던 ${s.birth + 20}년 무렵의 노래면 좋아요` : "");

export function fill(t: string, s: Setup) {
  return t.replace(/\{P\}/g, s.parent).replace(/\{K\}/g, s.kid).replace("{ERA}", POSSIBLE_ERA(s));
}

// ---- 시간 조절: 늦어지면 뒤를 줄이고, 빨라지면 조금 늘린다 ----
const restPlan = (idx: number) => SCENES.slice(idx).reduce((a, s) => a + s.plan, 0);
export function pace(idx: number, elapsedSec: number) {
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  const factor = Math.min(1.25, Math.max(0.5, budget / Math.max(1, restPlan(idx))));
  return { factor, budget };
}
// 장면 시간(초) — 30초 단위, 최소 2분
export const scaled = (plan: number, factor: number) => Math.max(120, Math.round((plan * factor) / 30) * 30);
// 많이 늦었으면 건너뛸 장면인지
export function shouldCut(idx: number, elapsedSec: number) {
  const s = SCENES[idx];
  if (!s?.cut) return false;
  const budget = STUDIO.totalMin * 60 - elapsedSec;
  return budget - s.plan * 0.5 < restPlan(idx + 1) * 0.6;
}

export const SID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
