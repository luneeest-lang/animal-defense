// 맵(16x10칸)을 주어진 자리(CSS 픽셀)에 비율을 지켜 최대한 크게 맞춘다.
// 자리가 세로로 길면 맵을 90도 돌려(10:16) 그린다. 결과는 항상 자리 안에 들어간다.
const MAX_WIDTH = { landscape: 1100, portrait: 560 };

// cols·rows: 맵 칸 수. 세로로 긴 맵(세로 시험판 8x10)은 어느 화면에서도 돌리지 않는다.
// portrait: 맵을 90도 돌려 그리는지 (가로 맵을 세로 화면에 그릴 때만)
export function fitBoard(availWidth, availHeight, cols = 16, rows = 10) {
  const portrait = availHeight > availWidth && cols > rows;
  const ratio = portrait ? rows / cols : cols / rows; // 가로 / 세로
  // 세로 맵은 높이에 맞춰 커지게 폭 제한을 두지 않는다(돌린 가로 맵만 휴대폰 폭 제한)
  const cap = portrait ? MAX_WIDTH.portrait : rows > cols ? Infinity : MAX_WIDTH.landscape;
  const width = Math.floor(Math.min(availWidth, availHeight * ratio, cap));
  return { width: Math.max(0, width), height: Math.max(0, Math.floor(width / ratio)), portrait };
}

// 전투 화면(§129): 위는 보스 체력 막대, 아래는 필살기 단추가 설 자리(px).
// 폭에 비해 높이가 짧은 화면(주소창이 있는 브라우저, 작은 폰)은 덜 비워 맵을 폭에 가깝게 키운다(§133).
// 기준(높이/폭 2.1)은 css/style.css의 (min-aspect-ratio: 10/21)과 같다
export const battleRooms = (viewWidth, viewHeight) => (viewHeight / viewWidth <= 2.1 ? [28, 50] : [44, 68]);

// 맵이 놓일 자리. 좌우로 6px씩 남겨 가장자리 발판의 먹선이 잘리지 않게 한다 (§87)
export function placeBoard(width, height, [viewWidth, viewHeight], cols, rows) {
  const [top, bottom] = battleRooms(viewWidth, viewHeight);
  const room = height - top - bottom;
  const fit = fitBoard(width - 12, room, cols, rows);
  return { x: Math.floor((width - fit.width) / 2), y: top + Math.floor((room - fit.height) / 2), ...fit };
}
