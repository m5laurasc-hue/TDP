import type {
  Match,
  MatchStage,
  StandingRow,
  TeamAggregateStats,
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from '../types.ts';

export const STAGE_LABELS: Record<MatchStage, string> = {
  group: 'Fase de grupos',
  round_of_16: 'Octavos de final',
  quarter: 'Cuartos de final',
  semi: 'Semifinales',
  final: 'Final',
  third_place: 'Tercer puesto',
};

export const FORMAT_LABELS: Record<TournamentFormat, string> = {
  groups: 'Grupos',
  knockout: 'Cruces',
  hybrid: 'Grupos + Cruces',
};

export const TOURNAMENT_STATUS_LABELS: Record<TournamentStatus, string> = {
  active: 'En curso',
  upcoming: 'Próximo',
  finished: 'Finalizado',
};

export const MATCH_STATUS_LABELS = {
  scheduled: 'Programado',
  live: 'En vivo',
  finished: 'Finalizado',
} as const;

export function getMatchWinnerId(match: Match): string | null {
  if (match.status !== 'finished') return null;
  if (!match.homeTeamId || !match.awayTeamId) return null;
  if (match.homeScore === null || match.awayScore === null) return null;

  if (match.homeScore > match.awayScore) return match.homeTeamId;
  if (match.awayScore > match.homeScore) return match.awayTeamId;

  if (
    match.homePenalties !== null &&
    match.awayPenalties !== null &&
    match.homePenalties !== match.awayPenalties
  ) {
    return match.homePenalties > match.awayPenalties
      ? match.homeTeamId
      : match.awayTeamId;
  }

  return null;
}

function compareMatchDateDesc(a: Match, b: Match): number {
  const keyA = `${a.date}T${a.time || '00:00'}`;
  const keyB = `${b.date}T${b.time || '00:00'}`;
  return keyB.localeCompare(keyA);
}

export function computeGroupStandings(
  tournament: Tournament,
  teamIds: string[],
  matches: Match[],
  groupId: string | null = null
): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const id of teamIds) {
    map.set(id, {
      teamId: id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    });
  }

  const relevant = matches
    .filter((m) => {
      if (m.tournamentId !== tournament.id) return false;
      if (m.stage !== 'group') return false;
      if (groupId !== null && m.groupId !== groupId) return false;
      if (m.status !== 'finished' && m.status !== 'live') return false;
      if (m.homeScore === null || m.awayScore === null) return false;
      if (!m.homeTeamId || !m.awayTeamId) return false;
      return true;
    })
    .sort((a, b) => compareMatchDateDesc(b, a)); // ascending chronological for form

  for (const match of relevant) {
    const home = map.get(match.homeTeamId!);
    const away = map.get(match.awayTeamId!);
    const hs = match.homeScore!;
    const as = match.awayScore!;

    if (home) {
      home.played += 1;
      home.goalsFor += hs;
      home.goalsAgainst += as;
      if (hs > as) {
        home.won += 1;
        home.points += tournament.winPoints;
        home.form.push('G');
      } else if (hs === as) {
        home.drawn += 1;
        home.points += tournament.drawPoints;
        home.form.push('E');
      } else {
        home.lost += 1;
        home.points += tournament.lossPoints;
        home.form.push('P');
      }
    }

    if (away) {
      away.played += 1;
      away.goalsFor += as;
      away.goalsAgainst += hs;
      if (as > hs) {
        away.won += 1;
        away.points += tournament.winPoints;
        away.form.push('G');
      } else if (as === hs) {
        away.drawn += 1;
        away.points += tournament.drawPoints;
        away.form.push('E');
      } else {
        away.lost += 1;
        away.points += tournament.lossPoints;
        away.form.push('P');
      }
    }
  }

  const rows = Array.from(map.values()).map((row) => ({
    ...row,
    goalDifference: row.goalsFor - row.goalsAgainst,
    form: row.form.slice(-5),
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference)
      return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (b.won !== a.won) return b.won - a.won;
    return a.teamId.localeCompare(b.teamId);
  });

  return rows;
}

export function computeTeamAggregateStats(
  teamId: string,
  matches: Match[]
): TeamAggregateStats {
  const stats: TeamAggregateStats = {
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    winRate: 0,
    form: [],
  };

  const teamMatches = matches
    .filter(
      (m) =>
        (m.homeTeamId === teamId || m.awayTeamId === teamId) &&
        m.status === 'finished' &&
        m.homeScore !== null &&
        m.awayScore !== null
    )
    .sort((a, b) => compareMatchDateDesc(b, a));

  for (const m of teamMatches) {
    const isHome = m.homeTeamId === teamId;
    const gf = isHome ? m.homeScore! : m.awayScore!;
    const ga = isHome ? m.awayScore! : m.homeScore!;
    stats.played += 1;
    stats.goalsFor += gf;
    stats.goalsAgainst += ga;
    if (gf > ga) {
      stats.won += 1;
      stats.form.push('G');
    } else if (gf === ga) {
      stats.drawn += 1;
      stats.form.push('E');
    } else {
      stats.lost += 1;
      stats.form.push('P');
    }
  }

  stats.goalDifference = stats.goalsFor - stats.goalsAgainst;
  stats.winRate =
    stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
  stats.form = stats.form.slice(-5);

  return stats;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return 'Por definir';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  })
    .format(date)
    .replace('.', '');
}

export function formatLongDate(isoDate: string): string {
  if (!isoDate) return 'Fecha por definir';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const formatted = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}
