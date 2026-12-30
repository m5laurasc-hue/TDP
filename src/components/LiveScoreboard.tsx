import { Check, Minus, Pencil, Plus, Radio } from 'lucide-react';
import type { Match, Team, Tournament } from '../types.ts';
import { STAGE_LABELS } from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';

interface LiveScoreboardProps {
  matches: Match[];
  teams: Team[];
  tournaments: Tournament[];
  isAdmin: boolean;
  liveConnected: boolean;
  updatedAt: string;
  onQuickScoreChange: (match: Match, side: 'home' | 'away', delta: number) => void;
  onSetMatchStatus: (match: Match, status: 'live' | 'finished') => void;
  onEditMatch: (match: Match) => void;
  onSelectMatchDetail: (match: Match) => void;
  onSelectTeam: (teamId: string) => void;
}

function formatTimeStamp(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function LiveScoreboard({
  matches,
  teams,
  tournaments,
  isAdmin,
  liveConnected,
  updatedAt,
  onQuickScoreChange,
  onSetMatchStatus,
  onEditMatch,
  onSelectMatchDetail,
  onSelectTeam,
}: LiveScoreboardProps) {
  const liveMatches = matches.filter((m) => m.status === 'live');
  if (liveMatches.length === 0) return null;

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const tournamentById = new Map(tournaments.map((t) => [t.id, t]));
  const timeLabel = formatTimeStamp(updatedAt);

  return (
    <section className="space-y-3" aria-label="Resultados en vivo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B45309]">
            <Radio className="w-4 h-4 animate-pulse" />
            <span>Resultados en vivo</span>
          </span>
          <span className="text-xs text-[#525C66] tabular-nums">
            · {liveMatches.length}{' '}
            {liveMatches.length === 1 ? 'partido en juego' : 'partidos en juego'}
          </span>
        </div>

        <span className="text-xs text-[#525C66] font-mono-num">
          {liveConnected ? 'Actualización automática' : 'Reconectando'}
          {timeLabel ? ` · ${timeLabel}` : ''}
        </span>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 ${
          liveMatches.length > 1 ? 'lg:grid-cols-2' : ''
        }`}
      >
        {liveMatches.map((match) => {
          const home = match.homeTeamId ? teamById.get(match.homeTeamId) : undefined;
          const away = match.awayTeamId ? teamById.get(match.awayTeamId) : undefined;
          const tournament = tournamentById.get(match.tournamentId);
          const groupName =
            match.groupId && tournament
              ? tournament.groups.find((g) => g.id === match.groupId)?.name
              : null;

          const goals = match.events.filter((ev) => ev.type === 'goal');

          return (
            <div
              key={match.id}
              onClick={() => onSelectMatchDetail(match)}
              className="bg-[#0F1419] text-white rounded-xl border border-[#242D35] overflow-hidden cursor-pointer hover:border-[#0B6B4F] transition-colors"
            >
              {/* Top line */}
              <div className="px-5 py-2.5 border-b border-white/10 flex items-center justify-between gap-3 text-xs text-white/75">
                <span className="truncate">
                  {tournament?.name || 'Torneo TDP'} · {STAGE_LABELS[match.stage]}
                  {groupName ? ` (${groupName})` : ''}
                </span>
                <span className="text-[#FBBF24] font-semibold shrink-0">
                  En vivo
                </span>
              </div>

              {/* Big Broadcast Scoreboard */}
              <div className="px-5 py-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
                {/* Home */}
                <button
                  type="button"
                  disabled={!home}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (home) onSelectTeam(home.id);
                  }}
                  className="flex flex-col items-center gap-2 text-center min-w-0 cursor-pointer hover:opacity-90 disabled:cursor-default"
                >
                  <TeamCrest team={home} size="md" />
                  <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-full">
                    {home?.name || 'Por definir'}
                  </span>
                </button>

                {/* Live Score + Admin Controls */}
                <div
                  className="flex flex-col items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    {isAdmin && match.homeTeamId && match.awayTeamId ? (
                      <>
                        <div className="flex flex-col items-center gap-1">
                          <span className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums leading-none">
                            {match.homeScore ?? 0}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Restar gol local"
                              onClick={() => onQuickScoreChange(match, 'home', -1)}
                              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Sumar gol local"
                              onClick={() => onQuickScoreChange(match, 'home', 1)}
                              className="w-7 h-7 rounded bg-[#0B6B4F] hover:bg-[#0D8360] flex items-center justify-center text-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <span className="font-display text-3xl text-white/40 pb-6">–</span>

                        <div className="flex flex-col items-center gap-1">
                          <span className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums leading-none">
                            {match.awayScore ?? 0}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Restar gol visitante"
                              onClick={() => onQuickScoreChange(match, 'away', -1)}
                              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Sumar gol visitante"
                              onClick={() => onQuickScoreChange(match, 'away', 1)}
                              className="w-7 h-7 rounded bg-[#0B6B4F] hover:bg-[#0D8360] flex items-center justify-center text-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums tracking-tight leading-none">
                        {match.homeScore ?? 0} – {match.awayScore ?? 0}
                      </div>
                    )}
                  </div>

                  {match.homePenalties !== null && match.awayPenalties !== null && (
                    <span className="font-mono-num text-[11px] text-white/75">
                      Pen. {match.homePenalties}–{match.awayPenalties}
                    </span>
                  )}
                </div>

                {/* Away */}
                <button
                  type="button"
                  disabled={!away}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (away) onSelectTeam(away.id);
                  }}
                  className="flex flex-col items-center gap-2 text-center min-w-0 cursor-pointer hover:opacity-90 disabled:cursor-default"
                >
                  <TeamCrest team={away} size="md" />
                  <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-full">
                    {away?.name || 'Por definir'}
                  </span>
                </button>
              </div>

              {/* Footer: Scorers & Admin Record Final Controls */}
              <div className="px-5 py-3 bg-white/5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-white/70 truncate">
                  {goals.length > 0
                    ? goals.map((ev) => `${ev.playerName} ${ev.minute}'`).join(' · ')
                    : match.venue || 'En juego · Guardado automático'}
                </span>

                {isAdmin && (
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEditMatch(match)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Goles / Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetMatchStatus(match, 'finished')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B6B4F] hover:bg-[#0D8360] text-white font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Grabar final</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
