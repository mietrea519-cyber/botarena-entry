// BotArena replay — reopen any finished duel from its seed, step order by
// order, and export / import the full duel log as JSON. Re-running the seed
// must reproduce the identical log hash: that is the determinism proof.
(function () {
  'use strict';
  function exportDuelLogJson(log) { // full log, pretty JSON for sharing / diffing
    return JSON.stringify(log, null, 2);
  }
  function importDuelLogJson(text) { // parse + verify an exported log, or throw why not
    var log = JSON.parse(text);
    if (!log || log.app !== 'BotArena' || !Array.isArray(log.playings) || log.playings.length !== 2) {
      throw new Error('not a BotArena duel log (need app, seed, two playings)');
    }
    var copy = JSON.parse(JSON.stringify(log));
    var claimed = copy.logHash;
    delete copy.logHash;
    var actual = window.BotArenaEngine.hashDuelLog(copy);
    if (claimed !== actual) throw new Error('log hash mismatch: file says ' + claimed + ', contents hash to ' + actual);
    return log;
  }
  function verifyReplayMatchesSeed(log, botA, botB) { // re-run seed, compare hashes
    var rerun = window.BotArenaEngine.runDuel(botA, botB, log.seed);
    return { matches: rerun.logHash === log.logHash, rerunHash: rerun.logHash, logHash: log.logHash };
  }
  function explainRound(round) { // why this order was won or lost, in one line
    if (!round.winner) return 'Order ' + round.order + ': nobody won — ' + round.reason + '.';
    return 'Order ' + round.order + ': ' + round.winner + ' won with bid ' +
      (round.winnerSeat === 'A' ? round.bidA : round.bidB) + ' (cost ' + round.cost +
      ', profit +' + round.profit + ') — ' + round.reason + '.';
  }
  function replayStateAtStep(log, step) { // cumulative state after `step` of 60 rounds
    var rounds = window.BotArenaEngine.flattenRounds(log);
    var clamped = Math.max(0, Math.min(rounds.length, step));
    var totals = {}; totals[log.botA] = 0; totals[log.botB] = 0;
    var wins = {}; wins[log.botA] = 0; wins[log.botB] = 0;
    for (var i = 0; i < clamped; i++) {
      if (rounds[i].winner) { totals[rounds[i].winner] += rounds[i].profit; wins[rounds[i].winner]++; }
    }
    return {
      step: clamped, totalSteps: rounds.length,
      current: clamped > 0 ? rounds[clamped - 1] : null,
      next: clamped < rounds.length ? rounds[clamped] : null,
      totals: totals, ordersWon: wins,
      finished: clamped === rounds.length
    };
  }
  window.BotArenaReplay = {
    exportDuelLogJson: exportDuelLogJson, importDuelLogJson: importDuelLogJson,
    verifyReplayMatchesSeed: verifyReplayMatchesSeed, explainRound: explainRound,
    replayStateAtStep: replayStateAtStep
  };
})();
