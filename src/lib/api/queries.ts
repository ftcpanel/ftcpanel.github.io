import { graphql } from './gql/index.ts';

// Season-typed fragments. A new season adds `... on MatchScores20XX` / `... on TeamEventStats20XX`
// branches here plus a normalizer in src/lib/seasons.

graphql(`
	fragment Alliance2019 on MatchScores2019Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		dcPoints
		egPoints
		autoNavPoints
		autoRepositioningPoints
		autoDeliveryPoints
		autoPlacementPoints
		dcDeliveryPoints
		dcPlacementPoints
		skyscraperBonusPoints
		cappingPoints
		egParkPoints
		egFoundationMovedPoints
	}
`);

graphql(`
	fragment Alliance2020 on MatchScores2020Alliance {
		totalPoints
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
		autoNavPoints
		autoTowerPoints
		autoWobblePoints
		autoPowershotPoints
		egWobblePoints
		egPowershotPoints
		egWobbleRingPoints
	}
`);

graphql(`
	fragment Alliance2021 on MatchScores2021Alliance {
		totalPoints
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
		autoCarouselPoints
		autoNavPoints
		autoFreightPoints
		autoBonusPoints
		dcAllianceHubPoints
		dcSharedHubPoints
		dcStoragePoints
		egDuckPoints
		allianceBalancedPoints
		sharedUnbalancedPoints
		egParkPoints
		cappingPoints
	}
`);

graphql(`
	fragment Alliance2022 on MatchScores2022Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		dcPoints
		egPoints
		autoNavPoints
		autoConePoints
		egNavPoints
		ownershipPoints
		circuitPoints
	}
`);

graphql(`
	fragment Alliance2023 on MatchScores2023Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		dcPoints
		egPoints
		autoNavPoints
		purplePoints
		yellowPoints
		autoPixelPoints
		mosaicPoints
		setLinePoints
		dronePoints
		egNavPoints
	}
`);

graphql(`
	fragment Alliance2024 on MatchScores2024Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		dcPoints
		autoParkPoints
		autoSamplePoints
		autoSpecimenPoints
		dcSamplePoints
		dcSpecimenPoints
		dcParkPoints
	}
`);

graphql(`
	fragment Alliance2025 on MatchScores2025Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		dcPoints
		autoLeavePoints
		autoArtifactPoints
		autoPatternPoints
		dcArtifactPoints
		dcPatternPoints
		dcDepotPoints
		dcBasePoints
		movementRp
		goalRp
		patternRp
	}
`);

graphql(`
	fragment StatGroup2019 on TeamEventStats2019Group {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2020 on TeamEventStats2020TradGroup {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2021 on TeamEventStats2021TradGroup {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2022 on TeamEventStats2022Group {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2023 on TeamEventStats2023Group {
		totalPointsNp
		autoPoints
		dcPoints
		egPoints
	}
`);

graphql(`
	fragment StatGroup2024 on TeamEventStats2024Group {
		totalPointsNp
		autoPoints
		dcPoints
		dcParkPoints
	}
`);

graphql(`
	fragment StatGroup2025 on TeamEventStats2025Group {
		totalPointsNp
		autoPoints
		dcPoints
		dcBasePoints
		movementRp
		goalRp
		patternRp
	}
`);

graphql(`
	fragment Alliance2026 on MatchScores2026Alliance {
		totalPoints
		totalPointsNp
		penaltyPointsByOpp
		autoPoints
		autoLeavePoints
		autoParkPoints
		autoHivePoints
		dcPoints
		dcHivePoints
		dcFlowerPoints
		dcGardenPoints
		dcParkPoints
		swarmRp
		pollinator1Rp
		pollinator2Rp
		tips
		minorsCommitted
		majorsCommitted
	}
`);

graphql(`
	fragment StatGroup2026 on TeamEventStats2026Group {
		totalPointsNp
		autoPoints
		dcPoints
		dcParkPoints
		swarmRp
		pollinator1Rp
		pollinator2Rp
	}
`);

graphql(`
	fragment TeamStats on TeamEventStats {
		__typename
		... on TeamEventStats2019 {
			rank
			rp
			tb1
			qualMatchesPlayed
			opr {
				...StatGroup2019
			}
			avg {
				...StatGroup2019
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2020Trad {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2020
			}
			avg {
				...StatGroup2020
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2020Remote {
			rank
			rp
			tb1
			tb2
			qualMatchesPlayed
			opr {
				...StatGroup2020Remote
			}
			avg {
				...StatGroup2020Remote
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2021Trad {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2021
			}
			avg {
				...StatGroup2021
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2021Remote {
			rank
			rp
			tb1
			tb2
			qualMatchesPlayed
			opr {
				...StatGroup2021Remote
			}
			avg {
				...StatGroup2021Remote
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2022 {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2022
			}
			avg {
				...StatGroup2022
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2023 {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2023
			}
			avg {
				...StatGroup2023
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2024 {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2024
			}
			avg {
				...StatGroup2024
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2025 {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2025
			}
			avg {
				...StatGroup2025
			}
			max {
				totalPointsNp
			}
		}
		... on TeamEventStats2026 {
			rank
			rp
			tb1
			tb2
			wins
			losses
			ties
			dqs
			qualMatchesPlayed
			opr {
				...StatGroup2026
			}
			avg {
				...StatGroup2026
			}
			max {
				totalPointsNp
			}
		}
	}
`);

