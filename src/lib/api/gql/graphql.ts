/* eslint-disable */
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type Alliance =
  | 'Blue'
  | 'Red'
  | 'Solo';

export type AllianceRole =
  | 'Captain'
  | 'FirstPick'
  | 'SecondPick'
  | 'Solo';

export type EventType =
  | 'Championship'
  | 'DemoExhibition'
  | 'FIRSTChampionship'
  | 'InnovationChallenge'
  | 'Kickoff'
  | 'LeagueMeet'
  | 'LeagueTournament'
  | 'NonAdvancement'
  | 'OffSeason'
  | 'Other'
  | 'Pilot'
  | 'PracticeDay'
  | 'Premier'
  | 'Qualifier'
  | 'Scrimmage'
  | 'SuperQualifier'
  | 'VolunteerSignup'
  | 'Workshop';

export type RegionOption =
  | 'AE'
  | 'AR'
  | 'AU'
  | 'All'
  | 'BR'
  | 'CAAB'
  | 'CABC'
  | 'CANL'
  | 'CAON'
  | 'CAQC'
  | 'CMPIC'
  | 'CMPZ2'
  | 'CN'
  | 'CO'
  | 'CY'
  | 'DE'
  | 'EC'
  | 'ECB'
  | 'EG'
  | 'ES'
  | 'FPE'
  | 'FR'
  | 'GB'
  | 'GR'
  | 'HKG'
  | 'HT'
  | 'HU'
  | 'ID'
  | 'IL'
  | 'IN'
  | 'IND'
  | 'IT'
  | 'International'
  | 'JM'
  | 'JP'
  | 'KR'
  | 'KW'
  | 'KZ'
  | 'LT'
  | 'LY'
  | 'MA'
  | 'MD'
  | 'MX'
  | 'MY'
  | 'NG'
  | 'NL'
  | 'NZ'
  | 'ONADOD'
  | 'PA'
  | 'PL'
  | 'PT'
  | 'PY'
  | 'QA'
  | 'RO'
  | 'RU'
  | 'SA'
  | 'SV'
  | 'TH'
  | 'TR'
  | 'TT'
  | 'TW'
  | 'UA'
  | 'USAK'
  | 'USAL'
  | 'USAR'
  | 'USARL'
  | 'USAZ'
  | 'USCA'
  | 'USCALA'
  | 'USCALS'
  | 'USCANO'
  | 'USCASD'
  | 'USCHS'
  | 'USCO'
  | 'USCT'
  | 'USDE'
  | 'USFCT'
  | 'USFL'
  | 'USGA'
  | 'USHI'
  | 'USIA'
  | 'USID'
  | 'USIL'
  | 'USIN'
  | 'USKY'
  | 'USLA'
  | 'USMA'
  | 'USMD'
  | 'USMI'
  | 'USMN'
  | 'USMOKS'
  | 'USMS'
  | 'USMT'
  | 'USNC'
  | 'USND'
  | 'USNE'
  | 'USNH'
  | 'USNJ'
  | 'USNM'
  | 'USNV'
  | 'USNY'
  | 'USNYEX'
  | 'USNYLI'
  | 'USNYNY'
  | 'USOH'
  | 'USOK'
  | 'USOR'
  | 'USPA'
  | 'USPR'
  | 'USRI'
  | 'USSC'
  | 'USTN'
  | 'USTX'
  | 'USTXCE'
  | 'USTXHO'
  | 'USTXNO'
  | 'USTXSO'
  | 'USTXWP'
  | 'USUT'
  | 'USVA'
  | 'USVT'
  | 'USWA'
  | 'USWI'
  | 'USWV'
  | 'USWY'
  | 'UnitedStates'
  | 'VE'
  | 'VN'
  | 'ZA';

export type Station =
  | 'NotOnField'
  | 'One'
  | 'Solo'
  | 'Two';

export type TournamentLevel =
  | 'DoubleElim'
  | 'Finals'
  | 'Quals'
  | 'Semis';

export type Alliance2019Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number };

export type Alliance2020Fragment = { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number };

export type Alliance2021Fragment = { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number };

export type Alliance2022Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number };

export type Alliance2023Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number };

export type Alliance2024Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number };

export type Alliance2025Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean };

export type StatGroup2019Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2020Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2020RemoteFragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2021Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2021RemoteFragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2022Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2023Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number };

export type StatGroup2024Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number };

export type StatGroup2025Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number };

export type Alliance2026Fragment = { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number };

export type StatGroup2026Fragment = { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number };

type TeamStats_TeamEventStats2019_Fragment = { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2020Remote_Fragment = { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2020Trad_Fragment = { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2021Remote_Fragment = { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2021Trad_Fragment = { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2022_Fragment = { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2023_Fragment = { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2024_Fragment = { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2025_Fragment = { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } };

type TeamStats_TeamEventStats2026_Fragment = { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } };

export type TeamStatsFragment =
  | TeamStats_TeamEventStats2019_Fragment
  | TeamStats_TeamEventStats2020Remote_Fragment
  | TeamStats_TeamEventStats2020Trad_Fragment
  | TeamStats_TeamEventStats2021Remote_Fragment
  | TeamStats_TeamEventStats2021Trad_Fragment
  | TeamStats_TeamEventStats2022_Fragment
  | TeamStats_TeamEventStats2023_Fragment
  | TeamStats_TeamEventStats2024_Fragment
  | TeamStats_TeamEventStats2025_Fragment
  | TeamStats_TeamEventStats2026_Fragment
;

export type MatchFieldsFragment = { id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
    | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
    | { __typename: 'MatchScores2020Remote' }
    | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
    | { __typename: 'MatchScores2021Remote' }
    | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
    | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
    | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
    | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
    | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
    | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
   | null };

export type EventSummaryFragment = { season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { city: string, state: string, country: string } };

export type EventLiveQueryVariables = Exact<{
  season: number;
  code: string;
}>;


export type EventLiveQuery = { eventByCode: { timezone: string, liveStreamURL: string | null, webcasts: Array<string>, season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { venue: string | null, city: string, state: string, country: string }, teams: Array<{ teamNumber: number, team: { name: string, location: { city: string, state: string, country: string } }, stats:
        | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
       | null }>, matches: Array<{ id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
        | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
        | { __typename: 'MatchScores2020Remote' }
        | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
        | { __typename: 'MatchScores2021Remote' }
        | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
        | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
        | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
        | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
        | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
        | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
       | null }>, previewStats: Array<{ teamNumber: number, stats:
        | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
       | null }> | null } | null };

export type NewMatchesSubscriptionVariables = Exact<{
  season: number;
  code: string;
}>;


export type NewMatchesSubscription = { newMatches: Array<{ id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
      | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
      | { __typename: 'MatchScores2020Remote' }
      | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
      | { __typename: 'MatchScores2021Remote' }
      | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
      | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
      | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
      | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
      | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
      | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
     | null }> | null };

export type EventsWindowQueryVariables = Exact<{
  season: number;
  start: string;
  end: string;
}>;


export type EventsWindowQuery = { eventsSearch: Array<{ season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { city: string, state: string, country: string } }> };

export type SeasonEventsQueryVariables = Exact<{
  season: number;
}>;


export type SeasonEventsQuery = { eventsSearch: Array<{ season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { city: string, state: string, country: string } }> };

export type LeaderboardQueryVariables = Exact<{
  season: number;
  region?: RegionOption | null | undefined;
  skip: number;
  take: number;
}>;


export type LeaderboardQuery = { tepRecords: { count: number, offset: number, data: Array<{ filterSkipRank: number, data: { teamNumber: number, eventCode: string, team: { name: string, location: { city: string, state: string, country: string } }, event: { name: string, start: string }, stats:
          | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
          | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
         | null } }> } };

export type EventMatchesQueryVariables = Exact<{
  season: number;
  code: string;
}>;


export type EventMatchesQuery = { eventByCode: { code: string, matches: Array<{ id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
        | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
        | { __typename: 'MatchScores2020Remote' }
        | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
        | { __typename: 'MatchScores2021Remote' }
        | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
        | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
        | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
        | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
        | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
        | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
       | null }> } | null };

export type AdvancementFlowQueryVariables = Exact<{
  season: number;
  region: RegionOption;
}>;


export type AdvancementFlowQuery = { region: Array<{ code: string, name: string, type: EventType, leagueCode: string | null, start: string, teams: Array<{ teamNumber: number }> }>, worlds: Array<{ code: string, teams: Array<{ teamNumber: number }> }>, premier: Array<{ code: string, teams: Array<{ teamNumber: number }> }> };

export type TeamMatchesQueryVariables = Exact<{
  number: number;
  season: number;
}>;


export type TeamMatchesQuery = { teamByNumber: { number: number, matches: Array<{ eventCode: string, matchId: number, alliance: Alliance, match: { id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
          | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
          | { __typename: 'MatchScores2020Remote' }
          | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
          | { __typename: 'MatchScores2021Remote' }
          | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
          | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
          | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
          | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
          | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
          | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
         | null } }> } | null };

export type TeamSearchQueryVariables = Exact<{
  text: string;
}>;


export type TeamSearchQuery = { teamsSearch: Array<{ number: number, name: string, location: { city: string, state: string, country: string } }> };

export type MyTeamQueryVariables = Exact<{
  number: number;
  season: number;
}>;


export type MyTeamQuery = { teamByNumber: { number: number, name: string, schoolName: string, rookieYear: number, location: { city: string, state: string, country: string }, quickStats: { count: number, tot: { value: number, rank: number }, auto: { value: number, rank: number }, dc: { value: number, rank: number }, eg: { value: number, rank: number } } | null, events: Array<{ stats:
        | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
       | null, event: { regionCode: string | null, leagueCode: string | null, season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { city: string, state: string, country: string } } }> } | null };

export type TeamScopeRanksQueryVariables = Exact<{
  number: number;
  season: number;
  region: RegionOption;
  nation: RegionOption;
}>;


export type TeamScopeRanksQuery = { teamByNumber: { number: number, region: { count: number, tot: { rank: number } } | null, nation: { count: number, tot: { rank: number } } | null } | null };

export type RegionLeagueEventsQueryVariables = Exact<{
  season: number;
  region: RegionOption;
}>;


export type RegionLeagueEventsQuery = { meets: Array<{ code: string, name: string, leagueCode: string | null, start: string }>, tournaments: Array<{ code: string, name: string, leagueCode: string | null, start: string }> };

export type TeamSeasonEventsQueryVariables = Exact<{
  number: number;
  season: number;
}>;


export type TeamSeasonEventsQuery = { teamByNumber: { events: Array<{ eventCode: string, event: { name: string, type: EventType, start: string }, stats:
        | { __typename: 'TeamEventStats2019' }
        | { __typename: 'TeamEventStats2020Remote' }
        | { __typename: 'TeamEventStats2020Trad' }
        | { __typename: 'TeamEventStats2021Remote' }
        | { __typename: 'TeamEventStats2021Trad' }
        | { __typename: 'TeamEventStats2022' }
        | { __typename: 'TeamEventStats2023' }
        | { __typename: 'TeamEventStats2024' }
        | { __typename: 'TeamEventStats2025' }
        | { __typename: 'TeamEventStats2026', qualMatchesPlayed: number }
       | null }> } | null };

export type EventTeamStatsQueryVariables = Exact<{
  season: number;
  code: string;
}>;


export type EventTeamStatsQuery = { eventByCode: { code: string, name: string, teams: Array<{ teamNumber: number, team: { name: string, location: { city: string, state: string, country: string } }, stats:
        | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
       | null }> } | null };

export type IngestEventsQueryVariables = Exact<{
  season: number;
  start?: string | null | undefined;
  end?: string | null | undefined;
}>;


export type IngestEventsQuery = { eventsSearch: Array<{ regionCode: string | null, leagueCode: string | null, updatedAt: string, season: number, code: string, name: string, type: EventType, start: string, end: string, started: boolean, ongoing: boolean, finished: boolean, hasMatches: boolean, remote: boolean, location: { city: string, state: string, country: string } }> };

export type IngestEventQueryVariables = Exact<{
  season: number;
  code: string;
}>;


export type IngestEventQuery = { eventByCode: { code: string, updatedAt: string, matches: Array<{ id: number, tournamentLevel: TournamentLevel, series: number, matchNum: number, description: string, hasBeenPlayed: boolean, scheduledStartTime: string | null, actualStartTime: string | null, postResultTime: string | null, teams: Array<{ teamNumber: number, alliance: Alliance, station: Station, allianceRole: AllianceRole, surrogate: boolean, noShow: boolean, dq: boolean }>, scores:
        | { __typename: 'MatchScores2019', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoRepositioningPoints: number, autoDeliveryPoints: number, autoPlacementPoints: number, dcDeliveryPoints: number, dcPlacementPoints: number, skyscraperBonusPoints: number, cappingPoints: number, egParkPoints: number, egFoundationMovedPoints: number } }
        | { __typename: 'MatchScores2020Remote' }
        | { __typename: 'MatchScores2020Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoTowerPoints: number, autoWobblePoints: number, autoPowershotPoints: number, egWobblePoints: number, egPowershotPoints: number, egWobbleRingPoints: number } }
        | { __typename: 'MatchScores2021Remote' }
        | { __typename: 'MatchScores2021Trad', red: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number }, blue: { totalPoints: number, totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number, autoCarouselPoints: number, autoNavPoints: number, autoFreightPoints: number, autoBonusPoints: number, dcAllianceHubPoints: number, dcSharedHubPoints: number, dcStoragePoints: number, egDuckPoints: number, allianceBalancedPoints: number, sharedUnbalancedPoints: number, egParkPoints: number, cappingPoints: number } }
        | { __typename: 'MatchScores2022', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, autoConePoints: number, egNavPoints: number, ownershipPoints: number, circuitPoints: number } }
        | { __typename: 'MatchScores2023', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, egPoints: number, autoNavPoints: number, purplePoints: number, yellowPoints: number, autoPixelPoints: number, mosaicPoints: number, setLinePoints: number, dronePoints: number, egNavPoints: number } }
        | { __typename: 'MatchScores2024', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoParkPoints: number, autoSamplePoints: number, autoSpecimenPoints: number, dcSamplePoints: number, dcSpecimenPoints: number, dcParkPoints: number } }
        | { __typename: 'MatchScores2025', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, dcPoints: number, autoLeavePoints: number, autoArtifactPoints: number, autoPatternPoints: number, dcArtifactPoints: number, dcPatternPoints: number, dcDepotPoints: number, dcBasePoints: number, movementRp: boolean, goalRp: boolean, patternRp: boolean } }
        | { __typename: 'MatchScores2026', red: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number }, blue: { totalPoints: number, totalPointsNp: number, penaltyPointsByOpp: number, autoPoints: number, autoLeavePoints: number, autoParkPoints: number, autoHivePoints: number, dcPoints: number, dcHivePoints: number, dcFlowerPoints: number, dcGardenPoints: number, dcParkPoints: number, swarmRp: boolean, pollinator1Rp: boolean, pollinator2Rp: boolean, tips: number, minorsCommitted: number, majorsCommitted: number } }
       | null }>, teams: Array<{ teamNumber: number, team: { name: string }, stats:
        | { __typename: 'TeamEventStats2019', rank: number, rp: number, tb1: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2020Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Remote', rank: number, rp: number, tb1: number, tb2: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2021Trad', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2022', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2023', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, egPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2024', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2025', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcBasePoints: number, movementRp: number, goalRp: number, patternRp: number }, max: { totalPointsNp: number } }
        | { __typename: 'TeamEventStats2026', rank: number, rp: number, tb1: number, tb2: number, wins: number, losses: number, ties: number, dqs: number, qualMatchesPlayed: number, opr: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, avg: { totalPointsNp: number, autoPoints: number, dcPoints: number, dcParkPoints: number, swarmRp: number, pollinator1Rp: number, pollinator2Rp: number }, max: { totalPointsNp: number } }
       | null }> } | null };

