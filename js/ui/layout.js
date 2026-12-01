// 맵(16x10칸)을 주어진 자리(CSS 픽셀)에 비율을 지켜 최대한 크게 맞춘다.
// 자리가 세로로 길면 맵을 90도 돌려(10:16) 그린다. 결과는 항상 자리 안에 들어간다.
const MAX_WIDTH = { landscape: 1100, portrait: 560 };

// cols·rows: 맵 칸 수. 세로로 긴 맵(세로 시험판 7x10)은 어느 화면에서도 돌리지 않는다.
// portrait: 맵을 90도 돌려 그리는지 (가로 맵을 세로 화면에 그릴 때만)
export function fitBoard(availWidth, availHeight, cols = 16, rows = 10) {
  const portrait = availHeight > availWidth && cols > rows;
  const ratio = portrait ? rows / cols : cols / rows; // 가로 / 세로
  // 세로 맵은 높이에 맞춰 커지게 폭 제한을 두지 않는다(돌린 가로 맵만 휴대폰 폭 제한)
  const cap = portrait ? MAX_WIDTH.portrait : rows > cols ? Infinity : MAX_WIDTH.landscape;
  const width = Math.floor(Math.min(availWidth, availHeight * ratio, cap));
  return { width: Math.max(0, width), height: Math.max(0, Math.floor(width / ratio)), portrait };
}