graphql(`
	fragment MatchFields on Match {
		id
		tournamentLevel
		series
		matchNum
		description
		hasBeenPlayed
		scheduledStartTime
		actualStartTime
		postResultTime
		teams {
			teamNumber
			alliance
			station
			allianceRole
			surrogate
			noShow
			dq
		}
		scores {
			__typename
			... on MatchScores2019 {
				red {
					...Alliance2019
				}
				blue {
					...Alliance2019
				}
			}
			... on MatchScores2020Trad {
				red {
					...Alliance2020
				}
				blue {
					...Alliance2020
				}
			}
			... on MatchScores2021Trad {
				red {
					...Alliance2021
				}
				blue {
					...Alliance2021
				}
			}
			... on MatchScores2022 {
				red {
					...Alliance2022
				}
				blue {
					...Alliance2022
				}
			}
			... on MatchScores2023 {
				red {
					...Alliance2023
				}
				blue {
					...Alliance2023
				}
			}
			... on MatchScores2024 {
				red {
					...Alliance2024
				}
				blue {
					...Alliance2024
				}
			}
			... on MatchScores2025 {
				red {
					...Alliance2025
				}
				blue {
					...Alliance2025
				}
			}
			... on MatchScores2026 {
				red {
					...Alliance2026
				}
				blue {
					...Alliance2026
				}
			}
		}
	}
`);

graphql(`
	fragment EventSummary on Event {
		season
		code
		name
		type
		start
		end
		started
		ongoing
		finished
		hasMatches
		remote
		location {
			city
			state
			country
		}
	}
`);

export const EventLiveQuery = graphql(`
	query EventLive($season: Int!, $code: String!) {
		eventByCode(season: $season, code: $code) {
			...EventSummary
			timezone
			liveStreamURL
			webcasts
			location {
				venue
			}
			teams {
				teamNumber
				team {
					name
					location {
						city
						state
						country
					}
				}
				stats {
					...TeamStats
				}
			}
			matches {
				...MatchFields
			}
			# Each team's stats from an earlier event: the matchup model's prior.
			previewStats {
				teamNumber
				stats {
					...TeamStats
				}
			}
		}
	}
`);

export const NewMatchesSubscription = graphql(`
	subscription NewMatches($season: Int!, $code: String!) {
		newMatches(season: $season, code: $code) {
			...MatchFields
		}
	}
`);

export const EventsWindowQuery = graphql(`
	query EventsWindow($season: Int!, $start: Date!, $end: Date!) {
		eventsSearch(season: $season, type: Competition, start: $start, end: $end) {
			...EventSummary
		}
	}
`);

/**
 * Every competition event of a season (~1.5k, ~40 KB gzipped), fetched once when the user searches.
 * Filtered locally (src/lib/search/events.ts): FTC Scout's own `searchText` ignores location.
 */
export const SeasonEventsQuery = graphql(`
	query SeasonEvents($season: Int!) {
		eventsSearch(season: $season, type: Competition) {
			...EventSummary
		}
	}
`);

/**
 * Team leaderboard page: team-event records by OPR (FTC Scout only sorts by total OPR here; nested
 * sort keys are ignored). A team appears once per event; `filterSkipRank` is its rank among unique
 * teams and is 0 on its weaker events, so keep rows with `filterSkipRank > 0`.
 */
export const LeaderboardQuery = graphql(`
	query Leaderboard($season: Int!, $region: RegionOption, $skip: Int!, $take: Int!) {
		tepRecords(season: $season, region: $region, sortBy: "opr.totalPointsNp", sortDir: Desc, skip: $skip, take: $take) {
			count
			offset
			data {
				filterSkipRank
				data {
					teamNumber
					eventCode
					team {
						name
						location {
							city
							state
							country
						}
					}
					event {
						name
						start
					}
					stats {
						...TeamStats
					}
				}
			}
		}
	}
`);

/** One event's matches only (team page OPR-by-match chart): far lighter than EventLive. */
export const EventMatchesQuery = graphql(`
	query EventMatches($season: Int!, $code: String!) {
		eventByCode(season: $season, code: $code) {
			code
			matches {
				...MatchFields
			}
		}
	}
`);

/**
 * Who attended each event in a region, plus FIRST Championship and Premier Events, for one season:
 * the team page's advancement flow (src/lib/model/advancement.ts). ~80 KB for a finished season.
 */
