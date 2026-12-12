// The combat engine: turns, energy, hands, intents, statuses and damage.
// It is pure game logic — it returns event objects ({ kind, ... }) and the
// renderer in render.js turns them into floating numbers, shakes and sounds,
// so the rules can be tested without a browser.
import { shuffled, randomInt } from './rng.js';
import {
  cardDef, cardNumbers, createCardInstance, rollCardReward,
} from './cards.js';
import {
  chooseNextIntent, encounterGold, pickEncounter,
} from './enemies.js';
import { hasRelic, rollRelic } from './relics.js';
import { addGold, healPlayer } from './run.js';

export const HAND_SIZE = 5;
export const BASE_ENERGY = 3;

/** Begin a combat on this floor. kind is 'combat', 'elite' or 'boss'. */
export function startCombat(run, floor, kind) {
  const rng = run.rng;
  const enemies = pickEncounter(rng, floor, kind);
  const combat = {
    run,
    floor,
    kind,
    enemies,
    drawPile: shuffled(rng, run.deck.slice()),
    discardPile: [],
    exhaustPile: [],
    hand: [],
    energy: BASE_ENERGY,
    maxEnergy: BASE_ENERGY,
    turn: 0,
    block: 0,
    statuses: { weak: 0, vulnerable: 0, poison: 0, strength: 0, thorns: 0 },
    powers: { blockPerTurn: 0, poisonPerTurn: 0 },
    phase: 'player',
    selectedUid: enemies[0].uid,
    locketUsed: false,
    log: [],
  };
  if (hasRelic(run, 'storm-lantern')) {
    for (const e of enemies) e.statuses.vulnerable += 2;
  }
  if (hasRelic(run, 'barnacle-plate')) combat.block += 6;
  startPlayerTurn(combat);
  return combat;
}

/** The first alive enemy, used as the default target. */
export function firstAlive(combat) {
  return combat.enemies.find((e) => !e.dead) ?? null;
}

/** The enemy the player has selected, or the first alive one. */
export function selectedEnemy(combat) {
  const found = combat.enemies.find((e) => e.uid === combat.selectedUid && !e.dead);
  return found ?? firstAlive(combat);
}

/** Draw n cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(combat, n) {
  const events = [];
  for (let i = 0; i < n; i += 1) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = shuffled(combat.run.rng, combat.discardPile);
      combat.discardPile = [];
      events.push({ kind: 'shuffle' });
    }
    const card = combat.drawPile.pop();
    combat.hand.push(card);
    events.push({ kind: 'draw', uid: card.uid });
  }
  return events;
}

/** Start of the player's turn: energy, block reset, powers, poison, draw. */
export function startPlayerTurn(combat) {
  const run = combat.run;
  combat.turn += 1;
  combat.phase = 'player';
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  if (combat.turn === 1 && hasRelic(run, 'pearl-first-tide')) combat.energy += 1;
  const events = [{ kind: 'turn', turn: combat.turn }];
  // Poison on the player ticks at the start of the turn.
  if (combat.statuses.poison > 0) {
    const amount = combat.statuses.poison;
    combat.statuses.poison = Math.max(0, combat.statuses.poison - 1);
    events.push(...hurtPlayer(combat, amount, true));
  }
  if (combat.statuses.weak > 0) combat.statuses.weak -= 1;
  if (combat.statuses.vulnerable > 0) combat.statuses.vulnerable -= 1;
  if (combat.powers.blockPerTurn > 0) {
    combat.block += combat.powers.blockPerTurn;
    events.push({ kind: 'block', amount: combat.powers.blockPerTurn, target: 'player' });
  }
  if (combat.powers.poisonPerTurn > 0) {
    for (const e of combat.enemies) {
      if (!e.dead) events.push(...applyPoisonToEnemy(combat, e, combat.powers.poisonPerTurn));
    }
  }
  const draw = combat.turn === 1 && hasRelic(run, 'tide-compass') ? HAND_SIZE + 1 : HAND_SIZE;
  events.push(...drawCards(combat, draw));
  combat.log.push(`Turn ${combat.turn} — ${combat.energy} tide, ${combat.hand.length} cards in hand.`);
  return events;
}

/** Can this card be played right now? */
export function canPlay(combat, card) {
  if (combat.phase !== 'player') return false;
  const def = cardDef(card.id);
  return combat.energy >= def.cost;
}

