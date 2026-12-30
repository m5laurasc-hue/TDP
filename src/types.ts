export interface Player {
  id: string;
  name: string;
  number: number;
  position: 'Arquero' | 'Defensor' | 'Mediocampista' | 'Delantero' | 'Jugador';
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  color: string;
  secondaryColor: string;
  city: string;
  stadium: string;
  coach: string;
  founded: string;
  description: string;
  players: Player[];
}

export type TournamentFormat = 'groups' | 'knockout' | 'hybrid';
export type TournamentStatus = 'active' | 'upcoming' | 'finished';

export interface Group {
  id: string;
  name: string;
  teamIds: string[];
}

export interface Tournament {
  id: string;
  name: string;
  season: string;
  format: TournamentFormat;
  status: TournamentStatus;
  description: string;
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
  qualifyPerGroup: number;
  groups: Group[];
  teamIds: string[];
  createdAt: string;
}

export type MatchStage =
  | 'group'
  | 'round_of_16'
  | 'quarter'
  | 'semi'
  | 'final'
  | 'third_place';

export type MatchStatus = 'scheduled' | 'live' | 'finished';

export type MatchEventType = 'goal' | 'yellow' | 'red' | 'note';

export interface MatchEvent {
  id: string;
  minute: number;
  teamId: string;
  playerName: string;
  type: MatchEventType;
}

export interface Match {
  id: string;
  tournamentId: string;
  groupId: string | null;
  stage: MatchStage;
  round: number;
  bracketSlot: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homePenalties: number | null;
  awayPenalties: number | null;
  status: MatchStatus;
  date: string;
  time: string;
  venue: string;
  events: MatchEvent[];
  notes: string;
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'G' | 'E' | 'P'>;
}

export interface TeamAggregateStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  winRate: number;
  form: Array<'G' | 'E' | 'P'>;
}

export interface PublicState {
  teams: Team[];
  tournaments: Tournament[];
  matches: Match[];
  updatedAt: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'stored' | 'none';
  authenticated: boolean;
}

export type NavSection = 'equipos' | 'partidos' | 'torneos';
