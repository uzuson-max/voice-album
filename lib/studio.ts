// 스튜디오 합 오프라인 체험 '우리집 레코드 0호' — 흐름·문구는 여기 한 곳에서 바꾼다
// {P} = 엄마/아빠, {K} = 딸/아들 (부모님이 부르는 말: "우리 딸")

export type Setup = { parent: "엄마" | "아빠"; kid: "딸" | "아들"; birth?: number };

export type Scene =
  | { id: string; room: string; kind: "timer"; title: string; lines: string[]; min: number }
  | { id: string; room: string; kind: "photo"; title: string; lines: string[]; file: string }
  | { id: string; room: string; kind: "audio"; title: string; lines: string[]; min: number; file: string; qs: string[] }
  | { id: string; room: string; kind: "video"; title: string; lines: string[]; qs: { who: "P" | "K" | "both"; q: string }[] }
  | { id: string; room: string; kind: "cover"; title: string; lines: string[] };

export const STUDIO = {
  price: "10만 원",
  keepHours: 24,
  clipSec: 90, // 영상 인터뷰 한 질문당 최대 길이
  sub: "매주 질문 주고받기 · 월 15,900원",
};

export const SCENES: Scene[] = [
  {
    id: "tea", room: "테이블", kind: "timer", min: 4,
    title: "{P}께 차를 내려드려요",
    lines: ["{P}가 좋아하실 것 같은 차를 하나 골라", "직접 우려서 드려주세요", "포트 물은 뜨거우니 조심하세요"],
  },
  {
    id: "draw", room: "테이블", kind: "timer", min: 5,
    title: "서로의 얼굴을 그려요",
    lines: ["잘 그리는 시간이 아니에요", "서로 얼굴을 이렇게 오래 본 게", "언제였는지 떠올려보는 시간이에요"],
  },
  {
    id: "draw-photo", room: "테이블", kind: "photo", file: "drawing",
    title: "그림을 남겨요",
    lines: ["두 그림을 나란히 놓고 한 장 찍어주세요"],
  },
  {
    id: "talk", room: "테이블", kind: "audio", min: 7, file: "talk",
    title: "차 마시며, {P} 이야기",
    lines: ["녹음을 켜두고 질문을 하나씩 읽어드리세요", "대답이 길어지면 다음 질문은 넘어가도 괜찮아요"],
    qs: [
      "{P}가 지금 제 나이였을 때, 하루가 보통 어떻게 흘러갔어요? 아침에 눈 뜨면 제일 먼저 뭘 했는지부터요",
      "그 무렵 {P}를 제일 지치게 했던 건 뭐였어요? 그때 저한테는 말 못 했던 것도 괜찮아요",
      "제가 태어나기 전에, {P}가 혼자 그리던 삶은 어떤 모습이었어요?",
      "저 어릴 때, {P}를 제일 크게 웃게 만든 장면 하나 기억나요?",
      "{P}가 저를 키우면서 '이건 참 잘했다' 싶은 순간 하나만 골라주세요",
    ],
  },
  {
    id: "lp", room: "LP 소파", kind: "audio", min: 7, file: "lp",
    title: "그 시절 노래를 틀어요",
    lines: ["LP장에서 {P}가 젊었을 때 들었을 법한 노래를 골라주세요", "{ERA}", "노래를 틀고, 녹음을 켜고, 질문을 읽어드리세요"],
    qs: [
      "이 노래가 나오던 시절, {P}는 어디서 누구랑 있었어요?",
      "{P}가 스무 살 때 제일 아끼던 물건은 뭐였어요?",
      "그 시절 친구 중에 지금도 가끔 생각나는 사람 있어요? 어떤 사람이었어요?",
      "{P}가 처음으로 '아, 어른이 됐구나' 느낀 날은 언제였어요?",
      "그때로 딱 하루만 돌아간다면, 꼭 하고 싶은 일은요?",
    ],
  },
  {
    id: "letter", room: "책상", kind: "timer", min: 6,
    title: "서로에게 편지를 써요",
    lines: ["길지 않아도 괜찮아요", "평소엔 말로 꺼내기 어려웠던 한 문장이면 충분해요", "다 쓰면 바꿔서 읽어보세요"],
  },
  {
    id: "letter-photo", room: "책상", kind: "photo", file: "letter",
    title: "편지를 남겨요",
    lines: ["편지는 가져가시고, 사진으로도 한 장 남겨두세요"],
  },
  {
    id: "interview", room: "블루존", kind: "video",
    title: "서로를 인터뷰해요",
    lines: ["한 사람이 휴대폰을 들고, 한 사람이 답해요", "질문마다 최대 1분 30초씩 찍혀요"],
    qs: [
      { who: "P", q: "1년 뒤의 우리 {K}에게, 지금 한마디 남겨주세요" },
      { who: "K", q: "10년 전의 {P}를 만난다면, 어떤 말을 해주고 싶어요?" },
      { who: "P", q: "우리 {K}에게 꼭 물려주고 싶은 것 하나만요. 물건이어도, 습관이어도 좋아요" },
      { who: "K", q: "5년 뒤에 {P}랑 꼭 같이 하고 싶은 일 하나만 말해주세요" },
      { who: "both", q: "오늘 이 시간을, 한 줄로 남긴다면?" },
    ],
  },
  {
    id: "cover", room: "블루존", kind: "cover",
    title: "오늘의 표지를 찍어요",
    lines: ["휴대폰을 세워두고 함께 서주세요", "버튼을 누르면 5초 뒤에 찍혀요"],
  },
];

export function fill(t: string, s: Setup) {
  const era = s.birth
    ? `${s.parent}가 스무 살이던 ${s.birth + 20}년 무렵의 노래면 좋아요`
    : "";
  return t.replace(/\{P\}/g, s.parent).replace(/\{K\}/g, s.kid).replace("{ERA}", era);
}

export const SID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
