// The creatures of the Drowned Archive. Each enemy is a small pattern machine:
// a list of moves it cycles through, each move naming an intent the player
// sees before the hit lands. Intents: attack (number), block, weak, vuln,
// poison, heal, strength.
export const ENEMY_TYPES = [
  {
    id: 'ink-squid', name: 'Ink Squid', art: '🦑', hp: [24, 30], gold: [12, 18],
    moves: [
      { kind: 'attack', value: 6 },
      { kind: 'attack', value: 7 },
      { kind: 'weak', value: 1 },
      { kind: 'attack', value: 7 },
    ],
  },
  {
    id: 'drowned-sailor', name: 'Drowned Sailor', art: '🧟', hp: [28, 34], gold: [13, 19],
    moves: [
      { kind: 'attack', value: 7 },
      { kind: 'blockAttack', value: 5, block: 8 },
      { kind: 'vuln', value: 1 },
      { kind: 'attack', value: 8 },
    ],
  },
  {
    id: 'coral-crab', name: 'Coral Crab', art: '🦀', hp: [34, 40], gold: [14, 20],
    moves: [
      { kind: 'block', value: 10 },
      { kind: 'attack', value: 8 },
      { kind: 'multi', value: 6, hits: 2 },
      { kind: 'attack', value: 8 },
    ],
  },
  {
    id: 'glow-eel', name: 'Glow Eel', art: '🐍', hp: [20, 26], gold: [11, 17],
    moves: [
      { kind: 'multi', value: 5, hits: 2 },
      { kind: 'poison', value: 3 },
      { kind: 'attack', value: 7 },
    ],
  },
  {
    id: 'barnacle-brute', name: 'Barnacle Brute', art: '🪨', hp: [40, 48], gold: [15, 21],
    moves: [
      { kind: 'attack', value: 10 },
      { kind: 'block', value: 12 },
      { kind: 'attackWeak', value: 7, weak: 1 },
      { kind: 'attack', value: 9 },
    ],
  },
  {
    id: 'siren-shade', name: 'Siren Shade', art: '👻', hp: [30, 36], gold: [14, 20],
    moves: [
      { kind: 'attackVuln', value: 6, vuln: 1 },
      { kind: 'attack', value: 8 },
      { kind: 'drain', value: 5, heal: 5 },
      { kind: 'attack', value: 8 },
    ],
  },
  {
    id: 'kelp-stalker', name: 'Kelp Stalker', art: '🌿', hp: [26, 32], gold: [13, 19],
    moves: [
      { kind: 'poison', value: 4 },
      { kind: 'attack', value: 7 },
      { kind: 'attack', value: 9 },
    ],
  },
  {
    id: 'abyssal-jelly', name: 'Abyssal Jelly', art: '🪼', hp: [22, 28], gold: [12, 18],
    moves: [
      { kind: 'attack', value: 6 },
      { kind: 'weak', value: 2 },
      { kind: 'multi', value: 4, hits: 3 },
    ],
  },
];

export const ELITE_TYPES = [
  {
    id: 'leviathan-spawn', name: 'Leviathan Spawn', art: '🐋', hp: [56, 64], gold: [35, 45], elite: true,
    moves: [
      { kind: 'attack', value: 11 },
      { kind: 'multi', value: 7, hits: 2 },
      { kind: 'blockAttack', value: 6, block: 14 },
      { kind: 'attack', value: 11 },
    ],
  },
  {
    id: 'drowned-captain', name: 'The Drowned Captain', art: '🏴‍☠️', hp: [60, 68], gold: [38, 48], elite: true,
    moves: [
      { kind: 'attackWeak', value: 10, weak: 1 },
      { kind: 'attack', value: 11 },
      { kind: 'multi', value: 7, hits: 2 },
      { kind: 'strength', value: 2 },
      { kind: 'attack', value: 10 },
    ],
  },
];

export const BOSS_TYPE = {
  id: 'sunken-king', name: 'The Sunken King', art: '👑', hp: [85, 85], gold: [0, 0], boss: true,
  moves: [
    { kind: 'attack', value: 11 },
    { kind: 'multi', value: 7, hits: 2 },
    { kind: 'blockAttack', value: 10, block: 15 },
    { kind: 'attackVuln', value: 8, vuln: 2 },
    { kind: 'strength', value: 2 },
    { kind: 'attack', value: 12 },
  ],
};

