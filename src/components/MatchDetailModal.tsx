import { Calendar, MapPin, Pencil, Trash2, X } from 'lucide-react';
import type { Match, Team, Tournament } from '../types.ts';
import {
  formatLongDate,
  MATCH_STATUS_LABELS,
  STAGE_LABELS,
} from '../lib/standings.ts';
import { TeamCrest } from './TeamCrest.tsx';

interface MatchDetailModalProps {
  match: Match;
  teams: Team[];
  tournaments: Tournament[];
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (match: Match) => void;
  onDelete: (match: Match) => void;
  onSelectTeam: (teamId: string) => void;
}

const EVENT_LABELS = {
  goal: 'Gol',
  yellow: 'Amarilla',
  red: 'Roja',
  note: 'Nota',
} as const;

export function MatchDetailModal({
  match,
  teams,
  tournaments,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
  onSelectTeam,
}: MatchDetailModalProps) {
  const home = match.homeTeamId ? teams.find((t) => t.id === match.homeTeamId) : undefined;
  const away = match.awayTeamId ? teams.find((t) => t.id === match.awayTeamId) : undefined;
  const tournament = tournaments.find((t) => t.id === match.tournamentId);
  const groupName =
    match.groupId && tournament
      ? tournament.groups.find((g) => g.id === match.groupId)?.name
      : null;

  const hasScore =
    match.status !== 'scheduled' && match.homeScore !== null && match.awayScore !== null;
  const hasPens = match.homePenalties !== null && match.awayPenalties !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Detalle del partido"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-[#E2E6EA] overflow-hidden shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E6EA] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#525C66] truncate">
              {tournament?.name || 'Torneo TDP'} · {STAGE_LABELS[match.stage]}
              {groupName ? ` (${groupName})` : ''}
            </div>
            <div
              className={`text-xs font-semibold mt-0.5 ${
                match.status === 'live'
                  ? 'text-[#B45309]'
                  : match.status === 'finished'
                    ? 'text-[#0B6B4F]'
                    : 'text-[#525C66]'
              }`}
            >
              {MATCH_STATUS_LABELS[match.status]}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-6">
          {/* Big Scoreboard */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-2">
            <button
              type="button"
              disabled={!home}
              onClick={() => home && onSelectTeam(home.id)}
              className={`flex flex-col items-center gap-2.5 text-center ${
                home ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
              }`}
            >
              <TeamCrest team={home} size="lg" />
              <span className="text-sm sm:text-base font-semibold text-[#0F1419] leading-tight">
                {home?.name || 'Por definir'}
              </span>
            </button>

            <div className="flex flex-col items-center min-w-[96px]">
              {hasScore ? (
                <div className="font-display text-5xl font-extrabold text-[#0F1419] tabular-nums leading-none tracking-tight">
                  {match.homeScore} – {match.awayScore}
                </div>
              ) : (
                <div className="font-display text-3xl font-bold text-[#7B8794]">vs</div>
              )}
              {hasPens && (
                <div className="font-mono-num text-xs text-[#525C66] mt-1.5">
                  Penales: {match.homePenalties} – {match.awayPenalties}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!away}
              onClick={() => away && onSelectTeam(away.id)}
              className={`flex flex-col items-center gap-2.5 text-center ${
                away ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
              }`}
            >
              <TeamCrest team={away} size="lg" />
              <span className="text-sm sm:text-base font-semibold text-[#0F1419] leading-tight">
                {away?.name || 'Por definir'}
              </span>
            </button>
          </div>

          {/* Match Metadata */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-3 border-y border-[#E2E6EA] text-xs sm:text-sm text-[#525C66]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>
                {formatLongDate(match.date)}
                {match.time ? ` · ${match.time}` : ''}
              </span>
            </span>
            {match.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                <span>{match.venue}</span>
              </span>
            )}
          </div>

          {/* Events Timeline */}
          <div className="space-y-3">
            <h3 className="font-display text-xl font-bold text-[#0F1419]">
              Eventos del partido
            </h3>
            {match.events.length === 0 ? (
              <p className="text-sm text-[#525C66]">
                No hay goles ni incidencias registradas para este partido.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E6EA] border-t border-[#E2E6EA]">
                {[...match.events]
                  .sort((a, b) => a.minute - b.minute)
                  .map((ev) => {
                    const evTeam = teams.find((t) => t.id === ev.teamId);
                    const evColor =
                      ev.type === 'goal'
                        ? 'text-[#0B6B4F]'
                        : ev.type === 'yellow'
                          ? 'text-[#B45309]'
                          : ev.type === 'red'
                            ? 'text-[#B91C1C]'
                            : 'text-[#525C66]';
                    return (
                      <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono-num text-xs font-semibold text-[#525C66] w-9 shrink-0">
                            {ev.minute}'
                          </span>
                          <span className={`text-xs font-semibold w-16 shrink-0 ${evColor}`}>
                            {EVENT_LABELS[ev.type]}
                          </span>
                          <span className="font-medium text-[#0F1419] truncate">
                            {ev.playerName}
                          </span>
                        </div>
                        <span className="text-xs text-[#525C66] shrink-0">
                          {evTeam?.shortName || ''}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {match.notes && (
            <div className="pt-2 space-y-1">
              <div className="text-xs font-semibold text-[#525C66]">Observaciones</div>
              <p className="text-sm text-[#3E4C59] leading-relaxed">{match.notes}</p>
            </div>
          )}
        </div>

        {isAdmin && (
          <div className="px-6 py-4 bg-[#F6F7F8] border-t border-[#E2E6EA] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onDelete(match)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(match)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Editar resultado y eventos</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
