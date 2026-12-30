import { useMemo } from 'react';
import { MapPin, Pencil, Trash2, User, X } from 'lucide-react';
import type { Match, Team, Tournament } from '../types.ts';
import {
  computeTeamAggregateStats,
  formatShortDate,
  MATCH_STATUS_LABELS,
  STAGE_LABELS,
} from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';

interface TeamProfileModalProps {
  team: Team;
  teams: Team[];
  matches: Match[];
  tournaments: Tournament[];
  isAdmin: boolean;
  onClose: () => void;
  onEditTeam: (team: Team) => void;
  onDeleteTeam: (team: Team) => void;
  onSelectMatch: (match: Match) => void;
  onSelectTeam: (teamId: string) => void;
}

export function TeamProfileModal({
  team,
  teams,
  matches,
  tournaments,
  isAdmin,
  onClose,
  onEditTeam,
  onDeleteTeam,
  onSelectMatch,
  onSelectTeam,
}: TeamProfileModalProps) {
  const stats = useMemo(() => computeTeamAggregateStats(team.id, matches), [team.id, matches]);

  const teamMatches = useMemo(() => {
    return matches
      .filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id)
      .sort((a, b) => {
        const ka = `${a.date}T${a.time || '00:00'}`;
        const kb = `${b.date}T${b.time || '00:00'}`;
        return kb.localeCompare(ka);
      });
  }, [matches, team.id]);

  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const tournamentById = useMemo(
    () => new Map(tournaments.map((t) => [t.id, t])),
    [tournaments]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${team.name}`}
      onClick={onClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-3xl bg-white sm:rounded-2xl border border-[#E2E6EA] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Profile Header */}
        <div
          className="px-6 py-6 border-b border-[#E2E6EA] flex items-start justify-between gap-4"
          style={{
            background: `linear-gradient(180deg, ${team.secondaryColor}66 0%, #FFFFFF 100%)`,
          }}
        >
          <div className="flex items-center gap-4 min-w-0">
            <TeamCrest team={team} size="xl" />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-medium text-[#525C66]">
                {team.shortName}
                {team.founded ? ` · Fundado ${team.founded}` : ''}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F1419] leading-tight truncate">
                {team.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#525C66]">
                {(team.city || team.stadium) && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {[team.stadium, team.city].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                )}
                {team.coach && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span>DT: {team.coach}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar perfil"
            className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-[#525C66] hover:text-[#0F1419] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-8">
          {team.description && (
            <p className="text-sm sm:text-[15px] text-[#3E4C59] leading-relaxed">
              {team.description}
            </p>
          )}

          {/* Aggregate Stats Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-y-4 border-y border-[#E2E6EA] py-5">
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">Jugados</div>
              <div className="font-display text-2xl font-bold text-[#0F1419] tabular-nums">
                {stats.played}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">Ganados</div>
              <div className="font-display text-2xl font-bold text-[#0B6B4F] tabular-nums">
                {stats.won}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">Empates</div>
              <div className="font-display text-2xl font-bold text-[#B45309] tabular-nums">
                {stats.drawn}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">Derrotas</div>
              <div className="font-display text-2xl font-bold text-[#B91C1C] tabular-nums">
                {stats.lost}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">GF / GC</div>
              <div className="font-display text-2xl font-bold text-[#0F1419] tabular-nums">
                {stats.goalsFor}/{stats.goalsAgainst}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#525C66]">Efectividad</div>
              <div className="font-display text-2xl font-bold text-[#0F1419] tabular-nums">
                {stats.winRate}%
              </div>
            </div>
          </div>

          {/* Match History */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#0F1419]">
                Historial de partidos
              </h3>
              <span className="text-xs text-[#525C66] tabular-nums">
                {teamMatches.length}{' '}
                {teamMatches.length === 1 ? 'partido' : 'partidos'}
              </span>
            </div>

            {teamMatches.length === 0 ? (
              <p className="text-sm text-[#525C66] py-4 border-t border-[#E2E6EA]">
                Este equipo todavía no tiene partidos registrados.
              </p>
            ) : (
              <div className="border-t border-[#E2E6EA] divide-y divide-[#E2E6EA]">
                {teamMatches.map((match) => {
                  const isHome = match.homeTeamId === team.id;
                  const opponentId = isHome ? match.awayTeamId : match.homeTeamId;
                  const opponent = opponentId ? teamById.get(opponentId) : undefined;
                  const tournament = tournamentById.get(match.tournamentId);

                  const myScore = isHome ? match.homeScore : match.awayScore;
                  const oppScore = isHome ? match.awayScore : match.homeScore;
                  let outcomeLabel = '';
                  let outcomeColor = 'text-[#525C66]';

                  if (match.status === 'finished' && myScore !== null && oppScore !== null) {
                    if (myScore > oppScore) {
                      outcomeLabel = 'G';
                      outcomeColor = 'text-[#0B6B4F]';
                    } else if (myScore < oppScore) {
                      outcomeLabel = 'P';
                      outcomeColor = 'text-[#B91C1C]';
                    } else {
                      outcomeLabel = 'E';
                      outcomeColor = 'text-[#B45309]';
                    }
                  }

                  return (
                    <div
                      key={match.id}
                      onClick={() => onSelectMatch(match)}
                      className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#F6F7F8] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="font-mono-num text-xs text-[#525C66] w-14 shrink-0">
                          {formatShortDate(match.date)}
                        </span>
                        <TeamCrest team={opponent} size="xs" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#0F1419] truncate">
                            {isHome ? 'vs ' : 'en '}
                            {opponent ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectTeam(opponent.id);
                                }}
                                className="hover:underline cursor-pointer"
                              >
                                {opponent.name}
                              </button>
                            ) : (
                              'Por definir'
                            )}
                          </div>
                          <div className="text-xs text-[#525C66] truncate">
                            {tournament?.name || 'Torneo'} · {STAGE_LABELS[match.stage]}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {match.status === 'scheduled' ? (
                          <span className="text-xs font-medium text-[#525C66]">
                            {MATCH_STATUS_LABELS.scheduled} · {match.time}
                          </span>
                        ) : (
                          <>
                            <span className="font-mono-num text-sm font-semibold text-[#0F1419]">
                              {myScore ?? 0} - {oppScore ?? 0}
                            </span>
                            {match.status === 'live' ? (
                              <span className="text-xs font-semibold text-[#B45309]">
                                En vivo
                              </span>
                            ) : (
                              <span className={`font-mono-num text-xs font-bold w-4 text-center ${outcomeColor}`}>
                                {outcomeLabel}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Roster / Plantel */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#0F1419]">Plantel</h3>
              <span className="text-xs text-[#525C66] tabular-nums">
                {team.players.length}{' '}
                {team.players.length === 1 ? 'jugador' : 'jugadores'}
              </span>
            </div>

            {team.players.length === 0 ? (
              <p className="text-sm text-[#525C66] py-4 border-t border-[#E2E6EA]">
                Sin jugadores cargados en el plantel.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#E2E6EA]">
                {[...team.players]
                  .sort((a, b) => a.number - b.number)
                  .map((player) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between py-2.5 px-2 border-b border-[#E2E6EA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num text-sm font-semibold text-[#525C66] w-7 text-right shrink-0">
                          {player.number}
                        </span>
                        <span className="text-sm font-medium text-[#0F1419] truncate">
                          {player.name}
                        </span>
                      </div>
                      <span className="text-xs text-[#525C66] shrink-0 ml-2">
                        {player.position}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer Actions (Admin) */}
        {isAdmin && (
          <div className="px-6 py-4 bg-[#F6F7F8] border-t border-[#E2E6EA] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onDeleteTeam(team)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar equipo</span>
            </button>
            <button
              type="button"
              onClick={() => onEditTeam(team)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#0F1419] hover:bg-[#242D35] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Editar perfil y plantel</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
