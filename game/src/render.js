// All rendering for Tidebound: every screen is plain DOM so the cards,
// intents and map stay legible at a glance. render.js never touches game
// rules — it paints the state combat.js, run.js and map.js hand it.
import { cardDef, cardText, cardNumbers } from './cards.js';
import { intentGlyph, intentLabel } from './enemies.js';
import { relicDef } from './relics.js';
import { FLOOR_NAMES, NODE_TYPES, markAvailability } from './map.js';
import { formatDuration, restHealAmount, runDurationSeconds } from './run.js';
import { selectedEnemy } from './combat.js';

const $ = (sel, root = document) => root.querySelector(sel);

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

/* ---------------- shared bits ---------------- */

/** One card, as a DOM element. opts: {mini, unplayable, selected, onClick}. */
export function cardElement(card, opts = {}) {
  const def = cardDef(card.id);
  const nums = cardNumbers(card);
  const node = el('div', `card ${def.kind}${opts.mini ? ' mini' : ''}${opts.unplayable ? ' unplayable' : ''}${opts.selected ? ' selected' : ''}`);
  node.dataset.uid = String(card.uid);
  node.dataset.cardId = card.id;
  const cost = el('div', 'cost', String(def.cost));
  const name = el('div', 'cname', def.name);
  const type = el('div', 'ctype', def.kind + (card.upgraded ? ' · upgraded' : ''));
  const art = el('div', 'cart', def.art);
  const text = el('div', 'ctext');
  text.innerHTML = cardText(card);
  node.append(cost, name, type, art, text);
  if (card.upgraded) node.append(el('div', 'cupg', '✦'));
  if (def.flavor && !opts.mini) node.append(el('div', 'cflavor', def.flavor));
  if (opts.onClick) node.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onClick(card, node); });
  node.title = `${def.name} — ${cardText(card).replace(/<[^>]+>/g, '')}`;
  return node;
}

/** A status chip, e.g. "Weak 2". */
export function statusChip(name, value) {
  const cls = { weak: 'weak', vulnerable: 'vuln', poison: 'poison', strength: 'strength', block: 'block' }[name] ?? '';
  const label = { weak: 'Weak', vulnerable: 'Vuln', poison: 'Poison', strength: 'Str', block: 'Block' }[name] ?? name;
  return el('span', `status ${cls}`, `${label} ${value}`);
}

/** Refresh the top HUD from the run. */
export function updateHud(run) {
  const hud = $('#hud');
  hud.hidden = false;
  $('#hud-floor').textContent = `Floor ${run.floor} · ${FLOOR_NAMES[run.floor] ?? 'The Deep'}`;
  const hp = $('#hud-hp');
  hp.textContent = `♥ ${run.hp} / ${run.maxHp}`;
  hp.style.color = run.hp <= run.maxHp * 0.25 ? '#ff3b2f' : '';
  $('#hud-gold').textContent = `◉ ${run.gold}`;
  $('#hud-deck').textContent = `▤ Deck ${run.deck.length}`;
  const relics = $('#hud-relics');
  relics.innerHTML = '';
  for (const id of run.relics) {
    const def = relicDef(id);
    const chip = el('div', 'relic-chip', def.art);
    chip.title = `${def.name} — ${def.text}`;
    relics.append(chip);
  }
}

/** Hide the HUD (title screen). */
export function hideHud() {
  $('#hud').hidden = true;
}

/** A short toast message at the bottom of the screen. */
let toastTimer = null;
export function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 2400);
}

/** A floating number over a point on the page. */
export function floatingText(x, y, text, cls = 'dmg') {
  const fx = $('#fx');
  const node = el('div', `fx-num ${cls}`, text);
  node.style.left = `${x + (Math.random() * 24 - 12)}px`;
  node.style.top = `${y}px`;
  fx.append(node);
  window.setTimeout(() => node.remove(), 1050);
}

/** A short screen shake on the whole app. */
export function shakeScreen() {
  const app = $('#app');
  app.classList.remove('shake');
  void app.offsetWidth;
  app.classList.add('shake');
}

/** Screen-reader status line. */
export function announce(message) {
  $('#status').textContent = message;
}

