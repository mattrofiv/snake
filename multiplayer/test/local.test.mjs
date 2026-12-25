// Интеграционный тест локального/живого Worker'а комнат.
// Запуск: node multiplayer/test/local.test.mjs [ws://127.0.0.1:8788/ws]
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const WS_URL = process.argv[2] || 'ws://127.0.0.1:8788/ws';
const HTTP_BASE = WS_URL.replace(/^ws/, 'http').replace(/\/ws$/, '');
// На живом сервере тест матча по умолчанию пропускается, чтобы не добавлять
// тестовые победы в настоящую таблицу команд.
const RUN_MATCH_TEST = !/workers\.dev/i.test(WS_URL) || process.env.ALLOW_LIVE_WINS === '1';
const randomAccountId = () => randomBytes(32).toString('hex');

function connect(params) {
  const qs = new URLSearchParams(params).toString();
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_URL}?${qs}`);
    const messages = [];
    const waiters = [];
    const listeners = [];
    let closed = false;
    const client = {
      ws,
      messages,
      get closed() { return closed; },
      send(obj) { ws.send(JSON.stringify(obj)); },
      close() { try { ws.close(); } catch {} },
      onMessage(fn) { listeners.push(fn); },
      waitFor(predicate, timeout = 10000, label = 'message') {
        return new Promise((res, rej) => {
          const timer = setTimeout(() => rej(new Error(`timeout waiting for ${label}`)), timeout);
          const check = () => {
            const idx = messages.findIndex(predicate);
            if (idx !== -1) {
              clearTimeout(timer);
              res(messages.splice(idx, 1)[0]);
              return true;
            }
            return false;
          };
          if (check()) return;
          const waiter = { check, rej, timer };
          waiters.push(waiter);
        });
      }
    };
    ws.addEventListener('open', () => resolve(client));
    ws.addEventListener('error', () => reject(new Error('websocket connection failed')));
    ws.addEventListener('message', (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].check()) waiters.splice(i, 1);
      }
      for (const listener of listeners) {
        try { listener(msg); } catch (err) { if (process.env.TEST_DEBUG) console.error('LISTENER ERROR', err); }
      }
    });
    ws.addEventListener('close', () => { closed = true; });
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const isType = type => msg => msg.type === type;

async function fetchTeamLeaderboard(playerId, difficulty = 'hard') {
  const params = new URLSearchParams();
  if (playerId) params.set('player', playerId);
  if (difficulty) params.set('difficulty', difficulty);
  const qs = params.toString();
  const response = await fetch(`${HTTP_BASE}/team-leaderboard${qs ? `?${qs}` : ''}`);
  assert.equal(response.status, 200, 'team leaderboard responds 200');
  return response.json();
}

const MOVE_DIRS = [
  { dir: 'UP', dx: 0, dy: -1 },
  { dir: 'DOWN', dx: 0, dy: 1 },
  { dir: 'LEFT', dx: -1, dy: 0 },
  { dir: 'RIGHT', dx: 1, dy: 0 }
];
const OPPOSITE_DIR = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
const GRID_SIZE = 40;

// Первый шаг кратчайшего пути к ближайшему яблоку (BFS без стен и своего тела).
function nextDirToApple(snake, apples) {
  const head = snake.cells[0];
  const blocked = new Set(snake.cells.map(cell => cell.x + ',' + cell.y));
  const appleKeys = new Set(apples.map(apple => apple.x + ',' + apple.y));
  const seen = new Set([head.x + ',' + head.y]);
  const queue = [{ x: head.x, y: head.y, first: null }];
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    if (cur.first && appleKeys.has(cur.x + ',' + cur.y)) return cur.first;
    for (const step of MOVE_DIRS) {
      if (!cur.first && step.dir === OPPOSITE_DIR[snake.dir]) continue;
      const nx = cur.x + step.dx;
      const ny = cur.y + step.dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
      const key = nx + ',' + ny;
      if (seen.has(key) || blocked.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny, first: cur.first || step.dir });
    }
  }
  return null;
}

// Направление к ближайшей стене (после набора очков, чтобы быстро завершить раунд).
function nextDirToWall(snake) {
  const head = snake.cells[0];
  const body = new Set(snake.cells.map(cell => cell.x + ',' + cell.y));
  const options = [];
  for (const step of MOVE_DIRS) {
    if (step.dir === OPPOSITE_DIR[snake.dir]) continue;
    const nx = head.x + step.dx;
    const ny = head.y + step.dy;
    const outside = nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE;
    if (!outside && body.has(nx + ',' + ny)) continue;
    const dist = step.dir === 'UP' ? head.y
      : step.dir === 'DOWN' ? GRID_SIZE - 1 - head.y
        : step.dir === 'LEFT' ? head.x
          : GRID_SIZE - 1 - head.x;
    options.push({ dir: step.dir, dist });
  }
  options.sort((a, b) => a.dist - b.dist || (a.dir === snake.dir ? -1 : 1) - (b.dir === snake.dir ? -1 : 1));
  return options.length ? options[0].dir : snake.dir;
}

async function main() {
  // 1. Приватная комната: создание, вход, старт, ввод, выход.
  const host = await connect({ mode: 'create', name: 'Хозяин', team: 'red', skin: 'snake-47' });
  const wHost = await host.waitFor(isType('welcome'));
  assert.equal(wHost.room.state, 'lobby');
  assert.equal(wHost.room.players.length, 1);
  assert.equal(wHost.you.team, 'red');
  assert.equal(wHost.you.isHost, true);
  assert.equal(wHost.you.skin, 'snake-47');
  assert.equal(wHost.room.players[0].skin, 'snake-47');
  const code = wHost.room.code;
  assert.match(code, /^[A-Z0-9]{5}$/);

  // Некорректный идентификатор скина заменяется скином по умолчанию.
  const guest = await connect({ mode: 'join', room: code, name: 'Гость', team: 'blue', skin: 'snake-99' });
  const wGuest = await guest.waitFor(isType('welcome'));
  assert.equal(wGuest.room.code, code);
  assert.equal(wGuest.you.team, 'blue');
  assert.equal(wGuest.you.isHost, false);
  assert.equal(wGuest.you.skin, 'snake-01');
  assert.equal(wGuest.room.players.length, 2);
  assert.equal(wGuest.room.players.find(p => p.id === wGuest.you.id)?.skin, 'snake-01');

  // Автостарта в приватной комнате нет.
  await sleep(150);
  const roomNow = await host.waitFor(m => m.type === 'room' && m.room.players.length === 2);
  assert.equal(roomNow.room.startAt, null);
  assert.equal(roomNow.room.players.length, 2);

  // Гость не может стартовать.
  guest.send({ type: 'start' });
  const guestErr = await guest.waitFor(isType('error'));
  assert.match(guestErr.message, /создатель/);

  host.send({ type: 'start' });
  const starting = await host.waitFor(m => m.type === 'room' && m.room.startAt != null);
  assert.ok(starting.room.startAt > starting.now);
  const roundStart = await host.waitFor(isType('roundStart'), 5000, 'roundStart');
  assert.equal(roundStart.room.state, 'playing');
  assert.equal(roundStart.room.grid, 40);
  assert.equal(roundStart.tick.grid, 40);
  assert.equal(roundStart.tick.snakes.length, 2);
  assert.equal(roundStart.tick.apples.length, 32);
  const redStart = roundStart.tick.snakes.find(s => s.team === 'red');
  const blueStart = roundStart.tick.snakes.find(s => s.team === 'blue');
  assert.deepEqual(redStart.cells[0], { x: 8, y: 6 });
  assert.equal(redStart.dir, 'RIGHT');
  assert.equal(redStart.skin, 'snake-47');
  assert.deepEqual(blueStart.cells[0], { x: 31, y: 6 });
  assert.equal(blueStart.dir, 'LEFT');
  assert.equal(blueStart.skin, 'snake-01');
  const guestRound = await guest.waitFor(isType('roundStart'), 5000, 'guest roundStart');
  assert.equal(guestRound.room.round, 1);

  // Змейки едут навстречу друг другу по одной строке и свободно проходят сквозь друг друга.
  const crossTick = await host.waitFor(m => m.type === 'tick' && m.tick >= 14 && m.tick <= 25, 5000, 'pass-through tick');
  assert.equal(crossTick.snakes.length, 2, 'both snakes stay alive after crossing');
  assert.ok(crossTick.remaining <= 60000 && crossTick.remaining > 0);
  const redCross = crossTick.snakes.find(s => s.team === 'red');
  const blueCross = crossTick.snakes.find(s => s.team === 'blue');
  assert.ok(redCross.cells[0].x > blueCross.cells[0].x, 'snakes swapped sides');
  assert.equal(redCross.cells[0].y, 6);
  assert.equal(blueCross.cells[0].y, 6);

  // Дальше обе змейки врезаются в стену -> раунд завершается.
  const resultMsg = await host.waitFor(isType('roundOver'), 8000, 'roundOver');
  assert.equal(resultMsg.room.state, 'roundOver');
  assert.equal(resultMsg.result.reason, 'all_dead');
  assert.ok(['red', 'blue', 'draw'].includes(resultMsg.result.winner));
  assert.equal(resultMsg.room.roundWins.draw + resultMsg.room.roundWins.red + resultMsg.room.roundWins.blue, 1);
  assert.ok(resultMsg.room.nextAt > resultMsg.now);
  assert.equal(resultMsg.result.players.length, 2);

  // 2. Смена команды между раундами и выход.
  const q3 = await connect({ mode: 'join', room: code, name: 'Третий', team: 'auto' });
  const w3 = await q3.waitFor(isType('welcome'));
  assert.ok(['red', 'blue'].includes(w3.you.team));
  const target = w3.you.team === 'red' ? 'blue' : 'red';
  q3.send({ type: 'team', team: target });
  const changed = await q3.waitFor(m => m.type === 'room' && m.room.players.find(p => p.id === w3.you.id)?.team === target, 3000, 'team change');
  assert.ok(changed);
  q3.send({ type: 'leave' });
  await sleep(150);

  // 3. Быстрый матч: двое auto попадают в одну публичную комнату и автостартуют.
  // Скорость задаёт создатель комнаты; при входе в существующую комнату она не меняется.
  const q1 = await connect({ mode: 'quick', name: 'Игрок Один', team: 'auto', skin: 'snake-50', speed: 'fast' });
  const qw1 = await q1.waitFor(isType('welcome'));
  assert.equal(qw1.room.public, true);
  assert.equal(qw1.room.grid, 40);
  assert.equal(qw1.you.team, 'red');
  assert.equal(qw1.you.skin, 'snake-50');
  assert.equal(qw1.room.speed, 'fast');
  assert.equal(qw1.room.tickMs, 90);
  const q2 = await connect({ mode: 'quick', name: 'Игрок Два', team: 'auto', speed: 'slow' });
  const qw2 = await q2.waitFor(isType('welcome'));
  assert.equal(qw2.room.code, qw1.room.code);
  assert.equal(qw2.you.team, 'blue');
  assert.equal(qw2.room.speed, 'fast');
  assert.equal(qw2.room.tickMs, 90);
  const qRoom = await q1.waitFor(m => m.type === 'room' && m.room.startAt != null, 3000, 'quick startAt');
  assert.ok(qRoom.room.startAt > qRoom.now);
  const qStart = await q1.waitFor(isType('roundStart'), 7000, 'quick roundStart');
  assert.equal(qStart.room.players.length, 2);
  assert.equal(qStart.tickMs, 90);
  assert.equal(qStart.tick.tickMs, 90);
  assert.equal(qStart.tick.snakes.find(s => s.id === qw1.you.id)?.skin, 'snake-50');
  assert.equal(qStart.tick.snakes.find(s => s.id === qw2.you.id)?.skin, 'snake-01');
  // В быстром матче тоже можно завершить раунд, уведя обе змейки в стену.
  q1.send({ type: 'dir', dir: 'UP' });
  q2.send({ type: 'dir', dir: 'UP' });
  const qOver = await q1.waitFor(isType('roundOver'), 8000, 'quick roundOver');
  assert.equal(qOver.room.state, 'roundOver');

  // 3b. Матч до 5 побед, смена скорости и таблица команд.
  if (RUN_MATCH_TEST) {
    const redAccount = randomAccountId();
    const blueAccount = randomAccountId();
    const redName = 'Ред-' + randomBytes(3).toString('hex');
    const blueName = 'Блу-' + randomBytes(3).toString('hex');
    const matchHost = await connect({
      mode: 'create', name: redName, team: 'red', skin: 'snake-01', speed: 'fast', account: redAccount
    });
    const mwHost = await matchHost.waitFor(isType('welcome'));
    assert.equal(mwHost.you.isHost, true);
    assert.equal(mwHost.room.state, 'lobby');
    assert.equal(mwHost.room.speed, 'fast');
    assert.equal(mwHost.room.tickMs, 90);
    assert.equal(mwHost.room.winsToMatch, 5);
    assert.equal(mwHost.room.matchWinner, null);
    assert.equal(mwHost.room.roundWins.red, 0);
    assert.equal(mwHost.room.roundWins.blue, 0);
    const matchCode = mwHost.room.code;

    const matchGuest = await connect({
      mode: 'join', room: matchCode, name: blueName, team: 'blue', speed: 'slow', account: blueAccount
    });
    const mwGuest = await matchGuest.waitFor(isType('welcome'));
    assert.equal(mwGuest.room.speed, 'fast', 'гость получает скорость комнаты');
    assert.equal(mwGuest.room.tickMs, 90);
    assert.equal(mwGuest.you.isHost, false);
    const hostId = mwHost.you.id;
    const guestId = mwGuest.you.id;

    // Хост меняет скорость в лобби, гость — не может.
    matchHost.send({ type: 'speed', speed: 'slow' });
    const slowRoom = await matchHost.waitFor(m => m.type === 'room' && m.room.speed === 'slow', 3000, 'slow room');
    assert.equal(slowRoom.room.tickMs, 190);
    matchGuest.send({ type: 'speed', speed: 'normal' });
    const speedErr = await matchGuest.waitFor(isType('error'));
    assert.match(speedErr.message, /создатель/);
    matchHost.send({ type: 'speed', speed: 'extreme' });
    const extremeRoom = await matchHost.waitFor(m => m.type === 'room' && m.room.speed === 'extreme', 3000, 'extreme room');
    assert.equal(extremeRoom.room.tickMs, 60);
    matchHost.send({ type: 'speed', speed: 'fast' });
    const fastRoom = await matchHost.waitFor(m => m.type === 'room' && m.room.speed === 'fast', 3000, 'fast room');
    assert.equal(fastRoom.room.tickMs, 90);

    // Автопилот красных: набираем запас яблок (больше любого возможного счёта синих),
    // затем идём в ближайшую стену, чтобы быстро завершить раунд.
    // В тике присутствуют только живые змейки (без поля alive).
    matchHost.onMessage(msg => {
      if (msg.type !== 'tick') return;
      const red = msg.snakes.find(snake => snake.id === hostId);
      if (!red) return;
      const blueScore = (msg.players || []).reduce(
        (best, player) => player.id === guestId ? Math.max(best, player.score || 0) : best, 0
      );
      const targetScore = Math.max(30, blueScore + 10);
      const dir = red.score >= targetScore ? nextDirToWall(red) : nextDirToApple(red, msg.apples || []);
      if (dir && dir !== red.dir) matchHost.send({ type: 'dir', dir });
    });
    // Синие сразу поворачивают вверх и врезаются в стену.
    matchGuest.onMessage(msg => {
      if (msg.type === 'roundStart') {
        matchGuest.send({ type: 'dir', dir: 'UP' });
        return;
      }
      if (msg.type !== 'tick') return;
      const blue = msg.snakes.find(snake => snake.id === guestId);
      if (blue && blue.dir !== 'UP' && blue.cells[0].y > 0) {
        matchGuest.send({ type: 'dir', dir: 'UP' });
      }
    });

    matchHost.send({ type: 'start' });
    for (let roundIndex = 1; roundIndex <= 5; roundIndex++) {
      const rs = await matchHost.waitFor(isType('roundStart'), 8000, `match roundStart ${roundIndex}`);
      assert.equal(rs.room.state, 'playing');
      assert.equal(rs.room.round, roundIndex);
      assert.equal(rs.tickMs, 90);
      assert.equal(rs.room.tickMs, 90);
      assert.equal(rs.room.speed, 'fast');
      if (roundIndex === 1) {
        // Во время игры скорость менять нельзя.
        matchHost.send({ type: 'speed', speed: 'slow' });
        const lockedErr = await matchHost.waitFor(isType('error'), 2000, 'speed locked error');
        assert.match(lockedErr.message, /до старта/);
      }
      const over = await matchHost.waitFor(isType('roundOver'), 15000, `match roundOver ${roundIndex}`);
      assert.equal(
        over.result.winner, 'red',
        `red wins round ${roundIndex} (red ${over.result.red} : blue ${over.result.blue}, ${over.result.reason})`
      );
      assert.equal(over.result.matchOver, roundIndex === 5);
      assert.equal(over.result.series.red, roundIndex);
      assert.equal(over.result.series.blue, 0);
      assert.equal(over.room.roundWins.red, roundIndex);
      if (roundIndex < 5) {
        assert.equal(over.room.state, 'roundOver');
        assert.equal(over.room.matchWinner, null);
        assert.ok(over.room.nextAt > over.now);
        // Хост сразу запускает следующий раунд, не дожидаясь таймера.
        matchHost.send({ type: 'start' });
      } else {
        assert.equal(over.room.state, 'matchOver');
        assert.equal(over.room.matchWinner, 'red');
        assert.equal(over.room.roundWins.red, 5);
        assert.equal(over.room.winsToMatch, 5);
        assert.ok(over.room.nextAt > over.now);
        assert.equal(over.result.matchWinner, 'red');
      }
    }

    // Победа в матче записана в отдельную таблицу команд для сложности «сложный»
    // (скорость fast -> hard) и не попала в другие сложности.
    const lbRed = await fetchTeamLeaderboard(redAccount, 'hard');
    assert.equal(lbRed.winsToMatch, 5);
    assert.equal(lbRed.difficulty, 'hard');
    assert.ok(lbRed.me);
    assert.equal(lbRed.me.wins, 1);
    assert.equal(lbRed.me.difficulty, 'hard');
    assert.ok(lbRed.me.rank >= 1);
    const redRow = lbRed.entries.find(entry => entry.k === redAccount);
    assert.ok(redRow, 'победитель есть в таблице команд');
    assert.equal(redRow.n, redName);
    assert.equal(redRow.w, 1);
    const lbBlue = await fetchTeamLeaderboard(blueAccount, 'hard');
    assert.equal(lbBlue.me.wins, 0);
    assert.equal(lbBlue.entries.some(entry => entry.k === blueAccount), false);
    const lbRedEasy = await fetchTeamLeaderboard(redAccount, 'easy');
    assert.equal(lbRedEasy.me.wins, 0, 'победа на сложном не попадает в лёгкую таблицу');
    assert.equal(lbRedEasy.entries.some(entry => entry.k === redAccount), false);

    // Неизвестная сложность не ломает ответ и трактуется как «нормальная».
    const lbUnknown = await fetchTeamLeaderboard(redAccount, 'unknown');
    assert.equal(lbUnknown.difficulty, 'medium');
    assert.equal(lbUnknown.me.wins, 0);
    assert.equal(lbUnknown.entries.some(entry => entry.k === redAccount), false);

    // Имя игрока в таблице команд обновляется при входе в комнату с тем же аккаунтом,
    // даже если комната создана на другой скорости (сложности).
    const renamed = redName + '2';
    const refreshConn = await connect({
      mode: 'create', name: renamed, team: 'red', speed: 'slow', account: redAccount
    });
    const refreshWelcome = await refreshConn.waitFor(isType('welcome'));
    assert.ok(refreshWelcome.room.code);
    const lbRenamed = await fetchTeamLeaderboard(redAccount, 'hard');
    const renamedRow = lbRenamed.entries.find(entry => entry.k === redAccount);
    assert.ok(renamedRow, 'запись о победе осталась');
    assert.equal(renamedRow.n, renamed, 'имя в таблице команд обновилось');
    refreshConn.close();

    // Хост может сменить скорость перед новым матчем и запустить его.
    matchHost.send({ type: 'speed', speed: 'slow' });
    const nextSpeedRoom = await matchHost.waitFor(m => m.type === 'room' && m.room.speed === 'slow', 3000, 'matchOver speed');
    assert.equal(nextSpeedRoom.room.state, 'matchOver');
    assert.equal(nextSpeedRoom.room.tickMs, 190);
    matchHost.send({ type: 'start' });
    const newMatch = await matchHost.waitFor(isType('roundStart'), 5000, 'new match roundStart');
    assert.equal(newMatch.room.state, 'playing');
    assert.equal(newMatch.room.round, 1);
    assert.equal(newMatch.room.roundWins.red, 0);
    assert.equal(newMatch.room.roundWins.blue, 0);
    assert.equal(newMatch.room.matchWinner, null);
    assert.equal(newMatch.room.speed, 'slow');
    assert.equal(newMatch.tickMs, 190);
    assert.equal(newMatch.tick.tickMs, 190);

    matchHost.close();
    matchGuest.close();
    await sleep(100);
  } else {
    console.log('team match/win test skipped for live server (set ALLOW_LIVE_WINS=1 to enable)');
  }

  // 4. Ошибки подключения.
  const bad = await connect({ mode: 'join', room: 'ZZZZZ', name: 'Никто', team: 'auto' });
  const badErr = await bad.waitFor(isType('error'));
  assert.match(badErr.message, /не найдена/i);

  const badName = await connect({ mode: 'create', name: ' ', team: 'auto' });
  const badNameErr = await badName.waitFor(isType('error'));
  assert.match(badNameErr.message, /имя/i);

  for (const c of [host, guest, q1, q2, q3, bad, badName]) c.close();
  await sleep(100);
  console.log('multiplayer worker tests passed');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
