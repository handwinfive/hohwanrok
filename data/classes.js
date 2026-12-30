// 직업. 기술의 kind는 엔진(js/actions.js)이 아는 동작이고, 나머지는 모두 수치다.
// 새 직업(도사, 자객, 꼭두장이, 만신)은 여기에 항목과 art.js 그림을 더하면 고르기 화면에 나타난다.
export const CLASSES = {
  woldo: {
    name: '차돌', job: '월도수', blurb: '느리고 무겁게 맞선다. 맞을수록 기세가 오른다.',
    rig: 'chadol', weaponRig: 'woldo', hp: 100, atk: 20, crit: 0.08, speed: 148, tempo: 1.4, radius: 12,
    resource: { name: '기세', kind: 'bar', max: 100, onHurt: 12, onHit: 3, onHitMax: 9, onGuard: 6 },
    ultGain: { hit: 1.2, kill: 2.5, hurt: 3 },
    attack: {
      kind: 'combo', label: '베기', resetMs: 700,
      steps: [
        { tier: 'light',  dmg: 1.0, range: 84,  arc: 130, swing: 1,  step: 8,  trail: 'light' },
        { tier: 'mid',    dmg: 1.5, range: 92,  arc: 150, swing: -1, step: 12, trail: 'mid' },
        { tier: 'strong', dmg: 2.6, range: 106, arc: 170, swing: 1,  step: 24, trail: 'strong', crack: true },
      ],
    },
    dodge: { kind: 'dodge', label: '구르기', ms: 340, dist: 104, invulMs: 220, cd: 900, spin: true },
    skills: [
      { id: 'sweep', kind: 'melee', label: '휩쓸기', tier: 'strong', cd: 4000, dmg: 2.4, range: 112, arc: 180, swing: 1, step: 0, trail: 'strong',
        empower: { cost: 20, arc: 360, dmg: 3.0, activeMs: 200 } },
      { id: 'charge', kind: 'charge', label: '돌파', tier: 'mid', endTier: 'strong', cd: 5500, dmg: 1.2, endDmg: 2.2, dist: 190, ms: 300, width: 34 },
      { id: 'guard', kind: 'guard', label: '버티기', tier: 'strong', cd: 7000, ms: 1200, dmg: 2.0, absorb: 3.0, range: 120, arc: 360, trail: 'strong' },
    ],
    ult: { id: 'collapse', kind: 'leap', label: '산 무너뜨리기', short: '산\n무너\n뜨리기', tier: 'crit', dmg: 7, airMs: 620, height: 130 },
  },
  archer: {
    name: '은새', job: '궁수', blurb: '거리를 벌리고 멈춰 겨눈다. 때를 맞추면 꿰뚫는다.',
    rig: 'eunsae', weaponRig: 'bow', hp: 100, atk: 20, crit: 0.08, speed: 164, tempo: 0.8, radius: 11,
    resource: { name: '집중', kind: 'pips', max: 5, onHurt: -2, onPerfect: 1, dmgPer: 0.06 },
    ultGain: { hit: 1.6, kill: 2.5, hurt: 3 },
    attack: {
      kind: 'draw', label: '활', fullMs: 700, perfectMs: 120, tapMs: 180, moveMul: 0.4,
      shots: {
        quick:   { tier: 'light',  dmg: 0.8, speed: 560, range: 300, pierce: 0 },
        half:    { tier: 'mid',    dmg: 1.5, speed: 680, range: 400, pierce: 0 },
        full:    { tier: 'strong', dmg: 2.6, speed: 800, range: 520, pierce: 0 },
        perfect: { tier: 'strong', dmg: 3.2, speed: 940, range: 640, pierce: 99, focus: 1, gold: true },
      },
    },
    dodge: { kind: 'dodge', label: '미끄럼', ms: 380, dist: 150, invulMs: 220, cd: 1100, readyFull: true },
    skills: [
      { id: 'pyeonjeon', kind: 'shot', label: '편전', tier: 'strong', cd: 5000, dmg: 2.4, perResource: 0.9, spendAll: true, critAt: 4, speed: 1300, range: 1400, pierce: 99, art: 'dart', gold: true, width: 12 },
      { id: 'snare', kind: 'trap', label: '올무', tier: 'light', cd: 6500, dmg: 0.6, throwDist: 74, radius: 54, armMs: 200, lifeMs: 9000, holdMs: 2600 },
      { id: 'backshot', kind: 'shot', label: '물러쏘기', tier: 'mid', cd: 4500, dmg: 1.3, count: 3, spread: 14, speed: 700, range: 340, pierce: 0, back: 96, backMs: 220, invulMs: 160 },
    ],
    ult: { id: 'rain', kind: 'rain', label: '화살비', tier: 'mid', dmg: 1.1, ms: 5000, everyMs: 90, radius: 84, hitRadius: 30, moveSpeed: 300, guardMul: 0.4 },
  },
};
export const CLASS_ORDER = ['woldo', 'archer'];
