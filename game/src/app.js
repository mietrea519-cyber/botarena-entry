// BotArena app — four screens over one real duel engine (no hard-coded results):
// Arena (live duel, play/pause/step), Replay (seed + log hash, why each order
// was won), Leaderboard + version comparison, Developer (bot interface,
// build-your-bot, JSON log export/import).
(function () {
  'use strict';
  var E = window.BotArenaEngine, B = window.BotArenaBots;
  var R = window.BotArenaReplay, L = window.BotArenaLeaderboard;
  var params = new URLSearchParams(location.search);
  var state = {
    screen: params.get('shot') || 'arena',
    botAId: params.get('a') || 'taktik-v2',
    botBId: params.get('b') || 'marge',
    seed: params.get('seed') || 'clash-5',
    step: parseInt(params.get('step') || '18', 10),
    playing: false, timer: null,
    leagueSeed: 'league-7', customBot: null,
    importMessage: ''
  };
  var log = null;
  function allBots() { return state.customBot ? B.BUILT_IN_BOTS.concat([state.customBot]) : B.BUILT_IN_BOTS; }
  function botById(id) {
    var bots = allBots();
    for (var i = 0; i < bots.length; i++) if (bots[i].id === id) return bots[i];
    return bots[0];
  }
  function newDuel() {
    log = E.runDuel(botById(state.botAId), botById(state.botBId), state.seed);
    state.step = Math.max(0, Math.min(60, state.step));
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function botOptions(selected) {
    return allBots().map(function (b) {
      return '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(b.name) + ' — ' + esc(b.tagline) + '</option>';
    }).join('');
  }
  function seedBar(huge) {
    return '<div class="seedbar' + (huge ? ' huge' : '') + '">' +
      '<div><div class="k">SEED</div><div class="v">' + esc(log.seed) + '</div></div>' +
      '<div><div class="k">DUEL LOG HASH</div><div class="v">' + log.logHash + '</div></div>' +
      (huge ? '' : '<div><div class="k">MATCH</div><div class="v" style="font-size:24px">' + esc(log.botA) + ' vs ' + esc(log.botB) + '</div></div>') +
      '<div style="margin-left:auto;text-align:right"><div class="k">FINAL (BOTH PLAYINGS)</div><div class="v">' + log.totalA + ' : ' + log.totalB + '</div></div></div>';
  }
  function botCard(round, side) {
    var isA = side === 'A';
    var name = isA ? round.seatA : round.seatB;
    var bid = isA ? round.bidA : round.bidB;
    var valid = isA ? round.validA : round.validB;
    var why = isA ? round.whyA : round.whyB;
    var cap = isA ? round.capacityA : round.capacityB;
    var score = isA ? round.scoreA : round.scoreB;
    var won = round.winnerSeat === side;
    return '<div class="botcard ' + side.toLowerCase() + (won ? ' winner' : '') + '">' +
      '<div class="seat">SEAT ' + side + (isA ? ' · WINS TIES' : '') + '</div>' +
      '<div class="botname">' + esc(name) + (won ? ' ★' : '') + '</div>' +
      '<div class="bid">' + (bid === null ? 'PASS' : bid) + ' <small>pts bid</small></div>' +
      '<div class="' + (valid ? 'valid' : 'invalid') + '">' + (valid ? '✓ valid bid' + (won ? ' · profit +' + round.profit : '') : '✗ ' + esc(why)) + '</div>' +
      '<div class="capbar"><div class="capfill" style="width:' + Math.round(cap / 24 * 100) + '%"></div></div>' +
      '<div>capacity left <b>' + cap + ' / 24</b> · score this playing <b>' + score + '</b></div></div>';
  }
  function duelStage(step) {
    var view = R.replayStateAtStep(log, step);
    var round = view.current || E.flattenRounds(log)[0];
    var dots = E.flattenRounds(log).map(function (r, i) {
      var cls = i >= step ? '' : r.winner === log.botA ? 'wonA' : r.winner === log.botB ? 'wonB' : 'none';
      return '<div class="dot ' + cls + (i === step - 1 ? ' now' : '') + '" title="Playing ' + r.playing + ' order ' + r.order + '">' + r.order + '</div>';
    }).join('');
    return '<div class="versus">' + botCard(round, 'A') +
      '<div class="ordercard"><div>PLAYING ' + round.playing + ' OF 2' + (round.playing === 2 ? ' · SEATS SWAPPED' : '') + '</div>' +
      '<div class="big">Order ' + round.order + '<span style="font-size:20px">/30</span></div>' +
      '<div>needs <b>' + round.size + ' capacity</b><br>ceiling <b>' + round.ceiling + ' pts</b><br>cost <b>' + round.cost + ' pts</b> (3/unit)</div></div>' +
      botCard(round, 'B') + '</div>' +
      '<div class="scorebar"><span style="color:#2dd4bf">' + esc(log.botA) + '</span><span class="num">' + view.totals[log.botA] + ' : ' + view.totals[log.botB] + '</span>' +
      '<span style="color:#f59e0b">' + esc(log.botB) + '</span><span class="muted">step ' + step + ' / 60 · orders won ' + view.ordersWon[log.botA] + '–' + view.ordersWon[log.botB] + '</span></div>' +
      '<div class="why">' + esc(R.explainRound(round)) + (view.finished ? ' <b>Duel finished: ' + esc(log.winner) + (log.winner === 'Draw' ? '' : ' wins') + ' ' + log.totalA + ':' + log.totalB + '.</b>' : '') + '</div>' +
      '<div class="dots">' + dots + '</div>';
  }
  function recentLogTable(step) {
    var rounds = E.flattenRounds(log).slice(Math.max(0, step - 9), step);
    return '<table><tr><th>#</th><th>Order</th><th>Bids A/B</th><th>Winner</th><th>+</th></tr>' + rounds.map(function (r, i) {
      return '<tr' + (i === rounds.length - 1 ? ' class="current"' : '') + '><td>P' + r.playing + '</td><td>' + r.order + ' · size ' + r.size + ' · ceil ' + r.ceiling + '</td><td>' +
        (r.bidA === null ? 'pass' : r.bidA) + ' / ' + (r.bidB === null ? 'pass' : r.bidB) + '</td><td>' + esc(r.winner || 'nobody') + '</td><td>' + (r.profit ? '+' + r.profit : '—') + '</td></tr>';
    }).join('') + '</table>';
  }
  function controlsHtml() {
    return '<div class="card"><h2>⚔ Live duel</h2>' +
      '<label>Bot A (Seat A first)</label><select id="botA">' + botOptions(state.botAId) + '</select>' +
      '<label>Bot B</label><select id="botB">' + botOptions(state.botBId) + '</select>' +
      '<label>Seed (same seed = same orders, same log)</label><input type="text" id="seed" value="' + esc(state.seed) + '">' +
      '<div class="row"><button class="btn primary" id="newDuel">↻ New duel</button>' +
      '<button class="btn" id="playPause">' + (state.playing ? '⏸ Pause' : '▶ Play') + '</button>' +
      '<button class="btn" id="stepBack">◀ Step</button><button class="btn" id="stepFwd">Step ▶</button></div>' +
      '<label>Scrub 60 orders (30 × 2 playings)</label><input type="range" id="scrub" min="0" max="60" value="' + state.step + '">' +
      '<div class="rules"><b>Sealed-bid rules, exactly:</b> 30 orders, size 1–5, ceiling 8–28. Each bot starts each playing with <b>24 capacity</b>. ' +
      'A bid is valid only if integer, <b>above cost (3/unit)</b>, at/below ceiling, with enough capacity — or pass. <b>Lowest valid bid wins</b>; equal bids go to <b>Seat A</b> (fixed). ' +
      'Winner spends capacity, earns bid − cost. No valid bid → nobody. The sequence plays <b>twice, seats swapped</b>; higher total wins, equal is a draw.</div></div>';
  }
  function renderArena() {
    document.getElementById('screen-arena').innerHTML = seedBar(false) +
      '<div class="grid">' + controlsHtml() +
      '<div class="card"><h2>Arena — order by order</h2>' + duelStage(state.step) + '</div>' +
      '<div class="card"><h2>Duel log</h2>' + recentLogTable(state.step) +
      '<h3>Determinism</h3><p class="muted">Re-running seed <b>' + esc(log.seed) + '</b> with these bots reproduces log hash <b>' + log.logHash + '</b> exactly. Open Replay to verify, or export the JSON log on the Developer page.</p></div></div>';
    wireControls();
  }
  function renderReplay() {
    var verify = R.verifyReplayMatchesSeed(log, botById(state.botAId), botById(state.botBId));
    document.getElementById('screen-replay').innerHTML = seedBar(true) +
      '<div class="grid">' + controlsHtml() +
      '<div class="card"><h2>↺ Replay — why each order was won or lost</h2>' + duelStage(state.step) + '</div>' +
      '<div class="card"><h2>Replay proof</h2>' +
      '<p class="' + (verify.matches ? 'valid' : 'invalid') + '" style="font-size:17px">' + (verify.matches ? '✓ Re-run from seed reproduces this log exactly' : '✗ Hash mismatch') + '</p>' +
      '<p class="muted">Seed <b>' + esc(log.seed) + '</b> → orders, bids, winners and scores are all derived, never stored as results. Change the seed and the whole duel changes; restore it and hash <b>' + log.logHash + '</b> returns.</p>' +
      '<h3>Step through</h3><p class="muted">Use Play / Step / scrub on the left. Every order shows both sealed bids, validity, capacity, running score and the reason it was won, lost, tied to Seat A, or taken by nobody.</p>' +
      '<h3>Recent orders</h3>' + recentLogTable(state.step) + '</div></div>';
    wireControls();
  }
  function renderLeague() {
    var league = L.runRoundRobinLeague(B.BUILT_IN_BOTS, state.leagueSeed);
    var cmp = L.compareBotVersions(B.botById('taktik-v1'), B.botById('taktik-v2'),
      [B.botById('sprint'), B.botById('marge'), B.botById('vault')], ['cmp-1', 'cmp-2', 'cmp-3', 'cmp-4', 'cmp-5']);
    var leagueRows = league.rows.map(function (r, i) {
      return '<tr' + (i === 0 ? ' class="current"' : '') + '><td>' + (i + 1) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + r.played + '</td><td>' + r.wins + '</td><td>' + r.draws + '</td><td>' + r.losses + '</td><td><b>' + r.points + '</b></td><td>' + r.averageScore + '</td><td>' + r.scoreFor + ':' + r.scoreAgainst + '</td></tr>';
    }).join('');
    var cmpRows = cmp.perOpponent.map(function (r) {
      return '<tr><td>' + esc(r.opponent) + '</td><td>' + r.scoreX + '</td><td>' + r.scoreY + '</td><td class="' + (r.delta >= 0 ? 'pos' : 'neg') + '">' + (r.delta >= 0 ? '+' : '') + r.delta + '</td></tr>';
    }).join('');
    var changed = cmp.changedOrders.slice(0, 8).map(function (c) {
      return '<tr><td>' + esc(c.opponent) + ' · ' + esc(c.seed) + ' P' + c.playing + ' #' + c.order + '</td><td>size ' + c.size + ' ceil ' + c.ceiling + '</td><td>' + esc(c.xResult) + '</td><td>' + esc(c.yResult) + '</td><td class="' + (c.delta >= 0 ? 'pos' : 'neg') + '">' + (c.delta >= 0 ? '+' : '') + c.delta + '</td></tr>';
    }).join('');
    document.getElementById('screen-league').innerHTML =
      '<div class="grid2"><div class="card"><h2>🏆 Leaderboard — round-robin league</h2>' +
      '<p class="muted">All ' + B.BUILT_IN_BOTS.length + ' built-in bots, every pair duels on seed <b>' + esc(state.leagueSeed) + '</b> (each duel = both seat orders). 3 pts win · 1 draw · avg = average duel score.</p>' +
      '<table><tr><th>#</th><th>Bot</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th><th>Avg</th><th>For:Against</th></tr>' + leagueRows + '</table>' +
      '<h3>Fixtures</h3><div class="scroll"><table><tr><th>Match</th><th>Score</th><th>Winner</th><th>Log hash</th></tr>' +
      league.fixtures.map(function (f) { return '<tr><td>' + esc(f.a) + ' vs ' + esc(f.b) + '</td><td>' + f.totalA + ':' + f.totalB + '</td><td>' + esc(f.winner) + '</td><td>' + f.logHash + '</td></tr>'; }).join('') +
      '</table></div></div>' +
      '<div class="card"><h2>Version comparison — Taktik v1 → v2</h2>' +
      '<p class="muted">Same three opponents (Sprint, Marge, Vault), same 5 seeds (cmp-1…cmp-5), identical order sequences. Only the bot version changes.</p>' +
      '<div class="scorebar"><span>v1 total <span class="num">' + cmp.totalX + '</span></span><span class="' + (cmp.delta >= 0 ? 'pos' : 'neg') + '" style="font-size:26px">' + (cmp.delta >= 0 ? '▲ +' : '▼ ') + cmp.delta + '</span><span>v2 total <span class="num">' + cmp.totalY + '</span></span></div>' +
      '<p class="muted">Duel wins: v1 ' + cmp.winsX + ' · v2 ' + cmp.winsY + ' (of 15 each) — ' + cmp.changedOrders.length + ' orders changed result.</p>' +
      '<table><tr><th>Opponent</th><th>v1 score</th><th>v2 score</th><th>Δ</th></tr>' + cmpRows + '</table>' +
      '<h3>Orders where the result changed (biggest first)</h3>' +
      '<table><tr><th>Where</th><th>Order</th><th>v1</th><th>v2</th><th>Δ profit</th></tr>' + changed + '</table></div></div>';
  }
  function renderDeveloper() {
    document.getElementById('screen-developer').innerHTML =
      '<div class="grid2"><div class="card"><h2>&lt;/&gt; Bot interface</h2>' +
      '<p class="muted">A bot is a JavaScript function (or module exporting one). It receives only the visible state and returns one integer bid, or <b>null</b> to pass. Deterministic bots replay exactly.</p>' +
      '<pre>// state = { orderIndex, ordersLeft, size,\n//   ceiling, cost, capacityLeft, seat,\n//   random }  // random: seeded per duel\nfunction myBot(state) {\n  if (state.capacityLeft &lt; state.size) return null;\n  var margin = state.ordersLeft &lt;= 4 ? 1 : 4;\n  var bid = state.cost + margin;\n  return bid &lt;= state.ceiling ? bid : null;\n}\n// Register: add { id, name, tagline, bid: myBot }\n// to BUILT_IN_BOTS in game/src/bots.js</pre>' +
      '<h3>Build your bot (no code needed)</h3>' +
      '<label>Name</label><input type="text" id="customName" value="MyBot">' +
      '<label>Margin over cost: <span id="marginVal">4</span> pts</label><input type="range" id="customMargin" min="1" max="12" value="4">' +
      '<label>Pass unless ceiling − cost ≥ <span id="minVal">3</span></label><input type="range" id="customMin" min="1" max="14" value="3">' +
      '<div class="row"><button class="btn primary" id="addCustom">Add bot &amp; duel Sprint</button></div>' +
      '<p class="muted">Built-in bots: ' + B.BUILT_IN_BOTS.map(function (b) { return '<b>' + esc(b.name) + '</b> (' + esc(b.tagline) + ')'; }).join(' · ') + '.</p></div>' +
      '<div class="card"><h2>Duel log — JSON export / import</h2>' +
      '<p class="muted">Export the full log (seed, orders, both playings, every bid, hash). Import verifies the hash against the contents before replaying it.</p>' +
      '<textarea id="logJson" spellcheck="false">' + esc(R.exportDuelLogJson(log).slice(0, 1400)) + '\n… (full log on export)</textarea>' +
      '<div class="row"><button class="btn primary" id="exportLog">⬇ Export full JSON</button>' +
      '<button class="btn" id="importLog">⬆ Import &amp; verify</button></div>' +
      '<p id="importMsg" class="muted">' + esc(state.importMessage) + '</p>' +
      '<div class="rules">Current duel: seed <b>' + esc(log.seed) + '</b> · hash <b>' + log.logHash + '</b> · ' + esc(log.botA) + ' ' + log.totalA + ' : ' + log.totalB + ' ' + esc(log.botB) + '. Anyone with this seed and these bots reproduces it bit for bit.</div></div></div>';
    document.getElementById('customMargin').oninput = function (e) { document.getElementById('marginVal').textContent = e.target.value; };
    document.getElementById('customMin').oninput = function (e) { document.getElementById('minVal').textContent = e.target.value; };
    document.getElementById('addCustom').onclick = function () {
      state.customBot = B.makeCustomBot(document.getElementById('customName').value || 'MyBot',
        parseInt(document.getElementById('customMargin').value, 10),
        parseInt(document.getElementById('customMin').value, 10), 4);
      state.botAId = state.customBot.id; state.botBId = 'sprint'; state.step = 60;
      newDuel(); show('arena');
    };
    document.getElementById('exportLog').onclick = function () {
      var text = R.exportDuelLogJson(log);
      document.getElementById('logJson').value = text;
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'botarena-duel-' + log.seed + '-' + log.logHash + '.json';
      a.click(); URL.revokeObjectURL(a.href);
    };
    document.getElementById('importLog').onclick = function () {
      try {
        var imported = R.importDuelLogJson(document.getElementById('logJson').value);
        log = imported; state.seed = imported.seed; state.step = 60;
        state.importMessage = '✓ Imported and hash-verified: seed ' + imported.seed + ', hash ' + imported.logHash + '.';
        show('replay');
      } catch (err) {
        document.getElementById('importMsg').textContent = '✗ ' + err.message;
      }
    };
  }
  function wireControls() {
    var byId = function (id) { return document.getElementById(id); };
    if (!byId('newDuel')) return;
    byId('newDuel').onclick = function () {
      state.botAId = byId('botA').value; state.botBId = byId('botB').value;
      state.seed = byId('seed').value || 'arena-42'; state.step = 0; stopPlay(); newDuel(); render();
    };
    byId('stepFwd').onclick = function () { state.step = Math.min(60, state.step + 1); render(); };
    byId('stepBack').onclick = function () { state.step = Math.max(0, state.step - 1); render(); };
    byId('scrub').oninput = function (e) { state.step = parseInt(e.target.value, 10); render(); };
    byId('playPause').onclick = function () {
      if (state.playing) { stopPlay(); render(); return; }
      if (state.step >= 60) state.step = 0;
      state.playing = true;
      state.timer = setInterval(function () {
        state.step++;
        if (state.step >= 60) stopPlay();
        render();
      }, 650);
      render();
    };
  }
  function stopPlay() { state.playing = false; if (state.timer) clearInterval(state.timer); state.timer = null; }
  function render() {
    if (state.screen === 'replay') renderReplay();
    else if (state.screen === 'league') renderLeague();
    else if (state.screen === 'developer') renderDeveloper();
    else renderArena();
  }
  function show(screen) {
    state.screen = screen; stopPlay();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.screen === screen); });
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + screen); });
    render();
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.onclick = function () { show(b.dataset.screen); };
  });
  newDuel();
  show(['arena', 'replay', 'league', 'developer'].indexOf(state.screen) >= 0 ? state.screen : 'arena');
})();
