import {
  buildRound, replacementFor, labelFor,
  promptText, cardHint, nudgeText, successText,
} from './missions.js';
import { initSpeech, say, stopSpeech } from './speech.js';
import { loadDetector, detect } from './detector.js';
import { centerColorRatio, SAMPLE_FRACTION } from './color.js';
import { unlockAudio, chime, confetti } from './effects.js';

// ---- 튜닝 값 ----
const ROUND_SIZE = 5;
const HOLD_MS = 700;           // 목표를 이만큼 계속 비추면 성공
const GRACE_MS = 350;          // 인식이 잠깐 끊겨도 진행을 유지하는 시간
const OBJECT_MIN_SCORE = 0.55;
const COLOR_MIN_RATIO = 0.4;   // 조준 원 안 목표색 비율
const NUDGE_MS = 15000;        // 못 찾고 있으면 이 간격으로 다시 안내 (최대 2번)
const STAR_KEY = 'findit-stars';

const $ = (id) => document.getElementById(id);
const video = $('camera');
const canvas = $('overlay');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };

const state = {
  phase: 'start', // start | mission | success | done
  round: [],
  idx: 0,
  stars: Number(localStorage.getItem(STAR_KEY) || 0),
  detections: [],
  hitBoxes: [],
  holdStart: null,
  lastSeen: 0,
  progress: 0,
  targetBox: null,
  missionStart: 0,
  nudges: 0,
  colorRatio: 0,
  lastColorCheck: 0,
  flash: null,
};

const current = () => state.round[state.idx];

// ---------------------------------------------------------------- 시작
$('btn-start').addEventListener('click', async () => {
  const btn = $('btn-start');
  btn.disabled = true;
  // iOS: 오디오/음성은 탭 이벤트 안에서 먼저 깨워야 한다
  unlockAudio();
  initSpeech();
  say("Let's play!");
  setStatus('카메라와 인공지능을 준비하고 있어요… (처음엔 10초쯤 걸려요)');

  try {
    await Promise.all([startCamera(), loadDetector()]);
  } catch (err) {
    console.error(err);
    setStatus(errorMessage(err));
    btn.disabled = false;
    return;
  }

  $('start-screen').hidden = true;
  showHud(true);
  updateStars();
  resize();
  detectLoop();
  requestAnimationFrame(frame);
  newRound();
});

$('btn-again').addEventListener('click', () => {
  unlockAudio();
  $('done-screen').hidden = true;
  showHud(true);
  newRound();
});

$('btn-repeat').addEventListener('click', () => {
  if (state.phase === 'mission') say(promptText(current()));
});

$('btn-skip').addEventListener('click', () => {
  if (state.phase !== 'mission') return;
  state.round[state.idx] = replacementFor(state.round, current());
  startMission();
});

// 화면 속 물건 라벨을 탭하면 그 단어를 읽어준다 (자유 탐색)
canvas.addEventListener('pointerdown', (e) => {
  if (state.phase !== 'mission') return;
  const hit = state.hitBoxes
    .filter(({ r }) => e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h)
    .sort((a, b) => a.r.w * a.r.h - b.r.w * b.r.h)[0];
  if (!hit) return;
  const word = labelFor(hit.cls);
  state.flash = { cls: hit.cls, until: performance.now() + 900 };
  say(`${word[0].toUpperCase()}${word.slice(1)}!`, { rate: 0.75 });
});

window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopSpeech();
});

// ---------------------------------------------------------------- 카메라
async function startCamera() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error('insecure'), { name: 'InsecureContext' });
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) {
    await new Promise((r) => video.addEventListener('loadedmetadata', r, { once: true }));
  }
}

function errorMessage(err) {
  switch (err?.name) {
    case 'InsecureContext':
      return '카메라는 https 주소나 localhost 에서만 쓸 수 있어요. README 의 실행 방법을 확인해 주세요.';
    case 'NotAllowedError':
      return '카메라 권한이 필요해요. 브라우저 설정에서 카메라를 허용한 뒤 다시 눌러 주세요.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return '사용할 수 있는 카메라를 찾지 못했어요.';
    default:
      return `준비 중 문제가 생겼어요 (${err?.message || err}). 인터넷 연결을 확인하고 다시 눌러 주세요.`;
  }
}