/* ---------------- title ---------------- */

export function renderTitle(best, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  wrap.append(el('h1', 'game-title', 'TIDEBOUND'));
  wrap.append(el('div', 'subtitle', 'Dive of the Drowned Archive'));
  const tag = el('p', 'tagline',
    'You are the last tide-archivist. Beneath the black water waits the Drowned Archive — ' +
    'fifteen floors of ink, salt and things that used to be sailors. Build your deck, page by page, ' +
    'and take the Sunken King\'s crown from the hall at the bottom.');
  wrap.append(tag);
  const row = el('div', 'btn-row');
  const start = el('button', 'btn', 'Begin the Dive');
  start.id = 'btn-start';
  start.addEventListener('click', handlers.onStart);
  row.append(start);
  const help = el('button', 'btn ghost', 'How to Play');
  help.id = 'btn-howto';
  help.addEventListener('click', handlers.onHelp);
  row.append(help);
  wrap.append(row);
  if (best.runs > 0) {
    wrap.append(el('div', 'best-line',
      `Dives so far: ${best.runs} · Victories: ${best.wins} · Best floor: ${best.bestFloor}`));
  }
  const howto = el('p', 'howto');
  howto.innerHTML = '<b>Click a card</b> to play it on the selected enemy · <b>Click an enemy</b> to target it · ' +
    '<b>End Turn</b> (or <span class="kbd">Space</span>) when you are done · ' +
    'Cards cost <b>tide</b> — you get 3 each turn · ' +
    'Watch each enemy\'s <b>intent</b>: it tells you the next hit before it lands · ' +
    'Press <span class="kbd">D</span> to view your deck, <span class="kbd">1–9</span> to play cards.';
  wrap.append(howto);
  screen.append(wrap);
}

/* ---------------- map ---------------- */

export function renderMap(run, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  markAvailability(run.map, run.floor);
  const wrap = el('div', 'screen');
  const head = el('div', 'map-head');
  head.append(el('h2', null, `Floor ${run.floor} — ${FLOOR_NAMES[run.floor]}`));
  head.append(el('p', null, 'Choose your next room. The road ahead is yours — elites pay in relics, rest heals, the shop sells pages.'));
  wrap.append(head);
  const box = el('div', 'map-wrap');
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'map-svg');
  svg.setAttribute('viewBox', '0 0 1000 480');
  const W = 1000, H = 480;
  const rowH = H / 15;
  const yFor = (floor) => H - (floor - 0.5) * rowH;
  const xFor = (node) => (node.x / 100) * W;
  // Edges first, so nodes paint over them.
  for (const row of run.map.rows) {
    for (const node of row) {
      for (const childId of node.children) {
        let child = null;
        for (const r of run.map.rows) for (const n of r) if (n.id === childId) child = n;
        if (!child) continue;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', xFor(node));
        line.setAttribute('y1', yFor(node.floor));
        line.setAttribute('x2', xFor(child));
        line.setAttribute('y2', yFor(child.floor));
        const past = node.floor < run.floor;
        line.setAttribute('stroke', past ? '#2b5a83' : '#4d86b3');
        line.setAttribute('stroke-width', past ? '1.5' : '2.5');
        line.setAttribute('stroke-dasharray', past ? '3 4' : 'none');
        svg.append(line);
      }
    }
  }
  for (const row of run.map.rows) {
    for (const node of row) {
      const info = NODE_TYPES[node.type];
      const g = document.createElementNS(svgNS, 'g');
      const past = node.floor < run.floor;
      const current = node.floor === run.floor;
      g.setAttribute('class', `map-node ${node.available ? 'available' : past || node.done ? 'done' : 'locked'}`);
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('class', 'core');
      circle.setAttribute('cx', xFor(node));
      circle.setAttribute('cy', yFor(node.floor));
      circle.setAttribute('r', node.type === 'boss' ? 18 : 13);
      circle.setAttribute('fill', past ? '#17395c' : current ? '#1b4568' : '#0e2338');
      circle.setAttribute('stroke', info.color);
      g.append(circle);
      const label = document.createElementNS(svgNS, 'text');
      label.setAttribute('x', xFor(node));
      label.setAttribute('y', yFor(node.floor) + 5);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', node.type === 'boss' ? 17 : 13);
      label.textContent = info.glyph;
      g.append(label);
      if (node.available) {
        g.addEventListener('click', () => handlers.onNode(node));
      }
      svg.append(g);
    }
  }
  box.append(svg);
  wrap.append(box);
  const legend = el('div', 'map-legend');
  legend.innerHTML = '<span><b>⚔️</b> Battle</span><span><b>💀</b> Elite — drops a relic</span>' +
    '<span><b>🔥</b> Rest — heal or upgrade</span><span><b>🛒</b> Shop</span>' +
    '<span><b>❓</b> Mystery</span><span><b>👑</b> The Sunken King</span>';
  wrap.append(legend);
  screen.append(wrap);
}

