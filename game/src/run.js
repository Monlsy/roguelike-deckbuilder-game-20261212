// A run: the player's health, pearls, deck, relics and place on the map,
// plus the statistics the victory and defeat screens report.
import { createSeededRandom } from './rng.js';
import { starterDeck } from './cards.js';
import { generateActMap } from './map.js';
import { hasRelic } from './relics.js';

let cardUid = 1;

/** Start a fresh run from a seed. */
export function createRun(seed) {
  const rng = createSeededRandom(seed);
  const run = {
    seed,
    rng,
    hp: 80,
    maxHp: 80,
    gold: 0,
    deck: starterDeck(),
    relics: [],
    map: generateActMap(rng),
    floor: 1,
    nodeType: null,
    stats: {
      kills: 0,
      damageDealt: 0,
      cardsPlayed: 0,
      turnsTaken: 0,
      goldEarned: 0,
      relicsFound: 0,
      roomsCleared: 0,
      startedAt: Date.now(),
    },
    over: false,
    won: false,
  };
  for (const card of run.deck) card.uid = cardUid += 1;
  return run;
}

/** Give the next fresh uid to a card instance. */
export function nextCardUid() {
  return (cardUid += 1);
}

/** Heal the player, never above max HP; returns the amount actually healed. */
export function healPlayer(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

/** Hurt the player; returns true when the run ends. */
export function hurtPlayer(run, amount) {
  run.hp = Math.max(0, run.hp - amount);
  return run.hp <= 0;
}

/** Add pearls, with the Lucky Doubloon bonus folded in by the caller. */
export function addGold(run, amount) {
  run.gold += amount;
  run.stats.goldEarned += amount;
}

/** Spend pearls; returns false when the player cannot afford it. */
export function spendGold(run, amount) {
  if (run.gold < amount) return false;
  run.gold -= amount;
  return true;
}

/** Add a card to the deck. */
export function addCardToDeck(run, card) {
  card.uid = nextCardUid();
  run.deck.push(card);
  return card;
}

/** Remove one card instance from the deck by uid. */
export function removeCardFromDeck(run, uid) {
  const index = run.deck.findIndex((c) => c.uid === uid);
  if (index === -1) return false;
  run.deck.splice(index, 1);
  return true;
}

/** Upgrade one card instance in place. */
export function upgradeCardInDeck(run, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (!card || card.upgraded) return false;
  card.upgraded = true;
  return true;
}

/** Add a relic, applying its on-pick effect. */
export function addRelic(run, relicId) {
  if (run.relics.includes(relicId)) return false;
  run.relics.push(relicId);
  run.stats.relicsFound += 1;
  if (relicId === 'sunken-anchor') {
    run.maxHp += 8;
    healPlayer(run, 8);
  }
  return true;
}

/** Rest-site healing, with the Whale Bone bonus. */
export function restHealAmount(run) {
  const base = Math.round(run.maxHp * 0.3);
  return hasRelic(run, 'whale-bone') ? Math.round(base * 1.5) : base;
}

/** How long this run has lasted, in whole seconds. */
export function runDurationSeconds(run) {
  return Math.max(1, Math.round((Date.now() - run.stats.startedAt) / 1000));
}

/** Human time for the run summary, mm:ss. */
export function formatDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
