// 타격감 수치. 시간은 ms, 거리는 화면 높이 390 기준 px, 찌그러짐은 %.
// 타격 시험장에서 바꾼 값은 저장 슬롯(set)에 따로 저장되고, 이 파일은 기본값으로 남는다.
export const TIER_ORDER = ['light', 'mid', 'strong', 'crit', 'boss'];

export const FEEL = {
  light:  { name: '약',     windup: 60,  active: 50, recover: 140, freeze: 0,   stop: 40,  shake: 1, shakeMs: 60,  knock: 8,  flash: 40,  squash: 8,  debris: 3,  vib: [] },
  mid:    { name: '중',     windup: 110, active: 70, recover: 220, freeze: 40,  stop: 70,  shake: 3, shakeMs: 100, knock: 26, flash: 60,  squash: 15, debris: 7,  vib: [10] },
  strong: { name: '강',     windup: 180, active: 80, recover: 320, freeze: 70,  stop: 100, shake: 5, shakeMs: 160, knock: 64, flash: 80,  squash: 25, debris: 14, vib: [20] },
  crit:   { name: '치명',   freeze: 100, stop: 120, shake: 7, shakeMs: 200, knock: 90, flash: 90,  squash: 30, debris: 20, vib: [30] },
  boss:   { name: '약점',   freeze: 120, stop: 120, shake: 9, shakeMs: 300, knock: 0,  flash: 100, squash: 12, debris: 30, vib: [40, 30, 60], slow: 0.25, slowMs: 500 },
};

// 슬라이더로 바꿀 수 있는 항목: [키, 이름, 최소, 최대, 간격, 단위]
export const FEEL_FIELDS = [
  ['windup', '준비', 0, 400, 10, 'ms'], ['active', '타격', 20, 200, 10, 'ms'], ['recover', '회수', 0, 600, 10, 'ms'],
  ['freeze', '전체 멈춤', 0, 200, 5, 'ms'], ['stop', '맞은 적 멈춤', 0, 300, 5, 'ms'],
  ['shake', '흔들림', 0, 16, 0.5, 'px'], ['shakeMs', '흔들림 시간', 0, 500, 10, 'ms'],
  ['knock', '밀림', 0, 160, 2, 'px'], ['flash', '흰 번쩍임', 0, 200, 5, 'ms'],
  ['squash', '찌그러짐', 0, 50, 1, '%'], ['debris', '파편', 0, 40, 1, '개'],
  ['vib', '진동', 0, 80, 5, 'ms'], ['slowMs', '느린 화면', 0, 1200, 50, 'ms'],
];

export const RULES = {
  weight: { light: 1.0, normal: 0.6, heavy: 0.2, boss: 0 },
  freezeCapMs: 200, freezeWindowMs: 1000,   // 전체 멈춤은 1초에 합계 200ms까지
  bufferMs: 130,                            // 멈춤과 회수 중 입력 기억
  screenFlashPerSec: 3,                     // 화면 전체 번쩍임 횟수 제한
  burst: { windowMs: 400, over: 6 },        // 0.4초 안에 6마리를 넘게 잡으면 큰 먹 번짐
  combo: { resetMs: 2500, steps: [10, 30, 60, 100] },
  mergeNumberMs: 500,                       // 같은 적의 피해 숫자를 합치는 시간
  numberSize: { light: 14, mid: 18, strong: 22, crit: 28, boss: 28 },
  aimAssistDeg: 30, critMul: 1.6, pitchJitter: 0.06,
  maxEnemies: 60, maxParticles: 220, maxAttackers: 5,
  playerHurtInvulMs: 450,
  bossSlowGapMs: 3000,                      // 느린 화면이 연달아 나오지 않게 하는 간격
};
