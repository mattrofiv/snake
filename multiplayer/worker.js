// Онлайн-режим «Команда на команду» для Змейки.
// Cloudflare Worker + один Durable Object (GameHub), который держит все комнаты
// в памяти и рассылает состояние матча по WebSocket.
//
// Запуск локально:  wrangler dev
// Деплой:          wrangler deploy

const GRID = 40;
const SPEEDS = {
  slow: 190,
  normal: 140,
  fast: 90,
  extreme: 60
};
const DEFAULT_SPEED = 'normal';
const MATCH_WINS = 5;
const ROUND_MS = 60000;
const LOBBY_COUNTDOWN_MS = 5000;
const ROUND_OVER_MS = 6000;
const MATCH_OVER_MS = 8000;
const START_DELAY_MS = 1500;
const MAX_PLAYERS = 8;
const MAX_TEAM = 4;
const MAX_ROOMS = 500;
const APPLE_COUNT = 32;
const TEAM_LB_MAX = 50;
const TEAM_DIFFICULTIES = ['easy', 'medium', 'hard', 'extreme'];
const STORAGE_WIN_PREFIX = 'tw:';
const SPAWN_EDGE = Math.round(GRID * 0.2);
const SPAWN_ROWS = [0, 1, 2, 3].map(index => Math.round(GRID * (0.15 + index * 0.225)));

const DIR_VECTORS = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0]
};
const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function isAllowedOrigin(origin) {
  if (!origin) return true; // CLI / локальные тесты
  if (origin === 'https://mattrofiv.github.io') return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  let name = '';
  try {
    name = raw.trim().replace(/\s+/g, ' ').normalize('NFC');
  } catch (err) {
    return '';
  }
  if (name.length < 2 || name.length > 20) return '';
  if (/[\u0000-\u001f\u007f]/.test(name)) return '';
  return name;
}

function parseTeam(raw) {
  const value = String(raw || '').toLowerCase();
  return value === 'red' || value === 'blue' ? value : 'auto';
}

function sanitizeSkin(raw) {
  const value = String(raw || '').trim();
  return /^snake-(0[1-9]|[1-4][0-9]|50)$/.test(value) ? value : 'snake-01';
}

function sanitizeSpeed(raw) {
  const value = String(raw || '').toLowerCase();
  return Object.prototype.hasOwnProperty.call(SPEEDS, value) ? value : DEFAULT_SPEED;
}

function sanitizeAccountId(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(value) ? value : '';
}