export type IngestSeasonCountsQueryVariables = Exact<{
  season: number;
}>;


export type IngestSeasonCountsQuery = { matchesPlayedCount: number, activeTeamsCount: number };

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}
export const StatGroup2019FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2019"}) as unknown as TypedDocumentString<StatGroup2019Fragment, unknown>;
export const StatGroup2020FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2020"}) as unknown as TypedDocumentString<StatGroup2020Fragment, unknown>;
export const StatGroup2020RemoteFragmentDoc = new TypedDocumentString(`
    fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2020Remote"}) as unknown as TypedDocumentString<StatGroup2020RemoteFragment, unknown>;
export const StatGroup2021FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2021"}) as unknown as TypedDocumentString<StatGroup2021Fragment, unknown>;
export const StatGroup2021RemoteFragmentDoc = new TypedDocumentString(`
    fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2021Remote"}) as unknown as TypedDocumentString<StatGroup2021RemoteFragment, unknown>;
export const StatGroup2022FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2022"}) as unknown as TypedDocumentString<StatGroup2022Fragment, unknown>;
export const StatGroup2023FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
    `, {"fragmentName":"StatGroup2023"}) as unknown as TypedDocumentString<StatGroup2023Fragment, unknown>;
export const StatGroup2024FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
    `, {"fragmentName":"StatGroup2024"}) as unknown as TypedDocumentString<StatGroup2024Fragment, unknown>;
