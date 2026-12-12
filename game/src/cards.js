// The card pool of Tidebound. Every card is a page torn from the Drowned
// Archive: ink, tide, salt and song. A card definition is data; the combat
// engine in combat.js applies its effect by kind and numbers, so adding a
// card never means touching the engine.
//
// Fields: id, name, cost, kind (attack | skill | power), art (glyph),
// effect (what combat.js does), base / upgraded numbers, text pieces the
// renderer formats, rarity (starter | common | uncommon | rare), flavor.
export const CARD_KINDS = ['attack', 'skill', 'power'];

export const CARD_POOL = [
  // ---- Starter cards (also appear as rewards) ----
  {
    id: 'tide-slash', name: 'Tide Slash', cost: 1, kind: 'attack', art: '🌊',
    effect: 'damage', damage: 6, damageUp: 9,
    text: 'Deal <b>6</b> damage.', textUp: 'Deal <b>9</b> damage.',
    rarity: 'starter', flavor: 'The tide cuts sharper than any blade.',
  },
  {
    id: 'shell-guard', name: 'Shell Guard', cost: 1, kind: 'skill', art: '🐚',
    effect: 'block', block: 6, blockUp: 9,
    text: 'Gain <b>6</b> Block.', textUp: 'Gain <b>9</b> Block.',
    rarity: 'starter', flavor: 'A shell remembers every wave it survived.',
  },
  {
    id: 'tide-pull', name: 'Tide Pull', cost: 1, kind: 'skill', art: '🌀',
    effect: 'draw', draw: 2, drawUp: 3,
    text: 'Draw <b>2</b> cards.', textUp: 'Draw <b>3</b> cards.',
    rarity: 'starter', flavor: 'The current brings what you need.',
  },
  // ---- Common attacks ----
  {
    id: 'harpoon', name: 'Harpoon', cost: 1, kind: 'attack', art: '🔱',
    effect: 'damage', damage: 8, damageUp: 11,
    text: 'Deal <b>8</b> damage.', textUp: 'Deal <b>11</b> damage.',
    rarity: 'common', flavor: 'One throw, one catch.',
  },
  {
    id: 'coral-shard', name: 'Coral Shard', cost: 0, kind: 'attack', art: '🪸',
    effect: 'damage', damage: 3, damageUp: 5,
    text: 'Deal <b>3</b> damage.', textUp: 'Deal <b>5</b> damage.',
    rarity: 'common', flavor: 'Sharp, pink, and entirely unfair.',
  },
  {
    id: 'double-current', name: 'Double Current', cost: 1, kind: 'attack', art: '〰️',
    effect: 'damageMulti', damage: 4, hits: 2, damageUp: 6,
    text: 'Deal <b>4</b> damage twice.', textUp: 'Deal <b>6</b> damage twice.',
    rarity: 'common', flavor: 'Two waves, one shore.',
  },
  {
    id: 'piercing-eel', name: 'Piercing Eel', cost: 1, kind: 'attack', art: '🐍',
    effect: 'damageVuln', damage: 5, vulnerable: 2, damageUp: 8, vulnerableUp: 3,
    text: 'Deal <b>5</b> damage. Apply <b>2</b> Vulnerable.',
    textUp: 'Deal <b>8</b> damage. Apply <b>3</b> Vulnerable.',
    rarity: 'common', flavor: 'It finds the soft places.',
  },
  {
    id: 'ink-spray', name: 'Ink Spray', cost: 1, kind: 'attack', art: '🦑',
    effect: 'damageAll', damage: 4, damageUp: 7,
    text: 'Deal <b>4</b> damage to ALL enemies.', textUp: 'Deal <b>7</b> damage to ALL enemies.',
    rarity: 'common', flavor: 'Dark water hides a dark hand.',
  },
  {
    id: 'abyssal-bite', name: 'Abyssal Bite', cost: 1, kind: 'attack', art: '🦷',
    effect: 'damageHeal', damage: 7, heal: 2, damageUp: 10, healUp: 4,
    text: 'Deal <b>7</b> damage. Heal <b>2</b> HP.',
    textUp: 'Deal <b>10</b> damage. Heal <b>4</b> HP.',
    rarity: 'common', flavor: 'Take a little back from the deep.',
  },
  // ---- Common skills ----
  {
    id: 'bubble-wall', name: 'Bubble Wall', cost: 1, kind: 'skill', art: '🫧',
    effect: 'block', block: 8, blockUp: 11,
    text: 'Gain <b>8</b> Block.', textUp: 'Gain <b>11</b> Block.',
    rarity: 'common', flavor: 'Soft to the touch. Harder than stone.',
  },
  {
    id: 'lantern-light', name: 'Lantern Light', cost: 0, kind: 'skill', art: '🏮',
    effect: 'drawBlock', draw: 1, block: 2, drawUp: 2, blockUp: 4,
    text: 'Draw <b>1</b> card. Gain <b>2</b> Block.',
    textUp: 'Draw <b>2</b> cards. Gain <b>4</b> Block.',
    rarity: 'common', flavor: 'Light keeps the dark polite.',
  },
  {
    id: 'kelp-wrap', name: 'Kelp Wrap', cost: 1, kind: 'skill', art: '🌿',
    effect: 'weak', weak: 2, weakUp: 3,
    text: 'Apply <b>2</b> Weak.', textUp: 'Apply <b>3</b> Weak.',
    rarity: 'common', flavor: 'Hold still. It only tangles the rude.',
  },
  {
    id: 'ink-cloud', name: 'Ink Cloud', cost: 1, kind: 'skill', art: '☁️',
    effect: 'poison', poison: 3, poisonUp: 5,
    text: 'Apply <b>3</b> Poison.', textUp: 'Apply <b>5</b> Poison.',
    rarity: 'common', flavor: 'Breathe it in. Regret it slowly.',
  },
  {
    id: 'mend-scales', name: 'Mend Scales', cost: 1, kind: 'skill', art: '💧',
    effect: 'heal', heal: 5, healUp: 8,
    text: 'Heal <b>5</b> HP.', textUp: 'Heal <b>8</b> HP.',
    rarity: 'common', flavor: 'Salt water closes what salt water opened.',
  },
  {
    id: 'deep-breath', name: 'Deep Breath', cost: 0, kind: 'skill', art: '🫁',
    effect: 'energyDraw', energy: 1, draw: 1, exhaust: true,
    text: 'Gain <b>1</b> Energy. Draw <b>1</b> card. Exhaust.',
    textUp: 'Gain <b>1</b> Energy. Draw <b>2</b> cards. Exhaust.', drawUp: 2,
    rarity: 'common', flavor: 'One good breath is worth a chest of air.',
  },
  // ---- Uncommon ----
  {
    id: 'riptide', name: 'Riptide', cost: 2, kind: 'attack', art: '🌪️',
    effect: 'damageDraw', damage: 12, draw: 1, damageUp: 16, drawUp: 2,
    text: 'Deal <b>12</b> damage. Draw <b>1</b> card.',
    textUp: 'Deal <b>16</b> damage. Draw <b>2</b> cards.',
    rarity: 'uncommon', flavor: 'The sea gives, and the sea takes back.',
  },
  {
    id: 'anchor-slam', name: 'Anchor Slam', cost: 2, kind: 'attack', art: '⚓',
    effect: 'damageBlock', damage: 14, block: 4, damageUp: 18, blockUp: 8,
    text: 'Deal <b>14</b> damage. Gain <b>4</b> Block.',
    textUp: 'Deal <b>18</b> damage. Gain <b>8</b> Block.',
    rarity: 'uncommon', flavor: 'Drop the anchor. End the argument.',
  },
  {
    id: 'storm-surge', name: 'Storm Surge', cost: 2, kind: 'attack', art: '⛈️',
    effect: 'damageAll', damage: 10, damageUp: 14,
    text: 'Deal <b>10</b> damage to ALL enemies.', textUp: 'Deal <b>14</b> damage to ALL enemies.',
    rarity: 'uncommon', flavor: 'When the storm comes, everyone gets wet.',
  },
  {
    id: 'whirlpool', name: 'Whirlpool', cost: 2, kind: 'attack', art: '🌀',
    effect: 'damageAllWeak', damage: 6, weak: 1, damageUp: 9, weakUp: 2,
    text: 'Deal <b>6</b> damage to ALL enemies. Apply <b>1</b> Weak to ALL enemies.',
    textUp: 'Deal <b>9</b> damage to ALL enemies. Apply <b>2</b> Weak to ALL enemies.',
    rarity: 'uncommon', flavor: 'Round and round, and down you go.',
  },
  {
    id: 'sirens-song', name: "Siren's Song", cost: 1, kind: 'skill', art: '🎵',
    effect: 'vulnAll', vulnerable: 2, vulnerableUp: 3,
    text: 'Apply <b>2</b> Vulnerable to ALL enemies.',
    textUp: 'Apply <b>3</b> Vulnerable to ALL enemies.',
    rarity: 'uncommon', flavor: 'Beautiful. That is the whole trap.',
  },
  {
    id: 'current-dance', name: 'Current Dance', cost: 1, kind: 'skill', art: '💃',
    effect: 'drawBlock', draw: 2, block: 3, drawUp: 3, blockUp: 6,
    text: 'Draw <b>2</b> cards. Gain <b>3</b> Block.',
    textUp: 'Draw <b>3</b> cards. Gain <b>6</b> Block.',
    rarity: 'uncommon', flavor: 'Move with the water, never against it.',
  },
  {
    id: 'gather-strength', name: 'Gather Strength', cost: 1, kind: 'skill', art: '💪',
    effect: 'strength', strength: 2, strengthUp: 3, exhaust: true,
    text: 'Gain <b>2</b> Strength. Exhaust.',
    textUp: 'Gain <b>3</b> Strength. Exhaust.',
    rarity: 'uncommon', flavor: 'The deep makes you stronger, or it makes you gone.',
  },
  // ---- Rare ----
  {
    id: 'leviathan-call', name: 'Leviathan Call', cost: 3, kind: 'attack', art: '🐋',
    effect: 'damage', damage: 24, damageUp: 32,
    text: 'Deal <b>24</b> damage.', textUp: 'Deal <b>32</b> damage.',
    rarity: 'rare', flavor: 'Something very old answers.',
  },
  {
    id: 'tidal-wave', name: 'Tidal Wave', cost: 3, kind: 'attack', art: '🌊',
    effect: 'damageAllDraw', damage: 12, draw: 2, damageUp: 16, drawUp: 3,
    text: 'Deal <b>12</b> damage to ALL enemies. Draw <b>2</b> cards.',
    textUp: 'Deal <b>16</b> damage to ALL enemies. Draw <b>3</b> cards.',
    rarity: 'rare', flavor: 'The whole ocean, all at once.',
  },
  {
    id: 'pressure-aura', name: 'Pressure Aura', cost: 1, kind: 'power', art: '💠',
    effect: 'powerBlock', block: 3, blockUp: 5,
    text: 'At the start of your turn, gain <b>3</b> Block.',
    textUp: 'At the start of your turn, gain <b>5</b> Block.',
    rarity: 'uncommon', flavor: 'The deep presses in — and holds you up.',
  },
  {
    id: 'venom-glands', name: 'Venom Glands', cost: 2, kind: 'power', art: '🧪',
    effect: 'powerPoison', poison: 2, poisonUp: 3,
    text: 'At the start of your turn, apply <b>2</b> Poison to ALL enemies.',
    textUp: 'At the start of your turn, apply <b>3</b> Poison to ALL enemies.',
    rarity: 'rare', flavor: 'A gift from the ink squids. Do not ask how.',
  },
  {
    id: 'berserk-current', name: 'Berserk Current', cost: 2, kind: 'power', art: '🔥',
    effect: 'powerStrength', strength: 2, strengthUp: 3,
    text: 'Gain <b>2</b> Strength.', textUp: 'Gain <b>3</b> Strength.',
    rarity: 'rare', flavor: 'Ride the current, or be ridden by it.',
  },
  {
    id: 'salt-ward', name: 'Salt Ward', cost: 1, kind: 'power', art: '🛡️',
    effect: 'powerThorns', thorns: 3, thornsUp: 5,
    text: 'Whenever an enemy attacks you, deal <b>3</b> damage back.',
    textUp: 'Whenever an enemy attacks you, deal <b>5</b> damage back.',
    rarity: 'uncommon', flavor: 'Touch the archivist, taste the salt.',
  },
];

const BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));

/** Look a card definition up by id. */
export function cardDef(id) {
  return BY_ID.get(id) ?? null;
}

/** A fresh playable copy of a card (an instance carries its own upgrade state). */
export function createCardInstance(id, upgraded = false) {
  const def = cardDef(id);
  if (!def) return null;
  return { uid: 0, id, upgraded };
}

/** The numbers a card instance actually uses, upgraded or not. */
export function cardNumbers(card) {
  const def = cardDef(card.id);
  const up = card.upgraded;
  const n = { ...def };
  if (up) {
    if (def.damageUp !== undefined) n.damage = def.damageUp;
    if (def.blockUp !== undefined) n.block = def.blockUp;
    if (def.drawUp !== undefined) n.draw = def.drawUp;
    if (def.healUp !== undefined) n.heal = def.healUp;
    if (def.weakUp !== undefined) n.weak = def.weakUp;
    if (def.vulnerableUp !== undefined) n.vulnerable = def.vulnerableUp;
    if (def.poisonUp !== undefined) n.poison = def.poisonUp;
    if (def.strengthUp !== undefined) n.strength = def.strengthUp;
    if (def.thornsUp !== undefined) n.thorns = def.thornsUp;
  }
  return n;
}

/** The rules text a card shows, upgraded or not. */
export function cardText(card) {
  const def = cardDef(card.id);
  return card.upgraded && def.textUp ? def.textUp : def.text;
}

