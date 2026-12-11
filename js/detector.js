// COCO-SSD 사물 인식 (tf, cocoSsd 는 index.html 의 CDN 스크립트가 만든 전역)
// 기본은 빠른 lite 모델. 정확도가 더 필요하면 주소 뒤에 ?model=mobilenet_v2
let model = null;

export async function loadDetector() {
  if (model) return model;
  const base = new URLSearchParams(location.search).get('model') || 'lite_mobilenet_v2';
  await tf.ready();
  model = await cocoSsd.load({ base });
  return model;
}

/** @returns {Promise<Array<{bbox:[number,number,number,number], class:string, score:number}>>} 비디오 픽셀 좌표 */
export async function detect(video) {
  if (!model || video.readyState < 2 || !video.videoWidth) return [];
  return model.detect(video, 10, 0.5);
}