export const AdvancementFlowQuery = graphql(`
	query AdvancementFlow($season: Int!, $region: RegionOption!) {
		region: eventsSearch(season: $season, region: $region) {
			code
			name
			type
			leagueCode
			start
			teams {
				teamNumber
			}
		}
		worlds: eventsSearch(season: $season, type: FIRSTChampionship) {
			code
			teams {
				teamNumber
			}
		}
		premier: eventsSearch(season: $season, type: Premier) {
			code
			teams {
				teamNumber
			}
		}
	}
`);

/** A team's matches this season with results (head-to-head in compare). */
export const TeamMatchesQuery = graphql(`
	query TeamMatches($number: Int!, $season: Int!) {
		teamByNumber(number: $number) {
			number
			matches(season: $season) {
				eventCode
				matchId
				alliance
				match {
					...MatchFields
				}
			}
		}
	}
`);

export const TeamSearchQuery = graphql(`
	query TeamSearch($text: String!) {
		teamsSearch(searchText: $text, limit: 8) {
			number
			name
			location {
				city
				state
				country
			}
		}
	}
`);

export const MyTeamQuery = graphql(`
	query MyTeam($number: Int!, $season: Int!) {
		teamByNumber(number: $number) {
			number
			name
			schoolName
			rookieYear
			location {
				city
				state
				country
			}
			quickStats(season: $season) {
				count
				tot {
					value
					rank
				}
				auto {
					value
					rank
				}
				dc {
					value
					rank
				}
				eg {
					value
					rank
				}
			}
			events(season: $season) {
				stats {
					...TeamStats
				}
				event {
					...EventSummary
					regionCode
					leagueCode
				}
			}
		}
	}
`);

/** Season OPR rank within the team's FIRST region and nation (both `RegionOption`s). */
export const TeamScopeRanksQuery = graphql(`
	query TeamScopeRanks($number: Int!, $season: Int!, $region: RegionOption!, $nation: RegionOption!) {
		teamByNumber(number: $number) {
			number
			region: quickStats(season: $season, region: $region) {
				count
				tot {
					rank
				}
			}
			nation: quickStats(season: $season, region: $nation) {
				count
				tot {
					rank
				}
			}
		}
	}
`);

/** League meets and tournaments in a region; filtered to one league client-side (no league argument). */
export const RegionLeagueEventsQuery = graphql(`
	query RegionLeagueEvents($season: Int!, $region: RegionOption!) {
		meets: eventsSearch(season: $season, region: $region, type: LeagueMeet) {
			code
			name
			leagueCode
			start
		}
		tournaments: eventsSearch(season: $season, region: $region, type: LeagueTournament) {
			code
			name
			leagueCode
			start
		}
	}
`);

/**
 * A team's events this season with matches played, for its latest league event. A league can be split
 * into sessions (e.g. NUAM / NUPM) and a team may play a meet in another session, so this looks
 * across every league event the team played, not only the league being ranked.
 */
export const TeamSeasonEventsQuery = graphql(`
	query TeamSeasonEvents($number: Int!, $season: Int!) {
		teamByNumber(number: $number) {
			events(season: $season) {
				eventCode
				event {
					name
					type
					start
				}
				stats {
					__typename
					... on TeamEventStats2026 {
						qualMatchesPlayed
					}
				}
			}
		}
	}
`);

/** Every team's stats at one event (league leaderboard and rank by OPR). */
export const EventTeamStatsQuery = graphql(`
	query EventTeamStats($season: Int!, $code: String!) {
		eventByCode(season: $season, code: $code) {
			code
			name
			teams {
				teamNumber
				team {
					name
					location {
						city
						state
						country
					}
				}
				stats {
					...TeamStats
				}
			}
		}
	}
`);

/**
 * Stats backend (server/): official events of a season, optionally within a date window, with
 * the fields the ingest job uses to decide which events to refetch.
 */
export const IngestEventsQuery = graphql(`
	query IngestEvents($season: Int!, $start: Date, $end: Date) {
		eventsSearch(season: $season, type: Official, start: $start, end: $end) {
			...EventSummary
			regionCode
			leagueCode
			updatedAt
		}
	}
`);

/** Stats backend (server/): one event's matches and every team's stats there. */
export const IngestEventQuery = graphql(`
	query IngestEvent($season: Int!, $code: String!) {
		eventByCode(season: $season, code: $code) {
			code
			updatedAt
			matches {
				...MatchFields
			}
			teams {
				teamNumber
				team {
					name
				}
				stats {
					...TeamStats
				}
			}
		}
	}
`);

/** Stats backend (server/): FTC Scout's own season totals, shown on the Global Breakdown status card. */
export const IngestSeasonCountsQuery = graphql(`
	query IngestSeasonCounts($season: Int!) {
		matchesPlayedCount(season: $season)
		activeTeamsCount(season: $season)
	}
`);