/** The starter deck: 5 Tide Slashes, 4 Shell Guards, 1 Tide Pull. */
export function starterDeck() {
  const ids = [
    'tide-slash', 'tide-slash', 'tide-slash', 'tide-slash', 'tide-slash',
    'shell-guard', 'shell-guard', 'shell-guard', 'shell-guard',
    'tide-pull',
  ];
  return ids.map((id) => createCardInstance(id));
}

/** Three distinct reward cards, weighted toward commons, with rares rarer. */
export function rollCardReward(rng, count = 3) {
  const pool = CARD_POOL.filter((c) => c.rarity !== 'starter');
  const weights = { common: 55, uncommon: 32, rare: 13 };
  const chosen = [];
  let guard = 0;
  while (chosen.length < count && guard < 200) {
    guard += 1;
    let total = 0;
    for (const c of pool) total += weights[c.rarity] ?? 10;
    let roll = rng() * total;
    let pick = pool[0];
    for (const c of pool) {
      roll -= weights[c.rarity] ?? 10;
      if (roll <= 0) { pick = c; break; }
    }
    if (!chosen.some((c) => c.id === pick.id)) chosen.push(pick);
  }
  return chosen;
}

/** Cards the shop stocks, from the non-starter pool. */
export function rollShopCards(rng, count = 4) {
  const pool = CARD_POOL.filter((c) => c.rarity !== 'starter');
  const out = [];
  const copy = pool.slice();
  while (out.length < count && copy.length > 0) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
}

/** Shop price for a card by rarity. */
export function cardPrice(def) {
  if (def.rarity === 'rare') return 78;
  if (def.rarity === 'uncommon') return 58;
  return 45;
}
