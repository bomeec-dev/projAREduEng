// 미션 데이터. cls 는 COCO-SSD 클래스 이름과 정확히 같아야 한다.
// (지원 클래스 80개: https://github.com/tensorflow/tfjs-models/blob/master/coco-ssd/src/classes.ts)
export const OBJECTS = [
  { cls: 'cup', word: 'cup', emoji: '☕' },
  { cls: 'bottle', word: 'bottle', emoji: '🍼' },
  { cls: 'book', word: 'book', emoji: '📕' },
  { cls: 'chair', word: 'chair', emoji: '🪑' },
  { cls: 'teddy bear', word: 'teddy bear', emoji: '🧸' },
  { cls: 'banana', word: 'banana', emoji: '🍌' },
  { cls: 'apple', word: 'apple', emoji: '🍎' },
  { cls: 'orange', word: 'orange', emoji: '🍊' },
  { cls: 'spoon', word: 'spoon', emoji: '🥄' },
  { cls: 'clock', word: 'clock', emoji: '🕐' },
  { cls: 'cell phone', word: 'phone', emoji: '📱' },
  { cls: 'potted plant', word: 'plant', emoji: '🪴' },
  { cls: 'couch', word: 'sofa', emoji: '🛋️' },
  { cls: 'tv', word: 'TV', emoji: '📺' },
];

// 조명에 덜 민감한 4가지 기본색만 사용 (hue 범위는 color.js)
export const COLORS = [
  { color: 'red', word: 'red', emoji: '🔴', hex: '#ff4040' },
  { color: 'yellow', word: 'yellow', emoji: '🟡', hex: '#ffd21f' },
  { color: 'green', word: 'green', emoji: '🟢', hex: '#3ccf4e' },
  { color: 'blue', word: 'blue', emoji: '🔵', hex: '#3a7bff' },
];

// 화면 라벨용 쉬운 단어 (그 외 클래스는 원래 이름 그대로)
const FRIENDLY = {
  'cell phone': 'phone',
  couch: 'sofa',
  'potted plant': 'plant',
  'dining table': 'table',
  'sports ball': 'ball',
  'wine glass': 'glass',
  'hair drier': 'hair dryer',
  tv: 'TV',
};

export const labelFor = (cls) => FRIENDLY[cls] ?? cls;

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const asObject = (o) => ({ type: 'object', ...o });
const asColor = (c) => ({ type: 'color', ...c });
const keyOf = (m) => `${m.type}:${m.cls ?? m.color}`;
const ALL = () => [...OBJECTS.map(asObject), ...COLORS.map(asColor)];

/** 물건 미션 + 색깔 미션(최대 2개)을 섞어 한 라운드를 만든다. */
export function buildRound(n = 5) {
  const nColor = Math.min(2, Math.floor(n / 2));
  return shuffle([
    ...shuffle(OBJECTS).slice(0, n - nColor).map(asObject),
    ...shuffle(COLORS).slice(0, nColor).map(asColor),
  ]);
}

/** '다른 미션' 버튼: 이번 라운드에 아직 없는 미션 하나 */
export function replacementFor(round, current) {
  const used = new Set(round.map(keyOf));
  return shuffle(ALL().filter((m) => !used.has(keyOf(m))))[0] ?? current;
}

const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
const CHEERS = ['Great job!', 'Amazing!', 'Well done!', 'Super!', 'Wow!'];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function promptText(m) {
  return m.type === 'object'
    ? `Can you find ${article(m.word)} ${m.word}?`
    : `Can you find something ${m.word}?`;
}

export function cardHint(m) {
  return m.type === 'object' ? `Find ${article(m.word)} ${m.word}!` : `Find something ${m.word}!`;
}

export function nudgeText(m) {
  return m.type === 'object'
    ? `Look around! Where is the ${m.word}?`
    : `Look around! Find something ${m.word}!`;
}

export function successText(m) {
  return m.type === 'object'
    ? `${pick(CHEERS)} You found ${article(m.word)} ${m.word}!`
    : `${pick(CHEERS)} It's ${m.word}!`;
}