/* ---------------- combat ---------------- */

function enemyElement(combat, enemy, handlers) {
  const wrap = el('div', `enemy${enemy.dead ? ' dead' : ''}${selectedEnemy(combat) === enemy ? ' targeted' : ''}`);
  wrap.dataset.uid = String(enemy.uid);
  const intent = el('div', 'intent');
  if (!enemy.dead && enemy.intent) {
    const { glyph, cls } = intentGlyph(enemy.intent);
    intent.classList.add(cls);
    intent.append(el('span', 'ic', glyph));
    intent.append(el('span', null, intentLabel(enemy.intent)));
  } else {
    intent.append(el('span', null, enemy.dead ? 'Defeated' : '…'));
  }
  wrap.append(intent);
  const body = el('div', `foe-body${enemy.boss ? ' boss' : ''}`, enemy.art);
  wrap.append(body);
  wrap.append(el('div', 'foe-name', enemy.name + (enemy.elite ? ' · ELITE' : '') + (enemy.boss ? ' · BOSS' : '')));
  const hp = el('div', 'foe-hp');
  hp.innerHTML = `♥ ${enemy.hp} / ${enemy.maxHp}`;
  if (enemy.block > 0) {
    const b = el('span', 'block-badge', `🛡 ${enemy.block}`);
    hp.append(b);
  }
  wrap.append(hp);
  const bar = el('div', 'hpbar');
  const fill = el('i');
  fill.style.width = `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`;
  if (enemy.hp / enemy.maxHp <= 0.25) fill.classList.add('low');
  bar.append(fill);
  wrap.append(bar);
  const st = el('div', 'statuses');
  if (enemy.statuses.weak > 0) st.append(statusChip('weak', enemy.statuses.weak));
  if (enemy.statuses.vulnerable > 0) st.append(statusChip('vulnerable', enemy.statuses.vulnerable));
  if (enemy.statuses.poison > 0) st.append(statusChip('poison', enemy.statuses.poison));
  if (enemy.statuses.strength > 0) st.append(statusChip('strength', enemy.statuses.strength));
  if (enemy.block > 0) st.append(statusChip('block', enemy.block));
  wrap.append(st);
  if (!enemy.dead) wrap.addEventListener('click', () => handlers.onTarget(enemy));
  return wrap;
}

