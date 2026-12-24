// Интеграционный тест локального/живого Worker'а комнат.
// Запуск: node multiplayer/test/local.test.mjs [ws://127.0.0.1:8788/ws]
import assert from 'node:assert/strict';

const WS_URL = process.argv[2] || 'ws://127.0.0.1:8788/ws';

function connect(params) {
  const qs = new URLSearchParams(params).toString();
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_URL}?${qs}`);
    const messages = [];
    const waiters = [];
    let closed = false;
    const client = {
      ws,
      messages,
      get closed() { return closed; },
      send(obj) { ws.send(JSON.stringify(obj)); },
      close() { try { ws.close(); } catch {} },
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
    });
    ws.addEventListener('close', () => { closed = true; });
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const isType = type => msg => msg.type === type;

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
  const q1 = await connect({ mode: 'quick', name: 'Игрок Один', team: 'auto', skin: 'snake-50' });
  const qw1 = await q1.waitFor(isType('welcome'));
  assert.equal(qw1.room.public, true);
  assert.equal(qw1.room.grid, 40);
  assert.equal(qw1.you.team, 'red');
  assert.equal(qw1.you.skin, 'snake-50');
  const q2 = await connect({ mode: 'quick', name: 'Игрок Два', team: 'auto' });
  const qw2 = await q2.waitFor(isType('welcome'));
  assert.equal(qw2.room.code, qw1.room.code);
  assert.equal(qw2.you.team, 'blue');
  const qRoom = await q1.waitFor(m => m.type === 'room' && m.room.startAt != null, 3000, 'quick startAt');
  assert.ok(qRoom.room.startAt > qRoom.now);
  const qStart = await q1.waitFor(isType('roundStart'), 7000, 'quick roundStart');
  assert.equal(qStart.room.players.length, 2);
  assert.equal(qStart.tick.snakes.find(s => s.id === qw1.you.id)?.skin, 'snake-50');
  assert.equal(qStart.tick.snakes.find(s => s.id === qw2.you.id)?.skin, 'snake-01');
  // В быстром матче тоже можно завершить раунд, уведя обе змейки в стену.
  q1.send({ type: 'dir', dir: 'UP' });
  q2.send({ type: 'dir', dir: 'UP' });
  const qOver = await q1.waitFor(isType('roundOver'), 8000, 'quick roundOver');
  assert.equal(qOver.room.state, 'roundOver');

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
