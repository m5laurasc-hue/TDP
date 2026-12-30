import { useMemo, useState } from 'react';
import { CalendarPlus, GitBranch, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Match, MatchStage, Team, Tournament } from '../types.ts';
import {
  computeGroupStandings,
  FORMAT_LABELS,
  formatShortDate,
  getMatchWinnerId,
  MATCH_STATUS_LABELS,
  STAGE_LABELS,
  TOURNAMENT_STATUS_LABELS,
} from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';

const TROPHY_IMAGE = '/src/assets/images/tdp_trophy_editorial_1798660521640.jpg';

interface GroupsBracketSectionProps {
  tournaments: Tournament[];
  teams: Team[];
  matches: Match[];
  selectedTournamentId: string | null;
  isAdmin: boolean;
  onSelectTournament: (id: string) => void;
  onCreateTournament: () => void;
  onEditTournament: (tournament: Tournament) => void;
  onDeleteTournament: (tournament: Tournament) => void;
  onGenerateGroupFixtures: (tournament: Tournament, replace: boolean) => void;
  onGenerateKnockoutBracket: (tournament: Tournament, fromGroups: boolean) => void;
  onSelectMatch: (match: Match) => void;
  onSelectTeam: (teamId: string) => void;
}

const KNOCKOUT_STAGES: MatchStage[] = ['round_of_16', 'quarter', 'semi', 'final'];

