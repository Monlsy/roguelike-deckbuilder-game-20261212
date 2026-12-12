// Boot and the one state machine for Tidebound: title, map, combat, reward,
// shop, rest, event, victory and defeat. Input (mouse and keyboard) arrives
// here; rules live in combat.js, run.js and map.js; painting lives in
// render.js; sound lives in audio.js.
//
// ?seed=N fixes the run's seed. ?shot=title|combat|map|victory (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRun, addCardToDeck, addRelic, healPlayer, spendGold, upgradeCardInDeck, removeCardFromDeck, restHealAmount } from './run.js';
import {
  startCombat, playCard, canPlay, endPlayerTurn, enemyAct,
  startPlayerTurn, combatRewards, claimCombatGold, selectedEnemy,
} from './combat.js';
import { cardDef, cardPrice, rollShopCards } from './cards.js';
import { rollRelic, relicPrice, discountedCardPrice } from './relics.js';
import {
  renderTitle, renderMap, renderCombat, renderReward, renderShop, renderRest,
  renderEvent, renderVictory, renderDefeat, renderDeckOverlay, renderHelpOverlay,
  closeOverlay, updateHud, hideHud, toast, floatingText, shakeScreen, announce,
  EVENTS,
} from './render.js';
import { ensureAudio, playSfx, startMusic, toggleMute, isMuted } from './audio.js';
import { stageShot } from './shots.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_SHOP = 'shop';
export const SCREEN_REST = 'rest';
export const SCREEN_EVENT = 'event';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

const BEST_KEY = 'tidebound-best-v1';
const ENEMY_ACT_DELAY_MS = 700;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** The whole game state, kept in one place. */
const game = {
  screen: SCREEN_TITLE,
  run: null,
  combat: null,
  reward: null,
  shop: null,
  event: null,
  node: null,
  enemyActing: false,
  overlayOpen: false,
};

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { runs: 0, wins: 0, bestFloor: 0 };
    const parsed = JSON.parse(raw);
    return { runs: parsed.runs | 0, wins: parsed.wins | 0, bestFloor: parsed.bestFloor | 0 };
  } catch {
    return { runs: 0, wins: 0, bestFloor: 0 };
  }
}

function saveBest(patch) {
  try {
    const best = { ...readBest(), ...patch };
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage can be off: the best line then lasts this visit only.
  }
}

/* ---------------- screen flow ---------------- */

function showTitle() {
  game.screen = SCREEN_TITLE;
  game.run = null;
  game.combat = null;
  hideHud();
  renderTitle(readBest(), {
    onStart: () => {
      ensureAudio();
      startMusic();
      playSfx('map');
      startRun();
    },
    onHelp: () => renderHelpOverlay({ onClose: closeOverlayAndResume }),
  });
  announce('Tidebound. Begin the dive to start a run.');
}

function startRun() {
  const best = readBest();
  saveBest({ runs: best.runs + 1 });
  // Every dive gets its own fresh seed; the ?seed= value is only the first dive's.
  game.run = createRun(Math.floor(Math.random() * 4294967296));
  game.screen = SCREEN_MAP;
  updateHud(game.run);
  renderMap(game.run, { onNode: enterNode });
  announce('Map. Choose your first room.');
}

function enterNode(node) {
  const run = game.run;
  if (!node.available) return;
  ensureAudio();
  playSfx('map');
  game.node = node;
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    game.combat = startCombat(run, node.floor, node.type);
    game.screen = SCREEN_COMBAT;
    updateHud(run);
    renderCombat(game.combat, combatHandlers());
    announce(`Combat on floor ${node.floor}. ${game.combat.enemies.map((e) => e.name).join(', ')}.`);
  } else if (node.type === 'shop') {
    openShop();
  } else if (node.type === 'rest') {
    game.screen = SCREEN_REST;
    renderRest(run, { onRest: restChoice });
  } else if (node.type === 'event') {
    game.event = EVENTS[Math.floor(run.rng() * EVENTS.length)];
    game.screen = SCREEN_EVENT;
    renderEvent(run, game.event, { onEventChoice: eventChoice });
  }
}

