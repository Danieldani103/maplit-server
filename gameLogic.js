// gameLogic.js
const { getUser, createUser, saveUser } = require('./accounts');
const { hashPasswordServer } = require('./util');

let nextPlayerId = 1;

function createWorld() {
  return {
    players: {}, // id -> instancia en juego
  };
}

function handleMessage(world, ws, data) {
  switch (data.type) {
    case 'signup':
      return handleSignup(ws, data);
    case 'login':
      return handleLogin(ws, data);
    case 'selectChar':
      return handleSelectChar(world, ws, data);
    case 'createChar':
      return handleCreateChar(ws, data);
    case 'input':
      return handleInput(world, ws, data);
    case 'attack':
      return handleAttack(world, ws);
    case 'chat':
      return handleChat(world, ws, data);
    // ... add more handlers as needed
  }
}

// SIGNUP
async function handleSignup(ws, data) {
  const { username, password } = data;
  if (!username || !password) {
    ws.send(JSON.stringify({ type: 'signupError', message: 'Usuario y pass requeridos' }));
    return;
  }
  const existing = getUser(username);
  if (existing) {
    ws.send(JSON.stringify({ type: 'signupError', message: 'Usuario ya existe' }));
    return;
  }
  const passHash = await hashPasswordServer(password);
  createUser(username, passHash);
  ws.send(JSON.stringify({ type: 'signupOk' }));
}

// LOGIN
async function handleLogin(ws, data) {
  const { username, password } = data;
  if (!username || !password) {
    ws.send(JSON.stringify({ type: 'loginError', message: 'Usuario y pass requeridos' }));
    return;
  }
  const user = getUser(username);
  if (!user) {
    ws.send(JSON.stringify({ type: 'loginError', message: 'Usuario no existe' }));
    return;
  }
  const passHash = await hashPasswordServer(password);
  if (passHash !== user.pass) {
    ws.send(JSON.stringify({ type: 'loginError', message: 'Contraseña incorrecta' }));
    return;
  }
  ws.session = { username };
  ws.send(JSON.stringify({
    type: 'loginOk',
    username,
    chars: user.chars || []
  }));
}

// CREAR PERSONAJE
function handleCreateChar(ws, data) {
  console.log('handleCreateChar called, session=', ws.session ? ws.session.username : null, 'data=', data);
  if (!ws.session || !ws.session.username) {
    ws.send(JSON.stringify({ type: 'createCharError', message: 'No autenticado' }));
    return;
  }
  const { slot, name, appearance } = data;
  if (typeof slot !== 'number' || slot < 0 || slot > 2) {
    ws.send(JSON.stringify({ type: 'createCharError', message: 'Slot inválido' }));
    return;
  }
  const user = getUser(ws.session.username);
  if (!user) {
    ws.send(JSON.stringify({ type: 'createCharError', message: 'Usuario no encontrado' }));
    return;
  }
  user.chars = user.chars || [];
  if (user.chars[slot]) {
    ws.send(JSON.stringify({ type: 'createCharError', message: 'Slot ocupado' }));
    return;
  }

  const charName = (name || 'Beginner').slice(0, 32);

  const JOBS = { Beginner: { hp: 50, mp: 30, atk: 6 } };

  const starter = {
    slot,
    name: charName,
    job: 'Beginner',
    appearance: appearance || {
      hair: '#e57cff', outfit: '#8fbcbb', skin: '#f1d2b6', eye: '#1b1f2a', style: 'Clásico', gender: 'male'
    },
    level: 1,
    xp: 0,
    expTo: 25,
    mesos: 0,
    baseAtk: JOBS.Beginner.atk,
    atk: JOBS.Beginner.atk,
    map: 0,
    pos: { x: 32 * 16, y: 0 },
    tutorialDone: false,
    discoveredMaps: { 0: true },
    inventory: {
      use: [ { type: 'use', key: 'hpot', name: 'Poción de HP', amount: 1, color: '#ff8fa3' }, { type: 'use', key: 'mpot', name: 'Poción de MP', amount: 1, color: '#8fafff' } ],
      equip: [], etc: [], setup: []
    },
    equipment: { weapon: { slot: 'weapon', name: 'Training Sword', atk: 3, lvl: 1, color: '#ffd1a1', type: 'equip', rarity: 'Common' }, hat: null, armor: null },
    jobPrompted: false,
    secondJobPrompted: false,
    quests: {},
    cosmetics: { hat: null, cape: null, weaponSkin: null, overall: null },
    cashPoints: 0,
    house: { owned: false, width: 10, height: 10, expansions: 0, layout: {}, chest: [] },
    stats: { STR: 4, DEX: 4, INT: 4, LUK: 4, AP: 0 },
    skills: { beginnerStone: 1 },
    skillPoints: 0,
    hotbar: [ { type: 'item', key: 'hpot' }, { type: 'item', key: 'mpot' }, { type: 'skill', key: 'beginnerStone' }, null, null, null, null, null ],
  };

  user.chars[slot] = starter;
  user.lastCharacter = slot;
  saveUser(ws.session.username, user);

  ws.send(JSON.stringify({ type: 'createCharOk', slot, char: starter }));
}