const ALL_BY_ID = new Map(
  [...ENEMY_TYPES, ...ELITE_TYPES, BOSS_TYPE].map((e) => [e.id, e]),
);

/** Look an enemy type up by id. */
export function enemyType(id) {
  return ALL_BY_ID.get(id) ?? null;
}

let enemyUid = 1;

/** A live enemy instance with rolled HP and its first intent chosen. */
export function createEnemyInstance(type, rng, floor = 1) {
  const hp = type.hp[0] + Math.floor(rng() * (type.hp[1] - type.hp[0] + 1));
  const scale = 1 + Math.max(0, floor - 1) * 0.02;
  const maxHp = Math.round(hp * scale);
  const enemy = {
    uid: enemyUid += 1,
    typeId: type.id,
    name: type.name,
    art: type.art,
    hp: maxHp,
    maxHp,
    block: 0,
    moveIndex: Math.floor(rng() * type.moves.length),
    intent: null,
    statuses: { weak: 0, vulnerable: 0, poison: 0, strength: 0 },
    elite: !!type.elite,
    boss: !!type.boss,
    dead: false,
  };
  chooseNextIntent(enemy, rng);
  return enemy;
}

/** Roll the enemy's next intent from its move pattern. */
export function chooseNextIntent(enemy, rng) {
  const type = enemyType(enemy.typeId);
  const move = type.moves[enemy.moveIndex % type.moves.length];
  enemy.moveIndex += 1;
  // The boss grows stronger as the fight drags on.
  const bonus = enemy.boss ? Math.floor(enemy.moveIndex / 6) * 0 : 0;
  enemy.intent = { ...move, bonus };
  return enemy.intent;
}

/** Pick an encounter for a floor: early floors are kinder, later ones crowd. */
export function pickEncounter(rng, floor, kind) {
  if (kind === 'boss') return [createEnemyInstance(BOSS_TYPE, rng, floor)];
  if (kind === 'elite') {
    const type = ELITE_TYPES[Math.floor(rng() * ELITE_TYPES.length)];
    return [createEnemyInstance(type, rng, floor)];
  }
  const pool = ENEMY_TYPES;
  const roll = rng();
  // Floors 1-2 always face one foe; pairs arrive gradually, trios only deep.
  if (floor <= 2 || roll < 0.6) {
    return [createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor)];
  }
  if (floor <= 5 || roll < 0.9) {
    return [
      createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor),
      createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor),
    ];
  }
  return [
    createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor),
    createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor),
    createEnemyInstance(pool[Math.floor(rng() * pool.length)], rng, floor),
  ];
}

/** Gold an encounter drops, rolled from its members. */
export function encounterGold(rng, enemies) {
  let total = 0;
  for (const e of enemies) {
    const type = enemyType(e.typeId);
    total += type.gold[0] + Math.floor(rng() * (type.gold[1] - type.gold[0] + 1));
  }
  return total;
}

/** Human words for an intent, shown under the enemy. */
export function intentLabel(intent) {
  switch (intent.kind) {
    case 'attack': return `Attacks for ${intent.value}`;
    case 'multi': return `Attacks ${intent.hits}× for ${intent.value}`;
    case 'block': return `Gains ${intent.value} Block`;
    case 'blockAttack': return `Blocks ${intent.block}, attacks for ${intent.value}`;
    case 'weak': return `Applies ${intent.value} Weak`;
    case 'vuln': return `Applies ${intent.value} Vulnerable`;
    case 'attackWeak': return `Attacks for ${intent.value}, applies Weak`;
    case 'attackVuln': return `Attacks for ${intent.value}, applies Vulnerable`;
    case 'poison': return `Applies ${intent.value} Poison`;
    case 'drain': return `Attacks for ${intent.value}, heals ${intent.heal}`;
    case 'strength': return `Gains ${intent.value} Strength`;
    default: return 'Acts';
  }
}

/** The glyph and style class for an intent. */
export function intentGlyph(intent) {
  switch (intent.kind) {
    case 'attack': case 'multi': case 'attackWeak': case 'attackVuln': case 'drain':
      return { glyph: '⚔️', cls: 'attack' };
    case 'block': case 'blockAttack':
      return { glyph: '🛡️', cls: 'block' };
    case 'weak': case 'vuln': case 'poison':
      return { glyph: '☠️', cls: 'debuff' };
    default:
      return { glyph: '✦', cls: 'buff' };
  }
}
