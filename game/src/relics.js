// Relics: permanent treasures found in elite rooms, events and the shop.
// A relic is an id plus hooks the combat engine and run logic consult:
// onCombatStart, onTurnStart, onCombatEnd, onCardPlayed, onGoldEarned,
// and passive modifiers read when they apply.
export const RELIC_POOL = [
  {
    id: 'pearl-first-tide', name: 'Pearl of the First Tide', art: '🦪',
    text: 'On the first turn of each combat, gain +1 Energy.',
    rarity: 'common',
  },
  {
    id: 'coral-heart', name: 'Coral Heart', art: '❤️',
    text: 'After each combat, heal 6 HP.',
    rarity: 'common',
  },
  {
    id: 'barnacle-plate', name: 'Barnacle Plate', art: '🛡️',
    text: 'At the start of each combat, gain 6 Block.',
    rarity: 'common',
  },
  {
    id: 'lucky-doubloon', name: 'Lucky Doubloon', art: '🪙',
    text: 'Gain 30% more pearls from combat.',
    rarity: 'common',
  },
  {
    id: 'sunken-anchor', name: 'Sunken Anchor', art: '⚓',
    text: 'Raise your max HP by 8 and heal 8 HP.',
    rarity: 'uncommon',
  },
  {
    id: 'ink-vial', name: 'Ink Vial', art: '🧪',
    text: 'Poison you apply is increased by 1.',
    rarity: 'uncommon',
  },
  {
    id: 'sirens-locket', name: "Siren's Locket", art: '📿',
    text: 'The first attack you play each combat deals +4 damage.',
    rarity: 'uncommon',
  },
  {
    id: 'storm-lantern', name: 'Storm Lantern', art: '🏮',
    text: 'Enemies start combat with 2 Vulnerable.',
    rarity: 'uncommon',
  },
  {
    id: 'rusty-key', name: 'Rusty Key', art: '🗝️',
    text: 'Shop prices are 20% lower.',
    rarity: 'uncommon',
  },
  {
    id: 'mermaids-tear', name: "Mermaid's Tear", art: '💧',
    text: 'Whenever you play a Skill, heal 1 HP.',
    rarity: 'rare',
  },
  {
    id: 'tide-compass', name: 'Tide Compass', art: '🧭',
    text: 'Draw 1 extra card on the first turn of each combat.',
    rarity: 'rare',
  },
  {
    id: 'whale-bone', name: 'Whale Bone', art: '🦴',
    text: 'Rest sites heal 50% more.',
    rarity: 'rare',
  },
];

const BY_ID = new Map(RELIC_POOL.map((r) => [r.id, r]));

/** Look a relic up by id. */
export function relicDef(id) {
  return BY_ID.get(id) ?? null;
}

/** Does the run hold this relic? */
export function hasRelic(run, id) {
  return run.relics.includes(id);
}

/** A random relic the run does not already own. */
export function rollRelic(rng, owned) {
  const left = RELIC_POOL.filter((r) => !owned.includes(r.id));
  if (left.length === 0) return null;
  return left[Math.floor(rng() * left.length)];
}

/** Shop price of a relic, with the Rusty Key discount applied. */
export function relicPrice(run, def) {
  const base = def.rarity === 'rare' ? 175 : def.rarity === 'uncommon' ? 150 : 120;
  if (hasRelic(run, 'rusty-key')) return Math.round(base * 0.8);
  return base;
}

/** Shop price of a card, with the Rusty Key discount applied. */
export function discountedCardPrice(run, base) {
  if (hasRelic(run, 'rusty-key')) return Math.round(base * 0.8);
  return base;
}
