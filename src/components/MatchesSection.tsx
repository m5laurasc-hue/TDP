import { useMemo, useState } from 'react';
import { Check, Minus, Pencil, Plus, Radio } from 'lucide-react';
import type { Match, MatchStatus, Team, Tournament } from '../types.ts';
import {
  formatLongDate,
  MATCH_STATUS_LABELS,
  STAGE_LABELS,
} from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';
import { LiveScoreboard } from './LiveScoreboard.tsx';

const BALL_IMAGE = '/src/assets/images/tdp_matchday_ball_1798660522909.jpg';

interface MatchesSectionProps {
  matches: Match[];
  teams: Team[];
  tournaments: Tournament[];
  isAdmin: boolean;
  liveConnected: boolean;
  updatedAt: string;
  onCreateMatch: () => void;
  onEditMatch: (match: Match) => void;
  onQuickScoreChange: (match: Match, side: 'home' | 'away', delta: number) => void;
  onSetMatchStatus: (match: Match, status: 'live' | 'finished') => void;
  onSelectTeam: (teamId: string) => void;
  onSelectMatchDetail: (match: Match) => void;
}

type StatusFilter = 'all' | MatchStatus;

export function MatchesSection({
  matches,
  teams,
  tournaments,
  isAdmin,
  liveConnected,
  updatedAt,
  onCreateMatch,
  onEditMatch,
  onQuickScoreChange,
  onSetMatchStatus,
  onSelectTeam,
  onSelectMatchDetail,
}: MatchesSectionProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tournamentFilter, setTournamentFilter] = useState<string>('all');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [bannerError, setBannerError] = useState(false);

  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const tournamentById = useMemo(
    () => new Map(tournaments.map((t) => [t.id, t])),
    [tournaments]
  );

  const counts = useMemo(() => {
    const base = matches.filter(
      (m) => tournamentFilter === 'all' || m.tournamentId === tournamentFilter
    );
    return {
      all: base.length,
      live: base.filter((m) => m.status === 'live').length,
      scheduled: base.filter((m) => m.status === 'scheduled').length,
      finished: base.filter((m) => m.status === 'finished').length,
    };
  }, [matches, tournamentFilter]);

  const groupedByDate = useMemo(() => {
    const filtered = matches.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (tournamentFilter !== 'all' && m.tournamentId !== tournamentFilter) return false;
      if (teamFilter !== 'all' && m.homeTeamId !== teamFilter && m.awayTeamId !== teamFilter) {
        return false;
      }
      return true;
    });

    // Sort: live first, then scheduled ascending or finished descending
    const sorted = [...filtered].sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      const ka = `${a.date}T${a.time || '00:00'}`;
      const kb = `${b.date}T${b.time || '00:00'}`;
      if (statusFilter === 'scheduled') return ka.localeCompare(kb);
      return kb.localeCompare(ka);
    });

    const groups: Array<{ date: string; items: Match[] }> = [];
    for (const m of sorted) {
      const existing = groups.find((g) => g.date === m.date);
      if (existing) {
        existing.items.push(m);
      } else {
        groups.push({ date: m.date, items: [m] });
      }
    }
    return groups;
  }, [matches, statusFilter, tournamentFilter, teamFilter]);

  const statusTabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'Todos', count: counts.all },
    { id: 'live', label: 'En vivo', count: counts.live },
    { id: 'scheduled', label: 'Programados', count: counts.scheduled },
    { id: 'finished', label: 'Finalizados', count: counts.finished },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Section Header */}
      <section className="relative overflow-hidden rounded-xl bg-[#0F1419] min-h-[160px] flex items-end">
        {!bannerError ? (
          <img
            src={BALL_IMAGE}
            alt="Pelota de partido en la línea central de la cancha"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F1419] via-[#1B2B25] to-[#0B6B4F]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F1419]/90 via-[#0F1419]/60 to-[#0F1419]/25" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-xs font-medium text-white/80">
              Fixture e historial completo
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
              Partidos
            </h1>
            <p className="text-sm text-white/85">
              Marcadores en directo, resultados históricos y eventos registrados minuto a minuto.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onCreateMatch}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo partido</span>
            </button>
          )}
        </div>
      </section>

      {/* Live Match Broadcast Cards */}
      <LiveScoreboard
        matches={matches}
        teams={teams}
        tournaments={tournaments}
        isAdmin={isAdmin}
        liveConnected={liveConnected}
        updatedAt={updatedAt}
        onQuickScoreChange={onQuickScoreChange}
        onSetMatchStatus={onSetMatchStatus}
        onEditMatch={onEditMatch}
        onSelectMatchDetail={onSelectMatchDetail}
        onSelectTeam={onSelectTeam}
      />

      {/* Filters Toolbar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Segmented status filter */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#E9ECEF] rounded-lg overflow-x-auto clean-scroll max-w-full">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-2 min-h-[36px] rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F1419] shadow-sm font-semibold'
                    : 'text-[#525C66] hover:text-[#0F1419]'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-num text-[11px] text-[#7B8794] ml-0.5">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <select
            aria-label="Filtrar por torneo"
            value={tournamentFilter}
            onChange={(e) => setTournamentFilter(e.target.value)}
            className="px-3 py-2 min-h-[40px] bg-white border border-[#E2E6EA] rounded-lg text-sm text-[#0F1419] focus:outline-none focus:border-[#0B6B4F]"
          >
            <option value="all">Todos los torneos</option>
            {tournaments.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por equipo"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="px-3 py-2 min-h-[40px] bg-white border border-[#E2E6EA] rounded-lg text-sm text-[#0F1419] focus:outline-none focus:border-[#0B6B4F]"
          >
            <option value="all">Todos los equipos</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Matches List Grouped by Date */}
      {groupedByDate.length === 0 ? (
        <div className="bg-white border border-[#E2E6EA] rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#0F1419]">
            No hay partidos para los filtros seleccionados.
          </p>
          <p className="text-sm text-[#525C66]">
            Probá cambiando el estado, el torneo o el equipo.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDate.map(({ date, items }) => (
            <section key={date} className="space-y-3">
              <h2 className="text-sm font-semibold text-[#525C66] border-b border-[#E2E6EA] pb-2">
                {formatLongDate(date)}
              </h2>

              <div className="bg-white border border-[#E2E6EA] rounded-xl divide-y divide-[#E2E6EA] overflow-hidden">
                {items.map((match) => {
                  const home = match.homeTeamId ? teamById.get(match.homeTeamId) : undefined;
                  const away = match.awayTeamId ? teamById.get(match.awayTeamId) : undefined;
                  const tournament = tournamentById.get(match.tournamentId);
                  const groupName =
                    match.groupId && tournament
                      ? tournament.groups.find((g) => g.id === match.groupId)?.name
                      : null;

                  const hasScore =
                    match.status !== 'scheduled' &&
                    match.homeScore !== null &&
                    match.awayScore !== null;

                  const hasPenalties =
                    match.homePenalties !== null && match.awayPenalties !== null;

                  const homeWon =
                    match.status === 'finished' &&
                    hasScore &&
                    (match.homeScore! > match.awayScore! ||
                      (match.homeScore === match.awayScore &&
                        hasPenalties &&
                        match.homePenalties! > match.awayPenalties!));
                  const awayWon =
                    match.status === 'finished' &&
                    hasScore &&
                    (match.awayScore! > match.homeScore! ||
                      (match.homeScore === match.awayScore &&
                        hasPenalties &&
                        match.awayPenalties! > match.homePenalties!));

                  return (
                    <div
                      key={match.id}
                      onClick={() => onSelectMatchDetail(match)}
                      className="px-4 sm:px-6 py-4 hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                    >
                      {/* Quiet unboxed metadata line */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525C66] mb-3">
                        <span className="truncate">
                          {tournament?.name || 'Torneo'} · {STAGE_LABELS[match.stage]}
                          {groupName ? ` (${groupName})` : ''}
                          {match.stage === 'group' ? ` · Fecha ${match.round}` : ''}
                        </span>
                        <span className="shrink-0">
                          <span
                            className={`font-semibold ${
                              match.status === 'live'
                                ? 'text-[#B45309]'
                                : match.status === 'finished'
                                  ? 'text-[#0B6B4F]'
                                  : 'text-[#525C66]'
                            }`}
                          >
                            {MATCH_STATUS_LABELS[match.status]}
                          </span>
                          {match.time ? ` · ${match.time}` : ''}
                          {match.venue ? ` · ${match.venue}` : ''}
                        </span>
                      </div>

                      {/* Scoreboard Row */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
                        {/* Home Team */}
                        <div className="flex items-center justify-end gap-2.5 sm:gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (home) onSelectTeam(home.id);
                            }}
                            disabled={!home}
                            className={`text-right text-sm sm:text-base truncate transition-colors ${
                              home ? 'hover:text-[#0B6B4F] cursor-pointer' : 'cursor-default text-[#7B8794]'
                            } ${homeWon ? 'font-bold text-[#0F1419]' : 'font-medium text-[#3E4C59]'}`}
                          >
                            {home?.name || 'Por definir'}
                          </button>
                          <TeamCrest team={home} size="sm" />
                        </div>

                        {/* Center Score */}
                        <div className="flex flex-col items-center shrink-0 min-w-[116px] sm:min-w-[164px]">
                          {isAdmin && match.homeTeamId && match.awayTeamId ? (
                            <div
                              className="flex items-center gap-1.5 sm:gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label="Restar gol local"
                                  onClick={() => onQuickScoreChange(match, 'home', -1)}
                                  className="w-6 h-6 rounded border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center text-[#525C66] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1419] tabular-nums w-6 text-center leading-none">
                                  {match.homeScore ?? 0}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Sumar gol local"
                                  onClick={() => onQuickScoreChange(match, 'home', 1)}
                                  className="w-6 h-6 rounded border border-[#E2E6EA] bg-white hover:border-[#0B6B4F] hover:text-[#0B6B4F] flex items-center justify-center text-[#525C66] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="text-[#7B8794] font-bold">–</span>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label="Restar gol visitante"
                                  onClick={() => onQuickScoreChange(match, 'away', -1)}
                                  className="w-6 h-6 rounded border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center text-[#525C66] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1419] tabular-nums w-6 text-center leading-none">
                                  {match.awayScore ?? 0}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Sumar gol visitante"
                                  onClick={() => onQuickScoreChange(match, 'away', 1)}
                                  className="w-6 h-6 rounded border border-[#E2E6EA] bg-white hover:border-[#0B6B4F] hover:text-[#0B6B4F] flex items-center justify-center text-[#525C66] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ) : hasScore ? (
                            <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1419] tabular-nums tracking-wide leading-none">
                              {match.homeScore} – {match.awayScore}
                            </span>
                          ) : (
                            <span className="font-mono-num text-sm font-medium text-[#7B8794]">
                              {match.time || 'vs'}
                            </span>
                          )}

                          {hasPenalties && (
                            <span className="font-mono-num text-[11px] text-[#525C66] mt-0.5">
                              Pen. {match.homePenalties}–{match.awayPenalties}
                            </span>
                          )}
                        </div>

                        {/* Away Team */}
                        <div className="flex items-center justify-start gap-2.5 sm:gap-3 min-w-0">
                          <TeamCrest team={away} size="sm" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (away) onSelectTeam(away.id);
                            }}
                            disabled={!away}
                            className={`text-left text-sm sm:text-base truncate transition-colors ${
                              away ? 'hover:text-[#0B6B4F] cursor-pointer' : 'cursor-default text-[#7B8794]'
                            } ${awayWon ? 'font-bold text-[#0F1419]' : 'font-medium text-[#3E4C59]'}`}
                          >
                            {away?.name || 'Por definir'}
                          </button>
                        </div>
                      </div>

                      {/* Admin Quick Controls & Match Events Summary */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525C66]">
                        <div className="truncate">
                          {match.events.length > 0 ? (
                            <span>
                              {match.events
                                .filter((ev) => ev.type === 'goal')
                                .map((ev) => `${ev.playerName} ${ev.minute}'`)
                                .join(' · ')}
                            </span>
                          ) : match.notes ? (
                            <span>{match.notes}</span>
                          ) : (
                            <span />
                          )}
                        </div>

                        {isAdmin && (
                          <div
                            className="flex flex-wrap items-center gap-3 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {match.status === 'scheduled' && match.homeTeamId && match.awayTeamId && (
                              <button
                                type="button"
                                onClick={() => onSetMatchStatus(match, 'live')}
                                className="inline-flex items-center gap-1 font-semibold text-[#B45309] hover:text-[#92400E] cursor-pointer"
                              >
                                <Radio className="w-3.5 h-3.5" />
                                <span>Poner en vivo</span>
                              </button>
                            )}
                            {match.status === 'live' && (
                              <button
                                type="button"
                                onClick={() => onSetMatchStatus(match, 'finished')}
                                className="inline-flex items-center gap-1 font-semibold text-[#0B6B4F] hover:text-[#08553E] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Grabar final</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditMatch(match)}
                              className="inline-flex items-center gap-1 font-medium text-[#525C66] hover:text-[#0F1419] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar / Goles</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