/** The current room is done: step to the next floor and show the map. */
function completeNode() {
  const run = game.run;
  if (game.node) {
    game.node.done = true;
    run.map.currentId = game.node.id;
    game.node = null;
  }
  run.floor += 1;
  run.stats.roomsCleared += 1;
  game.screen = SCREEN_MAP;
  updateHud(run);
  renderMap(run, { onNode: enterNode });
}

function endRun(won) {
  const run = game.run;
  run.over = true;
  run.won = won;
  const best = readBest();
  saveBest({
    wins: best.wins + (won ? 1 : 0),
    bestFloor: Math.max(best.bestFloor, run.floor),
  });
  updateHud(run);
  if (won) {
    game.screen = SCREEN_VICTORY;
    playSfx('victory');
    renderVictory(run, { onRestart: startRun, onTitle: showTitle });
    announce('Victory. The Sunken King is drowned.');
  } else {
    game.screen = SCREEN_DEFEAT;
    playSfx('defeat');
    renderDefeat(run, { onRestart: startRun, onTitle: showTitle });
    announce('Defeat. The tide takes you.');
  }
}

/* ---------------- combat ---------------- */

function combatHandlers() {
  return {
    onTarget: (enemy) => {
      if (game.screen !== SCREEN_COMBAT || game.enemyActing) return;
      game.combat.selectedUid = enemy.uid;
      playSfx('click');
      renderCombat(game.combat, combatHandlers());
    },
    onPlayCard: (card) => {
      if (game.screen !== SCREEN_COMBAT || game.enemyActing) return;
      playCardFromHand(card);
    },
    onEndTurn: () => {
      if (game.screen !== SCREEN_COMBAT || game.enemyActing) return;
      runEnemyTurn();
    },
  };
}

function playCardFromHand(card) {
  const combat = game.combat;
  if (!canPlay(combat, card)) {
    playSfx('error');
    toast(combat.phase !== 'player' ? 'Wait for your turn.' : 'Not enough tide for that card.');
    return;
  }
  const target = selectedEnemy(combat);
  const events = playCard(combat, card.uid, target ? target.uid : null);
  applyEvents(combat, events);
  if (combat.phase === 'won') {
    window.setTimeout(() => showReward(), 650);
  } else if (combat.phase === 'lost') {
    window.setTimeout(() => endRun(false), 650);
  }
}

