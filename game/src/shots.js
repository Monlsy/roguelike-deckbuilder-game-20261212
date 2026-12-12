// Screenshot staging behind ?shot=title|combat|map|victory (with &seed=N).
// Each scene is built by playing the real rules forward from a fresh run, so
// the frame is what a real game looks like and the same seed always gives
// the same frame. Normal play never passes ?shot=, so this never runs for
// a player.
import { createRun, addCardToDeck, addRelic } from './run.js';
import { startCombat, playCard, firstAlive } from './combat.js';
import { createCardInstance } from './cards.js';
import { createEnemyInstance, ENEMY_TYPES } from './enemies.js';
import { availableNodes } from './map.js';
import { SCREEN_COMBAT, SCREEN_MAP, SCREEN_TITLE, SCREEN_VICTORY } from './main.js';

/** Walk the map forward `floors` rooms, taking the leftmost road each time. */
function walkMap(run, floors) {
  for (let i = 0; i < floors; i += 1) {
    const nodes = availableNodes(run.map, run.floor);
    const node = nodes[0];
    if (!node) break;
    node.done = true;
    run.map.currentId = node.id;
    run.floor += 1;
    run.stats.roomsCleared += 1;
  }
}

/**
 * Stage the named scene and return the screen it draws, plus the run and
 * combat (if any) it was built from. Any unknown name stages the title.
 */
export function stageShot(name, seed) {
  const run = createRun(seed);
  if (name === 'combat') {
    // A mid-run deck with interesting pages, then a real fight on floor 4.
    run.floor = 4;
    for (const id of ['harpoon', 'ink-spray', 'riptide', 'bubble-wall', 'double-current', 'kelp-wrap']) {
      addCardToDeck(run, createCardInstance(id));
    }
    walkMap(run, 3);
    run.floor = 4;
    const combat = startCombat(run, 4, 'combat');
    // Two foes read better than one: add a second if the roll gave a single.
    if (combat.enemies.length < 2) {
      const type = ENEMY_TYPES[Math.floor(run.rng() * ENEMY_TYPES.length)];
      combat.enemies.push(createEnemyInstance(type, run.rng, 4));
    }
    // Make sure Ink Spray is in the opening hand (swap it in from the draw
    // pile when the shuffle buried it), so the staged turn shows real damage.
    if (!combat.hand.some((c) => c.id === 'ink-spray')) {
      const inDraw = combat.drawPile.findIndex((c) => c.id === 'ink-spray');
      if (inDraw !== -1) {
        const last = combat.hand.length - 1;
        const swap = combat.hand[last];
        combat.hand[last] = combat.drawPile[inDraw];
        combat.drawPile[inDraw] = swap;
      }
    }
    // Play one real attack so the enemies show fresh damage and the hand
    // shows the tide spent — the frame is mid-turn, mid-fight.
    const ink = combat.hand.find((c) => c.id === 'ink-spray');
    if (ink) playCard(combat, ink.uid, firstAlive(combat)?.uid ?? null);
    return { screen: SCREEN_COMBAT, run, combat };
  }
  if (name === 'map') {
    walkMap(run, 3);
    run.floor = 4;
    run.gold = 87;
    addRelic(run, 'coral-heart');
    addRelic(run, 'barnacle-plate');
    return { screen: SCREEN_MAP, run, combat: null };
  }
  if (name === 'victory') {
    run.floor = 15;
    run.stats.kills = 23;
    run.stats.damageDealt = 612;
    run.stats.cardsPlayed = 148;
    run.stats.goldEarned = 431;
    run.stats.roomsCleared = 15;
    run.stats.turnsTaken = 61;
    run.stats.startedAt = Date.now() - 23 * 60 * 1000 - 40000;
    run.hp = 41;
    run.gold = 203;
    addRelic(run, 'coral-heart');
    addRelic(run, 'storm-lantern');
    addRelic(run, 'lucky-doubloon');
    run.won = true;
    run.over = true;
    return { screen: SCREEN_VICTORY, run, combat: null };
  }
  return { screen: SCREEN_TITLE, run, combat: null };
}
