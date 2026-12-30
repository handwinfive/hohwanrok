// 기기와 관계없는 공통 값
export const APP = {
  title: '호환록', stage: '1-1', saveVersion: 1,
  viewH: 390, stepMs: 1000 / 60, maxScale: 2, scaleSteps: [2, 1.6, 1.3, 1],
  cameraUp: 0.44,          // 주인공이 놓이는 화면 높이 비율. 0.5보다 작으면 위쪽
  autosaveMs: 15000,
  edgePx: 24,              // 뒤로 가기 쓸기와 겹치지 않게 비우는 화면 끝
  buttons: {               // 공격 단추 중심에서의 거리(px)와 지름
    anchor: [66, 58], attack: 76,
    dodge: { at: [-92, 16], d: 60 },
    skill: [{ at: [-100, -56], d: 56 }, { at: [-52, -104], d: 56 }, { at: [14, -112], d: 56 }],
    ult: { at: [-124, -126], d: 64 },
  },
  stick: { radius: 52, dead: 0.14 },
};
