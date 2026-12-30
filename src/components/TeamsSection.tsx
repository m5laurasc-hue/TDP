import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import type { Match, Team, Tournament } from '../types.ts';
import { computeTeamAggregateStats } from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';
import { LiveScoreboard } from './LiveScoreboard.tsx';

const HERO_IMAGE = '/src/assets/images/tdp_hero_stadium_1798660520823.jpg';

interface TeamsSectionProps {
  teams: Team[];
  matches: Match[];
  tournaments: Tournament[];
  isAdmin: boolean;
  liveConnected: boolean;
  updatedAt: string;
  onSelectTeam: (teamId: string) => void;
  onCreateTeam: () => void;
  onGoToSection: (section: 'partidos' | 'torneos') => void;
  onQuickScoreChange: (match: Match, side: 'home' | 'away', delta: number) => void;
  onSetMatchStatus: (match: Match, status: 'live' | 'finished') => void;
  onEditMatch: (match: Match) => void;
  onSelectMatchDetail: (match: Match) => void;
}

export function TeamsSection({
  teams,
  matches,
  tournaments,
  isAdmin,
  liveConnected,
  updatedAt,
  onSelectTeam,
  onCreateTeam,
  onGoToSection,
  onQuickScoreChange,
  onSetMatchStatus,
  onEditMatch,
  onSelectMatchDetail,
}: TeamsSectionProps) {
  const [search, setSearch] = useState('');
  const [heroError, setHeroError] = useState(false);

  const summary = useMemo(() => {
    const finished = matches.filter((m) => m.status === 'finished');
    const live = matches.filter((m) => m.status === 'live');
    const totalGoals = matches.reduce((acc, m) => {
      if (m.status === 'scheduled') return acc;
      return acc + (m.homeScore ?? 0) + (m.awayScore ?? 0);
    }, 0);
    const activeTournaments = tournaments.filter((t) => t.status === 'active').length;
    return {
      totalTeams: teams.length,
      playedMatches: finished.length,
      liveMatches: live.length,
      totalGoals,
      activeTournaments,
    };
  }, [teams, matches, tournaments]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = teams.map((team) => ({
      team,
      stats: computeTeamAggregateStats(team.id, matches),
    }));
    const filtered = q
      ? list.filter(
          ({ team }) =>
            team.name.toLowerCase().includes(q) ||
            team.city.toLowerCase().includes(q) ||
            team.coach.toLowerCase().includes(q) ||
            team.shortName.toLowerCase().includes(q)
        )
      : list;

    return filtered.sort((a, b) => {
      if (b.stats.won !== a.stats.won) return b.stats.won - a.stats.won;
      if (b.stats.goalDifference !== a.stats.goalDifference) {
        return b.stats.goalDifference - a.stats.goalDifference;
      }
      return a.team.name.localeCompare(b.team.name);
    });
  }, [teams, matches, search]);

  return (
    <div className="space-y-8">
      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-xl bg-[#0F1419] min-h-[220px] md:min-h-[260px] flex items-end">
        {!heroError ? (
          <img
            src={HERO_IMAGE}
            alt="Cancha principal del torneo TDP al amanecer"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B6B4F] via-[#0E3F31] to-[#0F1419]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F1419]/90 via-[#0F1419]/45 to-[#0F1419]/15" />

        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <p className="text-xs sm:text-sm font-medium text-white/80 tracking-wide">
              Temporada 2026 · Resultados y posiciones en vivo
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-white leading-[0.98]">
              Torneo TDP
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              Explorá el perfil de cada equipo, revisá el historial de partidos y seguí en tiempo
              real las tablas de posiciones y llaves de eliminación.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onGoToSection('torneos')}
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver grupos y cruces
            </button>
            <button
              type="button"
              onClick={() => onGoToSection('partidos')}
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-white/25"
            >
              Ver partidos
            </button>
          </div>
        </div>
      </section>

      {/* Prominent Live Results Banner (auto-visible when any match is live) */}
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

      {/* Full-width 4-column Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EA] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EA]">
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#525C66]">Equipos registrados</div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#0F1419] tabular-nums leading-none">
            {summary.totalTeams}
          </div>
        </div>
        <div className="p-5 sm:p-6 border-l border-[#E2E6EA] lg:border-l-0">
          <div className="text-xs font-medium text-[#525C66]">Torneos activos</div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#0F1419] tabular-nums leading-none">
            {summary.activeTournaments}
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#525C66]">Partidos finalizados</div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-4xl font-bold text-[#0F1419] tabular-nums leading-none">
              {summary.playedMatches}
            </span>
            {summary.liveMatches > 0 && (
              <span className="text-xs font-medium text-[#B45309]">
                {summary.liveMatches} en vivo
              </span>
            )}
          </div>
        </div>
        <div className="p-5 sm:p-6 border-l border-[#E2E6EA] lg:border-l-0">
          <div className="text-xs font-medium text-[#525C66]">Goles anotados</div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#0F1419] tabular-nums leading-none">
            {summary.totalGoals}
          </div>
        </div>
      </section>

      {/* Section Header + Search + Admin Action */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E6EA] pb-4">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F1419]">
              Equipos participantes
            </h2>
            <p className="text-sm text-[#525C66] mt-0.5">
              Tocá cualquier equipo para abrir su perfil, plantel e historial de partidos.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#7B8794] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar equipo o ciudad..."
                className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-white border border-[#E2E6EA] rounded-lg text-sm text-[#0F1419] placeholder:text-[#7B8794] focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-[#0B6B4F]/15"
              />
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={onCreateTeam}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo equipo</span>
              </button>
            )}
          </div>
        </div>

        {/* Teams Grid */}
        {filteredTeams.length === 0 ? (
          <div className="bg-white border border-[#E2E6EA] rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-medium text-[#0F1419]">
              {search.trim()
                ? 'No se encontraron equipos con ese filtro.'
                : 'Todavía no hay equipos cargados.'}
            </p>
            <p className="text-sm text-[#525C66]">
              {search.trim()
                ? 'Probá con otro nombre o limpiá la búsqueda.'
                : 'Iniciá sesión como administrador para registrar los primeros equipos del TDP.'}
            </p>
            {isAdmin && !search.trim() && (
              <button
                type="button"
                onClick={onCreateTeam}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar primer equipo</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredTeams.map(({ team, stats }) => (
              <button
                key={team.id}
                type="button"
                onClick={() => onSelectTeam(team.id)}
                className="group text-left bg-white border border-[#E2E6EA] hover:border-[#0B6B4F]/50 rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B4F]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <TeamCrest team={team} size="md" />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#0F1419] group-hover:text-[#0B6B4F] transition-colors truncate">
                        {team.name}
                      </h3>
                      <p className="text-xs text-[#525C66] truncate">
                        {team.city || 'Sede TDP'}
                        {team.founded ? ` · ${team.founded}` : ''}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9AA5B1] group-hover:text-[#0B6B4F] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
                </div>

                {/* Clean hairline-divided stats row */}
                <div className="grid grid-cols-3 pt-4 border-t border-[#E2E6EA] text-left">
                  <div>
                    <div className="text-[11px] text-[#525C66]">PJ</div>
                    <div className="font-mono-num text-sm font-semibold text-[#0F1419]">
                      {stats.played}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#525C66]">G / E / P</div>
                    <div className="font-mono-num text-sm font-semibold text-[#0F1419]">
                      {stats.won}/{stats.drawn}/{stats.lost}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#525C66]">DG</div>
                    <div
                      className={`font-mono-num text-sm font-semibold ${
                        stats.goalDifference > 0
                          ? 'text-[#0B6B4F]'
                          : stats.goalDifference < 0
                            ? 'text-[#B91C1C]'
                            : 'text-[#0F1419]'
                      }`}
                    >
                      {stats.goalDifference > 0 ? `+${stats.goalDifference}` : stats.goalDifference}
                    </div>
                  </div>
                </div>

                {/* Recent form text (zero static pills) */}
                <div className="flex items-center justify-between text-xs text-[#525C66]">
                  <span className="truncate">
                    {team.players.length}{' '}
                    {team.players.length === 1 ? 'jugador' : 'jugadores'}
                  </span>
                  <div className="flex items-center gap-1.5 font-mono-num font-semibold">
                    {stats.form.length === 0 ? (
                      <span className="font-sans font-normal text-[#7B8794]">Sin partidos</span>
                    ) : (
                      stats.form.map((res, idx) => (
                        <span
                          key={idx}
                          title={
                            res === 'G' ? 'Victoria' : res === 'E' ? 'Empate' : 'Derrota'
                          }
                          className={
                            res === 'G'
                              ? 'text-[#0B6B4F]'
                              : res === 'E'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {res}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