export function GroupsBracketSection({
  tournaments,
  teams,
  matches,
  selectedTournamentId,
  isAdmin,
  onSelectTournament,
  onCreateTournament,
  onEditTournament,
  onDeleteTournament,
  onGenerateGroupFixtures,
  onGenerateKnockoutBracket,
  onSelectMatch,
  onSelectTeam,
}: GroupsBracketSectionProps) {
  const [bannerError, setBannerError] = useState(false);

  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const activeTournament = useMemo(() => {
    if (tournaments.length === 0) return null;
    return tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0];
  }, [tournaments, selectedTournamentId]);

  const tournamentMatches = useMemo(() => {
    if (!activeTournament) return [];
    return matches.filter((m) => m.tournamentId === activeTournament.id);
  }, [matches, activeTournament]);

  const knockoutColumns = useMemo(() => {
    const cols: Array<{ stage: MatchStage; matches: Match[] }> = [];
    for (const stage of KNOCKOUT_STAGES) {
      const list = tournamentMatches
        .filter((m) => m.stage === stage)
        .sort((a, b) => (a.bracketSlot ?? 0) - (b.bracketSlot ?? 0));
      if (list.length > 0) {
        cols.push({ stage, matches: list });
      }
    }
    return cols;
  }, [tournamentMatches]);

  const hasGroupMatches = tournamentMatches.some((m) => m.stage === 'group');
  const hasKnockoutMatches = knockoutColumns.length > 0;

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <section className="relative overflow-hidden rounded-xl bg-[#0F1419] min-h-[160px] flex items-end">
        {!bannerError ? (
          <img
            src={TROPHY_IMAGE}
            alt="Trofeo del campeonato TDP"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F1419] via-[#1C262B] to-[#0B6B4F]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F1419]/90 via-[#0F1419]/55 to-[#0F1419]/15" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-xs font-medium text-white/80">
              Tablas en tiempo real y llaves eliminatorias
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
              Grupos y Cruces
            </h1>
            <p className="text-sm text-white/85">
              Creá torneos por grupos, eliminación directa o formato mixto con actualización instantánea.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onCreateTournament}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo torneo</span>
            </button>
          )}
        </div>
      </section>

      {tournaments.length === 0 ? (
        <div className="bg-white border border-[#E2E6EA] rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-medium text-[#0F1419]">
            Todavía no hay torneos creados.
          </p>
          <p className="text-sm text-[#525C66]">
            Como administrador podés crear torneos por grupos, por cruces o combinados.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={onCreateTournament}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear primer torneo</span>
            </button>
          )}
        </div>
      ) : activeTournament ? (
        <>
          {/* Tournament Selector Tabs */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E6EA] pb-4">
            <div className="flex items-center gap-2 overflow-x-auto clean-scroll pb-1 md:pb-0">
              {tournaments.map((tr) => {
                const active = tr.id === activeTournament.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onSelectTournament(tr.id)}
                    className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-[#0F1419] text-white border-[#0F1419]'
                        : 'bg-white text-[#525C66] border-[#E2E6EA] hover:text-[#0F1419] hover:border-[#CBD2D9]'
                    }`}
                  >
                    {tr.name}
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditTournament(activeTournament)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] text-sm font-medium text-[#0F1419] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Configurar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTournament(activeTournament)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#B91C1C] text-sm font-medium text-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              </div>
            )}
          </div>

          {/* Tournament Overview Line */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#525C66]">
                {activeTournament.season} · {FORMAT_LABELS[activeTournament.format]} ·{' '}
                <span className="text-[#0B6B4F] font-semibold">
                  {TOURNAMENT_STATUS_LABELS[activeTournament.status]}
                </span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0F1419] leading-tight">
                {activeTournament.name}
              </h2>
              {activeTournament.description && (
                <p className="text-sm text-[#525C66] max-w-2xl leading-relaxed">
                  {activeTournament.description}
                </p>
              )}
            </div>

            {activeTournament.format !== 'knockout' && (
              <div className="text-xs text-[#525C66] font-mono-num shrink-0">
                Victoria {activeTournament.winPoints} pts · Empate {activeTournament.drawPoints} pt ·
                Derrota {activeTournament.lossPoints} pts
              </div>
            )}
          </div>

          {/* GROUP STAGE & REAL-TIME STANDINGS */}
          {activeTournament.format !== 'knockout' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1419]">
                  Tablas de posiciones
                </h3>
                {isAdmin && activeTournament.groups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onGenerateGroupFixtures(activeTournament, hasGroupMatches)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] text-xs sm:text-sm font-medium text-[#0F1419] transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#0B6B4F]" />
                    <span>
                      {hasGroupMatches
                        ? 'Regenerar fixture de grupos'
                        : 'Generar fixture de grupos'}
                    </span>
                  </button>
                )}
              </div>

              {activeTournament.groups.length === 0 ? (
                <div className="bg-white border border-[#E2E6EA] rounded-xl p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-[#0F1419]">
                    Este torneo aún no tiene grupos armados.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onEditTournament(activeTournament)}
                      className="text-sm font-medium text-[#0B6B4F] hover:underline cursor-pointer"
                    >
                      Editar torneo para agregar grupos y equipos
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {activeTournament.groups.map((group) => {
                    const rows = computeGroupStandings(
                      activeTournament,
                      group.teamIds,
                      matches,
                      group.id
                    );
                    const groupFixtures = tournamentMatches
                      .filter((m) => m.stage === 'group' && m.groupId === group.id)
                      .sort((a, b) => a.round - b.round || a.date.localeCompare(b.date));

                    return (
                      <div
                        key={group.id}
                        className="bg-white border border-[#E2E6EA] rounded-xl overflow-hidden flex flex-col"
                      >
                        <div className="px-5 py-4 border-b border-[#E2E6EA] flex items-center justify-between">
                          <h4 className="font-display text-2xl font-bold text-[#0F1419]">
                            {group.name}
                          </h4>
                          {activeTournament.format === 'hybrid' && (
                            <span className="text-xs text-[#525C66]">
                              Clasifican los {activeTournament.qualifyPerGroup} primeros
                            </span>
                          )}
                        </div>

                        {/* Standings Table */}
                        <div className="overflow-x-auto clean-scroll">
                          <table className="w-full text-left border-collapse min-w-[460px]">
                            <thead>
                              <tr className="border-b border-[#E2E6EA] bg-[#F9FAFB] text-[11px] font-semibold text-[#525C66]">
                                <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                                <th className="py-2.5 px-2">Equipo</th>
                                <th className="py-2.5 px-2 text-right">PJ</th>
                                <th className="py-2.5 px-2 text-right">PG</th>
                                <th className="py-2.5 px-2 text-right">PE</th>
                                <th className="py-2.5 px-2 text-right">PP</th>
                                <th className="py-2.5 px-2 text-right">GF</th>
                                <th className="py-2.5 px-2 text-right">GC</th>
                                <th className="py-2.5 px-2 text-right">DG</th>
                                <th className="py-2.5 pl-2 pr-4 text-right text-[#0F1419]">Pts</th>
                                <th className="py-2.5 pr-5 text-right hidden sm:table-cell">Racha</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E6EA] text-sm">
                              {rows.length === 0 ? (
                                <tr>
                                  <td colSpan={11} className="py-6 text-center text-sm text-[#525C66]">
                                    Sin equipos asignados a este grupo.
                                  </td>
                                </tr>
                              ) : (
                                rows.map((row, idx) => {
                                  const team = teamById.get(row.teamId);
                                  const isQualified =
                                    activeTournament.format === 'hybrid' &&
                                    idx < activeTournament.qualifyPerGroup;
                                  return (
                                    <tr
                                      key={row.teamId}
                                      className={`h-11 hover:bg-[#F6F7F8] transition-colors ${
                                        isQualified ? 'bg-[#EAF4F0]/35' : ''
                                      }`}
                                    >
                                      <td
                                        className={`py-2 pl-5 pr-2 font-mono-num text-xs font-semibold ${
                                          isQualified ? 'text-[#0B6B4F]' : 'text-[#525C66]'
                                        }`}
                                      >
                                        {idx + 1}
                                      </td>
                                      <td className="py-2 px-2">
                                        <button
                                          type="button"
                                          onClick={() => onSelectTeam(row.teamId)}
                                          className="flex items-center gap-2.5 text-left font-medium text-[#0F1419] hover:text-[#0B6B4F] transition-colors cursor-pointer"
                                        >
                                          <TeamCrest team={team} size="xs" />
                                          <span className="truncate max-w-[160px]">
                                            {team?.name || 'Equipo'}
                                          </span>
                                        </button>
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.played}
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.won}
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.drawn}
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.lost}
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.goalsFor}
                                      </td>
                                      <td className="py-2 px-2 text-right font-mono-num text-[#3E4C59]">
                                        {row.goalsAgainst}
                                      </td>
                                      <td
                                        className={`py-2 px-2 text-right font-mono-num font-medium ${
                                          row.goalDifference > 0
                                            ? 'text-[#0B6B4F]'
                                            : row.goalDifference < 0
                                              ? 'text-[#B91C1C]'
                                              : 'text-[#525C66]'
                                        }`}
                                      >
                                        {row.goalDifference > 0
                                          ? `+${row.goalDifference}`
                                          : row.goalDifference}
                                      </td>
                                      <td className="py-2 pl-2 pr-4 text-right font-mono-num font-bold text-[#0F1419]">
                                        {row.points}
                                      </td>
                                      <td className="py-2 pr-5 text-right hidden sm:table-cell">
                                        <div className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold">
                                          {row.form.map((f, fIdx) => (
                                            <span
                                              key={fIdx}
                                              className={
                                                f === 'G'
                                                  ? 'text-[#0B6B4F]'
                                                  : f === 'E'
                                                    ? 'text-[#B45309]'
                                                    : 'text-[#B91C1C]'
                                              }
                                            >
                                              {f}
                                            </span>
                                          ))}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Group Fixtures Strip */}
                        {groupFixtures.length > 0 && (
                          <div className="border-t border-[#E2E6EA] bg-[#F9FAFB]/70 divide-y divide-[#E2E6EA]">
                            {groupFixtures.map((m) => {
                              const home = m.homeTeamId ? teamById.get(m.homeTeamId) : undefined;
                              const away = m.awayTeamId ? teamById.get(m.awayTeamId) : undefined;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => onSelectMatch(m)}
                                  className="w-full px-5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-white transition-colors cursor-pointer text-left"
                                >
                                  <span className="font-mono-num text-[#7B8794] w-14 shrink-0">
                                    F{m.round} · {formatShortDate(m.date)}
                                  </span>
                                  <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-w-0">
                                    <span className="text-right font-medium text-[#0F1419] truncate">
                                      {home?.shortName || home?.name || 'TBD'}
                                    </span>
                                    <span className="font-mono-num font-bold text-[#0F1419] min-w-[42px] text-center">
                                      {m.status === 'scheduled'
                                        ? m.time || 'vs'
                                        : `${m.homeScore ?? 0}–${m.awayScore ?? 0}`}
                                    </span>
                                    <span className="text-left font-medium text-[#0F1419] truncate">
                                      {away?.shortName || away?.name || 'TBD'}
                                    </span>
                                  </div>
                                  <span
                                    className={`w-16 text-right shrink-0 font-medium ${
                                      m.status === 'live'
                                        ? 'text-[#B45309]'
                                        : m.status === 'finished'
                                          ? 'text-[#0B6B4F]'
                                          : 'text-[#7B8794]'
                                    }`}
                                  >
                                    {m.status === 'live'
                                      ? 'En vivo'
                                      : m.status === 'finished'
                                        ? 'Final'
                                        : 'Pend.'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* KNOCKOUT BRACKET / CRUCES */}
          {(activeTournament.format === 'knockout' || activeTournament.format === 'hybrid') && (
            <section className="space-y-6 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1419]">
                    Cruces eliminatorios
                  </h3>
                  <p className="text-xs sm:text-sm text-[#525C66]">
                    Al finalizar un partido con ganador (o penales), el equipo avanza automáticamente a la siguiente llave.
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeTournament.format === 'hybrid' && activeTournament.groups.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onGenerateKnockoutBracket(activeTournament, true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                      >
                        <GitBranch className="w-4 h-4" />
                        <span>Generar cruces desde grupos</span>
                      </button>
                    )}
                    {activeTournament.format === 'knockout' && (
                      <button
                        type="button"
                        onClick={() => onGenerateKnockoutBracket(activeTournament, false)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] text-xs sm:text-sm font-medium text-[#0F1419] transition-colors cursor-pointer"
                      >
                        <GitBranch className="w-4 h-4 text-[#0B6B4F]" />
                        <span>{hasKnockoutMatches ? 'Regenerar llave' : 'Generar llave'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {knockoutColumns.length === 0 ? (
                <div className="bg-white border border-[#E2E6EA] rounded-xl p-10 text-center space-y-2">
                  <p className="text-base font-medium text-[#0F1419]">
                    La llave de cruces todavía no fue generada.
                  </p>
                  <p className="text-sm text-[#525C66]">
                    {activeTournament.format === 'hybrid'
                      ? 'Cuando quieras pasar a la etapa final, generá los cruces automáticamente usando los mejores de cada grupo.'
                      : 'Iniciá sesión como administrador para generar la llave con los equipos del torneo.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto clean-scroll pb-4">
                  <div className="flex items-stretch gap-8 min-w-max">
                    {knockoutColumns.map((col, colIdx) => {
                      const isLast = colIdx === knockoutColumns.length - 1;
                      return (
                        <div key={col.stage} className="flex flex-col w-[268px] shrink-0">
                          <div className="text-xs font-semibold text-[#525C66] pb-3 mb-4 border-b border-[#E2E6EA] flex items-center justify-between">
                            <span>{STAGE_LABELS[col.stage]}</span>
                            <span className="font-mono-num text-[#7B8794]">
                              {col.matches.length}
                            </span>
                          </div>

                          <div className="flex-1 flex flex-col justify-around gap-5">
                            {col.matches.map((match) => {
                              const home = match.homeTeamId
                                ? teamById.get(match.homeTeamId)
                                : undefined;
                              const away = match.awayTeamId
                                ? teamById.get(match.awayTeamId)
                                : undefined;
                              const winnerId = getMatchWinnerId(match);
                              const hasScore =
                                match.status !== 'scheduled' &&
                                match.homeScore !== null &&
                                match.awayScore !== null;
                              const hasPens =
                                match.homePenalties !== null && match.awayPenalties !== null;

                              return (
                                <div key={match.id} className="relative flex items-center">
                                  <button
                                    type="button"
                                    onClick={() => onSelectMatch(match)}
                                    className="w-full text-left bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] rounded-xl overflow-hidden transition-colors cursor-pointer"
                                  >
                                    <div className="px-3.5 py-2 bg-[#F9FAFB] border-b border-[#E2E6EA] flex items-center justify-between text-[11px] text-[#525C66]">
                                      <span className="font-mono-num">
                                        {formatShortDate(match.date)}
                                        {match.time ? ` · ${match.time}` : ''}
                                      </span>
                                      <span
                                        className={`font-semibold ${
                                          match.status === 'live'
                                            ? 'text-[#B45309]'
                                            : match.status === 'finished'
                                              ? 'text-[#0B6B4F]'
                                              : 'text-[#7B8794]'
                                        }`}
                                      >
                                        {MATCH_STATUS_LABELS[match.status]}
                                      </span>
                                    </div>

                                    {/* Home row */}
                                    <div
                                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#E2E6EA] ${
                                        winnerId && winnerId === match.homeTeamId
                                          ? 'bg-[#EAF4F0]/50'
                                          : ''
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <TeamCrest team={home} size="xs" />
                                        <span
                                          className={`text-sm truncate ${
                                            winnerId === match.homeTeamId
                                              ? 'font-bold text-[#0F1419]'
                                              : home
                                                ? 'font-medium text-[#3E4C59]'
                                                : 'text-[#7B8794]'
                                          }`}
                                        >
                                          {home?.name || 'Por definir'}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                                        <span
                                          className={`text-sm ${
                                            winnerId === match.homeTeamId
                                              ? 'font-bold text-[#0B6B4F]'
                                              : 'font-semibold text-[#0F1419]'
                                          }`}
                                        >
                                          {hasScore ? match.homeScore : '–'}
                                        </span>
                                        {hasPens && (
                                          <span className="text-[11px] text-[#525C66]">
                                            ({match.homePenalties})
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Away row */}
                                    <div
                                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                                        winnerId && winnerId === match.awayTeamId
                                          ? 'bg-[#EAF4F0]/50'
                                          : ''
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <TeamCrest team={away} size="xs" />
                                        <span
                                          className={`text-sm truncate ${
                                            winnerId === match.awayTeamId
                                              ? 'font-bold text-[#0F1419]'
                                              : away
                                                ? 'font-medium text-[#3E4C59]'
                                                : 'text-[#7B8794]'
                                          }`}
                                        >
                                          {away?.name || 'Por definir'}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                                        <span
                                          className={`text-sm ${
                                            winnerId === match.awayTeamId
                                              ? 'font-bold text-[#0B6B4F]'
                                              : 'font-semibold text-[#0F1419]'
                                          }`}
                                        >
                                          {hasScore ? match.awayScore : '–'}
                                        </span>
                                        {hasPens && (
                                          <span className="text-[11px] text-[#525C66]">
                                            ({match.awayPenalties})
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {match.notes && (
                                      <div className="px-3.5 py-1.5 bg-[#EAF4F0]/45 border-t border-[#E2E6EA] text-[11px] font-medium text-[#0B6B4F] truncate">
                                        {match.notes}
                                      </div>
                                    )}
                                  </button>

                                  {/* Subtle horizontal bracket connector line */}
                                  {!isLast && (
                                    <span
                                      aria-hidden="true"
                                      className="hidden sm:block absolute -right-8 top-1/2 w-8 h-px bg-[#CBD2D9]"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
