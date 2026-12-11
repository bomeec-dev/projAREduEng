// 화면 중앙(조준 원 안)의 색이 목표색인지 판정한다.
export const SAMPLE_FRACTION = 0.25; // 짧은 변 대비 샘플 영역 크기 (조준 원 크기와 동일)

const HUE = {
  red: (h) => h < 15 || h >= 340,
  yellow: (h) => h >= 40 && h < 70,
  green: (h) => h >= 75 && h < 165,
  blue: (h) => h >= 190 && h < 255,
};

const N = 48;
const canvas = document.createElement('canvas');
canvas.width = canvas.height = N;
const ctx = canvas.getContext('2d', { willReadFrequently: true });

/** 중앙 영역 중 목표색 픽셀 비율 (0~1) */
export function centerColorRatio(video, color) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const test = HUE[color];
  if (!vw || !vh || !test) return 0;

  const size = Math.min(vw, vh) * SAMPLE_FRACTION;
  ctx.drawImage(video, (vw - size) / 2, (vh - size) / 2, size, size, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data;

  // 원 안쪽 픽셀만 센다
  const c = (N - 1) / 2;
  const r2 = (N / 2) ** 2;
  let hit = 0;
  let total = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if ((x - c) ** 2 + (y - c) ** 2 > r2) continue;
      const i = (y * N + x) * 4;
      total++;
      const [h, s, v] = rgbToHsv(d[i], d[i + 1], d[i + 2]);
      // 채도·명도가 낮은 픽셀(피부, 회색, 그림자)은 제외
      if (s > 0.45 && v > 0.25 && test(h)) hit++;
    }
  }
  return total ? hit / total : 0;
}

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? delta / max : 0, max];
}