/** Play a card from the hand. Returns the events it caused. */
export function playCard(combat, cardUid, targetUid = null) {
  const index = combat.hand.findIndex((c) => c.uid === cardUid);
  if (index === -1) return [{ kind: 'error', message: 'That card is not in your hand.' }];
  const card = combat.hand[index];
  const def = cardDef(card.id);
  if (combat.phase !== 'player') return [{ kind: 'error', message: 'It is not your turn.' }];
  if (combat.energy < def.cost) return [{ kind: 'error', message: 'Not enough tide.' }];
  const nums = cardNumbers(card);
  combat.energy -= def.cost;
  combat.hand.splice(index, 1);
  combat.run.stats.cardsPlayed += 1;
  const events = [{ kind: 'played', uid: card.uid, name: def.name, cost: def.cost }];
  const target = targetUid
    ? combat.enemies.find((e) => e.uid === targetUid && !e.dead)
    : selectedEnemy(combat);

  switch (def.effect) {
    case 'damage': events.push(...damageEnemy(combat, target, nums.damage, card)); break;
    case 'damageMulti':
      for (let i = 0; i < nums.hits; i += 1) events.push(...damageEnemy(combat, target, nums.damage, card));
      break;
    case 'damageVuln':
      events.push(...damageEnemy(combat, target, nums.damage, card));
      if (target) events.push(...applyVulnToEnemy(combat, target, nums.vulnerable));
      break;
    case 'damageAll':
      for (const e of combat.enemies) if (!e.dead) events.push(...damageEnemy(combat, e, nums.damage, card));
      break;
    case 'damageHeal':
      events.push(...damageEnemy(combat, target, nums.damage, card));
      events.push(...healCombatPlayer(combat, nums.heal));
      break;
    case 'damageDraw':
      events.push(...damageEnemy(combat, target, nums.damage, card));
      events.push(...drawCards(combat, nums.draw));
      break;
    case 'damageBlock':
      events.push(...damageEnemy(combat, target, nums.damage, card));
      combat.block += nums.block;
      events.push({ kind: 'block', amount: nums.block, target: 'player' });
      break;
    case 'damageAllWeak':
      for (const e of combat.enemies) if (!e.dead) events.push(...damageEnemy(combat, e, nums.damage, card));
      for (const e of combat.enemies) if (!e.dead) events.push(...applyWeakToEnemy(combat, e, nums.weak));
      break;
    case 'damageAllDraw':
      for (const e of combat.enemies) if (!e.dead) events.push(...damageEnemy(combat, e, nums.damage, card));
      events.push(...drawCards(combat, nums.draw));
      break;
    case 'block':
      combat.block += nums.block;
      events.push({ kind: 'block', amount: nums.block, target: 'player' });
      break;
    case 'draw':
      events.push(...drawCards(combat, nums.draw));
      break;
    case 'drawBlock':
      events.push(...drawCards(combat, nums.draw));
      combat.block += nums.block;
      events.push({ kind: 'block', amount: nums.block, target: 'player' });
      break;
    case 'weak':
      if (target) events.push(...applyWeakToEnemy(combat, target, nums.weak));
      break;
    case 'vulnAll':
      for (const e of combat.enemies) if (!e.dead) events.push(...applyVulnToEnemy(combat, e, nums.vulnerable));
      break;
    case 'poison':
      if (target) events.push(...applyPoisonToEnemy(combat, target, nums.poison));
      break;
    case 'heal':
      events.push(...healCombatPlayer(combat, nums.heal));
      break;
    case 'energyDraw':
      combat.energy += nums.energy;
      events.push({ kind: 'energy', amount: nums.energy });
      events.push(...drawCards(combat, nums.draw));
      break;
    case 'strength':
      combat.statuses.strength += nums.strength;
      events.push({ kind: 'strength', amount: nums.strength, target: 'player' });
      break;
    case 'powerBlock':
      combat.powers.blockPerTurn += nums.block;
      events.push({ kind: 'power', name: def.name });
      break;
    case 'powerPoison':
      combat.powers.poisonPerTurn += nums.poison;
      events.push({ kind: 'power', name: def.name });
      break;
    case 'powerStrength':
      combat.statuses.strength += nums.strength;
      events.push({ kind: 'strength', amount: nums.strength, target: 'player' });
      break;
    case 'powerThorns':
      combat.statuses.thorns += nums.thorns;
      events.push({ kind: 'power', name: def.name });
      break;
    default:
      break;
  }
  if (def.kind === 'skill' && hasRelic(combat.run, 'mermaids-tear')) {
    events.push(...healCombatPlayer(combat, 1));
  }
  if (def.exhaust) combat.exhaustPile.push(card);
  else combat.discardPile.push(card);
  checkDeaths(combat, events);
  return events;
}

