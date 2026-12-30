// 잡몹. 예고(tele)는 잡몹 300ms, 정예 500ms 이상.
export const ENEMIES = {
  dog: { name: '들개', weightName: '가벼움', weight: 'light', rig: 'dog', r: 13, hp: 28, speed: 128, circle: 74,
    attack: { kind: 'lunge', tele: 320, range: 84, dist: 100, ms: 230, width: 24, dmg: 6, cd: 1900, recover: 350 } },
  dokkaebi: { name: '도깨비', weightName: '보통', weight: 'normal', rig: 'dokkaebi', r: 15, hp: 60, speed: 84, circle: 46,
    attack: { kind: 'slam', tele: 480, range: 58, offset: 36, radius: 42, dmg: 12, cd: 2600, recover: 500 } },
  boar: { name: '멧돼지', weightName: '무거움', weight: 'heavy', rig: 'boar', r: 22, hp: 130, speed: 62, circle: 130,
    attack: { kind: 'lunge', tele: 620, range: 230, dist: 330, ms: 820, width: 40, dmg: 20, cd: 3800, recover: 600, wallStun: 1500 } },
};
// 성능 시험과 60마리 소환에서 쓰는 섞는 비율
export const LAB_MIX = [['dog', 38], ['dokkaebi', 14], ['boar', 8]];
