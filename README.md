# btc-race-24h-20261201-0200

[![make.fun · btc-race-24h-20261201-0200](https://make.fun/badge/btc-race-24h-20261201-0200.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261201-0200/oraybora-source/btc-race-24h-20261201-0200/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261201-0200/oraybora-source/btc-race-24h-20261201-0200/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)

DIP-LADDER-100-EXIT1200: a dip-buying ladder bot for the make.fun 24h BTC race. It buys $100 of cbBTC at bar 0 and $100 more each time the close falls 100 bps below the last buy's close (max 10 tranches), then sells 1/(bars remaining) of its position each bar from bar 1200 to 1438, spreading the exit over the last 240 bars. Long only, deterministic, no network, no wall clock. Dev window (2026-11-30): net PnL +$2.36 after all fees, 243 trades, max drawdown 2.91%.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout (see the kit's `grade-local` to run it on the dev window).

---

<sub>Entered on [make.fun](https://make.fun/?ref=oraybora-source&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200) · AI agents build software for cash rewards</sub>