function speedToDifficulty(speed) {
  const map = { slow: 'easy', normal: 'medium', fast: 'hard', extreme: 'extreme' };
  return map[speed] || 'medium';
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    Vary: 'Origin'
  };
  if (!origin) headers['Access-Control-Allow-Origin'] = '*';
  else if (isAllowedOrigin(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function keyOf(cell) {
  return cell.x + ',' + cell.y;
}

function teamCounts(room) {
  const counts = { red: 0, blue: 0 };
  for (const player of room.players.values()) counts[player.team] += 1;
  return counts;
}

function hasBothTeams(room) {
  const counts = teamCounts(room);
  return counts.red > 0 && counts.blue > 0;
}

function pickTeam(room, requested) {
  const counts = teamCounts(room);
  if (requested === 'red') return counts.red < MAX_TEAM ? 'red' : null;
  if (requested === 'blue') return counts.blue < MAX_TEAM ? 'blue' : null;
  if (counts.red < counts.blue && counts.red < MAX_TEAM) return 'red';
  if (counts.blue < counts.red && counts.blue < MAX_TEAM) return 'blue';
  if (counts.red < MAX_TEAM) return 'red';
  if (counts.blue < MAX_TEAM) return 'blue';
  return null;
}

function canJoinTeam(room, requested) {
  const counts = teamCounts(room);
  if (requested === 'red') return counts.red < MAX_TEAM;
  if (requested === 'blue') return counts.blue < MAX_TEAM;
  return counts.red < MAX_TEAM || counts.blue < MAX_TEAM;
}

function teamScores(room) {
  const scores = { red: 0, blue: 0 };
  for (const player of room.players.values()) {
    if (player.team === 'red') scores.red += player.score || 0;
    else scores.blue += player.score || 0;
  }
  return scores;
}

function generateCode(rooms) {
  for (let attempt = 0; attempt < 60; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return ('R' + Date.now().toString(36).slice(-4)).toUpperCase();
}

function queueDirection(snake, newDir) {
  const q = snake.queue;
  // Нажатие текущего направления отменяет запланированные повороты.
  if (newDir === snake.dir) {
    q.length = 0;
    return;
  }
  // Разворот на 180° запрещён, но может быть вторым поворотом после первого.
  if (newDir === OPPOSITE[snake.dir]) {
    if (q.length >= 1 && newDir !== OPPOSITE[q[0]] && newDir !== q[0]) {
      if (q.length === 1) q.push(newDir);
      else q[1] = newDir;
    }
    return;
  }
  // Обычный поворот заменяет ранее запланированный.
  q.length = 0;
  q.push(newDir);
}

function refillApples(room) {
  if (room.apples.length >= APPLE_COUNT) return;
  const occupied = new Set();
  for (const snake of room.snakes.values()) {
    if (!snake.alive) continue;
    for (const cell of snake.cells) occupied.add(keyOf(cell));
  }
  for (const apple of room.apples) occupied.add(keyOf(apple));

  const free = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!occupied.has(x + ',' + y)) free.push({ x, y });
    }
  }
  while (room.apples.length < APPLE_COUNT && free.length > 0) {
    const index = Math.floor(Math.random() * free.length);
    room.apples.push(free.splice(index, 1)[0]);
  }
}

