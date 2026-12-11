// 성공 효과음(WebAudio)과 폭죽(DOM)
let actx = null;

/** 사용자 탭 안에서 한 번 호출해야 iOS 에서 소리가 난다 */
export function unlockAudio() {
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch {
    actx = null;
  }
}

export function chime() {
  if (!actx) return;
  const t0 = actx.currentTime + 0.02;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    const t = t0 + i * 0.11;
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(actx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

const COLORS = ['#ffd21f', '#ff5c8a', '#3ccf4e', '#3a7bff', '#ff8a1f', '#b06bff'];

export function confetti(container, count = 70) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}vw`;
    p.style.background = COLORS[i % COLORS.length];
    p.style.setProperty('--dx', `${(Math.random() * 2 - 1) * 30}vw`);
    p.style.setProperty('--rot', `${Math.random() * 1080 - 540}deg`);
    p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
    p.style.animationDelay = `${Math.random() * 0.3}s`;
    p.addEventListener('animationend', () => p.remove());
    container.appendChild(p);
  }
}
