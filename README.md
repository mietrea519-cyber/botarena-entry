# BotArena — a replayable duel arena for autonomous bots

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/c/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mietrea519-cyber/botarena-entry/rank.svg)
![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mietrea519-cyber/botarena-entry/reward.svg)

Entry for the make.fun bounty [Build BotArena: a replayable duel arena for autonomous bots](https://make.fun/c/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b).

Two bot strategies bid on delivery orders in sealed-bid duels you can watch
order by order, replay from the seed, and compare across bot versions on
identical tasks. Fully offline: no network, no sign-in, no money.

## How to open

Serve the static app (no build step):

```sh
node serve.ts          # then open http://localhost:8080
# or any static server over game/, e.g. python3 -m http.server -d game
```

`game/index.html` plus plain scripts under `game/src/` is the whole app.

## The duel rules (exactly as briefed)

- A duel has exactly **30 delivery orders**; each needs **1–5 capacity** and
  pays at most **8–28 points** (the price ceiling).
- Each bot starts each playing with **24 capacity units**.
- On every order both bots see the order size, the price ceiling and their own
  remaining capacity, then submit one hidden integer bid, or pass.
- A bid is valid only if it is **above the bot's cost (3 points per capacity
  unit)**, not above the ceiling, and the bot has enough capacity left.
- The **lowest valid bid wins**; on equal bids the fixed **Seat A priority**
  decides. No valid bid → the order goes to nobody.
- The winner spends the capacity and earns **its own bid minus its cost**.
- Every order sequence is played **twice with the seats swapped**. Higher
  total score wins the duel; equal totals are a draw.

## Screens

1. **Arena / live duel** — pick bot A, bot B and a seed; play, pause, step
   forward/back or scrub all 60 orders with both bids, winner, capacity left
   and running score visible.
2. **Replay** — reopen a duel from its seed, step through every order with
   the reason it was won or lost; seed and duel-log hash in large type, plus
   a re-run verification that the seed reproduces the log exactly.
3. **Leaderboard + version comparison** — round-robin league of all built-in
   bots (wins/draws/losses, 3/1 league points, average score), and Taktik
   v1 vs v2 against the same three opponents on the same seeds, with the
   orders whose result changed listed.
4. **Developer page** — the bot interface, a build-your-bot panel, and JSON
   export/import of a full duel log (import verifies the log hash).

## Determinism

The same seed and the same two bots always produce exactly the same duel log.
Orders, bot randomness and the log hash are all derived from the seed
(`game/src/engine.js`: `generateOrderSequence`, `runDuel`, `hashDuelLog`).

## Bot interface — how to add a bot

A bot is a JavaScript function that receives the visible state and returns a
bid or pass:

```js
// state = { orderIndex, ordersLeft, size, ceiling, cost,
//           capacityLeft, seat, random }   // random: seeded per duel
function myBot(state) {
  if (state.capacityLeft < state.size) return null; // pass
  const bid = state.cost + (state.ordersLeft <= 4 ? 1 : 4);
  return bid <= state.ceiling ? bid : null;
}
```

Register it in `BUILT_IN_BOTS` in `game/src/bots.js` as
`{ id, name, tagline, bid: myBot }` and it appears in the arena, league and
replays. Built-ins: **Sprint** (low bids, volume), **Marge** (margin),
**Taktik v1/v2** (capacity-aware), **Zufall-fix** (seeded pseudo-random),
**Vault** (hoards capacity for rich orders).

## Layout

- `game/index.html` — page + styles
- `game/src/engine.js` — duel rules, seeded orders, log hash
- `game/src/bots.js` — built-in bots + bot interface
- `game/src/replay.js` — replay stepping, log export/import + verification
- `game/src/leaderboard.js` — round-robin league, version comparison
- `game/src/app.js` — the four screens
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes dossier

MIT licensed — see `LICENSE`.
