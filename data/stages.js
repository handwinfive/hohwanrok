// 배경(지도). ground는 바닥 색과 결, obstacles는 부딪히는 것, props는 장식.
export const STAGES = {
  lab: {
    name: '타격 시험장', w: 1150, h: 760, start: [575, 400],
    ground: { paper: '#e8dcc0', wash: '#b9a988', grass: '#6d6a4e', seed: 7 },
    obstacles: [
      { rig: 'rock', x: 260, y: 220, r: 27 }, { rig: 'rock', x: 900, y: 560, r: 27 },
      { rig: 'post', x: 860, y: 200, r: 10 }, { rig: 'post', x: 300, y: 580, r: 10 },
    ],
    border: { rig: 'bamboo', gap: 46 },
  },
};
