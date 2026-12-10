// 전투 화면 둥근 다음 웨이브 버튼의 상태(§71 2단계): 그리기와 떼어 시험할 수 있게 계산만 한다
import { CONFIG } from '../core/game.js';

// { enabled, left: 남은 초(=보너스 골드), frac: 고리 비율 0~1 }
export function waveButton(game) {
  const waiting = game.status === 'running' && game.countdown !== null && !game.cardChoices && !game.traitChoice;
  if (!waiting) return { enabled: false, left: 0, frac: 0 };
  const total = game.waveNumber === 0 ? CONFIG.firstCountdown : CONFIG.waveGap;
  return { enabled: true, left: Math.ceil(game.countdown), frac: Math.max(0, Math.min(1, game.countdown / total)) };
}
