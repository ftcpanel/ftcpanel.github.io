# Prediction engine study (2026-12-15)

Goal: find changes to the site's match prediction model (`v1`, `src/lib/model/matchup.ts`) that make it
more accurate and better calibrated, using only the stats server's database snapshot.

**Result:** `v2` beats `v1` on every win-probability metric, on held-out December matches too.
It isn't live on the site yet; porting it into `matchup.ts` is a separate change.

| December holdout (7,125 matches) | v1 | v2 | change |
| --- | ---: | ---: | ---: |
| accuracy | 75.06% | **75.69%** | +0.63 pp |
| Brier | 0.1680 | **0.1637** | −2.6% (−0.0043 ± 0.0012) |
| log loss | 0.5207 | **0.4984** | −4.3% (−0.0224) |
| calibration error (ECE) | 3.26 pp | **1.84 pp** | −1.4 pp |
| favorite skew | +2.64 pp (overconfident) | **−0.58 pp** | nearly flat |
| score MAE (points per alliance) | 16.57 | **16.19** | −0.38 |
| score bias | −3.60 | −3.83 | slightly more under-prediction |

## Method

- **Data:** snapshot `ftcpanel.sqlite.gz` from `https://ftc.hunterdorrill.xyz/api/v1/raw/`
  (generated 2026-12-15 02:59 UTC): season 2026, 15,006 matches at 1,297 non-remote events
  (13,580 quals, 1,426 playoff). Nothing was pulled from FTC Scout.
- **Replay:** `predictSeason` predicts every match from only the matches played before it at its
  event, plus earlier-event stats (events that ended before this one started) or, for the
  season-wide prior, alliance results from days before the event started. No future data reaches
  a prediction.
- **Train / holdout:** all tuning used matches before 2026-12-01 (7,465 decided). Matches from
  2026-12-01 on (7,125 decided) were only used to check the final picks.