export function renderCombat(combat, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const run = combat.run;
  const wrap = el('div', 'combat');
  const foes = el('div', 'enemies');
  for (const enemy of combat.enemies) foes.append(enemyElement(combat, enemy, handlers));
  wrap.append(foes);

  const prow = el('div', 'player-row');
  const plate = el('div', 'player-plate');
  plate.append(el('div', 'player-face', '🧜'));
  const stats = el('div', 'player-stats');
  const hpLine = el('div', null, `♥ ${run.hp} / ${run.maxHp}`);
  if (combat.block > 0) {
    const b = el('span', 'block-badge', `🛡 ${combat.block}`);
    hpLine.append(b);
  }
  stats.append(hpLine);
  const st = el('div', 'statuses');
  if (combat.statuses.weak > 0) st.append(statusChip('weak', combat.statuses.weak));
  if (combat.statuses.vulnerable > 0) st.append(statusChip('vulnerable', combat.statuses.vulnerable));
  if (combat.statuses.poison > 0) st.append(statusChip('poison', combat.statuses.poison));
  if (combat.statuses.strength > 0) st.append(statusChip('strength', combat.statuses.strength));
  if (combat.statuses.thorns > 0) st.append(statusChip('thorns', combat.statuses.thorns));
  stats.append(st);
  const piles = el('div', null, `Draw ${combat.drawPile.length} · Discard ${combat.discardPile.length} · Exhaust ${combat.exhaustPile.length}`);
  piles.style.cssText = 'font-size: 12px; color: var(--dim);';
  stats.append(piles);
  plate.append(stats);
  prow.append(plate);

  const mid = el('div', null);
  const orb = el('div', 'energy-orb');
  orb.innerHTML = `${combat.energy}<small>/ ${combat.maxEnergy}</small>`;
  orb.title = 'Tide — energy for this turn';
  mid.append(orb);
  const turn = el('div', 'turn-label', `Turn ${combat.turn}`);
  turn.style.textAlign = 'center';
  mid.append(turn);
  prow.append(mid);

  const endBtn = el('button', 'btn', combat.phase === 'player' ? 'End Turn ⏎' : 'Enemies act…');
  endBtn.id = 'btn-end-turn';
  endBtn.disabled = combat.phase !== 'player';
  endBtn.addEventListener('click', handlers.onEndTurn);
  prow.append(endBtn);
  wrap.append(prow);

  const log = el('div', 'log-line', combat.log[combat.log.length - 1] ?? '');
  wrap.append(log);

  const hand = el('div', 'hand');
  hand.id = 'hand';
  combat.hand.forEach((card, i) => {
    const def = cardDef(card.id);
    const playable = combat.phase === 'player' && combat.energy >= def.cost;
    hand.append(cardElement(card, {
      unplayable: !playable,
      onClick: (c) => handlers.onPlayCard(c, i),
    }));
  });
  wrap.append(hand);
  const hint = el('div', 'hand-hint');
  if (combat.phase === 'player') {
    const target = selectedEnemy(combat);
    hint.innerHTML = target
      ? `Click a card to play it on <b>${target.name}</b> — or click another enemy to change target. Keys <span class="kbd">1–9</span> play cards, <span class="kbd">Space</span> ends the turn.`
      : 'No enemies left.';
  } else {
    hint.textContent = 'The deep answers…';
  }
  wrap.append(hint);
  screen.append(wrap);
}

/* ---------------- rewards ---------------- */

export function renderReward(run, reward, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.append(el('h2', null, 'The Room Is Won'));
  panel.append(el('p', 'sub', `You found ${reward.gold} pearls among the wreckage.`));
  if (reward.relic) {
    const def = reward.relic;
    const rc = el('div', 'relic-card');
    rc.append(el('div', 'ricon', def.art));
    rc.append(el('div', 'rname', def.name));
    rc.append(el('div', 'rtext', def.text));
    panel.append(rc);
    const take = el('button', 'btn small', 'Take Relic');
    take.id = 'btn-take-relic';
    take.style.margin = '12px auto 4px';
    take.addEventListener('click', () => handlers.onTakeRelic(def));
    panel.append(take);
  }
  panel.append(el('p', 'sub', 'Choose a page for your deck — or skip it.'));
  const cards = el('div', 'reward-cards');
  for (const def of reward.cards) {
    const inst = { uid: -1, id: def.id, upgraded: false };
    cards.append(cardElement(inst, { mini: true, onClick: () => handlers.onTakeCard(def) }));
  }
  panel.append(cards);
  const row = el('div', 'btn-row');
  row.style.marginTop = '16px';
  const skip = el('button', 'btn ghost', 'Skip — Continue');
  skip.id = 'btn-skip-reward';
  skip.addEventListener('click', handlers.onSkip);
  row.append(skip);
  panel.append(row);
  wrap.append(panel);
  screen.append(wrap);
}

/* ---------------- shop ---------------- */

