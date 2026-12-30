import { useState, type FormEvent } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import type {
  Group,
  Match,
  MatchEvent,
  MatchEventType,
  MatchStage,
  MatchStatus,
  Player,
  Team,
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from '../types.ts';
import { STAGE_LABELS } from '../lib/standings.ts';

const TEAM_COLOR_PRESETS = [
  { color: '#0B6B4F', secondary: '#D9EFE7', label: 'Verde Estadio' },
  { color: '#1D4ED8', secondary: '#DBEAFE', label: 'Azul' },
  { color: '#991B1B', secondary: '#FEE2E2', label: 'Rojo' },
  { color: '#B45309', secondary: '#FEF3C7', label: 'Ámbar' },
  { color: '#334155', secondary: '#E2E8F0', label: 'Pizarra' },
  { color: '#4338CA', secondary: '#E0E7FF', label: 'Índigo' },
  { color: '#0F766E', secondary: '#CCFBF1', label: 'Turquesa' },
  { color: '#7C2D12', secondary: '#FFEDD5', label: 'Bronce' },
];

// ---------- Team Create / Edit Modal ----------

interface TeamFormModalProps {
  initialTeam: Team | null;
  onClose: () => void;
  onSave: (payload: Omit<Team, 'id'>) => Promise<void>;
}

export function TeamFormModal({ initialTeam, onClose, onSave }: TeamFormModalProps) {
  const [name, setName] = useState(initialTeam?.name ?? '');
  const [shortName, setShortName] = useState(initialTeam?.shortName ?? '');
  const [color, setColor] = useState(initialTeam?.color ?? '#0B6B4F');
  const [secondaryColor, setSecondaryColor] = useState(initialTeam?.secondaryColor ?? '#D9EFE7');
  const [city, setCity] = useState(initialTeam?.city ?? '');
  const [stadium, setStadium] = useState(initialTeam?.stadium ?? '');
  const [coach, setCoach] = useState(initialTeam?.coach ?? '');
  const [founded, setFounded] = useState(initialTeam?.founded ?? '');
  const [description, setDescription] = useState(initialTeam?.description ?? '');
  const [players, setPlayers] = useState<Player[]>(initialTeam?.players ?? []);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerNumber, setNewPlayerNumber] = useState('');
  const [newPlayerPos, setNewPlayerPos] = useState<Player['position']>('Jugador');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function addPlayer() {
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;
    setPlayers((prev) => [
      ...prev,
      {
        id: `pl_tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        number: Number(newPlayerNumber) || prev.length + 1,
        position: newPlayerPos,
      },
    ]);
    setNewPlayerName('');
    setNewPlayerNumber('');
  }

  function removePlayer(id: string) {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('El nombre del equipo es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        shortName: shortName.trim().toUpperCase(),
        color,
        secondaryColor,
        city: city.trim(),
        stadium: stadium.trim(),
        coach: coach.trim(),
        founded: founded.trim(),
        description: description.trim(),
        players,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el equipo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-2xl bg-white sm:rounded-2xl border border-[#E2E6EA] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E6EA] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#0F1419]">
            {initialTeam ? 'Editar equipo' : 'Nuevo equipo'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Nombre *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Atlético Norte"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Sigla (3 letras)</label>
              <input
                type="text"
                maxLength={4}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                placeholder="ANO"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num uppercase focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#3E4C59]">Color del escudo</label>
            <div className="flex flex-wrap items-center gap-2">
              {TEAM_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  title={preset.label}
                  onClick={() => {
                    setColor(preset.color);
                    setSecondaryColor(preset.secondary);
                  }}
                  className={`w-8 h-8 rounded-lg cursor-pointer transition-transform ${
                    color === preset.color
                      ? 'ring-2 ring-offset-2 ring-[#0F1419] scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset.color }}
                />
              ))}
              <input
                type="color"
                aria-label="Color personalizado"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-8 h-8 rounded border border-[#E2E6EA] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Ciudad / Zona</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej. Córdoba"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Cancha / Sede</label>
              <input
                type="text"
                value={stadium}
                onChange={(e) => setStadium(e.target.value)}
                placeholder="Ej. Cancha Central 1"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Director Técnico</label>
              <input
                type="text"
                value={coach}
                onChange={(e) => setCoach(e.target.value)}
                placeholder="Nombre del DT"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Año de fundación</label>
              <input
                type="text"
                value={founded}
                onChange={(e) => setFounded(e.target.value)}
                placeholder="Ej. 2019"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3E4C59]">Descripción</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve presentación del equipo..."
              className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
            />
          </div>

          {/* Roster builder */}
          <div className="pt-3 border-t border-[#E2E6EA] space-y-3">
            <h3 className="text-sm font-semibold text-[#0F1419]">Plantel / Jugadores</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={0}
                max={99}
                value={newPlayerNumber}
                onChange={(e) => setNewPlayerNumber(e.target.value)}
                placeholder="#"
                className="w-full sm:w-16 px-2.5 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
              />
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Nombre del jugador"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPlayer();
                  }
                }}
                className="flex-1 px-3 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              />
              <select
                value={newPlayerPos}
                onChange={(e) => setNewPlayerPos(e.target.value as Player['position'])}
                className="px-2.5 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              >
                <option value="Arquero">Arquero</option>
                <option value="Defensor">Defensor</option>
                <option value="Mediocampista">Mediocampista</option>
                <option value="Delantero">Delantero</option>
                <option value="Jugador">Jugador</option>
              </select>
              <button
                type="button"
                onClick={addPlayer}
                className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-[#0F1419] hover:bg-[#242D35] text-white text-sm font-medium cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar</span>
              </button>
            </div>

            {players.length > 0 && (
              <div className="divide-y divide-[#E2E6EA] border-t border-[#E2E6EA]">
                {players.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-xs font-semibold text-[#525C66] w-6 text-right">
                        {p.number}
                      </span>
                      <span className="font-medium text-[#0F1419] truncate">{p.name}</span>
                      <span className="text-xs text-[#7B8794]">{p.position}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePlayer(p.id)}
                      aria-label={`Quitar a ${p.name}`}
                      className="p-1.5 text-[#7B8794] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-sm font-medium text-[#B91C1C]">{error}</p>}
        </div>

        <div className="px-6 py-4 bg-[#F6F7F8] border-t border-[#E2E6EA] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#525C66] hover:bg-[#E9ECEF] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Guardando...' : initialTeam ? 'Guardar cambios' : 'Crear equipo'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- Tournament Create / Edit Modal ----------

interface TournamentFormModalProps {
  initialTournament: Tournament | null;
  teams: Team[];
  onClose: () => void;
  onSave: (payload: Omit<Tournament, 'id' | 'createdAt'>) => Promise<void>;
}

export function TournamentFormModal({
  initialTournament,
  teams,
  onClose,
  onSave,
}: TournamentFormModalProps) {
  const [name, setName] = useState(initialTournament?.name ?? '');
  const [season, setSeason] = useState(initialTournament?.season ?? 'Temporada 2026');
  const [format, setFormat] = useState<TournamentFormat>(initialTournament?.format ?? 'groups');
  const [status, setStatus] = useState<TournamentStatus>(initialTournament?.status ?? 'active');
  const [description, setDescription] = useState(initialTournament?.description ?? '');
  const [winPoints, setWinPoints] = useState(initialTournament?.winPoints ?? 3);
  const [drawPoints, setDrawPoints] = useState(initialTournament?.drawPoints ?? 1);
  const [lossPoints, setLossPoints] = useState(initialTournament?.lossPoints ?? 0);
  const [qualifyPerGroup, setQualifyPerGroup] = useState(initialTournament?.qualifyPerGroup ?? 2);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(
    initialTournament?.teamIds ?? teams.map((t) => t.id)
  );
  const [groups, setGroups] = useState<Group[]>(
    initialTournament?.groups?.length
      ? initialTournament.groups
      : [
          { id: 'grp_new_a', name: 'Grupo A', teamIds: [] },
          { id: 'grp_new_b', name: 'Grupo B', teamIds: [] },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function toggleTeamInTournament(teamId: string) {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  }

  function addGroup() {
    const letter = String.fromCharCode(65 + groups.length);
    setGroups((prev) => [
      ...prev,
      {
        id: `grp_${Date.now()}_${prev.length}`,
        name: `Grupo ${letter}`,
        teamIds: [],
      },
    ]);
  }

  function removeGroup(groupId: string) {
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
  }

  function renameGroup(groupId: string, nextName: string) {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, name: nextName } : g)));
  }

  function toggleTeamInGroup(groupId: string, teamId: string) {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id === groupId) {
          const exists = g.teamIds.includes(teamId);
          return {
            ...g,
            teamIds: exists ? g.teamIds.filter((id) => id !== teamId) : [...g.teamIds, teamId],
          };
        }
        // Remove from other groups so each team belongs to one group
        return {
          ...g,
          teamIds: g.teamIds.filter((id) => id !== teamId),
        };
      })
    );
  }

  function autoDistributeGroups() {
    if (groups.length === 0 || teams.length === 0) return;
    const pool = selectedTeamIds.length > 0 ? selectedTeamIds : teams.map((t) => t.id);
    const next = groups.map((g) => ({ ...g, teamIds: [] as string[] }));
    pool.forEach((tid, idx) => {
      next[idx % next.length].teamIds.push(tid);
    });
    setGroups(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('El nombre del torneo es obligatorio.');
      return;
    }

    const finalGroups = format === 'knockout' ? [] : groups;
    const allTeamIds =
      format === 'knockout'
        ? selectedTeamIds
        : Array.from(new Set([...selectedTeamIds, ...finalGroups.flatMap((g) => g.teamIds)]));

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        season: season.trim() || 'Temporada 2026',
        format,
        status,
        description: description.trim(),
        winPoints: Number(winPoints) || 3,
        drawPoints: Number(drawPoints) || 0,
        lossPoints: Number(lossPoints) || 0,
        qualifyPerGroup: Math.max(1, Number(qualifyPerGroup) || 2),
        groups: finalGroups,
        teamIds: allTeamIds,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el torneo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-2xl bg-white sm:rounded-2xl border border-[#E2E6EA] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E6EA] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#0F1419]">
            {initialTournament ? 'Configurar torneo' : 'Nuevo torneo TDP'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Nombre del torneo *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Copa TDP Clausura 2026"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Temporada / Edición</label>
              <input
                type="text"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                placeholder="Temporada 2026"
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Tipo de torneo</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              >
                <option value="groups">Fase de grupos (tabla)</option>
                <option value="knockout">Cruces (eliminación directa)</option>
                <option value="hybrid">Mixto (Grupos + Cruces)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
              >
                <option value="active">En curso</option>
                <option value="upcoming">Próximo</option>
                <option value="finished">Finalizado</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3E4C59]">Descripción</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Reglas breves o formato del torneo..."
              className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
            />
          </div>

          {format !== 'knockout' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E6EA]">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#525C66]">Pts Victoria</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={winPoints}
                  onChange={(e) => setWinPoints(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#525C66]">Pts Empate</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={drawPoints}
                  onChange={(e) => setDrawPoints(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#525C66]">Pts Derrota</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={lossPoints}
                  onChange={(e) => setLossPoints(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                />
              </div>
              {format === 'hybrid' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#525C66]">Clasifican / grupo</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={qualifyPerGroup}
                    onChange={(e) => setQualifyPerGroup(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                  />
                </div>
              )}
            </div>
          )}

          {/* Knockout team picker */}
          {format === 'knockout' && (
            <div className="pt-3 border-t border-[#E2E6EA] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#0F1419]">
                  Equipos participantes ({selectedTeamIds.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedTeamIds(teams.map((t) => t.id))}
                  className="text-xs font-medium text-[#0B6B4F] hover:underline cursor-pointer"
                >
                  Seleccionar todos
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {teams.map((team) => {
                  const checked = selectedTeamIds.includes(team.id);
                  return (
                    <label
                      key={team.id}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#0B6B4F] bg-[#EAF4F0]/50 text-[#0F1419] font-medium'
                          : 'border-[#E2E6EA] bg-white text-[#525C66]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTeamInTournament(team.id)}
                        className="accent-[#0B6B4F]"
                      />
                      <span className="truncate">{team.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Group builder */}
          {format !== 'knockout' && (
            <div className="pt-3 border-t border-[#E2E6EA] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F1419]">Armado de grupos</h3>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={autoDistributeGroups}
                    className="text-xs font-medium text-[#0B6B4F] hover:underline cursor-pointer"
                  >
                    Repartir equipos automáticamente
                  </button>
                  <button
                    type="button"
                    onClick={addGroup}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E2E6EA] text-xs font-medium hover:border-[#0B6B4F] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Grupo</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {groups.map((group) => (
                  <div key={group.id} className="border border-[#E2E6EA] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={group.name}
                        onChange={(e) => renameGroup(group.id, e.target.value)}
                        className="font-semibold text-sm text-[#0F1419] px-2.5 py-1 border border-[#E2E6EA] rounded-md focus:outline-none focus:border-[#0B6B4F]"
                      />
                      <button
                        type="button"
                        onClick={() => removeGroup(group.id)}
                        className="text-xs text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Quitar grupo
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {teams.map((team) => {
                        const checked = group.teamIds.includes(team.id);
                        return (
                          <label
                            key={team.id}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                              checked
                                ? 'border-[#0B6B4F] bg-[#EAF4F0]/50 text-[#0F1419] font-medium'
                                : 'border-[#E2E6EA] text-[#525C66]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTeamInGroup(group.id, team.id)}
                              className="accent-[#0B6B4F]"
                            />
                            <span className="truncate">{team.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-sm font-medium text-[#B91C1C]">{error}</p>}
        </div>

        <div className="px-6 py-4 bg-[#F6F7F8] border-t border-[#E2E6EA] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#525C66] hover:bg-[#E9ECEF] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Guardando...' : initialTournament ? 'Guardar torneo' : 'Crear torneo'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- Match Create / Edit Modal ----------

interface MatchFormModalProps {
  initialMatch: Match | null;
  tournaments: Tournament[];
  teams: Team[];
  defaultTournamentId?: string | null;
  onClose: () => void;
  onSave: (payload: Omit<Match, 'id'>) => Promise<void>;
}

export function MatchFormModal({
  initialMatch,
  tournaments,
  teams,
  defaultTournamentId,
  onClose,
  onSave,
}: MatchFormModalProps) {
  const [tournamentId, setTournamentId] = useState(
    initialMatch?.tournamentId || defaultTournamentId || tournaments[0]?.id || ''
  );
  const selectedTournament = tournaments.find((t) => t.id === tournamentId);

  const [stage, setStage] = useState<MatchStage>(
    initialMatch?.stage || (selectedTournament?.format === 'knockout' ? 'quarter' : 'group')
  );
  const [groupId, setGroupId] = useState<string>(initialMatch?.groupId || '');
  const [round, setRound] = useState<number>(initialMatch?.round ?? 1);
  const [homeTeamId, setHomeTeamId] = useState<string>(initialMatch?.homeTeamId || '');
  const [awayTeamId, setAwayTeamId] = useState<string>(initialMatch?.awayTeamId || '');
  const [status, setStatus] = useState<MatchStatus>(initialMatch?.status ?? 'scheduled');
  const [homeScore, setHomeScore] = useState<number>(initialMatch?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState<number>(initialMatch?.awayScore ?? 0);
  const [usePenalties, setUsePenalties] = useState<boolean>(
    initialMatch?.homePenalties !== null && initialMatch?.homePenalties !== undefined
  );
  const [homePenalties, setHomePenalties] = useState<number>(initialMatch?.homePenalties ?? 0);
  const [awayPenalties, setAwayPenalties] = useState<number>(initialMatch?.awayPenalties ?? 0);
  const [date, setDate] = useState(
    initialMatch?.date || new Date().toISOString().slice(0, 10)
  );
  const [time, setTime] = useState(initialMatch?.time || '18:00');
  const [venue, setVenue] = useState(initialMatch?.venue || 'Cancha Central 1');
  const [notes, setNotes] = useState(initialMatch?.notes || '');
  const [events, setEvents] = useState<MatchEvent[]>(initialMatch?.events ?? []);

  const [evMinute, setEvMinute] = useState('');
  const [evType, setEvType] = useState<MatchEventType>('goal');
  const [evTeamId, setEvTeamId] = useState(initialMatch?.homeTeamId || '');
  const [evPlayer, setEvPlayer] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const homeTeam = teams.find((t) => t.id === homeTeamId);
  const awayTeam = teams.find((t) => t.id === awayTeamId);

  function addEvent() {
    if (!evPlayer.trim()) return;
    const teamToUse = evTeamId || homeTeamId || awayTeamId;
    if (!teamToUse) return;
    setEvents((prev) =>
      [
        ...prev,
        {
          id: `ev_tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          minute: Math.max(0, Math.min(150, Number(evMinute) || 0)),
          teamId: teamToUse,
          playerName: evPlayer.trim(),
          type: evType,
        },
      ].sort((a, b) => a.minute - b.minute)
    );
    setEvMinute('');
    setEvPlayer('');
  }

  function removeEvent(id: string) {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!tournamentId) {
      setError('Seleccioná un torneo.');
      return;
    }
    if (homeTeamId && awayTeamId && homeTeamId === awayTeamId) {
      setError('El equipo local y visitante deben ser distintos.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        tournamentId,
        groupId: stage === 'group' ? groupId || null : null,
        stage,
        round: Number(round) || 1,
        bracketSlot: initialMatch?.bracketSlot ?? null,
        homeTeamId: homeTeamId || null,
        awayTeamId: awayTeamId || null,
        homeScore: status === 'scheduled' ? null : Math.max(0, Number(homeScore) || 0),
        awayScore: status === 'scheduled' ? null : Math.max(0, Number(awayScore) || 0),
        homePenalties: usePenalties ? Math.max(0, Number(homePenalties) || 0) : null,
        awayPenalties: usePenalties ? Math.max(0, Number(awayPenalties) || 0) : null,
        status,
        date,
        time,
        venue: venue.trim(),
        events,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el partido.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full h-full sm:h-auto sm:max-h-[92vh] max-w-2xl bg-white sm:rounded-2xl border border-[#E2E6EA] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E6EA] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#0F1419]">
            {initialMatch ? 'Anotar resultado / editar partido' : 'Nuevo partido'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-5">
          {/* Tournament / Stage / Status */}
          {tournaments.length === 0 && (
            <div className="p-3.5 rounded-lg border border-[#E2E6EA] bg-[#F9FAFB] text-sm text-[#525C66]">
              Primero creá al menos un torneo en la sección <strong className="text-[#0F1419]">Grupos y Cruces</strong> para poder registrar partidos.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Torneo</label>
              <select
                value={tournamentId}
                onChange={(e) => {
                  setTournamentId(e.target.value);
                  setGroupId('');
                }}
                disabled={Boolean(initialMatch) || tournaments.length === 0}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm disabled:bg-[#F6F7F8]"
              >
                {tournaments.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Instancia</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as MatchStage)}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              >
                {Object.entries(STAGE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {stage === 'group' && selectedTournament && selectedTournament.groups.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#3E4C59]">Grupo</label>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm"
                >
                  <option value="">Sin grupo</option>
                  {selectedTournament.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#3E4C59]">Fecha N°</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={round}
                  onChange={(e) => setRound(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                />
              </div>
            </div>
          )}

          {/* Teams */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Equipo local</label>
              <select
                value={homeTeamId}
                onChange={(e) => setHomeTeamId(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              >
                <option value="">Por definir</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Equipo visitante</label>
              <select
                value={awayTeamId}
                onChange={(e) => setAwayTeamId(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              >
                <option value="">Por definir</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Match Status Segmented Control */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#3E4C59]">Estado del partido</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#E9ECEF] rounded-lg">
              {(
                [
                  { id: 'scheduled', label: 'Programado' },
                  { id: 'live', label: 'En vivo' },
                  { id: 'finished', label: 'Finalizado' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatus(opt.id)}
                  className={`py-2 min-h-[38px] rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    status === opt.id
                      ? 'bg-white text-[#0F1419] font-semibold shadow-sm'
                      : 'text-[#525C66] hover:text-[#0F1419]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Big Score Steppers */}
          {status !== 'scheduled' && (
            <div className="p-4 bg-[#F6F7F8] border border-[#E2E6EA] rounded-xl space-y-4">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                <div className="flex flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-[#525C66] truncate max-w-[140px]">
                    {homeTeam?.name || 'Local'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHomeScore((s) => Math.max(0, s - 1))}
                      className="w-9 h-9 rounded-lg border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={homeScore}
                      onChange={(e) => setHomeScore(Math.max(0, Number(e.target.value) || 0))}
                      className="w-14 h-12 text-center font-display text-3xl font-extrabold bg-white border border-[#E2E6EA] rounded-lg tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setHomeScore((s) => s + 1)}
                      className="w-9 h-9 rounded-lg border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <span className="font-display text-2xl font-bold text-[#7B8794]">–</span>

                <div className="flex flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-[#525C66] truncate max-w-[140px]">
                    {awayTeam?.name || 'Visitante'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAwayScore((s) => Math.max(0, s - 1))}
                      className="w-9 h-9 rounded-lg border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={awayScore}
                      onChange={(e) => setAwayScore(Math.max(0, Number(e.target.value) || 0))}
                      className="w-14 h-12 text-center font-display text-3xl font-extrabold bg-white border border-[#E2E6EA] rounded-lg tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setAwayScore((s) => s + 1)}
                      className="w-9 h-9 rounded-lg border border-[#E2E6EA] bg-white hover:bg-[#F1F3F5] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {stage !== 'group' && (
                <div className="pt-3 border-t border-[#E2E6EA] space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3E4C59] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={usePenalties}
                      onChange={(e) => setUsePenalties(e.target.checked)}
                      className="accent-[#0B6B4F]"
                    />
                    <span>Definición por penales</span>
                  </label>
                  {usePenalties && (
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#525C66]">
                          {homeTeam?.shortName || 'LOC'}:
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={homePenalties}
                          onChange={(e) => setHomePenalties(Number(e.target.value) || 0)}
                          className="w-16 px-2 py-1.5 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#525C66]">
                          {awayTeam?.shortName || 'VIS'}:
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={awayPenalties}
                          onChange={(e) => setAwayPenalties(Number(e.target.value) || 0)}
                          className="w-16 px-2 py-1.5 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Date, Time, Venue */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Hora</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3E4C59]">Cancha / Sede</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Events logger */}
          <div className="pt-3 border-t border-[#E2E6EA] space-y-3">
            <h3 className="text-sm font-semibold text-[#0F1419]">Goles e incidencias</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={0}
                max={150}
                value={evMinute}
                onChange={(e) => setEvMinute(e.target.value)}
                placeholder="Min"
                className="w-full sm:w-16 px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm font-mono-num"
              />
              <select
                value={evType}
                onChange={(e) => setEvType(e.target.value as MatchEventType)}
                className="px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm bg-white"
              >
                <option value="goal">Gol</option>
                <option value="yellow">Amarilla</option>
                <option value="red">Roja</option>
                <option value="note">Nota</option>
              </select>
              <select
                value={evTeamId || homeTeamId}
                onChange={(e) => setEvTeamId(e.target.value)}
                className="px-2.5 py-2 border border-[#E2E6EA] rounded-lg text-sm bg-white"
              >
                {homeTeam && <option value={homeTeam.id}>{homeTeam.shortName}</option>}
                {awayTeam && <option value={awayTeam.id}>{awayTeam.shortName}</option>}
              </select>
              <input
                type="text"
                value={evPlayer}
                onChange={(e) => setEvPlayer(e.target.value)}
                placeholder="Jugador"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addEvent();
                  }
                }}
                className="flex-1 px-3 py-2 border border-[#E2E6EA] rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={addEvent}
                className="px-3.5 py-2 rounded-lg bg-[#0F1419] hover:bg-[#242D35] text-white text-sm font-medium cursor-pointer shrink-0"
              >
                Sumar
              </button>
            </div>

            {events.length > 0 && (
              <div className="divide-y divide-[#E2E6EA] border-t border-[#E2E6EA]">
                {events.map((ev) => (
                  <div key={ev.id} className="py-2 flex items-center justify-between text-xs sm:text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-[#525C66] w-8">{ev.minute}'</span>
                      <span className="font-semibold text-[#0B6B4F]">
                        {ev.type === 'goal'
                          ? 'Gol'
                          : ev.type === 'yellow'
                            ? 'Amarilla'
                            : ev.type === 'red'
                              ? 'Roja'
                              : 'Nota'}
                      </span>
                      <span className="truncate text-[#0F1419]">{ev.playerName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEvent(ev.id)}
                      className="p-1 text-[#7B8794] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3E4C59]">Notas del partido</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observaciones opcionales..."
              className="w-full px-3 py-2 border border-[#E2E6EA] rounded-lg text-sm"
            />
          </div>

          {error && <p className="text-sm font-medium text-[#B91C1C]">{error}</p>}
        </div>

        <div className="px-6 py-4 bg-[#F6F7F8] border-t border-[#E2E6EA] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#525C66] hover:bg-[#E9ECEF] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving
              ? 'Grabando...'
              : initialMatch
                ? 'Grabar resultado'
                : 'Crear y grabar partido'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- In-App Confirmation Modal ----------

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmModal({
  title,
  description,
  confirmLabel,
  destructive = true,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const [working, setWorking] = useState(false);

  async function handleConfirm() {
    setWorking(true);
    try {
      await onConfirm();
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E2E6EA] p-6 space-y-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-2xl font-bold text-[#0F1419]">{title}</h3>
        <p className="text-sm text-[#525C66] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={working}
            className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-60 ${
              destructive ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-[#0B6B4F] hover:bg-[#08553E]'
            }`}
          >
            {working ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Knockout Bracket Generator Modal ----------

interface GenerateBracketModalProps {
  tournament: Tournament;
  teams: Team[];
  fromGroups: boolean;
  onCancel: () => void;
  onConfirm: (options: {
    fromGroups: boolean;
    directToFinal: boolean;
    directFinalTeamId?: string;
    randomDirectFinal?: boolean;
  }) => Promise<void>;
}

export function GenerateBracketModal({
  tournament,
  teams,
  fromGroups,
  onCancel,
  onConfirm,
}: GenerateBracketModalProps) {
  const candidateTeams = teams.filter((t) =>
    tournament.teamIds.length > 0 ? tournament.teamIds.includes(t.id) : true
  );
  const count = fromGroups
    ? Math.max(0, tournament.groups.reduce((sum, g) => sum + Math.min(g.teamIds.length, tournament.qualifyPerGroup), 0))
    : candidateTeams.length;

  const isOdd = count % 2 === 1;
  const supportsDirectToFinal = count >= 3 && count <= 9;
  const [directToFinal, setDirectToFinal] = useState(supportsDirectToFinal && isOdd);
  const [selectedChoice, setSelectedChoice] = useState<string>('auto');
  const [working, setWorking] = useState(false);

  async function handleSubmit() {
    setWorking(true);
    try {
      await onConfirm({
        fromGroups,
        directToFinal: supportsDirectToFinal ? directToFinal : false,
        directFinalTeamId:
          directToFinal && selectedChoice !== 'auto' && selectedChoice !== 'random'
            ? selectedChoice
            : undefined,
        randomDirectFinal: directToFinal && selectedChoice === 'random',
      });
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#E2E6EA] p-6 space-y-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h3 className="font-display text-2xl font-bold text-[#0F1419]">
            {fromGroups ? 'Generar cruces desde grupos' : 'Generar llave de cruces'}
          </h3>
          <p className="text-sm text-[#525C66]">
            {count} {count === 1 ? 'equipo' : 'equipos'} en la llave.
            {isOdd && supportsDirectToFinal
              ? ' Como la cantidad es impar y no cuadra en parejas, un equipo puede pasar directamente a la final.'
              : ' Si ya existían cruces en este torneo, serán reemplazados.'}
          </p>
        </div>

        {supportsDirectToFinal && (
          <div className="p-4 rounded-xl bg-[#F6F7F8] border border-[#E2E6EA] space-y-3">
            <label className="flex items-start gap-2.5 text-sm text-[#0F1419] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={directToFinal}
                onChange={(e) => setDirectToFinal(e.target.checked)}
                className="mt-0.5 accent-[#0B6B4F]"
              />
              <span>Pasar un equipo directamente a la final (libre)</span>
            </label>

            {directToFinal && (
              <div className="space-y-1.5 pl-6">
                <label className="block text-xs font-semibold text-[#525C66]">
                  ¿Qué equipo pasa directo a la final?
                </label>
                <select
                  value={selectedChoice}
                  onChange={(e) => setSelectedChoice(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E6EA] rounded-lg text-sm text-[#0F1419] focus:outline-none focus:border-[#0B6B4F]"
                >
                  <option value="auto">Automático (primero / mejor ubicado)</option>
                  <option value="random">Al azar (sorteo)</option>
                  {candidateTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={working || count < 2}
            className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {working ? 'Generando...' : 'Generar llave'}
          </button>
        </div>
      </div>
    </div>
  );
}