// ---------------------------------------------------------------- 라운드/미션
function newRound() {
  state.round = buildRound(ROUND_SIZE);
  state.idx = 0;
  startMission();
}

function startMission() {
  const m = current();
  Object.assign(state, {
    phase: 'mission',
    holdStart: null,
    progress: 0,
    targetBox: null,
    colorRatio: 0,
    missionStart: performance.now(),
    nudges: 0,
  });

  const card = $('mission-card');
  $('mission-emoji').textContent = m.emoji;
  $('mission-word').textContent = m.word;
  $('mission-hint').textContent = cardHint(m);
  document.documentElement.style.setProperty('--swatch', m.type === 'color' ? `${m.hex}33` : 'transparent');
  document.documentElement.style.setProperty('--swatch-solid', m.type === 'color' ? m.hex : 'rgba(255,255,255,.85)');
  card.classList.remove('pop');
  void card.offsetWidth; // 애니메이션 재시작
  card.classList.add('pop');

  $('reticle').hidden = m.type !== 'color';
  setReticleProgress(0);
  renderDots();
  say(promptText(m));
}

async function succeed() {
  const m = current();
  state.phase = 'success';
  state.stars += 1;
  localStorage.setItem(STAR_KEY, String(state.stars));
  updateStars();

  chime();
  confetti($('confetti'));
  showHud(false);
  $('reticle').hidden = true;
  $('success-emoji').textContent = m.emoji;
  $('success-word').textContent = m.word;
  $('success-screen').hidden = false;

  await wait(450); // 효과음과 겹치지 않게
  await say(successText(m));
  await say(m.word, { rate: 0.7 }); // 단어를 한 번 더 또박또박
  await wait(800);

  $('success-screen').hidden = true;
  state.idx += 1;
  if (state.idx >= state.round.length) {
    finishRound();
  } else {
    showHud(true);
    startMission();
  }
}

function finishRound() {
  state.phase = 'done';
  state.detections = [];
  $('done-text').innerHTML = `별 ${ROUND_SIZE}개를 모았어요!<br>지금까지 모은 별: ⭐ ${state.stars}개`;
  $('done-screen').hidden = false;
  confetti($('confetti'), 120);
  say('You did it! Great job!');
}

// ---------------------------------------------------------------- 루프
async function detectLoop() {
  for (;;) {
    if (state.phase === 'mission' && !document.hidden) {
      try {
        state.detections = await detect(video);
      } catch (e) {
        console.warn(e);
      }
    }
    await wait(60);
  }
}

function frame(now) {
  const m = current();
  if (state.phase === 'mission' && m) {
    let matched = false;

    if (m.type === 'object') {
      const target = state.detections
        .filter((d) => d.class === m.cls && d.score >= OBJECT_MIN_SCORE)
        .sort((a, b) => b.score - a.score)[0];
      if (target) state.targetBox = target.bbox;
      matched = !!target;
    } else {
      if (now - state.lastColorCheck > 100) {
        state.colorRatio = centerColorRatio(video, m.color);
        state.lastColorCheck = now;
      }
      matched = state.colorRatio >= COLOR_MIN_RATIO;
    }

    if (matched) {
      state.lastSeen = now;
      state.holdStart ??= now;
    } else if (state.holdStart != null && now - state.lastSeen > GRACE_MS) {
      state.holdStart = null;
      state.targetBox = null;
    }
    state.progress = state.holdStart == null ? 0 : Math.min(1, (now - state.holdStart) / HOLD_MS);

    if (m.type === 'color') setReticleProgress(state.progress);

    if (state.progress >= 1) {
      succeed();
    } else if (state.nudges < 2 && now - state.missionStart > NUDGE_MS * (state.nudges + 1)) {
      state.nudges += 1;
      say(nudgeText(m));
    }
  }

  draw(now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- 그리기
function resize() {
  const rect = canvas.getBoundingClientRect();
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = rect.width;
  view.h = rect.height;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);

  // 조준 원 = 색 샘플 영역과 같은 크기
  const map = videoMap();
  if (map) {
    const px = Math.min(map.vw, map.vh) * SAMPLE_FRACTION * map.s;
    Object.assign($('reticle').style, { width: `${px}px`, height: `${px}px` });
  }
}

// object-fit: cover 로 잘린 비디오 → 화면 좌표 변환
function videoMap() {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh || !view.w) return null;
  const s = Math.max(view.w / vw, view.h / vh);
  return { s, vw, vh, ox: (view.w - vw * s) / 2, oy: (view.h - vh * s) / 2 };
}

