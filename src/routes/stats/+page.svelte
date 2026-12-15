<script lang="ts">
	import { BRACKET_SIMS } from '#lib/model/bracket.ts';
	import { DEFAULT_SIGMA_FRACTION, LAMBDA, MIN_ROWS_FOR_SIGMA } from '#lib/model/matchup.ts';
	import { ADJ_DPR_LAMBDA } from '#lib/model/powerRatings.ts';
	import { CURRENT_SEASON, seasonInfo } from '#lib/seasons/index.ts';

	const season = seasonInfo(CURRENT_SEASON);
	const rpNames = season.rps.map((r) => r.label);
	const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
	const phases = list(season.components.map((c) => c.label));

	const contents: { href: string; label: string }[] = [
		{ href: '#basics', label: 'scores' },
		{ href: '#rankings', label: 'rankings' },
		{ href: '#opr', label: 'OPR' },
		{ href: '#dpr', label: 'DPR' },
		{ href: '#ccwm', label: 'CCWM' },
		{ href: '#adj-dpr', label: 'adj DPR' },
		{ href: '#which', label: 'which to use' },
		{ href: '#predictions', label: 'predictions' },
		{ href: '#playoffs', label: 'playoff odds' },
		{ href: '#season', label: 'season standing' },
		{ href: '#global', label: 'global breakdown' }
	];
</script>

<svelte:head><title>how the stats work · FTCPanel</title></svelte:head>