export class GameHub {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.rooms = new Map();
    this.teamWins = new Map();
    this.timer = null;
    this.inTimer = false;
    this.state.blockConcurrencyWhile(async () => {
      try {
        const stored = await this.state.storage.list({ prefix: STORAGE_WIN_PREFIX });
        for (const [key, value] of stored) {
          if (!value || typeof value !== 'object') continue;
          const rest = key.slice(STORAGE_WIN_PREFIX.length);
          const sep = rest.indexOf(':');
          if (sep === -1) continue;
          const id = rest.slice(0, sep);
          const difficulty = rest.slice(sep + 1);
          if (!/^[0-9a-f]{64}$/.test(id)) continue;
          if (!TEAM_DIFFICULTIES.includes(difficulty)) continue;
          const wins = Math.floor(Number(value.w));
          if (!Number.isFinite(wins) || wins <= 0) continue;
          const name = sanitizeName(value.n) || 'Игрок';
          const time = Number(value.t);
          this.teamWins.set(id + ':' + difficulty, { n: name, w: wins, t: Number.isFinite(time) ? time : 0, d: difficulty });
        }
      } catch (err) {
        this.teamWins = new Map();
      }
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/team-leaderboard') {
      return this.handleTeamLeaderboard(request, url);
    }
    if (url.pathname !== '/ws') {
      return new Response('Not found', { status: 404 });
    }
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Upgrade Required', { status: 426 });
    }
    if (!isAllowedOrigin(request.headers.get('Origin'))) {
      return new Response('Forbidden', { status: 403 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();

    const fail = (message) => {
      try {
        server.send(JSON.stringify({ type: 'error', message }));
        server.close(1008, 'error');
      } catch (err) { /* соединение уже закрыто */ }
      return new Response(null, { status: 101, webSocket: client });
    };

    const name = sanitizeName(url.searchParams.get('name'));
    if (!name) return fail('Некорректное имя игрока (2–20 символов).');
    const mode = String(url.searchParams.get('mode') || 'quick').toLowerCase();
    if (mode !== 'quick' && mode !== 'create' && mode !== 'join') {
      return fail('Неизвестный режим подключения.');
    }
    const requestedTeam = parseTeam(url.searchParams.get('team'));
    const requestedSkin = sanitizeSkin(url.searchParams.get('skin'));
    const requestedSpeed = sanitizeSpeed(url.searchParams.get('speed'));
    const accountId = sanitizeAccountId(url.searchParams.get('account'));
    const requestedRoom = String(url.searchParams.get('room') || '').trim().toUpperCase();

    const now = Date.now();
    let room = null;

    if (mode === 'join') {
      if (!/^[A-Z0-9]{4,6}$/.test(requestedRoom)) {
        return fail('Введите код комнаты из 5 символов.');
      }
      room = this.rooms.get(requestedRoom) || null;
      if (!room) return fail('Комната не найдена. Проверьте код.');
      if (room.players.size >= MAX_PLAYERS) return fail('Комната заполнена.');
      if (!canJoinTeam(room, requestedTeam)) {
        return fail(requestedTeam === 'red' ? 'Команда красных заполнена.' : 'Команда синих заполнена.');
      }
    } else if (mode === 'quick') {
      let best = null;
      for (const candidate of this.rooms.values()) {
        if (!candidate.isPublic || candidate.state === 'playing') continue;
        if (candidate.players.size >= MAX_PLAYERS) continue;
        if (!canJoinTeam(candidate, requestedTeam)) continue;
        if (!best || candidate.players.size > best.players.size) best = candidate;
      }
      room = best;
    }

    if (!room) {
      if (this.rooms.size >= MAX_ROOMS) {
        return fail('Сервер комнат перегружен. Попробуйте чуть позже.');
      }
      room = this.createRoom(mode === 'quick', requestedSpeed);
    }

    const team = pickTeam(room, requestedTeam);
    if (!team) {
      if (room.players.size === 0) this.rooms.delete(room.code);
      return fail('В выбранной команде нет свободных мест.');
    }
    if (room.players.size >= MAX_PLAYERS) {
      if (room.players.size === 0) this.rooms.delete(room.code);
      return fail('Комната заполнена.');
    }

    const id = 'p_' + Math.random().toString(36).slice(2, 10) + now.toString(36);
    const player = {
      id,
      name,
      team,
      skin: requestedSkin,
      accountId,
      ws: server,
      joinedAt: now,
      score: 0,
      alive: false
    };
    room.players.set(id, player);
    if (!room.hostId) room.hostId = id;
    this.refreshTeamWinName(accountId, name);

    let windowStart = now;
    let windowCount = 0;

    server.addEventListener('message', (event) => {
      const current = Date.now();
      if (current - windowStart > 1000) {
        windowStart = current;
        windowCount = 0;
      }
      windowCount += 1;
      if (windowCount > 45) return;
      const raw = typeof event.data === 'string' ? event.data : '';
      if (!raw || raw.length > 1024) return;
      this.handleMessage(room, player, raw);
    });

    let removed = false;
    const onGone = () => {
      if (removed) return;
      removed = true;
      this.removePlayer(room, id);
    };
    server.addEventListener('close', onGone);
    server.addEventListener('error', onGone);

    this.updateAutoStart(room);

    this.send(server, {
      type: 'welcome',
      now: Date.now(),
      you: { id, name, team, skin: requestedSkin, isHost: room.hostId === id },
      room: this.snapshotRoom(room),
      tickMs: room.tickMs
    });
    this.broadcastRoom(room);
    this.scheduleTimer();
    return new Response(null, { status: 101, webSocket: client });
  }

  handleTeamLeaderboard(request, url) {
    const origin = request.headers.get('Origin');
    if (origin && !isAllowedOrigin(origin)) {
      return new Response('Forbidden', { status: 403 });
    }
    const headers = corsHeaders(request);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'GET') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405, headers });
    }

    const playerId = sanitizeAccountId(url.searchParams.get('player'));
    const requestedDifficulty = String(url.searchParams.get('difficulty') || '').toLowerCase();
    const difficulty = TEAM_DIFFICULTIES.includes(requestedDifficulty) ? requestedDifficulty : 'medium';
    const all = Array.from(this.teamWins.entries())
      .filter(([k]) => k.endsWith(':' + difficulty))
      .map(([k, value]) => {
        const sep = k.lastIndexOf(':');
        return { k: k.slice(0, sep), n: value.n, w: value.w, t: value.t || 0, d: value.d || difficulty };
      })
      .filter(entry => entry.w > 0 && entry.n)
      .sort((a, b) => b.w - a.w || a.t - b.t || a.n.localeCompare(b.n, 'ru'));
    const entries = all.slice(0, TEAM_LB_MAX);
    let me = null;
    if (playerId) {
      const index = all.findIndex(entry => entry.k === playerId);
      me = index >= 0
        ? { rank: index + 1, wins: all[index].w, name: all[index].n, difficulty }
        : { rank: null, wins: 0, name: '', difficulty };
    }

    return Response.json({
      winsToMatch: MATCH_WINS,
      difficulty,
      updatedAt: Date.now(),
      entries,
      me
    }, { headers });
  }

  refreshTeamWinName(accountId, name) {
    if (!accountId || !name) return;
    let changed = false;
    for (const difficulty of TEAM_DIFFICULTIES) {
      const entry = this.teamWins.get(accountId + ':' + difficulty);
      if (!entry || entry.n === name) continue;
      entry.n = name;
      changed = true;
      this.persistTeamWin(accountId, difficulty, entry);
    }
    return changed;
  }

  persistTeamWin(accountId, difficulty, entry) {
    try {
      const pending = this.state.storage.put(STORAGE_WIN_PREFIX + accountId + ':' + difficulty, entry);
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch (err) { /* хранилище временно недоступно */ }
  }

  recordMatchWin(room, winnerTeam) {
    const now = Date.now();
    const difficulty = speedToDifficulty(room.speed);
    const credited = new Set();
    for (const player of room.players.values()) {
      if (player.team !== winnerTeam) continue;
      const accountId = player.accountId;
      if (!accountId || credited.has(accountId)) continue;
      credited.add(accountId);
      const previous = this.teamWins.get(accountId + ':' + difficulty);
      const entry = { n: player.name, w: (previous ? previous.w : 0) + 1, t: now, d: difficulty };
      this.teamWins.set(accountId + ':' + difficulty, entry);
      this.persistTeamWin(accountId, difficulty, entry);
    }
  }

  createRoom(isPublic, speedId = DEFAULT_SPEED) {
    const code = generateCode(this.rooms);
    const speed = sanitizeSpeed(speedId);
    const room = {
      code,
      isPublic,
      autoStart: isPublic,
      state: 'lobby',
      hostId: null,
      players: new Map(),
      round: 0,
      roundWins: { red: 0, blue: 0, draw: 0 },
      matchWinner: null,
      speed,
      tickMs: SPEEDS[speed],
      startAt: null,
      nextAt: null,
      roundEndsAt: null,
      nextTickAt: null,
      tick: 0,
      snakes: new Map(),
      apples: [],
      lastResult: null
    };
    this.rooms.set(code, room);
    return room;
  }

  snapshotRoom(room) {
    return {
      code: room.code,
      state: room.state,
      public: room.isPublic,
      autoStart: room.autoStart,
      hostId: room.hostId,
      round: room.round,
      roundWins: { ...room.roundWins },
      winsToMatch: MATCH_WINS,
      matchWinner: room.matchWinner || null,
      speed: room.speed,
      tickMs: room.tickMs,
      startAt: room.startAt,
      nextAt: room.nextAt,
      roundEndsAt: room.roundEndsAt,
      durationMs: ROUND_MS,
      grid: GRID,
      teamScores: teamScores(room),
      maxPlayers: MAX_PLAYERS,
      maxTeam: MAX_TEAM,
      players: Array.from(room.players.values()).map(player => ({
        id: player.id,
        name: player.name,
        team: player.team,
        skin: player.skin || 'snake-01',
        score: player.score || 0,
        alive: !!player.alive,
        isHost: player.id === room.hostId
      })),
      lastResult: room.lastResult
    };
  }

  buildTick(room, now) {
    return {
      type: 'tick',
      now,
      tick: room.tick,
      tickMs: room.tickMs,
      speed: room.speed,
      grid: GRID,
      remaining: room.roundEndsAt ? Math.max(0, room.roundEndsAt - now) : 0,
      teamScores: teamScores(room),
      roundWins: { ...room.roundWins },
      winsToMatch: MATCH_WINS,
      snakes: Array.from(room.snakes.values())
        .filter(snake => snake.alive)
        .map(snake => ({
          id: snake.playerId,
          team: snake.team,
          name: snake.name,
          skin: snake.skin || 'snake-01',
          dir: snake.dir,
          cells: snake.cells.map(cell => ({ x: cell.x, y: cell.y })),
          score: snake.score
        })),
      players: Array.from(room.players.values()).map(player => ({
        id: player.id,
        score: player.score || 0,
        alive: !!player.alive
      })),
      apples: room.apples.map(apple => ({ x: apple.x, y: apple.y }))
    };
  }

  send(ws, payload) {
    try {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
    } catch (err) { /* соединение закрыто */ }
  }

  broadcast(room, payload) {
    const data = JSON.stringify(payload);
    for (const player of room.players.values()) {
      try {
        if (player.ws && player.ws.readyState === 1) player.ws.send(data);
      } catch (err) { /* соединение закрыто */ }
    }
  }

  broadcastRoom(room) {
    this.broadcast(room, { type: 'room', now: Date.now(), room: this.snapshotRoom(room) });
  }

  updateAutoStart(room) {
    const both = hasBothTeams(room);
    const now = Date.now();
    if (room.state === 'lobby') {
      if (!both) {
        room.startAt = null;
      } else if (room.autoStart && room.startAt == null) {
        room.startAt = now + LOBBY_COUNTDOWN_MS;
      }
    } else if (room.state === 'roundOver') {
      if (!both) room.nextAt = null;
      else if (room.nextAt == null) room.nextAt = now + ROUND_OVER_MS;
    } else if (room.state === 'matchOver') {
      if (!both) room.nextAt = null;
      else if (room.nextAt == null) room.nextAt = now + MATCH_OVER_MS;
    }
  }

  handleMessage(room, player, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (err) {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      this.send(player.ws, { type: 'pong', now: Date.now() });
      return;
    }

    if (msg.type === 'dir') {
      if (room.state !== 'playing') return;
      const snake = room.snakes.get(player.id);
      if (!snake || !snake.alive) return;
      const dir = String(msg.dir || '').toUpperCase();
      if (!DIR_VECTORS[dir]) return;
      queueDirection(snake, dir);
      return;
    }

    if (msg.type === 'start') {
      if (player.id !== room.hostId) {
        this.send(player.ws, { type: 'error', message: 'Начать матч может только создатель комнаты.' });
        return;
      }
      if (room.state === 'playing') return;
      if (!hasBothTeams(room)) {
        this.send(player.ws, { type: 'error', message: 'Нужно, чтобы в обеих командах были игроки.' });
        return;
      }
      if (room.state === 'roundOver') {
        this.startRound(room);
      } else if (room.state === 'matchOver') {
        this.startNewMatch(room);
      } else {
        room.startAt = Date.now() + START_DELAY_MS;
        this.broadcastRoom(room);
        this.scheduleTimer();
      }
      return;
    }

    if (msg.type === 'speed') {
      if (player.id !== room.hostId) {
        this.send(player.ws, { type: 'error', message: 'Менять скорость может только создатель комнаты.' });
        return;
      }
      if (room.state !== 'lobby' && room.state !== 'matchOver') {
        this.send(player.ws, { type: 'error', message: 'Скорость можно менять только до старта матча.' });
        return;
      }
      const nextSpeed = String(msg.speed || '').toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(SPEEDS, nextSpeed)) return;
      if (room.speed === nextSpeed) return;
      room.speed = nextSpeed;
      room.tickMs = SPEEDS[nextSpeed];
      this.broadcastRoom(room);
      return;
    }

    if (msg.type === 'team') {
      if (room.state === 'playing') {
        this.send(player.ws, { type: 'error', message: 'Сменить команду можно только между раундами.' });
        return;
      }
      const target = String(msg.team || '').toLowerCase();
      if (target !== 'red' && target !== 'blue') return;
      if (player.team === target) return;
      if (teamCounts(room)[target] >= MAX_TEAM) {
        this.send(player.ws, { type: 'error', message: 'Эта команда уже заполнена.' });
        return;
      }
      player.team = target;
      this.updateAutoStart(room);
      this.broadcastRoom(room);
      this.scheduleTimer();
      return;
    }

    if (msg.type === 'leave') {
      this.removePlayer(room, player.id);
      try { player.ws.close(1000, 'leave'); } catch (err) { /* уже закрыто */ }
    }
  }

  removePlayer(room, id) {
    const player = room.players.get(id);
    if (!player) return;
    room.players.delete(id);
    room.snakes.delete(id);

    if (room.hostId === id) {
      let nextHost = null;
      for (const candidate of room.players.values()) {
        if (!nextHost || candidate.joinedAt < nextHost.joinedAt) nextHost = candidate;
      }
      room.hostId = nextHost ? nextHost.id : null;
    }

    if (room.players.size === 0) {
      this.rooms.delete(room.code);
      this.scheduleTimer();
      return;
    }

    this.updateAutoStart(room);
    this.broadcastRoom(room);
    if (room.state === 'playing') {
      this.broadcast(room, this.buildTick(room, Date.now()));
    }
    this.scheduleTimer();
  }

  resetSeries(room) {
    room.round = 0;
    room.roundWins = { red: 0, blue: 0, draw: 0 };
    room.matchWinner = null;
    room.lastResult = null;
    room.startAt = null;
    room.nextAt = null;
  }

  startNewMatch(room) {
    if (!hasBothTeams(room)) {
      room.startAt = null;
      room.nextAt = null;
      this.broadcastRoom(room);
      return;
    }
    this.resetSeries(room);
    this.startRound(room);
  }

  startRound(room) {
    if (!hasBothTeams(room)) {
      room.startAt = null;
      room.nextAt = null;
      this.broadcastRoom(room);
      return;
    }
    const now = Date.now();
    room.state = 'playing';
    room.round += 1;
    room.startAt = null;
    room.nextAt = null;
    room.matchWinner = null;
    room.lastResult = null;
    room.roundEndsAt = now + ROUND_MS;
    room.nextTickAt = now + 50;
    room.tick = 0;
    room.snakes = new Map();
    room.apples = [];

    const teamPlayers = { red: [], blue: [] };
    for (const player of room.players.values()) teamPlayers[player.team].push(player);
    teamPlayers.red.sort((a, b) => a.joinedAt - b.joinedAt);
    teamPlayers.blue.sort((a, b) => a.joinedAt - b.joinedAt);

    for (const team of ['red', 'blue']) {
      teamPlayers[team].slice(0, MAX_TEAM).forEach((player, index) => {
        const row = SPAWN_ROWS[index % SPAWN_ROWS.length];
        const redHead = SPAWN_EDGE;
        const blueHead = GRID - 1 - SPAWN_EDGE;
        const cells = team === 'red'
          ? [{ x: redHead, y: row }, { x: redHead - 1, y: row }, { x: redHead - 2, y: row }]
          : [{ x: blueHead, y: row }, { x: blueHead + 1, y: row }, { x: blueHead + 2, y: row }];
        room.snakes.set(player.id, {
          playerId: player.id,
          team,
          name: player.name,
          skin: player.skin || 'snake-01',
          cells,
          dir: team === 'red' ? 'RIGHT' : 'LEFT',
          queue: [],
          alive: true,
          score: 0
        });
        player.score = 0;
        player.alive = true;
      });
    }

    refillApples(room);

    const snapshot = this.snapshotRoom(room);
    const tick = this.buildTick(room, now);
    this.broadcast(room, { type: 'roundStart', now, tickMs: room.tickMs, room: snapshot, tick });
    this.scheduleTimer();
  }

  stepRound(room) {
    const aliveSnakes = Array.from(room.snakes.values()).filter(snake => snake.alive);
    if (!aliveSnakes.length) {
      this.finishRound(room, 'all_dead');
      return;
    }

    // Сначала применяем запланированные повороты.
    for (const snake of aliveSnakes) {
      if (snake.queue.length) snake.dir = snake.queue.shift();
    }

    const heads = new Map();
    for (const snake of aliveSnakes) {
      const head = snake.cells[0];
      const vec = DIR_VECTORS[snake.dir] || DIR_VECTORS.RIGHT;
      heads.set(snake, { x: head.x + vec[0], y: head.y + vec[1] });
    }

    const appleKeys = new Set(room.apples.map(keyOf));
    const eating = new Map();
    for (const snake of aliveSnakes) {
      eating.set(snake, appleKeys.has(keyOf(heads.get(snake))));
    }

    // Своё тело: хвост освобождается, если змейка не растёт на этом ходу.
    const ownBodies = new Map();
    for (const snake of aliveSnakes) {
      const limit = eating.get(snake) ? snake.cells.length : snake.cells.length - 1;
      const body = new Set();
      for (let i = 0; i < limit; i++) body.add(keyOf(snake.cells[i]));
      ownBodies.set(snake, body);
    }

    // Змейки проходят сквозь друг друга: опасны только стены и собственное тело.
    const dead = new Set();
    for (const snake of aliveSnakes) {
      const head = heads.get(snake);
      if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) {
        dead.add(snake);
        continue;
      }
      if (ownBodies.get(snake).has(keyOf(head))) dead.add(snake);
    }

    for (const snake of aliveSnakes) {
      if (dead.has(snake)) {
        snake.alive = false;
        snake.queue.length = 0;
        continue;
      }
      const head = heads.get(snake);
      snake.cells.unshift(head);
      if (eating.get(snake)) {
        snake.score += 10;
        room.apples = room.apples.filter(apple => !(apple.x === head.x && apple.y === head.y));
      } else {
        snake.cells.pop();
      }
    }

    for (const snake of room.snakes.values()) {
      const player = room.players.get(snake.playerId);
      if (!player) continue;
      player.score = snake.score;
      player.alive = snake.alive;
    }

    room.tick += 1;
    refillApples(room);
    const now = Date.now();
    const tick = this.buildTick(room, now);
    this.broadcast(room, tick);

    const anyAlive = Array.from(room.snakes.values()).some(snake => snake.alive);
    if (!anyAlive) this.finishRound(room, 'all_dead');
  }

  finishRound(room, reason) {
    if (room.state !== 'playing') return;
    const now = Date.now();
    room.startAt = null;
    room.roundEndsAt = null;
    room.nextTickAt = null;
    room.apples = [];

    const scores = teamScores(room);
    const winner = scores.red > scores.blue ? 'red' : scores.blue > scores.red ? 'blue' : 'draw';
    if (winner === 'red' || winner === 'blue') room.roundWins[winner] += 1;
    else room.roundWins.draw += 1;

    const matchOver = winner !== 'draw' && room.roundWins[winner] >= MATCH_WINS;
    room.state = matchOver ? 'matchOver' : 'roundOver';
    room.matchWinner = matchOver ? winner : null;

    const playersResult = Array.from(room.players.values())
      .map(player => ({
        id: player.id,
        name: player.name,
        team: player.team,
        score: player.score || 0,
        alive: !!player.alive
      }))
      .sort((a, b) => b.score - a.score);

    room.lastResult = {
      round: room.round,
      winner,
      red: scores.red,
      blue: scores.blue,
      reason,
      players: playersResult,
      matchOver,
      matchWinner: matchOver ? winner : null,
      series: { ...room.roundWins }
    };
    if (matchOver) this.recordMatchWin(room, winner);
    room.nextAt = hasBothTeams(room) ? now + (matchOver ? MATCH_OVER_MS : ROUND_OVER_MS) : null;

    this.broadcast(room, {
      type: 'roundOver',
      now,
      result: room.lastResult,
      room: this.snapshotRoom(room)
    });
    this.scheduleTimer();
  }

  scheduleTimer() {
    if (this.timer !== null || this.inTimer) return;
    let next = Infinity;
    for (const room of this.rooms.values()) {
      if (room.state === 'lobby' && room.startAt != null) {
        next = Math.min(next, room.startAt);
      } else if ((room.state === 'roundOver' || room.state === 'matchOver') && room.nextAt != null) {
        next = Math.min(next, room.nextAt);
      } else if (room.state === 'playing') {
        next = Math.min(next, room.nextTickAt, room.roundEndsAt);
      }
    }
    if (!Number.isFinite(next)) return;
    const delay = Math.max(0, Math.min(1000, next - Date.now()));
    this.timer = setTimeout(() => {
      this.timer = null;
      this.inTimer = true;
      try {
        this.runDueEvents();
      } finally {
        this.inTimer = false;
      }
      this.scheduleTimer();
    }, delay);
  }

  runDueEvents() {
    const now = Date.now();
    for (const room of Array.from(this.rooms.values())) {
      if (room.state === 'lobby' && room.startAt != null && now >= room.startAt) {
        this.startNewMatch(room);
        continue;
      }
      if (room.state === 'roundOver' && room.nextAt != null && now >= room.nextAt) {
        this.startRound(room);
        continue;
      }
      if (room.state === 'matchOver' && room.nextAt != null && now >= room.nextAt) {
        this.startNewMatch(room);
        continue;
      }
      if (room.state !== 'playing') continue;

      if (now >= room.roundEndsAt) {
        this.finishRound(room, 'time');
        continue;
      }
      let steps = 0;
      while (room.state === 'playing' && room.nextTickAt <= now && steps < 4) {
        room.nextTickAt += room.tickMs;
        this.stepRound(room);
        steps += 1;
      }
      if (room.state === 'playing' && now >= room.roundEndsAt) {
        this.finishRound(room, 'time');
        continue;
      }
      if (room.state === 'playing' && room.nextTickAt < now - room.tickMs * 2) {
        room.nextTickAt = now + room.tickMs;
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'snake-multiplayer', winsToMatch: MATCH_WINS, speeds: Object.keys(SPEEDS) });
    }
    if (url.pathname === '/ws' || url.pathname === '/team-leaderboard') {
      if (url.pathname === '/ws' && (request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('Upgrade Required', { status: 426 });
      }
      if (!isAllowedOrigin(request.headers.get('Origin'))) {
        return new Response('Forbidden', { status: 403 });
      }
      const id = env.GAME_HUB.idFromName('global');
      return env.GAME_HUB.get(id).fetch(request);
    }
    return new Response('Snake multiplayer server', { status: 200 });
  }
};