const toScreen = ([x, y, w, h], m) => ({ x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s });

function draw(now) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  state.hitBoxes = [];
  if (state.phase !== 'mission') return;

  const map = videoMap();
  if (!map) return;
  const m = current();
  const flash = state.flash && state.flash.until > now ? state.flash.cls : null;

  for (const d of state.detections) {
    const r = toScreen(d.bbox, map);
    state.hitBoxes.push({ r, cls: d.class });
    const isTarget = m.type === 'object' && d.class === m.cls && d.score >= OBJECT_MIN_SCORE;
    if (!isTarget) drawLabel(r, labelFor(d.class), d.class === flash);
  }

  // 목표 물건은 맨 위에 (인식이 잠깐 끊겨도 grace 동안 유지)
  if (m.type === 'object' && state.targetBox) {
    drawTarget(toScreen(state.targetBox, map), m.word, state.progress, now);
  }
}

function roundRect(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(text, x, y, { size, bg, fg }) {
  ctx.font = `800 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
  const pad = size * 0.6;
  const h = size * 1.7;
  const w = ctx.measureText(text).width + pad * 2;
  x = Math.max(6, Math.min(x, view.w - w - 6));
  y = Math.max(6, Math.min(y, view.h - h - 6));
  roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + pad, y + h / 2 + 1);
  return { x, y, w, h };
}

function drawLabel(r, text, flashing) {
  ctx.lineWidth = flashing ? 5 : 2;
  ctx.strokeStyle = flashing ? '#ffd21f' : 'rgba(255,255,255,.7)';
  ctx.setLineDash(flashing ? [] : [8, 6]);
  roundRect(r.x, r.y, r.w, r.h, 14);
  ctx.stroke();
  ctx.setLineDash([]);
  const size = flashing ? 24 : 17;
  pill(text, r.x, r.y - size * 1.7 - 6, {
    size,
    bg: flashing ? '#ffd21f' : 'rgba(27,20,64,.78)',
    fg: flashing ? '#2a1f5c' : '#fff',
  });
}

function drawTarget(r, word, progress, now) {
  const pulse = 6 + Math.sin(now / 140) * 4;
  const x = r.x - pulse;
  const y = r.y - pulse;
  const w = r.w + pulse * 2;
  const h = r.h + pulse * 2;

  ctx.save();
  ctx.shadowColor = '#ffd21f';
  ctx.shadowBlur = 24;
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#ffd21f';
  roundRect(x, y, w, h, 20);
  ctx.stroke();
  ctx.restore();

  // 모서리 반짝이
  ctx.font = `${28 + Math.sin(now / 200) * 6}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([sx, sy]) => ctx.fillText('✨', sx, sy));
  ctx.textAlign = 'start';

  const p = pill(word, x, y - 54, { size: 26, bg: '#ffd21f', fg: '#2a1f5c' });

  // 유지 진행 바
  const barY = Math.min(y + h + 12, view.h - 22);
  const barW = Math.max(w, p.w);
  roundRect(x, barY, barW, 12, 6);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fill();
  if (progress > 0) {
    roundRect(x, barY, barW * progress, 12, 6);
    ctx.fillStyle = '#ffd21f';
    ctx.fill();
  }
}

// ---------------------------------------------------------------- UI 헬퍼
function setStatus(text) {
  $('start-status').textContent = text;
}

function showHud(on) {
  for (const id of ['hud', 'controls', 'round-dots']) $(id).hidden = !on;
}

function updateStars() {
  const el = $('stars');
  $('star-count').textContent = state.stars;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function renderDots() {
  $('round-dots').innerHTML = state.round
    .map((_, i) => `<i class="${i < state.idx ? 'done' : i === state.idx ? 'now' : ''}"></i>`)
    .join('');
}

function setReticleProgress(p) {
  $('reticle-progress').style.strokeDasharray = `${p * 100} 100`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
