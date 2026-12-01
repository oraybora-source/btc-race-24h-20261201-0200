// DIP-LADDER-100-EXIT1200 — btc-race-24h-20261201-0200, V1.
//
// A dip-buying ladder with a spread exit. No signal is fitted to the dev
// window: the only parameters are the dip step (100 bps from the last buy),
// the tranche size ($100), the tranche count (10) and the exit window
// (bars 1200-1438). Everything else follows from the harness rules.
//
// Entry: buy $100 at bar 0, then $100 more each time the close falls at
// least 100 bps below the close at which the last tranche was bought, up to
// 10 tranches ($1000, 100% of equity). No new buys after bar 1200.
// Exit: from bar 1200 to bar 1438, sell 1/(bars remaining) of the position
// each bar, so the exit price is spread over the last 240 bars instead of
// a single flatten at the last close. Slices worth under $1 are skipped
// (never rejected for below_min_notional); the remainder is flattened by
// the harness at the last close.
//
// Risk limits, written as explicit numbers (type-card gate):
//   TRANCHE_NOTIONAL $100 (10% of equity), MAX_TRANCHES 10.
//   EQUITY_FLOOR $800: below 20% drawdown the bot stops buying new tranches.
//   ENTRY_CUTOFF_SEQ 1200: no new exposure in the last 240 bars.
//   MAX_SLIPPAGE_BPS 150: the largest open/close gap seen in the four test
//     windows is 33.7 bps, so 150 bps never binds on ordinary bars.
//   No price stop-loss: a 300 bps stop was tested and rejected by
//     diagnostics (it fired on 2/84 rolling windows and lost both times).
//   Long only: this bot never sends a sell while its position is empty.
//
// Backtest (simulator in SLUG-notes/sim.py, fill math ported from the kit
// harness sim/bars/engine.ts) and grade-local verification (kit CLI,
// --driver process, 2 runs, identical result):
//   dev 2026-11-30: net PnL +$2.362647 (sim +$2.36), 243 trades, 0 rejected,
//     maxDD 0.8686990%, fees $0.321139, net PnL at 2x fees +$2.040834.
//     result_sha256 d2249db6081ac2857773b9e8f8eedd4ef218cb64bf76228879399b687c27ce59
//     (identical on both runs; L1 regrade reproduced byte for byte).
//     action_log_sha256 97b51a6b4bba1d802344c28e6ca7acd81c0218073c1934a6288ac41ec0371d10
//     — differs from all six kit baselines (M7 distinctness).
//   OOS 23 Nov: +$3.70 | OOS 17 Nov: +$0.54 | OOS 15 Nov: -$3.30
//   mean-1440: +$0.82, worst window -$3.30; rolling-240 (44 windows):
//   mean -$0.13, median -$0.07, p10 -$1.92, worst -$4.99, losing 25/44.
//   vs buy-and-hold per window: +$13.9 / -$28.5 / -$0.5 / +$40.7.
//   OB-scalping (owner's method, mandatory test): LOST everywhere
//   (dev -$20.08, mean -$21.22, TP hit 0x) — not used.
//
// Determinism: every decision is a function of the bar index and the closes
// seen so far. No wall clock, no network, no randomness, no files outside
// the repository, no iteration over sets. Two runs produce byte-identical
// action logs.
//
// Cost gate (M11): a $100 round trip costs ~14.4 bps (fee 4 + slippage 2 +
// impact ~1.2 bps per side at the dev depth of ~$867k). The strategy has no
// stop-loss, so the M11 floor does not apply to a threshold; the cost is
// paid in full by the simulator and by grade-local.
import { runBars } from "./vendor/makefun-bars.ts";
import type { BarsState, Batch } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";
const TRANCHE_NOTIONAL = 100_000_000n; // $100 in micro-USDC
const MAX_TRANCHES = 10;
const STEP_BPS = 100n; // dip step from the last buy's close
const EXIT_START_SEQ = 1200;
const EXIT_END_SEQ = 1438;
const MAX_SLIPPAGE_BPS = 150;
const MIN_NOTIONAL = 1_000_000n; // $1, competition.yaml min_notional
const EQUITY_FLOOR = 800_000_000n; // $800: 20% drawdown stops new buys
const ENTRY_CUTOFF_SEQ = 1200; // no new buys in the last 240 bars

let bought = 0;
let lastBuyClose: bigint | null = null;

function onBatch(state: BarsState, batch: Batch) {
  if (state.warmingUp) return [];
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  if (bar === undefined) return []; // late/empty data: no bar, no decision
  const seq = state.seq;
  const close = BigInt(bar.c);
  const qty = state.positions.get(SYMBOL)?.qty ?? 0n;

  // Entry: dip ladder.
  if (
    bought < MAX_TRANCHES &&
    state.cash >= TRANCHE_NOTIONAL &&
    seq <= ENTRY_CUTOFF_SEQ &&
    state.equity >= EQUITY_FLOOR
  ) {
    if (seq === 0) {
      bought += 1;
      lastBuyClose = close;
      return [
        {
          side: "buy",
          symbol: SYMBOL,
          notional_quote_units: TRANCHE_NOTIONAL.toString(),
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    if (
      lastBuyClose !== null &&
      (lastBuyClose - close) * 10_000n >= lastBuyClose * STEP_BPS
    ) {
      bought += 1;
      lastBuyClose = close;
      return [
        {
          side: "buy",
          symbol: SYMBOL,
          notional_quote_units: TRANCHE_NOTIONAL.toString(),
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
  }

  // Exit: 1/(bars remaining) of the position each bar, 1200-1438.
  if (seq >= EXIT_START_SEQ && seq <= EXIT_END_SEQ && qty > 0n) {
    const remaining = BigInt(EXIT_END_SEQ - seq + 1);
    const slice = qty / remaining;
    if (slice <= 0n) return [];
    if (state.value(SYMBOL, slice) < MIN_NOTIONAL && slice < qty) {
      return []; // slice under $1: skip this bar instead of being rejected
    }
    return [
      {
        side: "sell",
        symbol: SYMBOL,
        qty: slice.toString(),
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      },
    ];
  }

  return [];
}

await runBars({ onBatch });