export function renderShop(run, shop, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.append(el('h2', null, "The Wreck-Merchant's Stall"));
  panel.append(el('p', 'sub', '“Pages, relics, a little mercy — everything has a price, diver.”'));
  panel.append(el('div', 'gold-line', `◉ ${run.gold} pearls`));
  const grid = el('div', 'shop-grid');
  for (const item of shop.cards) {
    const slot = el('div', 'shop-slot');
    const inst = { uid: -1, id: item.def.id, upgraded: false };
    slot.append(cardElement(inst, { mini: true, onClick: item.sold ? null : () => handlers.onBuyCard(item) }));
    const buy = el('button', 'btn small', item.sold ? 'Sold' : `Buy — ◉ ${item.price}`);
    buy.disabled = item.sold || run.gold < item.price;
    if (!item.sold) buy.addEventListener('click', () => handlers.onBuyCard(item));
    slot.append(buy);
    grid.append(slot);
  }
  if (shop.relic) {
    const slot = el('div', 'shop-slot');
    const rc = el('div', 'relic-card');
    rc.append(el('div', 'ricon', shop.relic.def.art));
    rc.append(el('div', 'rname', shop.relic.def.name));
    rc.append(el('div', 'rtext', shop.relic.def.text));
    slot.append(rc);
    const buy = el('button', 'btn small', shop.relic.sold ? 'Sold' : `Buy — ◉ ${shop.relic.price}`);
    buy.disabled = shop.relic.sold || run.gold < shop.relic.price;
    if (!shop.relic.sold) buy.addEventListener('click', () => handlers.onBuyRelic(shop.relic));
    slot.append(buy);
    grid.append(slot);
  }
  const services = el('div', 'shop-slot');
  const svc = el('div', 'relic-card');
  svc.append(el('div', 'ricon', '✂️'));
  svc.append(el('div', 'rname', 'Tear Out a Page'));
  svc.append(el('div', 'rtext', 'Remove one card from your deck, forever.'));
  services.append(svc);
  const svcBtn = el('button', 'btn small', shop.removed ? 'Done' : `Remove — ◉ ${shop.removePrice}`);
  svcBtn.disabled = shop.removed || run.gold < shop.removePrice;
  if (!shop.removed) svcBtn.addEventListener('click', handlers.onRemoveCard);
  services.append(svcBtn);
  grid.append(services);
  panel.append(grid);
  const row = el('div', 'btn-row');
  row.style.marginTop = '18px';
  const leave = el('button', 'btn', 'Leave the Stall');
  leave.id = 'btn-leave-shop';
  leave.addEventListener('click', handlers.onLeave);
  row.append(leave);
  panel.append(row);
  wrap.append(panel);
  screen.append(wrap);
}

/* ---------------- rest ---------------- */

export function renderRest(run, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.append(el('h2', null, 'A Quiet Pocket of Air'));
  panel.append(el('p', 'sub', 'The water is still here. For a little while, so are you.'));
  const heal = restHealAmount(run);
  const list = el('div', 'choice-list');
  const c1 = el('button', 'choice');
  c1.id = 'btn-rest-heal';
  c1.innerHTML = `<span class="choice-icon">💤</span><span><b>Rest.</b> Heal <b>${heal}</b> HP and catch your breath.</span><span class="choice-tag">♥ ${run.hp} → ${Math.min(run.maxHp, run.hp + heal)}</span>`;
  c1.addEventListener('click', () => handlers.onRest('heal'));
  list.append(c1);
  const c2 = el('button', 'choice');
  c2.id = 'btn-rest-upgrade';
  c2.innerHTML = `<span class="choice-icon">✨</span><span><b>Study a page.</b> Upgrade one card in your deck.</span><span class="choice-tag">Choose a card</span>`;
  c2.addEventListener('click', () => handlers.onRest('upgrade'));
  list.append(c2);
  panel.append(list);
  wrap.append(panel);
  screen.append(wrap);
}

/* ---------------- events ---------------- */

