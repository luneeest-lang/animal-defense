// 큰 도트 그림 다듬기(§94): Scale2x(EPX)로 칸을 두 배로 나누며 대각선 계단 안쪽 모서리를 채운다.
// 첫 화면 대표 신수처럼 64칸 그림을 크게 보일 때만 쓴다(전투 화면 그림은 그대로).
// 입력·출력은 { data: RGBA 바이트, w, h }. 그림 밖은 -1(어떤 색과도 다름)로 본다.
export function scale2x({ data, w, h }) {
  const px = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    const i = (y * w + x) * 4;
    return ((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]) >>> 0;
  };
  const W = w * 2;
  const out = new Uint8ClampedArray(W * h * 2 * 4);
  const put = (x, y, sx, sy) => {
    const s = (sy * w + sx) * 4;
    out.set(data.subarray(s, s + 4), (y * W + x) * 4);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const A = px(x, y - 1); const B = px(x + 1, y); const C = px(x - 1, y); const D = px(x, y + 1);
      // 각 작은 칸은 자기 색 또는 옆 칸 색을 가져온다 (원본 좌표로 기억)
      put(2 * x, 2 * y, ...(C === A && C !== D && A !== B && A !== -1 ? [x, y - 1] : [x, y]));
      put(2 * x + 1, 2 * y, ...(A === B && A !== C && B !== D && B !== -1 ? [x + 1, y] : [x, y]));
      put(2 * x, 2 * y + 1, ...(D === C && D !== B && C !== A && C !== -1 ? [x - 1, y] : [x, y]));
      put(2 * x + 1, 2 * y + 1, ...(B === D && B !== A && D !== C && D !== -1 ? [x, y + 1] : [x, y]));
    }
  }
  return { data: out, w: W, h: h * 2 };
}

// 화면 점 크기: 원본 한 칸이 정수 개의 화면 점이 되도록 가장 가까운 배수로 (그래야 칸 크기가 고르다)
export const crispSize = (cssSize, dpr, art) => Math.max(art, Math.round((cssSize * dpr) / art) * art);
