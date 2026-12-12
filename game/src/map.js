// The act map: 15 floors from the Shallows down to the Sunken King's hall.
// Each floor is a row of rooms; rooms link to 1-2 rooms on the next floor, so
// every run takes a different road. Floor 15 is always the boss.
import { randomInt, shuffled } from './rng.js';

export const TOTAL_FLOORS = 15;
export const BOSS_FLOOR = 15;

export const FLOOR_NAMES = {
  1: 'The Shallows', 2: 'The Shallows', 3: 'The Shallows', 4: 'The Shallows',
  5: 'Kelp Forest', 6: 'Kelp Forest', 7: 'Kelp Forest', 8: 'Kelp Forest',
  9: 'The Trench', 10: 'The Trench', 11: 'The Trench', 12: 'The Trench',
  13: 'The Archive', 14: 'The Archive', 15: "The King's Hall",
};

export const NODE_TYPES = {
  combat: { label: 'Battle', glyph: '⚔️', color: '#ff6b5e' },
  elite: { label: 'Elite', glyph: '💀', color: '#b78df0' },
  rest: { label: 'Rest', glyph: '🔥', color: '#5fd68a' },
  shop: { label: 'Shop', glyph: '🛒', color: '#f2c14e' },
  event: { label: 'Mystery', glyph: '❓', color: '#57b8e8' },
  boss: { label: 'Boss', glyph: '👑', color: '#f2c14e' },
};

function roomTypesForFloor(floor, rng) {
  if (floor === 1 || floor === 2) return ['combat'];
  if (floor === 5 || floor === 10) return ['shop'];
  if (floor === 6 || floor === 11) return ['elite'];
  if (floor === 8 || floor === 13) return ['rest'];
  // Ordinary floors: mostly combat, sometimes a mystery or a rest.
  const roll = rng();
  if (roll < 0.62) return ['combat'];
  if (roll < 0.82) return ['event'];
  return ['rest'];
}

/** Build the whole act map from a seed. */
export function generateActMap(rng) {
  const rows = [];
  let idCounter = 0;
  for (let floor = 1; floor <= TOTAL_FLOORS; floor += 1) {
    const isBoss = floor === BOSS_FLOOR;
    const count = isBoss ? 1 : randomInt(rng, 2, 3);
    const row = [];
    const types = isBoss ? ['boss'] : roomTypesForFloor(floor, rng);
    for (let i = 0; i < count; i += 1) {
      const type = isBoss ? 'boss' : types[Math.floor(rng() * types.length)];
      // Spread rooms across the map width with a little jitter.
      const x = count === 1 ? 50 : 12 + (76 * i) / (count - 1) + (rng() * 6 - 3);
      row.push({
        id: `n${idCounter += 1}`,
        floor,
        x: Math.max(6, Math.min(94, x)),
        type,
        children: [],
        done: false,
        available: false,
      });
    }
    rows.push(row);
  }
  // Link each room to 1-2 rooms on the next floor, nearest in x.
  for (let f = 0; f < rows.length - 1; f += 1) {
    const row = rows[f];
    const next = rows[f + 1];
    for (const node of row) {
      const sorted = next.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      const linkCount = next.length === 1 ? 1 : (rng() < 0.6 ? 1 : 2);
      node.children = sorted.slice(0, linkCount).map((n) => n.id);
    }
    // Every room on the next floor needs at least one parent.
    for (const child of next) {
      const hasParent = row.some((n) => n.children.includes(child.id));
      if (!hasParent) {
        const nearest = row.slice().sort((a, b) => Math.abs(a.x - child.x) - Math.abs(b.x - child.x))[0];
        nearest.children.push(child.id);
      }
    }
  }
  return { rows, currentId: null };
}

/** Find a node in the map by id. */
export function findNode(map, id) {
  for (const row of map.rows) {
    for (const node of row) if (node.id === id) return node;
  }
  return null;
}

/** The rooms the player may enter right now. */
export function availableNodes(map, floor) {
  const row = map.rows[floor - 1];
  if (!row) return [];
  if (floor === 1) return row.slice();
  if (!map.currentId) return [];
  const current = findNode(map, map.currentId);
  if (!current) return [];
  return row.filter((n) => current.children.includes(n.id));
}

/** Mark the rooms on the current floor available or not, for rendering. */
export function markAvailability(map, floor) {
  const avail = new Set(availableNodes(map, floor).map((n) => n.id));
  for (const row of map.rows) {
    for (const node of row) node.available = avail.has(node.id);
  }
}

/** The floors the map shows: past floors, the current floor, and the road ahead. */
export function visibleFloors(map, floor) {
  return map.rows.filter((row) => row[0].floor <= floor + 2);
}