export const EVENTS = [
  {
    id: 'drifting-chest', title: 'A Drifting Chest', art: '📦',
    text: 'A locked chest tumbles past in the current, its wood swollen with salt. Something inside rattles like loose teeth.',
    choices: [
      { id: 'open', icon: '🔓', label: 'Pry it open.', detail: 'Gain 45 pearls.', effect: (run) => ({ gold: 45 }) },
      { id: 'leave', icon: '🚶', label: 'Leave it drifting.', detail: 'Gain +4 max HP.', effect: (run) => ({ maxHp: 4 }) },
    ],
  },
  {
    id: 'singing-siren', title: 'The Singing Siren', art: '🧜‍♀️',
    text: 'A siren perches on a broken pillar, humming a tune you almost remember. Her eyes are kind. That is what worries you.',
    choices: [
      { id: 'listen', icon: '🎵', label: 'Listen to the whole song.', detail: 'Lose 6 HP. Gain a random rare page.', effect: (run) => ({ hp: -6, rareCard: true }) },
      { id: 'plug', icon: '👂', label: 'Plug your ears and swim on.', detail: 'Gain 20 pearls.', effect: (run) => ({ gold: 20 }) },
    ],
  },
  {
    id: 'old-diver', title: 'The Old Diver', art: '🤿',
    text: 'An old diver in a brass helmet sits on a fallen shelf, mending a net that has no fish in it. He offers you a charm, for a price.',
    choices: [
      { id: 'trade', icon: '🤝', label: 'Trade 30 pearls for his charm.', detail: 'Lose 30 pearls. Gain a random relic.', effect: (run) => ({ gold: -30, relic: true }), needsGold: 30 },
      { id: 'refuse', icon: '🚶', label: 'Nod politely and move on.', detail: 'Nothing happens.', effect: (run) => ({}) },
    ],
  },
];

export function renderEvent(run, event, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.append(el('h2', null, `${event.art} ${event.title}`));
  panel.append(el('p', 'sub', event.text));
  const list = el('div', 'choice-list');
  for (const choice of event.choices) {
    const btn = el('button', 'choice');
    btn.dataset.choiceId = choice.id;
    const afford = !choice.needsGold || run.gold >= choice.needsGold;
    btn.disabled = !afford;
    btn.innerHTML = `<span class="choice-icon">${choice.icon}</span><span><b>${choice.label}</b><br>${choice.detail}</span>`;
    btn.addEventListener('click', () => handlers.onEventChoice(choice));
    list.append(btn);
  }
  panel.append(list);
  wrap.append(panel);
  screen.append(wrap);
}

/* ---------------- run end ---------------- */

function summaryStats(run) {
  const s = run.stats;
  const dur = runDurationSeconds(run);
  return [
    { v: String(run.floor), k: 'Floor reached' },
    { v: String(s.kills), k: 'Foes defeated' },
    { v: String(s.damageDealt), k: 'Damage dealt' },
    { v: String(s.cardsPlayed), k: 'Cards played' },
    { v: String(s.goldEarned), k: 'Pearls earned' },
    { v: formatDuration(dur), k: 'Dive time' },
  ];
}

export function renderVictory(run, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  wrap.append(el('h1', 'end-title win', 'THE KING IS DROWNED'));
  wrap.append(el('p', 'tagline',
    'The crown sinks slowly through the dark, and the Archive opens its last door. ' +
    'Every page you carried is now part of the tide. You did it, archivist.'));
  const grid = el('div', 'summary');
  for (const stat of summaryStats(run)) {
    const box = el('div', 'stat-box');
    box.append(el('div', 'v', stat.v));
    box.append(el('div', 'k', stat.k));
    grid.append(box);
  }
  wrap.append(grid);
  const row = el('div', 'btn-row');
  const again = el('button', 'btn', 'Dive Again');
  again.id = 'btn-again';
  again.addEventListener('click', handlers.onRestart);
  row.append(again);
  const title = el('button', 'btn ghost', 'Title Screen');
  title.id = 'btn-title';
  title.addEventListener('click', handlers.onTitle);
  row.append(title);
  wrap.append(row);
  screen.append(wrap);
}

