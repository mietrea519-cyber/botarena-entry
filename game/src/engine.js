// BotArena duel engine — sealed-bid delivery orders, exactly as the brief states.
// 30 orders (size 1-5, ceiling 8-28) · capacity 24 each playing · cost 3/unit ·
// valid bid: integer, above cost, at/below ceiling, enough capacity, or pass ·
// lowest valid bid wins, ties go to Seat A (fixed priority) · winner spends
// capacity and earns bid - cost · the sequence is played twice, seats swapped.
(function () {
  'use strict';
  var ORDERS_PER_DUEL = 30, START_CAPACITY = 24, COST_PER_UNIT = 3;

  function hashSeedText(text) { // stable string seed -> uint32
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(seedNumber) { // deterministic PRNG, same seed = same stream
    var a = seedNumber >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function generateOrderSequence(seed) { // 30 orders from the seed alone
    var rng = mulberry32(hashSeedText('orders:' + seed));
    var orders = [];
    for (var i = 0; i < ORDERS_PER_DUEL; i++) {
      orders.push({ index: i + 1, size: 1 + Math.floor(rng() * 5), ceiling: 8 + Math.floor(rng() * 21) });
    }
    return orders;
  }
  function validateBid(bid, order, capacityLeft) { // returns reason string, or '' when valid
    if (bid === null || bid === undefined) return 'pass';
    if (!Number.isInteger(bid)) return 'not an integer';
    if (capacityLeft < order.size) return 'not enough capacity';
    if (bid <= COST_PER_UNIT * order.size) return 'at or below cost ' + (COST_PER_UNIT * order.size);
    if (bid > order.ceiling) return 'above ceiling ' + order.ceiling;
    return '';
  }
  function visibleStateForBot(order, capacityLeft, seat, rng) {
    // What a bot may see: order size, price ceiling, its own remaining capacity.
    return {
      orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index + 1,
      size: order.size, ceiling: order.ceiling, cost: COST_PER_UNIT * order.size,
      capacityLeft: capacityLeft, seat: seat, random: rng
    };
  }
  function playOnePlaying(orders, seatABot, seatBBot, seed, playingNumber) {
    var cap = { A: START_CAPACITY, B: START_CAPACITY };
    var score = { A: 0, B: 0 };
    var rngA = mulberry32(hashSeedText(seed + ':p' + playingNumber + ':' + seatABot.id));
    var rngB = mulberry32(hashSeedText(seed + ':p' + playingNumber + ':' + seatBBot.id));
    var rounds = orders.map(function (order) {
      var bidA = seatABot.bid(visibleStateForBot(order, cap.A, 'A', rngA));
      var bidB = seatBBot.bid(visibleStateForBot(order, cap.B, 'B', rngB));
      var whyA = validateBid(bidA, order, cap.A);
      var whyB = validateBid(bidB, order, cap.B);
      var okA = whyA === '', okB = whyB === '';
      var winner = null, reason = '';
      if (okA && okB) {
        if (bidA < bidB) { winner = 'A'; reason = seatABot.name + ' bid lower (' + bidA + ' < ' + bidB + ')'; }
        else if (bidB < bidA) { winner = 'B'; reason = seatBBot.name + ' bid lower (' + bidB + ' < ' + bidA + ')'; }
        else { winner = 'A'; reason = 'equal bids ' + bidA + ' — fixed Seat A priority decides'; }
      } else if (okA) { winner = 'A'; reason = 'only valid bid (' + seatBBot.name + ': ' + whyB + ')'; }
      else if (okB) { winner = 'B'; reason = 'only valid bid (' + seatABot.name + ': ' + whyA + ')'; }
      else { reason = 'no valid bid — order goes to nobody (' + whyA + ' / ' + whyB + ')'; }
      var profit = 0;
      if (winner) {
        profit = (winner === 'A' ? bidA : bidB) - COST_PER_UNIT * order.size;
        cap[winner] -= order.size;
        score[winner] += profit;
      }
      return {
        playing: playingNumber, order: order.index, size: order.size, ceiling: order.ceiling,
        cost: COST_PER_UNIT * order.size,
        seatA: seatABot.name, seatB: seatBBot.name,
        bidA: bidA == null ? null : bidA, bidB: bidB == null ? null : bidB,
        validA: okA, validB: okB, whyA: whyA, whyB: whyB,
        winnerSeat: winner, winner: winner === 'A' ? seatABot.name : winner === 'B' ? seatBBot.name : null,
        profit: profit, reason: reason,
        capacityA: cap.A, capacityB: cap.B, scoreA: score.A, scoreB: score.B
      };
    });
    return { playing: playingNumber, seatA: seatABot.name, seatB: seatBBot.name, rounds: rounds, scoreA: score.A, scoreB: score.B };
  }
  function hashDuelLog(logWithoutHash) { // short stable hash of the whole log (cyrb53)
    var text = JSON.stringify(logWithoutHash);
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ('0000000' + (h2 >>> 0).toString(16)).slice(-8) + ('0000000' + (h1 >>> 0).toString(16)).slice(-8);
  }
  function runDuel(botA, botB, seed) { // both playings, seats swapped, totals decide
    var orders = generateOrderSequence(seed);
    var first = playOnePlaying(orders, botA, botB, seed, 1);
    var second = playOnePlaying(orders, botB, botA, seed, 2); // seats swapped
    var totalA = first.scoreA + second.scoreB;
    var totalB = first.scoreB + second.scoreA;
    var log = {
      app: 'BotArena', version: 1, seed: String(seed), botA: botA.name, botB: botB.name,
      rules: { orders: ORDERS_PER_DUEL, startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT, tiePriority: 'Seat A' },
      orders: orders, playings: [first, second],
      totalA: totalA, totalB: totalB,
      winner: totalA > totalB ? botA.name : totalB > totalA ? botB.name : 'Draw'
    };
    log.logHash = hashDuelLog(log);
    return log;
  }
  function flattenRounds(log) { // 60 steps for arena playback and replay stepping
    return log.playings[0].rounds.concat(log.playings[1].rounds);
  }
  window.BotArenaEngine = {
    ORDERS_PER_DUEL: ORDERS_PER_DUEL, START_CAPACITY: START_CAPACITY, COST_PER_UNIT: COST_PER_UNIT,
    generateOrderSequence: generateOrderSequence, validateBid: validateBid,
    runDuel: runDuel, flattenRounds: flattenRounds, hashDuelLog: hashDuelLog, mulberry32: mulberry32
  };
})();
