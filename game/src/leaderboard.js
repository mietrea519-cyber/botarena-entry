// BotArena leaderboard + version comparison — both driven by the real engine.
// League: round-robin, every pair duels (each duel already plays both seat
// orders), 3 league points per win, 1 per draw, average duel score shown.
// Versions: X and Y face the same three opponents on the same seeds; every
// order whose winner or profit changed is listed.
(function () {
  'use strict';
  function runRoundRobinLeague(bots, seed) {
    var table = {};
    bots.forEach(function (b) {
      table[b.name] = { name: b.name, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreFor: 0, scoreAgainst: 0 };
    });
    var fixtures = [];
    for (var i = 0; i < bots.length; i++) {
      for (var j = i + 1; j < bots.length; j++) {
        var log = window.BotArenaEngine.runDuel(bots[i], bots[j], seed + '-' + bots[i].id + '-vs-' + bots[j].id);
        var a = table[bots[i].name], b = table[bots[j].name];
        a.played++; b.played++;
        a.scoreFor += log.totalA; a.scoreAgainst += log.totalB;
        b.scoreFor += log.totalB; b.scoreAgainst += log.totalA;
        if (log.winner === 'Draw') { a.draws++; b.draws++; a.points += 1; b.points += 1; }
        else if (log.winner === bots[i].name) { a.wins++; b.losses++; a.points += 3; }
        else { b.wins++; a.losses++; b.points += 3; }
        fixtures.push({ a: bots[i].name, b: bots[j].name, totalA: log.totalA, totalB: log.totalB, winner: log.winner, logHash: log.logHash });
      }
    }
    var rows = Object.keys(table).map(function (k) {
      var r = table[k];
      r.averageScore = r.played ? Math.round((r.scoreFor / r.played) * 10) / 10 : 0;
      return r;
    }).sort(function (x, y) { return y.points - x.points || y.averageScore - x.averageScore || x.name.localeCompare(y.name); });
    return { seed: String(seed), rows: rows, fixtures: fixtures };
  }
  function compareBotVersions(versionX, versionY, opponents, seeds) {
    var perOpponent = [], changedOrders = [];
    var totalX = 0, totalY = 0, winsX = 0, winsY = 0, drawsX = 0, drawsY = 0;
    opponents.forEach(function (opponent) {
      var row = { opponent: opponent.name, scoreX: 0, scoreY: 0, opponentVsX: 0, opponentVsY: 0 };
      seeds.forEach(function (seed) {
        var logX = window.BotArenaEngine.runDuel(versionX, opponent, seed);
        var logY = window.BotArenaEngine.runDuel(versionY, opponent, seed);
        row.scoreX += logX.totalA; row.scoreY += logY.totalA;
        row.opponentVsX += logX.totalB; row.opponentVsY += logY.totalB;
        totalX += logX.totalA; totalY += logY.totalA;
        if (logX.winner === versionX.name) winsX++; else if (logX.winner === 'Draw') drawsX++;
        if (logY.winner === versionY.name) winsY++; else if (logY.winner === 'Draw') drawsY++;
        var roundsX = window.BotArenaEngine.flattenRounds(logX);
        var roundsY = window.BotArenaEngine.flattenRounds(logY);
        for (var k = 0; k < roundsX.length; k++) {
          var rx = roundsX[k], ry = roundsY[k];
          // Normalise winner to "version bot / opponent / nobody" for a fair diff.
          var wx = rx.winner === versionX.name ? 'version' : rx.winner === opponent.name ? 'opponent' : 'nobody';
          var wy = ry.winner === versionY.name ? 'version' : ry.winner === opponent.name ? 'opponent' : 'nobody';
          var px = wx === 'version' ? rx.profit : 0, py = wy === 'version' ? ry.profit : 0;
          if (wx !== wy || px !== py) {
            changedOrders.push({
              opponent: opponent.name, seed: String(seed), playing: rx.playing, order: rx.order,
              size: rx.size, ceiling: rx.ceiling,
              xResult: wx + (px ? ' +' + px : ''), yResult: wy + (py ? ' +' + py : ''),
              delta: py - px
            });
          }
        }
      });
      row.delta = row.scoreY - row.scoreX;
      perOpponent.push(row);
    });
    changedOrders.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    return {
      versionX: versionX.name, versionY: versionY.name,
      opponents: opponents.map(function (o) { return o.name; }), seeds: seeds.map(String),
      perOpponent: perOpponent, totalX: totalX, totalY: totalY, delta: totalY - totalX,
      winsX: winsX, winsY: winsY, drawsX: drawsX, drawsY: drawsY,
      changedOrders: changedOrders
    };
  }
  window.BotArenaLeaderboard = { runRoundRobinLeague: runRoundRobinLeague, compareBotVersions: compareBotVersions };
})();