export function renderDefeat(run, handlers) {
  const screen = $('#screen');
  screen.innerHTML = '';
  const wrap = el('div', 'screen');
  wrap.append(el('h1', 'end-title lose', 'THE TIDE TAKES YOU'));
  wrap.append(el('p', 'tagline',
    `The water closes over your lantern on floor ${run.floor}. The Archive keeps your pages — ` +
    'and waits for the next diver to try again.'));
  const grid = el('div', 'summary');
  for (const stat of summaryStats(run)) {
    const box = el('div', 'stat-box');
    box.append(el('div', 'v', stat.v));
    box.append(el('div', 'k', stat.k));
    grid.append(box);
  }
  wrap.append(grid);
  const row = el('div', 'btn-row');
  const again = el('button', 'btn', 'Dive Again');
  again.id = 'btn-again';
  again.addEventListener('click', handlers.onRestart);
  row.append(again);
  const title = el('button', 'btn ghost', 'Title Screen');
  title.id = 'btn-title';
  title.addEventListener('click', handlers.onTitle);
  row.append(title);
  wrap.append(row);
  screen.append(wrap);
}

/* ---------------- overlays ---------------- */

export function renderDeckOverlay(run, opts, handlers) {
  const overlay = $('#overlay');
  overlay.innerHTML = '';
  overlay.hidden = false;
  const card = el('div', 'overlay-card');
  card.append(el('h2', null, opts.title ?? `Your Deck — ${run.deck.length} cards`));
  const grid = el('div', 'deck-grid');
  const sorted = run.deck.slice().sort((a, b) => {
    const da = cardDef(a.id);
    const db = cardDef(b.id);
    if (da.kind !== db.kind) return da.kind.localeCompare(db.kind);
    return da.name.localeCompare(db.name);
  });
  for (const c of sorted) {
    grid.append(cardElement(c, {
      mini: true,
      onClick: opts.pickable ? (picked) => handlers.onPick(picked) : null,
    }));
  }
  card.append(grid);
  const row = el('div', 'btn-row');
  row.style.marginTop = '16px';
  const close = el('button', 'btn', opts.closeLabel ?? 'Close');
  close.id = 'btn-close-overlay';
  close.addEventListener('click', handlers.onClose);
  row.append(close);
  card.append(row);
  overlay.append(card);
}

export function renderHelpOverlay(handlers) {
  const overlay = $('#overlay');
  overlay.innerHTML = '';
  overlay.hidden = false;
  const card = el('div', 'overlay-card');
  card.append(el('h2', null, 'How to Play'));
  const body = el('div', null);
  body.style.cssText = 'line-height: 1.8; font-size: 15px; color: var(--text);';
  body.innerHTML =
    '<p><b>Your goal:</b> climb 15 floors of the Drowned Archive and defeat <b>The Sunken King</b>.</p>' +
    '<p><b>Combat:</b> each turn you gain <b>3 tide</b> (energy) and draw <b>5 cards</b>. ' +
    'Click a card to play it on the selected enemy; click an enemy to change target. ' +
    'Press <span class="kbd">Space</span> or End Turn when done.</p>' +
    '<p><b>Intents:</b> the bubble above each enemy shows its next move — ⚔️ attack, 🛡️ block, ☠️ weaken or poison, ✦ empower.</p>' +
    '<p><b>Block</b> absorbs damage but fades at the start of your next turn. ' +
    '<b>Weak</b> makes attacks 25% weaker. <b>Vulnerable</b> makes the target take 50% more damage. ' +
    '<b>Poison</b> ticks down each turn. <b>Strength</b> adds to every attack.</p>' +
    '<p><b>After combat</b> pick 1 of 3 cards for your deck. Elites drop <b>relics</b> — permanent powers. ' +
    'Spend pearls in the <b>shop</b>, heal or upgrade at <b>rest</b> sites.</p>' +
    '<p><b>Keys:</b> <span class="kbd">1–9</span> play cards · <span class="kbd">Space</span> / <span class="kbd">E</span> end turn · ' +
    '<span class="kbd">D</span> deck · <span class="kbd">M</span> mute · <span class="kbd">Esc</span> close.</p>';
  card.append(body);
  const row = el('div', 'btn-row');
  row.style.marginTop = '16px';
  const close = el('button', 'btn', 'Close');
  close.id = 'btn-close-overlay';
  close.addEventListener('click', handlers.onClose);
  row.append(close);
  card.append(row);
  overlay.append(card);
}

export function closeOverlay() {
  const overlay = $('#overlay');
  overlay.innerHTML = '';
  overlay.hidden = true;
}