{#snippet math(text: string)}
	<pre class="mt-3 overflow-x-auto rounded-2xl bg-surface-2 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre">{text}</pre>
{/snippet}

{#snippet part(label: string)}
	<p class="eyebrow mt-5 text-accent">{label}</p>
{/snippet}

<div class="mx-auto max-w-3xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<h1 class="font-display text-4xl">how the stats work</h1>
	<p class="mt-2 text-muted">
		what each number on FTCPanel means for a team, and how it's calculated. rankings and OPR come from
		<a class="underline underline-offset-2" href="https://ftcscout.org" target="_blank" rel="noreferrer">FTC Scout</a>; everything else is computed in your browser
		from the same match results and updates with every new match.
	</p>

	<nav class="mt-6 flex flex-wrap gap-2" aria-label="on this page">
		{#each contents as c (c.href)}
			<a href={c.href} class="inline-flex h-9 items-center rounded-full bg-surface px-3.5 text-sm font-medium shadow-[inset_0_0_0_1px_var(--line)] hover:bg-surface-2">{c.label}</a>
		{/each}
	</nav>

	<!-- Scores -->
	<section id="basics" class="card mt-8 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">scores without penalties</h2>
		<p class="mt-2">
			unless a stat says otherwise, every score here is the alliance's score <strong>without penalty points</strong> (FTC Scout calls this
			"NP"). penalty points are given to you by the other alliance's fouls, so they say nothing about your robot and they make every
			stat noisier. penalties still count for who won the match, so they do affect the record and rankings.
		</p>
		<p class="mt-3">
			scores are split into the season's phases: {phases}. for {season.name}, Teleop is the driver-controlled period without the
			end-of-match park, and Endgame is the park points.
		</p>
	</section>

	<!-- Rankings -->
	<section id="rankings" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">event rankings</h2>

		<h3 id="rs" class="mt-5 scroll-mt-6 text-lg font-semibold">rank and RS (ranking score)</h3>
		{@render part('for teams')}
		<p class="mt-1">
			rank decides playoff seeding, and RS decides rank. RS rewards winning <em>and</em> hitting the game's bonus objectives, so a
			team that loses a close match but earns every bonus RP can still gain ground on one that wins without them.
		</p>
		{@render part('the math')}
		<p class="mt-1">
			each qualification match earns ranking points (RP): {season.winRp.win} for a win, {season.winRp.tie} for a tie, 0 for a loss, plus 1
			for each bonus RP the alliance earned ({list(rpNames)}). RS is the average over a team's qualification matches; surrogate matches
			don't count, and a disqualified team gets 0 RP for that match.
		</p>
		{@render math(
			`RS = (sum of RP over the team's qualification matches) / (matches played)

Ties in RS are broken by:
  1. ${season.tiebreakers[0] ?? 'first tiebreaker'}
  2. ${season.tiebreakers[1] ?? 'second tiebreaker'}`
		)}
		<p class="mt-3 text-sm text-muted">
			the official ranking comes from FTC Scout. when a new result arrives before FTC Scout has re-ranked, FTCPanel adds it with the
			same rules, so the table moves the moment the score is posted.
		</p>

		<h3 id="record" class="mt-6 scroll-mt-6 text-lg font-semibold">W-L-T and RP rates</h3>
		<p class="mt-2">
			W-L-T is the qualification record, with penalties included (they decide who won). the bonus RP rates ({list(rpNames)}) are the
			share of a team's matches in which its alliance earned that RP. a team that hits a bonus every match is a strong pick when you
			need ranking points; a low rate tells you which objective it struggles with.
		</p>

		<h3 id="avg" class="mt-6 scroll-mt-6 text-lg font-semibold">avg and high</h3>
		<p class="mt-2">
			avg is the team's average alliance score (no penalties), and high is its best one. they describe the alliances a team was on,
			not the team alone: a strong partner raises both. OPR below separates a team from its partners.
		</p>
	</section>

	<!-- OPR -->
	<section id="opr" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">OPR: offensive power rating</h2>
		{@render part('for teams')}
		<p class="mt-1">
			OPR estimates how many points a team adds to its alliance's score in a typical match. an OPR of 40 means "with this team on the
			field, expect about 40 points from it." adding two teams' OPRs gives a good guess of their alliance score together, which is why
			OPR is the usual starting point for scouting and pick lists.
		</p>
		<p class="mt-3">
			the phase columns ({phases}) split OPR by period, so you can see whether a team's points come from a strong autonomous, fast
			cycling or a reliable endgame. they add up to the total OPR.
		</p>
		{@render part('the math')}
		<p class="mt-1">
			every played qualification match gives one equation per alliance: the alliance's teams' OPRs should add up to its score. with 2
			teams per alliance and several matches per team, there are more equations than teams and they can't all be exactly true, so OPR
			is the <strong>least-squares</strong> solution, the set of values that makes the total squared error smallest:
		</p>
		{@render math(
			`For each alliance result r, with teams i and j and score s_r:
  OPR_i + OPR_j ≈ s_r

Choose OPR to minimize  Σ_r ( s_r − OPR_i − OPR_j )²

In matrix form, A has one row per alliance result and one column per
team (1 if the team was on that alliance, else 0), b holds the scores:
  (AᵀA) · OPR = Aᵀb`
		)}
		<p class="mt-3">A tiny example with three teams, each pair playing once:</p>
		<div class="mt-2 overflow-x-auto">
			<table class="w-full max-w-md text-sm">
				<thead class="text-left text-xs text-muted"><tr><th class="py-1.5 font-medium">alliance</th><th class="py-1.5 text-right font-medium">score</th></tr></thead>
				<tbody class="font-mono">
					<tr class="border-t border-line"><td class="py-1.5">A + B</td><td class="text-right">60</td></tr>
					<tr class="border-t border-line"><td class="py-1.5">A + C</td><td class="text-right">50</td></tr>
					<tr class="border-t border-line"><td class="py-1.5">B + C</td><td class="text-right">40</td></tr>
				</tbody>
			</table>
		</div>
		<p class="mt-2">
			adding all three gives 2(A + B + C) = 150, so A + B + C = 75, and then A = 75 − 40 = <strong>35</strong>, B = <strong>25</strong>,
			C = <strong>15</strong>. real events have more equations than unknowns, and least squares finds the best compromise.
		</p>
		<p class="mt-3">
			only qualification matches count: playoff alliances are picked, not random, which would skew the fit. phase OPRs use the same
			equations with each phase's points as the scores. FTC Scout calculates the OPR shown; FTCPanel's own fit gives the same numbers.
		</p>
		{@render part('keep in mind')}
		<p class="mt-1">
			early in an event, with 2–3 matches per team, OPR can swing by 10+ points from one match. it assumes a team scores about the same
			whatever its partner does, so it under-rates teams whose strength is helping partners score.
		</p>

		<h3 id="season-opr" class="mt-6 scroll-mt-6 text-lg font-semibold">season OPR</h3>
		<p class="mt-2">
			on team pages and the Teams leaderboard, a team's season OPR is its <strong>best event OPR this season</strong>, from FTC Scout.
			each tile is picked on its own, so the best Auto and the best Total can come from different events. the season Teleop tile is
			FTC Scout's whole driver-controlled total, which includes the park points shown separately as Endgame on event pages. world,
			region and nation ranks rank the total. the league rank compares the best OPR among teams at the league's meets and tournament.
		</p>
	</section>

	<!-- DPR -->
	<section id="dpr" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">DPR: defensive power rating</h2>
		{@render part('for teams')}
		<p class="mt-1">
			DPR estimates how many points the <em>other</em> alliance scores when this team is on the field. <strong>lower is better.</strong>
			A low DPR can mean real defense, but it often just means the team happened to face weaker opponents. use it as a hint,
			not a verdict.
		</p>
		{@render part('the math')}
		<p class="mt-1">the same least-squares fit as OPR, with the opposing alliance's score on the right-hand side:</p>
		{@render math(
			`For each alliance result r, with teams i and j, and opponent score o_r:
  DPR_i + DPR_j ≈ o_r

  (AᵀA + εI) · DPR = Aᵀo        (ε = 0.000001)`
		)}
		<p class="mt-3">
			the tiny ε keeps the equations solvable early in an event, when some teams haven't played enough matches to pin a value down;
			it changes results by far less than 0.01 points.
		</p>
		{@render part('keep in mind')}
		<p class="mt-1">
			A team never plays against itself, so a high-scoring team always faces opponents that are a bit weaker than the field, which
			lowers its DPR. in a perfectly balanced schedule this works out to <span class="font-mono text-sm">DPR = defense − OPR/3 + constant</span>:
			strong offenses look like good defenders. adjusted DPR removes this effect.
		</p>
	</section>

	<!-- CCWM -->
	<section id="ccwm" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">CCWM: calculated contribution to winning margin</h2>
		{@render part('for teams')}
		<p class="mt-1">
			CCWM estimates how much a team adds to its alliance's <strong>winning margin</strong>: points scored minus points allowed.
			higher is better. matches are won on margin, not on raw score, so CCWM is a good single number for "how much does this team
			help us win", especially in alliance selection.
		</p>
		{@render part('the math')}
		<p class="mt-1">the same fit again, with the margin on the right-hand side:</p>
		{@render math(
			`For each alliance result r:
  CCWM_i + CCWM_j ≈ s_r − o_r

  (AᵀA + εI) · CCWM = Aᵀ(s − o)`
		)}
		<p class="mt-3">
			the fit is linear in the scores, so <span class="font-mono text-sm">CCWM = OPR − DPR</span> exactly. that also means CCWM inherits
			DPR's noise: treat small CCWM differences between teams as ties.
		</p>
	</section>

	<!-- Adjusted DPR -->
	<section id="adj-dpr" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">adj DPR: adjusted defensive power rating</h2>
		{@render part('for teams')}
		<p class="mt-1">
			adjusted DPR asks a fairer question than DPR: <em>do opponents score less than they normally would when this team is on the
			field?</em> It's measured against what those opponents score in their other matches. <strong>negative is better</strong>: −5 means
			opponents score about 5 points below their usual output against this team, +5 means 5 above. near 0 is normal and is where most
			teams land, since most points come from each alliance's own scoring.
		</p>
		{@render part('the math')}
		<p class="mt-1">
			offense and defense are fitted together. each team gets an offense value o and a defense value d, and every alliance score is
			explained by its own offense plus the opponents' defense:
		</p>
		{@render math(
			`For each alliance result r, own teams i, j and opponents k, l:
  o_i + o_j + d_k + d_l ≈ s_r

Choose o and d to minimize
  Σ_r ( s_r − o_i − o_j − d_k − d_l )²  +  λ_d · Σ_t d_t²        (λ_d = ${ADJ_DPR_LAMBDA})

Adj DPR = d`
		)}
		<p class="mt-3">
			without the λ<sub>d</sub> term the equations have no single answer: adding 10 to every offense and subtracting 10 from every
			defense explains every score equally well. the penalty on d settles it by keeping defense values centered on 0, so d reads as
			"points allowed relative to an average defender." it also pulls d toward 0 for teams with few matches, so a single unusual result
			doesn't make a team look like a great or terrible defender.
		</p>
		{@render part('keep in mind')}
		<p class="mt-1">
			defense is the hardest thing to measure from scores. values within a few points of 0 are within the noise, especially before
			each team has played 5 or more matches.
		</p>
	</section>

	<!-- Which to use -->
	<section id="which" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">which one should I use?</h2>
		<div class="mt-3 overflow-x-auto">
			<table class="w-full text-sm">
				<thead class="text-left text-xs text-muted">
					<tr><th class="py-2 pr-3 font-medium">question</th><th class="py-2 font-medium">look at</th></tr>
				</thead>
				<tbody>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">how many points will this team score for us?</td><td class="py-2.5 font-medium">OPR</td></tr>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">does it cover the phase we're weak in?</td><td class="py-2.5 font-medium">{phases} OPR</td></tr>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">will it help us earn bonus RPs?</td><td class="py-2.5 font-medium">RP rates</td></tr>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">how much does it help us win overall?</td><td class="py-2.5 font-medium">CCWM</td></tr>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">does it actually hold opponents down?</td><td class="py-2.5 font-medium">adj DPR (with care)</td></tr>
					<tr class="border-t border-line"><td class="py-2.5 pr-3">who wins a specific matchup?</td><td class="py-2.5 font-medium">win probability</td></tr>
				</tbody>
			</table>
		</div>
		<p class="mt-3 text-sm text-muted">
			every power rating gets more reliable as matches are played. watch the scouting data too: no stat sees a robot that broke in
			one match, or a driver who improved during the day.
		</p>
	</section>

	<!-- Predictions -->
	<section id="predictions" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">match predictions</h2>

		<h3 id="win-probability" class="mt-5 scroll-mt-6 text-lg font-semibold">win probability and predicted score</h3>
		{@render part('for teams')}
		<p class="mt-1">
			the matchup page and the match list show how likely each alliance is to win and the expected score. 70% means that out of 10
			matches like this one, the favorite should win about 7. Upsets are part of the game: a 70% favorite losing is not a broken
			prediction. "Where it's decided" compares the alliances phase by phase, which tells you where a match can be won or lost.
		</p>
		{@render part('the math')}
		<p class="mt-1">
			each team's strength per phase is a ridge-regularized OPR: an OPR fit that is pulled toward a starting guess (a prior) until the
			team has played enough matches at this event. the prior is the team's OPR from an earlier event this season, or the field
			average (half the average alliance score) if it has none.
		</p>
		{@render math(
			`Per phase:  (AᵀA + λI) · x = Aᵀb + λ · prior        (λ = ${LAMBDA})

Predicted alliance score:  μ = sum of its teams' strengths over all phases
σ = spread of real alliance scores around the fit (residual SD)

P(red wins) = Φ( (μ_red − μ_blue) / (σ · √2) )`
		)}
		<p class="mt-3">
			Φ is the standard normal curve's cumulative probability. λ = {LAMBDA} gives the prior the weight of about {LAMBDA} matches. until
			there are {MIN_ROWS_FOR_SIGMA} alliance results to measure σ, it's set to {Math.round(DEFAULT_SIGMA_FRACTION * 100)}% of the average
			alliance score + 5. Tested on 645 qualification matches from 30 finished {CURRENT_SEASON} events, predicting each match only from
			the matches before it, the model picked the winner 75% of the time, and its percentages matched how often favorites actually won
			to within 4 points.
		</p>

		<h3 id="margin" class="mt-6 scroll-mt-6 text-lg font-semibold">margin, score range and confidence</h3>
		<p class="mt-2">
			<strong>margin ±</strong> is how far the real red − blue margin usually lands from the predicted one (one standard deviation,
			σ√2): about 2 in 3 matches finish within it. <strong>score range</strong> draws each alliance's predicted score as a bell curve
			with spread σ; the more the curves overlap, the closer the match.
		</p>
		<p class="mt-3"><strong>confidence</strong> says how much data stands behind the numbers:</p>
		<ul class="mt-2 list-disc space-y-1 pl-5">
			<li>
				<strong>low</strong>: at least one team has fewer than {Math.ceil(LAMBDA)} matches here and no earlier event this season, so
				it's assumed to be average.
			</li>
			<li>
				<strong>high</strong>: all four teams have played at least {Math.ceil(LAMBDA)} matches at this event, and the event has at least
				{MIN_ROWS_FOR_SIGMA} alliance results.
			</li>
			<li><strong>medium</strong>: everything in between.</li>
		</ul>
		<p class="mt-3">
			<strong>team contributions</strong> show each team's estimated points per phase and where the estimate comes from: this event,
			an earlier event (the prior), or no data yet.
		</p>

		<h3 id="model-record" class="mt-6 scroll-mt-6 text-lg font-semibold">model record ("model called 36/42")</h3>
		<p class="mt-2">
			for every played match, FTCPanel predicts it again using only the matches played before it, so the record is an honest test.
			"Called" means the alliance with the higher win probability won; ties are left out. a ✓ or ✗ on each result shows whether that
			match went as predicted.
		</p>
	</section>

	<!-- Playoffs -->
	<section id="playoffs" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">playoff win % and title chances</h2>
		{@render part('for teams')}
		<p class="mt-1">
			the bracket shows each alliance's chance to win every undecided slot and the whole event. a lower seed with a strong first pick
			can be the real favorite; the bracket makes that visible before playoffs start.
		</p>
		{@render part('the math')}
		<p class="mt-1">
			the rest of the bracket is played out {BRACKET_SIMS.toLocaleString('en-US')} times. in each run, every remaining match is decided by
			a weighted coin flip using the alliances' win probability from the model above (using each alliance's captain and first pick),
			following the double-elimination bracket (or the best-of-3 series at finals-only events); the "if needed" final is only played when the lower-bracket alliance wins the first
			one. an alliance's title chance is the share of runs it wins.
		</p>
		{@render math(`P(alliance wins the event) ≈ (runs it wins) / ${BRACKET_SIMS}`)}
	</section>

	<!-- Season -->
	<section id="season" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">where you stand</h2>
		<p class="mt-2">
			on a team's page, "where you stand" ranks its season OPR (best event OPR, above) against every team in its league, region, nation
			and the world. "top 10%" means it ranks in the top tenth of teams with results in that scope. because it uses each team's
			best event, a team that has only played one early event may rank lower than its current robot deserves.
		</p>
	</section>

	<!-- Global Breakdown -->
	<section id="global" class="card mt-4 scroll-mt-6 p-5 sm:p-6">
		<h2 class="text-xl font-semibold tracking-tight">global breakdown</h2>
		<p class="mt-2">
			the global breakdown tab is computed on a separate server, not in your browser. every 5 minutes it pulls the events that are
			live or changed from FTC Scout into a database and precomputes every chart, so the tab loads a few small files instead of
			thousands of matches. scores are no-penalty alliance scores; weeks start on Monday.
		</p>
		<p class="mt-2">
			team OPR there counts only events where the team played at least 5 qualification matches, so a small league meet can't produce
			a fluke record. a record timeline steps up only when a value beats the previous best; ties are noted but don't count. regions
			compare the best OPRs of teams at each region's own events, so a team that travels appears in more than one region.
		</p>
	</section>
</div>