/** Deal damage to one enemy, applying Strength, Weak and Vulnerable. */
export function damageEnemy(combat, enemy, base, card = null) {
  if (!enemy || enemy.dead) return [];
  let amount = base + combat.statuses.strength;
  if (combat.statuses.weak > 0) amount = Math.floor(amount * 0.75);
  if (enemy.statuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  // Siren's Locket: the first attack of the combat hits +4 harder.
  if (card && cardDef(card.id).kind === 'attack' && hasRelic(combat.run, 'sirens-locket') && !combat.locketUsed) {
    amount += 4;
    combat.locketUsed = true;
  }
  amount = Math.max(0, amount);
  const absorbed = Math.min(enemy.block, amount);
  enemy.block -= absorbed;
  const dealt = amount - absorbed;
  enemy.hp -= dealt;
  combat.run.stats.damageDealt += dealt;
  return [{ kind: 'damage', target: 'enemy', uid: enemy.uid, amount: dealt, blocked: absorbed }];
}

/** Hurt the player, through Block first. `poison` skips the on-hit effects. */
export function hurtPlayer(combat, amount, poison = false) {
  let hit = amount;
  if (combat.statuses.vulnerable > 0 && !poison) hit = Math.floor(hit * 1.5);
  const absorbed = Math.min(combat.block, hit);
  combat.block -= absorbed;
  const dealt = hit - absorbed;
  const run = combat.run;
  run.hp -= dealt;
  const events = [{ kind: 'damage', target: 'player', amount: dealt, blocked: absorbed }];
  if (dealt > 0 && combat.statuses.thorns > 0 && !poison) {
    const foe = firstAlive(combat);
    if (foe) events.push(...damageEnemy(combat, foe, combat.statuses.thorns));
  }
  if (run.hp <= 0) {
    run.hp = 0;
    combat.phase = 'lost';
    events.push({ kind: 'defeat' });
  }
  return events;
}

/** Heal the player during combat. */
export function healCombatPlayer(combat, amount) {
  const healed = healPlayer(combat.run, amount);
  return healed > 0 ? [{ kind: 'heal', amount: healed, target: 'player' }] : [];
}

export function applyWeakToEnemy(combat, enemy, amount) {
  if (!enemy || enemy.dead) return [];
  enemy.statuses.weak += amount;
  return [{ kind: 'status', status: 'weak', amount, target: 'enemy', uid: enemy.uid }];
}

export function applyVulnToEnemy(combat, enemy, amount) {
  if (!enemy || enemy.dead) return [];
  enemy.statuses.vulnerable += amount;
  return [{ kind: 'status', status: 'vulnerable', amount, target: 'enemy', uid: enemy.uid }];
}

export function applyPoisonToEnemy(combat, enemy, amount) {
  if (!enemy || enemy.dead) return [];
  const bonus = hasRelic(combat.run, 'ink-vial') ? 1 : 0;
  enemy.statuses.poison += amount + bonus;
  return [{ kind: 'status', status: 'poison', amount: amount + bonus, target: 'enemy', uid: enemy.uid }];
}

/** Mark dead enemies and record kills. */
export function checkDeaths(combat, events) {
  for (const e of combat.enemies) {
    if (!e.dead && e.hp <= 0) {
      e.dead = true;
      e.hp = 0;
      combat.run.stats.kills += 1;
      events.push({ kind: 'kill', uid: e.uid, name: e.name });
    }
  }
  if (combat.enemies.every((e) => e.dead) && combat.phase === 'player') {
    combat.phase = 'won';
    events.push({ kind: 'victory' });
  }
}

/** One enemy takes its turn: poison ticks, then its intent lands. */
export function enemyAct(combat, enemy) {
  const events = [];
  if (enemy.dead) return events;
  // Poison ticks at the start of the enemy's action.
  if (enemy.statuses.poison > 0) {
    const tick = enemy.statuses.poison;
    enemy.statuses.poison = Math.max(0, enemy.statuses.poison - 1);
    enemy.hp -= tick;
    combat.run.stats.damageDealt += tick;
    events.push({ kind: 'poisonTick', uid: enemy.uid, amount: tick });
    checkDeaths(combat, events);
    if (enemy.dead) return events;
  }
  const intent = enemy.intent;
  const strength = enemy.statuses.strength;
  const weakFactor = enemy.statuses.weak > 0 ? 0.75 : 1;
  const atk = (base) => Math.max(0, Math.floor((base + strength) * weakFactor));
  switch (intent.kind) {
    case 'attack':
      events.push(...hurtPlayer(combat, atk(intent.value)));
      break;
    case 'multi':
      for (let i = 0; i < intent.hits; i += 1) {
        if (combat.phase === 'lost') break;
        events.push(...hurtPlayer(combat, atk(intent.value)));
      }
      break;
    case 'block':
      enemy.block += intent.value;
      events.push({ kind: 'block', amount: intent.value, target: 'enemy', uid: enemy.uid });
      break;
    case 'blockAttack':
      enemy.block += intent.block;
      events.push({ kind: 'block', amount: intent.block, target: 'enemy', uid: enemy.uid });
      events.push(...hurtPlayer(combat, atk(intent.value)));
      break;
    case 'weak':
      combat.statuses.weak += intent.value;
      events.push({ kind: 'status', status: 'weak', amount: intent.value, target: 'player' });
      break;
    case 'vuln':
      combat.statuses.vulnerable += intent.value;
      events.push({ kind: 'status', status: 'vulnerable', amount: intent.value, target: 'player' });
      break;
    case 'attackWeak':
      events.push(...hurtPlayer(combat, atk(intent.value)));
      combat.statuses.weak += intent.weak;
      events.push({ kind: 'status', status: 'weak', amount: intent.weak, target: 'player' });
      break;
    case 'attackVuln':
      events.push(...hurtPlayer(combat, atk(intent.value)));
      combat.statuses.vulnerable += intent.vuln;
      events.push({ kind: 'status', status: 'vulnerable', amount: intent.vuln, target: 'player' });
      break;
    case 'poison':
      combat.statuses.poison += intent.value;
      events.push({ kind: 'status', status: 'poison', amount: intent.value, target: 'player' });
      break;
    case 'drain': {
      events.push(...hurtPlayer(combat, atk(intent.value)));
      const healed = Math.min(intent.heal, enemy.maxHp - enemy.hp);
      enemy.hp += healed;
      events.push({ kind: 'heal', amount: healed, target: 'enemy', uid: enemy.uid });
      break;
    }
    case 'strength':
      enemy.statuses.strength += intent.value;
      events.push({ kind: 'strength', amount: intent.value, target: 'enemy', uid: enemy.uid });
      break;
    default:
      break;
  }
  if (enemy.statuses.weak > 0) enemy.statuses.weak -= 1;
  if (enemy.statuses.vulnerable > 0) enemy.statuses.vulnerable -= 1;
  chooseNextIntent(enemy, combat.run.rng);
  checkDeaths(combat, events);
  return events;
}

/** End the player's turn: discard the hand, then every enemy acts. */
export function endPlayerTurn(combat) {
  combat.run.stats.turnsTaken += 1;
  combat.phase = 'enemy';
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  return [{ kind: 'endTurn' }];
}

/** The spoils of a won combat: pearls, card choices, and a relic for elites. */
export function combatRewards(combat) {
  const rng = combat.run.rng;
  let gold = encounterGold(rng, combat.enemies);
  if (hasRelic(combat.run, 'lucky-doubloon')) gold = Math.round(gold * 1.3);
  const reward = { gold, cards: rollCardReward(rng, 3), relic: null };
  if (combat.kind === 'elite') {
    const relic = rollRelic(rng, combat.run.relics);
    if (relic) reward.relic = relic;
  }
  return reward;
}

/** Apply the gold and the Coral Heart heal of a won combat. */
export function claimCombatGold(combat, reward) {
  addGold(combat.run, reward.gold);
  if (hasRelic(combat.run, 'coral-heart')) healPlayer(combat.run, 6);
}