- **Metrics** (`metrics.ts`): accuracy, Brier, log loss, ECE (10 buckets of favorite chance),
  favorite skew (mean favorite chance − favorite win rate; positive = overconfident, the "skew
  toward win" the backtest card shows), no-penalty score bias and MAE. **Δ vs baseline** is a
  paired difference on the same matches with a 95% interval from a bootstrap over events (matches at
  one event aren't independent). Negative Δ = better.
- **Stopping rule (Hunter):** keep running rounds of mutations from the best engine so far until the
  last 5 rounds together improve train Brier by less than 1%.

Reproduce any row with `npm run lab -- --engines <names> [--until 2026-11-30 | --since 2026-12-01]`.
Ad-hoc variants don't need code: `ridge:lambda=2;prior=blend`, `kalman:r=0.15`,
`mix:0.8*ridge:…|0.2*kalman:…` (options in `variants.ts`).

## Round 1: ten single mutations of v1

Each engine changes one thing about `v1`. Parameters were swept on train; the table shows the best
setting. Train = before Dec 1, holdout = Dec 1 onward.

| engine | change | train Δbrier | holdout Δbrier | holdout Δlog loss | verdict |
| --- | --- | ---: | ---: | ---: | --- |
| m1-quals-fit | fit on quals only (playoffs still predicted) | +0.0008 | +0.0014 | +0.0051 | worse; playoff results are useful data |
| m2-lambda2 | λ = 2 (swept 0.75–6) | +0.0005 | +0.0002 | −0.0050 | λ = 1.5 is already Brier-optimal alone |
| m3-blend-prior | prior = all earlier events, weighted by quals × 0.5^(events ago) | −0.0002 | −0.0008 | −0.0025 | small win |
| m4-evidence | prior weight λ × clamp(quals behind it / 3, 0.5, 2.5) | −0.0003 | −0.0002 | −0.0068 | win on log loss |
| m5-rookie-prior | teams with no earlier event start at 60% of field mean | −0.0017 | −0.0026 | −0.0063 | **biggest single win** |
| m6-growth | priors +3%/week since prior event | −0.0001 | −0.0002 | +0.0021 | neutral |
| m7-recency | in-event weight exp(−matches since / 80) | −0.0001 | −0.0001 | −0.0028 | neutral; short τ (10–20) hurts |
| m8-preq-sigma | σ from the engine's own pre-match errors | +0.0001 | −0.0006 | −0.0176 | fixes overconfidence, overshoots to under |
| m9-posterior | margin variance adds rating uncertainty σ²·xᵀM⁻¹x | −0.0006 | −0.0009 | −0.0125 | clean calibration win |
| m10-kalman | EPA-style sequential rating on totals | +0.0028 | +0.0040 | −0.0037 | worse; loses the joint (correlated) fit |

Other single sweeps on train: σ × 0.9 hurt, σ × 1.1–1.2 helped a little (v1 is a bit
overconfident); a logistic curve instead of normal helped log loss slightly; early σ fraction
0.2/0.4 instead of 0.3 didn't matter alone.

Combining the winners (m3 + m4 + m5 + m9) and re-tuning together made λ = 1 and early σ
0.15 × mean best (the posterior variance now carries the early uncertainty that λ and the early σ
used to). Lowering rookie priors pushed score bias down, so the combo also **recenters** scores
(shifts every team equally so the fit's mean alliance score matches the event's actual mean; this
can't change who's favored). That combo is `v2-round1`: train Brier 0.1745 (−0.0035 ± 0.0009).

## Rounds 2–6: hill-climbing from the best engine

| round | tried (on top of the best so far) | best train Brier | kept |
| ---: | --- | ---: | --- |
| 0 | `v1` | 0.1779 | |
| 1 | the ten mutations above, then the combo | 0.1745 | `v2-round1` |
| 2 | prior shrink toward field, penalty variance in margin, team penalty-rate OPR, score-dependent σ, logistic, recency, prequential σ, growth, σ scale | 0.1742 | **penalty variance** (results are decided with penalties; predictions are no-penalty) |
| 3 | season-wide ridge prior over every earlier match (all events, conjugate gradient), its λ and time decay | 0.1743 | nothing: no better than the blended prior this early in the season |
| 4 | re-tune evidence weight, rookie fraction, early σ, blend decay | 0.1742 | nothing |
| 5 | ensembles (v2 + Kalman, v2 + season prior, v2 + recency) | 0.1741 | nothing (gain within noise, more cost) |
| 6 | logistic, σ scale, score-dependent σ, prior shrink, recency, quals-only | 0.1741 | nothing |

Rounds 2–6 together improved train Brier by 0.2% (0.1745 → 0.1741), under the 1% threshold, so the
search stopped. `v2` = `v2-round1` + penalty variance.

`v2` options: λ = 1, prior = blend (decay 0.5), evidence ref 3, rookie prior 0.6 × field, posterior
margin variance, early σ 0.15 × mean + 5, recentered scores, penalty variance.

### v2 by slice

| slice | matches | v1 acc | v2 acc | v1 Brier | v2 Brier | Δbrier | v1 ECE | v2 ECE |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| train (before Dec 1) | 7,465 | 72.44% | 72.82% | 0.1779 | 0.1742 | −0.0037 ± 0.0010 | 2.46 | 1.40 |
| holdout (Dec 1 on) | 7,125 | 75.06% | 75.69% | 0.1680 | 0.1637 | −0.0043 ± 0.0012 | 3.26 | 1.84 |
| full season | 14,590 | 73.72% | 74.22% | 0.1731 | 0.1691 | −0.0040 ± 0.0009 | 2.79 | 1.42 |
| quals | 13,177 | 73.14% | 73.67% | 0.1759 | 0.1717 | −0.0042 ± 0.0007 | 2.77 | 1.42 |
| playoffs | 1,413 | 79.19% | 79.41% | 0.1471 | 0.1447 | −0.0025 ± 0.0020 | 4.62 | 3.05 |

### Experienced teams only

`--min-played 5` keeps matches where every team on the field had already played 5+ matches this
season (earlier events' quals plus this event so far). The Global Breakdown backtest card shows
the same split.

| slice | matches | v1 acc | v2 acc | v1 Brier | v2 Brier | Δbrier | v1 skew | v2 skew |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| all matches, full season | 14,590 | 73.72% | 74.22% | 0.1731 | 0.1691 | −0.0040 ± 0.0009 | +2.08 | −0.55 |
| every team 5+, full season | 6,343 | 77.19% | 77.36% | 0.1575 | 0.1539 | −0.0036 ± 0.0012 | +3.36 | +0.25 |
| every team 5+, December | 4,153 | 77.56% | 77.68% | 0.1572 | 0.1539 | −0.0033 ± 0.0016 | +3.17 | −0.03 |

With known teams, accuracy is ~77% and v2's edge is mostly calibration (v1 is ~3 pp overconfident
there); its accuracy gain comes from matches with new teams.

## Conclusions

1. **Teams with no earlier event are weaker than average** (m5). Treating them as field-average was
   v1's biggest error source. 60% of the field mean was best (50–70% all similar).
2. **v1 is overconfident**, mostly early in events: favorites were predicted ~2–3 pp more often than
   they won. Adding the ratings' own uncertainty to the margin (m9) and the penalty spread fixes most
   of it without hurting accuracy.
3. **Use more than one earlier event**, weighted toward the latest and by matches played (m3, m4).
4. **What didn't help:** dropping playoffs from the fit, recency weighting inside an event, a
   per-week growth factor, a sequential Kalman/EPA rating, and (so far) a season-wide rating. The
   season-wide prior may pay off later in the season when teams have played more events; rerun
   round 3 in January.
5. **Score predictions** got slightly more accurate (MAE −0.4) but still under-predict by ~4 points;
   that's mostly first matches of events where every team's prior is from earlier in the season.
   Win probabilities don't depend on it.
6. The win-probability ceiling looks close: six rounds of changes moved accuracy by ~0.6 pp. Bigger
   gains likely need new information (e.g. last season's results for teams new to this season),
   not a different curve.

## Next step

Port `v2` into `src/lib/model/matchup.ts` (the site's live engine) and point the backtest export's
`ENGINES[0]` at it. Not done here; the site still runs `v1`.
