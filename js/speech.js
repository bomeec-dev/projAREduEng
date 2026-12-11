// Web Speech API 래퍼. iOS 는 첫 발화가 사용자 탭 안에서 일어나야 소리가 난다.
const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
let voice = null;

function pickVoice() {
  const voices = speechSynthesis.getVoices();
  const en = voices.filter((v) => /^en[-_]US/i.test(v.lang));
  voice =
    en.find((v) => /Samantha|Google US English|Ava|Allison|Female/i.test(v.name)) ??
    en[0] ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null;
}

export function initSpeech() {
  if (!supported) return;
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

export function stopSpeech() {
  if (supported) speechSynthesis.cancel();
}

/** 아이에게 맞춘 느리고 밝은 목소리로 읽는다. 끝나면 resolve. */
export function say(text, { rate = 0.85, pitch = 1.15 } = {}) {
  return new Promise((resolve) => {
    if (!supported) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    // 일부 브라우저는 onend 가 안 오는 경우가 있어 안전 타임아웃
    const timer = setTimeout(resolve, 1500 + text.length * 120);
    u.onend = u.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    speechSynthesis.speak(u);
  });
}