export const StatGroup2025FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
    `, {"fragmentName":"StatGroup2025"}) as unknown as TypedDocumentString<StatGroup2025Fragment, unknown>;
export const StatGroup2026FragmentDoc = new TypedDocumentString(`
    fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
    `, {"fragmentName":"StatGroup2026"}) as unknown as TypedDocumentString<StatGroup2026Fragment, unknown>;
export const TeamStatsFragmentDoc = new TypedDocumentString(`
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
    fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}`, {"fragmentName":"TeamStats"}) as unknown as TypedDocumentString<TeamStatsFragment, unknown>;
export const Alliance2019FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2019"}) as unknown as TypedDocumentString<Alliance2019Fragment, unknown>;
export const Alliance2020FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2020"}) as unknown as TypedDocumentString<Alliance2020Fragment, unknown>;
export const Alliance2021FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2021"}) as unknown as TypedDocumentString<Alliance2021Fragment, unknown>;
export const Alliance2022FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2022"}) as unknown as TypedDocumentString<Alliance2022Fragment, unknown>;
export const Alliance2023FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2023"}) as unknown as TypedDocumentString<Alliance2023Fragment, unknown>;
export const Alliance2024FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2024"}) as unknown as TypedDocumentString<Alliance2024Fragment, unknown>;
export const Alliance2025FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2025"}) as unknown as TypedDocumentString<Alliance2025Fragment, unknown>;
export const Alliance2026FragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"Alliance2026"}) as unknown as TypedDocumentString<Alliance2026Fragment, unknown>;
export const MatchFieldsFragmentDoc = new TypedDocumentString(`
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
}`, {"fragmentName":"MatchFields"}) as unknown as TypedDocumentString<MatchFieldsFragment, unknown>;
export const EventSummaryFragmentDoc = new TypedDocumentString(`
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
    `, {"fragmentName":"EventSummary"}) as unknown as TypedDocumentString<EventSummaryFragment, unknown>;
export const EventLiveDocument = new TypedDocumentString(`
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
    previewStats {
      teamNumber
      stats {
        ...TeamStats
      }
    }
  }
}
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
fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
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
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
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
}`) as unknown as TypedDocumentString<EventLiveQuery, EventLiveQueryVariables>;
export const NewMatchesDocument = new TypedDocumentString(`
    subscription NewMatches($season: Int!, $code: String!) {
  newMatches(season: $season, code: $code) {
    ...MatchFields
  }
}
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
}`) as unknown as TypedDocumentString<NewMatchesSubscription, NewMatchesSubscriptionVariables>;
export const EventsWindowDocument = new TypedDocumentString(`
    query EventsWindow($season: Int!, $start: Date!, $end: Date!) {
  eventsSearch(season: $season, type: Competition, start: $start, end: $end) {
    ...EventSummary
  }
}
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
}`) as unknown as TypedDocumentString<EventsWindowQuery, EventsWindowQueryVariables>;
export const SeasonEventsDocument = new TypedDocumentString(`
    query SeasonEvents($season: Int!) {
  eventsSearch(season: $season, type: Competition) {
    ...EventSummary
  }
}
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
}`) as unknown as TypedDocumentString<SeasonEventsQuery, SeasonEventsQueryVariables>;
export const LeaderboardDocument = new TypedDocumentString(`
    query Leaderboard($season: Int!, $region: RegionOption, $skip: Int!, $take: Int!) {
  tepRecords(
    season: $season
    region: $region
    sortBy: "opr.totalPointsNp"
    sortDir: Desc
    skip: $skip
    take: $take
  ) {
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
    fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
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
}`) as unknown as TypedDocumentString<LeaderboardQuery, LeaderboardQueryVariables>;
export const EventMatchesDocument = new TypedDocumentString(`
    query EventMatches($season: Int!, $code: String!) {
  eventByCode(season: $season, code: $code) {
    code
    matches {
      ...MatchFields
    }
  }
}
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
}`) as unknown as TypedDocumentString<EventMatchesQuery, EventMatchesQueryVariables>;
export const AdvancementFlowDocument = new TypedDocumentString(`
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
    `) as unknown as TypedDocumentString<AdvancementFlowQuery, AdvancementFlowQueryVariables>;
export const TeamMatchesDocument = new TypedDocumentString(`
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
}`) as unknown as TypedDocumentString<TeamMatchesQuery, TeamMatchesQueryVariables>;
export const TeamSearchDocument = new TypedDocumentString(`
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
    `) as unknown as TypedDocumentString<TeamSearchQuery, TeamSearchQueryVariables>;
export const MyTeamDocument = new TypedDocumentString(`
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
    fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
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
}`) as unknown as TypedDocumentString<MyTeamQuery, MyTeamQueryVariables>;
export const TeamScopeRanksDocument = new TypedDocumentString(`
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
    `) as unknown as TypedDocumentString<TeamScopeRanksQuery, TeamScopeRanksQueryVariables>;
export const RegionLeagueEventsDocument = new TypedDocumentString(`
    query RegionLeagueEvents($season: Int!, $region: RegionOption!) {
  meets: eventsSearch(season: $season, region: $region, type: LeagueMeet) {
    code
    name
    leagueCode
    start
  }
  tournaments: eventsSearch(
    season: $season
    region: $region
    type: LeagueTournament
  ) {
    code
    name
    leagueCode
    start
  }
}
    `) as unknown as TypedDocumentString<RegionLeagueEventsQuery, RegionLeagueEventsQueryVariables>;
export const TeamSeasonEventsDocument = new TypedDocumentString(`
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
    `) as unknown as TypedDocumentString<TeamSeasonEventsQuery, TeamSeasonEventsQueryVariables>;
export const EventTeamStatsDocument = new TypedDocumentString(`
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
    fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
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
}`) as unknown as TypedDocumentString<EventTeamStatsQuery, EventTeamStatsQueryVariables>;
export const IngestEventsDocument = new TypedDocumentString(`
    query IngestEvents($season: Int!, $start: Date, $end: Date) {
  eventsSearch(season: $season, type: Official, start: $start, end: $end) {
    ...EventSummary
    regionCode
    leagueCode
    updatedAt
  }
}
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
}`) as unknown as TypedDocumentString<IngestEventsQuery, IngestEventsQueryVariables>;
export const IngestEventDocument = new TypedDocumentString(`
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
fragment StatGroup2019 on TeamEventStats2019Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020 on TeamEventStats2020TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2020Remote on TeamEventStats2020RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021 on TeamEventStats2021TradGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2021Remote on TeamEventStats2021RemoteGroup {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2022 on TeamEventStats2022Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2023 on TeamEventStats2023Group {
  totalPointsNp
  autoPoints
  dcPoints
  egPoints
}
fragment StatGroup2024 on TeamEventStats2024Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
}
fragment StatGroup2025 on TeamEventStats2025Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcBasePoints
  movementRp
  goalRp
  patternRp
}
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
fragment StatGroup2026 on TeamEventStats2026Group {
  totalPointsNp
  autoPoints
  dcPoints
  dcParkPoints
  swarmRp
  pollinator1Rp
  pollinator2Rp
}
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
}`) as unknown as TypedDocumentString<IngestEventQuery, IngestEventQueryVariables>;
export const IngestSeasonCountsDocument = new TypedDocumentString(`
    query IngestSeasonCounts($season: Int!) {
  matchesPlayedCount(season: $season)
  activeTeamsCount(season: $season)
}
    `) as unknown as TypedDocumentString<IngestSeasonCountsQuery, IngestSeasonCountsQueryVariables>;