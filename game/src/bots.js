// BotArena built-in bots — deterministic strategies behind one interface.
// A bot is { id, name, tagline, bid(state) } where state is the visible state
// (size, ceiling, cost, capacityLeft, ordersLeft, seat, seeded random) and
// bid() returns one integer bid, or null to pass. Same state, same bid.
(function () {
  'use strict';
  function clampBid(state, wanted) { // keep a bid legal, or pass when no legal bid exists
    if (state.capacityLeft < state.size) return null;
    var bid = Math.min(state.ceiling, Math.max(state.cost + 1, Math.round(wanted)));
    return bid > state.cost ? bid : null;
  }
  function sprintBot(state) { // bids low to win volume: cost + 1, always
    return clampBid(state, state.cost + 1);
  }
  function margeBot(state) { // bids for margin: near the ceiling, passes thin orders
    if (state.ceiling - state.cost < 4) return null;
    return clampBid(state, state.ceiling - 1);
  }
  function taktikV1Bot(state) { // adapts to capacity and orders left (version 1)
    var pressure = state.capacityLeft / Math.max(1, state.ordersLeft);
    var margin = pressure > 1.2 ? 2 : pressure > 0.7 ? 4 : 7;
    if (state.ordersLeft <= 5 && state.capacityLeft >= state.size) margin = 1;
    return clampBid(state, state.cost + margin);
  }
  function taktikV2Bot(state) { // version 2: prices scarcity + order size, dumps late
    var pressure = state.capacityLeft / Math.max(1, state.ordersLeft);
    var margin = pressure > 1.4 ? 1 : pressure > 0.9 ? 3 : pressure > 0.55 ? 6 : 9;
    if (state.size >= 4) margin += 2;               // big orders must pay for capacity
    if (state.ceiling - state.cost >= 12) margin += 3; // rich ceilings: take more
    if (state.ordersLeft <= 4) margin = 1;          // spend leftover capacity
    if (pressure < 0.4 && state.ceiling - state.cost < 6) return null; // save capacity
    return clampBid(state, state.cost + margin);
  }
  function zufallFixBot(state) { // seeded pseudo-random margin, reproducible per seed
    var span = state.ceiling - state.cost;
    if (span < 1) return null;
    return clampBid(state, state.cost + 1 + Math.floor(state.random() * span));
  }
  function vaultBot(state) { // hoards capacity for rich orders only
    if (state.ceiling - state.cost < 9 && state.ordersLeft > 6) return null;
    return clampBid(state, state.cost + Math.max(2, Math.floor((state.ceiling - state.cost) / 2)));
  }
  function makeCustomBot(name, margin, minProfit, lateDump) { // developer-page builder
    return {
      id: 'custom-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: name, tagline: 'your bot: margin +' + margin + ', min profit ' + minProfit,
      bid: function (state) {
        if (state.ceiling - state.cost < minProfit && state.ordersLeft > lateDump) return null;
        var m = state.ordersLeft <= lateDump ? 1 : margin;
        return clampBid(state, state.cost + m);
      }
    };
  }
  var BUILT_IN_BOTS = [
    { id: 'sprint', name: 'Sprint', tagline: 'bids low to win volume (cost + 1)', bid: sprintBot },
    { id: 'marge', name: 'Marge', tagline: 'bids for margin, passes thin orders', bid: margeBot },
    { id: 'taktik-v2', name: 'Taktik v2', tagline: 'adapts to capacity, orders left, size', bid: taktikV2Bot },
    { id: 'taktik-v1', name: 'Taktik v1', tagline: 'earlier Taktik, for version comparison', bid: taktikV1Bot },
    { id: 'zufall-fix', name: 'Zufall-fix', tagline: 'seeded pseudo-random margin', bid: zufallFixBot },
    { id: 'vault', name: 'Vault', tagline: 'hoards capacity for rich orders', bid: vaultBot }
  ];
  function botById(id) {
    for (var i = 0; i < BUILT_IN_BOTS.length; i++) if (BUILT_IN_BOTS[i].id === id) return BUILT_IN_BOTS[i];
    return BUILT_IN_BOTS[0];
  }
  window.BotArenaBots = { BUILT_IN_BOTS: BUILT_IN_BOTS, botById: botById, makeCustomBot: makeCustomBot, clampBid: clampBid };
})();