// SELECCIONAR PERSONAJE Y ENTRAR AL MUNDO
function handleSelectChar(world, ws, data) {
  if (!ws.session || !ws.session.username) {
    ws.send(JSON.stringify({ type: 'error', message: 'No autenticado' }));
    return;
  }
  const { slot } = data;
  const user = getUser(ws.session.username);
  if (!user) {
    ws.send(JSON.stringify({ type: 'error', message: 'Usuario no encontrado' }));
    return;
  }
  const ch = (user.chars || [])[slot];
  if (!ch) {
    ws.send(JSON.stringify({ type: 'error', message: 'Personaje no existe en ese slot' }));
    return;
  }

  const playerId = nextPlayerId++;
  const instance = createPlayerInstanceFromChar(ch, ws.session.username, slot);
  instance.id = playerId;
  world.players[playerId] = instance;
  ws.playerId = playerId;

  ws.send(JSON.stringify({ type: 'enterGame', playerId, char: ch, map: ch.map, state: exportPlayerStateForClient(instance) }));
}

function createPlayerInstanceFromChar(ch, username, slot) {
  return {
    id: null,
    username,
    charSlot: slot,
    name: ch.name,
    job: ch.job,
    appearance: ch.appearance,
    level: ch.level,
    xp: ch.xp,
    expTo: ch.expTo,
    mesos: ch.mesos,
    baseAtk: ch.baseAtk,
    atk: ch.atk,
    map: ch.map,
    x: ch.pos?.x || 32 * 16,
    y: ch.pos?.y || 0,
    hpMax: ch.hpMax || 50,
    mpMax: ch.mpMax || 30,
    hp: ch.hp || ch.hpMax || 50,
    mp: ch.mp || ch.mpMax || 30,
    stats: ch.stats || { STR: 4, DEX: 4, INT: 4, LUK: 4, AP: 0 },
    inventory: ch.inventory || { use: [], equip: [], etc: [], setup: [] },
    equipment: ch.equipment || { weapon: null, hat: null, armor: null },
    quests: ch.quests || {},
    cosmetics: ch.cosmetics || { hat:null, cape:null, weaponSkin:null, overall:null },
    cashPoints: ch.cashPoints || 0,
    house: ch.house || { owned:false, width:10, height:10, expansions:0, layout:{}, chest:[] },
    skills: ch.skills || {},
    skillPoints: ch.skillPoints || 0,
    hotbar: ch.hotbar || [],
    discoveredMaps: ch.discoveredMaps || { [ch.map || 0]: true },
    input: { moveX:0, moveY:0, jump:false }
  };
}

function exportPlayerStateForClient(p) {
  return {
    name: p.name,
    job: p.job,
    appearance: p.appearance,
    level: p.level,
    xp: p.xp,
    expTo: p.expTo,
    mesos: p.mesos,
    baseAtk: p.baseAtk,
    atk: p.atk,
    map: p.map,
    pos: { x: p.x, y: p.y },
    hp: p.hp,
    hpMax: p.hpMax,
    mp: p.mp,
    mpMax: p.mpMax,
    stats: p.stats,
    inventory: p.inventory,
    equipment: p.equipment,
    quests: p.quests,
    cosmetics: p.cosmetics,
    cashPoints: p.cashPoints,
    house: p.house,
    skills: p.skills,
    skillPoints: p.skillPoints,
    hotbar: p.hotbar,
    discoveredMaps: p.discoveredMaps
  };
}

// INPUT EN JUEGO (MÍNIMO)
function handleInput(world, ws, data) {
  const p = world.players[ws.playerId];
  if (!p) return;
  const moveX = data.moveX || 0;
  const moveY = data.moveY || 0;
  const speed = 3;
  p.x += moveX * speed;
  p.y += moveY * speed;
}

function handleAttack(world, ws) {
  const p = world.players[ws.playerId];
  if (!p) return;
  // TODO: server-side attack logic
}

function handleChat(world, ws, data) {
  const p = world.players[ws.playerId];
  if (!p) return;
  const chat = { type: 'chat', from: p.name || p.username, text: data.text };
  ws._lastChat = chat;
}

function getWorldSnapshot(world) {
  const players = [];
  for (const id in world.players) {
    const p = world.players[id];
    players.push({ id: parseInt(id, 10), x: p.x, y: p.y, map: p.map, name: p.name, job: p.job, level: p.level, hp: p.hp, hpMax: p.hpMax });
  }
  return { players };
}

module.exports = { createWorld, handleMessage, getWorldSnapshot };