async function runEnemyTurn() {
  const combat = game.combat;
  game.enemyActing = true;
  playSfx('turn');
  applyEvents(combat, endPlayerTurn(combat));
  for (const enemy of combat.enemies.slice()) {
    if (combat.phase === 'lost') break;
    if (enemy.dead) continue;
    await sleep(ENEMY_ACT_DELAY_MS);
    if (game.screen !== SCREEN_COMBAT) return;
    const events = enemyAct(combat, enemy);
    applyEvents(combat, events);
    if (combat.phase === 'lost') break;
  }
  if (combat.phase === 'lost') {
    game.enemyActing = false;
    window.setTimeout(() => endRun(false), 650);
    return;
  }
  await sleep(350);
  if (game.screen !== SCREEN_COMBAT) return;
  const events = startPlayerTurn(combat);
  applyEvents(combat, events);
  game.enemyActing = false;
  if (combat.phase === 'lost') {
    window.setTimeout(() => endRun(false), 650);
  }
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Turn combat events into floating numbers, shakes, sounds and a repaint. */
function applyEvents(combat, events) {
  let damageDealt = false;
  let damageTaken = false;
  for (const ev of events) {
    switch (ev.kind) {
      case 'damage': {
        if (ev.target === 'enemy') {
          damageDealt = true;
          const rect = enemyRect(ev.uid);
          if (rect) floatingText(rect.x + rect.width / 2, rect.y + 30, `-${ev.amount}`, 'dmg');
          if (ev.blocked > 0 && rect) floatingText(rect.x + rect.width / 2, rect.y + 62, `🛡 ${ev.blocked}`, 'block');
        } else {
          damageTaken = true;
          const rect = playerRect();
          if (rect) floatingText(rect.x + rect.width / 2, rect.y, `-${ev.amount}`, 'dmg');
        }
        break;
      }
      case 'poisonTick': {
        const rect = enemyRect(ev.uid);
        if (rect) floatingText(rect.x + rect.width / 2, rect.y + 30, `☠ ${ev.amount}`, 'dmg');
        break;
      }
      case 'heal': {
        const rect = ev.target === 'enemy' ? enemyRect(ev.uid) : playerRect();
        if (rect) floatingText(rect.x + rect.width / 2, rect.y + 10, `+${ev.amount}`, 'heal');
        break;
      }
      case 'block': {
        if (ev.target === 'player') playSfx('block');
        break;
      }
      case 'draw': playSfx('draw'); break;
      case 'kill': {
        playSfx('death');
        const rect = enemyRect(ev.uid);
        if (rect) floatingText(rect.x + rect.width / 2, rect.y + 60, `${ev.name} sinks!`, 'gold');
        break;
      }
      case 'victory': playSfx('victory'); break;
      case 'defeat': playSfx('defeat'); break;
      case 'error': toast(ev.message); playSfx('error'); break;
      case 'turn': playSfx('turn'); break;
      case 'energy': case 'power': case 'strength': playSfx('play'); break;
      default: break;
    }
  }
  if (damageDealt) playSfx('hit');
  if (damageTaken) shakeScreen();
  if (game.screen === SCREEN_COMBAT) {
    updateHud(game.run);
    renderCombat(combat, combatHandlers());
  }
}

function enemyRect(uid) {
  const node = document.querySelector(`.enemy[data-uid="${uid}"] .foe-body`);
  return node ? node.getBoundingClientRect() : null;
}

function playerRect() {
  const node = document.querySelector('.player-plate');
  return node ? node.getBoundingClientRect() : null;
}

/* ---------------- rewards, shop, rest, events ---------------- */

function showReward() {
  const combat = game.combat;
  const reward = combatRewards(combat);
  claimCombatGold(combat, reward);
  game.reward = reward;
  game.screen = SCREEN_REWARD;
  updateHud(game.run);
  playSfx('coin');
  renderReward(game.run, reward, {
    onTakeCard: (def) => {
      addCardToDeck(game.run, { uid: 0, id: def.id, upgraded: false });
      playSfx('play');
      toast(`${def.name} joins your deck.`);
      finishReward();
    },
    onTakeRelic: (def) => {
      addRelic(game.run, def.id);
      playSfx('relic');
      toast(`${def.name} — ${def.text}`);
      game.reward.relic = null;
      renderReward(game.run, game.reward, rewardHandlers());
    },
    onSkip: () => finishReward(),
  });
  announce(`Victory. ${reward.gold} pearls. Choose a card.`);
}

function rewardHandlers() {
  return {
    onTakeCard: (def) => {
      addCardToDeck(game.run, { uid: 0, id: def.id, upgraded: false });
      playSfx('play');
      toast(`${def.name} joins your deck.`);
      finishReward();
    },
    onTakeRelic: (def) => {
      addRelic(game.run, def.id);
      playSfx('relic');
      toast(`${def.name} — ${def.text}`);
      game.reward.relic = null;
      renderReward(game.run, game.reward, rewardHandlers());
    },
    onSkip: () => finishReward(),
  };
}

function finishReward() {
  if (game.node && game.node.type === 'boss') {
    endRun(true);
    return;
  }
  completeNode();
}

function openShop() {
  const run = game.run;
  const relicDef = rollRelic(run.rng, run.relics);
  game.shop = {
    cards: rollShopCards(run.rng, 4).map((def) => ({
      def, price: discountedCardPrice(run, cardPrice(def)), sold: false,
    })),
    relic: relicDef ? { def: relicDef, price: relicPrice(run, relicDef), sold: false } : null,
    removePrice: 75,
    removed: false,
  };
  game.screen = SCREEN_SHOP;
  renderShop(run, game.shop, shopHandlers());
  announce('Shop. Spend your pearls.');
}

function shopHandlers() {
  return {
    onBuyCard: (item) => {
      const run = game.run;
      if (!spendGold(run, item.price)) { toast('Not enough pearls.'); return; }
      item.sold = true;
      addCardToDeck(run, { uid: 0, id: item.def.id, upgraded: false });
      playSfx('coin');
      toast(`${item.def.name} bought.`);
      updateHud(run);
      renderShop(run, game.shop, shopHandlers());
    },
    onBuyRelic: (item) => {
      const run = game.run;
      if (!spendGold(run, item.price)) { toast('Not enough pearls.'); return; }
      item.sold = true;
      addRelic(run, item.def.id);
      playSfx('relic');
      toast(`${item.def.name} — ${item.def.text}`);
      updateHud(run);
      renderShop(run, game.shop, shopHandlers());
    },
    onRemoveCard: () => {
      const run = game.run;
      if (!spendGold(run, game.shop.removePrice)) { toast('Not enough pearls.'); return; }
      game.shop.removed = true;
      renderDeckOverlay(run, { title: 'Choose a page to tear out', pickable: true, closeLabel: 'Cancel' }, {
        onPick: (card) => {
          removeCardFromDeck(run, card.uid);
          playSfx('play');
          toast(`${cardDef(card.id).name} torn out.`);
          closeOverlayAndResume();
          renderShop(run, game.shop, shopHandlers());
        },
        onClose: () => {
          // Refund the removal if the player cancels without picking.
          run.gold += game.shop.removePrice;
          game.shop.removed = false;
          closeOverlayAndResume();
          renderShop(run, game.shop, shopHandlers());
        },
      });
    },
    onLeave: () => {
      playSfx('map');
      completeNode();
    },
  };
}

function restChoice(kind) {
  const run = game.run;
  if (kind === 'heal') {
    const healed = healPlayer(run, restHealAmount(run));
    playSfx('heal');
    toast(healed > 0 ? `You rest and heal ${healed} HP.` : 'You are already at full health.');
    completeNode();
  } else {
    renderDeckOverlay(run, { title: 'Choose a page to study (upgrade)', pickable: true, closeLabel: 'Cancel' }, {
      onPick: (card) => {
        if (card.upgraded) { toast('That page is already studied.'); return; }
        upgradeCardInDeck(run, card.uid);
        playSfx('relic');
        toast(`${cardDef(card.id).name} upgraded.`);
        closeOverlayAndResume();
        completeNode();
      },
      onClose: () => {
        closeOverlayAndResume();
        renderRest(run, { onRest: restChoice });
      },
    });
  }
}

function eventChoice(choice) {
  const run = game.run;
  const result = choice.effect(run);
  if (result.gold) {
    if (result.gold > 0) { run.gold += result.gold; run.stats.goldEarned += result.gold; playSfx('coin'); }
    else if (!spendGold(run, -result.gold)) { toast('Not enough pearls.'); return; }
  }
  if (result.maxHp) {
    run.maxHp += result.maxHp;
    healPlayer(run, result.maxHp);
  }
  if (result.hp) {
    run.hp = Math.max(1, run.hp + result.hp);
    if (result.hp < 0) playSfx('hit');
  }
  if (result.rareCard) {
    const rares = ['leviathan-call', 'tidal-wave', 'venom-glands', 'berserk-current'];
    const id = rares[Math.floor(run.rng() * rares.length)];
    addCardToDeck(run, { uid: 0, id, upgraded: false });
    toast(`The song leaves you a page: ${cardDef(id).name}.`);
    playSfx('relic');
  }
  if (result.relic) {
    const relic = rollRelic(run.rng, run.relics);
    if (relic) {
      addRelic(run, relic.id);
      toast(`${relic.name} — ${relic.text}`);
      playSfx('relic');
    }
  }
  updateHud(run);
  completeNode();
}

/* ---------------- overlays, keyboard, debug ---------------- */

function closeOverlayAndResume() {
  closeOverlay();
  game.overlayOpen = false;
}

function openDeckOverlay() {
  if (!game.run) return;
  game.overlayOpen = true;
  renderDeckOverlay(game.run, {}, { onClose: closeOverlayAndResume });
}

function openHelpOverlay() {
  game.overlayOpen = true;
  renderHelpOverlay({ onClose: closeOverlayAndResume });
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (!$('#overlay').hidden) { closeOverlayAndResume(); return; }
    if (game.screen === SCREEN_COMBAT) openDeckOverlay();
    return;
  }
  if (ev.key.toLowerCase() === 'm') {
    const muted = toggleMute();
    const btn = document.getElementById('btn-mute');
    if (btn) btn.classList.toggle('off', muted);
    toast(muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (ev.key.toLowerCase() === 'd' && game.run && (game.screen === SCREEN_MAP || game.screen === SCREEN_COMBAT)) {
    openDeckOverlay();
    return;
  }
  if (game.screen !== SCREEN_COMBAT || game.enemyActing || !game.combat) return;
  if (ev.key === ' ' || ev.key.toLowerCase() === 'e') {
    ev.preventDefault();
    runEnemyTurn();
    return;
  }
  const num = Number.parseInt(ev.key, 10);
  if (num >= 1 && num <= 9) {
    const card = game.combat.hand[num - 1];
    if (card) playCardFromHand(card);
  }
});

document.addEventListener('pointerdown', () => ensureAudio(), { once: true });
document.getElementById('btn-mute').addEventListener('click', () => {
  ensureAudio();
  const muted = toggleMute();
  document.getElementById('btn-mute').classList.toggle('off', muted);
});
document.getElementById('btn-help').addEventListener('click', () => openHelpOverlay());
document.getElementById('hud-deck').addEventListener('click', () => {
  if (game.run && (game.screen === SCREEN_MAP || game.screen === SCREEN_COMBAT)) openDeckOverlay();
});

/* Decorative bubbles: pure CSS animation, no game logic. */
(function spawnBubbles() {
  const box = document.getElementById('bubbles');
  for (let i = 0; i < 14; i += 1) {
    const b = document.createElement('div');
    b.className = 'bubble';
    const size = 6 + Math.random() * 22;
    b.style.width = `${size}px`;
    b.style.height = `${size}px`;
    b.style.left = `${Math.random() * 100}%`;
    b.style.animationDuration = `${9 + Math.random() * 14}s`;
    b.style.animationDelay = `${-Math.random() * 20}s`;
    box.append(b);
  }
})();

/* A small handle for play-testing in the browser console. */
window.__tidebound = {
  game,
  state() {
    return {
      screen: game.screen,
      hp: game.run ? game.run.hp : null,
      gold: game.run ? game.run.gold : null,
      floor: game.run ? game.run.floor : null,
      deckSize: game.run ? game.run.deck.length : null,
      hand: game.combat ? game.combat.hand.map((c) => c.id) : null,
      energy: game.combat ? game.combat.energy : null,
      enemies: game.combat ? game.combat.enemies.map((e) => ({ name: e.name, hp: e.hp, dead: e.dead })) : null,
      phase: game.combat ? game.combat.phase : null,
    };
  },
};

if (shot) {
  const staged = stageShot(shot, seed);
  game.run = staged.run;
  game.combat = staged.combat;
  game.screen = staged.screen;
  updateHud(staged.run);
  let painted = 0;
  const paint = () => {
    if (staged.screen === SCREEN_COMBAT) renderCombat(staged.combat, combatHandlers());
    else if (staged.screen === SCREEN_MAP) renderMap(staged.run, { onNode: enterNode });
    else if (staged.screen === SCREEN_VICTORY) renderVictory(staged.run, { onRestart: startRun, onTitle: showTitle });
    else {
      hideHud();
      renderTitle(readBest(), { onStart: startRun, onHelp: openHelpOverlay });
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  showTitle();
}
